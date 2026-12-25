import { posix } from '@ai-coach/util-path';
import type { VaultNote } from '../note/note.js';
import { noteResolver } from '../vault/graph.js';
import { chaptersOf, READING_NOTES_TYPE } from './book-concepts.js';
import { RAW_TEXT } from './raw-paths.js';

export const READ_KEY = 'read_on';
export const READING_STAGES = [
  'unread',
  'read',
  'notes',
  'distilling',
  'distilled',
  'concepts',
] as const;
export type ReadingStage = (typeof READING_STAGES)[number];

const BOLD = /(\*\*|__)(?=\S)(?:(?!\n[ \t]*\n)[\s\S])*?\S\1/;
const HIGHLIGHT = /==(?=\S)(?:(?!\n[ \t]*\n)[\s\S])*?\S==/;
const SUMMARY = /^>[ \t]*\[!summary\][^\n]*(?:\n>[^\n]*)*/gim;
const EMPTY_PAGE = '_(no text on this page)_';

export function withoutSummaries(text: string): string {
  return text.replace(SUMMARY, '');
}

export function summaryOf(text: string): string | null {
  for (const m of text.matchAll(SUMMARY)) {
    const lines = m[0].split('\n');
    const body = [
      lines[0].replace(/^>[ \t]*\[!summary\][-+]?/i, ''),
      ...lines.slice(1).map((l) => l.replace(/^>[ \t]?/, '')),
    ]
      .join('\n')
      .trim();
    if (body) return body;
  }
  return null;
}

