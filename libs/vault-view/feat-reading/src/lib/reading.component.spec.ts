import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import {
  provideZonelessChangeDetection,
  signal,
  ɵresolveComponentResources,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import type {
  ReadingAnalyticsBucketDto,
  ReadingAnalyticsDto,
  ReadingItemDto,
  ReadingOperationalPatchDto,
  ReadingSaveState,
  ReadingYearFilter,
} from '@askesis/vault-view-data-access';
import { ReadingAnalyticsCompositeComponent } from './composite/reading-analytics/reading-analytics.component.js';
import { ReadingQuickEditCompositeComponent } from './composite/reading-quick-edit/reading-quick-edit.component.js';
import {
  formatLabel,
  formatMinutes,
  itemYearLabel,
  statusColor,
  statusLabel,
  trackLabel,
} from './reading-helpers.js';

const SAMPLE_ITEM: ReadingItemDto = {
  path: '2.Areas/Reading/Library/DDIA.md',
  version: 'v12345678901',
  title: 'DDIA',
  author: 'Martin Kleppmann',
  track: 'growth',
  format: 'book',
  status: 'reading',
  categories: ['Distributed Systems'],
  targetYear: 2026,
  finishedYear: null,
  rating: 4,
  currentPage: 120,
  totalPages: 616,
  progressPercent: 19,
  url: null,
  estimatedMinutes: null,
  distillCandidate: false,
  rawSource: null,
  linkedSkills: [],
  linkedAreas: [],
  linkedGoals: [],
  concepts: [],
  expressions: [],
  takeaways: '',
  inGraph: false,
};

const SAMPLE_ANALYTICS: ReadingAnalyticsDto = {
  overall: {
    finishedCount: 3,
    byFormat: { book: 2, article: 0, comic: 1 },
    byTrack: { growth: 2, fun: 1 },
    growthRatio: 0.67,
    pagesFinished: 980,
    pagesInProgress: 120,
    averageRating: 4.5,
    ratedCount: 2,
    categoryBreakdown: [
      { category: 'Distributed Systems', count: 2 },
      { category: 'Sci-Fi', count: 1 },
    ],
    distillCandidates: 2,
    distillConverted: 1,
  },
  byYear: [
    {
      year: 2026,
      finishedCount: 2,
      byFormat: { book: 1, article: 0, comic: 1 },
      byTrack: { growth: 1, fun: 1 },
      growthRatio: 0.5,
      pagesFinished: 600,
      pagesInProgress: 120,
      averageRating: 4.5,
      ratedCount: 2,
      categoryBreakdown: [{ category: 'Distributed Systems', count: 1 }],
      distillCandidates: 1,
      distillConverted: 1,
    },
  ],
  selectedYear: null,
};

describe('reading-helpers', () => {
  it('formats status labels and semantic color tokens', () => {
    expect(statusLabel('reading')).toBe('Reading');
    expect(statusLabel('planned')).toBe('Planned');
    expect(statusLabel('read')).toBe('Read');
    expect(statusLabel('paused')).toBe('Paused');
    expect(statusLabel('dropped')).toBe('Dropped');

    expect(statusColor('reading')).toBe('var(--accent)');
    expect(statusColor('read')).toBe('var(--done)');
    expect(statusColor('paused')).toBe('var(--slip)');
  });

  it('formats track, format, reading time, and year labels', () => {
    expect(trackLabel('growth')).toBe('Growth');
    expect(trackLabel('fun')).toBe('Fun');
    expect(formatLabel('book')).toBe('Book');
    expect(formatLabel('article')).toBe('Article');
    expect(formatLabel('comic')).toBe('Comic');
    expect(formatMinutes(18)).toBe('~18 min read');
    expect(formatMinutes(75)).toBe('~1h 15m read');
    expect(
      itemYearLabel({
        status: 'read',
        finishedYear: 2026,
        targetYear: 2025,
      } as never),
    ).toBe('2026');
    expect(
      itemYearLabel({
        status: 'planned',
        finishedYear: null,
        targetYear: 2026,
      } as never),
    ).toBe('Target 2026');
  });
});

describe('ReadingQuickEditCompositeComponent & ReadingAnalyticsCompositeComponent', () => {
  beforeAll(async () => {
    try {
      TestBed.initTestEnvironment(
        BrowserTestingModule,
        platformBrowserTesting(),
      );
    } catch {
      void 0;
    }
    await ɵresolveComponentResources(() => Promise.resolve(''));
  });

  afterEach(() => TestBed.resetTestingModule());

  it('validates pages, emits patches for status/pages/rating/distill, and tracks conflict state', () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: DOCUMENT,
          useValue: {
            documentElement: { dataset: {} },
            head: { appendChild: () => null, querySelectorAll: () => [] },
            querySelector: () => null,
            querySelectorAll: () => [],
            body: { querySelector: () => null },
          },
        },
      ],
    });
    const itemSig = signal<ReadingItemDto>(SAMPLE_ITEM);
    const saveStateSig = signal<ReadingSaveState>('idle');
    const saveErrorSig = signal<string | null>(null);

    const cmp = TestBed.runInInjectionContext(
      () => new ReadingQuickEditCompositeComponent(),
    );
    Object.assign(cmp, {
      item: itemSig,
      saveState: saveStateSig,
      saveError: saveErrorSig,
    });
    cmp.currentPageDraft.set('120');
    cmp.totalPagesDraft.set('616');

    const patches: ReadingOperationalPatchDto[] = [];
    cmp.patch.subscribe((p) => patches.push(p));

    cmp.onCurrentPageInput({ target: { value: '700' } } as unknown as Event);
    expect(cmp.validationError()).toContain('cannot exceed total pages');
    cmp.saveNumericFields();
    expect(patches).toEqual([]);

    cmp.onCurrentPageInput({ target: { value: '250' } } as unknown as Event);
    expect(cmp.validationError()).toBeNull();
    cmp.saveNumericFields();
    expect(patches).toEqual([{ currentPage: 250 }]);

    cmp.setRating(5);
    cmp.clearRating();
    cmp.toggleDistillCandidate();
    cmp.retryLastPatch();
    expect(patches).toEqual([
      { currentPage: 250 },
      { rating: 5 },
      { rating: null },
      { distillCandidate: true },
      { distillCandidate: true },
    ]);

    saveStateSig.set('conflict');
    expect(cmp.isConflict()).toBe(true);
    expect(cmp.isDisabled()).toBe(true);

    saveStateSig.set('idle');
    for (const status of ['reading', 'read', 'paused', 'dropped'] as const) {
      itemSig.set({ ...SAMPLE_ITEM, status });
      expect(
        cmp.statusOptions.find((opt) => opt.value === cmp.item().status)?.value,
      ).toBe(status);
      const before = patches.length;
      cmp.onStatusChange({ target: { value: status } } as unknown as Event);
      expect(patches.length).toBe(before);
    }
  });

  it('computes analytics KPIs, switches to Format Mix in single-year mode, and maps top categories/years', () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: DOCUMENT,
          useValue: {
            documentElement: { dataset: {} },
            head: { appendChild: () => null, querySelectorAll: () => [] },
            querySelector: () => null,
            querySelectorAll: () => [],
            body: { querySelector: () => null },
          },
        },
      ],
    });
    const analyticsSig = signal<ReadingAnalyticsDto>(SAMPLE_ANALYTICS);
    const bucketSig = signal<ReadingAnalyticsBucketDto | null>(
      SAMPLE_ANALYTICS.overall,
    );
    const yearFilterSig = signal<ReadingYearFilter>('all');

    const cmp = TestBed.runInInjectionContext(
      () => new ReadingAnalyticsCompositeComponent(),
    );
    Object.assign(cmp, {
      analytics: analyticsSig,
      activeBucket: bucketSig,
      yearFilter: yearFilterSig,
      expanded: signal(true),
    });

    expect(cmp.eyebrowLabel()).toBe('YEARLY RECAP · ALL YEARS');
    expect(cmp.formatCaption()).toBe('2 books · 1 comic');
    expect(cmp.avgRatingText()).toBe('4.50 ★');
    expect(cmp.distillPercentText()).toBe('50% distilled');
    expect(cmp.growthPercent()).toBe(67);
    expect(cmp.funPercent()).toBe(33);
    expect(cmp.topCategories().map((c) => c.key)).toEqual([
      'Distributed Systems',
      'Sci-Fi',
    ]);
    expect(cmp.thirdColumnRows().map((r) => r.key)).toEqual(['2026']);

    yearFilterSig.set('2026');
    bucketSig.set(SAMPLE_ANALYTICS.byYear[0]);
    expect(cmp.isSingleYear()).toBe(true);
    expect(cmp.eyebrowLabel()).toBe('YEARLY RECAP · 2026');
    expect(cmp.formatCaption()).toBe('1 book · 1 comic');
    expect(cmp.thirdColumnRows().map((r) => r.label)).toEqual([
      'Books',
      'Articles',
      'Comics',
    ]);
  });
});
