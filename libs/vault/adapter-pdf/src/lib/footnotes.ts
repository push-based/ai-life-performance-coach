import type { PdfFootnote } from '@ai-coach/vault-application';

export interface PdfRawTextItem {
  str: string;
  hasEOL: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfInternalLink {
  sourcePage: number;
  rect: [number, number, number, number];
  destPage: number;
  destY: number | null;
}

interface VisualLine {
  y: number;
  x: number;
  height: number;
  text: string;
  itemIndices: number[];
}

interface MarkerCandidate {
  sourcePage: number;
  itemIdx: number;
  marker: string;
  destPage: number;
  destY: number;
}

const MARKER_RE = /^([IVXLCDM]+|\d+|[*†‡§])$/;
const MAX_MARKER_RECT_WIDTH = 40;
const LINE_Y_TOLERANCE = 3;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function markerPrefixRegex(marker: string): RegExp {
  const escaped = escapeRegex(marker);
  return new RegExp(`^(?:\\[${escaped}\\]|${escaped})(?:\\s*[.)]\\s*|\\s+)`);
}

function groupVisualLines(items: readonly PdfRawTextItem[]): VisualLine[] {
  const indexed = items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => item.str.trim().length > 0);
  indexed.sort((a, b) => b.item.y - a.item.y || a.item.x - b.item.x);

  const lines: VisualLine[] = [];
  for (const { item, idx } of indexed) {
    const prev = lines.at(-1);
    if (prev && Math.abs(prev.y - item.y) <= LINE_Y_TOLERANCE) {
      prev.itemIndices.push(idx);
      prev.height = Math.max(prev.height, item.height);
      prev.x = Math.min(prev.x, item.x);
    } else {
      lines.push({
        y: item.y,
        x: item.x,
        height: item.height,
        text: '',
        itemIndices: [idx],
      });
    }
  }

  for (const line of lines) {
    line.itemIndices.sort((a, b) => items[a].x - items[b].x);
    let text = '';
    for (let k = 0; k < line.itemIndices.length; k++) {
      const cur = items[line.itemIndices[k]];
      if (k > 0) {
        const prev = items[line.itemIndices[k - 1]];
        const gap = cur.x - (prev.x + prev.width);
        if (gap > 1.2 && !text.endsWith(' ') && !cur.str.startsWith(' ')) {
          text += ' ';
        }
      }
      text += cur.str;
    }
    line.text = text.trim();
  }

  return lines;
}

function isHeadingLine(line: VisualLine, baseHeight: number): boolean {
  if (line.height > baseHeight * 1.18) return true;
  const trimmed = line.text.trim();
  if (/^(CHAPTER|PART|SECTION|INTRODUCTION|EPILOGUE|NOTES)\b/.test(trimmed)) {
    const letters = trimmed.replace(/[^A-Za-z]/g, '');
    if (letters.length >= 4 && letters === letters.toUpperCase()) return true;
  }
  return false;
}

function findMarkerItem(
  items: readonly PdfRawTextItem[],
  rect: [number, number, number, number],
): { itemIdx: number; marker: string } | null {
  const [x1, y1, x2, y2] = rect;
  if (x2 - x1 > MAX_MARKER_RECT_WIDTH || x2 <= x1 || y2 <= y1) return null;

  let bestIdx = -1;
  let bestScore = -1;
  let bestMarker = '';

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const trimmed = item.str.trim();
    if (!trimmed) continue;
    const ix1 = item.x;
    const ix2 = item.x + Math.max(item.width, 1);
    const iy1 = item.y;
    const iy2 = item.y + Math.max(item.height, 4);
    const overlapX = Math.min(ix2, x2 + 1) - Math.max(ix1, x1 - 1);
    const overlapY = Math.min(iy2, y2 + 1) - Math.max(iy1, y1 - 1);
    if (overlapX <= 0 || overlapY <= 0) continue;

    if (!MARKER_RE.test(trimmed)) {
      const cx = (ix1 + ix2) / 2;
      const cy = (iy1 + iy2) / 2;
      const centerInside = cx >= x1 && cx <= x2 && cy >= y1 && cy <= y2;
      if (centerInside && /\p{L}|\p{N}/u.test(trimmed)) {
        return null;
      }
      continue;
    }

    const cx = (ix1 + ix2) / 2;
    const cy = (iy1 + iy2) / 2;
    if (cx < x1 - 1.5 || cx > x2 + 1.5 || cy < y1 - 2 || cy > y2 + 2) continue;
    const score = overlapX * overlapY;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
      bestMarker = trimmed;
    }
  }

  return bestIdx >= 0 ? { itemIdx: bestIdx, marker: bestMarker } : null;
}

