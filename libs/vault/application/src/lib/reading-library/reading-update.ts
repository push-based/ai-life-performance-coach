import {
  isReadingItemStatus,
  READING_ITEM_STATUSES,
  readingItemOf,
  type VaultNote,
  VaultTree,
} from '@askesis/vault-domain';
import {
  type FrontmatterValue,
  setFrontmatter,
} from '../shared/frontmatter.js';
import type {
  ReadingOperationalPatch,
  ReadingOperationalUpdatePlan,
} from './reading-library-types.js';

const ALLOWED_PATCH_KEYS = new Set([
  'status',
  'currentPage',
  'totalPages',
  'rating',
  'distillCandidate',
  'finishedYear',
]);

export function planReadingOperationalUpdate(
  tree: VaultTree,
  notes: VaultNote[],
  path: string,
  patch: ReadingOperationalPatch,
  date: string,
): ReadingOperationalUpdatePlan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const empty = (changed = false): ReadingOperationalUpdatePlan => ({
    path: null,
    errors,
    warnings,
    edits: [],
    originals: {},
    writes: {},
    created: [],
    changed,
  });

  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    errors.push('patch must be an object');
    return empty();
  }

  const keys = Object.keys(patch);
  if (keys.length === 0) {
    errors.push('patch must include at least one operational field');
    return empty();
  }

  for (const key of keys) {
    if (!ALLOWED_PATCH_KEYS.has(key)) {
      errors.push(`unsupported field "${key}"`);
    }
  }

  const note = notes.find((n) => n.path === path);
  if (!note || !note.readingItem) {
    errors.push(`${path} is not a reading item note`);
    return empty();
  }

  const parsed = readingItemOf(note)?.fields;
  if (!parsed) {
    errors.push(`${path} is not a reading item note`);
    return empty();
  }

  if (patch.status !== undefined && !isReadingItemStatus(patch.status)) {
    errors.push(`status must be one of ${READING_ITEM_STATUSES.join(', ')}`);
  }

  if (
    patch.currentPage !== undefined &&
    patch.currentPage !== null &&
    (!Number.isInteger(patch.currentPage) || patch.currentPage < 0)
  ) {
    errors.push('currentPage must be a non-negative integer or null');
  }

  if (
    patch.totalPages !== undefined &&
    patch.totalPages !== null &&
    (!Number.isInteger(patch.totalPages) || patch.totalPages < 1)
  ) {
    errors.push('totalPages must be a positive integer or null');
  }

  if (
    patch.rating !== undefined &&
    patch.rating !== null &&
    (!Number.isInteger(patch.rating) || patch.rating < 1 || patch.rating > 5)
  ) {
    errors.push('rating must be an integer between 1 and 5 or null');
  }

  if (
    patch.distillCandidate !== undefined &&
    typeof patch.distillCandidate !== 'boolean'
  ) {
    errors.push('distillCandidate must be a boolean');
  }

  if (
    patch.finishedYear !== undefined &&
    patch.finishedYear !== null &&
    (!Number.isInteger(patch.finishedYear) ||
      patch.finishedYear < 1900 ||
      patch.finishedYear > 2100)
  ) {
    errors.push(
      'finishedYear must be an integer between 1900 and 2100 or null',
    );
  }

  if (errors.length) return empty();

  const nextStatus = patch.status !== undefined ? patch.status : parsed.status;
  const nextCurrentPage =
    patch.currentPage !== undefined ? patch.currentPage : parsed.currentPage;
  const nextTotalPages =
    patch.totalPages !== undefined ? patch.totalPages : parsed.totalPages;
  const nextRating = patch.rating !== undefined ? patch.rating : parsed.rating;
  const nextDistillCandidate =
    patch.distillCandidate !== undefined
      ? patch.distillCandidate
      : parsed.distillCandidate;
  let nextFinishedYear =
    patch.finishedYear !== undefined ? patch.finishedYear : parsed.finishedYear;

  if (
    nextCurrentPage !== null &&
    nextTotalPages !== null &&
    nextCurrentPage > nextTotalPages
  ) {
    errors.push('currentPage cannot exceed totalPages');
    return empty();
  }

  if (
    patch.status === 'read' &&
    patch.finishedYear === undefined &&
    parsed.finishedYear === null
  ) {
    const inferredYear = Number(date.slice(0, 4));
    if (
      Number.isInteger(inferredYear) &&
      inferredYear >= 1900 &&
      inferredYear <= 2100
    ) {
      nextFinishedYear = inferredYear;
    }
  }

  const fmSet: Record<string, FrontmatterValue> = {};
  if (nextStatus !== parsed.status) fmSet.status = nextStatus;
  if (nextCurrentPage !== parsed.currentPage)
    fmSet.current_page = nextCurrentPage;
  if (nextTotalPages !== parsed.totalPages) fmSet.total_pages = nextTotalPages;
  if (nextRating !== parsed.rating) fmSet.rating = nextRating;
  if (nextDistillCandidate !== parsed.distillCandidate)
    fmSet.distill_candidate = nextDistillCandidate;
  if (nextFinishedYear !== parsed.finishedYear)
    fmSet.finished_year = nextFinishedYear;

  if (Object.keys(fmSet).length === 0) {
    return {
      path: note.path,
      errors: [],
      warnings: [],
      edits: [],
      originals: {},
      writes: {},
      created: [],
      changed: false,
    };
  }

  fmSet.updated = date;
  const editPlan = setFrontmatter(tree, notes, note.path, fmSet);
  return {
    path: note.path,
    errors: editPlan.errors,
    warnings: editPlan.warnings,
    edits: editPlan.edits,
    originals: editPlan.originals,
    writes: editPlan.writes,
    created: editPlan.created,
    changed: Object.keys(editPlan.writes).length > 0,
  };
}
