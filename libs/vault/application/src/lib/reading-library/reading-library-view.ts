import {
  computeReadingAnalytics,
  type ReadingAnalytics,
  type SessionRecord,
  type VaultNote,
  type VaultTree,
} from '@askesis/vault-domain';
import { readAreaProfile } from '../learning/area-profile.js';
import type { Digest } from '../shared/writes.js';
import { listReading } from './reading-library.js';
import type {
  ReadingItemSummary,
  ReadingLibraryView,
} from './reading-library-types.js';

export function analyticsFromReadingItems(
  items: readonly ReadingItemSummary[],
  year?: number,
): ReadingAnalytics {
  return computeReadingAnalytics(
    items.map((item) => ({
      track: item.track,
      format: item.format,
      status: item.status,
      categories: item.categories,
      finishedYear: item.finishedYear,
      targetYear: item.targetYear,
      rating: item.rating,
      currentPage: item.currentPage,
      totalPages: item.totalPages,
      distillCandidate: item.distillCandidate,
      distillConverted: item.concepts.length > 0 || item.expressions.length > 0,
    })),
    year,
  );
}

export function buildReadingLibraryView(
  notes: VaultNote[],
  sessions: SessionRecord[],
  now: Date = new Date(),
  opts?: { tree?: VaultTree; digest?: Digest },
): ReadingLibraryView {
  const items = listReading(notes, sessions, {}, opts);
  return {
    generatedAt: now.toISOString(),
    profile: readAreaProfile(notes, 'Reading'),
    items,
    analytics: analyticsFromReadingItems(items),
  };
}
