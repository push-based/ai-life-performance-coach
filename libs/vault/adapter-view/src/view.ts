import { createServer, type Server } from 'node:http';
import { randomBytes } from 'node:crypto';
import type { Vault } from '@askesis/vault-application';
import {
  createResponders,
  MAX_BODY,
  MAX_RAW_UPLOAD_BODY,
  MAX_SKETCH_BODY,
  readJsonDetailed,
  type PendingAttempt,
  type RouteContext,
} from './http-helpers.js';
import { handleStaticAssetRoute } from './routes/static-assets.js';
import {
  bookPage,
  handleGraphReadRoute,
  noteBody,
  type BookPage,
  type NoteBody,
} from './routes/graph-routes.js';
import { handlePlansReadRoute } from './routes/plans-routes.js';
import { handleLearningReadRoute } from './routes/learning-routes.js';
import {
  handleReadingReadRoute,
  handleReadingWriteRoute,
} from './routes/reading-routes.js';
import {
  handleRawReadRoute,
  handleRawWriteRoute,
} from './routes/raw-routes.js';
import {
  handleClimbReadRoute,
  handleClimbWriteRoute,
} from './routes/climb-routes.js';
import { handleDistillWriteRoute } from './routes/distill-routes.js';
import {
  handleObsidianWriteRoute,
  launchObsidianUri,
  type ObsidianUriLauncher,
} from './routes/obsidian-route.js';

export { bookPage, noteBody, type BookPage, type NoteBody };

export interface ViewServerOptions {
  token?: string;
  now?: () => Date;
  openObsidian?: ObsidianUriLauncher;
}

const WRITES = new Set([
  '/api/mark',
  '/api/summary',
  '/api/structure',
  '/api/reveal',
  '/api/generate',
  '/api/sketch',
  '/api/open-obsidian',
  '/api/raw-upload',
  '/api/reading-update',
]);

export function createVaultViewServer(
  vault: Vault,
  opts: ViewServerOptions = {},
): Server {
  const token = opts.token ?? randomBytes(24).toString('hex');
  const clock = opts.now ?? (() => new Date());
  const openObsidian = opts.openObsidian ?? launchObsidianUri;
  const pending = new Map<string, PendingAttempt>();

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const path = url.pathname;
    const { send, json } = createResponders(res);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
    if (!hosts.has(String(req.headers.host ?? '')))
      return send(403, 'text/plain; charset=utf-8', 'Forbidden');

    const ctx: RouteContext = {
      req,
      res,
      url,
      path,
      vault,
      token,
      clock,
      pending,
      openObsidian,
      send,
      json,
    };

    try {
      if (req.method === 'POST' && WRITES.has(path)) {
        const origin = req.headers.origin;
        if (
          origin !== undefined &&
          !hosts.has(origin.replace(/^http:\/\//, ''))
        )
          return send(403, 'text/plain; charset=utf-8', 'Forbidden');
        if (req.headers['x-vault-token'] !== token)
          return send(403, 'text/plain; charset=utf-8', 'Forbidden');
        if (
          !String(req.headers['content-type'] ?? '').startsWith(
            'application/json',
          )
        )
          return send(415, 'text/plain; charset=utf-8', 'JSON only');
        const maxBody =
          path === '/api/raw-upload'
            ? MAX_RAW_UPLOAD_BODY
            : path === '/api/sketch'
              ? MAX_SKETCH_BODY
              : MAX_BODY;
        const parsed = await readJsonDetailed(req, maxBody);
        if (!parsed.ok) {
          return parsed.reason === 'too_large'
            ? json(413, { error: 'Payload exceeds the upload size limit' })
            : json(400, { error: 'a JSON object is required' });
        }
        const body = parsed.body;
        const execute = body.execute === true;
        if (await handleObsidianWriteRoute(ctx, body)) return;
        if (await handleRawWriteRoute(ctx, body)) return;
        if (await handleReadingWriteRoute(ctx, body)) return;
        if (await handleClimbWriteRoute(ctx, body, execute)) return;
        if (await handleDistillWriteRoute(ctx, body)) return;
        return send(404, 'text/plain; charset=utf-8', 'Not found');
      }

      if (req.method !== 'GET' && req.method !== 'HEAD')
        return send(405, 'text/plain; charset=utf-8', 'Method not allowed');

      if (handleStaticAssetRoute(ctx)) return;
      if (await handleClimbReadRoute(ctx)) return;
      if (await handlePlansReadRoute(ctx)) return;
      if (await handleLearningReadRoute(ctx)) return;
      if (await handleReadingReadRoute(ctx)) return;
      if (await handleRawReadRoute(ctx)) return;
      if (await handleGraphReadRoute(ctx)) return;
      return send(404, 'text/plain; charset=utf-8', 'Not found');
    } catch (err) {
      return send(
        500,
        'text/plain; charset=utf-8',
        err instanceof Error ? err.message : String(err),
      );
    }
  });
  return server;
}

export function listenOnLoopback(
  server: Server,
  port: number,
): Promise<string> {
  return new Promise((resolveUrl, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address();
      resolveUrl(
        `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : port}/`,
      );
    });
  });
}
