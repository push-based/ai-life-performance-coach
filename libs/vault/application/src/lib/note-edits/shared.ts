import {
  PACKETS_FOLDER,
  PARA_FOLDERS,
  PLANS_ROOT,
  RAW_FOLDER,
  parseTasks,
  planOf,
  type Planning,
  type Task,
  type VaultNote,
  type VaultTree,
} from '@ai-coach/vault-domain';
import type { NoteEdit, NoteWrites } from '../plans/index.js';

export interface EditPlan extends NoteWrites {
  edits: NoteEdit[];
  warnings: string[];
}

export interface TaskAddress {
  note: string;
  line?: number;
  blockId?: string;
  task?: string;
  includeClosed?: boolean;
}

export const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const SIGNIFIER_IN_TEXT = /[🆔⛔🔺⏫🔼🔽⏬🔁🏁➕🛫⏳📅❌✅]/u;
export const SIZE_TAG = /(?:^|\s)#[SML](?=\s|$)/g;
export const SLIP_TAGS = /\s#slipped\/[0-9A-Za-z-]+/g;
export const MISSED_TAG = /(?:^|\s)#missed(?=\s|$)/g;
export const MISSED_REASON_LINE = /^\s*[-*+]\s+missed:/i;
export const PARENT_LINK = /\s*↑\s*\[\[[^\]]*\]\]/g;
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

export function plannedNoteError(p: Planning, path: string): string | null {
  if (planOf(path)) return null;
  for (const pr of p.projects) {
    if (!path.startsWith(`${pr.folder}/`)) continue;
    if (pr.archived) return `${path} is in the archived project ${pr.name}`;
    if (path.startsWith(`${pr.folder}/${PACKETS_FOLDER}/`))
      return `${path} is an Intermediate Packet, reusable material rather than open work`;
    return null;
  }
  if (p.areas.some((a) => a.notes.includes(path))) return null;
  return `${path} is not in a project, workstream, area or plan`;
}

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

export function findTask(
  byPath: Map<string, VaultNote>,
  a: TaskAddress,
  what: string,
  errors: string[],
): { note: VaultNote; task: Task } | null {
  const note = findNote(byPath, a.note);
  if (!note) {
    errors.push(`${what}: no note ${a.note}`);
    return null;
  }
  const given = [
    a.line !== undefined,
    a.blockId !== undefined,
    a.task !== undefined,
  ].filter(Boolean).length;
  if (given !== 1) {
    errors.push(
      `${what}: address the task by exactly one of line, blockId or task`,
    );
    return null;
  }
  const tasks = parseTasks(note.path, note.body, planOf(note.path));
  let hits: Task[];
  if (a.line !== undefined) hits = tasks.filter((t) => t.line === a.line);
  else if (a.blockId !== undefined)
    hits = tasks.filter((t) => t.blockId === a.blockId || t.id === a.blockId);
  else {
    const want = a.task!.toLowerCase();
    hits = tasks.filter(
      (t) =>
        (a.includeClosed || t.state === 'open') &&
        t.text.toLowerCase().includes(want),
    );
  }
  if (hits.length !== 1) {
    const how =
      a.line !== undefined
        ? `line ${a.line}`
        : a.blockId !== undefined
          ? `^${a.blockId}`
          : `"${a.task}"`;
    const closed =
      a.task !== undefined && !a.includeClosed && !hits.length
        ? tasks.filter(
            (t) =>
              t.state !== 'open' &&
              t.text.toLowerCase().includes(a.task!.toLowerCase()),
          ).length
        : 0;
    const hint = closed
      ? ` (${closed} done or cancelled ${closed === 1 ? 'task matches' : 'tasks match'}; pass include_closed: true to reach ${closed === 1 ? 'it' : 'them'})`
      : '';
    errors.push(
      `${what}: ${hits.length ? `${hits.length} tasks` : a.task !== undefined && !a.includeClosed ? 'no open task' : 'no task'} in ${note.path} match ${how}${hits.length ? `: ${hits.map((h) => `line ${h.line}: ${h.text}`).join('; ')}` : hint}`,
    );
    return null;
  }
  return { note, task: hits[0] };
}
