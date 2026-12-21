import { expandTasksQueries, type Vault } from '@ai-coach/vault-application';
import type { RouteContext } from '../http-helpers.js';

export interface BookPage {
  note: string;
  title: string;
  page: number;
  text: string;
  chapterSummary: string | null;
  footnotes?: Record<string, string>;
}

export async function bookPage(
  vault: Vault,
  path: string,
  page: number,
): Promise<BookPage | null> {
  return vault.pageText(path, page);
}

export interface NoteBody {
  note: string;
  title: string;
  text: string;
}

export async function noteBody(
  vault: Vault,
  path: string,
): Promise<NoteBody | null> {
  const note = await vault.note(path);
  if (!note) return null;
  const text = note.body.includes('```tasks')
    ? expandTasksQueries(note.path, note.body, await vault.notes())
    : note.body;
  return { note: note.path, title: note.title, text };
}

export async function handleGraphReadRoute(
  ctx: RouteContext,
): Promise<boolean> {
  const { path, url, vault, send, json } = ctx;
  if (path === '/graph.json') {
    json(200, await vault.viewGraph());
    return true;
  }
  if (path === '/note.json') {
    const note = await noteBody(vault, url.searchParams.get('note') ?? '');
    if (note) json(200, note);
    else send(404, 'text/plain; charset=utf-8', 'Not found');
    return true;
  }
  if (path === '/page.json') {
    const page = await bookPage(
      vault,
      url.searchParams.get('note') ?? '',
      Number(url.searchParams.get('page')),
    );
    if (page) json(200, page);
    else send(404, 'text/plain; charset=utf-8', 'Not found');
    return true;
  }
  if (path === '/vault-asset') {
    const asset = await vault.readAsset(url.searchParams.get('path') ?? '');
    if (asset) send(200, asset.contentType, asset.bytes);
    else send(404, 'text/plain; charset=utf-8', 'Not found');
    return true;
  }
  return false;
}
