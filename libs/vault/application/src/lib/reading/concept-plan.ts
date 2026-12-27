import { posix } from '@ai-coach/util-path';
import {
  checkPassages,
  classify,
  type ConceptInput,
  CONCEPTS_FOLDER,
  fold,
  isHandwrittenNotePath,
  MAX_ASSERTIONS,
  MAX_BUZZWORDS,
  MAX_PASSAGES,
  type PassageCheck,
  renderConcept,
  type VaultNote,
  VaultTree,
  withoutSummaries,
} from '@ai-coach/vault-domain';
import type { NoteStore } from '../ports/note-store.js';
import { safeName } from '../shared/names.js';

const nonEmpty = (
  xs: unknown,
  key: string,
  max: number,
  min: number,
  errors: string[],
) => {
  if (
    !Array.isArray(xs) ||
    xs.some((x) => typeof x !== 'string' || !x.trim())
  ) {
    errors.push(`${key} must be a list of non-empty strings`);
    return;
  }
  if (xs.length < min || xs.length > max)
    errors.push(`${key} takes ${min} to ${max} entries, got ${xs.length}`);
};

const STOP = new Set(
  'that this with from then than into onto each every your their they them there which what when where while within about only more most some also have been being will would could should does done learner user reader student author'.split(
    ' ',
  ),
);

function contentWords(text: string): Set<string> {
  return new Set(
    (fold(text).match(/\p{L}+/gu) ?? [])
      .filter((w) => w.length >= 4 && !STOP.has(w))
      .map((w) => w.replace(/(?:ing|ed|es|s)$/, '')),
  );
}

function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    if (Math.min(...cur) > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

const ABOUT_SOMEONE =
  /^\s*(?:the\s+)?(?:learner|user|reader|student|author)\b|\bthe\s+(?:learner|user|reader|student)\b/i;

export function conceptWarnings(
  input: ConceptInput,
  notes: VaultNote[],
): string[] {
  const warnings: string[] = [];
  const inputPassages = input.passages ?? [];
  inputPassages.forEach((p, i) => {
    const quote = p.quote.trim();
    const words = fold(quote).split(' ').filter(Boolean).length;
    const ends = /[.!?]["'”’)\]]*$|(?:\.\.\.|…)\]?$/.test(quote);
    const starts = !/^["'“‘(]?\p{Ll}/u.test(quote);
    if (words < 6 || !ends || !starts) {
      warnings.push(
        `passages[${i}] "${quote.slice(0, 60)}${quote.length > 60 ? '…' : ''}" is a fragment, not a whole sentence, so a study hint built from it says little; quote the sentence it sits in (marked_passages gives the user's marks as whole sentences)`,
      );
    }
  });
  input.core_assertions.forEach((a, i) => {
    if (ABOUT_SOMEONE.test(a))
      warnings.push(
        `core_assertions[${i}] describes what the learner or author does; state the idea itself, so a judge can check an explanation against it`,
      );
  });
  const words = input.core_assertions.map(contentWords);
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1; j < words.length; j++) {
      const shared = [...words[i]].filter((w) => words[j].has(w)).length;
      if (
        shared >= 3 &&
        shared / Math.min(words[i].size, words[j].size) >= 0.7
      ) {
        warnings.push(
          `core_assertions[${i}] and core_assertions[${j}] say nearly the same thing; merge them`,
        );
      }
    }
  }
  if (!(input.forbidden_buzzwords ?? []).length) {
    warnings.push(
      "forbidden_buzzwords is empty, so an explanation may lean on the author's own terms; ban the coined labels and the words of the title",
    );
  }
  const cited = new Set(inputPassages.map((p) => p.note));
  const source = new Set(
    notes
      .filter((n) => cited.has(n.path))
      .flatMap((n) => fold(withoutSummaries(n.body)).match(/\p{L}+/gu) ?? []),
  );
  if (source.size) {
    for (const word of new Set(fold(input.title).match(/\p{L}{5,}/gu) ?? [])) {
      if (source.has(word)) continue;
      const near = [...source]
        .filter((w) => w[0] === word[0] && w.length >= 5)
        .map((w) => ({ w, d: distance(word, w, 2) }))
        .filter((x) => x.d <= 2)
        .sort((a, b) => a.d - b.d)[0];
      if (near)
        warnings.push(
          `title word "${word}" is not in the source; did you mean "${near.w}"?`,
        );
    }
  }
  return warnings;
}

export function planConcept(
  tree: VaultTree,
  notes: VaultNote[],
  input: ConceptInput,
  date: string,
): ConceptPlan {
  const errors: string[] = [];
  const name = safeName(input.title ?? '');
  if (!name)
    errors.push(
      'title must contain a character other than those Obsidian forbids in a file name',
    );
  if (typeof input.summary !== 'string' || !input.summary.trim())
    errors.push('summary is empty; write the idea in your own words');
  nonEmpty(input.core_assertions, 'core_assertions', MAX_ASSERTIONS, 1, errors);
  nonEmpty(
    input.forbidden_buzzwords ?? [],
    'forbidden_buzzwords',
    MAX_BUZZWORDS,
    0,
    errors,
  );
  const rawPassages = input.passages ?? [];
  const rawFromNotes = input.from_notes ?? [];
  if (!Array.isArray(rawPassages)) errors.push('passages must be a list');
  else if (rawPassages.length > MAX_PASSAGES)
    errors.push(`at most ${MAX_PASSAGES} passages, got ${rawPassages.length}`);
  else if (rawPassages.length === 0 && rawFromNotes.length === 0)
    errors.push(
      'a concept note needs at least one passage from a raw resource or at least one note in from_notes',
    );

  const folder = posix.normalize(
    (input.folder ?? CONCEPTS_FOLDER).replace(/\/+$/, ''),
  );
  const at = classify(`${folder}/x.md`);
  if (folder.startsWith('..') || at.bucket !== 'resources' || at.raw)
    errors.push(`${folder} is not a folder under 3.Resources outside 0.Raw`);

  const byPath = new Map(notes.map((n) => [n.path, n]));
  for (const n of input.from_notes ?? []) {
    const note = byPath.get(n);
    if (!note) errors.push(`from_notes: no note ${n}`);
    else if (note.raw && !isHandwrittenNotePath(note.path))
      errors.push(
        `from_notes: ${n} is a raw resource; name your own reading notes`,
      );
  }

  const passages = Array.isArray(rawPassages)
    ? checkPassages(notes, rawPassages)
    : [];
  passages.forEach((p, i) => {
    if (!p.found) errors.push(`passages[${i}]: ${p.problem}`);
  });

  const path = name ? posix.join(folder, `${name}.md`) : null;
  const collisions = path && tree.exists(path) ? [path] : [];
  const clean = !errors.length && path;
  return {
    path,
    errors,
    warnings: errors.length ? [] : conceptWarnings(input, notes),
    collisions,
    passages,
    content: clean
      ? renderConcept(
          input,
          passages.map(({ found: _f, problem: _p, ...p }) => p),
          notes,
          date,
        )
      : null,
  };
}

export async function executeConcept(
  store: NoteStore,
  plan: ConceptPlan,
): Promise<void> {
  if (
    plan.errors.length ||
    plan.collisions.length ||
    !plan.path ||
    !plan.content
  )
    throw new Error('refusing to write a plan with errors or collisions');
  await store.writeText(plan.path, plan.content, { create: true });
}

export interface ConceptPlan {
  path: string | null;
  errors: string[];
  warnings: string[];
  collisions: string[];
  passages: PassageCheck[];
  content: string | null;
}
