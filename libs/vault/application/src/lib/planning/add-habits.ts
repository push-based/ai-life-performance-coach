import {
  HABIT_RULES,
  habitDays,
  habitKey,
  HABITS_HEADING,
  parseHabits,
  planning,
  planOf,
  type VaultNote,
  VaultTree,
} from '@ai-coach/vault-domain';
import {
  addToSection,
  bodyStartOf,
  byPathOf,
  type EditPlan,
  emptyEditPlan,
  findNote,
  FRONTMATTER,
  hunk,
  read,
} from '../shared/note-edits.js';
import { plannedNoteError, SIGNIFIER_IN_TEXT } from './task-edits.js';

export interface NewHabit {
  text: string;
  rule: string;
}

export interface AddHabitsInput {
  note: string;
  habits: NewHabit[];
}

export function addHabits(
  tree: VaultTree,
  notes: VaultNote[],
  input: AddHabitsInput,
): EditPlan {
  const out = emptyEditPlan();
  const note = findNote(byPathOf(notes), input.note);
  if (!note) {
    out.errors.push(`no note ${input.note}`);
    return out;
  }
  if (planOf(note.path)) {
    out.errors.push(
      `${note.path} is a plan; a habit is defined in its workstream, area or project note, and plan_period checks it off in the day plans`,
    );
    return out;
  }
  const where = plannedNoteError(planning(tree, notes), note.path);
  if (where) {
    out.errors.push(where);
    return out;
  }
  if (!input.habits?.length) {
    out.errors.push('give at least one habit');
    return out;
  }
  const taken = new Set(
    parseHabits(note.body).habits.map((h) => habitKey(h.text)),
  );
  const lines: string[] = [];
  for (const h of input.habits) {
    const what = `habit "${h.text}"`;
    if (
      !h.text?.trim() ||
      SIGNIFIER_IN_TEXT.test(h.text) ||
      /\[\[|#[SML]\b/.test(h.text)
    ) {
      out.errors.push(
        `${what}: text is what is done, without links, size or signifiers`,
      );
      continue;
    }
    if (!habitDays(h.rule ?? '')) {
      out.errors.push(`${what}: rule "${h.rule}" is not one of ${HABIT_RULES}`);
      continue;
    }
    const key = habitKey(h.text);
    if (taken.has(key)) {
      out.errors.push(`${what}: ${note.path} already defines it`);
      continue;
    }
    taken.add(key);
    lines.push(`- ${h.text.trim()} 🔁 ${h.rule.trim().replace(/\s+/g, ' ')}`);
  }
  if (out.errors.length) return out;
  const original = read(tree, note.path);
  out.originals[note.path] = original;
  const fm = original.match(FRONTMATTER)?.[0] ?? '';
  const content =
    fm + addToSection(original.slice(fm.length), HABITS_HEADING, lines);
  out.writes[note.path] = content;
  out.edits = hunk(note.path, original, content, bodyStartOf(original, note));
  return out;
}
