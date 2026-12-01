import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import {
  provideZonelessChangeDetection,
  type EnvironmentProviders,
  type Provider,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';

let initialized = false;

export function initAngularTestEnv(): void {
  if (initialized) return;
  initialized = true;
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
}

export function createMinimalDocument(
  overrides?: Record<string, unknown>,
): unknown {
  return {
    documentElement: { dataset: {} as Record<string, string> },
    head: { appendChild: () => null, querySelectorAll: () => [] },
    querySelector: () => null,
    querySelectorAll: () => [],
    body: {
      querySelector: () => null,
      classList: { toggle: () => false },
    },
    defaultView: {
      location: { search: '', hash: '' },
      history: { replaceState: () => undefined },
      localStorage: { getItem: () => null, setItem: () => undefined },
    },
    ...overrides,
  };
}

export function provideTestBase(
  docOverrides?: Record<string, unknown>,
): (Provider | EnvironmentProviders)[] {
  return [
    provideZonelessChangeDetection(),
    { provide: DOCUMENT, useValue: createMinimalDocument(docOverrides) },
  ];
}
