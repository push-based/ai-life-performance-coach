import { posix } from '@ai-coach/util-path';
import {
  yamlString,
  type SessionRecord,
  type VaultNote,
  type VaultTree,
} from '@ai-coach/vault-domain';
import { safeName } from '../filing/index.js';
import {
  READING_NOTES_TYPE,
  bookOf,
  readingEntries,
  sectionText,
  sharesRun,
  wordCount,
} from '../climb/index.js';
import {
  NOTE_SHARE_WARNING,
  READING_NOTES_FOLDER,
  conceptsQuoting,
  current,
  emptyClimbPlan,
  put,
  refreshClimbs,
  type ClimbWritePlan,
} from './shared.js';

export interface ReadingNotesInput {
  chapter: string;
  page?: number;
  notes: string[];
}

export interface ReadingNotesPlan extends ClimbWritePlan {
  path: string | null;
  entries: { text: string; quote: boolean }[];
}

const chapterLink = (chapter: VaultNote, page: number | null, label: string) =>
  `[[${chapter.path.replace(/\.md$/, '')}${page !== null ? `#Page ${page}` : ''}|${label}]]`;

function insertUnder(content: string, heading: string, add: string[]): string {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const at = lines.findIndex((l) => l.trimEnd() === heading);
  if (at < 0) {
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return `${[...lines, '', heading, '', ...add].join('\n')}\n`;
  }
  let end = lines.findIndex((l, i) => i > at && /^#{1,2} /.test(l));
  if (end < 0) end = lines.length;
  let last = end;
  while (last > at + 1 && lines[last - 1] === '') last--;
  const out = [
    ...lines.slice(0, last),
    ...add,
    ...(end < lines.length ? [''] : []),
    ...lines.slice(end),
  ];
  return `${out.join('\n').replace(/\n+$/, '')}\n`;
}

export function addReadingNotes(
  tree: VaultTree,
  notes: VaultNote[],
  sessions: SessionRecord[],
  input: ReadingNotesInput,
  date: string,
): ReadingNotesPlan {
  const plan: ReadingNotesPlan = {
    ...emptyClimbPlan(),
    path: null,
    entries: [],
  };
  const chapter = notes.find((n) => n.path === input.chapter);
  if (!chapter || chapter.rawRole !== 'chapter') {
    plan.errors.push(`${input.chapter} is not a chapter of a converted book`);
    return plan;
  }
  const page = input.page ?? null;
  if (page !== null && !/^## Page \d+/.test(sectionText(chapter, page))) {
    plan.errors.push(`${chapter.path} has no page ${page}`);
    return plan;
  }
  const texts = (Array.isArray(input.notes) ? input.notes : [])
    .map((t) =>
      typeof t === 'string' ? t.trim().replace(/\s*\n\s*/g, ' ') : '',
    )
    .filter(Boolean);
  if (!texts.length) {
    plan.errors.push('no notes: write down what resonated, in your own words');
    return plan;
  }

  const section = sectionText(chapter, page) || sectionText(chapter, null);
  plan.entries = texts.map((text) => ({
    text,
    quote: sharesRun(text, section),
  }));
  for (const e of plan.entries)
    if (e.quote)
      plan.warnings.push(
        `"${e.text.slice(0, 60)}${e.text.length > 60 ? '…' : ''}" shares six or more words in a row with the text, so it is kept as a quote; only notes in your own words count for Read`,
      );

  const book = bookOf(chapter, notes) ?? chapter.title;
  const path = posix.join(
    READING_NOTES_FOLDER,
    safeName(book) ?? 'Book',
    `${safeName(chapter.title) ?? 'Chapter'}.md`,
  );
  plan.path = path;
  const existing = notes.find((n) => n.path === path);
  if (
    existing &&
    (existing.frontmatter.type !== READING_NOTES_TYPE ||
      existing.frontmatter.chapter !== chapter.path)
  ) {
    plan.errors.push(
      `${path} exists and is not the reading notes of ${chapter.path}`,
    );
    return plan;
  }
  if (!existing && tree.exists(path)) {
    plan.errors.push(`${path} exists and is not a note`);
    return plan;
  }

  const heading = page !== null ? `## Page ${page}` : '## Notes';
  const lines = plan.entries.map(
    (e) =>
      `- ${date} · ${e.quote ? `“${e.text}” (quote)` : e.text} — ${chapterLink(chapter, page, page !== null ? `p. ${page}` : chapter.title)}`,
  );
  const original = existing
    ? current(tree, plan, path)
    : [
        '---',
        `type: ${yamlString(READING_NOTES_TYPE)}`,
        `chapter: ${yamlString(chapter.path)}`,
        `book: ${yamlString(book)}`,
        '---',
        '',
        `# Reading notes: ${chapter.title}`,
        '',
        `From ${chapterLink(chapter, null, `${book}, ${chapter.title}`)}.`,
        '',
      ].join('\n');
  const content = insertUnder(original, heading, lines);
  put(tree, plan, path, content, !existing);

  const written = readingEntries(tree.noteOf(path, content), chapter).filter(
    (e) => e.page === page,
  );
  const share =
    wordCount(written.map((e) => e.text).join(' ')) /
    Math.max(1, wordCount(section));
  if (share > NOTE_SHARE_WARNING)
    plan.warnings.push(
      `the notes on ${page !== null ? `page ${page}` : 'this chapter'} hold ${Math.round(share * 100)}% of its words; keep what resonates, about 10-20%`,
    );

  refreshClimbs(
    tree,
    notes,
    sessions,
    plan,
    conceptsQuoting(notes, chapter.path),
  );
  return plan;
}
