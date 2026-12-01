import { DOCUMENT } from '@angular/common';
import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

export function readVaultToken(doc: Document): string | null {
  return (
    doc
      .querySelector<HTMLMetaElement>('meta[name="vault-token"]')
      ?.getAttribute('content') ?? null
  );
}

export const vaultTokenInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method === 'GET' || req.method === 'HEAD') return next(req);
  const token = readVaultToken(inject(DOCUMENT));
  if (!token) return next(req);
  return next(req.clone({ setHeaders: { 'x-vault-token': token } }));
};
