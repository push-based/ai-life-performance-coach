import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ShellStore } from '@ai-coach/vault-view-data-access';
import { THEME_STORAGE_KEY } from '@ai-coach/vault-view-util';

function createFakeDocument(options: {
  search?: string;
  storedTheme?: string | null;
}) {
  const store = new Map<string, string>();
  if (options.storedTheme) {
    store.set(THEME_STORAGE_KEY, options.storedTheme);
  }
  const classes = new Set<string>();
  const dataset: Record<string, string> = {};
  const setItem = vi.fn((k: string, v: string) => store.set(k, v));
  const getItem = vi.fn((k: string) => store.get(k) ?? null);
  const doc = {
    documentElement: { dataset },
    head: { appendChild: () => null, querySelectorAll: () => [] },
    querySelectorAll: () => [],
    body: {
      querySelector: () => null,
      classList: {
        toggle: (name: string, force?: boolean) => {
          if (force === undefined) {
            if (classes.has(name)) classes.delete(name);
            else classes.add(name);
          } else if (force) {
            classes.add(name);
          } else {
            classes.delete(name);
          }
          return classes.has(name);
        },
      },
    },
    defaultView: {
      location: { search: options.search ?? '' },
      localStorage: { getItem, setItem },
    },
  };
  return { doc, classes, dataset, getItem, setItem };
}

function createShellStore(options: {
  search?: string;
  storedTheme?: string | null;
}) {
  const fake = createFakeDocument(options);
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      { provide: DOCUMENT, useValue: fake.doc },
    ],
  });
  const shell = TestBed.inject(ShellStore);
  return { shell, ...fake };
}

describe('ShellStore bootstrap', () => {
  beforeAll(() => {
    TestBed.initTestEnvironment(
      BrowserTestingModule,
      platformBrowserTesting(),
    );
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('initializes theme and present state from injected DOCUMENT and syncs DOM', () => {
    const { shell, dataset, classes } = createShellStore({
      search: '?theme=light&present=1',
    });
    TestBed.tick();

    expect(shell.theme()).toBe('light');
    expect(shell.present()).toBe(true);
    expect(shell.refreshCount()).toBe(0);
    expect(dataset['theme']).toBe('light');
    expect(classes.has('present')).toBe(true);
  });

  it('falls back to stored theme and persists toggles through injected storage', () => {
    const { shell, dataset, classes, setItem } = createShellStore({
      storedTheme: 'light',
    });
    TestBed.tick();
    expect(shell.theme()).toBe('light');
    expect(dataset['theme']).toBe('light');

    shell.toggleTheme();
    TestBed.tick();
    expect(shell.theme()).toBe('dark');
    expect(dataset['theme']).toBe('dark');
    expect(setItem).toHaveBeenCalledWith(THEME_STORAGE_KEY, 'dark');

    shell.togglePresent();
    TestBed.tick();
    expect(shell.present()).toBe(true);
    expect(classes.has('present')).toBe(true);

    shell.setPresent(false);
    TestBed.tick();
    expect(shell.present()).toBe(false);
    expect(classes.has('present')).toBe(false);

    shell.triggerRefresh();
    expect(shell.refreshCount()).toBe(1);
  });
});
