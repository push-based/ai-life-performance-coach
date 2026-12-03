import {
  isRecurrence,
  parseTasks,
  periodOf,
  planning,
  planOf,
  planPathOf,
  type Priority,
  type Size,
  SIZE_WEIGHTS,
  type Task,
  TaskLine,
  type VaultNote,
  VaultTree,
} from '@ai-coach/vault-domain';
import {
  byPathOf,
  DAY,
  type EditPlan,
  emptyEditPlan,
} from '../shared/note-edits.js';
import {
  findTask,
  MISSED_REASON_LINE,
  MISSED_TAG,
  PARENT_LINK,
  plannedNoteError,
  SIGNIFIER_IN_TEXT,
  SIZE_TAG,
  SLIP_TAGS,
  type TaskAddress,
} from './task-edits.js';
import { TaskLineEditor } from './task-line-editor.js';

export interface TaskChanges {
  text?: string;
  size?: Size | null;
  priority?: Priority | null;
  scheduled?: string | null;
  state?: 'open' | 'done' | 'cancelled' | 'missed';
  reason?: string | null;
  parent?: string | null;
  id?: string | null;
  blockedBy?: string[] | null;
  recurrence?: string | null;
}

export interface TaskUpdate extends TaskAddress {
  set: TaskChanges;
}

