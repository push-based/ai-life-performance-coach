import type {
  PdfPageRenderer,
  RenderedPdfPage,
} from '@ai-coach/vault-application';

const DEFAULT_SCALE = 2;
const DEFAULT_MAX_DIMENSION = 2200;

interface NodeCanvasAndContext {
  canvas: {
    width: number;
    height: number;
    toBuffer(mime: 'image/png'): Buffer;
  };
  context: {
    fillStyle: string;
    fillRect(x: number, y: number, w: number, h: number): void;
  };
}

interface NodeCanvasFactory {
  create(width: number, height: number): NodeCanvasAndContext;
  destroy(canvasAndContext: NodeCanvasAndContext): void;
}

function computeRenderScale(
  width: number,
  height: number,
  requestedScale: number,
  maxDimension: number,
): number {
  const longest = Math.max(width, height);
  if (longest <= 0) return requestedScale;
  const capped = maxDimension / longest;
  return Math.max(0.1, Math.min(requestedScale, capped));
}

export const renderPdfPages: PdfPageRenderer = async (bytes, opts = {}) => {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({
    data: new Uint8Array(bytes),
    disableFontFace: true,
    verbosity: 0,
  });
  try {
    const doc = await task.promise;
    const pageCount = doc.numPages;
    if (opts.countOnly || pageCount === 0) {
      return { pageCount, pages: [] };
    }

    const requestedPage = opts.page;
    let pageNumbers: number[];
    if (requestedPage !== undefined) {
      if (
        !Number.isInteger(requestedPage) ||
        requestedPage < 1 ||
        requestedPage > pageCount
      ) {
        return { pageCount, pages: [] };
      }
      pageNumbers = [requestedPage];
    } else {
      pageNumbers = Array.from({ length: pageCount }, (_, i) => i + 1);
    }

    const requestedScale = opts.scale ?? DEFAULT_SCALE;
    const maxDimension = opts.maxDimension ?? DEFAULT_MAX_DIMENSION;
    const factory = (doc as unknown as { canvasFactory: NodeCanvasFactory })
      .canvasFactory;

    const pages: RenderedPdfPage[] = [];
    for (const pageNum of pageNumbers) {
      const page = await doc.getPage(pageNum);
      try {
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = computeRenderScale(
          baseViewport.width,
          baseViewport.height,
          requestedScale,
          maxDimension,
        );
        const viewport = page.getViewport({ scale });
        const width = Math.max(1, Math.ceil(viewport.width));
        const height = Math.max(1, Math.ceil(viewport.height));
        const canvasAndContext = factory.create(width, height);
        try {
          canvasAndContext.context.fillStyle = '#ffffff';
          canvasAndContext.context.fillRect(0, 0, width, height);
          await page.render({
            canvas: canvasAndContext.canvas as never,
            canvasContext: canvasAndContext.context as never,
            viewport,
          }).promise;
          const pngBuffer = canvasAndContext.canvas.toBuffer('image/png');
          pages.push({
            page: pageNum,
            width,
            height,
            bytes: new Uint8Array(
              pngBuffer.buffer,
              pngBuffer.byteOffset,
              pngBuffer.byteLength,
            ),
          });
        } finally {
          factory.destroy(canvasAndContext);
        }
      } finally {
        page.cleanup();
      }
    }

    return { pageCount, pages };
  } finally {
    await task.destroy();
  }
};
