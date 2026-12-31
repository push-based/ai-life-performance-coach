import { localDate } from '../climb/record-types.js';
import { scanVault } from '../notes/scan.js';
import { loadSessions } from '../notes/sessions.js';
import {
  listReading,
  planUpsertReading,
} from '../reading-library/reading-library.js';
import { buildReadingLibraryView } from '../reading-library/reading-library-view.js';
import { applyNoteWrites, type VaultRuntime } from './helpers.js';
import type { Vault } from './types.js';

export function createReadingLibrarySlice(
  rt: VaultRuntime,
): Pick<Vault, 'listReading' | 'upsertReading' | 'readingLibraryView'> {
  const { store, frontmatter: parse } = rt.deps;

  return {
    listReading: async (filter) =>
      listReading(
        await scanVault(store, parse),
        (await loadSessions(store)).sessions,
        filter,
      ),
    upsertReading: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        planUpsertReading(...(await rt.snapshot()), input, localDate(rt.now())),
        execute,
        versions,
      ),
    readingLibraryView: async () =>
      buildReadingLibraryView(
        await scanVault(store, parse),
        (await loadSessions(store)).sessions,
        rt.now(),
      ),
  };
}
