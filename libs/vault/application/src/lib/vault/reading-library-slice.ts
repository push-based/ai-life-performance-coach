import { localDate } from '../climb/record-types.js';
import { loadSessions } from '../notes/sessions.js';
import { planImportReading } from '../reading-library/reading-import.js';
import {
  listReading,
  planUpsertReading,
} from '../reading-library/reading-library.js';
import {
  analyticsFromReadingItems,
  buildReadingLibraryView,
} from '../reading-library/reading-library-view.js';
import { planReadingOperationalUpdate } from '../reading-library/reading-update.js';
import { versionOf } from '../shared/writes.js';
import {
  applyNoteWrites,
  type VaultRuntime,
  writeProblems,
} from './helpers.js';
import type { Vault } from './types.js';

export function createReadingLibrarySlice(
  rt: VaultRuntime,
): Pick<
  Vault,
  | 'listReading'
  | 'upsertReading'
  | 'readingLibraryView'
  | 'importReading'
  | 'readingAnalytics'
  | 'updateReadingItem'
> {
  const { store, frontmatter: parse, digest } = rt.deps;

  return {
    listReading: async (filter) => {
      const [[tree, notes], { sessions }] = await Promise.all([
        rt.snapshot(),
        loadSessions(store),
      ]);
      return listReading(notes, sessions, filter, { tree, digest });
    },
    upsertReading: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        planUpsertReading(...(await rt.snapshot()), input, localDate(rt.now())),
        execute,
        versions,
      ),
    readingLibraryView: async () => {
      const [[tree, notes], { sessions }] = await Promise.all([
        rt.snapshot(),
        loadSessions(store),
      ]);
      return buildReadingLibraryView(notes, sessions, rt.now(), {
        tree,
        digest,
      });
    },
    importReading: async (input, execute, versions) =>
      applyNoteWrites(
        rt.deps,
        planImportReading(...(await rt.snapshot()), input, localDate(rt.now())),
        execute,
        versions,
      ),
    readingAnalytics: async (year) => {
      const [[tree, notes], { sessions }] = await Promise.all([
        rt.snapshot(),
        loadSessions(store),
      ]);
      const items = listReading(notes, sessions, {}, { tree, digest });
      return analyticsFromReadingItems(items, year);
    },
    updateReadingItem: async (path, version, patch) => {
      const rel = rt.pathOf(path);
      if (!rel) {
        return {
          ok: false,
          status: 404,
          error: `${path} is not a reading item note`,
        };
      }
      const [[tree, notes], { sessions }] = await Promise.all([
        rt.snapshot(),
        loadSessions(store),
      ]);
      const note = notes.find((n) => n.path === rel);
      if (!note || !note.readingItem) {
        return {
          ok: false,
          status: 404,
          error: `${path} is not a reading item note`,
        };
      }

      const original = tree.text(note.path);
      const currentVersion = versionOf(original, digest);
      if (!version || currentVersion !== version) {
        const latest = listReading(notes, sessions, {}, { tree, digest }).find(
          (item) => item.path === note.path,
        );
        return {
          ok: false,
          status: 409,
          error: 'reading item changed since last read; reload latest version',
          latest,
        };
      }

      const plan = planReadingOperationalUpdate(
        tree,
        notes,
        note.path,
        patch,
        localDate(rt.now()),
      );
      if (plan.errors.length) {
        return {
          ok: false,
          status: 400,
          error: plan.errors.join('; '),
        };
      }

      if (!plan.changed) {
        const view = buildReadingLibraryView(notes, sessions, rt.now(), {
          tree,
          digest,
        });
        const item = view.items.find((entry) => entry.path === note.path);
        if (!item) {
          return {
            ok: false,
            status: 404,
            error: `${path} is not a reading item note`,
          };
        }
        return { ok: true, item, analytics: view.analytics };
      }

      const problems = writeProblems(plan, parse);
      if (problems.length) {
        return {
          ok: false,
          status: 400,
          error: problems.join('; '),
        };
      }

      let currentDiskText: string;
      try {
        currentDiskText = await store.readText(note.path);
      } catch {
        return {
          ok: false,
          status: 404,
          error: 'Reading note no longer exists on disk',
        };
      }

      if (currentDiskText !== original) {
        const [freshTree, freshNotes] = await rt.snapshot();
        const latest = listReading(
          freshNotes,
          sessions,
          {},
          { tree: freshTree, digest },
        ).find((item) => item.path === note.path);
        return {
          ok: false,
          status: 409,
          error: 'reading item changed while saving; reload latest version',
          latest,
        };
      }

      await store.writeText(note.path, plan.writes[note.path]);
      const [nextTree, nextNotes] = await rt.snapshot();
      const view = buildReadingLibraryView(nextNotes, sessions, rt.now(), {
        tree: nextTree,
        digest,
      });
      const item = view.items.find((entry) => entry.path === note.path);
      if (!item) {
        return {
          ok: false,
          status: 404,
          error: `${path} is not a reading item note`,
        };
      }
      return { ok: true, item, analytics: view.analytics };
    },
  };
}
