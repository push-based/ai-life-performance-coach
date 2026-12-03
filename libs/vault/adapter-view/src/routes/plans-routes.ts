import { posix } from 'node:path';
import type { RouteContext } from '../http-helpers.js';

export async function handlePlansReadRoute(
  ctx: RouteContext,
): Promise<boolean> {
  if (ctx.path !== '/plans.json') return false;
  const view = await ctx.vault.plansView(
    ctx.url.searchParams.get('span') ?? undefined,
    ctx.url.searchParams.get('by') ?? undefined,
  );
  if ('error' in view) {
    ctx.json(400, view);
  } else {
    ctx.json(200, {
      ...view,
      vaultName: posix.basename(ctx.vault.root.split('\\').join('/')),
    });
  }
  return true;
}
