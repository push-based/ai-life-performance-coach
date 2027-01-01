import { posix } from '@askesis/util-path';
import { yamlString } from '../note/md.js';
import type { VaultNote } from '../note/note.js';
import { PARA_FOLDERS } from '../note/para.js';

export const READING_ITEM_TYPE = 'reading';
export const READING_LIBRARY_FOLDER = posix.join(
  PARA_FOLDERS.areas,
  'Reading',
  'Library',
);

export const READING_TRACKS = ['growth', 'fun'] as const;
export const READING_FORMATS = ['book', 'article', 'comic'] as const;
export const READING_ITEM_STATUSES = [
  'planned',
  'reading',
  'read',
  'paused',
  'dropped',
] as const;

export type ReadingTrack = (typeof READING_TRACKS)[number];
export type ReadingFormat = (typeof READING_FORMATS)[number];
export type ReadingItemStatus = (typeof READING_ITEM_STATUSES)[number];

export interface ReadingItemFields {
  author: string | null;
  track: ReadingTrack;
  format: ReadingFormat;
  status: ReadingItemStatus;
  categories: string[];
  targetYear: number | null;
  finishedYear: number | null;
  rating: number | null;
  currentPage: number | null;
  totalPages: number | null;
  url: string | null;
  estimatedMinutes: number | null;
  distillCandidate: boolean;
  rawSource: string | null;
  skills: string[];
  areas: string[];
  goals: string[];
  updated: string | null;
}

export interface ReadingItemInput {
  title: string;
  author?: string | null;
  track?: ReadingTrack;
  format?: ReadingFormat;
  status?: ReadingItemStatus;
  categories?: string[];
  genres?: string[];
  target_year?: number | null;
  finished_year?: number | null;
  rating?: number | null;
  current_page?: number | null;
  total_pages?: number | null;
  url?: string | null;
  estimated_minutes?: number | null;
  distill_candidate?: boolean;
  raw_source?: string | null;
  skills?: string[];
  areas?: string[];
  goals?: string[];
  body?: string;
}

export function isReadingTrack(value: unknown): value is ReadingTrack {
  return (
    typeof value === 'string' &&
    (READING_TRACKS as readonly string[]).includes(value)
  );
}

export function isReadingFormat(value: unknown): value is ReadingFormat {
  return (
    typeof value === 'string' &&
    (READING_FORMATS as readonly string[]).includes(value)
  );
}

export function isReadingItemStatus(
  value: unknown,
): value is ReadingItemStatus {
  return (
    typeof value === 'string' &&
    (READING_ITEM_STATUSES as readonly string[]).includes(value)
  );
}

function optionalTrimmed(v: unknown): string | null | undefined {
  if (v === undefined || v === null) return null;
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return v.toISOString().slice(0, 10);
  }
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  return trimmed ? trimmed : null;
}

function optionalIntegerInRange(
  v: unknown,
  min: number,
  max: number,
): number | null | undefined {
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) return undefined;
  return n;
}

function stringList(v: unknown): string[] | null {
  if (v === undefined || v === null) return [];
  if (typeof v === 'string') {
    const trimmed = v.trim();
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(v) && v.every((item) => typeof item === 'string')) {
    return v.map((item) => item.trim()).filter(Boolean);
  }
  return null;
}

function dedupeStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const key = v.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(v);
  }
  return out;
}

export function readingItemPath(title: string): string {
  return posix.join(READING_LIBRARY_FOLDER, `${title.trim()}.md`);
}

export function readingProgressPercent(
  currentPage: number | null,
  totalPages: number | null,
): number | null {
  if (currentPage === null || totalPages === null || totalPages <= 0) {
    return null;
  }
  return Math.min(
    100,
    Math.max(0, Math.round((currentPage / totalPages) * 100)),
  );
}

