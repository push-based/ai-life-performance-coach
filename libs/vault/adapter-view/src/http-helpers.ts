import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DrawnStructure } from '@ai-coach/vault-domain';
import { MAX_SKETCH_BYTES, type Vault } from '@ai-coach/vault-application';
import type { ObsidianUriLauncher } from './routes/obsidian-route.js';

export const HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'self'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};

export const MAX_BODY = 64 * 1024;
export const MAX_SKETCH_BODY = Math.ceil(MAX_SKETCH_BYTES * 1.4) + 4096;

export interface PendingAttempt {
  book: string;
  structure: string;
  drawing: string;
  idk: boolean;
  attemptedAt: string;
  revealedAt: string;
}

export interface RouteContext {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  path: string;
  vault: Vault;
  token: string;
  clock: () => Date;
  pending: Map<string, PendingAttempt>;
  openObsidian: ObsidianUriLauncher;
  send: (status: number, type: string, body: string | Uint8Array) => void;
  json: (status: number, value: unknown) => void;
}

export function createResponders(res: ServerResponse) {
  const send = (status: number, type: string, body: string | Uint8Array) => {
    res.writeHead(status, { ...HEADERS, 'Content-Type': type });
    res.end(body);
  };
  const json = (status: number, value: unknown) =>
    send(status, 'application/json; charset=utf-8', JSON.stringify(value));
  return { send, json };
}

export function readJson(
  req: IncomingMessage,
  max = MAX_BODY,
): Promise<Record<string, unknown> | null> {
  return new Promise((resolveBody) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size <= max) chunks.push(c);
    });
    req.on('end', () => {
      if (size > max) return resolveBody(null);
      try {
        const v = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
        resolveBody(v && typeof v === 'object' && !Array.isArray(v) ? v : null);
      } catch {
        resolveBody(null);
      }
    });
    req.on('error', () => resolveBody(null));
  });
}

export function drawingOf(body: Record<string, unknown>): DrawnStructure {
  const groups = (Array.isArray(body.groups) ? body.groups : []).map((g) => {
    const r = (g ?? {}) as Record<string, unknown>;
    return {
      name: String(r.name ?? '').trim(),
      concepts: Array.isArray(r.concepts) ? r.concepts.map(String) : [],
    };
  });
  const buildsOn = (Array.isArray(body.builds_on) ? body.builds_on : []).map(
    (e) => {
      const r = (e ?? {}) as Record<string, unknown>;
      return {
        from: String(r.from ?? '').trim(),
        to: String(r.to ?? '').trim(),
      };
    },
  );
  return { groups, buildsOn };
}
