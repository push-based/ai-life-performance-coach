import { posix } from '@ai-coach/util-path';
import { scanVault } from '../scan/scan.js';
import { loadSessions } from '../scan/sessions.js';
import { localDate } from '../record/index.js';
import {
  addReadingNotes,
  climbs,
  climbView,
  extendConcept,
  listTopics,
  planSketch,
  rebuildClimbs,
  revealStructure,
  saveGuideline,
  SKETCHES_FOLDER,
  writeStructure,
} from '../climb-writes/index.js';
import type { Vault } from './types.js';
import { applyNoteWrites, type VaultRuntime } from './helpers.js';

export function createClimbSlice(
  rt: VaultRuntime,
): Pick<
  Vault,
  | 'climb'
  | 'rebuildClimb'
  | 'addReadingNotes'
  | 'writeStructure'
  | 'saveGuideline'
  | 'extendConcept'
  | 'listTopics'
  | 'climbView'
  | 'revealStructure'
  | 'saveSketch'
  | 'sketch'
> {
  const { store, frontmatter: parse } = rt.deps;

  return {
    async climb(note) {
      return climbs(
        await scanVault(store, parse),
        (await loadSessions(store)).sessions,
        note,
      );
    },
    rebuildClimb: async (execute, versions) =>
      applyNoteWrites(
        rt.deps,
        rebuildClimbs(
          ...(await rt.snapshot()),
          (await loadSessions(store)).sessions,
        ),
        execute,
        versions,
      ),
    addReadingNotes: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        addReadingNotes(
          ...(await rt.snapshot()),
          (await loadSessions(store)).sessions,
          input,
          localDate(rt.now()),
        ),
        execute,
        versions,
      ),
    writeStructure: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        writeStructure(
          ...(await rt.snapshot()),
          (await loadSessions(store)).sessions,
          input,
          localDate(rt.now()),
        ),
        execute,
        versions,
      ),
    saveGuideline: async (input, execute) =>
      applyNoteWrites(
        rt.deps,
        saveGuideline(
          ...(await rt.snapshot()),
          (await loadSessions(store)).sessions,
          input,
        ),
        execute,
      ),
    async climbView() {
      const files = (await store.list(SKETCHES_FOLDER))
        .map((e) => e.name)
        .filter((f) => f.endsWith('.png'))
        .sort()
        .map((f) => posix.join(SKETCHES_FOLDER, f));
      return climbView(
        await scanVault(store, parse),
        (await loadSessions(store)).sessions,
        files,
      );
    },
    revealStructure: async (book) =>
      revealStructure(await scanVault(store, parse), book),
    listTopics: async () => listTopics(await scanVault(store, parse)),
    extendConcept: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        extendConcept(
          ...(await rt.snapshot()),
          (await loadSessions(store)).sessions,
          input,
        ),
        execute,
        versions,
      ),
    async saveSketch(target, png, execute) {
      const plan = planSketch(
        ...(await rt.snapshot()),
        target,
        png,
        localDate(rt.now()),
      );
      if (!execute || plan.errors.length || !plan.path)
        return { ...plan, executed: false };
      await store.writeBytes(plan.path, png, { create: true });
      return { ...plan, executed: true };
    },
    async sketch(path) {
      const rel = posix.normalize(String(path).replace(/^\/+/, ''));
      if (
        !rel.startsWith(`${SKETCHES_FOLDER}/`) ||
        !rel.endsWith('.png') ||
        rel.includes('..') ||
        posix.dirname(rel) !== SKETCHES_FOLDER
      )
        return null;
      try {
        return await store.readBytes(rel);
      } catch {
        return null;
      }
    },
  };
}
