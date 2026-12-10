# @ai-coach/vault-adapter-pdf

**Reads the text, embedded images, and vector diagrams of a PDF book.** `readPdf` is the `PdfReader` behind the `convert_raw` tool, built on [pdf.js](https://www.npmjs.com/package/pdfjs-dist) and Node's built-in `node:zlib`. It returns each page's text, extracted PNG raster images and SVG vector diagrams, the title and author, and the outline with page numbers. You change this package when PDFs need to be read differently.

## What it does not do

- **No splitting into chapters.** Turning pages into chapter notes is the application's `planConvert` in [`vault-application`](../application/README.md).
- **No writing.** It reads a PDF's bytes and returns text; the vault writes the notes.
- **Only `pdfjs-dist` and `node:zlib`.** Nx boundaries (`adapter:vault-pdf`) forbid any other external import.

## Architecture fit

- **Scope:** `scope:vault`
- **Style:** `architecture:hexagonal` (`type:adapter`, `adapter:vault-pdf`)
- **Depends on:** `@ai-coach/vault-application` (the `PdfReader` port)
- **Used by:** `@ai-coach/vault-mcp-server`, `@ai-coach/vault-view-server` (their composition roots)

```text
[convert_raw] ──▶ planConvert (vault-application) ──▶ PdfReader ◀──implements── readPdf ──▶ pdf.js
```

## Internal architecture & rules

- **One function,** `readPdf` in `src/lib/pdf-reader.ts`, passed to `createVault` as `deps.readPdf` by each server's `compose.ts`.
- **Pages keep their numbers.** Page texts and outline entries carry the PDF's page numbers, which later anchor quotes to pages ([DEC-KI-0059](../../../reasonry/source/initiatives/vault/decisions/DEC-KI-0059-keep-raw-resources-whole-under-3resources0raw-sparrable-with-pdfs-converted-once-to-page-headed-markdown-notes.md)).
- **No comments in source code** ([DEC-AIC-0011](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0011-source-code-carries-no-comments.md)).

## Public surface

- `readPdf` — the `PdfReader` the vault's `convertRaw` uses.

## How to extend it

1. Change the `PdfReader` port in `vault-application` first if the result needs more fields.
2. Fill them in `readPdf` in `src/lib/pdf-reader.ts`.
3. Cover the change in the conversion integration tests in [`vault-mcp-server`](../../../apps/vault-mcp-server/README.md), which convert real PDFs.
4. Run `npm exec nx test @ai-coach/vault-mcp-server` and `npm exec nx lint @ai-coach/vault-adapter-pdf`.

## Running & testing

```sh
npm exec nx test @ai-coach/vault-adapter-pdf
npm exec nx lint @ai-coach/vault-adapter-pdf
npm exec nx typecheck @ai-coach/vault-adapter-pdf
npm exec nx build @ai-coach/vault-adapter-pdf
```

It has no specs of its own: the conversion tests in `vault-mcp-server` run real PDFs through it.

## Key ADRs

- [DEC-AIC-0073](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0073-keep-outlined-pdf-chapters-whole-and-extract-embedded-images-and-vector-diagrams-into-book-assets.md) — keeps outlined chapters whole and extracts embedded raster images (PNG) and vector diagrams (SVG) into `<book>/assets/`.
- [DEC-KI-0059](../../../reasonry/source/initiatives/vault/decisions/DEC-KI-0059-keep-raw-resources-whole-under-3resources0raw-sparrable-with-pdfs-converted-once-to-page-headed-markdown-notes.md) — a PDF is converted once into page-headed Markdown notes.
- [DEC-AIC-0052](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0052-split-the-vault-into-hexagonal-domain-application-and-adapter-libraries.md) — puts PDF reading behind the `PdfReader` port in its own adapter.
