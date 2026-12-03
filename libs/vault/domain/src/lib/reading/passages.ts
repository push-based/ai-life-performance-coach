import { posix } from '@ai-coach/util-path';
import type { VaultNote } from '../note/note.js';
import { PARA_FOLDERS } from '../note/para.js';
import { withoutSummaries } from './reading-progress.js';

export const CONCEPT_TYPE = 'concept';
export const CONCEPTS_FOLDER = posix.join(PARA_FOLDERS.resources, 'Concepts');
export const MAX_ASSERTIONS = 6;
export const MAX_BUZZWORDS = 5;
export const MAX_PASSAGES = 12;
export const MIN_QUOTE_CHARS = 12;

export interface Passage {
  quote: string;
  note: string;
  pages?: string;
}

export interface PassageCheck extends Passage {
  found: boolean;
  problem?: string;
}

export interface ConceptFields {
  coreAssertions: string[];
  forbiddenBuzzwords: string[];
  fromNotes: string[];
  passages: Passage[];
}

const isConcept = (fm: Record<string, unknown>) => fm.type === CONCEPT_TYPE;

export function fold(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/^\\/gm, '')
    .replace(/\*\*|__|==/g, '')
    .replace(/[‘’ʼ′`]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[‐‑‒–—―]/g, '-')
    .replace(/(\p{L})-\s*\n\s*(\p{Ll})/gu, '$1$2')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function segments(quote: string): string[] {
  return quote
    .split(/\[?(?:\.\.\.|…)\]?/)
    .map(fold)
    .filter(Boolean);
}

function inOrder(text: string, parts: string[]): boolean {
  let at = 0;
  for (const p of parts) {
    const i = text.indexOf(p, at);
    if (i < 0) return false;
    at = i + p.length;
  }
  return true;
}

function pagesIn(body: string): { page: number; text: string }[] {
  return body
    .split(/^(?=## Page \d+\s*$)/m)
    .map((s) => ({
      page: Number(s.match(/^## Page (\d+)/)?.[1]),
      text: withoutSummaries(s.replace(/^## Page \d+\s*\n/, '')),
    }))
    .filter((s) => Number.isInteger(s.page) && s.page > 0);
}

export function locateQuote(
  note: VaultNote,
  quote: string,
  pages?: string,
): { found: boolean; pages?: string; problem?: string } {
  const parts = segments(quote);
  if (parts.join(' ').length < MIN_QUOTE_CHARS)
    return {
      found: false,
      problem: `the quote is shorter than ${MIN_QUOTE_CHARS} characters`,
    };
  const sections = pagesIn(note.body);
  if (!sections.length) {
    if (pages)
      return {
        found: false,
        problem: `${note.path} has no page headings, so pages cannot be given`,
      };
    return inOrder(fold(withoutSummaries(note.body)), parts)
      ? { found: true }
      : { found: false, problem: `not found in ${note.path}` };
  }
  const text = (from: number, to: number) =>
    fold(
      sections
        .filter((s) => s.page >= from && s.page <= to)
        .map((s) => s.text)
        .join('\n'),
    );
  const label = (from: number, to: number) =>
    from === to ? String(from) : `${from}-${to}`;
  if (pages) {
    const m = pages.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) return { found: false, problem: `pages ${pages} is not N or N-M` };
    const from = Number(m[1]),
      to = m[2] ? Number(m[2]) : from;
    if (!sections.some((s) => s.page >= from && s.page <= to))
      return { found: false, problem: `${note.path} has no pages ${pages}` };
    return inOrder(text(from, to), parts)
      ? { found: true, pages: label(from, to) }
      : {
          found: false,
          problem: `not found on pages ${pages} of ${note.path}`,
        };
  }
  for (const s of sections)
    if (inOrder(text(s.page, s.page), parts))
      return { found: true, pages: String(s.page) };
  for (let i = 0; i + 1 < sections.length; i++) {
    const [a, b] = [sections[i].page, sections[i + 1].page];
    if (inOrder(text(a, b), parts)) return { found: true, pages: label(a, b) };
  }
  return { found: false, problem: `not found in ${note.path}` };
}

export function checkPassages(
  notes: VaultNote[],
  passages: Passage[],
): PassageCheck[] {
  const byPath = new Map(notes.map((n) => [n.path, n]));
  return passages.map((p) => {
    const note = byPath.get(p.note);
    if (!note) return { ...p, found: false, problem: `no note ${p.note}` };
    if (!note.raw)
      return {
        ...p,
        found: false,
        problem: `${p.note} is not a raw resource; passages quote material under 3.Resources/0.Raw`,
      };
    if (note.rawRole === 'index')
      return {
        ...p,
        found: false,
        problem: `${p.note} is a book's index and holds no text; quote one of its chapters`,
      };
    const at = locateQuote(note, p.quote, p.pages);
    return at.found
      ? { ...p, ...(at.pages ? { pages: at.pages } : {}), found: true }
      : { ...p, found: false, problem: at.problem };
  });
}

const strings = (v: unknown): string[] | null =>
  Array.isArray(v) && v.every((s) => typeof s === 'string')
    ? v
    : v === undefined
      ? []
      : null;

export function conceptOf(
  note: Pick<VaultNote, 'frontmatter'>,
): { fields: ConceptFields; problems: string[] } | null {
  const fm = note.frontmatter;
  if (!isConcept(fm)) return null;
  const problems: string[] = [];
  const list = (key: string) => {
    const v = strings(fm[key]);
    if (v === null) problems.push(`${key} must be a list of strings`);
    return v ?? [];
  };
  const coreAssertions = list('core_assertions');
  if (!coreAssertions.length) problems.push('core_assertions is empty');
  const passages: Passage[] = [];
  const raw = fm.source_passages;
  if (raw !== undefined && !Array.isArray(raw))
    problems.push('source_passages must be a list');
  for (const [i, p] of (Array.isArray(raw) ? raw : []).entries()) {
    const r = p as Record<string, unknown>;
    if (!r || typeof r.quote !== 'string' || typeof r.note !== 'string') {
      problems.push(`source_passages[${i}] needs a quote and a note`);
      continue;
    }
    passages.push({
      quote: r.quote,
      note: r.note,
      ...(r.pages !== undefined ? { pages: String(r.pages) } : {}),
    });
  }
  return {
    fields: {
      coreAssertions,
      forbiddenBuzzwords: list('forbidden_buzzwords'),
      fromNotes: list('from_notes'),
      passages,
    },
    problems,
  };
}
