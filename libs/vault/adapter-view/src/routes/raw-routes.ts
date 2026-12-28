import { posix } from 'node:path';
import type { RouteContext } from '../http-helpers.js';

const DATA_URL_PREFIX_RE =
  /^data:(?:image\/[a-z0-9.+-]+|application\/pdf);base64,/i;
const BASE64_RE = /^[A-Za-z0-9+/]*={0,2}$/;

function parsePageParam(raw: string | null): number | null {
  if (raw === null || raw === '') return 1;
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

export async function handleRawReadRoute(ctx: RouteContext): Promise<boolean> {
  if (ctx.path === '/raw.json') {
    const view = await ctx.vault.rawView();
    ctx.json(200, {
      ...view,
      vaultName: posix.basename(ctx.vault.root.split('\\').join('/')),
    });
    return true;
  }
  if (ctx.path === '/raw-image') {
    const rel = ctx.url.searchParams.get('path') ?? '';
    const page = parsePageParam(ctx.url.searchParams.get('page'));
    if (page === null) {
      ctx.send(400, 'text/plain; charset=utf-8', 'Invalid page');
      return true;
    }
    const image = await ctx.vault.readRawImage(rel, page);
    if (!image) {
      ctx.send(404, 'text/plain; charset=utf-8', 'Not found');
      return true;
    }
    ctx.send(200, image.contentType, image.bytes);
    return true;
  }
  return false;
}

export async function handleRawWriteRoute(
  ctx: RouteContext,
  body: Record<string, unknown>,
): Promise<boolean> {
  if (ctx.path !== '/api/raw-upload') return false;
  const filename = typeof body.filename === 'string' ? body.filename : '';
  const rawData = typeof body.dataBase64 === 'string' ? body.dataBase64 : '';
  const cleaned = rawData
    .trim()
    .replace(DATA_URL_PREFIX_RE, '')
    .replace(/\s+/g, '');
  if (!cleaned || cleaned.length % 4 !== 0 || !BASE64_RE.test(cleaned)) {
    ctx.json(400, {
      error: 'dataBase64 must be a valid non-empty base64 image',
    });
    return true;
  }
  const bytes = Buffer.from(cleaned, 'base64');
  const result = await ctx.vault.saveInboxImage(filename, bytes);
  if (!result.ok) {
    ctx.json(result.status, { error: result.error });
    return true;
  }
  ctx.json(201, { item: result.item });
  return true;
}
