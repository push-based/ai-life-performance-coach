import {
  isReadingFormat,
  isReadingItemStatus,
  isReadingTrack,
  type ReadingFormat,
  type ReadingItemInput,
  type ReadingItemStatus,
  type ReadingTrack,
} from './reading-library.js';

export const IMPORT_READING_FORMATS = [
  'goodreads-csv',
  'markdown',
  'json',
] as const;

export type ImportReadingFormat = (typeof IMPORT_READING_FORMATS)[number];

export function isImportReadingFormat(
  value: unknown,
): value is ImportReadingFormat {
  return (
    typeof value === 'string' &&
    (IMPORT_READING_FORMATS as readonly string[]).includes(value)
  );
}

export interface ImportedReadingRecord {
  title: string;
  author?: string | null;
  track?: ReadingTrack | null;
  format?: ReadingFormat | null;
  status?: ReadingItemStatus | string | null;
  shelf?: string | null;
  categories?: string[] | null;
  genres?: string[] | null;
  targetYear?: number | null;
  finishedYear?: number | null;
  dateRead?: string | null;
  rating?: number | null;
  ratingScale?: 5 | 10 | null;
  currentPage?: number | null;
  totalPages?: number | null;
  url?: string | null;
  estimatedMinutes?: number | null;
  distillCandidate?: boolean | null;
  notes?: string | null;
}

export interface NormalizedImportedReading {
  input: ReadingItemInput;
  dedupKey: string;
  inferredTrack: boolean;
  warnings: string[];
}

const SHELF_STATUS_MAP: Record<string, ReadingItemStatus> = {
  read: 'read',
  finished: 'read',
  done: 'read',
  przeczytane: 'read',
  przeczytana: 'read',
  reading: 'reading',
  'currently-reading': 'reading',
  'currently reading': 'reading',
  'in progress': 'reading',
  'teraz czytam': 'reading',
  czytam: 'reading',
  planned: 'planned',
  'to-read': 'planned',
  'to read': 'planned',
  'want-to-read': 'planned',
  'want to read': 'planned',
  'chce przeczytac': 'planned',
  'do przeczytania': 'planned',
  planowane: 'planned',
  paused: 'paused',
  'on-hold': 'paused',
  'on hold': 'paused',
  wstrzymane: 'paused',
  odlozone: 'paused',
  'na pozniej': 'paused',
  dropped: 'dropped',
  dnf: 'dropped',
  'did-not-finish': 'dropped',
  'did not finish': 'dropped',
  abandoned: 'dropped',
  porzucone: 'dropped',
  porzucona: 'dropped',
  nieukonczone: 'dropped',
};

const EXCLUSIVE_SHELF_NOISE = new Set([
  'read',
  'to read',
  'currently reading',
  'want to read',
  'przeczytane',
  'teraz czytam',
  'chce przeczytac',
  'porzucone',
  'wstrzymane',
  'odlozone',
]);

const COMIC_TOKENS = [
  'comic',
  'comics',
  'graphic novel',
  'manga',
  'komiks',
  'komiksy',
  'powiesc graficzna',
];

const ARTICLE_TOKENS = [
  'article',
  'articles',
  'essay',
  'essays',
  'paper',
  'blog',
  'artykul',
  'artykuly',
  'esej',
  'eseje',
];

const FUN_TOKENS = [
  'fiction',
  'sci fi',
  'scifi',
  'science fiction',
  'fantasy',
  'novel',
  'thriller',
  'mystery',
  'crime',
  'horror',
  'romance',
  'manga',
  'comic',
  'comics',
  'graphic novel',
  'fun',
  'literatura piekna',
  'beletrystyka',
  'fantastyka',
  'kryminal',
  'sensacja',
  'powiesc',
  'komiks',
  'komiksy',
  'klasyka',
  'mlodziezowa',
  'przygodowa',
  'obyczajowa',
  'groza',
  'romans',
];

