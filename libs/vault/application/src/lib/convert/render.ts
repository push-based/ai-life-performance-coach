import { posix } from '@ai-coach/util-path';
import { yamlString } from '@ai-coach/vault-domain';
import { safeName } from '../filing/index.js';
import {
  RAW_CHAPTERS,
  RAW_PDF,
  RAW_TEXT,
  type PdfText,
  type Unit,
  type UnitPlan,
} from './units.js';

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
): string {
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
  for (let p = unit.from; p <= unit.to; p++)
    lines.push(
      '',
      `## Page ${p}`,
      '',
      pageMarkdown(pdf.pages[p - 1]) || '_(no text on this page)_',
    );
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
    `converted_from: ${yamlString(RAW_PDF)}`,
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
