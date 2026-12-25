import { posix } from '@ai-coach/util-path';
import {
  locateQuote,
  type MarkChar,
  parseMarks,
  RAW_TEXT,
  sourceOf,
  type VaultNote,
  withoutSummaries,
} from '@ai-coach/vault-domain';

export const MAX_PASSAGE_CHARS = 600;

export interface MarkedPassage {
  note: string;
  chapter: string;
  page: number;

  quote: string;

  depth: 'bold' | 'highlight';

  marked: { mark: 'bold' | 'highlight'; text: string }[];
}

export interface SkippedMark {
  note: string;
  chapter: string;
  page: number;
  quote: string;
  reason: string;
}

export interface MarkedPassagesResult {
  passages: MarkedPassage[];
  skipped: SkippedMark[];
}

type Ch = Pick<MarkChar, 'ch' | 'b' | 'h'>;

function readable(chars: Ch[]): string {
  return chars
    .map((c) => c.ch)
    .join('')
    .replace(/(\p{L})-\s*\n\s*(\p{Ll})/gu, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

function runsOf(
  chars: Ch[],
  on: (c: Ch) => boolean,
  mark: 'bold' | 'highlight',
): MarkedPassage['marked'] {
  const out: MarkedPassage['marked'] = [];
  let i = 0;
  while (i < chars.length) {
    if (!on(chars[i])) {
      i++;
      continue;
    }
    let j = i + 1,
      last = i;
    while (j < chars.length && (on(chars[j]) || /\s/.test(chars[j].ch))) {
      if (on(chars[j])) last = j;
      j++;
    }
    const text = readable(chars.slice(i, last + 1));
    if (text) out.push({ mark, text });
    i = last + 1;
  }
  return out;
}

const SENTENCE_END = /[.!?]/;
const CLOSER = /["'”’)\]]/;
const ABBREVIATIONS = new Set([
  'mr',
  'mrs',
  'ms',
  'dr',
  'prof',
  'sr',
  'jr',
  'st',
  'vs',
  'etc',
  'fig',
  'no',
  'vol',
  'ch',
  'p',
  'pp',
  'e.g',
  'i.e',
]);

function endsWithAbbreviation(cur: Ch[]): boolean {
  const before = cur
    .slice(0, -1)
    .map((c) => c.ch)
    .join('');
  const m = /(?:^|[\s(["'“‘])([A-Za-z]+(?:\.[A-Za-z]+)*)$/.exec(before);
  return !!m && ABBREVIATIONS.has(m[1].toLowerCase());
}

function sentences(text: string): Ch[][] {
  const lines = parseMarks(withoutSummaries(text));
  const plain = (l: { chars: MarkChar[] }) =>
    l.chars
      .map((c) => c.ch)
      .join('')
      .trim();
  const full = Math.max(
    0,
    ...lines.map((l) => ('chars' in l ? plain(l).length : 0)),
  );
  const out: Ch[][] = [];
  let cur: Ch[] = [];
  const end = () => {
    if (cur.some((c) => /\S/.test(c.ch))) out.push(cur);
    cur = [];
  };
  for (const l of lines) {
    if ('verbatim' in l) {
      end();
      continue;
    }
    for (let i = 0; i < l.chars.length; i++) {
      const c = l.chars[i];
      cur.push(c);
      if (!SENTENCE_END.test(c.ch)) continue;
      if (c.ch === '.' && endsWithAbbreviation(cur)) continue;
      let j = i + 1;
      while (j < l.chars.length && CLOSER.test(l.chars[j].ch))
        cur.push(l.chars[j++]);
      if (j === l.chars.length || /\s/.test(l.chars[j].ch)) end();
      i = j - 1;
    }
    if (plain(l).length < full * 0.7) end();
    else if (cur.length) cur.push({ ch: '\n', b: false, h: false });
  }
  end();
  return out;
}

const marked = (c: Ch) => c.b || c.h;
const edge = (s: Ch[], from: 'start' | 'end') => {
  const xs = s.filter((c) => /\S/.test(c.ch));
  return from === 'start' ? xs[0] : xs[xs.length - 1];
};

export function chapterPassagesReport(note: VaultNote): MarkedPassagesResult {
  const passages: MarkedPassage[] = [];
  const skipped: SkippedMark[] = [];
  for (const part of note.body.split(/^(?=## Page \d+[ \t]*$)/m)) {
    const m = /^## Page (\d+)[ \t]*\n?/.exec(part);
    if (!m) continue;
    const page = Number(m[1]);
    const ss = sentences(part.slice(m[0].length));
    for (let i = 0; i < ss.length; i++) {
      if (!ss[i].some(marked)) continue;

      let j = i;
      while (
        j + 1 < ss.length &&
        marked(edge(ss[j], 'end')) &&
        marked(edge(ss[j + 1], 'start'))
      )
        j++;
      const group = ss
        .slice(i, j + 1)
        .flatMap((s, k) => (k ? [{ ch: ' ', b: false, h: false }, ...s] : s));
      i = j;
      const runs = [
        ...runsOf(group, (c) => c.b, 'bold'),
        ...runsOf(group, (c) => c.h, 'highlight'),
      ];
      let quote = readable(group);
      if (quote.length > MAX_PASSAGE_CHARS) {
        const first = group.findIndex(marked),
          last = group.length - 1 - [...group].reverse().findIndex(marked);
        quote = readable(group.slice(first, last + 1));
      }
      const located = locateQuote(note, quote, String(page));
      if (!located.found) {
        skipped.push({
          note: note.path,
          chapter: note.title,
          page,
          quote,
          reason: located.problem ?? 'could not locate quote on page',
        });
        continue;
      }
      passages.push({
        note: note.path,
        chapter: note.title,
        page,
        quote,
        depth: group.some((c) => c.h) ? 'highlight' : 'bold',
        marked: runs.sort(
          (a, b) => quote.indexOf(a.text) - quote.indexOf(b.text),
        ),
      });
    }
  }
  return { passages, skipped };
}

export function chapterPassages(note: VaultNote): MarkedPassage[] {
  return chapterPassagesReport(note).passages;
}

export function markedPassagesReport(
  notes: VaultNote[],
  target: string,
): MarkedPassagesResult | null {
  const want = target.replace(/\/+$/, '');
  const chapter = notes.find((n) => n.path === want && n.rawRole === 'chapter');
  if (chapter) return chapterPassagesReport(chapter);
  const index = want.endsWith(`/${RAW_TEXT}`)
    ? want
    : posix.join(want, RAW_TEXT);
  if (!notes.some((n) => n.path === index && n.rawRole === 'index'))
    return null;
  const chapters = notes
    .filter((n) => n.rawRole === 'chapter' && sourceOf(n) === index)
    .sort((a, b) => a.path.localeCompare(b.path));
  const passages: MarkedPassage[] = [];
  const skipped: SkippedMark[] = [];
  for (const ch of chapters) {
    const r = chapterPassagesReport(ch);
    passages.push(...r.passages);
    skipped.push(...r.skipped);
  }
  return { passages, skipped };
}

export function markedPassages(
  notes: VaultNote[],
  target: string,
): MarkedPassage[] | null {
  return markedPassagesReport(notes, target)?.passages ?? null;
}
