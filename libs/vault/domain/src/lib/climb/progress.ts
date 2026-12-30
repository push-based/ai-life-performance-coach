import { posix } from '@askesis/util-path';
import { yamlString } from '../note/md.js';
import type { VaultNote } from '../note/note.js';
import {
  chaptersOf,
  CLIMB_STEPS,
  type ClimbStep,
  type ClimbSteps,
  conceptBooks,
  type ConceptClimb,
  dayDiff,
  readEvidence,
  SPACING_DAYS,
  type StepEvidence,
} from './evidence.js';
import {
  bySessionDate,
  type SessionItem,
  type SessionKind,
  type SessionRecord,
} from './sessions.js';
import { type Structure, structureOf } from './structure.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n?---(?:\r?\n|$)/;

interface Attempt {
  kind: SessionKind;
  tier: 1 | 2;
  date: string;
  session: string;
  item: SessionItem;
}

function attemptsOf(
  concept: VaultNote,
  around: string[],
  sessions: SessionRecord[],
): Attempt[] {
  const out: Attempt[] = [];
  for (const s of [...sessions].sort(bySessionDate)) {
    for (const item of s.items) {
      const mine =
        concept.coachId !== null && item.askesis_id === concept.coachId;
      const onWhole =
        s.kind === 'generate' &&
        item.askesis_id === null &&
        around.includes(item.note_path);
      if (mine || onWhole)
        out.push({
          kind: s.kind,
          tier: s.tier,
          date: s.date,
          session: s.session_id,
          item,
        });
    }
  }
  return out;
}

export function generateCounts(item: SessionItem): boolean {
  const g = item.generate;
  if (!g) return false;
  if (!(Date.parse(g.attempted_at) < Date.parse(g.revealed_at))) return false;
  return g.marks.every((m) => m.mark !== 'wrong' || !!m.correction?.trim());
}

export function spacedReviews(attempts: Attempt[]): {
  any: StepEvidence | null;
  passed: StepEvidence | null;
} {
  let any: StepEvidence | null = null;
  let passed: StepEvidence | null = null;
  let previous: string | null = null;
  for (const a of attempts.filter((x) => x.tier === 1)) {
    if (
      a.kind === 'spar' &&
      previous !== null &&
      dayDiff(previous, a.date) >= SPACING_DAYS
    ) {
      any ??= { date: a.date, evidence: a.session };
      if (a.item.verdict === 'pass')
        passed ??= { date: a.date, evidence: a.session };
    }
    previous = a.date;
  }
  return { any, passed };
}

export function teachGate(spacedPass: StepEvidence | null): {
  ok: boolean;
  reason?: string;
} {
  return spacedPass
    ? { ok: true }
    : {
        ok: false,
        reason:
          'Teach needs a passed spaced review: a spar passed at least a day after the attempt before it. Spar the note again after a gap first.',
      };
}

export function storedClimb(
  n: Pick<VaultNote, 'frontmatter'>,
): Record<ClimbStep, string | null> | null {
  const c = n.frontmatter.climb;
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const r = c as Record<string, unknown>;
  return Object.fromEntries(
    CLIMB_STEPS.map((s) => [
      s,
      typeof r[s] === 'string' && DATE.test(r[s] as string)
        ? (r[s] as string)
        : null,
    ]),
  ) as Record<ClimbStep, string | null>;
}

export function climbLines(steps: ClimbSteps): string[] {
  return [
    'climb:',
    ...CLIMB_STEPS.map(
      (s) => `  ${s}: ${steps[s] ? yamlString(steps[s]!.date) : 'null'}`,
    ),
  ];
}

export function setFrontmatterLines(
  content: string,
  key: string,
  lines: string[] | null,
): string {
  const nl = content.includes('\r\n') ? '\r\n' : '\n';
  const m = content.match(FRONTMATTER);
  let fm = m && m[1] !== '' ? m[1].split(/\r?\n/) : [];
  const i = fm.findIndex((l) => new RegExp(`^${key}\\s*:`).test(l));
  let end = i + 1;
  if (i >= 0) while (end < fm.length && /^(\s+\S|-\s|-$)/.test(fm[end])) end++;
  if (i >= 0) fm.splice(i, end - i, ...(lines ?? []));
  else if (lines) fm = [...fm, ...lines];
  const block = fm.length ? `---${nl}${fm.join(nl)}${nl}---${nl}` : '';
  return m ? block + content.slice(m[0].length) : block + content;
}

export function withClimb(content: string, steps: ClimbSteps): string {
  return setFrontmatterLines(content, 'climb', climbLines(steps));
}

