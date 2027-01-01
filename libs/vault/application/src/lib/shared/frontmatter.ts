import {
  AREA_PROFILE_TYPE,
  completedWorkstreamMove,
  COURSE_LESSON_FRONTMATTER_KEYS,
  COURSE_STATUSES,
  COURSE_TYPE,
  EXPRESSION_STATUSES,
  EXPRESSION_TYPE,
  isCourseLessonPath,
  isWorkstreamPath,
  LESSON_STATUSES,
  noteResolver,
  READING_ITEM_STATUSES,
  READING_ITEM_TYPE,
  SKILL_STATUSES,
  SKILL_TYPE,
  SLIDE_STATUSES,
  SLIDE_TYPE,
  STATUSES,
  type VaultNote,
  VaultTree,
  WORKSTREAM_KINDS,
  WORKSTREAM_STATUSES,
} from '@askesis/vault-domain';
import {
  bodyStartOf,
  byPathOf,
  DAY,
  editableError,
  type EditPlan,
  emptyEditPlan,
  findNote,
  FRONTMATTER,
  hunk,
  read,
} from './note-edits.js';
import { rewriteLinksForMoves } from './rewrite-links.js';

export type FrontmatterValue = string | number | boolean | string[] | null;

const MACHINE_KEYS = [
  'askesis_id',
  'coach_id',
  'converted_from',
  'raw_role',
  'pages',
  'climb',
  'group',
  'groups',
];

