import { posix } from '@ai-coach/util-path';
import {
  chapterProgress,
  declaresKey,
  insertKey,
  READ_KEY,
  setChapterSummary,
  setPageSummary,
  type VaultNote,
  VaultTree,
} from '@ai-coach/vault-domain';
import type { NoteStore } from '../ports/note-store.js';

export interface WritePlan {
  path: string | null;
  errors: string[];
  change: string | null;
  content: string | null;
  before: string | null;
}

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

export function planMarkRead(
  tree: VaultTree,
  notes: VaultNote[],
  book: string,
  date: string,
): WritePlan {
  const fail = (e: string): WritePlan => ({
    path: null,
    errors: [e],
    change: null,
    content: null,
    before: null,
  });
  const index = notes.find(
    (n) =>
      n.rawRole === 'index' &&
      (n.path === book || posix.dirname(n.path) === book.replace(/\/+$/, '')),
  );
  if (!index)
    return fail(
      `no converted book at ${book}; give its text.md or its work folder`,
    );
  if (!isDate(date)) return fail(`date ${date} is not YYYY-MM-DD`);
  const content = tree.text(index.path);
  if (declaresKey(content, READ_KEY))
    return fail(
      `${index.path} is already marked read on ${String(index.frontmatter[READ_KEY])}`,
    );
  return {
    path: index.path,
    errors: [],
    change: `add ${READ_KEY}: "${date}" to ${index.path}`,
    content: insertKey(content, READ_KEY, date),
    before: content,
  };
}

export function planSummary(
  tree: VaultTree,
  notes: VaultNote[],
  path: string,
  text: string,
  page?: number,
): WritePlan {
  const fail = (e: string): WritePlan => ({
    path: null,
    errors: [e],
    change: null,
    content: null,
    before: null,
  });
  const note = notes.find((n) => n.path === path);
  if (!note || note.rawRole !== 'chapter')
    return fail(`${path} is not a chapter of a converted book`);
  if (!text.trim()) return fail('the summary is empty');
  const content = tree.text(path);
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const progress = chapterProgress(note);
  if (page === undefined) {
    const res = setChapterSummary(content, text);
    if (!res.ok) return fail(res.error);
    const next =
      eol === '\r\n' ? res.content.replace(/\r?\n/g, '\r\n') : res.content;
    return {
      path,
      errors: [],
      change: progress.summary
        ? `update the chapter summary in ${path}`
        : `add the chapter summary to ${path}`,
      content: next,
      before: content,
    };
  }
  const at = progress.pages.find((p) => p.page === page);
  if (!at) return fail(`${path} has no page ${page}`);
  const res = setPageSummary(content, page, text);
  if (!res.ok) return fail(res.error);
  const next =
    eol === '\r\n' ? res.content.replace(/\r?\n/g, '\r\n') : res.content;
  return {
    path,
    errors: [],
    change: at.summary
      ? `update the summary on page ${page} of ${path}`
      : `add a summary to page ${page} of ${path}`,
    content: next,
    before: content,
  };
}

export async function executeWrite(
  store: NoteStore,
  plan: WritePlan,
): Promise<void> {
  if (plan.errors.length || !plan.path || plan.content === null)
    throw new Error('refusing to write a plan with errors');
  if ((await store.readText(plan.path)) !== plan.before)
    throw new Error(`${plan.path} changed since the preview; run it again`);
  await store.writeText(plan.path, plan.content);
}
