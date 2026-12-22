import type { NoteStore } from '../ports/note-store.js';

export type Digest = (text: string) => string;

export interface NoteMove {
  from: string;
  to: string;
  dir: boolean;
}

export interface NoteWrites {
  errors: string[];
  originals: Record<string, string>;
  writes: Record<string, string>;
  created: string[];
  moves?: NoteMove[];
}

export const versionOf = (text: string, digest: Digest) =>
  digest(text).slice(0, 12);

export const versionsOf = (originals: Record<string, string>, digest: Digest) =>
  Object.fromEntries(
    Object.entries(originals).map(([k, v]) => [k, versionOf(v, digest)]),
  );

export function normalizeVersionKey(key: string): string {
  let s = key.trim();
  for (;;) {
    if (s.length >= 4 && s.startsWith('\\"') && s.endsWith('\\"')) {
      s = s.slice(2, -2).trim();
    } else if (
      s.length >= 2 &&
      ((s.startsWith('"') && s.endsWith('"')) ||
        (s.startsWith("'") && s.endsWith("'")))
    ) {
      s = s.slice(1, -1).trim();
    } else {
      break;
    }
  }
  return s;
}

export function normalizeVersions(
  versions:
    Record<string, string> | ReadonlyArray<{ path: string; version: string }>,
): Record<string, string> {
  const entries = Array.isArray(versions)
    ? versions.map((v): [string, string] => [v.path, v.version])
    : Object.entries(versions);
  const out: Record<string, string> = {};
  for (const [k, v] of entries) {
    out[normalizeVersionKey(k)] = v;
  }
  return out;
}

export function staleNotes(
  w: Pick<NoteWrites, 'originals' | 'writes'>,
  expected: Record<string, string>,
  digest: Digest,
): string[] {
  const normalized = normalizeVersions(expected);
  const receivedKeys = Object.keys(expected);
  const received = receivedKeys.length
    ? ` (received keys: ${receivedKeys.map((k) => JSON.stringify(k)).join(', ')})`
    : '';
  const out: string[] = [];
  for (const note of Object.keys(w.writes)) {
    const was = w.originals[note];
    if (was === undefined) continue;
    if (!(note in normalized))
      out.push(`${note} was not in the preview${received}; preview again`);
    else if (normalized[note] !== versionOf(was, digest))
      out.push(`${note} changed since the preview; preview again`);
  }
  return out;
}

export async function executeWrites(
  store: NoteStore,
  w: NoteWrites,
): Promise<void> {
  if (w.errors.length) throw new Error('refusing to apply a plan with errors');
  for (const [note, text] of Object.entries(w.originals)) {
    if ((await store.readText(note)) !== text)
      throw new Error(`${note} changed since the preview`);
  }
  for (const note of w.created)
    if (await store.exists(note))
      throw new Error(`${note} appeared since the preview`);
  for (const m of w.moves ?? [])
    if (await store.exists(m.to))
      throw new Error(`${m.to} appeared since the preview`);
  for (const [note, text] of Object.entries(w.writes))
    await store.writeText(note, text, { create: w.created.includes(note) });
  for (const m of w.moves ?? []) {
    if (m.dir) await store.moveDir(m.from, m.to);
    else await store.moveFile(m.from, m.to);
  }
}
