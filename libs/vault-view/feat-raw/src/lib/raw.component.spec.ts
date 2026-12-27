import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import {
  Injector,
  provideZonelessChangeDetection,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  RawStore,
  ShellStore,
  type PendingInboxImageDto,
  type RawFilterTab,
  type RawHandwrittenNoteDto,
  type RawMonthGroup,
} from '@ai-coach/vault-view-data-access';
import { RawNoteInspectorCompositeComponent } from './composite/raw-note-inspector/raw-note-inspector.component.js';
import { RawFeatureComponent } from './raw.component.js';

const ARCHIVED: RawHandwrittenNoteDto[] = [
  {
    id: '2026-12-26',
    date: '2026-12-26',
    folder: '3.Resources/0.Raw/Handwritten/2026-12-26',
    notePath: '3.Resources/0.Raw/Handwritten/2026-12-26/note.md',
    title: 'Handwritten Note — 2026-12-26',
    pages: [
      {
        name: 'p1.jpg',
        path: '3.Resources/0.Raw/Handwritten/2026-12-26/p1.jpg',
      },
      {
        name: 'p2.png',
        path: '3.Resources/0.Raw/Handwritten/2026-12-26/p2.png',
      },
    ],
    transcription: 'Focus on deep work.',
    distilledLinks: [],
  },
];

const PENDING: PendingInboxImageDto[] = [
  {
    path: '0.Inbox/IMG_001.jpg',
    name: 'IMG_001.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 4096,
  },
];

function createStubStore() {
  const loading = signal(false);
  const error = signal<string | null>(null);
  const archived = signal<RawHandwrittenNoteDto[]>([]);
  const pending = signal<PendingInboxImageDto[]>([]);
  const filterTab = signal<RawFilterTab>('all');
  const searchQuery = signal('');
  const selectedArchived = signal<RawHandwrittenNoteDto | null>(null);
  const selectedPending = signal<PendingInboxImageDto | null>(null);
  const monthGroups = signal<RawMonthGroup[]>([]);
  const filteredPending = signal<PendingInboxImageDto[]>([]);
  const activePageCount = () => {
    const note = selectedArchived();
    if (note) return note.pages.length;
    const p = selectedPending();
    return p && p.pageCount && p.pageCount > 1 ? p.pageCount : 0;
  };

  const stepPage = vi.fn();
  const stepSelection = vi.fn();
  const selectArchived = vi.fn((id: string) => {
    selectedPending.set(null);
    selectedArchived.set(archived().find((n) => n.id === id) ?? null);
  });
  const selectPending = vi.fn((path: string) => {
    selectedArchived.set(null);
    selectedPending.set(pending().find((p) => p.path === path) ?? null);
  });
  const clearSelection = vi.fn(() => {
    selectedArchived.set(null);
    selectedPending.set(null);
  });
  const clearSearch = vi.fn(() => searchQuery.set(''));
  const uploadFiles = vi.fn(async () => undefined);
  const dismissUploadFeedback = vi.fn();

  return {
    loading,
    error,
    archived,
    pending,
    filterTab,
    searchQuery,
    selectedArchived,
    selectedPending,
    activePageCount,
    monthGroups,
    filteredPending,
    uploading: signal(false),
    uploadProgress: signal(null),
    uploadErrors: signal<readonly string[]>([]),
    uploadSuccess: signal<string | null>(null),
    selectArchived,
    selectPending,
    clearSelection,
    clearSearch,
    stepPage,
    stepSelection,
    uploadFiles,
    dismissUploadFeedback,
    setSearchQuery: (q: string) => searchQuery.set(q),
    imageUrl: (path: string, retry = 0, page?: number) => {
      const params = [`path=${path}`];
      if (page !== undefined && page > 0) params.push(`page=${page}`);
      if (retry > 0) params.push(`retry=${retry}`);
      return `/raw-image?${params.join('&')}`;
    },
  };
}

function keyEvent(key: string): KeyboardEvent {
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    target: null,
    preventDefault: vi.fn(),
  } as unknown as KeyboardEvent;
}

