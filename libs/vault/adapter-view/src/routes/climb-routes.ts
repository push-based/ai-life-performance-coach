import { randomUUID } from 'node:crypto';
import { posix } from 'node:path';
import {
  compareStructure,
  drawingErrors,
  drawingText,
} from '@ai-coach/vault-application';
import { type AssertionMark } from '@ai-coach/vault-domain';
import { drawingOf, type RouteContext } from '../http-helpers.js';

export async function handleClimbReadRoute(
  ctx: RouteContext,
): Promise<boolean> {
  const { path, url, vault, send, json } = ctx;
  if (path === '/climb.json') {
    json(200, {
      ...(await vault.climbView()),
      vaultName: posix.basename(vault.root.split('\\').join('/')),
    });
    return true;
  }
  if (path === '/structure.json') {
    const s = await vault.revealStructure(
      url.searchParams.get('topic') ?? url.searchParams.get('book') ?? '',
    );
    if (!s) {
      send(404, 'text/plain; charset=utf-8', 'Not found');
      return true;
    }
    const { title: _t, ...shown } = s;
    json(200, shown);
    return true;
  }
  if (path === '/sketch.png') {
    const png = await vault.sketch(url.searchParams.get('path') ?? '');
    if (png) send(200, 'image/png', png);
    else send(404, 'text/plain; charset=utf-8', 'Not found');
    return true;
  }
  return false;
}

export async function handleClimbWriteRoute(
  ctx: RouteContext,
  body: Record<string, unknown>,
  execute: boolean,
): Promise<boolean> {
  const { path, vault, clock, pending, json } = ctx;
  if (path === '/api/structure') {
    const d = drawingOf(body);
    const target =
      typeof body.topic === 'string' && body.topic.trim()
        ? { topic: body.topic }
        : { book: String(body.book ?? '') };
    const r = await vault.writeStructure(
      { ...target, groups: d.groups, builds_on: d.buildsOn },
      execute,
      (body.versions ?? undefined) as Record<string, string> | undefined,
    );
    json(r.errors.length ? 400 : 200, r);
    return true;
  }
  if (path === '/api/reveal') {
    const book = String(body.topic ?? body.book ?? '');
    const d = drawingOf(body);
    const thin = body.idk === true ? [] : drawingErrors(d);
    if (thin.length) {
      json(400, { error: thin[0] });
      return true;
    }
    const attemptedAt = clock().toISOString();
    const structure = await vault.revealStructure(book);
    if (!structure) {
      json(404, {
        error: `${book} has no structure note yet; draw the structure first`,
      });
      return true;
    }
    let revealedAt = clock().toISOString();
    if (!(Date.parse(attemptedAt) < Date.parse(revealedAt)))
      revealedAt = new Date(Date.parse(attemptedAt) + 1).toISOString();
    const id = randomUUID();
    pending.set(id, {
      book,
      structure: structure.path,
      drawing: drawingText(d, structure.title),
      idk: body.idk === true,
      attemptedAt,
      revealedAt,
    });
    const { title, kind: _k, ...shown } = structure;
    json(200, {
      id,
      attempted_at: attemptedAt,
      revealed_at: revealedAt,
      structure: shown,
      marks: compareStructure(
        d,
        {
          groups: structure.groups.map((g) => ({
            name: g.name,
            concepts: g.concepts.map((c) => c.path),
          })),
          buildsOn: structure.buildsOn,
        },
        title,
      ),
    });
    return true;
  }
  if (path === '/api/generate') {
    const p = pending.get(String(body.id ?? ''));
    if (!p) {
      json(404, {
        error: 'no drawing waiting for its marks; draw it and reveal again',
      });
      return true;
    }
    const marks = (Array.isArray(body.marks) ? body.marks : []).map((m) => {
      const r = (m ?? {}) as Record<string, unknown>;
      return {
        assertion: String(r.assertion ?? ''),
        mark: r.mark as AssertionMark,
        ...(typeof r.correction === 'string' && r.correction.trim()
          ? { correction: r.correction }
          : {}),
      };
    });
    const r = await vault.recordSession(
      {
        kind: 'generate',
        tier: 1,
        items: [
          {
            note: p.structure,
            challenge: `Draw the structure of ${p.book} from memory: its groups and what builds on what.`,
            answer: p.drawing,
            generate: {
              attempted_at: p.attemptedAt,
              revealed_at: p.revealedAt,
              idk: p.idk,
              marks,
            },
          },
        ],
      },
      execute,
    );
    if (r.executed) pending.delete(String(body.id));
    const { changes: _c, record, ...shown } = r;
    json(r.errors.length ? 400 : 200, {
      ...shown,
      session_id: record?.session_id ?? null,
    });
    return true;
  }
  if (path === '/api/sketch') {
    const png = Buffer.from(
      String(body.png ?? '').replace(/^data:image\/png;base64,/, ''),
      'base64',
    );
    const r = await vault.saveSketch(String(body.target ?? ''), png, execute);
    json(r.errors.length ? 400 : 200, r);
    return true;
  }
  return false;
}
