import { posix } from 'node:path';
import type { ReadingOperationalPatch } from '@askesis/vault-application';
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

export async function handleReadingWriteRoute(
  ctx: RouteContext,
  body: Record<string, unknown>,
): Promise<boolean> {
  if (ctx.path !== '/api/reading-update') return false;

  const path = typeof body.path === 'string' ? body.path.trim() : '';
  const version = typeof body.version === 'string' ? body.version.trim() : '';
  const patch = body.patch;

  if (!path) {
    ctx.json(400, { error: 'path is required' });
    return true;
  }
  if (!version) {
    ctx.json(400, { error: 'version is required' });
    return true;
  }
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    ctx.json(400, { error: 'patch object is required' });
    return true;
  }

  const result = await ctx.vault.updateReadingItem(
    path,
    version,
    patch as ReadingOperationalPatch,
  );
  if (!result.ok) {
    if (result.status === 409) {
      ctx.json(409, { error: result.error, latest: result.latest });
      return true;
    }
    ctx.json(result.status, { error: result.error });
    return true;
  }

  ctx.json(200, { item: result.item, analytics: result.analytics });
  return true;
}
