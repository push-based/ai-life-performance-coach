import { posix } from 'node:path';
import type { RouteContext } from '../http-helpers.js';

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
    const image = await ctx.vault.readRawImage(rel);
    if (!image) {
      ctx.send(404, 'text/plain; charset=utf-8', 'Not found');
      return true;
    }
    ctx.send(200, image.contentType, image.bytes);
    return true;
  }
  return false;
}
