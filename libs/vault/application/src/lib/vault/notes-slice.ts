import { editNote } from '../notes/edit-note.js';
import { planInit } from '../notes/filing-init.js';
import {
  planArchiveProject,
  planCapture,
  planFileNote,
} from '../notes/filing-notes.js';
import { loadTree } from '../notes/scan.js';
import { setFrontmatter } from '../shared/frontmatter.js';
import { applyFiling, applyNoteWrites, type VaultRuntime } from './helpers.js';
import type { Vault } from './types.js';

export function createNotesSlice(
  rt: VaultRuntime,
): Pick<
  Vault,
  | 'initVault'
  | 'capture'
  | 'fileNote'
  | 'archiveProject'
  | 'setFrontmatter'
  | 'editNote'
> {
  const { store, frontmatter: parse } = rt.deps;

  return {
    initVault: async (execute, opts) =>
      applyFiling(store, planInit(await loadTree(store, parse), opts), execute),
    capture: async (title, body, execute, folder) =>
      applyFiling(
        store,
        planCapture(await loadTree(store, parse), title, body, folder),
        execute,
      ),
    async fileNote(path, toFolder, execute) {
      const rel = rt.pathOf(path) ?? path;
      return applyFiling(
        store,
        planFileNote(...(await rt.snapshot()), rel, toFolder),
        execute,
      );
    },
    async archiveProject(project, execute, opts) {
      const [tree, notes] = await rt.snapshot();
      return applyFiling(
        store,
        planArchiveProject(tree, project, notes, opts),
        execute,
      );
    },
    setFrontmatter: async (note, set, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        setFrontmatter(...(await rt.snapshot()), note, set),
        execute,
        versions,
      ),
    editNote: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        editNote(...(await rt.snapshot()), input),
        execute,
        versions,
      ),
  };
}
