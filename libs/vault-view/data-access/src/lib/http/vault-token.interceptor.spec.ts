import '@angular/compiler';
import { DOCUMENT } from '@angular/common';
import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  readVaultToken,
  vaultTokenInterceptor,
} from './vault-token.interceptor.js';

function createFakeDoc(token: string | null): Document {
  return {
    querySelector: (selector: string) =>
      selector === 'meta[name="vault-token"]' && token
        ? {
            getAttribute: (name: string) => (name === 'content' ? token : null),
          }
        : null,
  } as unknown as Document;
}

describe('vaultTokenInterceptor', () => {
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

  it('reads token from meta tag', () => {
    expect(readVaultToken(createFakeDoc('secret-123'))).toBe('secret-123');
    expect(readVaultToken(createFakeDoc(null))).toBeNull();
  });

  it('attaches x-vault-token header on mutating requests only', () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DOCUMENT, useValue: createFakeDoc('tok-abc') },
        provideHttpClient(withInterceptors([vaultTokenInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    const http = TestBed.inject(HttpClient);
    const controller = TestBed.inject(HttpTestingController);

    http.get('/graph.json').subscribe();
    const getReq = controller.expectOne('/graph.json');
    expect(getReq.request.headers.has('x-vault-token')).toBe(false);
    getReq.flush({});

    http.post('/api/mark', { ok: true }).subscribe();
    const postReq = controller.expectOne('/api/mark');
    expect(postReq.request.headers.get('x-vault-token')).toBe('tok-abc');
    postReq.flush({});

    controller.verify();
  });

  it('passes through mutating requests when no token meta tag is present', () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DOCUMENT, useValue: createFakeDoc(null) },
        provideHttpClient(withInterceptors([vaultTokenInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    const http = TestBed.inject(HttpClient);
    const controller = TestBed.inject(HttpTestingController);

    http.post('/api/mark', {}).subscribe();
    const req = controller.expectOne('/api/mark');
    expect(req.request.headers.has('x-vault-token')).toBe(false);
    req.flush({});

    controller.verify();
  });
});
