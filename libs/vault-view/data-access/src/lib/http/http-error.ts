import { HttpErrorResponse } from '@angular/common/http';

export interface ApiErrorDto {
  error: string;
}

export function extractHttpErrorPayload<T extends object>(
  err: unknown,
): T | null {
  if (err instanceof HttpErrorResponse) {
    return err.error && typeof err.error === 'object' ? (err.error as T) : null;
  }
  if (err && typeof err === 'object' && 'error' in err) {
    const payload = (err as { error?: unknown }).error;
    return payload && typeof payload === 'object' ? (payload as T) : null;
  }
  return null;
}

export function normalizeHttpError(err: unknown, fallback: string): string {
  const payload = extractHttpErrorPayload<{ error?: string }>(err);
  if (typeof payload?.error === 'string' && payload.error.trim().length > 0) {
    return payload.error;
  }
  if (err instanceof HttpErrorResponse) {
    return err.status ? `${fallback} (${err.status})` : fallback;
  }
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }
  if (typeof err === 'string' && err.trim().length > 0) {
    return err;
  }
  return fallback;
}
