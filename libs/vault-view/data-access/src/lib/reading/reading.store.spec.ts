import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ShellStore } from '../shell/shell.store.js';
import { initAngularTestEnv, provideTestBase } from '../testing/test-env.js';
import { ReadingApiService } from './reading-api.service.js';
import type {
  ReadingItemDto,
  ReadingViewDto,
  UpdateReadingItemRequestDto,
  UpdateReadingItemResponseDto,
} from './reading.dto.js';
import { ReadingStore } from './reading.store.js';

function makeItem(overrides: Partial<ReadingItemDto>): ReadingItemDto {
  return {
    path: '2.Areas/Reading/Library/Default.md',
    version: 'v11111111111',
    title: 'Default Book',
    author: 'Author',
    track: 'growth',
    format: 'book',
    status: 'planned',
    categories: ['Systems'],
    targetYear: 2026,
    finishedYear: null,
    rating: null,
    currentPage: null,
    totalPages: null,
    progressPercent: null,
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
    ...overrides,
  };
}

function createStore(
  payload: ReadingViewDto | Error,
  updateHandler?: (
    body: UpdateReadingItemRequestDto,
  ) => UpdateReadingItemResponseDto | Error | HttpErrorResponse,
) {
  const api = {
    getReading: vi.fn(() =>
      payload instanceof Error ? throwError(() => payload) : of(payload),
    ),
    updateReading: vi.fn((body: UpdateReadingItemRequestDto) => {
      if (!updateHandler) {
        return throwError(() => new Error('no update handler'));
      }
      const res = updateHandler(body);
      return res instanceof Error || res instanceof HttpErrorResponse
        ? throwError(() => res)
        : of(res);
    }),
  };
  TestBed.configureTestingModule({
    providers: [
      ...provideTestBase(),
      { provide: ReadingApiService, useValue: api },
      { provide: ShellStore, useValue: { refreshCount: signal(0) } },
      ReadingStore,
    ],
  });
  return { store: TestBed.inject(ReadingStore), api };
}

describe('ReadingStore', () => {
  beforeAll(() => initAngularTestEnv());
  afterEach(() => TestBed.resetTestingModule());

  it('filters by track, status, year, category, format, distillOnly, and search query', async () => {
    const { store } = createStore({
      generatedAt: '2026-12-31T12:00:00Z',
      vaultName: 'life-vault',
      profile: null,
      items: [
        makeItem({
          path: '2.Areas/Reading/Library/DDIA.md',
          title: 'DDIA',
          track: 'growth',
          format: 'book',
          status: 'reading',
          categories: ['Distributed Systems'],
          targetYear: 2026,
          currentPage: 200,
          totalPages: 400,
          progressPercent: 50,
          distillCandidate: true,
        }),
        makeItem({
          path: '2.Areas/Reading/Library/Saga.md',
          title: 'Saga Vol 1',
          track: 'fun',
          format: 'comic',
          status: 'read',
          categories: ['Sci-Fi'],
          targetYear: null,
          finishedYear: 2025,
          totalPages: 160,
          rating: 5,
        }),
        makeItem({
          path: '2.Areas/Reading/Library/Old.md',
          title: 'Paused Book',
          track: 'fun',
          format: 'book',
          status: 'paused',
          categories: ['Fantasy'],
          targetYear: null,
        }),
      ],
    });

    await store.load();
    expect(store.loading()).toBe(false);
    expect(store.items()).toHaveLength(3);
    expect(store.trackCounts()).toEqual({ all: 3, growth: 1, fun: 2 });

    expect(store.activeAnalytics()?.finishedCount).toBe(1);
    expect(store.activeAnalytics()?.pagesFinished).toBe(160);
    expect(store.activeAnalytics()?.pagesInProgress).toBe(200);

    store.setYearFilter('2025');
    expect(store.activeAnalytics()?.finishedCount).toBe(1);
    store.setYearFilter('unscheduled');
    expect(store.activeAnalytics()).toBeNull();
    store.clearFilters();

    const shelves = store.shelfGroups();
    expect(shelves.map((s) => s.status)).toEqual(['reading', 'read', 'paused']);
    expect(shelves.find((s) => s.status === 'paused')?.collapsedByDefault).toBe(
      true,
    );

    store.setTrackFilter('fun');
    expect(store.filteredItems()).toHaveLength(2);
    store.setFormatFilter('comic');
    expect(store.filteredItems()).toHaveLength(1);
    expect(store.filteredItems()[0].title).toBe('Saga Vol 1');

    store.clearFilters();
    store.toggleDistillOnly();
    expect(store.filteredItems().map((i) => i.title)).toEqual(['DDIA']);

    store.clearFilters();
    store.setSearchQuery('saga');
    expect(store.filteredItems().map((i) => i.title)).toEqual(['Saga Vol 1']);
  });

  it('persists updates via POST /api/reading-update, handles 409 conflicts, and resets saveState on load', async () => {
    const ddia = makeItem({
      path: '2.Areas/Reading/Library/DDIA.md',
      version: 'ver000000001',
      title: 'DDIA',
      status: 'reading',
      currentPage: 100,
      totalPages: 500,
      progressPercent: 20,
    });
    let mode: 'ok' | 'conflict' | 'error' = 'ok';
    const { store, api } = createStore(
      {
        generatedAt: '2026-12-31T12:00:00Z',
        vaultName: 'life-vault',
        profile: null,
        items: [ddia],
      },
      (body) => {
        if (mode === 'conflict') {
          return new HttpErrorResponse({
            status: 409,
            error: { error: 'stale version' },
          });
        }
        if (mode === 'error') {
          return new HttpErrorResponse({
            status: 400,
            error: { error: 'currentPage cannot exceed totalPages' },
          });
        }
        return {
          item: {
            ...ddia,
            version: 'ver000000002',
            status: body.patch.status ?? ddia.status,
            rating: body.patch.rating ?? ddia.rating,
          },
        };
      },
    );

    await store.load();
    const ok = await store.updateItem(ddia.path, { rating: 5 });
    expect(ok).toBe(true);
    expect(api.updateReading).toHaveBeenCalledWith({
      path: ddia.path,
      version: 'ver000000001',
      patch: { rating: 5 },
    });
    expect(store.saveState()).toBe('saved');
    expect(store.items()[0].version).toBe('ver000000002');
    expect(store.items()[0].rating).toBe(5);

    mode = 'conflict';
    const conflictOk = await store.updateItem(ddia.path, { rating: 3 });
    expect(conflictOk).toBe(false);
    expect(store.saveState()).toBe('conflict');
    expect(store.saveError()).toContain('Reload the latest version');

    await store.load();
    expect(store.saveState()).toBe('idle');
    expect(store.saveError()).toBeNull();

    mode = 'error';
    const errOk = await store.updateItem(ddia.path, { currentPage: 999 });
    expect(errOk).toBe(false);
    expect(store.saveState()).toBe('error');
    expect(store.saveError()).toBe('currentPage cannot exceed totalPages');
  });

  it('captures load errors', async () => {
    const { store } = createStore(new Error('network down'));
    await store.load();
    expect(store.error()).toBe('network down');
    expect(store.loading()).toBe(false);
  });
});
