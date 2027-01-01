import { posix } from '@askesis/util-path';
import {
  classify,
  HANDWRITTEN_ROOT,
  RAW_ASSETS,
  RAW_ROOT,
  type VaultNote,
  VaultTree,
} from '@askesis/vault-domain';

export const MAX_UNIT_CHARS = 20_000;
export const CONVERTIBLE = /\.(pdf|epub)$/i;

const NOT_A_CHAPTER =
  /^(cover|title page|half title|dedication|epigraph|(table of )?contents|copyright|acknowledg\w*|about the author|also by|praise for|notes|endnotes|index|bibliography)\b/i;

export interface RawItem {
  path: string;
  kind: string | null;
  author: string | null;
  work: string | null;
  note: string | null;
  convertible: boolean;
}

export function listRaw(tree: VaultTree, notes: VaultNote[]): RawItem[] {
  const files: string[] = [];
  function walk(rel: string): void {
    for (const e of tree.entries(rel)) {
      if (e.name.startsWith('.')) continue;
      const child = posix.join(rel, e.name);
      if (child === HANDWRITTEN_ROOT) continue;
      if (e.isDirectory()) walk(child);
      else if (e.isFile()) files.push(child);
    }
  }
  walk(RAW_ROOT);
  const indexFor = new Map(
    notes
      .filter((n) => n.convertedFrom && n.rawRole !== 'chapter')
      .map((n) => [
        posix.join(posix.dirname(n.path), n.convertedFrom!),
        n.path,
      ]),
  );
  const generated = new Set(notes.filter((n) => n.rawRole).map((n) => n.path));
  const expressions = new Set(
    notes
      .filter(
        (n) =>
          n.expression || n.slide || n.areaProfile || n.skill || n.readingItem,
      )
      .map((n) => n.path),
  );
  const assetPrefixes = [...indexFor.keys()].map(
    (p) => `${posix.join(posix.dirname(p), RAW_ASSETS)}/`,
  );
  return files
    .filter(
      (f) =>
        !generated.has(f) &&
        !expressions.has(f) &&
        !assetPrefixes.some((pref) => f.startsWith(pref)),
    )
    .map((path) => {
      const at = classify(path);
      return {
        path,
        kind: at.rawKind,
        author: at.rawAuthor,
        work: at.rawWork,
        note: path.endsWith('.md') ? path : (indexFor.get(path) ?? null),
        convertible: CONVERTIBLE.test(path),
      };
    });
}

export interface OutlineEntry {
  title: string;
  page: number;
  part: string | null;
  isPart: boolean;
}

export interface PdfImage {
  page: number;
  index: number;
  ext: 'png' | 'jpg' | 'svg' | 'webp' | 'gif';
  alt: string;
  bytes: Uint8Array;
}

export interface PdfFootnote {
  id: string;
  page: number;
  marker: string;
  text: string;
}

export interface PdfText {
  title: string | null;
  author: string | null;
  pages: string[];
  outline: OutlineEntry[];
  images?: PdfImage[];
  footnotes?: PdfFootnote[];
}

export type PdfReader = (bytes: Uint8Array) => Promise<PdfText>;

export interface Unit {
  seq: number;
  title: string;
  shortTitle: string;
  part: string | null;
  from: number;
  to: number;
  section: string | null;
  chars: number;
}

export interface UnitPlan {
  units: Unit[];
  skipped: { title: string; page: number }[];
  byPages: boolean;
}

function balanced(
  size: (p: number) => number,
  from: number,
  to: number,
  total: number,
  n: number,
): [number, number][] {
  const target = total / n;
  const runs: [number, number][] = [];
  let start = from;
  let acc = 0;
  for (let p = from; p <= to; p++) {
    acc += size(p);
    if (acc >= target * (runs.length + 1) && runs.length < n - 1 && p < to) {
      runs.push([start, p]);
      start = p + 1;
    }
  }
  runs.push([start, to]);
  return runs;
}

function cut(
  pages: string[],
  from: number,
  to: number,
  limit: number,
): [number, number][] {
  const size = (p: number) => pages[p - 1].length;
  const sum = (a: number, b: number) => {
    let t = 0;
    for (let p = a; p <= b; p++) t += size(p);
    return t;
  };
  const total = sum(from, to);
  for (let n = Math.max(1, Math.ceil(total / limit)); n <= to - from + 1; n++) {
    const runs = balanced(size, from, to, total, n);
    if (runs.every(([a, b]) => a === b || sum(a, b) <= limit)) return runs;
  }
  return Array.from(
    { length: to - from + 1 },
    (_, i) => [from + i, from + i] as [number, number],
  );
}

const charsOf = (pages: string[], from: number, to: number) =>
  pages.slice(from - 1, to).reduce((n, t) => n + t.length, 0);

export function planUnits(pdf: PdfText, limit = MAX_UNIT_CHARS): UnitPlan {
  const last = pdf.pages.length;
  const skipped: UnitPlan['skipped'] = [];
  const chapters: {
    title: string;
    part: string | null;
    from: number;
    to: number;
  }[] = [];
  pdf.outline.forEach((e, i) => {
    if (e.isPart) return;
    if (NOT_A_CHAPTER.test(e.title)) {
      skipped.push({ title: e.title, page: e.page });
      return;
    }
    const next =
      pdf.outline.slice(i + 1).find((n) => n.page > e.page)?.page ?? last + 1;
    chapters.push({
      title: e.title,
      part: e.part,
      from: e.page,
      to: Math.min(last, Math.max(e.page, next - 1)),
    });
  });
  const byPages = chapters.length === 0;
  if (byPages) chapters.push({ title: 'Pages', part: null, from: 1, to: last });

  const units: Unit[] = [];
  if (byPages) {
    const runs = cut(pdf.pages, 1, last, limit);
    runs.forEach(([from, to], k) => {
      units.push({
        seq: k + 1,
        title: `Pages ${from}–${to}`,
        shortTitle: `Pages ${from}-${to}`,
        part: null,
        from,
        to,
        section: null,
        chars: charsOf(pdf.pages, from, to),
      });
    });
    return { units, skipped, byPages };
  }
  chapters.forEach((c, i) => {
    const shortTitle = c.title.replace(/^chapter\s+\d+\s*[:.\-–—]\s*/i, '');
    units.push({
      seq: i + 1,
      title: c.title,
      shortTitle,
      part: c.part,
      from: c.from,
      to: c.to,
      section: null,
      chars: charsOf(pdf.pages, c.from, c.to),
    });
  });
  return { units, skipped, byPages };
}

export function pagesOf(body: string, range: string): string | null {
  const m = range.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if (!m) return null;
  const from = Number(m[1]);
  const to = m[2] ? Number(m[2]) : from;
  if (from < 1 || to < from) return null;
  const sections = body.split(/^(?=## Page \d+\s*$)/m);
  const picked = sections.filter((s) => {
    const n = Number(s.match(/^## Page (\d+)/)?.[1]);
    return n >= from && n <= to;
  });
  return picked.length ? picked.join('').trimEnd() + '\n' : null;
}
