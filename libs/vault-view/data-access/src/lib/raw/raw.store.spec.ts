import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ShellStore } from '../shell/shell.store.js';
import { initAngularTestEnv, provideTestBase } from '../testing/test-env.js';
import { RawApi } from './raw.api.js';
import type { RawViewDto } from './raw.dto.js';
import { RawStore } from './raw.store.js';

const FIXTURE: RawViewDto = {
  vaultName: 'life',
  archived: [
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
      transcription: 'Focus on deep work and spaced repetition.',
      distilledLinks: [
        {
          path: '3.Resources/Concepts/Deep Work.md',
          title: 'Deep Work',
          exists: true,
        },
      ],
    },
    {
      id: '2026-11-03',
      date: '2026-11-03',
      folder: '3.Resources/0.Raw/Handwritten/2026-11-03',
      notePath: '3.Resources/0.Raw/Handwritten/2026-11-03/note.md',
      title: 'Handwritten Note — 2026-11-03',
      pages: [
        {
          name: 'p1.webp',
          path: '3.Resources/0.Raw/Handwritten/2026-11-03/p1.webp',
        },
      ],
      transcription: 'November planning sketch.',
      distilledLinks: [],
    },
  ],
  pending: [
    {
      path: '0.Inbox/IMG_001.jpg',
      name: 'IMG_001.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 12000,
    },
  ],
};

