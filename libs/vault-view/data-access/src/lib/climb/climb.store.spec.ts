import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ClimbApi } from './climb.api.js';
import type { ClimbViewDto } from './climb.dto.js';
import { ClimbStore } from './climb.store.js';
import { ShellStore } from '../shell/shell.store.js';
import { initAngularTestEnv, provideTestBase } from '../testing/test-env.js';
import { UrlHashService } from '../shell/url-hash.service.js';

function makeClimbView(): ClimbViewDto {
  return {
    vaultName: 'Study',
    books: [
      {
        book: 'Clean Code',
        kind: 'book',
        concepts: [{ path: 'c/naming.md', title: 'Naming' }],
        structure: null,
      },
      {
        book: 'DDD',
        kind: 'book',
        concepts: [{ path: 'c/aggregate.md', title: 'Aggregate' }],
        structure: null,
      },
    ],
    concepts: [
      {
        path: 'c/naming.md',
        title: 'Naming',
        book: 'Clean Code',
        steps: {},
        skipped: [],
        next: 'retrieve',
        teach: { ok: false },
        current: true,
      },
      {
        path: 'c/aggregate.md',
        title: 'Aggregate',
        book: 'DDD',
        steps: {},
        skipped: [],
        next: 'retrieve',
        teach: { ok: false },
        current: false,
      },
    ],
    sketches: [],
  };
}

describe('ClimbStore', () => {
  beforeAll(() => {
    initAngularTestEnv();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('initializes selection from UrlHashService, switches books, and adds topics', () => {
    const api = {
      getClimb: vi.fn(() => of(makeClimbView())),
      getStructure: vi.fn(() => of({ groups: [], buildsOn: [] })),
      postStructure: vi.fn(() => of({ executed: true })),
      postReveal: vi.fn(() =>
        of({
          id: 'r1',
          attempted_at: '2026-12-01',
          revealed_at: '2026-12-01',
          structure: { groups: [], buildsOn: [] },
          marks: [],
        }),
      ),
      postGenerate: vi.fn(() => of({ executed: true })),
      postSketch: vi.fn(() => of({ executed: true })),
    };
    const urlHash = {
      readHash: vi.fn(() => '#note=c%2Faggregate.md'),
      readParam: vi.fn((name: string) =>
        name === 'note' ? 'c/aggregate.md' : null,
      ),
      replaceHash: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        { provide: ClimbApi, useValue: api },
        { provide: UrlHashService, useValue: urlHash },
        { provide: ShellStore, useValue: { refreshCount: vi.fn(() => 0) } },
        ClimbStore,
      ],
    });

    const store = TestBed.inject(ClimbStore);
    TestBed.tick();

    expect(store.book()).toBe('DDD');
    expect(store.selected()).toBe('c/aggregate.md');
    expect(store.filteredConcepts().map((c) => c.path)).toEqual([
      'c/aggregate.md',
    ]);

    store.selectBook('Clean Code');
    expect(store.selected()).toBe('c/naming.md');

    store.addTopic('Architecture');
    expect(store.book()).toBe('Architecture');
    expect(store.mode()).toBe('structure');
    expect(store.bookData()?.kind).toBe('topic');
  });

  it('selects the book matching the #book hash deep-link', () => {
    const api = {
      getClimb: vi.fn(() => of(makeClimbView())),
      getStructure: vi.fn(() => of({ groups: [], buildsOn: [] })),
      postStructure: vi.fn(() => of({ executed: true })),
      postReveal: vi.fn(() => of({})),
      postGenerate: vi.fn(() => of({ executed: true })),
      postSketch: vi.fn(() => of({ executed: true })),
    };
    const urlHash = {
      readHash: vi.fn(() => '#book=DDD'),
      readParam: vi.fn((name: string) => (name === 'book' ? 'DDD' : null)),
      replaceHash: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        { provide: ClimbApi, useValue: api },
        { provide: UrlHashService, useValue: urlHash },
        { provide: ShellStore, useValue: { refreshCount: vi.fn(() => 0) } },
        ClimbStore,
      ],
    });

    const store = TestBed.inject(ClimbStore);
    TestBed.tick();

    expect(store.book()).toBe('DDD');
    expect(store.selected()).toBe('c/aggregate.md');
  });

  it('normalizes API errors in postReveal and postStructure', async () => {
    const api = {
      getClimb: vi.fn(() => of(makeClimbView())),
      getStructure: vi.fn(() => throwError(() => new Error('missing'))),
      postStructure: vi.fn(() =>
        throwError(
          () =>
            new HttpErrorResponse({
              status: 422,
              error: { errors: ['Stale version'] },
            }),
        ),
      ),
      postReveal: vi.fn(() =>
        throwError(
          () =>
            new HttpErrorResponse({
              status: 500,
              error: { error: 'Reveal failed' },
            }),
        ),
      ),
      postGenerate: vi.fn(() =>
        throwError(() => new Error('Network unreachable')),
      ),
      postSketch: vi.fn(() => of({ executed: true })),
    };

    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        { provide: ClimbApi, useValue: api },
        {
          provide: UrlHashService,
          useValue: {
            readHash: () => '',
            readParam: () => null,
            replaceHash: vi.fn(),
          },
        },
        { provide: ShellStore, useValue: { refreshCount: vi.fn(() => 0) } },
        ClimbStore,
      ],
    });

    const store = TestBed.inject(ClimbStore);
    TestBed.tick();

    expect(await store.fetchStructure('Clean Code')).toBeNull();
    expect(await store.postStructure({ groups: [], builds_on: [] })).toEqual({
      errors: ['Stale version'],
    });

    const reveal = await store.postReveal({ groups: [], builds_on: [] }, true);
    expect(reveal.ok).toBe(false);
    expect(reveal.data.error).toBe('Reveal failed');

    expect(await store.postGenerate('s1', [])).toEqual({
      errors: ['Network unreachable'],
    });
  });
});
