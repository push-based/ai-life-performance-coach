import { parseTasks, type VaultNote, VaultTree } from '@ai-coach/vault-domain';
import {
  bodyStartOf,
  byPathOf,
  editableError,
  type EditPlan,
  emptyEditPlan,
  findNote,
  FRONTMATTER,
  HEADING,
  hunk,
  read,
} from '../shared/note-edits.js';

export interface EditNoteInput {
  note: string;
  edits?: { old: string; new: string }[];
  heading?: string;
  content?: string;
  mode?: 'replace' | 'append';
}

function taskLinesOf(body: string): string {
  const lines = body.split('\n');
  return parseTasks('', body)
    .map((t) => lines[t.line].replace(/\r$/, ''))
    .sort()
    .join('\n');
}

const TASKS_ARE_TASK_TOOLS =
  'tasks are changed with update_task (include_closed: true reaches a done or cancelled one) and added with add_tasks, which keep their Tasks signifiers intact';

export function editNote(
  tree: VaultTree,
  notes: VaultNote[],
  input: EditNoteInput,
): EditPlan {
  const out = emptyEditPlan();
  const note = findNote(byPathOf(notes), input.note);
  if (!note) {
    out.errors.push(`no note ${input.note}`);
    return out;
  }
  const where = editableError(note.path);
  if (where) {
    out.errors.push(where);
    return out;
  }
  const bySection = input.heading !== undefined;
  if (bySection === !!input.edits?.length) {
    out.errors.push('give either edits or heading with content and mode');
    return out;
  }

  const original = read(tree, note.path);
  out.originals[note.path] = original;
  const fm = original.match(FRONTMATTER)?.[0] ?? '';
  let body = original.slice(fm.length);

  if (!bySection) {
    input.edits!.forEach((e, i) => {
      if (!e.old) {
        out.errors.push(
          `edit ${i + 1}: old is empty; give the exact text to replace`,
        );
        return;
      }
      const count = body.split(e.old).length - 1;
      if (count !== 1) {
        out.errors.push(
          `edit ${i + 1}: the text occurs ${count} times in the body of ${note.path}; it must occur exactly once${fm.includes(e.old) ? " (frontmatter is set_frontmatter's)" : ''}`,
        );
        return;
      }
      const next = body.replace(e.old, () => e.new);
      if (taskLinesOf(next) !== taskLinesOf(body)) {
        out.errors.push(
          `edit ${i + 1}: it changes a task line; ${TASKS_ARE_TASK_TOOLS}`,
        );
        return;
      }
      body = next;
    });
  } else {
    if (
      input.content === undefined ||
      !input.mode ||
      !['replace', 'append'].includes(input.mode)
    ) {
      out.errors.push(
        'a section edit needs content and mode: replace or append',
      );
      return out;
    }
    const was = body;
    const lines = body.split('\n');
    const want = input
      .heading!.replace(/^#+\s*/, '')
      .trim()
      .toLowerCase();
    const hits = lines
      .map((l, i) => ({ i, m: l.match(HEADING) }))
      .filter((x) => x.m && x.m[2].trim().toLowerCase() === want);
    const text = input.content.replace(/\n+$/, '');
    if (hits.length > 1) {
      out.errors.push(
        `${hits.length} sections in ${note.path} are headed "${input.heading}"; edit them with edits instead`,
      );
      return out;
    }
    if (!hits.length) {
      body = `${body.replace(/\n*$/, '\n')}\n## ${input.heading!.replace(/^#+\s*/, '').trim()}\n\n${text}\n`;
      out.warnings.push(
        `no section "${input.heading}" in ${note.path}; it is added at the end`,
      );
    } else {
      const { i, m } = hits[0];
      const level = m![1].length;
      let end = lines.findIndex(
        (l, j) => j > i && (l.match(HEADING)?.[1].length ?? 7) <= level,
      );
      if (end < 0) end = lines.length;
      let last = end - 1;
      while (last > i && lines[last].trim() === '') last--;
      if (input.mode === 'append' && last > i) {
        body = [
          ...lines.slice(0, last + 1),
          text,
          ...lines.slice(last + 1),
        ].join('\n');
      } else {
        const rest = lines.slice(end);
        body = [
          ...lines.slice(0, i + 1),
          '',
          text,
          ...(rest.length ? ['', ...rest] : ['']),
        ].join('\n');
      }
    }
    if (taskLinesOf(body) !== taskLinesOf(was))
      out.errors.push(
        `the section edit changes task lines; ${TASKS_ARE_TASK_TOOLS}`,
      );
  }
  if (out.errors.length) return out;
  const content = fm + body;
  if (content !== original) out.writes[note.path] = content;
  else out.warnings.push('the note already reads as asked; nothing changes');
  out.edits = hunk(note.path, original, content, bodyStartOf(original, note));
  return out;
}