const GROWTH_TOKENS = [
  'nonfiction',
  'non fiction',
  'growth',
  'programming',
  'software',
  'engineering',
  'architecture',
  'computer science',
  'business',
  'leadership',
  'management',
  'psychology',
  'science',
  'history',
  'biography',
  'philosophy',
  'self help',
  'productivity',
  'finance',
  'economics',
  'design',
  'math',
  'mathematics',
  'technology',
  'health',
  'education',
  'literatura faktu',
  'popularnonaukowa',
  'biznes',
  'psychologia',
  'historia',
  'biografia',
  'filozofia',
  'informatyka',
  'programowanie',
  'rozwoj osobisty',
  'ekonomia',
  'nauka',
  'reportaz',
  'publicystyka',
  'poradniki',
];

function stripDiacritics(value: string): string {
  return value
    .replace(/[łŁ]/g, (ch) => (ch === 'Ł' ? 'L' : 'l'))
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizeLookup(value: string): string {
  return stripDiacritics(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function readingDedupKey(title: string, author?: string | null): string {
  const titlePart = normalizeLookup(title);
  const authorPart = author ? normalizeLookup(author) : '';
  return `${titlePart}::${authorPart}`;
}

export function mapShelfToStatus(
  value: string | null | undefined,
): ReadingItemStatus | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (isReadingItemStatus(trimmed)) return trimmed;
  const exact = SHELF_STATUS_MAP[stripDiacritics(trimmed).toLowerCase()];
  if (exact) return exact;
  return SHELF_STATUS_MAP[normalizeLookup(trimmed)] ?? null;
}

export function normalizeImportedRating(
  rating: number | null | undefined,
  ratingScale?: 5 | 10 | null,
): number | null {
  if (rating === undefined || rating === null || !Number.isFinite(rating)) {
    return null;
  }
  if (rating <= 0) return null;
  if (ratingScale === 10 || rating > 5) {
    return Math.max(1, Math.min(5, Math.round(rating / 2)));
  }
  return Math.max(1, Math.min(5, Math.round(rating)));
}

function extractYear(value: string | number | null | undefined): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 1900 && value <= 2100
      ? value
      : null;
  }
  const match = value.match(/\b(19\d{2}|20\d{2}|2100)\b/);
  if (!match) return null;
  const year = Number(match[1]);
  return year >= 1900 && year <= 2100 ? year : null;
}

function parsePositiveInt(
  value: string | number | null | undefined,
): number | null {
  if (value === undefined || value === null || value === '') return null;
  const num =
    typeof value === 'number'
      ? value
      : Number(String(value).replace(/,/g, '').trim());
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

function parseNonNegativeInt(
  value: string | number | null | undefined,
): number | null {
  if (value === undefined || value === null || value === '') return null;
  const num =
    typeof value === 'number'
      ? value
      : Number(String(value).replace(/,/g, '').trim());
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num);
}

function matchesAnyToken(values: string[], tokens: string[]): boolean {
  return values.some((raw) => {
    const normalized = normalizeLookup(raw);
    return tokens.some(
      (token) => normalized === token || normalized.includes(token),
    );
  });
}

function inferFormat(
  explicit: ReadingFormat | null | undefined,
  categories: string[],
): ReadingFormat {
  if (explicit && isReadingFormat(explicit)) return explicit;
  if (matchesAnyToken(categories, COMIC_TOKENS)) return 'comic';
  if (matchesAnyToken(categories, ARTICLE_TOKENS)) return 'article';
  return 'book';
}

function inferTrack(
  explicit: ReadingTrack | null | undefined,
  format: ReadingFormat,
  categories: string[],
  defaultTrack: ReadingTrack,
): { track: ReadingTrack; inferred: boolean } {
  if (explicit && isReadingTrack(explicit)) {
    return { track: explicit, inferred: false };
  }
  if (format === 'comic') {
    return { track: 'fun', inferred: true };
  }
  const hasFun = matchesAnyToken(categories, FUN_TOKENS);
  const hasGrowth = matchesAnyToken(categories, GROWTH_TOKENS);
  if (hasFun && !hasGrowth) {
    return { track: 'fun', inferred: true };
  }
  if (hasGrowth && !hasFun) {
    return { track: 'growth', inferred: true };
  }
  return { track: defaultTrack, inferred: true };
}

