import type { MarkOp } from '@ai-coach/vault-application';
import type { RouteContext } from '../http-helpers.js';

export async function handleDistillWriteRoute(
  ctx: RouteContext,
  body: Record<string, unknown>,
): Promise<boolean> {
  const { path, vault, json } = ctx;
  if (path !== '/api/mark' && path !== '/api/summary') return false;
  const note = String(body.note ?? '');
  const result =
    path === '/api/mark'
      ? await vault.markPage(
          note,
          Number(body.page),
          Number(body.start),
          Number(body.end),
          body.mark as MarkOp,
          String(body.base ?? ''),
        )
      : await vault.setSummary(
          note,
          body.page === null || body.page === undefined
            ? null
            : Number(body.page),
          body.text as string,
          typeof body.base === 'string' ? body.base : undefined,
        );
  if (result.ok) {
    json(200, { text: result.text });
  } else {
    json(result.status, {
      error: result.error,
      ...(result.text !== undefined ? { text: result.text } : {}),
    });
  }
  return true;
}