function yamlValue(v: Exclude<FrontmatterValue, null>): string {
  if (Array.isArray(v))
    return `[${v.map((x) => JSON.stringify(x)).join(', ')}]`;
  if (typeof v !== 'string') return String(v);
  const plain =
    /^[A-Za-z0-9][A-Za-z0-9 _.,/()'-]*$/.test(v) &&
    !/^(true|false|null|yes|no|on|off|~|[\d.]+)$/i.test(v) &&
    !/\s$/.test(v);
  return plain ? v : JSON.stringify(v);
}

export function setFrontmatter(
  tree: VaultTree,
  notes: VaultNote[],
  path: string,
  set: Record<string, FrontmatterValue>,
): EditPlan {
  const out = emptyEditPlan();
  const byPath = byPathOf(notes);
  const note = findNote(byPath, path);
  if (!note) {
    out.errors.push(`no note ${path}`);
    return out;
  }
  const keys = Object.keys(set ?? {});
  const isLesson =
    note.rawRole === 'lesson' ||
    (isCourseLessonPath(note.path) &&
      note.rawRole !== 'course-index' &&
      note.frontmatter.type !== COURSE_TYPE);
  const where = editableError(note.path);
  if (where) {
    const allowedLessonEdit =
      isLesson &&
      keys.length > 0 &&
      keys.every((k) =>
        (COURSE_LESSON_FRONTMATTER_KEYS as readonly string[]).includes(k),
      );
    if (!allowedLessonEdit) {
      out.errors.push(
        isLesson && keys.length > 0
          ? `${note.path} is a raw course lesson; set_frontmatter only allows ${COURSE_LESSON_FRONTMATTER_KEYS.join(', ')}`
          : where,
      );
      return out;
    }
  }
  if (!keys.length) out.errors.push('nothing to set');
  const effectiveType = 'type' in set ? set.type : note.frontmatter.type;
  const effectiveRawRole = note.frontmatter.raw_role;
  const allowedStatuses =
    effectiveType === SLIDE_TYPE
      ? SLIDE_STATUSES
      : effectiveType === EXPRESSION_TYPE
        ? EXPRESSION_STATUSES
        : effectiveType === AREA_PROFILE_TYPE
          ? null
          : effectiveType === SKILL_TYPE
            ? SKILL_STATUSES
            : effectiveType === READING_ITEM_TYPE
              ? READING_ITEM_STATUSES
              : effectiveType === COURSE_TYPE ||
                  effectiveRawRole === 'course-index'
                ? COURSE_STATUSES
                : effectiveRawRole === 'lesson' || isLesson
                  ? LESSON_STATUSES
                  : isWorkstreamPath(note.path)
                    ? WORKSTREAM_STATUSES
                    : STATUSES;
  for (const k of keys) {
    const v = set[k];
    if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(k))
      out.errors.push(
        `"${k}" is not a frontmatter key this tool writes: letters, digits, - and _`,
      );
    if (MACHINE_KEYS.includes(k))
      out.errors.push(`${k} is written by the vault tools, not by hand`);
    if (
      k === 'status' &&
      v !== null &&
      allowedStatuses &&
      !(allowedStatuses as readonly string[]).includes(String(v))
    )
      out.errors.push(
        `status "${String(v)}" is not one of ${allowedStatuses.join(', ')}`,
      );
    if (
      isWorkstreamPath(note.path) &&
      k === 'kind' &&
      v !== null &&
      !(WORKSTREAM_KINDS as readonly string[]).includes(String(v))
    )
      out.errors.push(
        `kind "${String(v)}" is not one of ${WORKSTREAM_KINDS.join(', ')}`,
      );
    if (
      k === 'deadline' &&
      v !== null &&
      !(typeof v === 'string' && DAY.test(v))
    )
      out.errors.push(`deadline "${String(v)}" is not YYYY-MM-DD`);
    if (
      v !== null &&
      !['string', 'number', 'boolean'].includes(typeof v) &&
      !(Array.isArray(v) && v.every((x) => typeof x === 'string'))
    )
      out.errors.push(
        `${k}: a value is text, a number, true or false, a list of text, or null to remove the key`,
      );
  }
  if (out.errors.length) return out;

  const move =
    set.status === 'finished' ? completedWorkstreamMove(note.path) : null;
  if (move && tree.exists(move.to)) {
    out.errors.push(`${move.to} already exists; cannot move ${move.from}`);
    return out;
  }

  const original = read(tree, note.path);
  out.originals[note.path] = original;
  const nl = original.includes('\r\n') ? '\r\n' : '\n';
  const m = original.match(FRONTMATTER);
  let fm = m ? m[1].split(/\r?\n/) : [];
  if (m && m[1] === '') fm = [];
  for (const k of keys) {
    const v = set[k];
    const i = fm.findIndex((l) => new RegExp(`^${k}\\s*:`).test(l));
    let end = i + 1;
    if (i >= 0)
      while (end < fm.length && /^(\s+\S|-\s|-$)/.test(fm[end])) end++;
    const lines = v === null ? [] : [`${k}: ${yamlValue(v)}`];
    if (i >= 0) fm.splice(i, end - i, ...lines);
    else if (v !== null) fm.push(...lines);
    else
      out.warnings.push(`${k} is not set in ${note.path}; nothing to remove`);
  }
  const block = fm.length ? `---${nl}${fm.join(nl)}${nl}---${nl}` : '';
  const content = m ? block + original.slice(m[0].length) : block + original;
  if (content !== original) out.writes[note.path] = content;

  if (move) {
    out.moves = [move];
    const movedPaths = new Map<string, string>();
    if (move.dir) {
      for (const n of notes)
        if (n.path.startsWith(`${move.from}/`))
          movedPaths.set(
            n.path,
            `${move.to}/${n.path.slice(move.from.length + 1)}`,
          );
    } else {
      movedPaths.set(move.from, move.to);
    }
    const beforeResolver = noteResolver(notes);
    const afterResolver = noteResolver(
      notes.map((n) =>
        movedPaths.has(n.path) ? { ...n, path: movedPaths.get(n.path)! } : n,
      ),
    );
    for (const n of notes) {
      if (editableError(n.path)) continue;
      const base = out.writes[n.path] ?? read(tree, n.path);
      const rewritten = rewriteLinksForMoves(
        base,
        n.path,
        movedPaths.get(n.path) ?? n.path,
        beforeResolver,
        afterResolver,
        movedPaths,
      );
      if (rewritten !== base) {
        if (!(n.path in out.originals))
          out.originals[n.path] = read(tree, n.path);
        out.writes[n.path] = rewritten;
      }
    }
  }

  for (const [p, after] of Object.entries(out.writes)) {
    const before = out.originals[p];
    const target = byPath.get(p);
    out.edits.push(
      ...hunk(p, before, after, target ? bodyStartOf(before, target) : 0),
    );
  }
  return out;
}
