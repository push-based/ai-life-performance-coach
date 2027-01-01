import { HttpErrorResponse } from '@angular/common/http';
import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  signal,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ShellStore } from '../shell/shell.store.js';
import { ReadingApiService } from './reading-api.service.js';
import type {
  ReadingAnalyticsBucketDto,
  ReadingAnalyticsDto,
  ReadingFormatDto,
  ReadingItemDto,
  ReadingOperationalPatchDto,
  ReadingStatusDto,
  ReadingTrackDto,
  ReadingViewDto,
  ReadingYearAnalyticsDto,
} from './reading.dto.js';

export type ReadingTrackFilter = 'all' | ReadingTrackDto;
export type ReadingStatusFilter = 'all' | ReadingStatusDto;
export type ReadingFormatFilter = 'all' | ReadingFormatDto;
export type ReadingYearFilter = 'all' | 'unscheduled' | string;
export type ReadingSaveState =
  'idle' | 'saving' | 'saved' | 'conflict' | 'error';

export interface ReadingFacetOption {
  value: string;
  label: string;
  count: number;
}

export interface ReadingShelfGroup {
  status: ReadingStatusDto;
  heading: string;
  items: ReadingItemDto[];
  collapsedByDefault: boolean;
}

export interface ReadingKpiCounts {
  readingCount: number;
  readThisYearCount: number;
  readTotalCount: number;
  plannedCount: number;
  distillCandidateCount: number;
  currentYear: number;
}

const SHELF_META: readonly {
  status: ReadingStatusDto;
  heading: string;
  collapsedByDefault: boolean;
}[] = [
  {
    status: 'reading',
    heading: 'Currently Reading',
    collapsedByDefault: false,
  },
  { status: 'planned', heading: 'Planned', collapsedByDefault: false },
  { status: 'read', heading: 'Read', collapsedByDefault: false },
  { status: 'paused', heading: 'Paused', collapsedByDefault: true },
  { status: 'dropped', heading: 'Dropped', collapsedByDefault: true },
];

