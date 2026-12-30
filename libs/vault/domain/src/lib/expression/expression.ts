import { posix } from '@askesis/util-path';
import { yamlString } from '../note/md.js';
import type { VaultNote } from '../note/note.js';
import { PARA_FOLDERS } from '../note/para.js';
import { chaptersOf } from '../reading/book-concepts.js';
import { conceptOf } from '../reading/passages.js';
import { noteResolver } from '../vault/graph.js';

export const EXPRESSION_TYPE = 'expression';

export const EXPRESSION_KINDS = [
  'blog',
  'linkedin',
  'x',
  'article',
  'presentation',
] as const;

export const EXPRESSION_STATUSES = ['draft', 'published'] as const;

export const DEFAULT_EXPRESSION_FOLDER = posix.join(
  PARA_FOLDERS.areas,
  'Writing',
);

export type ExpressionKind = (typeof EXPRESSION_KINDS)[number];
export type ExpressionStatus = (typeof EXPRESSION_STATUSES)[number];

export interface ExpressionFields {
  kind: ExpressionKind | null;
  status: ExpressionStatus;
  url: string | null;
  repoPath: string | null;
  publishedOn: string | null;
  fromConcepts: string[];
  fromNotes: string[];
}

export interface ExpressionInput {
  title: string;
  expression_kind: ExpressionKind;
  status?: ExpressionStatus;
  from_concepts?: string[];
  from_notes?: string[];
  url?: string;
  repo_path?: string;
  published_on?: string;
  folder?: string;
  body?: string;
}

export interface ExpressionSources {
  sourceConcepts: string[];
  directSourceRawNotes: string[];
  sourceRawNotes: string[];
}

export function isExpressionKind(value: unknown): value is ExpressionKind {
  return (
    typeof value === 'string' &&
    (EXPRESSION_KINDS as readonly string[]).includes(value)
  );
}

export function isExpressionStatus(value: unknown): value is ExpressionStatus {
  return (
    typeof value === 'string' &&
    (EXPRESSION_STATUSES as readonly string[]).includes(value)
  );
}

const strings = (v: unknown): string[] | null =>
  Array.isArray(v) && v.every((s) => typeof s === 'string')
    ? v
    : v === undefined
      ? []
      : null;

const optionalTrimmed = (v: unknown): string | null | undefined => {
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  return trimmed ? trimmed : null;
};

export function expressionOf(
  note: Pick<VaultNote, 'frontmatter'>,
): { fields: ExpressionFields; problems: string[] } | null {
  const fm = note.frontmatter;
  if (fm.type !== EXPRESSION_TYPE) return null;
  const problems: string[] = [];
  let kind: ExpressionKind | null = null;
  if (isExpressionKind(fm.expression_kind)) {
    kind = fm.expression_kind;
  } else {
    problems.push(
      `expression_kind must be one of ${EXPRESSION_KINDS.join(', ')}`,
    );
  }
  let status: ExpressionStatus = 'draft';
  if (fm.status === undefined) {
    status = 'draft';
  } else if (isExpressionStatus(fm.status)) {
    status = fm.status;
  } else {
    problems.push(`status must be one of ${EXPRESSION_STATUSES.join(', ')}`);
  }
  const url = optionalTrimmed(fm.url);
  if (url === undefined) problems.push('url must be a string');
  const repoPath = optionalTrimmed(fm.repo_path);
  if (repoPath === undefined) problems.push('repo_path must be a string');
  const publishedOn = optionalTrimmed(fm.published_on);
  if (publishedOn === undefined) problems.push('published_on must be a string');
  const list = (key: string) => {
    const v = strings(fm[key]);
    if (v === null) problems.push(`${key} must be a list of strings`);
    return v ?? [];
  };
  return {
    fields: {
      kind,
      status,
      url: url ?? null,
      repoPath: repoPath ?? null,
      publishedOn: publishedOn ?? null,
      fromConcepts: list('from_concepts'),
      fromNotes: list('from_notes'),
    },
    problems,
  };
}

