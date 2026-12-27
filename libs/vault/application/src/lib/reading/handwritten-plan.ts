import { posix } from '@ai-coach/util-path';
import {
  HANDWRITTEN_ROOT,
  MAX_HANDWRITTEN_IMAGE_BYTES,
  PARA_FOLDERS,
  handwrittenFolderForDate,
  handwrittenMimeType,
  handwrittenNotePathForDate,
  handwrittenPageFilename,
  inboxUploadCandidateName,
  isHandwrittenNotePath,
  isInboxImagePath,
  isRawReadableImagePath,
  isSupportedHandwrittenImage,
  parseHandwrittenNote,
  renderHandwrittenNote,
  validateInboxUploadFilename,
  type HandwrittenNoteSummary,
  type VaultNote,
  type VaultTree,
} from '@ai-coach/vault-domain';
import type { NoteStore } from '../ports/note-store.js';

export interface InboxImageItem {
  path: string;
  name: string;
  mimeType: string;
  sizeBytes: number | null;
}

export type InboxImageReadResult =
  | {
      ok: true;
      path: string;
      mimeType: string;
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

export async function listInboxImages(
  tree: VaultTree,
  store: NoteStore,
): Promise<InboxImageItem[]> {
  const paths: string[] = [];
  function walk(dir: string): void {
    for (const entry of tree.entries(dir)) {
      if (entry.name.startsWith('.')) continue;
      const child = posix.join(dir, entry.name);
      if (entry.isDirectory()) walk(child);
      else if (entry.isFile() && isInboxImagePath(child)) paths.push(child);
    }
  }
  walk(PARA_FOLDERS.inbox);
  paths.sort();

  const items: InboxImageItem[] = [];
  for (const path of paths) {
    const mimeType = handwrittenMimeType(path);
    if (!mimeType) continue;
    items.push({
      path,
      name: posix.basename(path),
      mimeType,
      sizeBytes: await safeFileSize(store, path),
    });
  }
  return items;
}

export async function readInboxImage(
  store: NoteStore,
  relPath: string,
  maxBytes = MAX_HANDWRITTEN_IMAGE_BYTES,
): Promise<InboxImageReadResult> {
  if (!isInboxImagePath(relPath)) {
    return {
      ok: false,
      error: `${relPath} is not a supported image (.png, .jpg, .jpeg, .webp) inside ${PARA_FOLDERS.inbox}/`,
    };
  }
  const mimeType = handwrittenMimeType(relPath);
  if (!mimeType) {
    return { ok: false, error: `unsupported image format: ${relPath}` };
  }
  if (!(await store.exists(relPath)) || (await store.isDir(relPath))) {
    return { ok: false, error: `no image at ${relPath}` };
  }
  if (store.fileSize) {
    const sizeBytes = await store.fileSize(relPath);
    if (sizeBytes > maxBytes) {
      return {
        ok: false,
        error: `${relPath} is ${sizeBytes} bytes, exceeding the ${maxBytes}-byte MCP image limit`,
      };
    }
  }
  const bytes = await store.readBytes(relPath);
  if (bytes.byteLength > maxBytes) {
    return {
      ok: false,
      error: `${relPath} is ${bytes.byteLength} bytes, exceeding the ${maxBytes}-byte MCP image limit`,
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
    errors.push('pages must include at least one inbox image path');
  }

  const transcription =
    typeof input.transcription === 'string' ? input.transcription.trim() : '';
  if (!transcription) {
    errors.push('transcription must not be empty');
  }

  const seenPages = new Set<string>();
  const moves: ArchiveHandwrittenMove[] = [];
  if (Array.isArray(input.pages)) {
    input.pages.forEach((pagePath, index) => {
      if (!isInboxImagePath(pagePath)) {
        errors.push(
          `pages[${index}]: ${pagePath} is not a supported image inside ${PARA_FOLDERS.inbox}/`,
        );
        return;
      }
      if (seenPages.has(pagePath)) {
        errors.push(`pages[${index}]: duplicate source image ${pagePath}`);
        return;
      }
      seenPages.add(pagePath);
      if (!tree.exists(pagePath)) {
        errors.push(`pages[${index}]: no file at ${pagePath}`);
        return;
      }
      if (folder) {
        const pageName = handwrittenPageFilename(index, pagePath);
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
  for (const move of plan.moves) {
    await store.moveFile(move.from, move.to);
  }
  await store.writeText(plan.notePath, plan.previewMarkdown, { create: true });
}

export async function buildRawView(
  tree: VaultTree,
  notes: VaultNote[],
  store: NoteStore,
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

  const pending = await listInboxImages(tree, store);
  return { archived, pending };
}

export async function readRawImage(
  store: NoteStore,
  relPath: string,
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  if (!isRawReadableImagePath(relPath)) return null;
  const contentType = handwrittenMimeType(relPath);
  if (!contentType) return null;
  if (!(await store.exists(relPath)) || (await store.isDir(relPath))) {
    return null;
  }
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
  maxBytes = MAX_HANDWRITTEN_IMAGE_BYTES,
): Promise<SaveInboxImageResult> {
  const validName = validateInboxUploadFilename(rawFilename);
  if (!validName) {
    return {
      ok: false,
      status: 400,
      error:
        'filename must be a .png, .jpg, .jpeg, or .webp image name without path separators',
    };
  }
  const mimeType = handwrittenMimeType(validName);
  if (!mimeType) {
    return {
      ok: false,
      status: 400,
      error: `unsupported image format: ${validName}`,
    };
  }
  if (bytes.byteLength === 0) {
    return {
      ok: false,
      status: 400,
      error: `${validName} is empty`,
    };
  }
  if (bytes.byteLength > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: `${validName} exceeds the ${maxBytes}-byte (10 MiB) image upload limit`,
    };
  }

  await store.makeDir(PARA_FOLDERS.inbox);

  for (let attempt = 1; attempt <= 9999; attempt++) {
    const candidateName = inboxUploadCandidateName(validName, attempt);
    const targetPath = posix.join(PARA_FOLDERS.inbox, candidateName);
    if (!isInboxImagePath(targetPath)) {
      return {
        ok: false,
        status: 400,
        error: `invalid inbox target path for ${validName}`,
      };
    }
    if (await store.exists(targetPath)) continue;
    try {
      await store.writeBytes(targetPath, bytes, { create: true });
      return {
        ok: true,
        item: {
          path: targetPath,
          name: candidateName,
          mimeType,
          sizeBytes: bytes.byteLength,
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

export { HANDWRITTEN_ROOT };
