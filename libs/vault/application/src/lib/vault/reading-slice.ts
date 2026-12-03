import {
  applyMark,
  bookProgress,
  chapterSummaryOf,
  citations,
  editPageContent,
  pageSection,
  setChapterSummary,
  setPageSummary,
} from '@ai-coach/vault-domain';
import { conceptWithClimb } from '../climb/climb-view.js';
import { localDate } from '../climb/record-types.js';
import { loadTree, scanVault } from '../notes/scan.js';
import { searchPassages } from '../notes/search.js';
import { loadSessions } from '../notes/sessions.js';
import { executeConcept, planConcept } from '../reading/concept-plan.js';
import { executeConvert, planConvert } from '../reading/convert-plan.js';
import { listRaw } from '../reading/convert-units.js';
import { planMarkRead, planSummary } from '../reading/distill-writes.js';
import { markedPassages } from '../reading/marked-passages.js';
import { applyWrite, vaultPathOf, type VaultRuntime } from './helpers.js';
import type { Vault } from './types.js';

export function createReadingSlice(
  rt: VaultRuntime,
): Pick<
  Vault,
  | 'listRaw'
  | 'convertRaw'
  | 'readingProgress'
  | 'markedPassages'
  | 'markRead'
  | 'writeSummary'
  | 'pageText'
  | 'markPage'
  | 'setSummary'
  | 'findPassages'
  | 'createConcept'
> {
  const { store, frontmatter: parse } = rt.deps;

  return {
    async listRaw() {
      const [tree, notes] = await rt.snapshot();
      const cited = citations(notes);
      return listRaw(tree, notes).map((item) => ({
        ...item,
        ...(cited.get(item.note ?? '') ?? { notes: [], concepts: [] }),
      }));
    },
    async convertRaw(path, execute, opts) {
      const plan = await planConvert(
        await loadTree(store, parse),
        rt.loadPdf,
        vaultPathOf(path, store.separator),
        localDate(rt.now()),
        opts,
      );
      const { writes: _writes, ...shown } = plan;
      if (!execute || plan.errors.length || plan.collisions.length)
        return { ...shown, executed: false };
      await executeConvert(store, plan);
      return { ...shown, executed: true };
    },
    readingProgress: async () => bookProgress(await scanVault(store, parse)),
    markedPassages: async (target) =>
      markedPassages(
        await scanVault(store, parse),
        rt.pathOf(target) ?? target,
      ),
    markRead: async (book, date, execute) =>
      applyWrite(
        store,
        planMarkRead(
          ...(await rt.snapshot()),
          book,
          date ?? localDate(rt.now()),
        ),
        execute,
      ),
    async writeSummary(path, text, page, execute) {
      const rel = rt.pathOf(path) ?? path;
      return applyWrite(
        store,
        planSummary(...(await rt.snapshot()), rel, text, page),
        execute,
      );
    },
    async pageText(path, page) {
      const at = await rt.chapterAt(path);
      if (!at || !Number.isInteger(page) || page < 1) return null;
      const section = pageSection(at.content, page);
      return section
        ? {
            note: at.path,
            title: at.title,
            page,
            text: section.text,
            chapterSummary: chapterSummaryOf(at.content),
          }
        : null;
    },
    async markPage(path, page, start, end, op, base) {
      if (!['bold', 'highlight', 'clear'].includes(op))
        return { ok: false, status: 400, error: `unknown mark ${String(op)}` };
      if (
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end <= start
      )
        return { ok: false, status: 400, error: 'select some text first' };
      return rt.edit(path, (content) =>
        editPageContent(content, page, base, (text) =>
          applyMark(text, start, end, op),
        ),
      );
    },
    async setSummary(path, page, text, base) {
      if (typeof text !== 'string')
        return { ok: false, status: 400, error: 'the summary must be text' };
      return rt.edit(path, (content) =>
        page === null
          ? setChapterSummary(content, text)
          : setPageSummary(content, page, text, base),
      );
    },
    findPassages: async (query, opts) =>
      searchPassages(rt.deps.rank, await scanVault(store, parse), query, opts),
    async createConcept(input, execute) {
      const [tree, notes] = await rt.snapshot();
      const plan = planConcept(tree, notes, input, localDate(rt.now()));
      if (plan.content && plan.path)
        plan.content = conceptWithClimb(
          tree,
          plan.path,
          plan.content,
          notes,
          (await loadSessions(store)).sessions,
        );
      const { content: _content, ...shown } = plan;
      if (!execute || plan.errors.length || plan.collisions.length)
        return { ...shown, executed: false };
      await executeConcept(store, plan);
      return { ...shown, executed: true };
    },
  };
}
