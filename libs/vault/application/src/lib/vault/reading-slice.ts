import {
  applyMark,
  bookProgress,
  chapterFootnotesOf,
  chapterSummaryOf,
  checkReadingIntegrity,
  citations,
  editPageContent,
  isInboxPdfPath,
  MAX_HANDWRITTEN_PDF_BYTES,
  pageSection,
  RAW_ROOT,
  setChapterSummary,
  setPageSummary,
} from '@ai-coach/vault-domain';
import {
  conceptsQuoting,
  emptyClimbPlan,
  put,
  refreshClimbs,
} from '../climb/climb-plan.js';
import { conceptWithClimb } from '../climb/climb-view.js';
import { localDate } from '../climb/record-types.js';
import { loadTree, scanVault } from '../notes/scan.js';
import { searchPassages } from '../notes/search.js';
import { loadSessions } from '../notes/sessions.js';
import { executeConcept, planConcept } from '../reading/concept-plan.js';
import { executeConvert, planConvert } from '../reading/convert-plan.js';
import { listRaw } from '../reading/convert-units.js';
import { planMarkRead, planSummary } from '../reading/distill-writes.js';
import {
  buildRawView,
  executeArchiveHandwritten,
  listInboxImages,
  planArchiveHandwritten,
  readInboxImage,
  readRawImage,
  saveInboxImage,
} from '../reading/handwritten-plan.js';
import {
  markedPassages,
  markedPassagesReport,
} from '../reading/marked-passages.js';
import { applyWrite, vaultPathOf, type VaultRuntime } from './helpers.js';
import type { Vault } from './types.js';

const ASSET_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

