import type {
  OutlineEntry,
  PdfImage,
  PdfReader,
} from '@ai-coach/vault-application';
import { encodePng } from './png-encode.js';
import { isEpubZip, readEpub } from './epub-reader.js';
import {
  extractPdfFootnotes,
  type PdfInternalLink,
  type PdfRawTextItem,
} from './footnotes.js';
import {
  extractVectorDiagramSvg,
  type PageTextItem,
} from './vector-diagrams.js';

interface PdfImageObj {
  width?: number;
  height?: number;
  kind?: number;
  data?: Uint8Array | Uint8ClampedArray;
}

const MIN_IMAGE_DIM = 24;
const MAX_IMAGE_ASPECT_RATIO = 10;
const MIN_NON_STRIP_DIM = 48;
const MAX_THIN_STRIP_ASPECT_RATIO = 6;

export function isExtractableRasterImage(
  width: number,
  height: number,
): boolean {
  if (width < MIN_IMAGE_DIM || height < MIN_IMAGE_DIM) return false;
  const minDim = Math.min(width, height);
  const maxDim = Math.max(width, height);
  const aspectRatio = maxDim / minDim;
  if (aspectRatio > MAX_IMAGE_ASPECT_RATIO) return false;
  if (minDim < MIN_NON_STRIP_DIM && aspectRatio > MAX_THIN_STRIP_ASPECT_RATIO) {
    return false;
  }
  return true;
}

function resolvePageObj(
  pool: {
    get(name: string, cb?: (v: unknown) => void): unknown;
    has(name: string): boolean;
  },
  name: string,
): Promise<PdfImageObj | null> {
  return new Promise((resolve) => {
    try {
      if (pool.has(name)) {
        resolve((pool.get(name) as PdfImageObj | null) ?? null);
        return;
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(null);
        }
      }, 250);
      pool.get(name, (val) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve((val as PdfImageObj | null) ?? null);
        }
      });
    } catch {
      resolve(null);
    }
  });
}

