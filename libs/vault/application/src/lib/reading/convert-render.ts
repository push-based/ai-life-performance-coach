import { posix } from '@ai-coach/util-path';
import {
  RAW_ASSETS,
  RAW_CHAPTERS,
  RAW_TEXT,
  yamlString,
} from '@ai-coach/vault-domain';
import { safeName } from '../shared/names.js';
import type { PdfImage, PdfText, Unit, UnitPlan } from './convert-units.js';

export interface PageAsset {
  page: number;
  path: string;
  alt: string;
}

export function assetFile(
  folder: string,
  image: Pick<PdfImage, 'page' | 'index' | 'ext'>,
  pageDigits: number,
): string {
  return posix.join(
    folder,
    RAW_ASSETS,
    `page-${String(image.page).padStart(pageDigits, '0')}-${image.index}.${image.ext}`,
  );
}

export interface Book {
  title: string;
  author: string | null;
  folder: string;
  pdfPath: string;
  date: string;
}

const TRAILING_CLOSERS_RE = /(?:\[\^[^\]]+\]|["'”’»›)\]}*_¹²³⁴⁵⁶⁷⁸⁹⁰†‡§])+$/;
const TERMINAL_PUNCT_RE = /[.!?:…]$/;
const STRUCTURAL_LINE_RE =
  /^(?:\\?(?:#|>|```|~~~|---\s*$|===\s*$)|[-*+•‣◦▪▫–—]\s+|(?:\d+|[a-z])[.)]\s+|[A-Z]\)\s+)/;
const SENTENCE_END_RE =
  /(\.+|[!?…:])(?:\s*\[\^[^\]]+\]|["'”’»›)\]}*_¹²³⁴⁵⁶⁷⁸⁹⁰†‡§])*/g;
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
const MINOR_TITLE_WORDS = new Set([
  'a',
  'an',
  'and',
  'as',
  'at',
  'by',
  'for',
  'from',
  'in',
  'into',
  'nor',
  'of',
  'on',
  'or',
  'per',
  'the',
  'to',
  'via',
  'vs',
  'with',
]);

function isAllCapsLine(line: string): boolean {
  return /(?:\p{Lu}.*){2}/u.test(line) && !/\p{Ll}/u.test(line);
}

function isStructuralOrAllCaps(line: string): boolean {
  const trimmed = line.trim();
  return STRUCTURAL_LINE_RE.test(trimmed) || isAllCapsLine(trimmed);
}

function isTitleCaseHeading(line: string, isStandalone: boolean): boolean {
  if (!isStandalone || line.length > 80 || /[,;]/.test(line)) return false;
  const words = line
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, ''))
    .filter(Boolean);
  if (words.length === 0 || words.length > 10) return false;
  const first = words[0];
  const last = words[words.length - 1];
  if (!/^[\p{Lu}\d]/u.test(first) || !/^[\p{Lu}\d]/u.test(last)) return false;
  return words.every(
    (w, idx) =>
      /^[\p{Lu}\d]/u.test(w) ||
      (idx > 0 &&
        idx < words.length - 1 &&
        MINOR_TITLE_WORDS.has(w.toLowerCase())),
  );
}

function endsWithTerminalPunctuation(text: string): boolean {
  let s = text.trimEnd();
  for (;;) {
    const next = s.replace(TRAILING_CLOSERS_RE, '').trimEnd();
    if (next === s) break;
    s = next;
  }
  return TERMINAL_PUNCT_RE.test(s);
}

function splitFirstSentence(
  text: string,
): { fragment: string; rest: string } | null {
  const paraEnd = text.indexOf('\n\n');
  const firstPara = paraEnd === -1 ? text : text.slice(0, paraEnd);
  SENTENCE_END_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = SENTENCE_END_RE.exec(firstPara))) {
    const punct = m[1];
    const matchEnd = m.index + m[0].length;
    const after = firstPara[matchEnd];
    if (after !== undefined && !/\s/.test(after)) continue;
    if (punct === ':' && after !== undefined && after !== '\n') continue;
    if (punct === '.') {
      const before = firstPara.slice(0, m.index);
      const abbrevMatch = /(?:^|[\s(["'“‘])([A-Za-z]+(?:\.[A-Za-z]+)*)$/.exec(
        before,
      );
      if (abbrevMatch && ABBREVIATIONS.has(abbrevMatch[1].toLowerCase())) {
        continue;
      }
    }
    return {
      fragment: text.slice(0, matchEnd).trimEnd(),
      rest: text.slice(matchEnd).replace(/^\s+/, ''),
    };
  }
  return null;
}

function joinAcrossPage(prev: string, fragment: string): string {
  if (/\p{L}[-\u00AD]$/u.test(prev) && /^\p{Ll}/u.test(fragment)) {
    return prev.slice(0, -1) + fragment;
  }
  return `${prev} ${fragment}`;
}

function rebalancePageSentences(pages: string[]): string[] {
  const result = [...pages];
  for (let i = 0; i < result.length - 1; i++) {
    const prev = result[i];
    const next = result[i + 1];
    if (!prev || !next) continue;
    if (endsWithTerminalPunctuation(prev)) continue;

    const prevLines = prev.split('\n');
    const lastLine = prevLines[prevLines.length - 1];
    const prevStandalone =
      prevLines.length === 1 || prevLines[prevLines.length - 2] === '';
    if (isStructuralOrAllCaps(lastLine)) continue;
    if (
      isTitleCaseHeading(lastLine, prevStandalone) &&
      !/^\p{Ll}/u.test(next)
    ) {
      continue;
    }

    const nextLines = next.split('\n');
    const firstLine = nextLines[0];
    const nextStandalone = nextLines.length === 1 || nextLines[1] === '';
    if (isStructuralOrAllCaps(firstLine)) continue;
    if (isTitleCaseHeading(firstLine, nextStandalone)) continue;

    const split = splitFirstSentence(next);
    if (!split) continue;

    result[i] = joinAcrossPage(prev, split.fragment);
    result[i + 1] = split.rest;
  }
  return result;
}

function pageMarkdown(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .map((l) =>
      /^\s*(#|>|```|~~~|---\s*$|===\s*$)/.test(l) ? `\\${l.trimStart()}` : l,
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const noExt = (p: string) => p.replace(/\.md$/, '');

export function chapterFile(
  folder: string,
  unit: Unit,
  digits: number,
): string {
  return posix.join(
    folder,
    RAW_CHAPTERS,
    `${String(unit.seq).padStart(digits, '0')} ${safeName(unit.shortTitle) ?? 'Untitled'}.md`,
  );
}

export function renderChapter(
  book: Book,
  unit: Unit,
  path: string,
  pdf: PdfText,
  assets: PageAsset[] = [],
): string {
  const byPage = new Map<number, PageAsset[]>();
  for (const a of assets) {
    const list = byPage.get(a.page);
    if (list) list.push(a);
    else byPage.set(a.page, [a]);
  }
  const lines = [
    '---',
    `title: ${yamlString(unit.title)}`,
    `raw_role: "chapter"`,
    `book: ${yamlString(book.title)}`,
    ...(book.author ? [`author: ${yamlString(book.author)}`] : []),
    ...(unit.part ? [`part: ${yamlString(unit.part)}`] : []),
    `chapter: ${unit.seq}`,
    ...(unit.section ? [`section: ${yamlString(unit.section)}`] : []),
    `pages: ${yamlString(`${unit.from}-${unit.to}`)}`,
    `converted_from: ${yamlString(posix.relative(posix.dirname(path), book.pdfPath))}`,
    '---',
    '',
    `# ${unit.title}`,
    '',
    `From [[${noExt(posix.join(book.folder, RAW_TEXT))}|${book.title}]], pages ${unit.from}–${unit.to}. The PDF opens at [[${book.pdfPath}#page=${unit.from}]].`,
  ];
  const chapterPages = rebalancePageSentences(
    Array.from({ length: unit.to - unit.from + 1 }, (_, i) =>
      pageMarkdown(pdf.pages[unit.from + i - 1]),
    ),
  );
  for (let i = 0; i < chapterPages.length; i++) {
    const p = unit.from + i;
    const md = chapterPages[i];
    const pageAssets = byPage.get(p) ?? [];
    const parts: string[] = [];
    if (md) parts.push(md);
    for (const asset of pageAssets) {
      parts.push(`![[${asset.path}|${asset.alt}]]`);
    }
    lines.push(
      '',
      `## Page ${p}`,
      '',
      parts.length ? parts.join('\n\n') : '_(no text on this page)_',
    );
  }
  const chapterFootnotes = (pdf.footnotes ?? []).filter(
    (f) => f.page >= unit.from && f.page <= unit.to,
  );
  if (chapterFootnotes.length) {
    const seen = new Set<string>();
    for (const fn of chapterFootnotes) {
      if (seen.has(fn.id)) continue;
      seen.add(fn.id);
      const clean = fn.text.replace(/\s+/g, ' ').trim();
      if (clean) lines.push('', `[^${fn.id}]: ${clean}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

export function renderIndex(
  book: Book,
  plan: UnitPlan,
  paths: string[],
  pdf: PdfText,
): string {
  const lines = [
    '---',
    `title: ${yamlString(book.title)}`,
    `aliases: [${yamlString(book.title)}]`,
    `raw_role: "index"`,
    ...(book.author ? [`author: ${yamlString(book.author)}`] : []),
    `converted_from: ${yamlString(posix.basename(book.pdfPath))}`,
    `pages: ${pdf.pages.length}`,
    `chapters: ${plan.units.length}`,
    `converted_at: ${yamlString(book.date)}`,
    '---',
    '',
    `# ${book.title}`,
    '',
    `Converted from [[${book.pdfPath}]] by docs-mcp. The text is in the chapter notes below, the reference concept notes quote and are checked against. A link to a page of the PDF, such as [[${book.pdfPath}#page=12]], resolves to the chapter holding that page.`,
  ];
  let part: string | null | undefined;
  plan.units.forEach((u, i) => {
    if (u.part !== part) {
      part = u.part;
      lines.push('', `## ${part ?? (plan.byPages ? 'Pages' : 'Chapters')}`, '');
    }
    lines.push(`- [[${noExt(paths[i])}|${u.title}]] · pages ${u.from}–${u.to}`);
  });
  if (plan.skipped.length) {
    lines.push('', '## Not split', '', 'Left in the PDF:', '');
    for (const s of plan.skipped)
      lines.push(
        `- [[${book.pdfPath}#page=${s.page}|${s.title}]] · page ${s.page}`,
      );
  }
  return `${lines.join('\n')}\n`;
}
