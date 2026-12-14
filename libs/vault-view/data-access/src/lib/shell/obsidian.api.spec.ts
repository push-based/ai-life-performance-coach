import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initAngularTestEnv, provideTestBase } from '../testing/test-env.js';
import { ObsidianApi } from './obsidian.api.js';

initAngularTestEnv();

describe('ObsidianApi', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  it('posts to /api/open-obsidian and maps opened responses', async () => {
    const post = vi
      .fn()
      .mockReturnValueOnce(of({ opened: true }))
      .mockReturnValueOnce(
        of({ opened: false, error: 'No obsidian:// handler registered.' }),
      );

    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        { provide: HttpClient, useValue: { post } },
      ],
    });

    const api = TestBed.inject(ObsidianApi);

    await expect(
      api.open('Chapter 1#Page 5', 'obsidian://open?vault=V&file=Chapter%201'),
    ).resolves.toEqual({ ok: true });
    expect(post).toHaveBeenCalledWith('/api/open-obsidian', {
      note: 'Chapter 1#Page 5',
    });

    await expect(
      api.open('Chapter 1#Page 5', 'obsidian://open?vault=V&file=Chapter%201'),
    ).resolves.toEqual({
      ok: false,
      error: 'No obsidian:// handler registered.',
    });
  });

  it('falls back gracefully when the HTTP request fails', async () => {
    const post = vi.fn(() => throwError(() => new Error('network error')));
    TestBed.configureTestingModule({
      providers: [
        ...provideTestBase(),
        { provide: HttpClient, useValue: { post } },
      ],
    });

    const api = TestBed.inject(ObsidianApi);
    await expect(
      api.open('Chapter 1', 'obsidian://open?vault=V&file=Chapter%201'),
    ).resolves.toEqual({ ok: true });
  });
});
