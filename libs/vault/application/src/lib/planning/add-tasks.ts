import {
  noteResolver,
  planning,
  planOf,
  type Size,
  SIZE_WEIGHTS,
  TaskLine,
  type VaultNote,
  VaultTree,
} from '@ai-coach/vault-domain';
import {
  byPathOf,
  DAY,
  type EditPlan,
  emptyEditPlan,
  findNote,
  FRONTMATTER,
  HEADING,
  hunk,
  read,
} from '../shared/note-edits.js';
import {
  findTask,
  plannedNoteError,
  SIGNIFIER_IN_TEXT,
  type TaskAddress,
} from './task-edits.js';
import {
  applyFields,
  checkTaskIds,
  type TaskFields,
  wikilinkTo,
} from './task-line-editor.js';

export interface NewTask extends TaskFields {
  text: string;
  size?: Size;
  scheduled?: string;
  links?: string[];
}

export interface AddTasksInput {
  note: string;
  heading?: string;
  level?: number;
  parent?: Omit<TaskAddress, 'note'>;
  tasks: NewTask[];
}

const indentOf = (line: string) => line.match(/^\s*/)![0];

interface Heading {
  i: number;
  level: number;
  name: string;
}

function headingsOf(lines: string[]): Heading[] {
  const out: Heading[] = [];
  let fenced = false;
  lines.forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) {
      fenced = !fenced;
      return;
    }
    const m = !fenced && l.match(HEADING);
    if (m) out.push({ i, level: m[1].length, name: m[2].trim() });
  });
  return out;
}

function headingPath(hs: Heading[], h: Heading): string {
  const path = [h.name];
  let level = h.level;
  for (let k = hs.indexOf(h) - 1; k >= 0 && level > 1; k--)
    if (hs[k].level < level) {
      path.unshift(hs[k].name);
      level = hs[k].level;
    }
  return path.join('/');
}

