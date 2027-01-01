import type {
  ReadingFormat,
  ReadingItemStatus,
  ReadingTrack,
} from './reading-library.js';

export interface ReadingAnalyticsItem {
  track: ReadingTrack;
  format: ReadingFormat;
  status: ReadingItemStatus;
  categories: readonly string[];
  finishedYear: number | null;
  targetYear?: number | null;
  rating: number | null;
  currentPage: number | null;
  totalPages: number | null;
  distillCandidate: boolean;
  distillConverted?: boolean;
}

export interface ReadingCategoryCount {
  category: string;
  count: number;
}

export interface ReadingAnalyticsBucket {
  finishedCount: number;
  byFormat: Record<ReadingFormat, number>;
  byTrack: Record<ReadingTrack, number>;
  growthRatio: number | null;
  pagesFinished: number;
  pagesInProgress: number;
  averageRating: number | null;
  ratedCount: number;
  categoryBreakdown: ReadingCategoryCount[];
  distillCandidates: number;
  distillConverted: number;
}

export interface ReadingYearAnalytics extends ReadingAnalyticsBucket {
  year: number;
}

export interface ReadingAnalytics {
  overall: ReadingAnalyticsBucket;
  byYear: ReadingYearAnalytics[];
  selectedYear: ReadingYearAnalytics | null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function computeBucket(
  items: readonly ReadingAnalyticsItem[],
): ReadingAnalyticsBucket {
  const byFormat: Record<ReadingFormat, number> = {
    book: 0,
    article: 0,
    comic: 0,
  };
  const byTrack: Record<ReadingTrack, number> = {
    growth: 0,
    fun: 0,
  };
  let finishedCount = 0;
  let pagesFinished = 0;
  let pagesInProgress = 0;
  let ratingSum = 0;
  let ratedCount = 0;
  let distillCandidates = 0;
  let distillConverted = 0;
  const categoryMap = new Map<string, { label: string; count: number }>();

  for (const item of items) {
    if (item.status === 'read') {
      finishedCount += 1;
      byFormat[item.format] += 1;
      byTrack[item.track] += 1;
      pagesFinished += item.totalPages ?? item.currentPage ?? 0;
    } else if (item.status === 'reading' || item.status === 'paused') {
      pagesInProgress += item.currentPage ?? 0;
    }

    if (item.rating !== null && Number.isFinite(item.rating)) {
      ratingSum += item.rating;
      ratedCount += 1;
    }

    if (item.distillCandidate) {
      distillCandidates += 1;
      if (item.distillConverted) {
        distillConverted += 1;
      }
    }

    for (const rawCategory of item.categories) {
      const trimmed = rawCategory.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      const existing = categoryMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        categoryMap.set(key, { label: trimmed, count: 1 });
      }
    }
  }

  const categoryBreakdown: ReadingCategoryCount[] = [...categoryMap.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .map((entry) => ({ category: entry.label, count: entry.count }));

  return {
    finishedCount,
    byFormat,
    byTrack,
    growthRatio:
      finishedCount > 0 ? round2(byTrack.growth / finishedCount) : null,
    pagesFinished,
    pagesInProgress,
    averageRating: ratedCount > 0 ? round2(ratingSum / ratedCount) : null,
    ratedCount,
    categoryBreakdown,
    distillCandidates,
    distillConverted,
  };
}

function itemBelongsToYear(item: ReadingAnalyticsItem, year: number): boolean {
  if (item.status === 'read') {
    return item.finishedYear === year;
  }
  if (item.status === 'reading' || item.status === 'paused') {
    return item.targetYear === year;
  }
  return false;
}

export function computeReadingAnalytics(
  items: readonly ReadingAnalyticsItem[],
  year?: number,
): ReadingAnalytics {
  const overall = computeBucket(items);
  const yearSet = new Set<number>();

  for (const item of items) {
    if (item.status === 'read' && item.finishedYear !== null) {
      yearSet.add(item.finishedYear);
    } else if (
      (item.status === 'reading' || item.status === 'paused') &&
      item.targetYear !== undefined &&
      item.targetYear !== null
    ) {
      yearSet.add(item.targetYear);
    }
  }

  const byYear: ReadingYearAnalytics[] = [...yearSet]
    .sort((a, b) => b - a)
    .map((y) => ({
      year: y,
      ...computeBucket(items.filter((item) => itemBelongsToYear(item, y))),
    }));

  let selectedYear: ReadingYearAnalytics | null = null;
  if (year !== undefined) {
    const existing = byYear.find((entry) => entry.year === year);
    selectedYear = existing ?? {
      year,
      ...computeBucket(items.filter((item) => itemBelongsToYear(item, year))),
    };
  }

  return {
    overall,
    byYear,
    selectedYear,
  };
}
