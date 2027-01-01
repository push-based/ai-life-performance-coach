import {
  computeReadingAnalytics,
  type ReadingAnalyticsItem,
} from './reading-analytics.js';

const SAMPLE_ITEMS: ReadingAnalyticsItem[] = [
  {
    track: 'growth',
    format: 'book',
    status: 'read',
    categories: ['architecture', 'software'],
    finishedYear: 2026,
    targetYear: 2026,
    rating: 5,
    currentPage: 616,
    totalPages: 616,
    distillCandidate: true,
    distillConverted: true,
  },
  {
    track: 'fun',
    format: 'comic',
    status: 'read',
    categories: ['sci-fi', 'comics'],
    finishedYear: 2026,
    targetYear: 2026,
    rating: 4,
    currentPage: null,
    totalPages: 160,
    distillCandidate: false,
    distillConverted: false,
  },
  {
    track: 'growth',
    format: 'article',
    status: 'read',
    categories: ['software'],
    finishedYear: 2025,
    targetYear: 2025,
    rating: 5,
    currentPage: 25,
    totalPages: null,
    distillCandidate: true,
    distillConverted: false,
  },
  {
    track: 'growth',
    format: 'book',
    status: 'reading',
    categories: ['architecture'],
    finishedYear: null,
    targetYear: 2026,
    rating: null,
    currentPage: 120,
    totalPages: 400,
    distillCandidate: true,
    distillConverted: false,
  },
  {
    track: 'fun',
    format: 'book',
    status: 'paused',
    categories: ['sci-fi'],
    finishedYear: null,
    targetYear: 2026,
    rating: 3,
    currentPage: 80,
    totalPages: 300,
    distillCandidate: false,
  },
  {
    track: 'fun',
    format: 'book',
    status: 'planned',
    categories: ['fantasy'],
    finishedYear: null,
    targetYear: 2027,
    rating: null,
    currentPage: null,
    totalPages: 500,
    distillCandidate: false,
  },
];

describe('computeReadingAnalytics', () => {
  it('computes overall and yearly buckets sorted descending', () => {
    const analytics = computeReadingAnalytics(SAMPLE_ITEMS);

    expect(analytics.selectedYear).toBeNull();
    expect(analytics.overall).toEqual({
      finishedCount: 3,
      byFormat: { book: 1, article: 1, comic: 1 },
      byTrack: { growth: 2, fun: 1 },
      growthRatio: 0.67,
      pagesFinished: 801,
      pagesInProgress: 200,
      averageRating: 4.25,
      ratedCount: 4,
      categoryBreakdown: [
        { category: 'architecture', count: 2 },
        { category: 'sci-fi', count: 2 },
        { category: 'software', count: 2 },
        { category: 'comics', count: 1 },
        { category: 'fantasy', count: 1 },
      ],
      distillCandidates: 3,
      distillConverted: 1,
    });

    expect(analytics.byYear.map((y) => y.year)).toEqual([2026, 2025]);
    expect(analytics.byYear[0]).toMatchObject({
      year: 2026,
      finishedCount: 2,
      byFormat: { book: 1, article: 0, comic: 1 },
      byTrack: { growth: 1, fun: 1 },
      growthRatio: 0.5,
      pagesFinished: 776,
      pagesInProgress: 200,
      averageRating: 4,
      ratedCount: 3,
      distillCandidates: 2,
      distillConverted: 1,
    });
    expect(analytics.byYear[1]).toMatchObject({
      year: 2025,
      finishedCount: 1,
      byFormat: { book: 0, article: 1, comic: 0 },
      byTrack: { growth: 1, fun: 0 },
      growthRatio: 1,
      pagesFinished: 25,
      pagesInProgress: 0,
      averageRating: 5,
      ratedCount: 1,
      distillCandidates: 1,
      distillConverted: 0,
    });
  });

  it('computes selectedYear even when no items match that year', () => {
    const analytics = computeReadingAnalytics(SAMPLE_ITEMS, 2023);
    expect(analytics.selectedYear).toEqual({
      year: 2023,
      finishedCount: 0,
      byFormat: { book: 0, article: 0, comic: 0 },
      byTrack: { growth: 0, fun: 0 },
      growthRatio: null,
      pagesFinished: 0,
      pagesInProgress: 0,
      averageRating: null,
      ratedCount: 0,
      categoryBreakdown: [],
      distillCandidates: 0,
      distillConverted: 0,
    });
  });

  it('handles an empty list cleanly', () => {
    const analytics = computeReadingAnalytics([]);
    expect(analytics.overall.finishedCount).toBe(0);
    expect(analytics.overall.growthRatio).toBeNull();
    expect(analytics.overall.averageRating).toBeNull();
    expect(analytics.byYear).toEqual([]);
  });
});
