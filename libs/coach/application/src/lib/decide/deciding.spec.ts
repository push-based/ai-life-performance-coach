import {
  candidatesFromLabels,
  DecisionError,
  DecisionPrivacyError,
} from '@ai-coach/domain';
import {
  FixedClock,
  InMemoryLibrary,
  InMemoryVault,
  ScriptedDecisionModel,
} from '../../testing/index.js';
import { UnusableReplyError } from '../shared/errors.js';
import { Deciding } from './deciding.js';

function seedVault() {
  const vault = new InMemoryVault({
    '1.Projects/Launch v2/plan.md': 'Private project secret line',
    '2.Areas/Engineering/overview.md': 'Engineering area note',
    '3.Resources/Distributed Systems/consensus.md': 'Consensus notes',
  });
  vault.notes.get('3.Resources/Distributed Systems/consensus.md')!.coachId =
    'c-consensus';
  vault.sessions.push({
    sessionId: 's-1',
    tier: 1,
    date: '2026-12-01',
    items: [
      {
        coachId: 'c-consensus',
        challenge: 'Explain consensus',
        answer: 'Agreement across replicas',
        verdict: 'pass',
        gaps: [],
        nextReview: '2026-12-04',
      },
    ],
  });
  const library = new InMemoryLibrary(vault, [
    {
      index: '3.Resources/Books/DDIA/index.md',
      folder: '3.Resources/Books/DDIA',
      title: 'Designing Data-Intensive Applications',
      author: 'Martin Kleppmann',
      stage: 'reading',
      notes: [],
      chapters: [
        {
          path: '3.Resources/Books/DDIA/ch5.md',
          title: 'Replication',
          summary: false,
          state: 'in_progress',
        },
      ],
    },
  ]);
  return { vault, library, clock: new FixedClock('2026-12-06') };
}

