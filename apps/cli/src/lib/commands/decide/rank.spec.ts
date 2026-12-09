import { stripVTControlCharacters } from 'node:util';
import {
  Deciding,
  type DecisionModel,
  type DecisionRankReply,
  type DecisionRankRequest,
  type FilingPlan,
  type FilingRequest,
  type NotesRepository,
  type VaultFiling,
} from '@ai-coach/application';
import { DecisionPrivacyError } from '@ai-coach/domain';
import type { Coach } from '../../composition.js';
import { UsageError, type Terminal } from '../../terminal/index.js';
import { rank } from './rank.js';

class ScriptedTerminal implements Terminal {
  readonly output: string[] = [];
  readonly prompts: string[] = [];
  private readonly answers: (string | null)[];

  constructor(answers: (string | null)[] = []) {
    this.answers = [...answers];
  }

  print(text = ''): void {
    this.output.push(text);
  }
  async ask(prompt: string): Promise<string | null> {
    this.prompts.push(prompt);
    return this.answers.length > 0 ? (this.answers.shift() ?? null) : null;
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

class StubFiling implements VaultFiling {
  readonly calls: { request: FilingRequest; execute: boolean }[] = [];
  readonly written = new Map<string, string>();

  async plan(request: FilingRequest, execute: boolean): Promise<FilingPlan> {
    this.calls.push({ request: structuredClone(request), execute });
    if (request.kind !== 'capture') {
      return { actions: [], collisions: [], warnings: [], executed: false };
    }
    const folder = request.folder?.trim() || '0.Inbox';
    const to = `${folder}/${request.title}.md`;
    if (this.written.has(to)) {
      return { actions: [], collisions: [to], warnings: [], executed: false };
    }
    if (execute) {
      this.written.set(to, request.body);
    }
    return {
      actions: [{ op: 'write', to }],
      collisions: [],
      warnings: [],
      executed: execute,
    };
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
    clock: {
      today: () => '2026-12-06',
      now: () => '2026-12-06T12:00:00.000Z',
    },
    deciding: () => deciding,
  } as unknown as Coach;
}

describe('coach decide rank', () => {
  it('prints a numbered ranked list and stays read-only when save is declined', async () => {
    const filing = new StubFiling();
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
      filing,
      clock: {
        today: () => '2026-12-06',
        now: () => '2026-12-06T12:00:00.000Z',
      },
    });
    const term = new ScriptedTerminal(['n']);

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
    expect(filing.calls).toHaveLength(0);
    expect(filing.written.size).toBe(0);
  });

  it('previews and writes a decision note into the chosen project folder after confirmation', async () => {
    const filing = new StubFiling();
    const model = new StubDecisionModel('http://127.0.0.1:8080', {
      model: 'basal-3.0',
      ranked: [
        { id: 'c2', score: 0.91, rationale: 'Directly supports Alpha.' },
        { id: 'c1', score: 0.54, rationale: 'Can wait.' },
      ],
    });
    const deciding = new Deciding({
      model,
      notes: stubNotes(['Alpha']),
      filing,
      clock: {
        today: () => '2026-12-06',
        now: () => '2026-12-06T12:00:00.000Z',
      },
    });
    const term = new ScriptedTerminal([
      'y',
      'Alpha priority decision',
      '1.Projects/Alpha',
      'y',
    ]);

    await rank(
      stubCoach(deciding),
      term,
      ['Read a biography', 'Ship Alpha release'],
      { criteria: 'Highest impact this week' },
    );

    const out = term.text();
    expect(out).toContain(
      'Preview: 1.Projects/Alpha/Alpha priority decision.md',
    );
    expect(out).toContain('# Alpha priority decision');
    expect(out).toContain('Saved 1.Projects/Alpha/Alpha priority decision.md.');
    expect(filing.calls).toHaveLength(2);
    expect(filing.calls[0]?.execute).toBe(false);
    expect(filing.calls[1]?.execute).toBe(true);
    expect(
      filing.written.get('1.Projects/Alpha/Alpha priority decision.md'),
    ).toContain('type: decision');
  });

  it('leaves the vault untouched when the user cancels after viewing the preview', async () => {
    const filing = new StubFiling();
    const model = new StubDecisionModel('http://127.0.0.1:8080', {
      model: 'basal-3.0',
      ranked: [
        { id: 'c1', score: 0.85, rationale: 'Best fit.' },
        { id: 'c2', score: 0.45, rationale: 'Weaker fit.' },
      ],
    });
    const deciding = new Deciding({
      model,
      filing,
      clock: {
        today: () => '2026-12-06',
        now: () => '2026-12-06T12:00:00.000Z',
      },
    });
    const term = new ScriptedTerminal(['y', '', '2.Areas/Engineering', 'n']);

    await rank(stubCoach(deciding), term, ['Option A', 'Option B'], {
      includeVaultContext: false,
    });

    const out = term.text();
    expect(out).toContain(
      'Preview: 2.Areas/Engineering/Decision 2026-12-06.md',
    );
    expect(out).toContain('Nothing was saved.');
    expect(filing.calls).toHaveLength(1);
    expect(filing.calls[0]?.execute).toBe(false);
    expect(filing.written.size).toBe(0);
  });

  it('outputs structured JSON when --json is set and skips interactive save prompts', async () => {
    const filing = new StubFiling();
    const model = new StubDecisionModel('http://127.0.0.1:8080', {
      model: 'basal-3.0',
      ranked: [
        { id: 'c1', score: 0.88, rationale: 'Stronger ROI.' },
        { id: 'c2', score: 0.42, rationale: 'Lower ROI.' },
      ],
    });
    const deciding = new Deciding({
      model,
      notes: stubNotes(['Secret']),
      filing,
    });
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
    expect(term.prompts).toHaveLength(0);
    expect(filing.calls).toHaveLength(0);
  });

  it('renders cleanly when Basal returns calibrated probabilities without rationales', async () => {
    const model = new StubDecisionModel('http://127.0.0.1:8080', {
      model: 'basal-3.0-mini-GGUF',
      ranked: [
        { id: 'c1', score: 0.7012 },
        { id: 'c2', score: 0.2988 },
      ],
    });
    const deciding = new Deciding({ model });
    const term = new ScriptedTerminal(['n']);

    await rank(
      stubCoach(deciding),
      term,
      ['Esencjalista', 'Ego to Twój wróg'],
      {
        includeVaultContext: false,
      },
    );

    const out = term.text();
    expect(out).toContain('1. Esencjalista [0.70]');
    expect(out).toContain('2. Ego to Twój wróg [0.30]');
    expect(out).not.toContain('undefined');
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
