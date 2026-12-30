import { posix } from 'node:path';
import type { RouteContext } from '../http-helpers.js';

export async function handleLearningReadRoute(
  ctx: RouteContext,
): Promise<boolean> {
  if (ctx.path !== '/learning.json') return false;
  const view = await ctx.vault.learningView();
  ctx.json(200, {
    ...view,
    vaultName: posix.basename(ctx.vault.root.split('\\').join('/')),
  });
  return true;
}
