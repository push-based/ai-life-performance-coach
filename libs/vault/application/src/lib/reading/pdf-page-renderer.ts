export interface PdfPageRenderOptions {
  page?: number;
  countOnly?: boolean;
  scale?: number;
  maxDimension?: number;
}

export interface RenderedPdfPage {
  page: number;
  width: number;
  height: number;
  bytes: Uint8Array;
}

export interface RenderedPdfInfo {
  pageCount: number;
  pages: RenderedPdfPage[];
}

export type PdfPageRenderer = (
  bytes: Uint8Array,
  opts?: PdfPageRenderOptions,
) => Promise<RenderedPdfInfo>;