function parentLink(
  byPath: Map<string, VaultNote>,
  of: Task,
  plan: string,
  value: string,
  what: string,
  errors: string[],
): string | null {
  const ref = planOf(plan);
  const levels = ['year', 'quarter', 'month', 'week', 'day'] as const;
  const up = ref ? levels[levels.indexOf(ref.level) - 1] : undefined;
  const m = value.match(/^([^#]+)#\^([A-Za-z0-9-]+)$/);
  const pp = m ? periodOf(m[1]) : null;
  if (!of.goal || !ref) {
    errors.push(`${what}: only a goal in a plan links a parent goal`);
    return null;
  }
  if (!m || !pp) {
    errors.push(`${what}: parent "${value}" is not <period>#^<block id>`);
    return null;
  }
  if (pp.level !== up) {
    errors.push(
      `${what}: a ${ref.level} goal's parent is a ${up ?? 'nothing'} goal, not a ${pp.level} goal`,
    );
    return null;
  }
  const parentPlan = byPath.get(planPathOf(pp));
  if (
    !parentPlan ||
    !parseTasks(parentPlan.path, parentPlan.body, pp).some(
      (t) => t.goal && t.blockId === m[2],
    )
  ) {
    errors.push(`${what}: no goal ^${m[2]} in ${planPathOf(pp)}`);
    return null;
  }
  return ` ↑ [[${pp.period}#^${m[2]}]]`;
}

function withSize(desc: string, size: Size | null): string {
  const plain = desc.replace(SIZE_TAG, '');
  if (!size) return plain;
  const p = plain.search(/\s*↑\s*\[\[/);
  return p < 0
    ? `${plain.replace(/\s+$/, '')} #${size}`
    : `${plain.slice(0, p)} #${size}${plain.slice(p)}`;
}

function withMissedTag(desc: string, present: boolean): string {
  const plain = desc.replace(MISSED_TAG, '');
  if (!present) return plain;
  const p = plain.search(/\s*↑\s*\[\[/);
  return p < 0
    ? `${plain.replace(/\s+$/, '')} #missed`
    : `${plain.slice(0, p)} #missed${plain.slice(p)}`;
}

export function updateTasks(
  tree: VaultTree,
  notes: VaultNote[],
  updates: TaskUpdate[],
  today: string,
): EditPlan {
  const out = emptyEditPlan();
  if (!updates.length) {
    out.errors.push('give at least one update');
    return out;
  }
  const byPath = byPathOf(notes);
  const p = planning(tree, notes);
  const editor = new TaskLineEditor(tree, out.originals);
  const known = new Map(p.tasks.filter((t) => t.id).map((t) => [t.id!, t]));
  const newIds = new Set(
    updates.map((u) => u.set.id).filter((x): x is string => !!x),
  );

  updates.forEach((u, i) => {
    const what = `update ${i + 1}`;
    const errors: string[] = [];
    const hit = findTask(byPath, u, what, errors);
    const s = u.set ?? {};
    if (hit) {
      const err = plannedNoteError(p, hit.note.path);
      if (err) errors.push(`${what}: ${err}`);
    }
    if (!Object.keys(s).length) errors.push(`${what}: nothing to set`);
    if (
      s.text !== undefined &&
      (!s.text.trim() || SIGNIFIER_IN_TEXT.test(s.text))
    )
      errors.push(
        `${what}: text must be the description only; give priority, dates, recurrence, id and blockedBy as their own fields`,
      );
    if (s.size && !(s.size in SIZE_WEIGHTS))
      errors.push(`${what}: size "${s.size}" is not one of S, M, L`);
    if (s.scheduled && !DAY.test(s.scheduled))
      errors.push(`${what}: scheduled "${s.scheduled}" is not YYYY-MM-DD`);
    if (s.state && !['open', 'done', 'cancelled', 'missed'].includes(s.state))
      errors.push(
        `${what}: state "${s.state}" is not open, done, cancelled or missed`,
      );
    const effectiveState = s.state ?? hit?.task.state;
    if (s.reason !== undefined && s.reason !== null) {
      if (!s.reason.trim() || /[\r\n]/.test(s.reason))
        errors.push(`${what}: reason must be a single non-empty line`);
      else if (hit && effectiveState !== 'missed')
        errors.push(
          `${what}: reason is only for missed tasks; set state: "missed" with it`,
        );
    }
    if (s.recurrence && !isRecurrence(s.recurrence))
      errors.push(
        `${what}: recurrence "${s.recurrence}" is not a Tasks rule such as "every week on Monday"`,
      );
    if (
      s.priority &&
      !['highest', 'high', 'medium', 'low', 'lowest'].includes(s.priority)
    )
      errors.push(
        `${what}: priority "${s.priority}" is not highest, high, medium, low or lowest`,
      );
    if (s.id) {
      if (!/^[A-Za-z0-9_-]+$/.test(s.id))
        errors.push(
          `${what}: id "${s.id}" may hold only letters, digits, - and _`,
        );
      const owner = known.get(s.id);
      if (
        owner &&
        !(hit && owner.note === hit.note.path && owner.line === hit.task.line)
      )
        errors.push(`${what}: id "${s.id}" is already used in ${owner.note}`);
      if (updates.filter((x) => x.set.id === s.id).length > 1)
        errors.push(`${what}: id "${s.id}" is given to more than one task`);
    }
    for (const b of s.blockedBy ?? [])
      if (!known.has(b) && !newIds.has(b))
        errors.push(`${what}: blocked by "${b}", which no task has as its 🆔`);
    if (
      hit &&
      s.recurrence !== null &&
      (s.state === 'done' || s.state === 'cancelled' || s.state === 'missed') &&
      (hit.task.recurrence || s.recurrence)
    ) {
      errors.push(
        `${what}: "${hit.task.text}" repeats (🔁); tick it in Obsidian so Tasks writes its next occurrence, or set recurrence: null to end the habit`,
      );
    }
    const parent =
      hit && s.parent
        ? parentLink(byPath, hit.task, hit.note.path, s.parent, what, errors)
        : null;
    if (hit && s.parent === null && !hit.task.goal)
      errors.push(`${what}: only a goal has a parent goal`);
    if (errors.length || !hit) {
      out.errors.push(...errors);
      return;
    }

    const childBullet =
      s.reason !== undefined
        ? {
            pattern: MISSED_REASON_LINE,
            line: s.reason === null ? null : `- missed: ${s.reason.trim()}`,
          }
        : s.state && s.state !== 'missed'
          ? { pattern: MISSED_REASON_LINE, line: null }
          : undefined;

    const err = editor.edit(
      hit.note,
      hit.task.line,
      (raw) => {
        const line = TaskLine.parse(raw)!;
        if (s.text !== undefined) {
          const keep = line.description.match(SIZE_TAG)?.[0] ?? '';
          const slips = (line.description.match(SLIP_TAGS) ?? []).join('');
          const missed = line.description.match(MISSED_TAG)?.[0] ?? '';
          const up = line.description.match(PARENT_LINK)?.[0] ?? '';
          line.description = `${s.text.trim()}${keep}${slips}${missed}${up}`;
        }
        if (s.size !== undefined)
          line.description = withSize(line.description, s.size);
        if (s.parent !== undefined) {
          line.description = line.description.replace(PARENT_LINK, '');
          line.stripTails(PARENT_LINK);
          if (parent) line.description += parent;
        }
        if (s.priority !== undefined) line.set('priority', s.priority);
        if (s.recurrence !== undefined)
          line.set('recurrence', s.recurrence?.trim() ?? null);
        if (s.id !== undefined) line.set('id', s.id);
        if (s.blockedBy !== undefined)
          line.set(
            'blockedBy',
            s.blockedBy?.length ? s.blockedBy.join(',') : null,
          );
        if (s.scheduled !== undefined) line.set('scheduled', s.scheduled);
        if (s.state === 'open') {
          line.setStatus(' ');
          line.set('done', null);
          line.set('cancelled', null);
          line.description = withMissedTag(line.description, false);
          line.stripTails(MISSED_TAG);
        }
        if (s.state === 'done') {
          line.setStatus('x');
          line.set('cancelled', null);
          line.description = withMissedTag(line.description, false);
          line.stripTails(MISSED_TAG);
          if (!line.get('done')) line.set('done', today);
        }
        if (s.state === 'cancelled') {
          line.setStatus('-');
          line.set('done', null);
          line.description = withMissedTag(line.description, false);
          line.stripTails(MISSED_TAG);
          if (!line.get('cancelled')) line.set('cancelled', today);
        }
        if (s.state === 'missed') {
          line.setStatus('-');
          line.set('done', null);
          line.stripTails(MISSED_TAG);
          line.description = withMissedTag(line.description, true);
          if (!line.get('cancelled')) line.set('cancelled', today);
        }
        return line.toString();
      },
      true,
      childBullet,
    );
    if (err) out.errors.push(`${what}: ${err}`);
  });
  out.edits = editor.edits;
  Object.assign(out.writes, editor.writes());
  if (!out.errors.length && !out.edits.length)
    out.warnings.push('every task already reads as asked; nothing changes');
  return out;
}