describe('RawFeatureComponent', () => {
  it('computes loading, empty, pending-only, archived-only, and populated states', () => {
    const store = createStubStore();
    const present = signal(false);
    const injector = Injector.create({
      providers: [
        { provide: RawStore, useValue: store },
        { provide: ShellStore, useValue: { present } },
        { provide: DOCUMENT, useValue: { activeElement: null } },
      ],
    });

    const cmp = runInInjectionContext(
      injector,
      () => new RawFeatureComponent(),
    );

    store.loading.set(true);
    expect(cmp.isEmptyVault()).toBe(false);

    store.loading.set(false);
    expect(cmp.isEmptyVault()).toBe(true);

    store.pending.set(PENDING);
    store.filteredPending.set(PENDING);
    expect(cmp.isEmptyVault()).toBe(false);
    expect(cmp.showPendingSection()).toBe(true);
    expect(cmp.showArchivedSection()).toBe(false);

    store.pending.set([]);
    store.filteredPending.set([]);
    store.archived.set(ARCHIVED);
    store.monthGroups.set([
      { monthKey: '2026-12', label: 'December 2026', notes: ARCHIVED },
    ]);
    expect(cmp.showPendingSection()).toBe(false);
    expect(cmp.showArchivedSection()).toBe(true);

    store.pending.set(PENDING);
    store.filteredPending.set(PENDING);
    expect(cmp.showPendingSection()).toBe(true);
    expect(cmp.showArchivedSection()).toBe(true);
  });

  it('handles keyboard shortcuts and guards Escape when presentation mode is active', () => {
    const store = createStubStore();
    store.archived.set(ARCHIVED);
    const present = signal(false);
    const injector = Injector.create({
      providers: [
        { provide: RawStore, useValue: store },
        { provide: ShellStore, useValue: { present } },
        { provide: DOCUMENT, useValue: { activeElement: null } },
      ],
    });

    const cmp = runInInjectionContext(
      injector,
      () => new RawFeatureComponent(),
    );

    cmp.onSelectArchived('2026-12-26');
    expect(cmp.hasSelection()).toBe(true);

    cmp.onKeydown(keyEvent('ArrowRight'));
    expect(store.stepPage).toHaveBeenCalledWith(1);

    cmp.onKeydown(keyEvent('ArrowLeft'));
    expect(store.stepPage).toHaveBeenCalledWith(-1);

    cmp.onKeydown(keyEvent('ArrowDown'));
    expect(store.stepSelection).toHaveBeenCalledWith(1);

    cmp.onKeydown(keyEvent('z'));
    expect(cmp.zoomed()).toBe(true);

    present.set(true);
    cmp.onKeydown(keyEvent('Escape'));
    expect(store.clearSelection).not.toHaveBeenCalled();

    present.set(false);
    cmp.onKeydown(keyEvent('Escape'));
    expect(store.clearSelection).toHaveBeenCalledTimes(1);
    expect(cmp.zoomed()).toBe(false);
  });

  it('activates drag overlay on file drag and delegates dropped files to RawStore.uploadFiles', () => {
    const store = createStubStore();
    const injector = Injector.create({
      providers: [
        { provide: RawStore, useValue: store },
        { provide: ShellStore, useValue: { present: signal(false) } },
        { provide: DOCUMENT, useValue: { activeElement: null } },
      ],
    });
    const cmp = runInInjectionContext(
      injector,
      () => new RawFeatureComponent(),
    );
    const file = new File([new Uint8Array([1, 2, 3])], 'note.jpg', {
      type: 'image/jpeg',
    });

    cmp.onDragEnter({
      preventDefault: vi.fn(),
      dataTransfer: { types: ['Files'] },
    } as unknown as DragEvent);
    expect(cmp.dragActive()).toBe(true);

    cmp.onDrop({
      preventDefault: vi.fn(),
      dataTransfer: { files: [file] },
    } as unknown as DragEvent);
    expect(cmp.dragActive()).toBe(false);
    expect(store.uploadFiles).toHaveBeenCalledWith([file]);
  });
});

