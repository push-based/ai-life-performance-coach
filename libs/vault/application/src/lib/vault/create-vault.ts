import { readNote, scanVault } from '../notes/scan.js';
import { guardPrivacySetting } from '../privacy/privacy-store.js';
import { searchNotes } from '../notes/search.js';
import { createClimbSlice } from './climb-slice.js';
import { createExpressionSlice } from './expression-slice.js';
import { createLearningSlice } from './learning-slice.js';
import { createNotesSlice } from './notes-slice.js';
import { createVaultRuntime } from './helpers.js';
import { createPlanningSlice } from './planning-slice.js';
import { createPresentationSlice } from './presentation-slice.js';
import { createReadingLibrarySlice } from './reading-library-slice.js';
import { createReadingSlice } from './reading-slice.js';
import type { Vault, VaultDeps, VaultOptions } from './types.js';
import { writeViewGraph } from './view-graph.js';

export function createVault(
  unguarded: VaultDeps,
  opts: VaultOptions = {},
): Vault {
  const deps = { ...unguarded, store: guardPrivacySetting(unguarded.store) };
  const rt = createVaultRuntime(deps, opts);
  const { store, frontmatter: parse } = deps;

  const vault: Vault = {
    root: rt.root,
    pathOf: rt.pathOf,
    viewGraph: () => writeViewGraph(vault, store, rt.now()),
    searchNotes: async (query, searchOpts) =>
      searchNotes(deps.rank, await scanVault(store, parse), query, searchOpts),
    notes: () => scanVault(store, parse),
    async note(path) {
      const rel = rt.pathOf(path);
      if (!rel) return null;
      return readNote(store, parse, rel);
    },
    ...createNotesSlice(rt),
    ...createExpressionSlice(rt),
    ...createPresentationSlice(rt),
    ...createLearningSlice(rt),
    ...createReadingLibrarySlice(rt),
    ...createReadingSlice(rt),
    ...createClimbSlice(rt),
    ...createPlanningSlice(rt),
  };
  return vault;
}
