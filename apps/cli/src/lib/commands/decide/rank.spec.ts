import { stripVTControlCharacters } from 'node:util';
import {
  Deciding,
  type DecisionModel,
  type DecisionRankReply,
  type DecisionRankRequest,
  type NotesRepository,
} from '@ai-coach/application';
import { DecisionPrivacyError } from '@ai-coach/domain';
import type { Coach } from '../../composition.js';
import { UsageError, type Terminal } from '../../terminal/index.js';
import { rank } from './rank.js';

class ScriptedTerminal implements Terminal {
  readonly output: string[] = [];
  print(text = ''): void {
    this.output.push(text);
  }
  async ask(): Promise<string | null> {
    return null;
  }
  text(): string {
    return stripVTControlCharacters(this.output.join('\n'));
  }
}

class StubDecisionModel implements DecisionModel {
  readonly requests: DecisionRankRequest[] = [];
  constructor(
    readonly endpoint: string,
    private readonly reply: DecisionRankReply,
    readonly provider = 'basal',
  ) {}
  async rank(request: DecisionRankRequest): Promise<DecisionRankReply> {
    this.requests.push(structuredClone(request));
    return this.reply;
  }
}

function stubNotes(projects: string[]): NotesRepository {
  return {
    listNotes: async () => ({
      counts: {
        inbox: 0,
        projects: projects.length,
        areas: 0,
        resources: 0,
        archive: 0,
        out_of_place: 0,
      },
      notes: projects.map((name) => ({
        path: `1.Projects/${name}/plan.md`,
        title: 'plan',
        bucket: 'projects' as const,
        container: name,
        coachId: null,
        mastery: 'unseen' as const,
        nextReview: null,
      })),
      invalidSessions: [],
    }),
    dueForReview: async (today: string) => ({
      today,
      due: [],
      unsparred: [],
      orphaned: [],
      invalidSessions: [],
    }),
  } as unknown as NotesRepository;
}

function stubCoach(deciding: Deciding): Coach {
  return {
    deciding: () => deciding,
  } as unknown as Coach;
}

describe('coach decide rank', () => {
  it('prints a numbered ranked list with scores and rationales', async () => {
    const model = new StubDecisionModel('http://127.0.0.1:8080', {
      model: 'basal-3.0',
      ranked: [
        { id: 'c2', score: 0.91, rationale: 'Directly supports Alpha.' },
        { id: 'c1', score: 0.54, rationale: 'Can wait until next month.' },
      ],
    });
    const deciding = new Deciding({
      model,
      notes: stubNotes(['Alpha']),
      clock: {
        today: () => '2026-12-06',
        now: () => '2026-12-06T12:00:00.000Z',
      },
    });
    const term = new ScriptedTerminal();

    await rank(
      stubCoach(deciding),
      term,
      ['Read a biography', 'Ship Alpha release'],
      { criteria: 'Highest impact this week' },
    );

    const out = term.text();
    expect(out).toContain(
      'Decision ranking (basal/basal-3.0, loopback, with vault context)',
    );
    expect(out).toContain('Criteria: Highest impact this week');
    expect(out).toContain('1. Ship Alpha release [0.91]');
    expect(out).toContain('Directly supports Alpha.');
    expect(out).toContain('2. Read a biography [0.54]');
    expect(model.requests[0]?.vaultContext).toContain('Alpha');
  });

  it('outputs structured JSON when --json is set and respects --no-context', async () => {
    const model = new StubDecisionModel('http://127.0.0.1:8080', {
      model: 'basal-3.0',
      ranked: [
        { id: 'c1', score: 0.88, rationale: 'Stronger ROI.' },
        { id: 'c2', score: 0.42, rationale: 'Lower ROI.' },
      ],
    });
    const deciding = new Deciding({ model, notes: stubNotes(['Secret']) });
    const term = new ScriptedTerminal();

    await rank(stubCoach(deciding), term, ['Option A', 'Option B'], {
      includeVaultContext: false,
      json: true,
    });

    const parsed = JSON.parse(term.text());
    expect(parsed.usedVaultContext).toBe(false);
    expect(parsed.ranked[0]).toMatchObject({
      rank: 1,
      label: 'Option A',
      score: 0.88,
    });
    expect(model.requests[0]?.vaultContext).toBeUndefined();
  });

  it('refuses --context on a remote endpoint with DecisionPrivacyError', async () => {
    const model = new StubDecisionModel('https://api.basal.example/v1', {
      model: 'basal-3.0',
      ranked: [],
    });
    const deciding = new Deciding({ model });
    const term = new ScriptedTerminal();

    await expect(
      rank(stubCoach(deciding), term, ['A', 'B'], {
        includeVaultContext: true,
      }),
    ).rejects.toThrow(DecisionPrivacyError);
  });

  it('throws UsageError when given fewer than two candidates', async () => {
    const model = new StubDecisionModel('http://127.0.0.1:8080', {
      model: 'basal-3.0',
      ranked: [],
    });
    const deciding = new Deciding({ model });
    const term = new ScriptedTerminal();

    await expect(
      rank(stubCoach(deciding), term, ['Only one'], {}),
    ).rejects.toThrow(UsageError);
  });
});
