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
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  GraphStore,
  type BookPageDto,
  type GraphNodeDto,
  type SelectedPageRef,
} from '@ai-coach/vault-view-data-access';
import { SummaryEditorCompositeComponent } from '../../composite/summary-editor/summary-editor.component.js';
import { FocusReaderSmartComponent } from './focus-reader.component.js';

let initialized = false;

async function initTestEnv(): Promise<void> {
  if (initialized) return;
  initialized = true;
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  await ɵresolveComponentResources(() => Promise.resolve(''));
}

function createMinimalDocument(): unknown {
  return {
    documentElement: { dataset: {} as Record<string, string> },
    head: { appendChild: () => null, querySelectorAll: () => [] },
    querySelector: () => null,
    querySelectorAll: () => [],
    body: {
      querySelector: () => null,
      classList: { toggle: () => false },
    },
  };
}

describe('FocusReaderSmartComponent and SummaryEditorCompositeComponent', () => {
  beforeAll(async () => {
    await initTestEnv();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  describe('SummaryEditorCompositeComponent', () => {
    beforeEach(() => {
      TestBed.configureTestingModule({
        providers: [
          provideZonelessChangeDetection(),
          { provide: DOCUMENT, useValue: createMinimalDocument() },
        ],
      });
    });

    it('preserves draft when contextKey is unchanged and resets when contextKey changes', () => {
      const editor = TestBed.runInInjectionContext(
        () => new SummaryEditorCompositeComponent(),
      );

      editor.syncContext('book/ch-1.md');
      editor.startEdit();
      editor.draft.set('Draft across pages');

      expect(editor.editing()).toBe(true);
      expect(editor.draft()).toBe('Draft across pages');

      editor.syncContext('book/ch-1.md');
      expect(editor.editing()).toBe(true);
      expect(editor.draft()).toBe('Draft across pages');

      editor.syncContext('book/ch-2.md');
      expect(editor.editing()).toBe(false);
      expect(editor.draft()).toBe('');
    });
  });

  describe('FocusReaderSmartComponent', () => {
    const focusPage = signal<SelectedPageRef | null>({
      chapterId: 'book/ch-1.md',
      page: 1,
    });
    const pageCache = signal<Map<string, BookPageDto>>(
      new Map([
        [
          'book/ch-1.md#1',
          {
            note: 'book/ch-1.md',
            title: 'Chapter 1',
            page: 1,
            text: '> [!summary]\n> Page one takeaway\n\nBody text on page 1.',
            chapterSummary: 'Chapter one summary',
          },
        ],
        [
          'book/ch-1.md#2',
          {
            note: 'book/ch-1.md',
            title: 'Chapter 1',
            page: 2,
            text: 'Body text on page 2.',
            chapterSummary: 'Chapter one summary',
          },
        ],
      ]),
    );
    const chapterNode: GraphNodeDto = {
      id: 'book/ch-1.md',
      title: 'Chapter 1',
      kind: 'chapter',
      book: 'book/root.md',
      distill: {
        state: 'bold',
        pages: [
          { page: 1, mark: 'bold', empty: false, summary: true },
          { page: 2, mark: 'none', empty: false, summary: false },
        ],
      },
    } as unknown as GraphNodeDto;
    const bookNode: GraphNodeDto = {
      id: 'book/root.md',
      title: 'Building a Second Brain',
      kind: 'book',
    } as unknown as GraphNodeDto;
    const byId = signal(
      new Map<string, GraphNodeDto>([
        [chapterNode.id, chapterNode],
        [bookNode.id, bookNode],
      ]),
    );

    const savePageSummarySpy = vi.fn(async () => true);
    const saveChapterSummarySpy = vi.fn(async () => true);

    const mockStore = {
      focusPage,
      byId,
      graph: signal({ vaultName: 'Vault' }),
      cachedPage: (chapterId: string, page: number) =>
        pageCache().get(`${chapterId}#${page}`) ?? null,
      adjacentPage: (chapterId: string, page: number, dir: 1 | -1) => {
        const next = page + dir;
        return next >= 1 && next <= 2 ? { chapterId, page: next } : null;
      },
      openFocus: vi.fn((chapterId: string, page: number) =>
        focusPage.set({ chapterId, page }),
      ),
      closeFocus: vi.fn(() => focusPage.set(null)),
      stepFocusPage: vi.fn(),
      savePageSummary: savePageSummarySpy,
      saveChapterSummary: saveChapterSummarySpy,
    };

    beforeEach(() => {
      focusPage.set({ chapterId: 'book/ch-1.md', page: 1 });
      savePageSummarySpy.mockClear();
      saveChapterSummarySpy.mockClear();
      TestBed.configureTestingModule({
        providers: [
          provideZonelessChangeDetection(),
          { provide: DOCUMENT, useValue: createMinimalDocument() },
          { provide: GraphStore, useValue: mockStore },
        ],
      });
    });

    it('computes pageSummary, chapterSummary, and pageContextKey from cached page', () => {
      const cmp = TestBed.runInInjectionContext(
        () => new FocusReaderSmartComponent(),
      );

      const info = cmp.focusInfo();
      expect(info?.pageSummary).toBe('Page one takeaway');
      expect(info?.chapterSummary).toBe('Chapter one summary');
      expect(info?.pageContextKey).toBe('book/ch-1.md#1');
      expect(info?.hasPageSummary).toBe(true);
      expect(info?.hasChapterSummary).toBe(true);

      focusPage.set({ chapterId: 'book/ch-1.md', page: 2 });
      const info2 = cmp.focusInfo();
      expect(info2?.pageSummary).toBeNull();
      expect(info2?.chapterSummary).toBe('Chapter one summary');
      expect(info2?.pageContextKey).toBe('book/ch-1.md#2');
      expect(info2?.hasPageSummary).toBe(false);
    });

    it('switches summary tabs via click and arrow keys without propagating to page navigation', () => {
      const cmp = TestBed.runInInjectionContext(
        () => new FocusReaderSmartComponent(),
      );

      expect(cmp.activeSummaryTab()).toBe('page');
      const preventDefault = vi.fn();
      const stopPropagation = vi.fn();

      cmp.onTabKeydown({
        key: 'ArrowRight',
        preventDefault,
        stopPropagation,
      } as unknown as KeyboardEvent);

      expect(cmp.activeSummaryTab()).toBe('chapter');
      expect(preventDefault).toHaveBeenCalledTimes(1);
      expect(stopPropagation).toHaveBeenCalledTimes(1);

      cmp.selectSummaryTab('page');
      expect(cmp.activeSummaryTab()).toBe('page');
    });

    it('delegates savePageSummary and saveChapterSummary to GraphStore and tracks hint toggle state', async () => {
      const cmp = TestBed.runInInjectionContext(
        () => new FocusReaderSmartComponent(),
      );

      await cmp.savePageSummary('New page note');
      expect(savePageSummarySpy).toHaveBeenCalledWith(
        'book/ch-1.md',
        1,
        'New page note',
      );

      await cmp.saveChapterSummary('New chapter summary');
      expect(saveChapterSummarySpy).toHaveBeenCalledWith(
        'book/ch-1.md',
        'New chapter summary',
      );

      cmp.onHintToggle({ newState: 'open' } as unknown as Event);
      expect(cmp.hintOpen()).toBe(true);
      cmp.onHintToggle({ newState: 'closed' } as unknown as Event);
      expect(cmp.hintOpen()).toBe(false);
    });
  });
});