export function createReadingSlice(
  rt: VaultRuntime,
): Pick<
  Vault,
  | 'listRaw'
  | 'convertRaw'
  | 'readAsset'
  | 'listInboxImages'
  | 'readInboxImage'
  | 'archiveHandwrittenNote'
  | 'rawView'
  | 'readRawImage'
  | 'saveInboxImage'
  | 'readingProgress'
  | 'readingIntegrity'
  | 'markedPassages'
  | 'markedPassagesReport'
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
      const { writes: _writes, assetWrites: _assetWrites, ...shown } = plan;
      if (!execute || plan.errors.length || plan.collisions.length)
        return { ...shown, executed: false };
      await executeConvert(store, plan);
      return { ...shown, executed: true };
    },
    async readAsset(path) {
      const rel = vaultPathOf(path, store.separator);
      if (
        !rel.startsWith(`${RAW_ROOT}/`) ||
        rel
          .split('/')
          .some((seg) => !seg || seg === '..' || seg.startsWith('.'))
      )
        return null;
      const extMatch = rel.toLowerCase().match(/(\.[a-z0-9]+)$/);
      const contentType = extMatch ? ASSET_TYPES[extMatch[1]] : undefined;
      if (!contentType) return null;
      if (!(await store.exists(rel)) || (await store.isDir(rel))) return null;
      try {
        return { bytes: await store.readBytes(rel), contentType };
      } catch {
        return null;
      }
    },
    async listInboxImages() {
      const tree = await loadTree(store, parse);
      return listInboxImages(tree, store, rt.deps.renderPdfPages);
    },
    async readInboxImage(path, maxBytesOrOpts) {
      return readInboxImage(
        store,
        vaultPathOf(path, store.separator),
        maxBytesOrOpts,
        rt.deps.renderPdfPages,
      );
    },
    async archiveHandwrittenNote(input, execute) {
      const [tree, notes] = await rt.snapshot();
      const normalized = {
        ...input,
        pages: input.pages.map((p) => vaultPathOf(p, store.separator)),
        distilled: input.distilled?.map((d) => vaultPathOf(d, store.separator)),
      };
      const pdfPageCounts = new Map<string, number>();
      const pdfErrors = new Map<string, string>();
      for (const pagePath of normalized.pages) {
        if (!isInboxPdfPath(pagePath) || !tree.exists(pagePath)) continue;
        if (pdfPageCounts.has(pagePath) || pdfErrors.has(pagePath)) continue;
        if (!rt.deps.renderPdfPages) {
          pdfErrors.set(
            pagePath,
            `PDF rasterization is not configured for ${pagePath}`,
          );
          continue;
        }
        try {
          if (store.fileSize) {
            const size = await store.fileSize(pagePath);
            if (size > MAX_HANDWRITTEN_PDF_BYTES) {
              pdfErrors.set(
                pagePath,
                `${pagePath} is ${size} bytes, exceeding the ${MAX_HANDWRITTEN_PDF_BYTES}-byte PDF limit`,
              );
              continue;
            }
          }
          const pdfBytes = await store.readBytes(pagePath);
          if (pdfBytes.byteLength > MAX_HANDWRITTEN_PDF_BYTES) {
            pdfErrors.set(
              pagePath,
              `${pagePath} is ${pdfBytes.byteLength} bytes, exceeding the ${MAX_HANDWRITTEN_PDF_BYTES}-byte PDF limit`,
            );
            continue;
          }
          const info = await rt.deps.renderPdfPages(pdfBytes, {
            countOnly: true,
          });
          if (info.pageCount < 1) {
            pdfErrors.set(pagePath, `${pagePath} contains no pages`);
          } else {
            pdfPageCounts.set(pagePath, info.pageCount);
          }
        } catch (err) {
          pdfErrors.set(
            pagePath,
            `failed to inspect PDF ${pagePath}: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }
      const plan = planArchiveHandwritten(
        tree,
        notes,
        normalized,
        pdfPageCounts,
        pdfErrors,
      );
      if (!execute || plan.errors.length || plan.collisions.length) {
        return { ...plan, executed: false };
      }
      await executeArchiveHandwritten(store, plan, rt.deps.renderPdfPages);
      return { ...plan, executed: true };
    },
    async rawView() {
      const [tree, notes] = await rt.snapshot();
      return buildRawView(tree, notes, store, rt.deps.renderPdfPages);
    },
    async readRawImage(path, page) {
      return readRawImage(
        store,
        vaultPathOf(path, store.separator),
        page,
        rt.deps.renderPdfPages,
      );
    },
    async saveInboxImage(filename, bytes, maxBytes) {
      return saveInboxImage(
        store,
        filename,
        bytes,
        maxBytes,
        rt.deps.renderPdfPages,
      );
    },
    readingProgress: async () => bookProgress(await scanVault(store, parse)),
    readingIntegrity: async () =>
      checkReadingIntegrity(await scanVault(store, parse)),
    markedPassages: async (target) =>
      markedPassages(
        await scanVault(store, parse),
        rt.pathOf(target) ?? target,
      ),
    markedPassagesReport: async (target) =>
      markedPassagesReport(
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
      const [tree, notes] = await rt.snapshot();
      const plan = planSummary(tree, notes, rel, text, page);
      const outcome = await applyWrite(store, plan, execute);
      if (
        page !== undefined ||
        plan.errors.length ||
        !plan.path ||
        plan.content === null
      ) {
        return { ...outcome, climbs: [] };
      }
      const climbPlan = emptyClimbPlan();
      put(tree, climbPlan, plan.path, plan.content);
      refreshClimbs(
        tree,
        notes,
        (await loadSessions(store)).sessions,
        climbPlan,
        conceptsQuoting(notes, rel),
      );
      if (execute && outcome.executed) {
        for (const [notePath, content] of Object.entries(climbPlan.writes)) {
          if (notePath === plan.path) continue;
          await store.writeText(notePath, content);
        }
      }
      return { ...outcome, climbs: climbPlan.climbs };
    },
    async pageText(path, page) {
      const at = await rt.chapterAt(path);
      if (!at || !Number.isInteger(page) || page < 1) return null;
      const section = pageSection(at.content, page);
      if (!section) return null;
      const allFootnotes = chapterFootnotesOf(at.content);
      const footnotes: Record<string, string> = {};
      for (const m of section.text.matchAll(/\[\^([A-Za-z0-9_-]+)\]/g)) {
        const id = m[1];
        if (id in allFootnotes) footnotes[id] = allFootnotes[id];
      }
      return {
        note: at.path,
        title: at.title,
        page,
        text: section.text,
        chapterSummary: chapterSummaryOf(at.content),
        ...(Object.keys(footnotes).length ? { footnotes } : {}),
      };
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
