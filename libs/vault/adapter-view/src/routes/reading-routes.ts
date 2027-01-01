import { posix } from 'node:path';
import type { RouteContext } from '../http-helpers.js';

export async function handleReadingReadRoute(
  ctx: RouteContext,
): Promise<boolean> {
  if (ctx.path !== '/reading.json') return false;
  const view = await ctx.vault.readingLibraryView();
  ctx.json(200, {
    ...view,
    vaultName: posix.basename(ctx.vault.root.split('\\').join('/')),
  });
  return true;
}