function emptyBucket(): ReadingAnalyticsBucketDto {
  return {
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
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function deriveBucket(
  items: readonly ReadingItemDto[],
): ReadingAnalyticsBucketDto {
  const bucket = emptyBucket();
  let ratingSum = 0;
  const catMap = new Map<string, { label: string; count: number }>();

  for (const item of items) {
    if (item.status === 'read') {
      bucket.finishedCount += 1;
      bucket.byFormat[item.format] += 1;
      bucket.byTrack[item.track] += 1;
      bucket.pagesFinished += item.totalPages ?? item.currentPage ?? 0;
    } else if (item.status === 'reading' || item.status === 'paused') {
      bucket.pagesInProgress += item.currentPage ?? 0;
    }
    if (item.rating !== null) {
      ratingSum += item.rating;
      bucket.ratedCount += 1;
    }
    if (item.distillCandidate) {
      bucket.distillCandidates += 1;
      if (item.concepts.length > 0 || item.expressions.length > 0) {
        bucket.distillConverted += 1;
      }
    }
    for (const cat of item.categories) {
      const key = cat.toLowerCase();
      const existing = catMap.get(key);
      if (existing) existing.count += 1;
      else catMap.set(key, { label: cat, count: 1 });
    }
  }

  bucket.growthRatio =
    bucket.finishedCount > 0
      ? round2(bucket.byTrack.growth / bucket.finishedCount)
      : null;
  bucket.averageRating =
    bucket.ratedCount > 0 ? round2(ratingSum / bucket.ratedCount) : null;
  bucket.categoryBreakdown = [...catMap.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .map((entry) => ({ category: entry.label, count: entry.count }));
  return bucket;
}

function deriveAnalytics(
  items: readonly ReadingItemDto[],
): ReadingAnalyticsDto {
  const yearSet = new Set<number>();
  for (const item of items) {
    if (item.status === 'read' && item.finishedYear !== null) {
      yearSet.add(item.finishedYear);
    } else if (
      (item.status === 'reading' || item.status === 'paused') &&
      item.targetYear !== null
    ) {
      yearSet.add(item.targetYear);
    }
  }
  const byYear: ReadingYearAnalyticsDto[] = [...yearSet]
    .sort((a, b) => b - a)
    .map((year) => ({
      year,
      ...deriveBucket(
        items.filter((item) =>
          item.status === 'read'
            ? item.finishedYear === year
            : (item.status === 'reading' || item.status === 'paused') &&
              item.targetYear === year,
        ),
      ),
    }));
  return {
    overall: deriveBucket(items),
    byYear,
    selectedYear: null,
  };
}

function itemYear(item: ReadingItemDto): number | null {
  return item.finishedYear ?? item.targetYear ?? null;
}

function matchesSearch(item: ReadingItemDto, needle: string): boolean {
  if (!needle) return true;
  if (item.title.toLowerCase().includes(needle)) return true;
  if (item.author?.toLowerCase().includes(needle)) return true;
  if (item.takeaways.toLowerCase().includes(needle)) return true;
  return item.categories.some((c) => c.toLowerCase().includes(needle));
}

function sortShelfItems(
  status: ReadingStatusDto,
  items: ReadingItemDto[],
): ReadingItemDto[] {
  const copy = [...items];
  if (status === 'reading') {
    return copy.sort((a, b) => {
      const pa = a.progressPercent ?? -1;
      const pb = b.progressPercent ?? -1;
      if (pb !== pa) return pb - pa;
      return a.title.localeCompare(b.title);
    });
  }
  if (status === 'planned') {
    return copy.sort((a, b) => {
      if (a.distillCandidate !== b.distillCandidate) {
        return a.distillCandidate ? -1 : 1;
      }
      const ya = a.targetYear ?? Number.MAX_SAFE_INTEGER;
      const yb = b.targetYear ?? Number.MAX_SAFE_INTEGER;
      if (ya !== yb) return ya - yb;
      return a.title.localeCompare(b.title);
    });
  }
  if (status === 'read') {
    return copy.sort((a, b) => {
      const ya = a.finishedYear ?? -1;
      const yb = b.finishedYear ?? -1;
      if (yb !== ya) return yb - ya;
      const ra = a.rating ?? -1;
      const rb = b.rating ?? -1;
      if (rb !== ra) return rb - ra;
      return a.title.localeCompare(b.title);
    });
  }
  return copy.sort((a, b) => a.title.localeCompare(b.title));
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    if (
      err.error &&
      typeof err.error === 'object' &&
      typeof (err.error as { error?: unknown }).error === 'string'
    ) {
      return (err.error as { error: string }).error;
    }
    if (typeof err.error === 'string' && err.error.trim()) {
      return err.error.trim();
    }
    if (err.message) return err.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

@Injectable()
export class ReadingStore {
  private readonly api = inject(ReadingApiService);
  private readonly shell = inject(ShellStore);
  private readonly destroyRef = inject(DestroyRef);

  private readonly data = signal<ReadingViewDto | null>(null);
  private savedTimer: ReturnType<typeof setTimeout> | null = null;

  public readonly loading = signal<boolean>(true);
  public readonly error = signal<string | null>(null);
  public readonly saveState = signal<ReadingSaveState>('idle');
  public readonly saveError = signal<string | null>(null);
  public readonly savingPath = signal<string | null>(null);

  public readonly trackFilter = signal<ReadingTrackFilter>('all');
  public readonly statusFilter = signal<ReadingStatusFilter>('all');
  public readonly yearFilter = signal<ReadingYearFilter>('all');
  public readonly categoryFilter = signal<string>('all');
  public readonly formatFilter = signal<ReadingFormatFilter>('all');
  public readonly distillOnly = signal<boolean>(false);
  public readonly searchQuery = signal<string>('');
  public readonly selectedPath = signal<string | null>(null);

  public readonly vaultName = computed(() => this.data()?.vaultName ?? '');
  public readonly profile = computed(() => this.data()?.profile ?? null);
  public readonly items = computed(() => this.data()?.items ?? []);

  public readonly analytics = computed<ReadingAnalyticsDto>(() => {
    const current = this.data();
    if (!current) {
      return { overall: emptyBucket(), byYear: [], selectedYear: null };
    }
    return current.analytics ?? deriveAnalytics(current.items);
  });

  public readonly activeAnalytics = computed<ReadingAnalyticsBucketDto | null>(
    () => {
      const year = this.yearFilter();
      if (year === 'unscheduled') return null;
      const stats = this.analytics();
      if (year === 'all') return stats.overall;
      const numericYear = Number(year);
      if (!Number.isInteger(numericYear)) return stats.overall;
      return (
        stats.byYear.find((entry) => entry.year === numericYear) ??
        emptyBucket()
      );
    },
  );

  public readonly trackCounts = computed(() => {
    const all = this.items();
    let growth = 0;
    let fun = 0;
    for (const item of all) {
      if (item.track === 'growth') growth += 1;
      else fun += 1;
    }
    return { all: all.length, growth, fun };
  });

  public readonly distillCount = computed(
    () => this.items().filter((i) => i.distillCandidate).length,
  );

  public readonly kpiCounts = computed<ReadingKpiCounts>(() => {
    const currentYear = new Date().getFullYear();
    let readingCount = 0;
    let readThisYearCount = 0;
    let readTotalCount = 0;
    let plannedCount = 0;
    let distillCandidateCount = 0;
    for (const item of this.items()) {
      if (item.status === 'reading') readingCount += 1;
      else if (item.status === 'planned') plannedCount += 1;
      else if (item.status === 'read') {
        readTotalCount += 1;
        if (item.finishedYear === currentYear) readThisYearCount += 1;
      }
      if (item.distillCandidate) distillCandidateCount += 1;
    }
    return {
      readingCount,
      readThisYearCount,
      readTotalCount,
      plannedCount,
      distillCandidateCount,
      currentYear,
    };
  });

  private readonly trackScopedItems = computed(() => {
    const track = this.trackFilter();
    const all = this.items();
    return track === 'all' ? all : all.filter((i) => i.track === track);
  });

  public readonly availableYears = computed<ReadingFacetOption[]>(() => {
    const counts = new Map<number, number>();
    let unscheduled = 0;
    for (const item of this.trackScopedItems()) {
      const y = itemYear(item);
      if (y === null) {
        unscheduled += 1;
      } else {
        counts.set(y, (counts.get(y) ?? 0) + 1);
      }
    }
    const years = [...counts.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([y, count]) => ({
        value: String(y),
        label: `${y} (${count})`,
        count,
      }));
    if (unscheduled > 0) {
      years.push({
        value: 'unscheduled',
        label: `Unscheduled (${unscheduled})`,
        count: unscheduled,
      });
    }
    return years;
  });

  public readonly availableCategories = computed<ReadingFacetOption[]>(() => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const item of this.trackScopedItems()) {
      for (const cat of item.categories) {
        const key = cat.toLowerCase();
        const existing = counts.get(key);
        if (existing) existing.count += 1;
        else counts.set(key, { label: cat, count: 1 });
      }
    }
    return [...counts.values()]
      .sort((a, b) => a.label.localeCompare(b.label))
      .map((entry) => ({
        value: entry.label,
        label: `${entry.label} (${entry.count})`,
        count: entry.count,
      }));
  });

  private readonly facetFilteredItems = computed(() => {
    const needle = this.searchQuery().trim().toLowerCase();
    const year = this.yearFilter();
    const category = this.categoryFilter();
    const format = this.formatFilter();
    const distill = this.distillOnly();

    return this.trackScopedItems().filter((item) => {
      if (format !== 'all' && item.format !== format) return false;
      if (distill && !item.distillCandidate) return false;
      if (year !== 'all') {
        const y = itemYear(item);
        if (year === 'unscheduled' && y !== null) return false;
        if (year !== 'unscheduled' && String(y) !== year) return false;
      }
      if (category !== 'all') {
        const catNeedle = category.toLowerCase();
        if (!item.categories.some((c) => c.toLowerCase() === catNeedle)) {
          return false;
        }
      }
      return matchesSearch(item, needle);
    });
  });

  public readonly statusCounts = computed<Record<ReadingStatusFilter, number>>(
    () => {
      const scoped = this.facetFilteredItems();
      const counts: Record<ReadingStatusFilter, number> = {
        all: scoped.length,
        reading: 0,
        planned: 0,
        read: 0,
        paused: 0,
        dropped: 0,
      };
      for (const item of scoped) counts[item.status] += 1;
      return counts;
    },
  );

  public readonly filteredItems = computed(() => {
    const status = this.statusFilter();
    const scoped = this.facetFilteredItems();
    return status === 'all'
      ? scoped
      : scoped.filter((i) => i.status === status);
  });

  public readonly shelfGroups = computed<ReadingShelfGroup[]>(() => {
    const statusFilter = this.statusFilter();
    const hasSearch = this.searchQuery().trim().length > 0;
    const byStatus = new Map<ReadingStatusDto, ReadingItemDto[]>();
    for (const item of this.filteredItems()) {
      const list = byStatus.get(item.status) ?? [];
      list.push(item);
      byStatus.set(item.status, list);
    }
    const groups: ReadingShelfGroup[] = [];
    for (const meta of SHELF_META) {
      const items = byStatus.get(meta.status);
      if (!items || items.length === 0) continue;
      groups.push({
        status: meta.status,
        heading: meta.heading,
        items: sortShelfItems(meta.status, items),
        collapsedByDefault:
          meta.collapsedByDefault && statusFilter !== meta.status && !hasSearch,
      });
    }
    return groups;
  });

  public readonly selectedItem = computed<ReadingItemDto | null>(() => {
    const path = this.selectedPath();
    if (!path) return null;
    return this.items().find((i) => i.path === path) ?? null;
  });

  public readonly hasActiveFilters = computed(
    () =>
      this.trackFilter() !== 'all' ||
      this.statusFilter() !== 'all' ||
      this.yearFilter() !== 'all' ||
      this.categoryFilter() !== 'all' ||
      this.formatFilter() !== 'all' ||
      this.distillOnly() ||
      this.searchQuery().trim().length > 0,
  );

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.clearSavedTimer();
    });
    effect(() => {
      this.shell.refreshCount();
      void this.load();
    });
  }

  private clearSavedTimer(): void {
    if (this.savedTimer !== null) {
      clearTimeout(this.savedTimer);
      this.savedTimer = null;
    }
  }

  public async load(): Promise<void> {
    this.clearSavedTimer();
    this.loading.set(true);
    this.error.set(null);
    this.saveState.set('idle');
    this.saveError.set(null);
    this.savingPath.set(null);
    try {
      const payload = await firstValueFrom(this.api.getReading());
      this.data.set(payload);
    } catch (err) {
      this.error.set(
        err instanceof Error ? err.message : 'Failed to load reading library',
      );
    } finally {
      this.loading.set(false);
    }
  }

  public async updateItem(
    path: string,
    patch: ReadingOperationalPatchDto,
  ): Promise<boolean> {
    const current = this.data();
    const target = current?.items.find((i) => i.path === path);
    if (!current || !target) return false;

    this.clearSavedTimer();
    this.saveState.set('saving');
    this.savingPath.set(path);
    this.saveError.set(null);

    try {
      const response = await firstValueFrom(
        this.api.updateReading({
          path,
          version: target.version,
          patch,
        }),
      );
      const nextItems = current.items.map((item) =>
        item.path === path ? response.item : item,
      );
      this.data.set({
        ...current,
        items: nextItems,
        analytics: response.analytics ?? deriveAnalytics(nextItems),
      });
      this.saveState.set('saved');
      this.savingPath.set(null);
      this.savedTimer = setTimeout(() => {
        if (this.saveState() === 'saved') {
          this.saveState.set('idle');
        }
        this.savedTimer = null;
      }, 2200);
      return true;
    } catch (err) {
      this.savingPath.set(null);
      if (err instanceof HttpErrorResponse && err.status === 409) {
        this.saveState.set('conflict');
        this.saveError.set(
          'This note changed outside vault-view. Reload the latest version before editing.',
        );
        return false;
      }
      this.saveState.set('error');
      this.saveError.set(
        extractErrorMessage(err, 'Could not save reading update'),
      );
      return false;
    }
  }

  public dismissSaveState(): void {
    this.clearSavedTimer();
    this.saveState.set('idle');
    this.saveError.set(null);
  }

  public refresh(): void {
    void this.load();
  }

  public setTrackFilter(track: ReadingTrackFilter): void {
    this.trackFilter.set(track);
    this.categoryFilter.set('all');
  }

  public setStatusFilter(status: ReadingStatusFilter): void {
    this.statusFilter.set(status);
  }

  public setYearFilter(year: ReadingYearFilter): void {
    this.yearFilter.set(year);
  }

  public setCategoryFilter(category: string): void {
    this.categoryFilter.set(category);
  }

  public setFormatFilter(format: ReadingFormatFilter): void {
    this.formatFilter.set(format);
  }

  public toggleDistillOnly(): void {
    this.distillOnly.update((v) => !v);
  }

  public setSearchQuery(query: string): void {
    this.searchQuery.set(query);
  }

  public selectItem(path: string | null): void {
    if (this.selectedPath() !== path) {
      this.dismissSaveState();
    }
    this.selectedPath.set(path);
  }

  public clearFilters(): void {
    this.trackFilter.set('all');
    this.statusFilter.set('all');
    this.yearFilter.set('all');
    this.categoryFilter.set('all');
    this.formatFilter.set('all');
    this.distillOnly.set(false);
    this.searchQuery.set('');
  }
}
