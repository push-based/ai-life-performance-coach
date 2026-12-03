import type { VaultNote } from '@ai-coach/vault-domain';
import { STRUCTURE_TYPE } from './evidence.js';

export interface StructureGroup {
  name: string;
  concepts: string[];
}

export interface Structure {
  path: string;
  book: string | null;
  topic: string | null;
  date: string;
  groups: StructureGroup[];
  buildsOn: { from: string; to: string }[];
}

export function structureOf(n: VaultNote): Structure | null {
  const fm = n.frontmatter;
  if (fm.type !== STRUCTURE_TYPE) return null;
  const book =
    typeof fm.book === 'string' && fm.book.trim() ? fm.book.trim() : null;
  const topic =
    typeof fm.topic === 'string' && fm.topic.trim() ? fm.topic.trim() : null;
  if (!book === !topic) return null;
  const groups: StructureGroup[] = [];
  for (const g of Array.isArray(fm.groups) ? fm.groups : []) {
    const r = g as Record<string, unknown>;
    if (typeof r?.name !== 'string') continue;
    groups.push({
      name: r.name,
      concepts: Array.isArray(r.concepts)
        ? r.concepts.filter((c): c is string => typeof c === 'string')
        : [],
    });
  }
  const buildsOn: Structure['buildsOn'] = [];
  for (const e of Array.isArray(fm.builds_on) ? fm.builds_on : []) {
    const r = e as Record<string, unknown>;
    if (typeof r?.from === 'string' && typeof r?.to === 'string')
      buildsOn.push({ from: r.from, to: r.to });
  }
  return {
    path: n.path,
    book,
    topic,
    date: typeof fm.date === 'string' ? fm.date : '',
    groups,
    buildsOn,
  };
}

function findCycle(edges: Map<string, string[]>): string[] | null {
  const state = new Map<string, 1 | 2>();
  const stack: string[] = [];
  const visit = (n: string): string[] | null => {
    state.set(n, 1);
    stack.push(n);
    for (const m of edges.get(n) ?? []) {
      if (state.get(m) === 1) return [...stack.slice(stack.indexOf(m)), m];
      if (!state.has(m)) {
        const c = visit(m);
        if (c) return c;
      }
    }
    stack.pop();
    state.set(n, 2);
    return null;
  };
  for (const n of edges.keys())
    if (!state.has(n)) {
      const c = visit(n);
      if (c) return c;
    }
  return null;
}

export function structureErrors(
  groups: StructureGroup[],
  buildsOn: { from: string; to: string }[],
  bookConcepts: string[] | null,
): string[] {
  const errors: string[] = [];
  if (groups.length < 2 || groups.length > 7)
    errors.push(`a structure has 2 to 7 groups, got ${groups.length}`);
  const names = new Set<string>();
  const placed = new Map<string, string>();
  for (const g of groups) {
    const name = g.name?.trim();
    if (!name) {
      errors.push('every group needs a name');
      continue;
    }
    if (names.has(name.toLowerCase()))
      errors.push(`group "${name}" is named twice`);
    names.add(name.toLowerCase());
    if (!g.concepts.length) errors.push(`group "${name}" is empty`);
    for (const c of g.concepts) {
      const was = placed.get(c);
      if (was)
        errors.push(
          `${c} is in both "${was}" and "${name}"; every concept is in exactly one group`,
        );
      else placed.set(c, name);
      if (bookConcepts && !bookConcepts.includes(c))
        errors.push(`${c} is not a concept note of this book`);
    }
  }
  for (const c of bookConcepts ?? [])
    if (!placed.has(c))
      errors.push(
        `${c} is in no group; every concept of the book is in exactly one group`,
      );
  const edges = new Map<string, string[]>();
  for (const e of buildsOn) {
    const [from, to] = [
      e.from?.trim().toLowerCase(),
      e.to?.trim().toLowerCase(),
    ];
    if (!names.has(from) || !names.has(to)) {
      errors.push(
        `builds_on ${e.from} → ${e.to} names a group that does not exist`,
      );
      continue;
    }
    if (from === to) {
      errors.push(`group "${e.from}" cannot build on itself`);
      continue;
    }
    edges.set(from, [...(edges.get(from) ?? []), to]);
  }
  const cycle = findCycle(edges);
  if (cycle)
    errors.push(
      `"builds on" is a layering, and these groups build on each other in a cycle: ${cycle.join(' → ')}`,
    );
  return errors;
}