function cleanCategories(raw: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (!item) continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const normalized = normalizeLookup(trimmed);
    if (!normalized || EXCLUSIVE_SHELF_NOISE.has(normalized)) continue;
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(trimmed);
  }
  return out;
}

export function normalizeImportedReadingRecords(
  records: readonly ImportedReadingRecord[],
  defaultTrack: ReadingTrack = 'growth',
): NormalizedImportedReading[] {
  const results: NormalizedImportedReading[] = [];
  for (const record of records) {
    if (!record || typeof record !== 'object') continue;
    const title = typeof record.title === 'string' ? record.title.trim() : '';
    if (!title) continue;
    const warnings: string[] = [];
    const author = record.author?.trim() || null;
    const categories = cleanCategories([
      ...(record.categories ?? []),
      ...(record.genres ?? []),
    ]);
    const status =
      mapShelfToStatus(record.status) ??
      mapShelfToStatus(record.shelf) ??
      'planned';
    const format = inferFormat(record.format, categories);
    const trackResolution = inferTrack(
      record.track,
      format,
      categories,
      defaultTrack,
    );
    const finishedYear =
      extractYear(record.finishedYear) ?? extractYear(record.dateRead);
    const targetYear = extractYear(record.targetYear);
    const rating = normalizeImportedRating(record.rating, record.ratingScale);
    const totalPages = parsePositiveInt(record.totalPages);
    let currentPage = parseNonNegativeInt(record.currentPage);
    if (
      currentPage !== null &&
      totalPages !== null &&
      currentPage > totalPages
    ) {
      warnings.push('currentPage exceeded totalPages and was clamped');
      currentPage = totalPages;
    }
    const estimatedMinutes = parsePositiveInt(record.estimatedMinutes);
    const url = record.url?.trim() || null;
    const body = record.notes?.trim() || undefined;
    const input: ReadingItemInput = {
      title,
      author,
      track: trackResolution.track,
      format,
      status,
      categories,
      target_year: targetYear,
      finished_year: finishedYear,
      rating,
      current_page: currentPage,
      total_pages: totalPages,
      url,
      estimated_minutes: estimatedMinutes,
      distill_candidate: record.distillCandidate ?? false,
      body,
    };
    results.push({
      input,
      dedupKey: readingDedupKey(title, author),
      inferredTrack: trackResolution.inferred,
      warnings,
    });
  }
  return results;
}

export function parseCsvRows(csv: string): string[][] {
  const input = csv.startsWith('\uFEFF') ? csv.slice(1) : csv;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }

    if (ch === '"' && field.length === 0) {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === ',') {
      row.push(field);
      field = '';
      i += 1;
      continue;
    }
    if (ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += input[i + 1] === '\n' ? 2 : 1;
      continue;
    }
    if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
      continue;
    }
    field += ch;
    i += 1;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

