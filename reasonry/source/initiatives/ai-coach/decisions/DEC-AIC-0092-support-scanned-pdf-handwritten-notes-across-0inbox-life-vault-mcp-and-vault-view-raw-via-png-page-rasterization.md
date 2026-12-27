---
doc_type: decision
id: DEC-AIC-0092
title: "Support scanned PDF handwritten notes across 0.Inbox, life-vault MCP, and vault-view /raw via PNG page rasterization"
summary: "Extends DEC-AIC-0090 and DEC-AIC-0091 to accept scanned .pdf handwritten notes up to 25 MiB in 0.Inbox/ and POST /api/raw-upload, rasterize PDF pages into PNG via pdfjs-dist for multimodal MCP inspection, /raw previewing, and ordered p1.png/p2.png archiving under 3.Resources/0.Raw/Handwritten/YYYY-MM-DD/, while keeping book/article PDFs under 3.Resources/0.Raw/ isolated."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-27
links: ["DEC-AIC-0061","DEC-AIC-0062","DEC-AIC-0074","DEC-AIC-0090","DEC-AIC-0091"]
tags: ["kind/decision","topic/vault-mcp","topic/vault-view","topic/architecture"]
---

# DEC-AIC-0092: Support scanned PDF handwritten notes across 0.Inbox, life-vault MCP, and vault-view /raw via PNG page rasterization

## Context

Scanners and mobile scanning apps commonly export single- or multi-page handwritten daily notes as `.pdf` files. Under `DEC-AIC-0090` and `DEC-AIC-0091`, `0.Inbox/` discovery, `POST /api/raw-upload`, `life-vault` MCP handwritten tools, and `vault-view` `/raw` accepted only raster image files (`.png`, `.jpg`, `.jpeg`, `.webp`) up to `10 MiB`, forcing users to manually convert scanned PDFs before capturing or processing them.

## Decision

1. **Inbox PDF acceptance and differentiated size caps (`libs/vault/domain`, `libs/vault/application`, `libs/vault/adapter-view`).** Accept `.pdf` alongside `.png`, `.jpg`, `.jpeg`, and `.webp` in `0.Inbox/` and `POST /api/raw-upload` (`validateInboxUploadFilename`, `HANDWRITTEN_INBOX_MIME`) with a `25 MiB` per-PDF cap (`MAX_HANDWRITTEN_PDF_BYTES`) while preserving the `10 MiB` cap (`MAX_HANDWRITTEN_IMAGE_BYTES`) for individual image files. Preserve all loopback `Host`/`Origin`/`x-vault-token` checks, traversal rejection, and non-overwriting numeric collision suffixes (`scan-2.pdf`, ...).
2. **Node-side PDF page rasterization port (`libs/vault/application`, `libs/vault/adapter-pdf`).** Define a `PdfPageRenderer` port in `@ai-coach/vault-application` and implement `renderPdfPages` in `@ai-coach/vault-adapter-pdf` using `pdfjs-dist` and its built-in Node canvas factory (`@napi-rs/canvas`), rendering pages onto a white background at scale `2` (capped at `2200` px longest edge) to PNG bytes and supporting `countOnly` inspection without adding external binaries or new npm dependencies.
3. **Reuse the existing handwritten archive and MCP image model (`apps/vault-mcp-server`, `skills/source/process-notes/SKILL.md`).** `list_inbox_images` lists pending `.pdf` files with `pageCount`. `read_inbox_image` accepts an optional 1-based `page` argument (default `1`), enforces the `25 MiB` pre-read PDF cap, rasterizes the requested page to PNG, enforces the `10 MiB` MCP image cap on the rendered PNG, and returns standard multimodal `image/png` content with `page` and `pageCount` metadata. `archive_handwritten_note` expands each `.pdf` input into ordered `p1.png`, `p2.png`, ... pages inside `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/`, deletes the source `.pdf` from `0.Inbox/` after all pages are written, and embeds the `.png` pages in `note.md`.
4. **Pending PDF preview and multi-page inspection in `/raw` (`libs/vault/adapter-view`, `libs/vault-view/data-access`, `libs/vault-view/feat-raw`).** Extend `GET /raw-image?path=...&page=<n>` to rasterize pending `0.Inbox/*.pdf` pages on demand while keeping book/article PDFs under `3.Resources/0.Raw/` completely blocked (`404`) and isolated from handwritten flows (`list_raw`, `find_passages`, `chaptersOf`). Surface pending `.pdf` files in `/raw` Pending in Inbox with first-page thumbnails, page-count badges, drag-and-drop/file-picker upload support, and multi-page filmstrip/pager inspection.

## Consequences

- Users can drop or upload scanned handwritten `.pdf` notes directly into `0.Inbox/` or `/raw`, preview every page in the `/raw` inspector, and transcribe/distill/archive them through `process-notes`.
- Archived handwritten notes under `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/` remain pure ordered raster page images (`p1.png`, `p2.png`, ...) plus `note.md`, requiring no embedded PDF viewer in the archived gallery.
- Book and article PDFs under `3.Resources/0.Raw/` remain completely isolated from handwritten note discovery, `/raw-image`, and archiving.

## Alternatives Considered

- **Extracting only embedded raster XObjects from PDFs.** Rejected: tablet note apps (reMarkable, GoodNotes, Notability, Apple Notes) frequently export handwritten strokes as vector paths rather than full-page raster images, which would render blank without full page rasterization.
- **Shelling out to external CLI tools (`pdftoppm` / `gs`).** Rejected: introduces host OS binary dependencies across Linux, macOS, and Windows whereas `pdfjs-dist` with `@napi-rs/canvas` is already present in `@ai-coach/vault-adapter-pdf`.
- **Archiving raw `.pdf` files directly under `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/` and embedding a browser PDF viewer.** Rejected: breaks the unified per-page image gallery, filmstrip, zoom darkroom, and Obsidian standard Markdown image embeds established by `DEC-AIC-0090`.
