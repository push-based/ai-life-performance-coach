import { posix } from '@ai-coach/util-path';
import { RAW_PDF, RAW_ROOT, RAW_TEXT, VaultTree } from '@ai-coach/vault-domain';
import type { NoteStore } from '../ports/note-store.js';
import { safeName } from '../shared/names.js';
import {
  assetFile,
  type Book,
  chapterFile,
  type PageAsset,
  renderChapter,
  renderIndex,
} from './convert-render.js';
import {
  CONVERTIBLE,
  MAX_UNIT_CHARS,
  type PdfText,
  planUnits,
} from './convert-units.js';

export interface ConvertOptions {
  author?: string;
  title?: string;
  maxChars?: number;
}

export interface ConvertPlan {
  source: string;
  move: { from: string; to: string } | null;
  to: string | null;
  chapters: { path: string; title: string; pages: string; chars: number }[];
  assets: string[];
  skipped: { title: string; page: number }[];
  byPages: boolean;
  collisions: string[];
  errors: string[];
  pages: number;
  chars: number;
  writes: { path: string; content: string }[];
  assetWrites: { path: string; bytes: Uint8Array }[];
}

export type PdfLoader = (path: string) => Promise<PdfText>;

export async function planConvert(
  tree: VaultTree,
  loadPdf: PdfLoader,
  path: string,
  date: string,
  opts: ConvertOptions = {},
): Promise<ConvertPlan> {
  const plan: ConvertPlan = {
    source: path,
    move: null,
    to: null,
    chapters: [],
    assets: [],
    skipped: [],
    byPages: false,
    collisions: [],
    errors: [],
    pages: 0,
    chars: 0,
    writes: [],
    assetWrites: [],
  };
  if (
    !path.startsWith(`${RAW_ROOT}/`) ||
    path.split('/').some((p) => p === '..' || p.startsWith('.'))
  ) {
    plan.errors.push(`${path} is not under ${RAW_ROOT}/`);
    return plan;
  }
  if (!CONVERTIBLE.test(path)) {
    plan.errors.push(
      `${path} is not a PDF or EPUB; only PDF and EPUB files can be converted`,
    );
    return plan;
  }
  if (!tree.exists(path)) {
    plan.errors.push(`no file ${path}`);
    return plan;
  }
  const parts = path.split('/');
  if (parts.length < 4) {
    plan.errors.push(
      `${path} is not in a kind folder; put it under ${RAW_ROOT}/<kind>/, e.g. Books`,
    );
    return plan;
  }
  if (opts.maxChars !== undefined && !(opts.maxChars >= 1000)) {
    plan.errors.push('maxChars must be at least 1000');
    return plan;
  }
  let pdf: PdfText;
  try {
    pdf = await loadPdf(path);
  } catch (err) {
    const format = /\.epub$/i.test(path) ? 'an EPUB' : 'a PDF';
    plan.errors.push(
      `${path} could not be read as ${format}: ${err instanceof Error ? err.message : String(err)}`,
    );
    return plan;
  }
  plan.pages = pdf.pages.length;
  plan.chars = pdf.pages.reduce((n, p) => n + p.length, 0);
  if (!pdf.pages.some((p) => p.trim())) {
    plan.errors.push(
      `${path} has no extractable text (a scanned PDF needs OCR first)`,
    );
    return plan;
  }

  let folder = posix.dirname(path);
  if (parts.length < 6) {
    const author = safeName(
      opts.author ?? (parts.length === 5 ? parts[3] : (pdf.author ?? '')),
    );
    const work = safeName(
      opts.title ?? pdf.title ?? posix.basename(path).replace(CONVERTIBLE, ''),
    );
    if (!author) {
      plan.errors.push(`${path} names no author in its metadata; pass author`);
      return plan;
    }
    if (!work) {
      plan.errors.push(`${path} gives no usable title; pass title`);
      return plan;
    }
    folder = posix.join(RAW_ROOT, parts[2], author, work);
  }
  const rawFilename = /\.epub$/i.test(path) ? 'e-book.epub' : RAW_PDF;
  const pdfPath = posix.join(folder, rawFilename);
  if (pdfPath !== path) plan.move = { from: path, to: pdfPath };
  plan.to = posix.join(folder, RAW_TEXT);

  const units = planUnits(pdf, opts.maxChars ?? MAX_UNIT_CHARS);
  const book: Book = {
    title: pdf.title ?? posix.basename(folder),
    author: pdf.author,
    folder,
    pdfPath,
    date,
  };
  const digits = Math.max(2, String(units.units.at(-1)?.seq ?? 1).length);
  const pageDigits = Math.max(2, String(pdf.pages.length).length);
  const includedPages = new Set<number>();
  for (const u of units.units) {
    for (let p = u.from; p <= u.to; p++) includedPages.add(p);
  }
  const plannedAssets: { asset: PageAsset; bytes: Uint8Array }[] = (
    pdf.images ?? []
  )
    .filter((img) => includedPages.has(img.page))
    .map((img) => ({
      asset: {
        page: img.page,
        path: assetFile(folder, img, pageDigits),
        alt: img.alt,
      },
      bytes: img.bytes,
    }));
  const paths = units.units.map((u) => chapterFile(folder, u, digits));
  plan.chapters = units.units.map((u, i) => ({
    path: paths[i],
    title: u.title,
    pages: `${u.from}-${u.to}`,
    chars: u.chars,
  }));
  plan.assets = plannedAssets.map((a) => a.asset.path);
  plan.skipped = units.skipped;
  plan.byPages = units.byPages;
  const pageAssetList = plannedAssets.map((a) => a.asset);
  plan.writes = [
    ...units.units.map((u, i) => ({
      path: paths[i],
      content: renderChapter(book, u, paths[i], pdf, pageAssetList),
    })),
    { path: plan.to, content: renderIndex(book, units, paths, pdf) },
  ];
  plan.assetWrites = plannedAssets.map((a) => ({
    path: a.asset.path,
    bytes: a.bytes,
  }));
  for (const target of [
    ...(plan.move ? [plan.move.to] : []),
    ...plan.writes.map((w) => w.path),
    ...plan.assetWrites.map((w) => w.path),
  ]) {
    if (tree.exists(target)) plan.collisions.push(target);
  }
  const dupes = paths.filter((p, i) => paths.indexOf(p) !== i);
  if (dupes.length)
    plan.errors.push(
      `two chapters would share a file name: ${[...new Set(dupes)].join(', ')}`,
    );
  return plan;
}

export async function executeConvert(
  store: NoteStore,
  plan: ConvertPlan,
): Promise<void> {
  if (
    plan.errors.length ||
    plan.collisions.length ||
    !plan.to ||
    !plan.writes.length
  )
    throw new Error('refusing to write a conversion with errors or collisions');
  if (plan.move) await store.moveFile(plan.move.from, plan.move.to);
  for (const w of plan.writes)
    await store.writeText(w.path, w.content, { create: true });
  for (const a of plan.assetWrites)
    await store.writeBytes(a.path, a.bytes, { create: true });
}
