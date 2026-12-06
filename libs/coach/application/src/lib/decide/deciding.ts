import {
  DEFAULT_VAULT_CONTEXT_MAX_CHARS,
  DomainError,
  formatDecisionNote,
  formatVaultContextBrief,
  resolveVaultContextPolicy,
  validateCandidates,
  validateRankedCandidates,
  type DecisionCandidate,
  type DecisionEndpointLocality,
  type DecisionVaultContext,
  type RankedCandidate,
} from '@ai-coach/domain';
import type { Library } from '../ports/library.js';
import type { DecisionModel } from '../ports/models.js';
import type { Clock } from '../ports/state.js';
import type {
  FilingPlan,
  NotesRepository,
  VaultFiling,
} from '../ports/vault.js';
import { UnavailableError, UnusableReplyError } from '../shared/errors.js';

export interface DecidingDeps {
  model: DecisionModel;
  notes?: NotesRepository;
  library?: Library;
  filing?: VaultFiling;
  clock?: Clock;
  language?: string;
  maxContextChars?: number;
}

export interface RankInput {
  candidates: readonly DecisionCandidate[];
  criteria?: string;
  includeVaultContext?: boolean;
  language?: string;
}

export interface DecisionRanking {
  provider: string;
  model: string;
  locality: DecisionEndpointLocality;
  usedVaultContext: boolean;
  criteria?: string;
  ranked: RankedCandidate[];
}

export interface SaveDecisionInput {
  title: string;
  folder?: string;
  ranking: DecisionRanking;
}

export interface SavedDecision {
  title: string;
  folder: string;
  path: string | null;
  markdown: string;
  plan: FilingPlan;
}

export class Deciding {
  constructor(private readonly deps: DecidingDeps) {}

  async rank(input: RankInput): Promise<DecisionRanking> {
    const candidates = validateCandidates(input.candidates);
    const criteria = input.criteria?.trim() || undefined;
    const policy = resolveVaultContextPolicy(
      this.deps.model.endpoint,
      input.includeVaultContext,
    );

    const vaultContext = policy.includeVaultContext
      ? await this.gatherVaultContext()
      : undefined;

    const reply = await this.deps.model.rank({
      candidates,
      criteria,
      language: input.language ?? this.deps.language,
      vaultContext,
    });

    let ranked: RankedCandidate[];
    try {
      ranked = validateRankedCandidates(candidates, reply.ranked);
    } catch (err) {
      if (err instanceof DomainError) {
        throw new UnusableReplyError(this.deps.model.provider, err.message);
      }
      throw err;
    }

    return {
      provider: this.deps.model.provider,
      model: reply.model,
      locality: policy.locality,
      usedVaultContext: vaultContext !== undefined,
      criteria,
      ranked,
    };
  }

  async save(
    input: SaveDecisionInput,
    execute: boolean,
  ): Promise<SavedDecision> {
    if (!this.deps.filing) {
      throw new UnavailableError(
        'vault',
        'Vault filing is not configured for saving decision notes.',
      );
    }
    const title = input.title.trim();
    const folder = input.folder?.trim() || undefined;
    const today = this.deps.clock?.today() ?? 'unknown';
    const markdown = formatDecisionNote({
      title,
      date: today,
      provider: input.ranking.provider,
      model: input.ranking.model,
      locality: input.ranking.locality,
      usedVaultContext: input.ranking.usedVaultContext,
      criteria: input.ranking.criteria,
      ranked: input.ranking.ranked,
    });
    const plan = await this.deps.filing.plan(
      {
        kind: 'capture',
        title,
        body: markdown,
        ...(folder ? { folder } : {}),
      },
      execute,
    );
    const writeAction = plan.actions.find((a) => a.op === 'write');
    const path = writeAction && 'to' in writeAction ? writeAction.to : null;
    return {
      title,
      folder: folder ?? '0.Inbox',
      path,
      markdown,
      plan,
    };
  }

  private async gatherVaultContext(): Promise<string | undefined> {
    const { notes, library, clock } = this.deps;
    if (!notes && !library) return undefined;

    const today = clock?.today() ?? 'unknown';
    const activeProjects: string[] = [];
    const areas: string[] = [];
    const dueForReview: DecisionVaultContext['dueForReview'] = [];
    const readingProgress: DecisionVaultContext['readingProgress'] = [];

    if (notes) {
      const [listing, due] = await Promise.all([
        notes.listNotes(),
        notes.dueForReview(today),
      ]);
      const projectNames = new Set<string>();
      const areaNames = new Set<string>();
      for (const note of listing.notes) {
        if (note.bucket === 'projects') {
          projectNames.add(note.container ?? note.title);
        } else if (note.bucket === 'areas') {
          areaNames.add(note.container ?? note.title);
        }
      }
      activeProjects.push(...projectNames);
      areas.push(...areaNames);
      for (const item of due.due.slice(0, 15)) {
        dueForReview.push({
          title: item.title,
          mastery: item.mastery,
          nextReview: item.nextReview,
        });
      }
    }

    if (library) {
      const books = await library.readingProgress();
      for (const book of books.slice(0, 10)) {
        readingProgress.push({
          title: book.title,
          stage: book.stage,
          inProgressChapters: book.chapters
            .filter((ch) => ch.state === 'in_progress')
            .map((ch) => ch.title),
        });
      }
    }

    return formatVaultContextBrief(
      {
        today,
        activeProjects,
        areas,
        dueForReview,
        readingProgress,
      },
      this.deps.maxContextChars ?? DEFAULT_VAULT_CONTEXT_MAX_CHARS,
    );
  }
}