export function chapterSummaryOf(content: string): string | null {
  const first = content.search(/^## Page \d+[ \t]*\r?$/m);
  return summaryOf(first < 0 ? content : content.slice(0, first));
}

export type PageMark = 'none' | 'bold' | 'highlight';

export interface PageProgress {
  page: number;
  mark: PageMark;
  summary: boolean;
  empty: boolean;
}

export type ChapterState = 'untouched' | 'in_progress' | 'complete';

export interface ChapterProgress {
  path: string;
  title: string;
  summary: boolean;
  state: ChapterState;
  pages: PageProgress[];
  concepts?: string[];
}

function sections(body: string): {
  preamble: string;
  pages: { page: number; text: string }[];
} {
  const parts = body.split(/^(?=## Page \d+[ \t]*$)/m);
  const pages = parts
    .filter((s) => /^## Page \d+/.test(s))
    .map((s) => ({
      page: Number(s.match(/^## Page (\d+)/)![1]),
      text: s.replace(/^## Page \d+[ \t]*\n?/, ''),
    }));
  return {
    preamble: parts.filter((s) => !/^## Page \d+/.test(s)).join(''),
    pages,
  };
}

export function chapterProgress(
  note: Pick<VaultNote, 'path' | 'title' | 'body'>,
): ChapterProgress {
  const { preamble, pages } = sections(note.body);
  const progress: PageProgress[] = pages.map(({ page, text }) => {
    const author = withoutSummaries(text);
    return {
      page,
      mark: HIGHLIGHT.test(author)
        ? 'highlight'
        : BOLD.test(author)
          ? 'bold'
          : 'none',
      summary: summaryOf(text) !== null,
      empty: author.trim() === EMPTY_PAGE,
    };
  });
  const summary = summaryOf(preamble) !== null;
  const touched = progress.some((p) => p.mark !== 'none' || p.summary);
  return {
    path: note.path,
    title: note.title,
    summary,
    state: summary ? 'complete' : touched ? 'in_progress' : 'untouched',
    pages: progress,
  };
}

export interface BookProgress {
  index: string;
  title: string;
  author: string | null;
  stage: ReadingStage;
  steps: {
    readOn: string | null;
    notes: string[];
    chaptersComplete: number;
    chaptersInProgress: number;
    chapters: number;
    concepts: string[];
  };
  chapters: ChapterProgress[];
}

export function sourceOf(
  note: Pick<VaultNote, 'path' | 'raw' | 'rawRole'>,
): string | null {
  if (!note.raw) return null;
  return note.rawRole === 'chapter'
    ? posix.join(posix.dirname(posix.dirname(note.path)), RAW_TEXT)
    : note.path;
}

export interface Citations {
  notes: string[];
  concepts: string[];
}

export function citations(notes: VaultNote[]): Map<string, Citations> {
  const resolver = noteResolver(notes);
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const found = new Map<
    string,
    { notes: Set<string>; concepts: Set<string> }
  >();
  const record = (source: string, path: string, isConcept: boolean) => {
    const entry = found.get(source) ?? {
      notes: new Set<string>(),
      concepts: new Set<string>(),
    };
    (isConcept ? entry.concepts : entry.notes).add(path);
    found.set(source, entry);
  };
  for (const n of notes) {
    if (n.raw) continue;
    if (n.concept) {
      for (const raw of chaptersOf(n, notes, resolver)) {
        const source = sourceOf(raw);
        if (source) record(source, n.path, true);
      }
      continue;
    }
    if (
      n.frontmatter.type === READING_NOTES_TYPE &&
      typeof n.frontmatter.chapter === 'string'
    ) {
      const ch = byPath.get(n.frontmatter.chapter);
      const source = ch ? sourceOf(ch) : null;
      if (source) record(source, n.path, false);
    }
    for (const l of n.links) {
      const target = resolver.resolve(n.path, l);
      const source = target ? sourceOf(byPath.get(target)!) : null;
      if (source) record(source, n.path, false);
    }
  }
  return new Map(
    [...found].map(([k, v]) => [
      k,
      { notes: [...v.notes].sort(), concepts: [...v.concepts].sort() },
    ]),
  );
}

export function bookProgress(notes: VaultNote[]): BookProgress[] {
  const indexes = notes.filter((n) => n.rawRole === 'index');
  const resolver = noteResolver(notes);
  const bookOf = new Map<string, string>();
  for (const n of notes)
    if (n.rawRole === 'chapter') bookOf.set(n.path, sourceOf(n)!);
  const cited = citations(notes);
  const chapterConcepts = new Map<string, Set<string>>();
  for (const n of notes) {
    if (n.raw || !n.concept) continue;
    for (const raw of chaptersOf(n, notes, resolver)) {
      if (raw.rawRole !== 'chapter') continue;
      const set = chapterConcepts.get(raw.path) ?? new Set<string>();
      set.add(n.path);
      chapterConcepts.set(raw.path, set);
    }
  }
  return indexes.map((index) => {
    const chapters = notes
      .filter(
        (n) => n.rawRole === 'chapter' && bookOf.get(n.path) === index.path,
      )
      .map((ch) => ({
        ...chapterProgress(ch),
        concepts: [...(chapterConcepts.get(ch.path) ?? [])].sort(),
      }));
    const readOn =
      typeof index.frontmatter[READ_KEY] === 'string'
        ? (index.frontmatter[READ_KEY] as string)
        : null;
    const { notes: own, concepts } = cited.get(index.path) ?? {
      notes: [],
      concepts: [],
    };
    const complete = chapters.filter((c) => c.state === 'complete').length;
    const inProgress = chapters.filter((c) => c.state === 'in_progress').length;
    const allComplete = chapters.length > 0 && complete === chapters.length;
    const stage: ReadingStage =
      concepts.length && (allComplete || chapters.length === 0)
        ? 'concepts'
        : allComplete
          ? 'distilled'
          : complete + inProgress || concepts.length
            ? 'distilling'
            : own.length
              ? 'notes'
              : readOn
                ? 'read'
                : 'unread';
    return {
      index: index.path,
      title: index.title,
      author:
        typeof index.frontmatter.author === 'string'
          ? index.frontmatter.author
          : null,
      stage,
      steps: {
        readOn,
        notes: own,
        chaptersComplete: complete,
        chaptersInProgress: inProgress,
        chapters: chapters.length,
        concepts,
      },
      chapters,
    };
  });
}