export function readingItemOf(
  note: Pick<VaultNote, 'frontmatter'>,
): { fields: ReadingItemFields; problems: string[] } | null {
  const fm = note.frontmatter;
  if (fm.type !== READING_ITEM_TYPE) return null;
  const problems: string[] = [];

  const author = optionalTrimmed(fm.author);
  if (author === undefined) problems.push('author must be a string');

  let track: ReadingTrack = 'growth';
  if (fm.track !== undefined && fm.track !== null) {
    if (isReadingTrack(fm.track)) {
      track = fm.track;
    } else {
      problems.push(`track must be one of ${READING_TRACKS.join(', ')}`);
    }
  }

  let format: ReadingFormat = 'book';
  if (fm.format !== undefined && fm.format !== null) {
    if (isReadingFormat(fm.format)) {
      format = fm.format;
    } else {
      problems.push(`format must be one of ${READING_FORMATS.join(', ')}`);
    }
  }

  let status: ReadingItemStatus = 'planned';
  if (fm.status !== undefined && fm.status !== null) {
    if (isReadingItemStatus(fm.status)) {
      status = fm.status;
    } else {
      problems.push(
        `status must be one of ${READING_ITEM_STATUSES.join(', ')}`,
      );
    }
  }

  const rawCategories = stringList(fm.categories);
  if (rawCategories === null) {
    problems.push('categories must be a list of strings');
  }
  const rawGenres = stringList(fm.genres);
  if (rawGenres === null) {
    problems.push('genres must be a list of strings');
  }
  const categories = dedupeStrings([
    ...(rawCategories ?? []),
    ...(rawGenres ?? []),
  ]);

  const targetYear = optionalIntegerInRange(fm.target_year, 1900, 2100);
  if (targetYear === undefined) {
    problems.push('target_year must be an integer between 1900 and 2100');
  }

  const finishedYear = optionalIntegerInRange(fm.finished_year, 1900, 2100);
  if (finishedYear === undefined) {
    problems.push('finished_year must be an integer between 1900 and 2100');
  }

  const rating = optionalIntegerInRange(fm.rating, 1, 5);
  if (rating === undefined) {
    problems.push('rating must be an integer between 1 and 5');
  }

  const currentPage = optionalIntegerInRange(
    fm.current_page,
    0,
    Number.MAX_SAFE_INTEGER,
  );
  if (currentPage === undefined) {
    problems.push('current_page must be a non-negative integer');
  }

  const totalPages = optionalIntegerInRange(
    fm.total_pages,
    1,
    Number.MAX_SAFE_INTEGER,
  );
  if (totalPages === undefined) {
    problems.push('total_pages must be a positive integer');
  }

  const url = optionalTrimmed(fm.url);
  if (url === undefined) problems.push('url must be a string');

  const estimatedMinutes = optionalIntegerInRange(
    fm.estimated_minutes,
    1,
    Number.MAX_SAFE_INTEGER,
  );
  if (estimatedMinutes === undefined) {
    problems.push('estimated_minutes must be a positive integer');
  }

  let distillCandidate = false;
  if (fm.distill_candidate !== undefined && fm.distill_candidate !== null) {
    if (typeof fm.distill_candidate === 'boolean') {
      distillCandidate = fm.distill_candidate;
    } else {
      problems.push('distill_candidate must be a boolean');
    }
  }

  const rawSource = optionalTrimmed(fm.raw_source);
  if (rawSource === undefined) problems.push('raw_source must be a string');

  const skills = stringList(fm.skills);
  if (skills === null) problems.push('skills must be a list of strings');

  const areas = stringList(fm.areas);
  if (areas === null) problems.push('areas must be a list of strings');

  const goals = stringList(fm.goals);
  if (goals === null) problems.push('goals must be a list of strings');

  const updated = optionalTrimmed(fm.updated);
  if (updated === undefined) problems.push('updated must be a string');

  return {
    fields: {
      author: author ?? null,
      track,
      format,
      status,
      categories,
      targetYear: targetYear ?? null,
      finishedYear: finishedYear ?? null,
      rating: rating ?? null,
      currentPage: currentPage ?? null,
      totalPages: totalPages ?? null,
      url: url ?? null,
      estimatedMinutes: estimatedMinutes ?? null,
      distillCandidate,
      rawSource: rawSource ?? null,
      skills: skills ?? [],
      areas: areas ?? [],
      goals: goals ?? [],
      updated: updated ?? null,
    },
    problems,
  };
}

function yamlListLines(key: string, values: string[]): string[] {
  return values.length
    ? [`${key}:`, ...values.map((v) => `  - ${yamlString(v)}`)]
    : [`${key}: []`];
}

export function renderReadingItem(
  input: ReadingItemInput,
  date: string,
): string {
  const title = input.title.trim();
  const track: ReadingTrack = input.track ?? 'growth';
  const format: ReadingFormat = input.format ?? 'book';
  const status: ReadingItemStatus = input.status ?? 'planned';
  const categories = dedupeStrings([
    ...(input.categories ?? []).map((c) => c.trim()).filter(Boolean),
    ...(input.genres ?? []).map((g) => g.trim()).filter(Boolean),
  ]);
  const distillCandidate = input.distill_candidate ?? false;

  const lines = [
    '---',
    `title: ${yamlString(title)}`,
    `type: ${yamlString(READING_ITEM_TYPE)}`,
  ];
  if (input.author?.trim()) {
    lines.push(`author: ${yamlString(input.author.trim())}`);
  }
  lines.push(
    `track: ${yamlString(track)}`,
    `format: ${yamlString(format)}`,
    `status: ${yamlString(status)}`,
    ...yamlListLines('categories', categories),
  );
  if (input.target_year !== undefined && input.target_year !== null) {
    lines.push(`target_year: ${input.target_year}`);
  }
  if (input.finished_year !== undefined && input.finished_year !== null) {
    lines.push(`finished_year: ${input.finished_year}`);
  }
  if (input.rating !== undefined && input.rating !== null) {
    lines.push(`rating: ${input.rating}`);
  }
  if (input.current_page !== undefined && input.current_page !== null) {
    lines.push(`current_page: ${input.current_page}`);
  }
  if (input.total_pages !== undefined && input.total_pages !== null) {
    lines.push(`total_pages: ${input.total_pages}`);
  }
  if (input.url?.trim()) {
    lines.push(`url: ${yamlString(input.url.trim())}`);
  }
  if (
    input.estimated_minutes !== undefined &&
    input.estimated_minutes !== null
  ) {
    lines.push(`estimated_minutes: ${input.estimated_minutes}`);
  }
  lines.push(`distill_candidate: ${distillCandidate ? 'true' : 'false'}`);
  if (input.raw_source?.trim()) {
    lines.push(`raw_source: ${yamlString(input.raw_source.trim())}`);
  }
  if (input.skills?.length) {
    lines.push(...yamlListLines('skills', input.skills));
  }
  if (input.areas?.length) {
    lines.push(...yamlListLines('areas', input.areas));
  }
  if (input.goals?.length) {
    lines.push(...yamlListLines('goals', input.goals));
  }
  lines.push(`updated: ${yamlString(date)}`, '---', '', `# ${title}`);
  if (input.body?.trim()) lines.push('', input.body.trim());
  return `${lines.join('\n')}\n`;
}
