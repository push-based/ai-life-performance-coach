import {
  PACKETS_FOLDER,
  parseTasks,
  type Planning,
  planOf,
  type Task,
  type VaultNote,
} from '@ai-coach/vault-domain';
import { findNote } from '../shared/note-edits.js';

export interface TaskAddress {
  note: string;
  line?: number;
  blockId?: string;
  task?: string;
  includeClosed?: boolean;
}

export const SIGNIFIER_IN_TEXT = /[🆔⛔🔺⏫🔼🔽⏬🔁🏁➕🛫⏳📅❌✅]/u;
export const SIZE_TAG = /(?:^|\s)#[SML](?=\s|$)/g;
export const SLIP_TAGS = /\s#slipped\/[0-9A-Za-z-]+/g;
export const MISSED_TAG = /(?:^|\s)#missed(?=\s|$)/g;
export const MISSED_REASON_LINE = /^\s*[-*+]\s+missed:/i;
export const PARENT_LINK = /\s*↑\s*\[\[[^\]]*\]\]/g;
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