describe('Deciding use case', () => {
  it('includes live vault context by default on a loopback endpoint', async () => {
    const { vault, library, clock } = seedVault();
    const model = new ScriptedDecisionModel('http://127.0.0.1:8080', 'basal');
    model.replies.push({
      model: 'basal-3.0',
      ranked: [
        {
          id: 'c2',
          score: 0.92,
          rationale: 'Directly aligns with active Launch v2 project.',
        },
        {
          id: 'c1',
          score: 0.65,
          rationale: 'Useful background, lower immediate urgency.',
        },
      ],
    });

    const deciding = new Deciding({ model, notes: vault, library, clock });
    const result = await deciding.rank({
      candidates: candidatesFromLabels([
        'Read a novel',
        'Finish Replication chapter',
      ]),
      criteria: 'What moves my current goals forward this week?',
    });

    expect(result.provider).toBe('basal');
    expect(result.model).toBe('basal-3.0');
    expect(result.locality).toBe('loopback');
    expect(result.usedVaultContext).toBe(true);
    expect(result.ranked.map((r) => [r.rank, r.label, r.score])).toEqual([
      [1, 'Finish Replication chapter', 0.92],
      [2, 'Read a novel', 0.65],
    ]);

    const sent = model.requests[0];
    expect(sent.vaultContext).toContain('Launch v2');
    expect(sent.vaultContext).toContain('Engineering');
    expect(sent.vaultContext).toContain('consensus');
    expect(sent.vaultContext).toContain(
      'Designing Data-Intensive Applications',
    );
    expect(sent.vaultContext).toContain('Replication');
  });

  it('omits vault context on loopback when explicitly opted out', async () => {
    const { vault, library, clock } = seedVault();
    const model = new ScriptedDecisionModel('http://127.0.0.1:8080', 'basal');
    model.replies.push({
      model: 'basal-3.0',
      ranked: [
        { id: 'c1', score: 0.8, rationale: 'Stronger ROI.' },
        { id: 'c2', score: 0.4, rationale: 'Lower impact.' },
      ],
    });

    const deciding = new Deciding({ model, notes: vault, library, clock });
    const result = await deciding.rank({
      candidates: candidatesFromLabels(['Option A', 'Option B']),
      includeVaultContext: false,
    });

    expect(result.locality).toBe('loopback');
    expect(result.usedVaultContext).toBe(false);
    expect(model.requests[0].vaultContext).toBeUndefined();
  });

  it('strictly omits vault context on a remote endpoint so private notes never leave the machine', async () => {
    const { vault, library, clock } = seedVault();
    const model = new ScriptedDecisionModel(
      'https://api.basal.example/v1',
      'basal',
    );
    model.replies.push({
      model: 'basal-3.0',
      ranked: [
        { id: 'c1', score: 0.85, rationale: 'Najwyższy priorytet na dziś.' },
        { id: 'c2', score: 0.55, rationale: 'Może poczekać do jutra.' },
      ],
    });

    const deciding = new Deciding({ model, notes: vault, library, clock });
    const result = await deciding.rank({
      candidates: candidatesFromLabels([
        'Dokończyć raport kwartalny',
        'Przejrzeć zaległe artykuły',
      ]),
      criteria: 'Co zrobić najpierw?',
    });

    expect(result.locality).toBe('remote');
    expect(result.usedVaultContext).toBe(false);
    expect(model.requests[0].vaultContext).toBeUndefined();
    const serialized = JSON.stringify(model.requests[0]);
    expect(serialized).not.toContain('Launch v2');
    expect(serialized).not.toContain('Private project secret line');
    expect(serialized).not.toContain('Engineering');
  });

  it('refuses explicit vault-context opt-in on a remote endpoint without calling the model', async () => {
    const { vault, library, clock } = seedVault();
    const model = new ScriptedDecisionModel(
      'https://api.basal.example/v1',
      'basal',
    );
    const deciding = new Deciding({ model, notes: vault, library, clock });

    await expect(
      deciding.rank({
        candidates: candidatesFromLabels(['A', 'B']),
        includeVaultContext: true,
      }),
    ).rejects.toThrow(DecisionPrivacyError);
    expect(model.requests).toHaveLength(0);
  });

  it('translates invalid model replies into UnusableReplyError', async () => {
    const model = new ScriptedDecisionModel('http://127.0.0.1:8080', 'basal');
    model.replies.push({
      model: 'basal-3.0',
      ranked: [{ id: 'c1', score: 0.9, rationale: 'Missing c2' }],
    });

    const deciding = new Deciding({ model });
    await expect(
      deciding.rank({
        candidates: candidatesFromLabels(['A', 'B']),
        includeVaultContext: false,
      }),
    ).rejects.toThrow(UnusableReplyError);
  });

  it('rejects fewer than two candidates before contacting the model', async () => {
    const model = new ScriptedDecisionModel('http://127.0.0.1:8080', 'basal');
    const deciding = new Deciding({ model });

    await expect(
      deciding.rank({ candidates: candidatesFromLabels(['Only one']) }),
    ).rejects.toThrow(DecisionError);
    expect(model.requests).toHaveLength(0);
  });

  it('previews and saves a decision note into a project folder only after execute is true', async () => {
    const { vault, library, clock } = seedVault();
    const model = new ScriptedDecisionModel('http://127.0.0.1:8080', 'basal');
    model.replies.push({
      model: 'basal-3.0',
      ranked: [
        { id: 'c2', score: 0.91, rationale: 'Matches active project.' },
        { id: 'c1', score: 0.52, rationale: 'Lower priority.' },
      ],
    });
    const deciding = new Deciding({
      model,
      notes: vault,
      library,
      filing: vault,
      clock,
    });
    const ranking = await deciding.rank({
      candidates: candidatesFromLabels(['Option A', 'Option B']),
      criteria: 'Highest impact',
    });

    const preview = await deciding.save(
      {
        title: 'Launch v2 priority',
        folder: '1.Projects/Launch v2',
        ranking,
      },
      false,
    );
    expect(preview.path).toBe('1.Projects/Launch v2/Launch v2 priority.md');
    expect(preview.plan.executed).toBe(false);
    expect(preview.markdown).toContain('type: decision');
    expect(preview.markdown).toContain('# Launch v2 priority');
    expect(vault.notes.has('1.Projects/Launch v2/Launch v2 priority.md')).toBe(
      false,
    );

    const saved = await deciding.save(
      {
        title: 'Launch v2 priority',
        folder: '1.Projects/Launch v2',
        ranking,
      },
      true,
    );
    expect(saved.plan.executed).toBe(true);
    expect(
      vault.notes.get('1.Projects/Launch v2/Launch v2 priority.md')?.body,
    ).toBe(preview.markdown);
  });
});
