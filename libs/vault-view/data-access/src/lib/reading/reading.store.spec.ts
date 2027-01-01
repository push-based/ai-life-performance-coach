import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ShellStore } from '../shell/shell.store.js';
import { initAngularTestEnv, provideTestBase } from '../testing/test-env.js';
import { ReadingApiService } from './reading-api.service.js';
import type { ReadingItemDto, ReadingViewDto } from './reading.dto.js';
import { ReadingStore } from './reading.store.js';

function makeItem(overrides: Partial<ReadingItemDto>): ReadingItemDto {
  return {
    path: '2.Areas/Reading/Library/Default.md',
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

function createStore(payload: ReadingViewDto | Error): ReadingStore {
  const api = {
    getReading: vi.fn(() =>
      payload instanceof Error ? throwError(() => payload) : of(payload),
    ),
  };
  TestBed.configureTestingModule({
    providers: [
      ...provideTestBase(),
      { provide: ReadingApiService, useValue: api },
      { provide: ShellStore, useValue: { refreshCount: signal(0) } },
      ReadingStore,
    ],
  });
  return TestBed.inject(ReadingStore);
}

describe('ReadingStore', () => {
  beforeAll(() => initAngularTestEnv());
  afterEach(() => TestBed.resetTestingModule());

  it('filters by track, status, year, category, format, distillOnly, and search query', async () => {
    const store = createStore({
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

  it('captures load errors', async () => {
    const store = createStore(new Error('network down'));
    await store.load();
    expect(store.error()).toBe('network down');
    expect(store.loading()).toBe(false);
  });
});