function cleanFootnoteText(
  rawLines: readonly string[],
  marker: string,
): string {
  const joined = rawLines
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' ')
    .replace(/(\p{L})-\s+(\p{Ll})/gu, '$1$2')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return joined.replace(markerPrefixRegex(marker), '').trim();
}

export function extractPdfFootnotes(
  pageItems: readonly (readonly PdfRawTextItem[])[],
  links: readonly PdfInternalLink[],
): { pages: string[]; footnotes: PdfFootnote[] } {
  const candidates: MarkerCandidate[] = [];
  const seenSource = new Set<string>();

  for (const link of links) {
    if (link.destY === null) continue;
    const isForward =
      link.destPage > link.sourcePage ||
      (link.destPage === link.sourcePage && link.destY < link.rect[1] - 10);
    if (!isForward) continue;
    if (
      link.sourcePage < 1 ||
      link.sourcePage > pageItems.length ||
      link.destPage < 1 ||
      link.destPage > pageItems.length
    ) {
      continue;
    }

    const match = findMarkerItem(pageItems[link.sourcePage - 1], link.rect);
    if (!match) continue;
    const key = `${link.sourcePage}:${match.itemIdx}`;
    if (seenSource.has(key)) continue;
    seenSource.add(key);

    candidates.push({
      sourcePage: link.sourcePage,
      itemIdx: match.itemIdx,
      marker: match.marker,
      destPage: link.destPage,
      destY: link.destY,
    });
  }

  candidates.sort(
    (a, b) => a.sourcePage - b.sourcePage || a.itemIdx - b.itemIdx,
  );

  const targetsByPage = new Map<number, number[]>();
  for (const c of candidates) {
    const list = targetsByPage.get(c.destPage);
    if (list) list.push(c.destY);
    else targetsByPage.set(c.destPage, [c.destY]);
  }
  for (const [p, ys] of targetsByPage) {
    const unique = [...new Set(ys.map((y) => Math.round(y * 10) / 10))].sort(
      (a, b) => b - a,
    );
    targetsByPage.set(p, unique);
  }

  const linesByPage = new Map<number, VisualLine[]>();
  const getLines = (pageNum: number): VisualLine[] => {
    let cached = linesByPage.get(pageNum);
    if (!cached) {
      cached = groupVisualLines(pageItems[pageNum - 1]);
      linesByPage.set(pageNum, cached);
    }
    return cached;
  };

  const replacements = new Map<string, string>();
  const consumedByPage = new Map<number, Set<number>>();
  const footnotes: PdfFootnote[] = [];
  const usedIds = new Set<string>();
  let fallbackSeq = 0;

  const markConsumed = (pageNum: number, indices: readonly number[]) => {
    let set = consumedByPage.get(pageNum);
    if (!set) {
      set = new Set<number>();
      consumedByPage.set(pageNum, set);
    }
    for (const idx of indices) set.add(idx);
  };

  for (const c of candidates) {
    const lines = getLines(c.destPage);
    const prefixRe = markerPrefixRegex(c.marker);
    const startIdx = lines.findIndex(
      (line) =>
        line.y <= c.destY + 6 &&
        line.y >= c.destY - 25 &&
        prefixRe.test(line.text),
    );
    if (startIdx < 0) continue;

    const startLine = lines[startIdx];
    const pageTargets = targetsByPage.get(c.destPage) ?? [];
    const nextTargetY =
      pageTargets.find((y) => y < startLine.y - LINE_Y_TOLERANCE) ?? null;

    const collectedLines: VisualLine[] = [startLine];
    let stoppedEarly = false;

    for (let i = startIdx + 1; i < lines.length; i++) {
      const line = lines[i];
      if (nextTargetY !== null && line.y <= nextTargetY + 2) {
        stoppedEarly = true;
        break;
      }
      if (isHeadingLine(line, startLine.height)) {
        stoppedEarly = true;
        break;
      }
      const prev = collectedLines[collectedLines.length - 1];
      if (prev.y - line.y > Math.max(startLine.height * 2.2, 26)) {
        stoppedEarly = true;
        break;
      }
      collectedLines.push(line);
    }

    const extraPages: Array<{ page: number; lines: VisualLine[] }> = [];
    if (
      !stoppedEarly &&
      nextTargetY === null &&
      c.destPage < pageItems.length
    ) {
      const nextPageNum = c.destPage + 1;
      const nextLines = getLines(nextPageNum);
      const nextPageFirstTarget = targetsByPage.get(nextPageNum)?.[0] ?? null;
      const wrapped: VisualLine[] = [];
      for (const line of nextLines) {
        if (nextPageFirstTarget !== null && line.y <= nextPageFirstTarget + 2) {
          break;
        }
        if (isHeadingLine(line, startLine.height)) break;
        if (/^([IVXLCDM]+|\d+)\.\s/.test(line.text)) break;
        if (
          wrapped.length > 0 &&
          wrapped[wrapped.length - 1].y - line.y >
            Math.max(startLine.height * 2.2, 26)
        ) {
          break;
        }
        wrapped.push(line);
      }
      if (wrapped.length > 0) {
        extraPages.push({ page: nextPageNum, lines: wrapped });
      }
    }

    const allLineTexts = [
      ...collectedLines.map((l) => l.text),
      ...extraPages.flatMap((ep) => ep.lines.map((l) => l.text)),
    ];
    const text = cleanFootnoteText(allLineTexts, c.marker);
    if (!text) continue;

    const safeMarker = /^[A-Za-z0-9]+$/.test(c.marker)
      ? c.marker
      : String(++fallbackSeq);
    let id = `fn-${c.sourcePage}-${safeMarker}`;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `fn-${c.sourcePage}-${safeMarker}-${suffix++}`;
    }
    usedIds.add(id);

    replacements.set(`${c.sourcePage}:${c.itemIdx}`, id);
    for (const line of collectedLines) {
      markConsumed(c.destPage, line.itemIndices);
    }
    for (const ep of extraPages) {
      for (const line of ep.lines) {
        markConsumed(ep.page, line.itemIndices);
      }
    }
    footnotes.push({
      id,
      page: c.sourcePage,
      marker: c.marker,
      text,
    });
  }

  const pages = pageItems.map((items, idx) => {
    const pageNum = idx + 1;
    const consumed = consumedByPage.get(pageNum);
    let out = '';
    for (let i = 0; i < items.length; i++) {
      if (consumed?.has(i)) continue;
      const item = items[i];
      const fnId = replacements.get(`${pageNum}:${i}`);
      if (fnId) {
        const leading = item.str.match(/^\s*/)?.[0] ?? '';
        const trailing = item.str.match(/\s*$/)?.[0] ?? '';
        out += `${leading}[^${fnId}]${trailing}${item.hasEOL ? '\n' : ''}`;
      } else {
        out += item.str + (item.hasEOL ? '\n' : '');
      }
    }
    return out;
  });

  return { pages, footnotes };
}
