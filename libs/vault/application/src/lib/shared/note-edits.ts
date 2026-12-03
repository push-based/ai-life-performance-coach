import {
  PARA_FOLDERS,
  PLANS_ROOT,
  RAW_FOLDER,
  type VaultNote,
  VaultTree,
} from '@ai-coach/vault-domain';
import type { NoteWrites } from './writes.js';

export interface EditPlan extends NoteWrites {
  edits: NoteEdit[];
  warnings: string[];
}

export const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n?---[ \t]*(?:\r?\n|$)/;
export const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/;

export const emptyEditPlan = (): EditPlan => ({
  edits: [],
  errors: [],
  warnings: [],
  originals: {},
  writes: {},
  created: [],
});

export const byPathOf = (notes: VaultNote[]) =>
  new Map(notes.map((n) => [n.path, n]));

export const findNote = (byPath: Map<string, VaultNote>, path: string) =>
  byPath.get(path) ?? byPath.get(`${path}.md`);

export function editableError(path: string): string | null {
  const top = path.split('/')[0];
  if (path.startsWith(`${PARA_FOLDERS.resources}/${RAW_FOLDER}/`))
    return `${path} is raw text that concept notes are checked against; it is not edited`;
  if (
    top === PLANS_ROOT ||
    (Object.values(PARA_FOLDERS) as string[]).includes(top)
  )
    return null;
  return `${path} is outside the PARA folders and ${PLANS_ROOT}/`;
}

export const bodyStartOf = (original: string, note: VaultNote) =>
  original.split('\n').length - note.body.split('\n').length;

export function hunk(
  note: string,
  before: string,
  after: string,
  bodyStart: number,
): NoteEdit[] {
  const a = before.split('\n');
  const b = after.split('\n');
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (
    tail < a.length - head &&
    tail < b.length - head &&
    a[a.length - 1 - tail] === b[b.length - 1 - tail]
  )
    tail++;
  const was = a.slice(head, a.length - tail);
  const now = b.slice(head, b.length - tail);
  if (!was.length && !now.length) return [];
  const edit: NoteEdit = {
    note,
    ...(head >= bodyStart ? { line: head - bodyStart } : {}),
    fileLine: head + 1,
    before: was.join('\n'),
    after: now.join('\n'),
  };
  if (head >= bodyStart) {
    const under = a
      .slice(bodyStart, head)
      .reverse()
      .find((l) => HEADING.test(l));
    if (under !== undefined) edit.under = under;
    if (head > bodyStart) edit.above = a[head - 1];
  }
  return [edit];
}

export const read = (tree: VaultTree, path: string) => tree.text(path);

export interface NoteEdit {
  note: string;
  line?: number;
  fileLine: number;
  before: string;
  after: string;
  under?: string;
  above?: string;
}

export function addToSection(
  content: string,
  heading: string,
  lines: string[],
): string {
  if (!lines.length) return content;
  const all = content.split('\n');
  const at = all.findIndex(
    (l) =>
      /^#{1,6}\s/.test(l) &&
      l
        .replace(/^#+\s*/, '')
        .trim()
        .toLowerCase() === heading.toLowerCase(),
  );
  if (at < 0)
    return `${content.replace(/\n*$/, '\n')}\n## ${heading}\n\n${lines.join('\n')}\n`;
  let end = all.findIndex((l, i) => i > at && /^#{1,6}\s/.test(l));
  if (end < 0) end = all.length;

  let last = end - 1;
  while (last > at && all[last].trim() === '') last--;
  const before = all.slice(0, last + 1);
  const body = last === at ? ['', ...lines] : lines;
  const after = all.slice(last + 1);
  return [
    ...before,
    ...body,
    ...(after.length && after[0].trim() !== ''
      ? ['']
      : after.length
        ? []
        : ['']),
    ...after,
  ].join('\n');
}