describe('RawNoteInspectorCompositeComponent', () => {
  let initialized = false;

  beforeAll(() => {
    if (initialized) return;
    initialized = true;
    TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
  });

  it('tracks image errors, increments retry URL, and records broken thumbnails', () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: DOCUMENT,
          useValue: {
            activeElement: null,
            head: { appendChild: () => null, querySelectorAll: () => [] },
            querySelector: () => null,
            querySelectorAll: () => [],
          },
        },
      ],
    });

    const noteSignal = signal<RawHandwrittenNoteDto | null>(ARCHIVED[0]);
    const pageIndexSignal = signal<number>(0);
    const imageSrcSignal = signal((path: string, retry = 0) =>
      retry > 0
        ? `/raw-image?path=${path}&retry=${retry}`
        : `/raw-image?path=${path}`,
    );

    const cmp = TestBed.runInInjectionContext(
      () => new RawNoteInspectorCompositeComponent(),
    );
    Object.defineProperty(cmp, 'archivedNote', { value: noteSignal });
    Object.defineProperty(cmp, 'pageIndex', { value: pageIndexSignal });
    Object.defineProperty(cmp, 'imageSrc', { value: imageSrcSignal });

    expect(cmp.activeImageUrl()).toBe(
      '/raw-image?path=3.Resources/0.Raw/Handwritten/2026-12-26/p1.jpg',
    );
    expect(cmp.formattedDateSubtitle()).toBe('Saturday, Dec 26, 2026');
    expect(cmp.imageError()).toBe(false);

    cmp.onImageError();
    expect(cmp.imageError()).toBe(true);

    cmp.onRetryImage();
    expect(cmp.imageError()).toBe(false);
    expect(cmp.retryCount()).toBe(1);
    expect(cmp.activeImageUrl()).toBe(
      '/raw-image?path=3.Resources/0.Raw/Handwritten/2026-12-26/p1.jpg&retry=1',
    );

    const thumbPath = '3.Resources/0.Raw/Handwritten/2026-12-26/p2.png';
    expect(cmp.isThumbBroken(thumbPath)).toBe(false);
    cmp.onThumbError(thumbPath);
    expect(cmp.isThumbBroken(thumbPath)).toBe(true);

    TestBed.resetTestingModule();
  });

  it('builds per-page raster URLs and page labels for multi-page pending PDFs', () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: DOCUMENT,
          useValue: {
            activeElement: null,
            head: { appendChild: () => null, querySelectorAll: () => [] },
            querySelector: () => null,
            querySelectorAll: () => [],
          },
        },
      ],
    });

    const pendingSignal = signal<PendingInboxImageDto | null>({
      path: '0.Inbox/scan.pdf',
      name: 'scan.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
      pageCount: 3,
    });
    const pageIndexSignal = signal<number>(1);
    const imageSrcSignal = signal(
      (path: string, retry = 0, page?: number) =>
        `/raw-image?path=${path}&page=${page ?? 1}&retry=${retry}`,
    );

    const cmp = TestBed.runInInjectionContext(
      () => new RawNoteInspectorCompositeComponent(),
    );
    Object.defineProperty(cmp, 'pendingItem', { value: pendingSignal });
    Object.defineProperty(cmp, 'pageIndex', { value: pageIndexSignal });
    Object.defineProperty(cmp, 'imageSrc', { value: imageSrcSignal });

    expect(cmp.isPendingPdf()).toBe(true);
    expect(cmp.pendingPages()).toEqual([1, 2, 3]);
    expect(cmp.pageLabel()).toBe('Page 2 / 3');
    expect(cmp.activeImageUrl()).toBe(
      '/raw-image?path=0.Inbox/scan.pdf&page=2&retry=0',
    );
    expect(cmp.activeImageAlt()).toBe(
      'Pending inbox PDF scan.pdf, page 2 of 3',
    );

    TestBed.resetTestingModule();
  });
});
