import {
  IMPORT_READING_FORMATS,
  type ImportedReadingRecord,
  isImportReadingFormat,
  isReadingTrack,
  normalizeImportedReadingRecords,
  type NormalizedImportedReading,
  parseGoodreadsCsv,
  parseMarkdownReadingList,
  READING_TRACKS,
  readingDedupKey,
  readingItemOf,
  readingItemPath,
  renderReadingItem,
  type VaultNote,
  VaultTree,
} from '@askesis/vault-domain';
import { safeName } from '../shared/names.js';
import { hunk } from '../shared/note-edits.js';
import type {
  ImportReadingDuplicate,
  ImportReadingInput,
  ImportReadingItemPreview,
  ImportReadingPlan,
} from './reading-library-types.js';

function parseJsonRecords(
  input: ImportReadingInput,
  errors: string[],
): ImportedReadingRecord[] {
  if (Array.isArray(input.records)) {
    return input.records;
  }
  if (!input.content?.trim()) {
    errors.push('json import requires either records or content');
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(input.content);
    if (Array.isArray(parsed)) {
      return parsed as ImportedReadingRecord[];
    }
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.records)) {
        return obj.records as ImportedReadingRecord[];
      }
      if (Array.isArray(obj.items)) {
        return obj.items as ImportedReadingRecord[];
      }
    }
    errors.push(
      'json content must be an array of records or an object with a records/items array',
    );
    return [];
  } catch {
    errors.push('json content is not valid JSON');
    return [];
  }
}

export function planImportReading(
  tree: VaultTree,
  notes: VaultNote[],
  input: ImportReadingInput,
  date: string,
): ImportReadingPlan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const toCreate: ImportReadingItemPreview[] = [];
  const skippedDuplicates: ImportReadingDuplicate[] = [];
  const originals: Record<string, string> = {};
  const writes: Record<string, string> = {};
  const created: string[] = [];

  const empty = (): ImportReadingPlan => ({
    toCreate,
    skippedDuplicates,
    errors,
    warnings,
    edits: [],
    originals,
    writes,
    created,
  });

  if (!isImportReadingFormat(input.format)) {
    errors.push(`format must be one of ${IMPORT_READING_FORMATS.join(', ')}`);
    return empty();
  }

  const defaultTrack = input.defaultTrack ?? 'growth';
  if (!isReadingTrack(defaultTrack)) {
    errors.push(`defaultTrack must be one of ${READING_TRACKS.join(', ')}`);
    return empty();
  }

  let normalized: NormalizedImportedReading[] = [];
  if (input.format === 'goodreads-csv') {
    if (!input.content?.trim()) {
      errors.push('goodreads-csv import requires non-empty content');
      return empty();
    }
    normalized = parseGoodreadsCsv(input.content, defaultTrack);
  } else if (input.format === 'markdown') {
    if (!input.content?.trim()) {
      errors.push('markdown import requires non-empty content');
      return empty();
    }
    normalized = parseMarkdownReadingList(input.content, defaultTrack);
  } else {
    const records = parseJsonRecords(input, errors);
    if (errors.length) return empty();
    normalized = normalizeImportedReadingRecords(records, defaultTrack);
  }

  if (normalized.length === 0) {
    warnings.push('no valid reading items found in import payload');
    return empty();
  }

  const existingByKey = new Map<string, string>();
  for (const note of notes) {
    if (!note.readingItem) continue;
    const fields = readingItemOf(note)?.fields;
    if (!fields) continue;
    existingByKey.set(readingDedupKey(note.title, fields.author), note.path);
  }

  const batchKeys = new Set<string>();
  const plannedPaths = new Set<string>();

  for (const item of normalized) {
    const cleanTitle = safeName(item.input.title);
    if (!cleanTitle) {
      warnings.push(`skipped item with invalid title "${item.input.title}"`);
      continue;
    }

    const existingPath = existingByKey.get(item.dedupKey);
    if (existingPath) {
      skippedDuplicates.push({
        title: item.input.title,
        author: item.input.author ?? null,
        reason: 'existing',
        existingPath,
      });
      continue;
    }

    if (batchKeys.has(item.dedupKey)) {
      skippedDuplicates.push({
        title: item.input.title,
        author: item.input.author ?? null,
        reason: 'duplicate-in-batch',
      });
      continue;
    }

    const path = readingItemPath(cleanTitle);
    if (tree.exists(path) || plannedPaths.has(path)) {
      skippedDuplicates.push({
        title: item.input.title,
        author: item.input.author ?? null,
        reason: 'path-collision',
        existingPath: path,
      });
      continue;
    }

    batchKeys.add(item.dedupKey);
    plannedPaths.add(path);

    const rendered = renderReadingItem(
      {
        ...item.input,
        title: cleanTitle,
      },
      date,
    );

    writes[path] = rendered;
    created.push(path);
    toCreate.push({
      path,
      title: cleanTitle,
      author: item.input.author ?? null,
      track: item.input.track ?? defaultTrack,
      format: item.input.format ?? 'book',
      status: item.input.status ?? 'planned',
      inferredTrack: item.inferredTrack,
      warnings: item.warnings,
    });
  }

  const edits = Object.entries(writes).flatMap(([p, after]) =>
    hunk(p, '', after, 0),
  );

  return {
    toCreate,
    skippedDuplicates,
    errors,
    warnings,
    edits,
    originals,
    writes,
    created,
  };
}
