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
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { GraphStore, type BookPageDto } from '@ai-coach/vault-view-data-access';
import { PassageEditorSmartComponent } from './passage-editor.component.js';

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

describe('PassageEditorSmartComponent footnotes', () => {
  beforeAll(async () => {
    await initTestEnv();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function setup(pageDto: BookPageDto): PassageEditorSmartComponent {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DOCUMENT, useValue: createMinimalDocument() },
        {
          provide: GraphStore,
          useValue: {
            cachedPage: () => pageDto,
            loadPage: vi.fn().mockResolvedValue(pageDto),
            savePageSummary: vi.fn().mockResolvedValue(true),
            markPassage: vi.fn().mockResolvedValue(undefined),
          },
        },
      ],
    });
    const cmp = TestBed.runInInjectionContext(
      () => new PassageEditorSmartComponent(),
    );
    Object.assign(cmp, {
      chapterId: signal(pageDto.note),
      page: signal(pageDto.page),
    });
    return cmp;
  }

  it('resolves footnote definitions and shows/hides tooltip on hover, focus, and Escape', () => {
    const cmp = setup({
      note: 'books/ch1.md',
      title: 'Chapter 1',
      page: 6,
      text: 'Personal knowledge management.[^fn-6-I] Next.',
      chapterSummary: null,
      footnotes: {
        'fn-6-I': 'The field of PKM emerged in the 1990s.',
      },
    });

    expect(cmp.footnotes()['fn-6-I']).toBe(
      'The field of PKM emerged in the 1990s.',
    );

    const mockTarget = {
      getBoundingClientRect: () => ({
        left: 200,
        right: 216,
        top: 100,
        bottom: 116,
        width: 16,
        height: 16,
      }),
    };
    cmp.showFootnote('fn-6-I', 'I', {
      currentTarget: mockTarget,
    } as unknown as Event);

    expect(cmp.activeFootnote()).toMatchObject({
      id: 'fn-6-I',
      label: 'I',
      text: 'The field of PKM emerged in the 1990s.',
    });

    cmp.onKeydown({ key: 'Escape' } as KeyboardEvent);
    expect(cmp.activeFootnote()).toBeNull();
  });

  it('does not open tooltip for undefined footnote references', () => {
    const cmp = setup({
      note: 'books/ch1.md',
      title: 'Chapter 1',
      page: 6,
      text: 'Text with missing note.[^fn-6-99]',
      chapterSummary: null,
    });

    cmp.showFootnote('fn-6-99', '99', {
      currentTarget: null,
    } as unknown as Event);
    expect(cmp.activeFootnote()).toBeNull();
  });
});
