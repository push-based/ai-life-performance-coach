import { extractLinks, type RawLink } from '../note/links.js';
import { HABITS_HEADING } from './habits.js';
import { type PlanRef, type Size, SIZE_WEIGHTS } from './plan-paths.js';

export type Priority = 'highest' | 'high' | 'medium' | 'low' | 'lowest';
const PRIORITY: Record<string, Priority> = {
  '🔺': 'highest',
  '⏫': 'high',
  '🔼': 'medium',
  '🔽': 'low',
  '⏬': 'lowest',
};

export const DATED_SIGNIFIER = /[⏳✅📅🛫➕❌]\uFE0F?\s*\d{4}-\d{2}-\d{2}/gu;
export const PRIORITY_SIGNIFIER = /[🔺⏫🔼🔽⏬]\uFE0F?/gu;

export const FIRST_SIGNIFIER =
  /\s(?:[⏳✅📅🛫➕❌🔺⏫🔼🔽⏬🔁🏁🆔⛔]|\^[A-Za-z0-9-]+\s*$)/u;

export const TASK_ID = /🆔\uFE0F?\s*([A-Za-z0-9_-]+)/u;
export const BLOCKED_BY =
  /⛔\uFE0F?\s*([A-Za-z0-9_-]+(?:\s*,\s*[A-Za-z0-9_-]+)*)/u;

export const OPEN_CHECKBOX = /^\s*[-*+]\s+\[[^xX-]\]/;

export const lines = (text: string) => text.split(/\r?\n/);

export type TaskState = 'open' | 'done' | 'cancelled' | 'missed';

export interface Task {
  note: string;
  line: number;
  text: string;
  state: TaskState;
  scheduled: string | null;
  doneOn: string | null;
  cancelledOn: string | null;
  missedReason: string | null;
  priority: Priority | null;
  size: Size | null;
  weight: number;
  slipped: string[];
  recurrence: string | null;
  id: string | null;
  blockedBy: string[];
  blockId: string | null;
  parent: { target: string; block: string } | null;
  goal: boolean;
  habit: boolean;
  links: RawLink[];
}

const CHECKBOX = /^(\s*)[-*+]\s+\[(.)\]\s+(.*)$/;
const DATE = (sign: string) =>
  new RegExp(`${sign}\\uFE0F?\\s*(\\d{4}-\\d{2}-\\d{2})`);
const SCHEDULED = DATE('⏳');
const DONE = DATE('✅');
const CANCELLED = DATE('❌');
const PARENT = /↑\s*\[\[([^\]|#]+)#\^([A-Za-z0-9-]+)(?:\|[^\]]*)?\]\]/;
const SIZE = /(?:^|\s)#([SML])(?=\s|$)/;
const SLIPPED = /(?:^|\s)#slipped\/([0-9A-Za-z-]+)/g;
const MISSED_TAG = /(?:^|\s)#missed(?=\s|$)/g;
const MISSED_REASON = /^(\s*)[-*+]\s+missed:\s*(.+)$/i;
const RECURRENCE = /🔁\uFE0F?\s*([^⏳✅📅🛫➕❌🔺⏫🔼🔽⏬🏁🆔⛔↑#^]*)/u;
const BLOCK_ID = /\s\^([A-Za-z0-9-]+)\s*$/;
const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const FENCE_LINE = /^\s*(```|~~~)/;

const indentWidth = (ws: string) => ws.replace(/\t/g, '  ').length;

function findMissedReason(
  all: string[],
  taskLine: number,
  taskIndent: string,
): string | null {
  const base = indentWidth(taskIndent);
  for (let i = taskLine + 1; i < all.length; i++) {
    const raw = all[i];
    if (!raw.trim() || HEADING.test(raw)) break;
    const ws = raw.match(/^(\s*)/)?.[1] ?? '';
    if (indentWidth(ws) <= base) break;
    const hit = raw.match(MISSED_REASON);
    if (hit) return hit[2].trim();
  }
  return null;
}

export function parseTasks(
  note: string,
  body: string,
  plan: PlanRef | null = null,
): Task[] {
  const out: Task[] = [];
  let fenced = false;
  let inGoals = false;
  let inHabits = false;
  const all = lines(body);
  all.forEach((raw, line) => {
    if (FENCE_LINE.test(raw)) {
      fenced = !fenced;
      return;
    }
    if (fenced) return;
    const h = raw.match(HEADING);
    if (h) {
      const name = h[2].trim().toLowerCase();
      inGoals = name === 'goals';
      inHabits = name === HABITS_HEADING.toLowerCase();
      return;
    }
    const m = raw.match(CHECKBOX);
    if (!m) return;
    const taskIndent = m[1];
    const mark = m[2];
    let rest = m[3];
    const hasMissed = mark === '-' && MISSED_TAG.test(rest);
    MISSED_TAG.lastIndex = 0;
    const state: TaskState =
      mark === 'x' || mark === 'X'
        ? 'done'
        : hasMissed
          ? 'missed'
          : mark === '-'
            ? 'cancelled'
            : 'open';
    const scheduled = rest.match(SCHEDULED)?.[1] ?? null;
    const doneOn = rest.match(DONE)?.[1] ?? null;
    const cancelledOn = rest.match(CANCELLED)?.[1] ?? null;
    const missedReason =
      state === 'missed' ? findMissedReason(all, line, taskIndent) : null;
    const priority = [...rest].map((c) => PRIORITY[c]).find(Boolean) ?? null;
    const size = (rest.match(SIZE)?.[1] as Size | undefined) ?? null;
    const slipped = [...rest.matchAll(SLIPPED)].map((s) => s[1]);
    const recurrence = rest.match(RECURRENCE)?.[1].trim() || null;
    const id = rest.match(TASK_ID)?.[1] ?? null;
    const blockedBy =
      rest
        .match(BLOCKED_BY)?.[1]
        .split(',')
        .map((x) => x.trim()) ?? [];
    const p = rest.match(PARENT);
    const parent = p ? { target: p[1].trim(), block: p[2] } : null;

    rest = rest
      .replace(PARENT, '')
      .replace(RECURRENCE, '')
      .replace(TASK_ID, '')
      .replace(BLOCKED_BY, '')
      .replace(/🏁\uFE0F?\s*[a-z]+/u, '')
      .replace(DATED_SIGNIFIER, '')
      .replace(PRIORITY_SIGNIFIER, '');
    const blockId = rest.match(BLOCK_ID)?.[1] ?? null;
    rest = rest
      .replace(BLOCK_ID, '')
      .replace(/(?:^|\s)#[SML](?=\s|$)/g, ' ')
      .replace(SLIPPED, ' ')
      .replace(MISSED_TAG, ' ');
    out.push({
      note,
      line,
      text: rest.replace(/\s+/g, ' ').trim(),
      state,
      scheduled,
      doneOn,
      cancelledOn,
      missedReason,
      priority,
      size,
      weight: size ? SIZE_WEIGHTS[size] : 1,
      slipped,
      recurrence,
      id,
      blockedBy,
      blockId,
      parent,
      goal: inGoals && plan !== null && plan.level !== 'day',
      habit: inHabits && plan?.level === 'day',
      links: extractLinks(m[3].replace(PARENT, '')),
    });
  });
  return out;
}