export const readPdf: PdfReader = async (bytes) => {
  if (isEpubZip(bytes)) return readEpub(bytes);
  const { getDocument, OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({
    data: bytes,
    disableFontFace: true,
    verbosity: 0,
  });
  try {
    const doc = await task.promise;
    const rawPageItems: PdfRawTextItem[][] = [];
    const internalLinks: PdfInternalLink[] = [];
    const images: PdfImage[] = [];

    const resolveDest = async (
      dest: unknown,
    ): Promise<{ page: number; y: number | null } | null> => {
      try {
        const d =
          typeof dest === 'string' ? await doc.getDestination(dest) : dest;
        if (!Array.isArray(d) || !d[0] || typeof d[0] !== 'object') return null;
        const pageNum =
          (await doc.getPageIndex(d[0] as { num: number; gen: number })) + 1;
        const y = typeof d[3] === 'number' ? d[3] : null;
        return { page: pageNum, y };
      } catch {
        return null;
      }
    };

    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const pageRaw: PdfRawTextItem[] = [];
      for (const i of content.items) {
        if (!('str' in i)) continue;
        const transform = Array.isArray(i.transform) ? i.transform : [];
        pageRaw.push({
          str: i.str,
          hasEOL: Boolean(i.hasEOL),
          x: typeof transform[4] === 'number' ? transform[4] : 0,
          y: typeof transform[5] === 'number' ? transform[5] : 0,
          width: typeof i.width === 'number' ? i.width : 0,
          height:
            typeof i.height === 'number' && i.height > 0
              ? i.height
              : typeof transform[3] === 'number'
                ? Math.abs(transform[3])
                : 0,
        });
      }
      rawPageItems.push(pageRaw);

      const annots = (await page.getAnnotations().catch(() => [])) as Array<{
        subtype?: string;
        dest?: unknown;
        rect?: number[];
      }>;
      for (const annot of annots) {
        if (
          annot.subtype !== 'Link' ||
          !annot.dest ||
          !Array.isArray(annot.rect) ||
          annot.rect.length < 4
        ) {
          continue;
        }
        const resolved = await resolveDest(annot.dest);
        if (!resolved) continue;
        internalLinks.push({
          sourcePage: p,
          rect: [annot.rect[0], annot.rect[1], annot.rect[2], annot.rect[3]],
          destPage: resolved.page,
          destY: resolved.y,
        });
      }

      let pageAssetIndex = 0;
      const opList = await page.getOperatorList().catch(() => null);
      if (opList) {
        const seenNames = new Set<string>();
        for (let i = 0; i < opList.fnArray.length; i++) {
          const fn = opList.fnArray[i];
          const args = opList.argsArray[i] as unknown[];
          let imgObj: PdfImageObj | null = null;

          if (
            fn === OPS.paintImageXObject ||
            fn === OPS.paintImageXObjectRepeat
          ) {
            const name = typeof args?.[0] === 'string' ? args[0] : null;
            if (!name || seenNames.has(name)) continue;
            seenNames.add(name);
            imgObj =
              (await resolvePageObj(page.objs, name)) ??
              (await resolvePageObj(page.commonObjs, name));
          } else if (fn === OPS.paintInlineImageXObject) {
            imgObj = (args?.[0] as PdfImageObj | null) ?? null;
          }

          if (
            !imgObj ||
            !imgObj.data ||
            typeof imgObj.width !== 'number' ||
            typeof imgObj.height !== 'number' ||
            !isExtractableRasterImage(imgObj.width, imgObj.height)
          ) {
            continue;
          }

          const png = encodePng(
            imgObj.width,
            imgObj.height,
            imgObj.kind ?? 2,
            imgObj.data,
          );
          if (!png) continue;
          pageAssetIndex++;
          images.push({
            page: p,
            index: pageAssetIndex,
            ext: 'png',
            alt: `Page ${p} image ${pageAssetIndex}`,
            bytes: png,
          });
        }

        const viewport = page.getViewport({ scale: 1 });
        const textItems: PageTextItem[] = [];
        for (const item of content.items) {
          if ('str' in item && Array.isArray(item.transform)) {
            textItems.push({
              str: item.str,
              transform: item.transform,
              height: item.height,
            });
          }
        }
        const svg = extractVectorDiagramSvg(
          opList,
          OPS,
          textItems,
          viewport.width,
          viewport.height,
        );
        if (svg) {
          pageAssetIndex++;
          images.push({
            page: p,
            index: pageAssetIndex,
            ext: 'svg',
            alt: `Page ${p} diagram ${pageAssetIndex}`,
            bytes: svg,
          });
        }
      }
    }

    const { pages, footnotes } = extractPdfFootnotes(
      rawPageItems,
      internalLinks,
    );

    const info = ((await doc.getMetadata().catch(() => null))?.info ?? {}) as {
      Title?: unknown;
      Author?: unknown;
    };
    const text = (v: unknown) =>
      typeof v === 'string' && v.trim() ? v.trim() : null;

    type Item = { title: string; dest: unknown; items?: Item[] };
    const pageOf = async (dest: unknown): Promise<number | null> =>
      (await resolveDest(dest))?.page ?? null;
    const outline: OutlineEntry[] = [];
    for (const top of ((await doc.getOutline().catch(() => null)) ??
      []) as Item[]) {
      const children = top.items ?? [];
      const page = await pageOf(top.dest);
      if (page)
        outline.push({
          title: top.title.trim(),
          page,
          part: null,
          isPart: children.length > 0,
        });
      for (const child of children) {
        const p = await pageOf(child.dest);
        if (p)
          outline.push({
            title: child.title.trim(),
            page: p,
            part: top.title.trim(),
            isPart: false,
          });
      }
    }
    outline.sort((a, b) => a.page - b.page);
    return {
      title: text(info.Title),
      author: text(info.Author),
      pages,
      outline,
      images,
      ...(footnotes.length ? { footnotes } : {}),
    };
  } finally {
    await task.destroy();
  }
};