function addUnderHeading(
  body: string,
  heading: string,
  level: number | undefined,
  add: string[],
): { body: string } | { error: string } {
  const all = body.split('\n');
  const hs = headingsOf(all);
  const name = heading.replace(/^#+\s*/, '').trim();
  const same = (h: Heading, n: string) =>
    h.name.toLowerCase() === n.toLowerCase();

  const parts =
    hs.some((h) => same(h, name)) || !name.includes('/')
      ? [name]
      : name
          .split('/')
          .map((x) => x.trim())
          .filter(Boolean);
  let parent: Heading | null = null;
  let from = 0;
  let to = all.length;
  for (const [k, part] of parts.entries()) {
    const hits = hs.filter(
      (h) =>
        h.i >= from &&
        h.i < to &&
        h.level > (parent?.level ?? 0) &&
        same(h, part),
    );
    if (hits.length > 1) {
      const paths = hits.map((h) => `"${headingPath(hs, h)}"`);
      return {
        error: `${hits.length} sections are headed "${parts.slice(0, k + 1).join('/')}": ${paths.join(', ')}; give the heading as a path to one of them, e.g. ${paths[0]}`,
      };
    }
    if (!hits.length) {
      if (k < parts.length - 1)
        return {
          error: `no section "${part}"${parent ? ` under "${headingPath(hs, parent)}"` : ''}; only the last part of a heading path is created`,
        };
      const lvl = level ?? (parent ? Math.min(parent.level + 1, 6) : 2);
      if (parent && lvl <= parent.level)
        return {
          error: `a level ${lvl} heading cannot go under "${headingPath(hs, parent)}", which is level ${parent.level}`,
        };
      let last = to - 1;
      while (last >= from && all[last].trim() === '') last--;
      const before = all.slice(0, last + 1);
      const rest = all.slice(last + 1);
      const created = [
        ...(before.length ? [''] : []),
        `${'#'.repeat(lvl)} ${part}`,
        '',
        ...add,
      ];
      return {
        body: [
          ...before,
          ...created,
          ...(rest.length
            ? rest[0].trim() === ''
              ? rest
              : ['', ...rest]
            : ['']),
        ].join('\n'),
      };
    }
    parent = hits[0];
    from = parent.i + 1;
    const next = hs.find((h) => h.i > parent!.i && h.level <= parent!.level);
    to = next ? next.i : all.length;
  }
  const h = parent!;
  if (level !== undefined && level !== h.level)
    return {
      error: `"${headingPath(hs, h)}" exists at level ${h.level}, not ${level}`,
    };
  const sub = hs.find((x) => x.i > h.i && x.i < to);
  const end = sub ? sub.i : to;
  let last = end - 1;
  while (last > h.i && all[last].trim() === '') last--;
  const after = all.slice(last + 1);
  const lines = last === h.i ? ['', ...add] : add;
  return {
    body: [
      ...all.slice(0, last + 1),
      ...lines,
      ...(after.length && after[0].trim() !== ''
        ? ['']
        : after.length
          ? []
          : ['']),
      ...after,
    ].join('\n'),
  };
}

export function addTasks(
  tree: VaultTree,
  notes: VaultNote[],
  input: AddTasksInput,
): EditPlan {
  const out = emptyEditPlan();
  const byPath = byPathOf(notes);
  const note = findNote(byPath, input.note);
  if (!note) {
    out.errors.push(`no note ${input.note}`);
    return out;
  }
  const p = planning(tree, notes);
  const where = plannedNoteError(p, note.path);
  if (where) {
    out.errors.push(where);
    return out;
  }
  if (!input.tasks?.length) {
    out.errors.push('give at least one task');
    return out;
  }
  if (input.heading && input.parent) {
    out.errors.push(
      'give heading or parent, not both: subtasks go under their parent wherever it is',
    );
    return out;
  }
  if (
    input.level !== undefined &&
    (!input.heading ||
      !Number.isInteger(input.level) ||
      input.level < 2 ||
      input.level > 6)
  ) {
    out.errors.push('level is a heading level from 2 to 6, given with heading');
    return out;
  }
  const inPlan = planOf(note.path) !== null;
  const resolver = noteResolver(notes);
  const owners = new Set<string>();
  for (const pr of p.projects) {
    if (pr.note) owners.add(pr.note);
    for (const w of pr.workstreams) w.notes.forEach((n) => owners.add(n));
  }
  for (const a of p.areas) a.notes.forEach((n) => owners.add(n));

  out.errors.push(
    ...checkTaskIds(
      p,
      input.tasks.map((t) => ({
        what: `task "${t.text}"`,
        id: t.id,
        blockedBy: t.blockedBy,
      })),
    ),
  );
  const original = read(tree, note.path);
  out.originals[note.path] = original;
  const file = original.split('\n');
  const bodyStart = file.length - note.body.split('\n').length;

  let at = -1;
  let indent = '';
  if (input.parent) {
    const hit = findTask(
      byPath,
      { note: note.path, ...input.parent },
      'parent',
      out.errors,
    );
    if (hit) {
      const i = bodyStart + hit.task.line;
      const base = indentOf(file[i]).length;
      let end = i + 1;
      while (
        end < file.length &&
        file[end].trim() !== '' &&
        indentOf(file[end]).length > base
      )
        end++;
      at = end;
      indent = end > i + 1 ? indentOf(file[i + 1]) : `${indentOf(file[i])}\t`;
    }
  }

  const lines: string[] = [];
  for (const t of input.tasks) {
    const what = `task "${t.text}"`;
    if (!t.text?.trim() || SIGNIFIER_IN_TEXT.test(t.text)) {
      out.errors.push(
        `${what}: text must be the description only; give priority, dates, recurrence, id and blockedBy as their own fields`,
      );
      continue;
    }
    if (t.size && !(t.size in SIZE_WEIGHTS))
      out.errors.push(`${what}: size "${t.size}" is not one of S, M, L`);
    if (t.scheduled && !DAY.test(t.scheduled))
      out.errors.push(`${what}: scheduled "${t.scheduled}" is not YYYY-MM-DD`);
    const links = (t.links ?? []).map((l, i) => {
      const target = resolver.resolve(note.path, {
        kind: 'wikilink',
        target: l.replace(/\.md$/, ''),
      });
      if (!target) {
        out.errors.push(`${what}: no note "${l}" to link`);
        return '';
      }
      if (i === 0 && inPlan && !owners.has(target))
        out.errors.push(
          `${what}: in a plan the first link is a project, workstream or area; "${l}" is not one`,
        );
      return wikilinkTo(resolver, note.path, target);
    });
    if (inPlan && !links.length)
      out.errors.push(
        `${what}: a task in a plan links its project, workstream or area as the first of links`,
      );
    const line = TaskLine.create(
      indent,
      `${t.text.trim()}${links.length ? ` ${links.join(' ')}` : ''}${t.size ? ` #${t.size}` : ''}`,
    );
    out.errors.push(...applyFields(line, t, what));
    lines.push(line.toString());
  }
  if (out.errors.length) return out;

  let content: string;
  if (at >= 0)
    content = [...file.slice(0, at), ...lines, ...file.slice(at)].join('\n');
  else if (input.heading) {
    const fm = original.match(FRONTMATTER)?.[0] ?? '';
    const r = addUnderHeading(
      original.slice(fm.length),
      input.heading,
      input.level,
      lines,
    );
    if ('error' in r) {
      out.errors.push(r.error);
      return out;
    }
    content = fm + r.body;
  } else content = `${original.replace(/\n*$/, '\n')}${lines.join('\n')}\n`;
  out.writes[note.path] = content;
  out.edits = hunk(note.path, original, content, bodyStart);
  return out;
}
