import { loadTree, scanVault } from '../scan/scan.js';
import { loadSessions } from '../scan/sessions.js';
import { localDate } from '../record/index.js';
import {
  planArchiveProject,
  planCapture,
  planFileNote,
  planInit,
} from '../filing/index.js';
import { executeConvert, listRaw, planConvert } from '../convert/index.js';
import { executeConcept, planConcept } from '../concept/index.js';
import {
  applyMark,
  bookProgress,
  chapterSummaryOf,
  citations,
  editPageContent,
  pageSection,
  planMarkRead,
  planSummary,
  setChapterSummary,
  setPageSummary,
} from '../distill/index.js';
import { searchPassages } from '../search/search.js';
import { markedPassages } from '../concept/marked-passages.js';
import { conceptWithClimb } from '../climb-writes/index.js';
import type { Vault } from './types.js';
import {
  applyFiling,
  applyWrite,
  vaultPathOf,
  type VaultRuntime,
} from './helpers.js';

export function createFilingSlice(
  rt: VaultRuntime,
): Pick<
  Vault,
  | 'initVault'
  | 'capture'
  | 'fileNote'
  | 'archiveProject'
  | 'listRaw'
  | 'convertRaw'
  | 'findPassages'
  | 'createConcept'
  | 'readingProgress'
  | 'markedPassages'
  | 'markRead'
  | 'writeSummary'
  | 'pageText'
  | 'markPage'
  | 'setSummary'
> {
  const { store, frontmatter: parse } = rt.deps;

  return {
    initVault: async (execute, opts) =>
      applyFiling(store, planInit(await loadTree(store, parse), opts), execute),
    capture: async (title, body, execute) =>
      applyFiling(
        store,
        planCapture(await loadTree(store, parse), title, body),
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
