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
  for (let p = unit.from; p <= unit.to; p++) {
    const md = pageMarkdown(pdf.pages[p - 1]);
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
