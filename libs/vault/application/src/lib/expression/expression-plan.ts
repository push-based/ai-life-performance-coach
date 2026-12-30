import { posix } from '@askesis/util-path';
import {
  DEFAULT_EXPRESSION_FOLDER,
  EXPRESSION_KINDS,
  EXPRESSION_STATUSES,
  type ExpressionInput,
  type ExpressionKind,
  type ExpressionStatus,
  expressionSourcesOf,
  isDate,
  isExpressionKind,
  isExpressionStatus,
  noteResolver,
  renderExpression,
  type VaultNote,
  VaultTree,
} from '@askesis/vault-domain';
import type { NoteStore } from '../ports/note-store.js';
import { safeName } from '../shared/names.js';

export interface ExpressionFilter {
  expression_kind?: ExpressionKind;
  status?: ExpressionStatus;
  source?: string;
}

export interface ExpressionSummary {
  path: string;
  title: string;
  expression_kind: ExpressionKind | null;
  status: ExpressionStatus;
  url: string | null;
  repo_path: string | null;
  published_on: string | null;
  source_concepts: string[];
  direct_source_raw_notes: string[];
  source_raw_notes: string[];
}

export interface ExpressionPlan {
  path: string | null;
  errors: string[];
  warnings: string[];
  collisions: string[];
  content: string | null;
}

export function listExpressions(
  notes: VaultNote[],
  filter?: ExpressionFilter,
): ExpressionSummary[] {
  const resolver = noteResolver(notes);
  const summaries: ExpressionSummary[] = [];
  for (const note of notes) {
    if (!note.expression) continue;
    const status: ExpressionStatus = note.expressionStatus ?? 'draft';
    if (
      filter?.expression_kind &&
      note.expressionKind !== filter.expression_kind
    ) {
      continue;
    }
    if (filter?.status && status !== filter.status) continue;
    const sources = expressionSourcesOf(note, notes, resolver);
    if (
      filter?.source &&
      !sources.sourceConcepts.includes(filter.source) &&
      !sources.sourceRawNotes.includes(filter.source)
    ) {
      continue;
    }
    summaries.push({
      path: note.path,
      title: note.title,
      expression_kind: note.expressionKind,
      status,
      url: note.expressionUrl,
      repo_path: note.repoPath,
      published_on: note.publishedOn,
      source_concepts: sources.sourceConcepts,
      direct_source_raw_notes: sources.directSourceRawNotes,
      source_raw_notes: sources.sourceRawNotes,
    });
  }
  return summaries.sort((a, b) =>
    a.path < b.path ? -1 : a.path > b.path ? 1 : 0,
  );
}

export function expressionWarnings(input: ExpressionInput): string[] {
  const warnings: string[] = [];
  const hasConcepts = (input.from_concepts ?? []).length > 0;
  const hasNotes = (input.from_notes ?? []).length > 0;
  if (!hasConcepts && !hasNotes) {
    warnings.push(
      'expression has no source links (from_concepts or from_notes); standalone expression will have no Raw -> Concept -> Expression lineage',
    );
  }
  return warnings;
}

export function planExpression(
  tree: VaultTree,
  notes: VaultNote[],
  input: ExpressionInput,
  date: string,
): ExpressionPlan {
  const errors: string[] = [];
  const name = safeName(input.title ?? '');
  if (!name) {
    errors.push(
      'title must contain a character other than those Obsidian forbids in a file name',
    );
  }
  if (!isExpressionKind(input.expression_kind)) {
    errors.push(
      `expression_kind must be one of ${EXPRESSION_KINDS.join(', ')}`,
    );
  }
  if (input.status !== undefined && !isExpressionStatus(input.status)) {
    errors.push(`status must be one of ${EXPRESSION_STATUSES.join(', ')}`);
  }
  if (
    input.published_on !== undefined &&
    input.published_on.trim() !== '' &&
    !isDate(input.published_on.trim())
  ) {
    errors.push(`published_on ${input.published_on} is not YYYY-MM-DD`);
  }

  const rawFolder = (input.folder ?? DEFAULT_EXPRESSION_FOLDER).replace(
    /\/+$/,
    '',
  );
  const folderNorm = posix.normalize(rawFolder || '.');
  const invalidFolder =
    rawFolder.startsWith('/') ||
    folderNorm.startsWith('..') ||
    rawFolder.split('/').includes('..');
  if (invalidFolder) {
    errors.push(`${rawFolder} is outside the vault`);
  }

  const path =
    name && !invalidFolder
      ? folderNorm === '.'
        ? `${name}.md`
        : posix.join(folderNorm, `${name}.md`)
      : null;

  const byPath = new Map(notes.map((n) => [n.path, n]));

  const fromConcepts = input.from_concepts ?? [];
  if (
    !Array.isArray(fromConcepts) ||
    fromConcepts.some((c) => typeof c !== 'string' || !c.trim())
  ) {
    errors.push('from_concepts must be a list of non-empty note paths');
  } else {
    for (const c of fromConcepts) {
      if (path && c === path) {
        errors.push(`from_concepts: ${c} cannot link to itself`);
        continue;
      }
      const target = byPath.get(c);
      if (!target) errors.push(`from_concepts: no note ${c}`);
      else if (!target.concept)
        errors.push(`from_concepts: ${c} is not a concept note`);
    }
  }

  const fromNotes = input.from_notes ?? [];
  if (
    !Array.isArray(fromNotes) ||
    fromNotes.some((n) => typeof n !== 'string' || !n.trim())
  ) {
    errors.push('from_notes must be a list of non-empty note paths');
  } else {
    for (const n of fromNotes) {
      if (path && n === path) {
        errors.push(`from_notes: ${n} cannot link to itself`);
        continue;
      }
      if (!byPath.has(n)) errors.push(`from_notes: no note ${n}`);
    }
  }

  const collisions = path && tree.exists(path) ? [path] : [];
  const clean = !errors.length && path !== null;
  return {
    path,
    errors,
    warnings: errors.length ? [] : expressionWarnings(input),
    collisions,
    content: clean ? renderExpression(input, date, notes) : null,
  };
}

export async function executeExpression(
  store: NoteStore,
  plan: ExpressionPlan,
): Promise<void> {
  if (
    plan.errors.length ||
    plan.collisions.length ||
    !plan.path ||
    !plan.content
  ) {
    throw new Error('refusing to write a plan with errors or collisions');
  }
  await store.writeText(plan.path, plan.content, { create: true });
}