export function parseGoodreadsCsv(
  csv: string,
  defaultTrack: ReadingTrack = 'growth',
): NormalizedImportedReading[] {
  const rows = parseCsvRows(csv);
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const indexOf = (name: string): number => headers.indexOf(name);

  const titleIdx = indexOf('title');
  if (titleIdx === -1) return [];
  const authorIdx = indexOf('author');
  const myRatingIdx = indexOf('my rating');
  const pagesIdx = indexOf('number of pages');
  const dateReadIdx = indexOf('date read');
  const exclusiveShelfIdx = indexOf('exclusive shelf');
  const bookshelvesIdx = indexOf('bookshelves');
  const reviewIdx = indexOf('my review');

  const records: ImportedReadingRecord[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const title = (r[titleIdx] ?? '').trim();
    if (!title) continue;
    const author = authorIdx >= 0 ? (r[authorIdx] ?? '').trim() || null : null;
    const rawRating =
      myRatingIdx >= 0 ? Number((r[myRatingIdx] ?? '').trim()) : 0;
    const rawPages = pagesIdx >= 0 ? (r[pagesIdx] ?? '').trim() : '';
    const dateRead = dateReadIdx >= 0 ? (r[dateReadIdx] ?? '').trim() : '';
    const shelf =
      exclusiveShelfIdx >= 0 ? (r[exclusiveShelfIdx] ?? '').trim() : '';
    const bookshelves =
      bookshelvesIdx >= 0
        ? (r[bookshelvesIdx] ?? '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    const notes = reviewIdx >= 0 ? (r[reviewIdx] ?? '').trim() || null : null;

    records.push({
      title,
      author,
      shelf: shelf || null,
      categories: bookshelves,
      dateRead: dateRead || null,
      rating: Number.isFinite(rawRating) && rawRating > 0 ? rawRating : null,
      ratingScale: 5,
      totalPages: parsePositiveInt(rawPages),
      notes,
    });
  }
  return normalizeImportedReadingRecords(records, defaultTrack);
}

function splitMarkdownTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isMarkdownTableSeparator(line: string): boolean {
  const cells = splitMarkdownTableRow(line);
  return (
    cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()))
  );
}

function parseRatingText(text: string): {
  rating: number | null;
  ratingScale?: 5 | 10;
} {
  const slashMatch = text.match(/\b(\d+(?:\.\d+)?)\s*\/\s*(5|10)\b/);
  if (slashMatch) {
    return {
      rating: Number(slashMatch[1]),
      ratingScale: Number(slashMatch[2]) as 5 | 10,
    };
  }
  const starCount = (text.match(/★/g) ?? []).length;
  if (starCount > 0) {
    return { rating: Math.min(5, starCount), ratingScale: 5 };
  }
  const numeric = Number(text.trim());
  if (Number.isFinite(numeric) && numeric > 0) {
    return { rating: numeric, ratingScale: numeric > 5 ? 10 : 5 };
  }
  return { rating: null };
}

function parseMarkdownLink(value: string): {
  title: string;
  url: string | null;
} {
  const match = value.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
  if (match) {
    return { title: match[1].trim(), url: match[2].trim() };
  }
  return { title: value.trim(), url: null };
}

