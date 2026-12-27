import { posix } from '@ai-coach/util-path';
import {
  HANDWRITTEN_PDF_MIME,
  HANDWRITTEN_ROOT,
  MAX_HANDWRITTEN_IMAGE_BYTES,
  MAX_HANDWRITTEN_PDF_BYTES,
  PARA_FOLDERS,
  handwrittenFolderForDate,
  handwrittenMimeType,
  handwrittenNotePathForDate,
  handwrittenPageFilename,
  inboxMediaMimeType,
  inboxUploadCandidateName,
  isHandwrittenNotePath,
  isHandwrittenPdf,
  isInboxImagePath,
  isInboxMediaPath,
  isInboxPdfPath,
  isRawReadableImagePath,
  isSupportedHandwrittenImage,
  maxHandwrittenUploadBytes,
  parseHandwrittenNote,
  renderHandwrittenNote,
  validateInboxUploadFilename,
  type HandwrittenNoteSummary,
  type VaultNote,
  type VaultTree,
} from '@ai-coach/vault-domain';
import type { NoteStore } from '../ports/note-store.js';
import type { PdfPageRenderer } from './pdf-page-renderer.js';

export interface InboxImageItem {
  path: string;
  name: string;
  mimeType: string;
  sizeBytes: number | null;
  pageCount?: number;
}

export interface ReadInboxImageOptions {
  page?: number;
  maxBytes?: number;
  maxPdfBytes?: number;
}

export type InboxImageReadResult =
  | {
      ok: true;
      path: string;
      mimeType: string;
      sourceMimeType?: string;
      page?: number;
      pageCount?: number;
      sizeBytes: number;
      bytes: Uint8Array;
    }
  | {
      ok: false;
      error: string;
    };

export interface ArchiveHandwrittenInput {
  date: string;
  pages: string[];
  transcription: string;
  distilled?: string[];
}

export interface ArchiveHandwrittenMove {
  from: string;
  to: string;
  pageName: string;
  sourcePage?: number;
}

export interface ArchiveHandwrittenPlan {
  folder: string | null;
  notePath: string | null;
  moves: ArchiveHandwrittenMove[];
  previewMarkdown: string | null;
  warnings: string[];
  collisions: string[];
  errors: string[];
}

export interface RawView {
  archived: HandwrittenNoteSummary[];
  pending: InboxImageItem[];
}

export type SaveInboxImageResult =
  | {
      ok: true;
      item: InboxImageItem;
    }
  | {
      ok: false;
      status: 400 | 413;
      error: string;
    };

async function safeFileSize(
  store: NoteStore,
  relPath: string,
): Promise<number | null> {
  if (store.fileSize) {
    try {
      return await store.fileSize(relPath);
    } catch {
      return null;
    }
  }
  try {
    return (await store.readBytes(relPath)).byteLength;
  } catch {
    return null;
  }
}

async function safePdfPageCount(
  store: NoteStore,
  relPath: string,
  sizeBytes: number | null,
  renderPdfPages?: PdfPageRenderer,
): Promise<number | undefined> {
  if (!renderPdfPages) return undefined;
  if (sizeBytes !== null && sizeBytes > MAX_HANDWRITTEN_PDF_BYTES) {
    return undefined;
  }
  try {
    const bytes = await store.readBytes(relPath);
    if (bytes.byteLength > MAX_HANDWRITTEN_PDF_BYTES) return undefined;
    const info = await renderPdfPages(bytes, { countOnly: true });
    return info.pageCount > 0 ? info.pageCount : undefined;
  } catch {
    return undefined;
  }
}

