import type { VaultNote } from '../note/note.js';
import { conceptOf, fold } from '../reading/passages.js';
import {
  chapterSummaryOf,
  withoutSummaries,
} from '../reading/reading-progress.js';

export const CLIMB_STEPS = [
  'read',
  'group',
  'generate',
  'elaborate',
  'retrieve',
  'space',
  'teach',
] as const;
export type ClimbStep = (typeof CLIMB_STEPS)[number];

export const READING_NOTES_TYPE = 'reading-notes';
export const STRUCTURE_TYPE = 'structure';
export const GUIDELINE_TYPE = 'guideline';

export const VERBATIM_RUN_WORDS = 6;
export const MIN_ATTEMPT_WORDS = 10;
export const SPACING_DAYS = 1;

export interface StepEvidence {
  date: string;
  evidence: string;
}

export type ClimbSteps = Record<ClimbStep, StepEvidence | null>;

export interface ConceptClimb {
  path: string;
  title: string;
  steps: ClimbSteps;
  stored: Record<ClimbStep, string | null> | null;
  current: boolean;
  next: ClimbStep | null;
  skipped: ClimbStep[];
  spacedPass: StepEvidence | null;
  books: string[];
  groups: Record<string, string>;
  ungroupedIn: string[];
  topic: string | null;
  teach: { ok: boolean; reason?: string };
}

const words = (text: string) =>
  fold(text)
    .split(/[^\p{L}\p{N}']+/u)
    .filter(Boolean);

export function sharesRun(
  text: string,
  source: string,
  n = VERBATIM_RUN_WORDS,
): boolean {
  const a = words(text);
  if (a.length < n) return false;
  const src = ` ${words(source).join(' ')} `;
  for (let i = 0; i + n <= a.length; i++)
    if (src.includes(` ${a.slice(i, i + n).join(' ')} `)) return true;
  return false;
}

export const wordCount = (text: string) => words(text).length;

export const dayDiff = (from: string, to: string) =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );

export const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000)
    .toISOString()
    .slice(0, 10);

export function bookOf(raw: VaultNote, notes: VaultNote[]): string | null {
  if (typeof raw.frontmatter.book === 'string' && raw.frontmatter.book.trim())
    return raw.frontmatter.book.trim();
  if (raw.rawRole === 'index') return raw.title;
  const index = notes.find(
    (n) =>
      n.rawRole === 'index' &&
      n.rawWork &&
      n.rawWork === raw.rawWork &&
      n.rawAuthor === raw.rawAuthor,
  );
  return index?.title ?? raw.rawWork ?? null;
}

export function chaptersOf(
  concept: VaultNote,
  notes: VaultNote[],
): VaultNote[] {
  const c = conceptOf(concept);
  if (!c) return [];
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const out: VaultNote[] = [];
  for (const p of c.fields.passages) {
    const raw = byPath.get(p.note);
    if (raw?.raw && !out.includes(raw)) out.push(raw);
  }
  return out;
}

export function conceptBook(
  concept: VaultNote,
  notes: VaultNote[],
): string | null {
  return conceptBooks(concept, notes)[0] ?? null;
}

export function conceptBooks(concept: VaultNote, notes: VaultNote[]): string[] {
  const out: string[] = [];
  for (const ch of chaptersOf(concept, notes)) {
    const b = bookOf(ch, notes);
    if (b && !out.includes(b)) out.push(b);
  }
  return out;
}

export const isConceptNote = (n: VaultNote) =>
  n.concept && n.bucket === 'resources' && !n.raw;

export interface ReadingEntry {
  date: string;
  text: string;
  page: number | null;
  quote: boolean;
}

const ENTRY = /^- (\d{4}-\d{2}-\d{2}) · (.+?)\s*$/;
const ENTRY_LINK = /\s+—\s+\[\[[^\]]*\]\]$/;
const QUOTE_MARK = /\s+\(quote\)$/;

export function sectionText(chapter: VaultNote, page: number | null): string {
  const body = withoutSummaries(chapter.body);
  if (page === null) return body;
  const m = body
    .split(/^(?=## Page \d+\s*$)/m)
    .find((s) => s.startsWith(`## Page ${page}`));
  return m ?? '';
}

export function readingEntries(
  file: VaultNote,
  chapter: VaultNote | undefined,
): ReadingEntry[] {
  const out: ReadingEntry[] = [];
  let page: number | null = null;
  for (const line of file.body.split(/\r?\n/)) {
    const h = line.match(/^## Page (\d+)\s*$/);
    if (h) {
      page = Number(h[1]);
      continue;
    }
    if (/^## /.test(line)) {
      page = null;
      continue;
    }
    const m = line.match(ENTRY);
    if (!m) continue;
    const text = m[2]
      .replace(ENTRY_LINK, '')
      .replace(QUOTE_MARK, '')
      .replace(/^“|”$/g, '')
      .trim();
    const against = chapter
      ? sectionText(chapter, page) || sectionText(chapter, null)
      : '';
    out.push({
      date: m[1],
      text,
      page,
      quote: chapter ? sharesRun(text, against) : false,
    });
  }
  return out;
}

const chapterOfFile = (n: VaultNote) =>
  typeof n.frontmatter.chapter === 'string' ? n.frontmatter.chapter : null;

export function readEvidence(
  chapter: VaultNote,
  notes: VaultNote[],
): StepEvidence | null {
  const summary = chapterSummaryOf(chapter.body);
  if (!summary || sharesRun(summary, withoutSummaries(chapter.body)))
    return null;
  let best: StepEvidence | null = null;
  for (const f of notes) {
    if (
      f.frontmatter.type !== READING_NOTES_TYPE ||
      chapterOfFile(f) !== chapter.path
    )
      continue;
    for (const e of readingEntries(f, chapter)) {
      if (e.quote) continue;
      if (!best || e.date < best.date)
        best = { date: e.date, evidence: f.path };
    }
  }
  return best;
}
