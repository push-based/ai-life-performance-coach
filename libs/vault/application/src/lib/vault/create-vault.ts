import { writeViewGraph } from './view-graph.js';
import { readNote, scanVault } from '../scan/scan.js';
import { searchNotes } from '../search/search.js';
import { createVaultRuntime } from './helpers.js';
import { createSessionsSlice } from './sessions-slice.js';
import { createFilingSlice } from './filing-slice.js';
import { createPlanningSlice } from './planning-slice.js';
import { createClimbSlice } from './climb-slice.js';
import type { Vault, VaultDeps, VaultOptions } from './types.js';

export function createVault(deps: VaultDeps, opts: VaultOptions = {}): Vault {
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
    ...createSessionsSlice(rt),
    ...createFilingSlice(rt),
    ...createPlanningSlice(rt),
    ...createClimbSlice(rt),
  };
  return vault;
}
