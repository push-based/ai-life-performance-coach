import { localDate } from '../climb/record-types.js';
import { scanVault } from '../notes/scan.js';
import {
  exportPresentationSlides,
  listPresentations,
  planCreatePresentation,
  planUpsertSlide,
} from '../presentation/presentation-plan.js';
import { applyNoteWrites, type VaultRuntime } from './helpers.js';
import type { Vault } from './types.js';

export function createPresentationSlice(
  rt: VaultRuntime,
): Pick<
  Vault,
  | 'listPresentations'
  | 'createPresentation'
  | 'upsertSlide'
  | 'exportPresentationSlides'
> {
  const { store, frontmatter: parse } = rt.deps;

  return {
    listPresentations: async () =>
      listPresentations(await scanVault(store, parse)),
    createPresentation: async (input, execute) =>
      applyNoteWrites(
        rt.deps,
        planCreatePresentation(
          ...(await rt.snapshot()),
          input,
          localDate(rt.now()),
        ),
        execute,
      ),
    upsertSlide: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        planUpsertSlide(...(await rt.snapshot()), input, localDate(rt.now())),
        execute,
        versions,
      ),
    exportPresentationSlides: async (presentation) =>
      exportPresentationSlides(await scanVault(store, parse), presentation),
  };
}