export async function listInboxImages(
  tree: VaultTree,
  store: NoteStore,
  renderPdfPages?: PdfPageRenderer,
): Promise<InboxImageItem[]> {
  const paths: string[] = [];
  function walk(dir: string): void {
    for (const entry of tree.entries(dir)) {
      if (entry.name.startsWith('.')) continue;
      const child = posix.join(dir, entry.name);
      if (entry.isDirectory()) walk(child);
      else if (entry.isFile() && isInboxMediaPath(child)) paths.push(child);
    }
  }
  walk(PARA_FOLDERS.inbox);
  paths.sort();

  const items: InboxImageItem[] = [];
  for (const path of paths) {
    const mimeType = inboxMediaMimeType(path);
    if (!mimeType) continue;
    const sizeBytes = await safeFileSize(store, path);
    const pageCount = isInboxPdfPath(path)
      ? await safePdfPageCount(store, path, sizeBytes, renderPdfPages)
      : undefined;
    items.push({
      path,
      name: posix.basename(path),
      mimeType,
      sizeBytes,
      ...(pageCount !== undefined ? { pageCount } : {}),
    });
  }
  return items;
}

export async function readInboxImage(
  store: NoteStore,
  relPath: string,
  maxBytesOrOpts: number | ReadInboxImageOptions = MAX_HANDWRITTEN_IMAGE_BYTES,
  renderPdfPages?: PdfPageRenderer,
): Promise<InboxImageReadResult> {
  const opts: ReadInboxImageOptions =
    typeof maxBytesOrOpts === 'number'
      ? { maxBytes: maxBytesOrOpts }
      : maxBytesOrOpts;
  const maxImageBytes = opts.maxBytes ?? MAX_HANDWRITTEN_IMAGE_BYTES;
  const maxPdfBytes = opts.maxPdfBytes ?? MAX_HANDWRITTEN_PDF_BYTES;

  if (!isInboxMediaPath(relPath)) {
    return {
      ok: false,
      error: `${relPath} is not a supported image or PDF (.png, .jpg, .jpeg, .webp, .pdf) inside ${PARA_FOLDERS.inbox}/`,
    };
  }
  if (!(await store.exists(relPath)) || (await store.isDir(relPath))) {
    return { ok: false, error: `no image or PDF at ${relPath}` };
  }

  if (isInboxPdfPath(relPath)) {
    if (!renderPdfPages) {
      return {
        ok: false,
        error: `PDF rasterization is not configured to read ${relPath}`,
      };
    }
    const requestedPage = opts.page ?? 1;
    if (!Number.isInteger(requestedPage) || requestedPage < 1) {
      return {
        ok: false,
        error: `page must be a positive integer, got ${String(opts.page)}`,
      };
    }
    if (store.fileSize) {
      const sizeBytes = await store.fileSize(relPath);
      if (sizeBytes > maxPdfBytes) {
        return {
          ok: false,
          error: `${relPath} is ${sizeBytes} bytes, exceeding the ${maxPdfBytes}-byte PDF limit`,
        };
      }
    }
    const pdfBytes = await store.readBytes(relPath);
    if (pdfBytes.byteLength > maxPdfBytes) {
      return {
        ok: false,
        error: `${relPath} is ${pdfBytes.byteLength} bytes, exceeding the ${maxPdfBytes}-byte PDF limit`,
      };
    }
    let rendered;
    try {
      rendered = await renderPdfPages(pdfBytes, { page: requestedPage });
    } catch (err) {
      return {
        ok: false,
        error: `failed to rasterize ${relPath}: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
    if (rendered.pageCount === 0) {
      return { ok: false, error: `${relPath} contains no pages` };
    }
    const pageResult = rendered.pages[0];
    if (!pageResult) {
      return {
        ok: false,
        error: `${relPath} has ${rendered.pageCount} page(s); requested page ${requestedPage} is out of range`,
      };
    }
    if (pageResult.bytes.byteLength > maxImageBytes) {
      return {
        ok: false,
        error: `rasterized page ${requestedPage} of ${relPath} is ${pageResult.bytes.byteLength} bytes, exceeding the ${maxImageBytes}-byte MCP image limit`,
      };
    }
    return {
      ok: true,
      path: relPath,
      mimeType: 'image/png',
      sourceMimeType: HANDWRITTEN_PDF_MIME,
      page: requestedPage,
      pageCount: rendered.pageCount,
      sizeBytes: pageResult.bytes.byteLength,
      bytes: pageResult.bytes,
    };
  }

  const mimeType = handwrittenMimeType(relPath);
  if (!mimeType) {
    return { ok: false, error: `unsupported image format: ${relPath}` };
  }
  if (store.fileSize) {
    const sizeBytes = await store.fileSize(relPath);
    if (sizeBytes > maxImageBytes) {
      return {
        ok: false,
        error: `${relPath} is ${sizeBytes} bytes, exceeding the ${maxImageBytes}-byte MCP image limit`,
      };
    }
  }
  const bytes = await store.readBytes(relPath);
  if (bytes.byteLength > maxImageBytes) {
    return {
      ok: false,
      error: `${relPath} is ${bytes.byteLength} bytes, exceeding the ${maxImageBytes}-byte MCP image limit`,
    };
  }
  return {
    ok: true,
    path: relPath,
    mimeType,
    sizeBytes: bytes.byteLength,
    bytes,
  };
}

function isValidDistilledPath(relPath: string): boolean {
  if (!relPath || relPath.startsWith('/') || relPath.includes('\\')) {
    return false;
  }
  const segments = relPath.split('/');
  if (
    segments.some((s) => !s || s === '.' || s === '..' || s.startsWith('.'))
  ) {
    return false;
  }
  return relPath.endsWith('.md');
}

export function planArchiveHandwritten(
  tree: VaultTree,
  notes: VaultNote[],
  input: ArchiveHandwrittenInput,
  pdfPageCounts?: ReadonlyMap<string, number>,
  pdfErrors?: ReadonlyMap<string, string>,
): ArchiveHandwrittenPlan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const collisions: string[] = [];

  const folder = handwrittenFolderForDate(input.date);
  const notePath = handwrittenNotePathForDate(input.date);
  if (!folder || !notePath) {
    errors.push(
      `date must be a valid YYYY-MM-DD calendar date, got "${input.date}"`,
    );
  }

  if (!Array.isArray(input.pages) || input.pages.length === 0) {
    errors.push('pages must include at least one inbox image or PDF path');
  }

  const transcription =
    typeof input.transcription === 'string' ? input.transcription.trim() : '';
  if (!transcription) {
    errors.push('transcription must not be empty');
  }

  const seenPages = new Set<string>();
  const moves: ArchiveHandwrittenMove[] = [];
  let outputPageIndex = 0;

  if (Array.isArray(input.pages)) {
    input.pages.forEach((pagePath, index) => {
      if (!isInboxMediaPath(pagePath)) {
        errors.push(
          `pages[${index}]: ${pagePath} is not a supported image or PDF inside ${PARA_FOLDERS.inbox}/`,
        );
        return;
      }
      if (seenPages.has(pagePath)) {
        errors.push(`pages[${index}]: duplicate source file ${pagePath}`);
        return;
      }
      seenPages.add(pagePath);
      if (!tree.exists(pagePath)) {
        errors.push(`pages[${index}]: no file at ${pagePath}`);
        return;
      }
      if (isInboxPdfPath(pagePath)) {
        const pdfErr = pdfErrors?.get(pagePath);
        if (pdfErr) {
          errors.push(`pages[${index}]: ${pdfErr}`);
          return;
        }
        const count = pdfPageCounts?.get(pagePath);
        if (count === undefined || count < 1) {
          errors.push(
            `pages[${index}]: could not determine page count for PDF ${pagePath}`,
          );
          return;
        }
        if (folder) {
          for (let sourcePage = 1; sourcePage <= count; sourcePage++) {
            const pageName = handwrittenPageFilename(
              outputPageIndex++,
              pagePath,
            );
            const to = posix.join(folder, pageName);
            moves.push({ from: pagePath, to, pageName, sourcePage });
            if (tree.exists(to)) collisions.push(to);
          }
        }
        return;
      }
      if (folder) {
        const pageName = handwrittenPageFilename(outputPageIndex++, pagePath);
        const to = posix.join(folder, pageName);
        moves.push({ from: pagePath, to, pageName });
        if (tree.exists(to)) collisions.push(to);
      }
    });
  }

  if (notePath && tree.exists(notePath)) {
    collisions.push(notePath);
  }
  if (
    folder &&
    tree.entries(folder).length > 0 &&
    !collisions.includes(folder)
  ) {
    collisions.push(folder);
  }

  const byPath = new Map(notes.map((n) => [n.path, n]));
  const distilled: string[] = [];
  for (const d of input.distilled ?? []) {
    if (!isValidDistilledPath(d)) {
      errors.push(`distilled: "${d}" is not a valid vault Markdown path`);
      continue;
    }
    if (!distilled.includes(d)) distilled.push(d);
    if (!byPath.has(d)) {
      warnings.push(
        `distilled note "${d}" does not exist yet (link will resolve once created)`,
      );
    }
  }

  const clean = !errors.length && Boolean(folder && notePath);
  const previewMarkdown = clean
    ? renderHandwrittenNote(
        {
          date: input.date,
          pages: moves.map((m) => m.pageName),
          transcription,
          distilled,
        },
        notes,
      )
    : null;

  return {
    folder,
    notePath,
    moves,
    previewMarkdown,
    warnings,
    collisions,
    errors,
  };
}

export async function executeArchiveHandwritten(
  store: NoteStore,
  plan: ArchiveHandwrittenPlan,
  renderPdfPages?: PdfPageRenderer,
): Promise<void> {
  if (
    plan.errors.length ||
    plan.collisions.length ||
    !plan.folder ||
    !plan.notePath ||
    plan.previewMarkdown === null
  ) {
    throw new Error(
      'cannot execute an archive handwritten plan with errors or collisions',
    );
  }
  await store.makeDir(plan.folder);

  const pdfMovesBySource = new Map<string, ArchiveHandwrittenMove[]>();
  const imageMoves: ArchiveHandwrittenMove[] = [];
  for (const move of plan.moves) {
    if (move.sourcePage !== undefined) {
      const list = pdfMovesBySource.get(move.from) ?? [];
      list.push(move);
      pdfMovesBySource.set(move.from, list);
    } else {
      imageMoves.push(move);
    }
  }

  for (const [pdfPath, pdfMoves] of pdfMovesBySource) {
    if (!renderPdfPages) {
      throw new Error(
        `PDF rasterization is not configured to archive ${pdfPath}`,
      );
    }
    const pdfBytes = await store.readBytes(pdfPath);
    const rendered = await renderPdfPages(pdfBytes);
    const byPage = new Map(rendered.pages.map((p) => [p.page, p]));
    for (const move of pdfMoves) {
      const pageNum = move.sourcePage ?? 1;
      const pageData = byPage.get(pageNum);
      if (!pageData) {
        throw new Error(`failed to rasterize page ${pageNum} of ${pdfPath}`);
      }
      await store.writeBytes(move.to, pageData.bytes, { create: true });
    }
    await store.deleteFile(pdfPath);
  }

  for (const move of imageMoves) {
    await store.moveFile(move.from, move.to);
  }

  await store.writeText(plan.notePath, plan.previewMarkdown, { create: true });
}

export async function buildRawView(
  tree: VaultTree,
  notes: VaultNote[],
  store: NoteStore,
  renderPdfPages?: PdfPageRenderer,
): Promise<RawView> {
  const archived: HandwrittenNoteSummary[] = [];
  for (const note of notes) {
    if (!isHandwrittenNotePath(note.path)) continue;
    const folder = posix.dirname(note.path);
    const folderImages = tree
      .entries(folder)
      .filter((e) => e.isFile() && isSupportedHandwrittenImage(e.name))
      .map((e) => e.name);
    const summary = parseHandwrittenNote(note, folderImages, notes);
    if (summary) archived.push(summary);
  }
  archived.sort((a, b) => b.date.localeCompare(a.date));

  const pending = await listInboxImages(tree, store, renderPdfPages);
  return { archived, pending };
}

export async function readRawImage(
  store: NoteStore,
  relPath: string,
  page = 1,
  renderPdfPages?: PdfPageRenderer,
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  if (!isRawReadableImagePath(relPath)) return null;
  if (!(await store.exists(relPath)) || (await store.isDir(relPath))) {
    return null;
  }
  if (isInboxPdfPath(relPath)) {
    if (!renderPdfPages || !Number.isInteger(page) || page < 1) return null;
    if (store.fileSize) {
      try {
        if ((await store.fileSize(relPath)) > MAX_HANDWRITTEN_PDF_BYTES) {
          return null;
        }
      } catch {
        return null;
      }
    }
    try {
      const pdfBytes = await store.readBytes(relPath);
      if (pdfBytes.byteLength > MAX_HANDWRITTEN_PDF_BYTES) return null;
      const rendered = await renderPdfPages(pdfBytes, { page });
      const first = rendered.pages[0];
      if (!first) return null;
      return { bytes: first.bytes, contentType: 'image/png' };
    } catch {
      return null;
    }
  }
  const contentType = handwrittenMimeType(relPath);
  if (!contentType) return null;
  try {
    return { bytes: await store.readBytes(relPath), contentType };
  } catch {
    return null;
  }
}

function isAlreadyExistsError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 'EEXIST'
  );
}

export async function saveInboxImage(
  store: NoteStore,
  rawFilename: string,
  bytes: Uint8Array,
  maxBytes?: number,
  renderPdfPages?: PdfPageRenderer,
): Promise<SaveInboxImageResult> {
  const validName = validateInboxUploadFilename(rawFilename);
  if (!validName) {
    return {
      ok: false,
      status: 400,
      error:
        'filename must be a .png, .jpg, .jpeg, .webp, or .pdf file name without path separators',
    };
  }
  const mimeType = inboxMediaMimeType(validName);
  if (!mimeType) {
    return {
      ok: false,
      status: 400,
      error: `unsupported file format: ${validName}`,
    };
  }
  if (bytes.byteLength === 0) {
    return {
      ok: false,
      status: 400,
      error: `${validName} is empty`,
    };
  }
  const limit = maxBytes ?? maxHandwrittenUploadBytes(validName);
  if (bytes.byteLength > limit) {
    const label = isHandwrittenPdf(validName) ? '25 MiB PDF' : '10 MiB image';
    return {
      ok: false,
      status: 413,
      error: `${validName} exceeds the ${limit}-byte (${label}) upload limit`,
    };
  }

  await store.makeDir(PARA_FOLDERS.inbox);

  for (let attempt = 1; attempt <= 9999; attempt++) {
    const candidateName = inboxUploadCandidateName(validName, attempt);
    const targetPath = posix.join(PARA_FOLDERS.inbox, candidateName);
    if (!isInboxMediaPath(targetPath)) {
      return {
        ok: false,
        status: 400,
        error: `invalid inbox target path for ${validName}`,
      };
    }
    if (await store.exists(targetPath)) continue;
    try {
      await store.writeBytes(targetPath, bytes, { create: true });
      let pageCount: number | undefined;
      if (isHandwrittenPdf(candidateName) && renderPdfPages) {
        try {
          const info = await renderPdfPages(bytes, { countOnly: true });
          if (info.pageCount > 0) pageCount = info.pageCount;
        } catch {
          pageCount = undefined;
        }
      }
      return {
        ok: true,
        item: {
          path: targetPath,
          name: candidateName,
          mimeType,
          sizeBytes: bytes.byteLength,
          ...(pageCount !== undefined ? { pageCount } : {}),
        },
      };
    } catch (err) {
      if (isAlreadyExistsError(err)) continue;
      throw err;
    }
  }

  return {
    ok: false,
    status: 400,
    error: `could not find an available filename in ${PARA_FOLDERS.inbox}/ for ${validName}`,
  };
}

export { HANDWRITTEN_ROOT, isInboxImagePath };
