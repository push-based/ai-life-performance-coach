import { posix } from '@askesis/util-path';
import {
  checkNoteWrite,
  ASKESIS_ROOT,
  type EditResult,
  histories,
  historyOf,
  type InvalidSession,
  type NoteHistory,
  type VaultNote,
  VaultTree,
} from '@askesis/vault-domain';
import { executeFiling } from '../notes/filing-execute.js';
import type { FilingPlan } from '../notes/filing-types.js';
import {
  readNote,
  scanVault,
  snapshot as loadSnapshot,
} from '../notes/scan.js';
import { loadSessions } from '../notes/sessions.js';
import type { NoteStore } from '../ports/note-store.js';
import type { PdfLoader } from '../reading/convert-plan.js';
import { executeWrite, type WritePlan } from '../reading/distill-writes.js';
import {
  executeWrites,
  type NoteWrites,
  staleNotes,
  versionsOf,
} from '../shared/writes.js';
import type {
  FilingResult,
  NoteWithHistory,
  PublicEdit,
  VaultDeps,
  VaultOptions,
  Versions,
  WriteOutcome,
  WriteResult,
} from './types.js';

export function vaultPathOf(path: string, separator = '/'): string {
  return posix.normalize(path.split(separator).join('/').replace(/^\/+/, ''));
}

export function notePathOf(path: string, separator = '/'): string | null {
  const rel = vaultPathOf(path, separator);
  if (!rel.endsWith('.md') || rel.startsWith('..') || /^[A-Za-z]:/.test(rel))
    return null;
  const parts = rel.split('/');
  if (parts.some((p) => p.startsWith('.')) || parts[0] === ASKESIS_ROOT)
    return null;
  return rel;
}

export const PREVIEW_NOTICE =
  'PREVIEW ONLY: nothing was written. Show the user this preview, then call again with execute: true and these versions to apply it.';

export function writeProblems(
  plan: Pick<NoteWrites, 'originals' | 'writes'>,
  parse: VaultDeps['frontmatter'],
): string[] {
  return Object.entries(plan.writes).flatMap(([path, after]) =>
    checkNoteWrite(path, plan.originals[path] ?? null, after, parse),
  );
}

export async function applyNoteWrites<
  T extends NoteWrites & { warnings: string[] },
>(
  {
    store,
    digest,
    frontmatter,
  }: Pick<VaultDeps, 'store' | 'digest' | 'frontmatter'>,
  plan: T,
  execute: boolean,
  versions?: Versions,
): Promise<WriteOutcome<T>> {
  const { originals: _o, writes: _w, created: _c, ...rest } = plan;
  const problems = plan.errors.length ? [] : writeProblems(plan, frontmatter);
  const shown = {
    ...rest,
    errors: [...plan.errors, ...problems],
    versions: versionsOf(
      Object.fromEntries(
        Object.keys(plan.writes)
          .filter((k) => k in plan.originals)
          .map((k) => [k, plan.originals[k]]),
      ),
      digest,
    ),
  };
  if (shown.errors.length) return { ...shown, executed: false };
  if (!execute)
    return Object.keys(plan.writes).length || (plan.moves?.length ?? 0) > 0
      ? { ...shown, executed: false, notice: PREVIEW_NOTICE }
      : { ...shown, executed: false };
  if (versions) {
    const stale = staleNotes(plan, versions, digest);
    if (stale.length) return { ...shown, errors: stale, executed: false };
  } else {
    shown.warnings = [
      ...plan.warnings,
      'written without versions: a change made since the preview was not checked',
    ];
  }
  await executeWrites(store, plan);
  return { ...shown, executed: true };
}

export async function applyWrite(
  store: NoteStore,
  plan: WritePlan,
  execute: boolean,
): Promise<WriteResult> {
  const { content: _content, before: _before, ...shown } = plan;
  if (!execute || plan.errors.length) return { ...shown, executed: false };
  await executeWrite(store, plan);
  return { ...shown, executed: true };
}

export async function applyFiling(
  store: NoteStore,
  plan: FilingPlan,
  execute: boolean,
): Promise<FilingResult> {
  const { contents: _contents, ...shown } = plan;
  if (!execute || plan.errors.length || plan.collisions.length)
    return { ...shown, executed: false };
  await executeFiling(store, plan);
  return { ...shown, executed: true };
}

export interface VaultRuntime {
  deps: VaultDeps;
  root: string;
  pathOf: (path: string) => string | null;
  now: () => Date;
  newSessionId: (at: Date) => string;
  newCoachId: () => string;
  snapshot: () => Promise<[VaultTree, VaultNote[]]>;
  loadPdf: PdfLoader;
  notesWithHistory: () => Promise<{
    notes: NoteWithHistory[];
    invalidSessions: InvalidSession[];
    map: Map<string, NoteHistory>;
  }>;
  chapterAt: (
    path: string,
  ) => Promise<{ path: string; title: string; content: string } | null>;
  edit: (
    path: string,
    change: (content: string) => EditResult,
  ) => Promise<PublicEdit>;
}

export function createVaultRuntime(
  deps: VaultDeps,
  opts: VaultOptions = {},
): VaultRuntime {
  const { store, frontmatter: parse, randomHex } = deps;
  const pathOf = (path: string) => notePathOf(path, store.separator);
  const now = opts.now ?? (() => new Date());
  const newSessionId =
    opts.newSessionId ??
    ((at: Date) =>
      `s-${at.toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}-${randomHex(2)}`);
  const newCoachId = opts.newCoachId ?? (() => `c-${randomHex(5)}`);
  const snapshot = () => loadSnapshot(store, parse);
  const loadPdf: PdfLoader = async (path) =>
    deps.readPdf(await store.readBytes(path));

  async function notesWithHistory() {
    const [notes, { sessions, invalid }] = await Promise.all([
      scanVault(store, parse),
      loadSessions(store),
    ]);
    const map = histories(sessions);
    return {
      notes: notes.map((n) => ({ ...n, history: historyOf(map, n.coachId) })),
      invalidSessions: invalid,
      map,
    };
  }

  async function chapterAt(path: string) {
    const rel = pathOf(path);
    const note = rel ? await readNote(store, parse, rel) : null;
    if (!rel || !note || note.rawRole !== 'chapter') return null;
    return {
      path: rel,
      title: note.title,
      content: await store.readText(rel),
    };
  }

  async function edit(
    path: string,
    change: (content: string) => EditResult,
  ): Promise<PublicEdit> {
    const at = await chapterAt(path);
    if (!at)
      return {
        ok: false,
        status: 404,
        error: `${path} is not a chapter of a converted book`,
      };
    const r = change(at.content);
    if (!r.ok) return r;
    if ((await store.readText(at.path)) !== at.content)
      return {
        ok: false,
        status: 409,
        error: 'the note changed while saving; try again',
      };
    await store.writeText(at.path, r.content);
    return { ok: true, text: r.text };
  }

  return {
    deps,
    root: store.root,
    pathOf,
    now,
    newSessionId,
    newCoachId,
    snapshot,
    loadPdf,
    notesWithHistory,
    chapterAt,
    edit,
  };
}
