import '@angular/compiler';
import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { extractHttpErrorPayload, normalizeHttpError } from './http-error.js';

describe('http-error', () => {
  it('extracts structured error payload from HttpErrorResponse and plain objects', () => {
    const httpErr = new HttpErrorResponse({
      status: 409,
      error: { error: 'Conflict', text: 'latest' },
    });
    expect(
      extractHttpErrorPayload<{ error: string; text: string }>(httpErr),
    ).toEqual({
      error: 'Conflict',
      text: 'latest',
    });
    expect(extractHttpErrorPayload({ error: { code: 'E_FAIL' } })).toEqual({
      code: 'E_FAIL',
    });
    expect(
      extractHttpErrorPayload(
        new HttpErrorResponse({ status: 500, error: 'raw' }),
      ),
    ).toBeNull();
    expect(extractHttpErrorPayload(null)).toBeNull();
  });

  it('normalizes HttpErrorResponse, Error, strings, and unknown values', () => {
    expect(
      normalizeHttpError(
        new HttpErrorResponse({ status: 400, error: { error: 'Bad span' } }),
        'Could not load',
      ),
    ).toBe('Bad span');
    expect(
      normalizeHttpError(
        new HttpErrorResponse({ status: 503, error: null }),
        'Could not load',
      ),
    ).toBe('Could not load (503)');
    expect(
      normalizeHttpError(
        new HttpErrorResponse({ status: 0 }),
        'Could not load',
      ),
    ).toBe('Could not load');
    expect(normalizeHttpError(new Error('Network down'), 'Fallback')).toBe(
      'Network down',
    );
    expect(normalizeHttpError('Custom failure', 'Fallback')).toBe(
      'Custom failure',
    );
    expect(normalizeHttpError({}, 'Fallback')).toBe('Fallback');
  });
});
