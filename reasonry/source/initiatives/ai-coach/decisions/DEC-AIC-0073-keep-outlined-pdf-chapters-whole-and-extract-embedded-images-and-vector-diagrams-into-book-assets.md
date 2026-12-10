---
doc_type: decision
id: DEC-AIC-0073
title: "Keep outlined PDF chapters whole and extract embedded images and vector diagrams into book assets"
summary: "Amends PDF conversion (DEC-KI-0059, DEC-AIC-0052) so outlined PDF chapters are never split into (1 of N) parts regardless of length, extracts embedded raster images (PNG) and vector diagrams (SVG) into <book>/assets/ with preview/collision safety, and serves them in vault-view via GET /vault-asset."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-10
links: ["DEC-AIC-0052","DEC-AIC-0061"]
tags: ["kind/decision","topic/architecture","topic/vault-mcp","topic/vault-view"]
---

# DEC-AIC-0073: Keep outlined PDF chapters whole and extract embedded images and vector diagrams into book assets

## Context

Under `DEC-KI-0059` and `DEC-AIC-0052`, PDFs are converted once into page-headed Markdown notes behind the `PdfReader` port. Previously, `planUnits` in `libs/vault/application/src/lib/reading/convert-units.ts` split every outlined PDF chapter into `(1 of N)` files whenever its text exceeded `MAX_UNIT_CHARS = 20_000`, fragmenting long book chapters across multiple notes (observed: `convert-units.ts` @ 2026-12-10). At the same time, `readPdf` in `libs/vault/adapter-pdf/src/lib/pdf-reader.ts` only extracted text via `page.getTextContent()`, discarding embedded raster images and vector-drawn diagrams from books.

## Decision

1. **Never split outlined PDF chapters.** `planUnits` emits exactly one chapter note per outline chapter regardless of character length (`section: null`). The `maxChars` page-block fallback (`byPages: true`) applies only when a PDF has no outline.
2. **Extract raster images (PNG) and vector diagrams (SVG) inside `@ai-coach/vault-adapter-pdf`.** Extend `PdfText` with optional `images?: PdfImage[]`. `readPdf` inspects each page's `pdfjs-dist` operator list to encode embedded raster XObjects/inline images to PNG using pure TypeScript + `node:zlib` (no native canvas or external npm dependencies) and converts non-trivial vector path diagrams (with in-box text labels) to standalone SVG.
3. **Store book assets under `<book>/assets/` with preview and collision safety.** `planConvert` plans deterministic `assets/page-<NN>-<idx>.<ext>` paths, embeds them under each `## Page N` heading using Obsidian-compatible `![[<path>|<alt>]]` syntax, checks collisions for asset paths alongside Markdown writes, and writes bytes via `NoteStore.writeBytes` only on `execute: true`. `listRaw` filters out generated `<book>/assets/` files so they do not appear as standalone raw resources.
4. **Render embedded book images in `vault-view`.** Expose `vault.readAsset(path)` restricted to image files under `3.Resources/0.Raw/`, serve them from `GET /vault-asset?path=...` in `@ai-coach/vault-adapter-view` with `nosniff` and CSP headers, and parse `![[...]]` / `![...](...)` embeds into image blocks in `@ai-coach/vault-view-util` and `PassageEditorSmartComponent`.

## Consequences

- Outlined books convert cleanly with one note per chapter and retain visual figures and diagrams in both Obsidian and `vault-view`.
- `@ai-coach/vault-adapter-pdf` remains zero-native-dependency (only `pdfjs-dist/*` and Node's built-in `node:zlib`).
- Existing already-converted books, `read_note` page-range queries, distillation marks, and collision-safe `convert_raw` semantics remain fully backward-compatible.

## Alternatives Considered

- **Add a native `canvas` / `sharp` dependency to render whole PDF pages as PNGs.** Rejected: introduces native binary build complexity across platforms and violates the lightweight `adapter:vault-pdf` dependency boundary.
- **Add an opt-in overwrite flag to `convert_raw` in the same change.** Rejected: keeping `convert_raw` strictly collision-safe preserves the existing write-safety invariant; re-conversion can be handled explicitly if needed later.