export function parseMarkdownReadingList(
  markdown: string,
  defaultTrack: ReadingTrack = 'growth',
): NormalizedImportedReading[] {
  const lines = markdown.split(/\r?\n/);
  const records: ImportedReadingRecord[] = [];
  let sectionStatus: ReadingItemStatus | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;

    const headingMatch = line.match(/^#{1,6}\s+(.+)$/);
    if (headingMatch) {
      sectionStatus = mapShelfToStatus(headingMatch[1]) ?? sectionStatus;
      continue;
    }

    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      isMarkdownTableSeparator(lines[i + 1])
    ) {
      const headers = splitMarkdownTableRow(line).map((h) =>
        normalizeLookup(h),
      );
      const findCol = (names: string[]): number =>
        headers.findIndex((h) => names.includes(h));

      const titleCol = findCol(['title', 'book', 'name', 'tytul']);
      if (titleCol !== -1) {
        const authorCol = findCol(['author', 'by', 'autor']);
        const statusCol = findCol(['status', 'shelf', 'polka']);
        const trackCol = findCol(['track']);
        const formatCol = findCol(['format', 'type']);
        const ratingCol = findCol(['rating', 'score', 'ocena']);
        const pagesCol = findCol([
          'pages',
          'total pages',
          'total_pages',
          'strony',
        ]);
        const yearCol = findCol([
          'year',
          'finished',
          'finished year',
          'finished_year',
          'date read',
        ]);
        const categoriesCol = findCol([
          'categories',
          'genres',
          'tags',
          'category',
          'genre',
        ]);
        const urlCol = findCol(['url', 'link']);

        i += 2;
        while (i < lines.length && lines[i].trim().includes('|')) {
          const cells = splitMarkdownTableRow(lines[i]);
          const rawTitle = cells[titleCol] ?? '';
          const link = parseMarkdownLink(rawTitle);
          if (link.title) {
            const rawRating = ratingCol >= 0 ? (cells[ratingCol] ?? '') : '';
            const parsedRating = parseRatingText(rawRating);
            const rawTrack =
              trackCol >= 0 ? (cells[trackCol] ?? '').trim().toLowerCase() : '';
            const rawFormat =
              formatCol >= 0
                ? (cells[formatCol] ?? '').trim().toLowerCase()
                : '';
            const rawCategories =
              categoriesCol >= 0
                ? (cells[categoriesCol] ?? '')
                    .split(/[,;]/)
                    .map((c) => c.trim())
                    .filter(Boolean)
                : [];
            records.push({
              title: link.title,
              author: authorCol >= 0 ? cells[authorCol]?.trim() || null : null,
              status:
                (statusCol >= 0 ? cells[statusCol]?.trim() : null) ??
                sectionStatus,
              track: isReadingTrack(rawTrack) ? rawTrack : null,
              format: isReadingFormat(rawFormat) ? rawFormat : null,
              rating: parsedRating.rating,
              ratingScale: parsedRating.ratingScale,
              totalPages:
                pagesCol >= 0 ? parsePositiveInt(cells[pagesCol]) : null,
              finishedYear: yearCol >= 0 ? extractYear(cells[yearCol]) : null,
              categories: rawCategories,
              url:
                (urlCol >= 0 ? cells[urlCol]?.trim() || null : null) ??
                link.url,
            });
          }
          i += 1;
        }
        i -= 1;
        continue;
      }
    }

    const listMatch = line.match(/^[-*+]\s+(?:\[([ xX])\]\s+)?(.+)$/);
    if (!listMatch) continue;

    const checkbox = listMatch[1];
    let rest = listMatch[2].trim();
    if (!rest) continue;

    let status: ReadingItemStatus | null = sectionStatus;
    if (checkbox === 'x' || checkbox === 'X') {
      status = 'read';
    } else if (checkbox === ' ' && !status) {
      status = 'planned';
    }

    const parsedRating = parseRatingText(rest);
    if (parsedRating.rating !== null) {
      rest = rest
        .replace(/\b\d+(?:\.\d+)?\s*\/\s*(?:5|10)\b/, '')
        .replace(/[★☆]+/g, '')
        .trim();
    }

    let url: string | null = null;
    const inlineLink = rest.match(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/);
    if (inlineLink) {
      url = inlineLink[2].trim();
      rest = rest.replace(inlineLink[0], inlineLink[1].trim()).trim();
    }

    let categories: string[] = [];
    const bracketTags = rest.match(/\[([^\]]+)\]\s*$/);
    if (bracketTags) {
      categories = bracketTags[1]
        .split(/[,;]/)
        .map((c) => c.trim())
        .filter(Boolean);
      rest = rest.slice(0, bracketTags.index).trim();
    }

    const yearMatch = rest.match(/\((\d{4})\)/);
    const finishedYear = yearMatch ? extractYear(yearMatch[1]) : null;
    if (yearMatch) {
      rest = rest.replace(yearMatch[0], '').trim();
    }

    let title = rest;
    let author: string | null = null;
    const sepMatch = rest.match(/^(.+?)\s+(?:—|–|-|by)\s+(.+)$/i);
    if (sepMatch) {
      title = sepMatch[1].trim();
      author = sepMatch[2].trim();
    }

    title = title.replace(/^[*_`]+|[*_`]+$/g, '').trim();
    if (!title) continue;

    records.push({
      title,
      author,
      status,
      categories,
      finishedYear: status === 'read' ? finishedYear : null,
      targetYear: status !== 'read' ? finishedYear : null,
      rating: parsedRating.rating,
      ratingScale: parsedRating.ratingScale,
      url,
    });
  }

  return normalizeImportedReadingRecords(records, defaultTrack);
}
