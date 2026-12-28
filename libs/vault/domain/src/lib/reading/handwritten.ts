import { posix } from '@ai-coach/util-path';
import { yamlString } from '../note/md.js';
import type { VaultNote } from '../note/note.js';
import { PARA_FOLDERS } from '../note/para.js';
import { HANDWRITTEN_NOTE, HANDWRITTEN_ROOT } from './raw-paths.js';

export const HANDWRITTEN_TYPE = 'handwritten-note';
export const MAX_HANDWRITTEN_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_HANDWRITTEN_PDF_BYTES = 25 * 1024 * 1024;
export const HANDWRITTEN_PDF_MIME = 'application/pdf';

export const HANDWRITTEN_IMAGE_MIME: Readonly<Record<string, string>> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

export const HANDWRITTEN_INBOX_MIME: Readonly<Record<string, string>> = {
  ...HANDWRITTEN_IMAGE_MIME,
  '.pdf': HANDWRITTEN_PDF_MIME,
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface HandwrittenNoteInput {
  date: string;
  pages: string[];
  transcription: string;
  distilled?: string[];
}

export interface HandwrittenPageEntry {
  name: string;
  path: string;
}

export interface HandwrittenDistilledLink {
  path: string;
  title: string;
  exists: boolean;
}

export interface HandwrittenNoteSummary {
  id: string;
  date: string;
  folder: string;
  notePath: string;
  title: string;
  pages: HandwrittenPageEntry[];
  transcription: string;
  distilledLinks: HandwrittenDistilledLink[];
}

function isSafeRelPath(relPath: string): boolean {
  if (!relPath || relPath.startsWith('/') || relPath.includes('\\')) {
    return false;
  }
  const segments = relPath.split('/');
  if (
    segments.some((s) => !s || s === '.' || s === '..' || s.startsWith('.'))
  ) {
    return false;
  }
  return true;
}

export function isValidCalendarDate(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

export function handwrittenMimeType(filePath: string): string | null {
  const ext = posix.extname(filePath).toLowerCase();
  return HANDWRITTEN_IMAGE_MIME[ext] ?? null;
}

export function isSupportedHandwrittenImage(filePath: string): boolean {
  return handwrittenMimeType(filePath) !== null;
}

export function isHandwrittenPdf(filePath: string): boolean {
  return posix.extname(filePath).toLowerCase() === '.pdf';
}

export function inboxMediaMimeType(filePath: string): string | null {
  const ext = posix.extname(filePath).toLowerCase();
  return HANDWRITTEN_INBOX_MIME[ext] ?? null;
}

export function isSupportedInboxMedia(filePath: string): boolean {
  return inboxMediaMimeType(filePath) !== null;
}

export function maxHandwrittenUploadBytes(filePath: string): number {
  return isHandwrittenPdf(filePath)
    ? MAX_HANDWRITTEN_PDF_BYTES
    : MAX_HANDWRITTEN_IMAGE_BYTES;
}

export function isInboxImagePath(relPath: string): boolean {
  if (!isSafeRelPath(relPath)) return false;
  const prefix = `${PARA_FOLDERS.inbox}/`;
  if (!relPath.startsWith(prefix)) return false;
  return isSupportedHandwrittenImage(relPath);
}

export function isInboxPdfPath(relPath: string): boolean {
  if (!isSafeRelPath(relPath)) return false;
  const prefix = `${PARA_FOLDERS.inbox}/`;
  if (!relPath.startsWith(prefix)) return false;
  return isHandwrittenPdf(relPath);
}

export function isInboxMediaPath(relPath: string): boolean {
  return isInboxImagePath(relPath) || isInboxPdfPath(relPath);
}

export function handwrittenFolderForDate(date: string): string | null {
  if (!isValidCalendarDate(date)) return null;
  return posix.join(HANDWRITTEN_ROOT, date);
}

export function handwrittenNotePathForDate(date: string): string | null {
  const folder = handwrittenFolderForDate(date);
  return folder ? posix.join(folder, HANDWRITTEN_NOTE) : null;
}

export function isHandwrittenNotePath(relPath: string): boolean {
  if (!isSafeRelPath(relPath)) return false;
  const prefix = `${HANDWRITTEN_ROOT}/`;
  if (!relPath.startsWith(prefix)) return false;
  const rest = relPath.slice(prefix.length).split('/');
  return (
    rest.length === 2 &&
    isValidCalendarDate(rest[0]) &&
    rest[1] === HANDWRITTEN_NOTE
  );
}

export function isHandwrittenImagePath(relPath: string): boolean {
  if (!isSafeRelPath(relPath)) return false;
  const prefix = `${HANDWRITTEN_ROOT}/`;
  if (!relPath.startsWith(prefix)) return false;
  const rest = relPath.slice(prefix.length).split('/');
  return (
    rest.length === 2 &&
    isValidCalendarDate(rest[0]) &&
    isSupportedHandwrittenImage(rest[1])
  );
}

export function isRawReadableImagePath(relPath: string): boolean {
  return isInboxMediaPath(relPath) || isHandwrittenImagePath(relPath);
}

export function validateInboxUploadFilename(
  rawFilename: string,
): string | null {
  if (typeof rawFilename !== 'string') return null;
  const name = rawFilename.trim();
  if (
    !name ||
    name.startsWith('.') ||
    name.includes('/') ||
    name.includes('\\') ||
    name.includes('..') ||
    name.includes('\0')
  ) {
    return null;
  }
  if (!isSupportedInboxMedia(name)) return null;
  const ext = posix.extname(name);
  const stem = posix.basename(name, ext).trim();
  if (!stem) return null;
  return name;
}

export function inboxUploadCandidateName(
  filename: string,
  attempt: number,
): string {
  if (attempt <= 1) return filename;
  const ext = posix.extname(filename);
  const stem = posix.basename(filename, ext);
  return `${stem}-${attempt}${ext}`;
}

export function handwrittenPageFilename(
  index: number,
  sourcePath: string,
): string {
  const rawExt = posix.extname(sourcePath).toLowerCase();
  const ext = rawExt === '.jpeg' ? '.jpg' : rawExt === '.pdf' ? '.png' : rawExt;
  return `p${index + 1}${ext}`;
}

function yamlListLines(key: string, values: string[]): string[] {
  return values.length
    ? [`${key}:`, ...values.map((v) => `  - ${yamlString(v)}`)]
    : [`${key}: []`];
}

function distilledWikilink(
  path: string,
  byPath: Map<string, VaultNote>,
): string {
  const title = byPath.get(path)?.title ?? posix.basename(path, '.md');
  return `- [[${path.replace(/\.md$/, '')}|${title}]]`;
}

export function renderHandwrittenNote(
  input: HandwrittenNoteInput,
  notes: VaultNote[] = [],
): string {
  const byPath = new Map(notes.map((n) => [n.path, n]));
  const distilled = input.distilled ?? [];
  const title = `Handwritten Note — ${input.date}`;
  const lines = [
    '---',
    `title: ${yamlString(title)}`,
    `type: ${yamlString(HANDWRITTEN_TYPE)}`,
    `date: ${yamlString(input.date)}`,
    ...yamlListLines('pages', input.pages),
    ...yamlListLines('distilled', distilled),
    '---',
    '',
    `# ${title}`,
    '',
    '## Pages',
    '',
    ...input.pages.map((p, i) => `![Page ${i + 1}](${p})`),
    '',
    '## Transcription',
    '',
    input.transcription.trim(),
  ];
  if (distilled.length) {
    lines.push('', '## Distilled', '');
    for (const d of distilled) lines.push(distilledWikilink(d, byPath));
  }
  return `${lines.join('\n')}\n`;
}

function extractSection(body: string, heading: string): string {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((l) => l.trim() === `## ${heading}`);
  if (start === -1) return '';
  const out: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out.join('\n').trim();
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is string => typeof v === 'string' && v.trim().length > 0,
  );
}

export function parseHandwrittenNote(
  note: VaultNote,
  folderImageNames: string[],
  allNotes: VaultNote[],
): HandwrittenNoteSummary | null {
  if (!isHandwrittenNotePath(note.path)) return null;
  const folder = posix.dirname(note.path);
  const folderDate = posix.basename(folder);
  const fmDate =
    typeof note.frontmatter.date === 'string' &&
    isValidCalendarDate(note.frontmatter.date)
      ? note.frontmatter.date
      : folderDate;

  const available = new Set(
    folderImageNames.filter((name) => isSupportedHandwrittenImage(name)),
  );
  const orderedNames: string[] = [];
  for (const name of stringList(note.frontmatter.pages)) {
    if (available.has(name) && !orderedNames.includes(name)) {
      orderedNames.push(name);
    }
  }
  for (const name of [...available].sort()) {
    if (!orderedNames.includes(name)) orderedNames.push(name);
  }

  const pages: HandwrittenPageEntry[] = orderedNames.map((name) => ({
    name,
    path: posix.join(folder, name),
  }));

  const byPath = new Map(allNotes.map((n) => [n.path, n]));
  const distilledPaths = stringList(note.frontmatter.distilled);
  const distilledLinks: HandwrittenDistilledLink[] = distilledPaths.map((p) => {
    const target = byPath.get(p);
    return {
      path: p,
      title: target?.title ?? posix.basename(p, '.md'),
      exists: Boolean(target),
    };
  });

  const transcription =
    extractSection(note.body, 'Transcription') || note.body.trim();

  return {
    id: fmDate,
    date: fmDate,
    folder,
    notePath: note.path,
    title: note.title || `Handwritten Note — ${fmDate}`,
    pages,
    transcription,
    distilledLinks,
  };
}