function listLines(
  key: 'from_concepts' | 'from_notes',
  values: string[],
): string[] {
  return values.length
    ? [`${key}:`, ...values.map((v) => `  - ${yamlString(v)}`)]
    : [`${key}: []`];
}

function sourceLinkLine(path: string, byPath: Map<string, VaultNote>): string {
  const title = byPath.get(path)?.title ?? posix.basename(path, '.md');
  return `- [[${path.replace(/\.md$/, '')}|${title}]]`;
}

export function renderExpression(
  input: ExpressionInput,
  date: string,
  notes: VaultNote[] = [],
): string {
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const status: ExpressionStatus = input.status ?? 'draft';
  const fromConcepts = input.from_concepts ?? [];
  const fromNotes = input.from_notes ?? [];
  const lines = [
    '---',
    `title: ${yamlString(input.title)}`,
    `type: ${yamlString(EXPRESSION_TYPE)}`,
    `expression_kind: ${yamlString(input.expression_kind)}`,
    `status: ${yamlString(status)}`,
    ...listLines('from_concepts', fromConcepts),
    ...listLines('from_notes', fromNotes),
  ];
  if (input.url?.trim()) lines.push(`url: ${yamlString(input.url.trim())}`);
  if (input.repo_path?.trim())
    lines.push(`repo_path: ${yamlString(input.repo_path.trim())}`);
  if (input.published_on?.trim())
    lines.push(`published_on: ${yamlString(input.published_on.trim())}`);
  lines.push(`created: ${yamlString(date)}`, '---', '', `# ${input.title}`);
  if (input.body?.trim()) lines.push('', input.body.trim());
  if (fromConcepts.length || fromNotes.length) {
    lines.push('', '## Sources', '');
    for (const c of fromConcepts) lines.push(sourceLinkLine(c, byPath));
    for (const n of fromNotes) lines.push(sourceLinkLine(n, byPath));
  }
  return `${lines.join('\n')}\n`;
}

export function expressionSourcesOf(
  expression: VaultNote,
  notes: VaultNote[],
  resolver = noteResolver(notes),
): ExpressionSources {
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const sourceConcepts: string[] = [];
  const directSourceRawNotes: string[] = [];
  const sourceRawNotes: string[] = [];

  const addUnique = (list: string[], path: string) => {
    if (path !== expression.path && !list.includes(path)) list.push(path);
  };

  const parsed = expressionOf(expression);
  if (parsed) {
    for (const ref of parsed.fields.fromConcepts) {
      const target = byPath.get(ref);
      if (target?.concept) addUnique(sourceConcepts, target.path);
    }
    for (const ref of parsed.fields.fromNotes) {
      const target = byPath.get(ref);
      if (!target) continue;
      if (target.concept) addUnique(sourceConcepts, target.path);
      else if (target.raw) {
        addUnique(directSourceRawNotes, target.path);
        addUnique(sourceRawNotes, target.path);
      }
    }
  }

  for (const link of expression.links) {
    const resolved = resolver.resolve(expression.path, link);
    if (!resolved || resolved === expression.path) continue;
    const target = byPath.get(resolved);
    if (!target) continue;
    if (target.concept) addUnique(sourceConcepts, target.path);
    else if (target.raw) {
      addUnique(directSourceRawNotes, target.path);
      addUnique(sourceRawNotes, target.path);
    }
  }

  for (const conceptPath of sourceConcepts) {
    const conceptNote = byPath.get(conceptPath);
    if (!conceptNote) continue;
    for (const ch of chaptersOf(conceptNote, notes, resolver)) {
      addUnique(sourceRawNotes, ch.path);
    }
    const conceptFields = conceptOf(conceptNote)?.fields;
    if (conceptFields) {
      for (const ref of conceptFields.fromNotes) {
        const refNote = byPath.get(ref);
        if (refNote?.raw) addUnique(sourceRawNotes, refNote.path);
      }
    }
  }

  return { sourceConcepts, directSourceRawNotes, sourceRawNotes };
}
