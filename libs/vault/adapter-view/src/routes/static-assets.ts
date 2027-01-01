import { existsSync, readFileSync } from 'node:fs';
import type { RouteContext } from '../http-helpers.js';

const ANGULAR_APP = new URL(
  '../../../../../apps/vault-view/dist/browser/',
  import.meta.url,
);

const SAFE_ASSET = /^[a-zA-Z0-9._-]+$/;

const SPA_ROUTES = new Set([
  '/',
  '/index.html',
  '/plans',
  '/climb',
  '/raw',
  '/learning',
  '/reading',
  '/app',
  '/app/',
  '/app/plans',
  '/app/climb',
  '/app/raw',
  '/app/learning',
  '/app/reading',
]);

function angularAsset(name: string): Buffer | null {
  if (!SAFE_ASSET.test(name)) return null;
  const target = new URL(name, ANGULAR_APP);
  return existsSync(target) ? readFileSync(target) : null;
}

export function handleStaticAssetRoute(ctx: RouteContext): boolean {
  const { path, token, send } = ctx;
  if (SPA_ROUTES.has(path)) {
    const html = angularAsset('index.html');
    if (!html) {
      send(404, 'text/plain; charset=utf-8', 'Not found');
      return true;
    }
    const page = html
      .toString('utf-8')
      .replace(
        '</head>',
        `  <meta name="vault-token" content="${token}">\n</head>`,
      );
    send(200, 'text/html; charset=utf-8', page);
    return true;
  }
  if (
    path.startsWith('/app/') ||
    path === '/main.js' ||
    path === '/styles.css' ||
    /^\/chunk-[A-Za-z0-9_-]+\.js$/.test(path)
  ) {
    const file = path.startsWith('/app/')
      ? path.slice('/app/'.length)
      : path.slice(1);
    const content = angularAsset(file);
    if (!content) {
      send(404, 'text/plain; charset=utf-8', 'Not found');
      return true;
    }
    const type = file.endsWith('.js')
      ? 'text/javascript; charset=utf-8'
      : file.endsWith('.css')
        ? 'text/css; charset=utf-8'
        : null;
    if (!type) {
      send(404, 'text/plain; charset=utf-8', 'Not found');
      return true;
    }
    send(200, type, content);
    return true;
  }
  return false;
}