export function interleave<T>(items: T[], key: (t: T) => string): T[] {
  const left = [...items];
  const out: T[] = [];
  while (left.length) {
    const prev = out.length ? key(out[out.length - 1]) : null;
    const i = left.findIndex((t) => key(t) !== prev);
    out.push(...left.splice(i < 0 ? 0 : i, 1));
  }
  return out;
}

export function groupsOf(
  n: VaultNote,
  firstBook?: string | null,
): Record<string, string> {
  const g = n.frontmatter.groups;
  const out: Record<string, string> = {};
  if (g && typeof g === 'object' && !Array.isArray(g))
    for (const [book, name] of Object.entries(g))
      if (typeof name === 'string' && name.trim()) out[book] = name.trim();
  if (
    !Object.keys(out).length &&
    typeof n.frontmatter.group === 'string' &&
    n.frontmatter.group.trim() &&
    firstBook
  )
    out[firstBook] = n.frontmatter.group.trim();
  return out;
}

export const topicOf = (n: VaultNote): string | null =>
  typeof n.frontmatter.topic === 'string' && n.frontmatter.topic.trim()
    ? n.frontmatter.topic.trim()
    : null;

export function groupOf(n: VaultNote, notes: VaultNote[] = []): string | null {
  const books = conceptBooks(n, notes);
  const groups = groupsOf(n, books[0]);
  const topic = topicOf(n);
  if (topic && groups[topic]) return groups[topic];
  const book = books.find((b) => groups[b]) ?? Object.keys(groups)[0];
  return book
    ? groups[book]
    : typeof n.frontmatter.group === 'string' && n.frontmatter.group.trim()
      ? n.frontmatter.group.trim()
      : null;
}

export function queueKey(n: VaultNote, notes: VaultNote[]): string {
  const books = conceptBooks(n, notes);
  const groups = groupsOf(n, books[0]);
  const topic = topicOf(n);
  if (topic && groups[topic]) return `topic:${topic}:${groups[topic]}`;
  const inBook = books.find((b) => groups[b]);
  if (inBook) return `group:${inBook}:${groups[inBook]}`;
  const book = books[0] ?? null;
  if (book) return `book:${book}`;
  return `folder:${posix.dirname(n.path)}`;
}

export function climbOf(
  concept: VaultNote,
  notes: VaultNote[],
  sessions: SessionRecord[],
): ConceptClimb {
  const chapters = chaptersOf(concept, notes);
  const placing = notes
    .map(structureOf)
    .filter(
      (x): x is Structure =>
        !!x && x.groups.some((g) => g.concepts.includes(concept.path)),
    );
  const structures = placing.map((x) => x.path);
  const placedIn = new Set(
    placing.map((x) => x.book).filter((b): b is string => !!b),
  );
  const topic = placing.find((x) => x.topic)?.topic ?? null;
  const books = conceptBooks(concept, notes);
  const attempts = attemptsOf(
    concept,
    [...chapters.map((c) => c.path), ...structures],
    sessions,
  );
  const first = (pred: (a: Attempt) => boolean): StepEvidence | null => {
    const a = attempts.find(pred);
    return a ? { date: a.date, evidence: a.session } : null;
  };
  let read: StepEvidence | null = null;
  for (const ch of chapters) {
    const e = readEvidence(ch, notes);
    if (e && (!read || e.date < read.date)) read = e;
  }
  let group: StepEvidence | null = null;
  for (const n of notes) {
    const s = structureOf(n);
    if (
      s &&
      s.groups.some((g) => g.concepts.includes(concept.path)) &&
      DATE.test(s.date)
    )
      group = { date: s.date, evidence: s.path };
  }
  const space = spacedReviews(attempts);
  const steps: ClimbSteps = {
    read,
    group,
    generate: first((a) => a.kind === 'generate' && generateCounts(a.item)),
    retrieve: first((a) => a.kind === 'spar' && a.tier === 1),
    elaborate: first((a) => a.kind === 'elaborate'),
    space: space.any,
    teach: first((a) => a.kind === 'teach' && a.item.verdict === 'pass'),
  };
  const stored = storedClimb(concept);
  const current = CLIMB_STEPS.every(
    (s) => (stored?.[s] ?? null) === (steps[s]?.date ?? null),
  );
  const done = CLIMB_STEPS.filter((s) => steps[s]);
  const highest = done.length
    ? Math.max(...done.map((s) => CLIMB_STEPS.indexOf(s)))
    : -1;
  return {
    path: concept.path,
    title: concept.title,
    steps,
    stored,
    current,
    next: CLIMB_STEPS.find((s) => !steps[s]) ?? null,
    skipped: CLIMB_STEPS.filter((s, i) => i < highest && !steps[s]),
    spacedPass: space.passed,
    teach: teachGate(space.passed),
    books,
    topic,
    groups: groupsOf(concept, books[0]),
    ungroupedIn: books.filter((b) => !placedIn.has(b)),
  };
}
