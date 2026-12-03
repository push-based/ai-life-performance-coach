import { posix } from '@ai-coach/util-path';
import type {
  SessionRecord,
  VaultNote,
  VaultTree,
} from '@ai-coach/vault-domain';
import { safeName } from '../filing/index.js';
import { CONCEPTS_FOLDER } from '../concept/index.js';
import {
  CLIMB_STEPS,
  climbOf,
  conceptBook,
  conceptBooks,
  groupOf,
  isConceptNote,
  structureOf,
  withClimb,
  type ConceptClimb,
} from '../climb/index.js';
import {
  emptyClimbPlan,
  refreshClimbs,
  type ClimbWritePlan,
} from './shared.js';
import { listTopics } from './structure-writes.js';

export const SKETCHES_FOLDER = posix.join(CONCEPTS_FOLDER, 'Sketches');
export const MAX_SKETCH_BYTES = 4 * 1024 * 1024;
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function climbs(
  notes: VaultNote[],
  sessions: SessionRecord[],
  note?: string,
): ConceptClimb[] | { error: string } {
  const concepts = notes.filter(isConceptNote);
  if (!note) return concepts.map((c) => climbOf(c, notes, sessions));
  const c = concepts.find(
    (n) =>
      n.path === note ||
      n.title === note ||
      posix.basename(n.path, '.md') === note,
  );
  return c
    ? [climbOf(c, notes, sessions)]
    : { error: `${note} is not a concept note` };
}

export function rebuildClimbs(
  tree: VaultTree,
  notes: VaultNote[],
  sessions: SessionRecord[],
): ClimbWritePlan {
  const plan = emptyClimbPlan();
  refreshClimbs(
    tree,
    notes,
    sessions,
    plan,
    notes.filter(isConceptNote).map((n) => n.path),
  );
  return plan;
}

export function conceptWithClimb(
  tree: VaultTree,
  path: string,
  content: string,
  notes: VaultNote[],
  sessions: SessionRecord[],
): string {
  const note = tree.noteOf(path, content);
  const c = climbOf(note, [...notes, note], sessions);
  return CLIMB_STEPS.some((s) => c.steps[s])
    ? withClimb(content, c.steps)
    : content;
}

export interface ClimbView {
  concepts: (ConceptClimb & { book: string | null; group: string | null })[];
  books: {
    book: string;
    kind: 'book' | 'topic';
    concepts: { path: string; title: string }[];
    candidates: { path: string; title: string }[];
    structure: string | null;
  }[];
  sketches: { path: string; name: string }[];
}

export function climbView(
  notes: VaultNote[],
  sessions: SessionRecord[],
  sketchFiles: string[],
): ClimbView {
  const concepts = notes.filter(isConceptNote).map((c) => ({
    ...climbOf(c, notes, sessions),
    book: conceptBook(c, notes),
    group: groupOf(c, notes),
  }));
  const ref = (c: { path: string; title: string }) => ({
    path: c.path,
    title: c.title,
  });
  const byBook = new Map<string, { path: string; title: string }[]>();
  for (const c of concepts)
    for (const b of c.books) byBook.set(b, [...(byBook.get(b) ?? []), ref(c)]);
  const structures = notes
    .map(structureOf)
    .filter((s): s is NonNullable<typeof s> => s !== null);
  const books = [...byBook.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([book, cs]) => ({
      book,
      kind: 'book' as const,
      concepts: cs,
      candidates: cs,
      structure: structures.find((s) => s.book === book)?.path ?? null,
    }));
  const topics = listTopics(notes).map((t) => ({
    book: t.topic,
    kind: 'topic' as const,
    concepts: concepts.filter((c) => t.concepts.includes(c.path)).map(ref),
    candidates: concepts.map(ref),
    structure: t.path,
  }));
  return {
    concepts,
    books: [...topics, ...books],
    sketches: sketchFiles.map((p) => ({
      path: p,
      name: posix.basename(p, '.png'),
    })),
  };
}

export function revealStructure(notes: VaultNote[], name: string) {
  const s =
    notes.map(structureOf).find((x) => x?.book === name || x?.topic === name) ??
    null;
  if (!s) return null;
  const title = (p: string) =>
    notes.find((n) => n.path === p)?.title ?? posix.basename(p, '.md');
  return {
    path: s.path,
    kind: s.topic ? 'topic' : 'book',
    groups: s.groups.map((g) => ({
      name: g.name,
      concepts: g.concepts.map((c) => ({ path: c, title: title(c) })),
    })),
    buildsOn: s.buildsOn,
    title,
  };
}

export interface SketchPlan {
  errors: string[];
  path: string | null;
  bytes: number;
}

export function planSketch(
  tree: VaultTree,
  notes: VaultNote[],
  target: string,
  png: Uint8Array,
  date: string,
): SketchPlan {
  const plan: SketchPlan = { errors: [], path: null, bytes: png.length };
  const concept = notes
    .filter(isConceptNote)
    .find((c) => c.path === target || c.title === target);
  const book = concept
    ? null
    : (notes
        .filter(isConceptNote)
        .flatMap((c) => conceptBooks(c, notes))
        .find((b) => b === target) ?? null);
  if (!concept && !book)
    plan.errors.push(
      `${target} is neither a concept note nor a book with concept notes`,
    );
  if (png.length < PNG.length || PNG.some((b, i) => png[i] !== b))
    plan.errors.push('a sketch is a PNG image');
  if (png.length > MAX_SKETCH_BYTES)
    plan.errors.push(
      `a sketch is at most ${MAX_SKETCH_BYTES / 1024 / 1024} MB`,
    );
  if (plan.errors.length) return plan;
  const base = `${safeName(concept?.title ?? book!) ?? 'Sketch'} ${date}`;
  let path = posix.join(SKETCHES_FOLDER, `${base}.png`);
  for (let n = 2; tree.exists(path); n++)
    path = posix.join(SKETCHES_FOLDER, `${base} (${n}).png`);
  plan.path = path;
  return plan;
}
