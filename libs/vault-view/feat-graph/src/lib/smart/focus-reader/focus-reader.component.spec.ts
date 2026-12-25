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
      select: vi.fn(),
      conceptsForChapter: vi.fn(() => []),
      conceptsByBook: signal(new Map<string, GraphNodeDto[]>()),
      fetchNoteBody: vi.fn(async () => ({
        note: 'concepts/c1.md',
        title: 'Concept 1',
        text: 'Summary body',
      })),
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

    it('edits and saves both page summary and chapter summary editors concurrently', async () => {
      const cmp = TestBed.runInInjectionContext(
        () => new FocusReaderSmartComponent(),
      );
      const pageEditor = TestBed.runInInjectionContext(
        () => new SummaryEditorCompositeComponent(),
      );
      const chapterEditor = TestBed.runInInjectionContext(
        () => new SummaryEditorCompositeComponent(),
      );

      Object.assign(pageEditor, {
        value: signal(cmp.focusInfo()?.pageSummary ?? null),
        saveFn: signal(cmp.savePageSummary),
      });
      Object.assign(chapterEditor, {
        value: signal(cmp.focusInfo()?.chapterSummary ?? null),
        saveFn: signal(cmp.saveChapterSummary),
      });

      const page1 = cmp.focusInfo()!;
      pageEditor.syncContext(page1.pageContextKey);
      chapterEditor.syncContext(page1.chapter.id);

      pageEditor.startEdit();
      chapterEditor.startEdit();
      pageEditor.draft.set('Updated page 1 summary');
      chapterEditor.draft.set('Updated chapter 1 summary');

      expect(pageEditor.editing()).toBe(true);
      expect(chapterEditor.editing()).toBe(true);

      await Promise.all([
        pageEditor.commit(pageEditor.draft()),
        chapterEditor.commit(chapterEditor.draft()),
      ]);

      expect(pageEditor.editing()).toBe(false);
      expect(chapterEditor.editing()).toBe(false);
      expect(savePageSummarySpy).toHaveBeenCalledWith(
        'book/ch-1.md',
        1,
        'Updated page 1 summary',
      );
      expect(saveChapterSummarySpy).toHaveBeenCalledWith(
        'book/ch-1.md',
        'Updated chapter 1 summary',
      );
    });

    it('keeps chapter summary draft across page navigation while resetting page summary editor', () => {
      const cmp = TestBed.runInInjectionContext(
        () => new FocusReaderSmartComponent(),
      );
      const pageEditor = TestBed.runInInjectionContext(
        () => new SummaryEditorCompositeComponent(),
      );
      const chapterEditor = TestBed.runInInjectionContext(
        () => new SummaryEditorCompositeComponent(),
      );

      const page1 = cmp.focusInfo()!;
      pageEditor.syncContext(page1.pageContextKey);
      chapterEditor.syncContext(page1.chapter.id);

      pageEditor.startEdit();
      pageEditor.draft.set('Draft for page 1');
      chapterEditor.startEdit();
      chapterEditor.draft.set('Ongoing chapter draft');

      focusPage.set({ chapterId: 'book/ch-1.md', page: 2 });
      const page2 = cmp.focusInfo()!;
      pageEditor.syncContext(page2.pageContextKey);
      chapterEditor.syncContext(page2.chapter.id);

      expect(pageEditor.editing()).toBe(false);
      expect(pageEditor.draft()).toBe('');
      expect(chapterEditor.editing()).toBe(true);
      expect(chapterEditor.draft()).toBe('Ongoing chapter draft');
    });

    it('delegates savePageSummary and saveChapterSummary concurrently to GraphStore and tracks hint toggle state', async () => {
      const cmp = TestBed.runInInjectionContext(
        () => new FocusReaderSmartComponent(),
      );

      const [pageOk, chapterOk] = await Promise.all([
        cmp.savePageSummary('New page note'),
        cmp.saveChapterSummary('New chapter summary'),
      ]);

      expect(pageOk).toBe(true);
      expect(chapterOk).toBe(true);
      expect(savePageSummarySpy).toHaveBeenCalledWith(
        'book/ch-1.md',
        1,
        'New page note',
      );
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
