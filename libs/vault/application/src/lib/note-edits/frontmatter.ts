import {
  isWorkstreamPath,
  STATUSES,
  WORKSTREAM_STATUSES,
  type VaultNote,
  type VaultTree,
} from '@ai-coach/vault-domain';
import {
  bodyStartOf,
  byPathOf,
  DAY,
  editableError,
  emptyEditPlan,
  findNote,
  FRONTMATTER,
  hunk,
  read,
  type EditPlan,
} from './shared.js';

export type FrontmatterValue = string | number | boolean | string[] | null;

const MACHINE_KEYS = [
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
  const note = findNote(byPathOf(notes), path);
  if (!note) {
    out.errors.push(`no note ${path}`);
    return out;
  }
  const where = editableError(note.path);
  if (where) {
    out.errors.push(where);
    return out;
  }
  const keys = Object.keys(set ?? {});
  if (!keys.length) out.errors.push('nothing to set');
  for (const k of keys) {
    const v = set[k];
    if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(k))
      out.errors.push(
        `"${k}" is not a frontmatter key this tool writes: letters, digits, - and _`,
      );
    if (MACHINE_KEYS.includes(k))
      out.errors.push(`${k} is written by the vault tools, not by hand`);
    const allowedStatuses = isWorkstreamPath(note.path)
      ? WORKSTREAM_STATUSES
      : STATUSES;
    if (
      k === 'status' &&
      v !== null &&
      !(allowedStatuses as readonly string[]).includes(String(v))
    )
      out.errors.push(
        `status "${String(v)}" is not one of ${allowedStatuses.join(', ')}`,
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
  out.edits = hunk(note.path, original, content, bodyStartOf(original, note));
  return out;
}