export function structureLabels(
  s: Pick<Structure, 'groups' | 'buildsOn'>,
): string[] {
  return [
    ...s.groups.map((g) => `group: ${g.name}`),
    ...s.buildsOn.map((e) => `${e.from} → ${e.to}`),
  ];
}

export interface DrawnStructure {
  groups: StructureGroup[];
  buildsOn: { from: string; to: string }[];
}

export interface SuggestedMark {
  assertion: string;
  mark: 'got it' | 'wrong' | 'missed';
  why: string;
}

export function compareStructure(
  drawn: DrawnStructure,
  actual: Pick<Structure, 'groups' | 'buildsOn'>,
  titleOf: (path: string) => string = (p) => p,
): SuggestedMark[] {
  const match = new Map<string, StructureGroup | null>();
  for (const g of actual.groups) {
    let best: StructureGroup | null = null;
    let bestShared = 0;
    for (const d of drawn.groups) {
      const shared = d.concepts.filter((c) => g.concepts.includes(c)).length;
      if (shared > bestShared) {
        best = d;
        bestShared = shared;
      }
    }
    match.set(g.name, best);
  }
  const marks: SuggestedMark[] = actual.groups.map((g) => {
    const d = match.get(g.name);
    const label = `group: ${g.name}`;
    if (!d)
      return {
        assertion: label,
        mark: 'missed',
        why: `none of ${g.concepts.map(titleOf).join(', ')} was drawn in a group`,
      };
    const same =
      d.concepts.length === g.concepts.length &&
      d.concepts.every((c) => g.concepts.includes(c));
    if (same)
      return {
        assertion: label,
        mark: 'got it',
        why: `drawn as "${d.name}" with the same concepts`,
      };
    const missing = g.concepts
      .filter((c) => !d.concepts.includes(c))
      .map(titleOf);
    const extra = d.concepts
      .filter((c) => !g.concepts.includes(c))
      .map(titleOf);
    return {
      assertion: label,
      mark: 'wrong',
      why: `closest drawn group "${d.name}"${missing.length ? ` lacks ${missing.join(', ')}` : ''}${missing.length && extra.length ? ' and' : ''}${extra.length ? ` also holds ${extra.join(', ')}` : ''}`,
    };
  });
  const drawnEdge = (a: string, b: string) =>
    drawn.buildsOn.some((e) => e.from === a && e.to === b);
  for (const e of actual.buildsOn) {
    const label = `${e.from} → ${e.to}`;
    const [f, t] = [match.get(e.from), match.get(e.to)];
    if (!f || !t || f === t) {
      marks.push({
        assertion: label,
        mark: 'missed',
        why: 'one of its groups was not drawn apart',
      });
      continue;
    }
    if (drawnEdge(f.name, t.name))
      marks.push({
        assertion: label,
        mark: 'got it',
        why: `drawn as ${f.name} → ${t.name}`,
      });
    else if (drawnEdge(t.name, f.name))
      marks.push({
        assertion: label,
        mark: 'wrong',
        why: `drawn the other way round, ${t.name} → ${f.name}`,
      });
    else
      marks.push({
        assertion: label,
        mark: 'missed',
        why: `no arrow between "${f.name}" and "${t.name}"`,
      });
  }
  return marks;
}

export function drawingText(
  drawn: DrawnStructure,
  titleOf: (path: string) => string = (p) => p,
): string {
  return [
    ...drawn.groups.map(
      (g) => `${g.name}: ${g.concepts.map(titleOf).join(', ') || '(empty)'}`,
    ),
    ...drawn.buildsOn.map((e) => `${e.from} builds on ${e.to}`),
  ].join('\n');
}

export const MIN_DRAWN_GROUPS = 2;

export function drawingErrors(drawn: DrawnStructure): string[] {
  const named = drawn.groups.filter((g) => g.name.trim() && g.concepts.length);
  return named.length >= MIN_DRAWN_GROUPS
    ? []
    : [
        `a drawing is an attempt with at least ${MIN_DRAWN_GROUPS} named groups that each hold a concept; draw more, or press I don't know`,
      ];
}

export function drawnGroupsIn(text: string): number {
  return text
    .split('\n')
    .filter((l) => /^[^:]+:\s*\S/.test(l) && !/:\s*\(empty\)\s*$/.test(l))
    .length;
}