describe('RawStore', () => {
  beforeAll(() => {
    initAngularTestEnv();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('groups archived notes by month, filters, clamps pages, and steps selections', async () => {
    const refreshCount = signal(0);
    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        RawStore,
        {
          provide: RawApi,
          useValue: {
            getRaw: () => of(FIXTURE),
            imageUrl: (path: string, retry = 0) =>
              retry > 0
                ? `/raw-image?path=${encodeURIComponent(path)}&retry=${retry}`
                : `/raw-image?path=${encodeURIComponent(path)}`,
          },
        },
        {
          provide: ShellStore,
          useValue: { refreshCount },
        },
      ],
    });

    const store = TestBed.inject(RawStore);
    await store.refresh();

    expect(store.loading()).toBe(false);
    expect(store.vaultName()).toBe('life');
    expect(store.totalPages()).toBe(3);
    expect(store.monthGroups().map((g) => g.label)).toEqual([
      'December 2026',
      'November 2026',
    ]);

    store.selectArchived('2026-12-26');
    expect(store.selectedArchived()?.id).toBe('2026-12-26');
    store.setPageIndex(99);
    expect(store.clampedPageIndex()).toBe(1);
    store.stepPage(-1);
    expect(store.clampedPageIndex()).toBe(0);

    store.stepSelection(1);
    expect(store.selectedArchived()?.id).toBe('2026-11-03');

    store.setSearchQuery('deep work');
    expect(store.filteredArchived().map((n) => n.id)).toEqual(['2026-12-26']);
    expect(store.filteredPending()).toEqual([]);

    store.clearSearch();
    store.selectPending('0.Inbox/IMG_001.jpg');
    expect(store.selectedPending()?.name).toBe('IMG_001.jpg');
    expect(store.imageUrl('0.Inbox/IMG_001.jpg', 2)).toBe(
      '/raw-image?path=0.Inbox%2FIMG_001.jpg&retry=2',
    );
  });

  it('reloads when ShellStore.refreshCount increments and surfaces API errors', async () => {
    const refreshCount = signal(0);
    const getRaw = vi
      .fn()
      .mockReturnValueOnce(of(FIXTURE))
      .mockReturnValueOnce(throwError(() => new Error('loopback offline')));

    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        RawStore,
        {
          provide: RawApi,
          useValue: {
            getRaw,
            imageUrl: (path: string) =>
              `/raw-image?path=${encodeURIComponent(path)}`,
          },
        },
        {
          provide: ShellStore,
          useValue: { refreshCount },
        },
      ],
    });

    const store = TestBed.inject(RawStore);
    TestBed.tick();
    await Promise.resolve();
    expect(getRaw).toHaveBeenCalledTimes(1);
    expect(store.error()).toBeNull();

    refreshCount.update((n) => n + 1);
    TestBed.tick();
    await Promise.resolve();
    expect(getRaw).toHaveBeenCalledTimes(2);
    expect(store.error()).toBe('loopback offline');
    expect(store.loading()).toBe(false);
  });

  it('validates and uploads inbox images, refreshes pending items, and reports errors', async () => {
    const refreshCount = signal(0);
    const updatedFixture: RawViewDto = {
      ...FIXTURE,
      pending: [
        ...FIXTURE.pending,
        {
          path: '0.Inbox/page1.png',
          name: 'page1.png',
          mimeType: 'image/png',
          sizeBytes: 4,
        },
        {
          path: '0.Inbox/notes.pdf',
          name: 'notes.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 3,
          pageCount: 3,
        },
      ],
    };
    const getRaw = vi
      .fn()
      .mockReturnValueOnce(of(FIXTURE))
      .mockReturnValueOnce(of(updatedFixture));
    const uploadInboxImage = vi
      .fn()
      .mockReturnValueOnce(
        of({
          item: {
            path: '0.Inbox/page1.png',
            name: 'page1.png',
            mimeType: 'image/png',
            sizeBytes: 4,
          },
        }),
      )
      .mockReturnValueOnce(
        of({
          item: {
            path: '0.Inbox/notes.pdf',
            name: 'notes.pdf',
            mimeType: 'application/pdf',
            sizeBytes: 3,
            pageCount: 3,
          },
        }),
      );

    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        RawStore,
        {
          provide: RawApi,
          useValue: {
            getRaw,
            uploadInboxImage,
            imageUrl: (path: string, retry = 0, page?: number) => {
              const params = [`path=${encodeURIComponent(path)}`];
              if (page !== undefined && page > 0) params.push(`page=${page}`);
              if (retry > 0) params.push(`retry=${retry}`);
              return `/raw-image?${params.join('&')}`;
            },
          },
        },
        {
          provide: ShellStore,
          useValue: { refreshCount },
        },
      ],
    });

    const store = TestBed.inject(RawStore);
    await store.refresh();

    const validFile = new File(
      [new Uint8Array([137, 80, 78, 71])],
      'page1.png',
      {
        type: 'image/png',
      },
    );
    const validPdf = new File([new Uint8Array([37, 80, 68])], 'notes.pdf', {
      type: 'application/pdf',
    });
    const invalidExt = new File([new Uint8Array([1, 2, 3])], 'vector.svg', {
      type: 'image/svg+xml',
    });
    const emptyFile = new File([], 'empty.jpg', { type: 'image/jpeg' });

    await store.uploadFiles([validFile, validPdf, invalidExt, emptyFile]);

    expect(uploadInboxImage).toHaveBeenCalledTimes(2);
    expect(uploadInboxImage).toHaveBeenNthCalledWith(1, {
      filename: 'page1.png',
      dataBase64: 'iVBORw==',
    });
    expect(uploadInboxImage).toHaveBeenNthCalledWith(2, {
      filename: 'notes.pdf',
      dataBase64: 'JVBE',
    });
    expect(store.uploading()).toBe(false);
    expect(store.uploadSuccess()).toBe('Uploaded 2 files to 0.Inbox/.');
    expect(store.uploadErrors()).toHaveLength(2);
    expect(store.pending().map((p) => p.name)).toContain('page1.png');
    expect(store.pending().map((p) => p.name)).toContain('notes.pdf');

    store.selectPending('0.Inbox/notes.pdf');
    expect(store.activePageCount()).toBe(3);
    store.stepPage(1);
    expect(store.clampedPageIndex()).toBe(1);
    expect(store.imageUrl('0.Inbox/notes.pdf', 0, 2)).toBe(
      '/raw-image?path=0.Inbox%2Fnotes.pdf&page=2',
    );

    store.dismissUploadFeedback();
    expect(store.uploadSuccess()).toBeNull();
    expect(store.uploadErrors()).toEqual([]);
  });
});
