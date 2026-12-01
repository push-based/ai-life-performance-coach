import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { UrlHashService } from './url-hash.service.js';

describe('UrlHashService', () => {
  beforeAll(() => {
    try {
      TestBed.initTestEnvironment(
        BrowserTestingModule,
        platformBrowserTesting(),
      );
    } catch {
      void 0;
    }
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('reads hash, query params, and replaces history state via injected DOCUMENT', () => {
    const replaceState = vi.fn();
    const fakeDoc = {
      defaultView: {
        location: { hash: '#open=notes%2Falpha.md&tab=draw' },
        history: { replaceState },
      },
    };
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DOCUMENT, useValue: fakeDoc },
      ],
    });

    const service = TestBed.inject(UrlHashService);
    expect(service.readHash()).toBe('#open=notes%2Falpha.md&tab=draw');
    expect(service.readParam('open')).toBe('notes/alpha.md');
    expect(service.readParam('missing')).toBeNull();

    service.replaceHash('#span=2026-Q4&by=month');
    expect(replaceState).toHaveBeenCalledWith(
      null,
      '',
      '#span=2026-Q4&by=month',
    );
  });

  it('handles missing defaultView gracefully', () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DOCUMENT, useValue: {} },
      ],
    });

    const service = TestBed.inject(UrlHashService);
    expect(service.readHash()).toBe('');
    expect(service.readParam('open')).toBeNull();
    expect(() => service.replaceHash('#x')).not.toThrow();
  });
});
