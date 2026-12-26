# PRD: Handwritten Daily Notes Inbox & Raw Notes View

- **Target Issue**: `#175`
- **Status**: `shaped`
- **Tier**: Tier 2 (Full Brownfield PRD)
- **Affected Packages**: `libs/vault/domain`, `libs/vault/application`, `apps/vault-mcp-server`, `libs/vault/adapter-view`, `apps/vault-view-server`, `apps/vault-view`, `libs/vault-view/*`, `skills/source/process-notes`
- **Related ADRs**: `DEC-AIC-0009`, `DEC-AIC-0029`, `DEC-AIC-0048`, `DEC-AIC-0051`, `DEC-AIC-0052`, `DEC-AIC-0059`, `DEC-AIC-0061`, `DEC-AIC-0062`, `DEC-AIC-0063`, `DEC-AIC-0064`, `DEC-AIC-0068`, `DEC-AIC-0074`

## 1. Context & Problem Statement

Today, the `ai-coach` vault ecosystem handles text-first inbox processing and book/article raw sources:

- `0.Inbox/` processing through `life-vault` MCP tools (`list_notes`, `read_note`, `file_note`, `create_concept`, `extend_concept`) and the `process-notes` skill only operates on Markdown files (_Source: DEC-AIC-0029 §Decision_, _Source: DEC-AIC-0048 §Decision_).
- `3.Resources/0.Raw/` currently stores raw and converted books and articles (`list_raw`, `convert_raw`, `find_passages`), with no representation for handwritten daily note images.
- `vault-view` (`apps/vault-view`, served over loopback by `apps/vault-view-server` and `libs/vault/adapter-view`) provides three routes — Graph (`/`), Plans (`/plans`), and Climb (`/climb`) — and has no route or loopback image endpoint to display raw handwritten notes (_Source: DEC-AIC-0059 §Decision_, _Source: DEC-AIC-0061 §Decision_).

**Motivation & why now**: Users who take daily notes by hand on paper and photograph them into `0.Inbox/` cannot process those photos through the same distillation workflow as Markdown inbox notes, cannot archive the original images alongside a searchable transcription and links to distilled outputs in `3.Resources/`, and cannot visually browse how all their raw handwritten notes look in `vault-view`.

**What must NOT break**:
- All vault reads and writes remain owned by `vault-mcp-server` and `vault-view-server`; AI agents never bypass MCP to read or mutate vault files directly (_Source: DEC-AIC-0029 §Decision_, _Source: DEC-AIC-0048 §Decision_).
- Every vault write remains preview-before-write (`execute: false` → user confirmation → `execute: true`) (_Source: DEC-AIC-0009 §Decision_).
- Existing `0.Inbox/` Markdown note processing, `3.Resources/0.Raw/` book/article conversion and reading tools, existing `vault-view` routes (`/`, `/plans`, `/climb`), and `apps/cli` stay unaffected.

## 2. Personas & Surface Boundaries

- **Primary persona**: Solo Obsidian life-vault user who writes daily notes by hand, drops or syncs photos of those pages into `0.Inbox/`, uses an AI agent with `life-vault` MCP (`process-notes`) to distill them into PARA containers and concepts, and browses their vault visually in `vault-view`.
- **Touched surfaces & Nx packages**:
  - `libs/vault/domain` (`scope:vault`, `architecture:hexagonal`, `type:domain`) — pure rules for handwritten raw note paths, image format whitelist, and per-date multi-page folder layout (_Source: DEC-AIC-0052 §Decision_, _Source: DEC-AIC-0064 §Decision_).
  - `libs/vault/application` (`scope:vault`, `architecture:hexagonal`, `type:application`) — use cases for listing/reading pending inbox images, previewing/executing handwritten note archiving (multi-page image moves + companion Markdown creation), and listing archived handwritten notes.
  - `apps/vault-mcp-server` (`scope:vault`, `architecture:hexagonal`, `type:app`) — MCP tools exposing pending inbox image discovery, image reading, and preview-before-write handwritten note archiving (_Source: DEC-AIC-0061 §Decision_).
  - `libs/vault/adapter-view` and `apps/vault-view-server` (`scope:vault`, `architecture:hexagonal`) — loopback HTTP endpoints serving raw handwritten note metadata and image bytes strictly from `0.Inbox/` and `3.Resources/0.Raw/Handwritten/` (_Source: DEC-AIC-0061 §Decision_, _Source: DEC-AIC-0074 §Decision_).
  - `apps/vault-view` and `libs/vault-view/*` (`scope:vault-view`, `architecture:layered`) — new lazy-loaded `/raw` route and navigation tab following Angular layered standards (_Source: DEC-AIC-0059 §Decision_, _Source: DEC-AIC-0062 §Decision_, _Source: DEC-AIC-0063 §Decision_).
  - `skills/source/process-notes` — extended skill instructions covering handwritten note image discovery, multimodal transcription, multi-page grouping, archiving, and PARA/concept distillation.
- **Untouched boundaries**:
  - `apps/cli`, `apps/coach-mcp-server`, and `libs/coach/*` stay untouched (no offline OCR, no Ollama/Gemini changes).
  - `apps/docs` stays untouched in this feature (guide updates can follow once implemented).

## 3. User Flow & Business Logic Delta

**Business logic delta**: A handwritten daily note is a first-class raw vault artifact — one or more supported images (`.png`, `.jpg`/`.jpeg`, `.webp`) grouped in page order inside `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/` alongside a companion Markdown note (date, page embeds, transcription, and links to distilled outputs), archived from `0.Inbox/` only after preview-before-write confirmation and kept distinct from book/article `0.Raw/` sources.

**Step-by-step delta user flow**:
1. The user photographs handwritten daily notes (`.png`, `.jpg`/`.jpeg`, `.webp` — single or multi-page) and drops or syncs them into `0.Inbox/`.
2. The user invokes their AI agent to process the inbox (`process-notes`).
3. The agent calls `life-vault` MCP to list pending images in `0.Inbox/` and reads each image via MCP multimodal image content.
4. The agent transcribes the handwriting, groups pages belonging to the same daily note date, and proposes:
   - Archiving the page image(s) in order + creating a companion Markdown note (`note.md` with date frontmatter, transcription, image embeds, and links to distilled notes) inside `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/`.
   - Distilling extracted items into Projects, Workstreams, Areas, Resources, or Concepts using existing vault filing and concept tools.
5. Every vault write previews first (`execute: false`); only after explicit user confirmation does the agent execute (`execute: true`).
6. In `vault-view`, the user opens the `/raw` tab to view:
   - A visual gallery/timeline of archived handwritten notes from `3.Resources/0.Raw/Handwritten/`, where selecting a note opens its full page image(s) (with multi-page navigation), companion transcription, and links to distilled vault notes.
   - A **Pending in Inbox** section displaying unprocessed images still waiting in `0.Inbox/`.

## 4. Functional Requirements (`FR-NNN`)

- **FR-001** (`Change: new`): Discover and read unprocessed handwritten note images (`.png`, `.jpg`/`.jpeg`, `.webp`) in `0.Inbox/` through `life-vault` MCP tools so an AI agent can list pending images and inspect their visual contents without direct filesystem access.
  - _Socratic challenge outcome_: **Keep as-is** — returning image content through MCP preserves single-owner vault access (_Source: DEC-AIC-0029 §Decision_); exact per-image size cap recorded in Open Questions.
- **FR-002** (`Change: new`): Archive single- or multi-page handwritten daily note images from `0.Inbox/` into a per-note date folder `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/` (`note.md` + ordered page images `p1.<ext>`, `p2.<ext>`, …) with companion Markdown metadata (date, transcription, embedded page links, and links to distilled outputs), enforcing preview-before-write confirmation (_Source: DEC-AIC-0009 §Decision_).
  - _Socratic challenge outcome_: **Keep as-is** — per-date folder layout keeps multi-page daily notes clean and ordered in v1.
- **FR-003** (`Change: modified`): `process-notes` skill — currently handles only Markdown notes in `0.Inbox/` → extend to also detect handwritten note images in `0.Inbox/`, transcribe via agent vision, group multi-page daily notes, propose archiving to `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/`, and distill items into Projects, Workstreams, Areas, Resources, or Concepts with preview-then-confirm.
  - _Socratic challenge outcome_: **Keep as-is** — keeping Markdown and handwritten photos unified in `process-notes` matches the user's single "process my inbox" workflow.
- **FR-004** (`Change: new`): Dedicated `/raw` route and navigation tab in `vault-view` (served over loopback by `vault-view-server`) displaying a visual gallery/timeline of archived handwritten notes from `3.Resources/0.Raw/Handwritten/` (with multi-page image inspection, companion transcription, and links to distilled notes) plus a **Pending in Inbox** section for unprocessed `0.Inbox/` images.
  - _Socratic challenge outcome_: **Keep as-is** — showing both archived notes and pending inbox images gives a complete visual overview of raw notes.
- **FR-005** (`Change: preserved`): Existing `0.Inbox/` Markdown note listing/reading/filing (`process-notes`), existing `3.Resources/0.Raw/` book/article PDF/EPUB ingestion and reading tools (`list_raw`, `convert_raw`, `find_passages`), existing `vault-view` routes (`/`, `/plans`, `/climb`), preview-before-write safety, and `apps/cli` behavior remain unchanged.
  - _Socratic challenge outcome_: **Keep as-is** — handwritten images under `3.Resources/0.Raw/Handwritten/` must not pollute book/article `list_raw` results or break existing graph/plans/climb views.

## 5. User Stories & Acceptance Criteria (`US-NN`)

- [ ] **US-01** (`FR-001`): **Given** one or more `.png`, `.jpg`/`.jpeg`, or `.webp` images exist in `0.Inbox/`, **When** an agent lists and reads pending inbox images via `life-vault` MCP, **Then** the server returns their vault-relative paths and visual image content while rejecting unsupported file types or paths outside `0.Inbox/`.
- [ ] **US-02** (`FR-002`): **Given** a 2-page handwritten daily note in `0.Inbox/`, **When** the agent previews and then executes archiving it for date `YYYY-MM-DD`, **Then** both images move into `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/` in page order and a single companion `note.md` is created containing date frontmatter, transcription, image embeds, and links to distilled notes.
- [ ] **US-03** (`FR-003`): **Given** `0.Inbox/` contains both normal Markdown notes and handwritten note photos, **When** the user runs `process-notes`, **Then** the agent proposes archiving + PARA/concept distillation for the handwritten notes and standard filing/distillation for the Markdown notes, previewing every write before execution.
- [ ] **US-04** (`FR-004`): **Given** archived handwritten notes in `3.Resources/0.Raw/Handwritten/` and unprocessed images in `0.Inbox/`, **When** the user opens `/raw` in `vault-view`, **Then** archived notes appear in a visual gallery/timeline with multi-page image viewing, companion transcription, and links to distilled notes, and unprocessed images appear in a **Pending in Inbox** section.
- [ ] **US-05** (`FR-005`): **Given** existing books/articles in `3.Resources/0.Raw/` and Markdown notes in `0.Inbox/`, **When** `list_raw`, `list_notes`, `file_note`, and `/`, `/plans`, `/climb` run, **Then** existing outputs, graph rendering, plans, climb, and CLI behavior remain unchanged.

## 6. Success Criteria

- **Primary**: A user drops one or more photos of a handwritten daily note into `0.Inbox/`, runs `process-notes` to transcribe, distill extracted items into PARA/concepts, and archive the images + companion note into `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/`, and then views the original page image(s), transcription, and distilled links at `/raw` in `vault-view`.
- **Secondary**: Multi-page daily notes stay ordered together under their date folder, and unprocessed `0.Inbox/` images are visible under **Pending in Inbox** in `/raw` until archived.
- **Guardrail**: Existing `0.Inbox/` Markdown `process-notes` flows, `3.Resources/0.Raw/` book/article `list_raw`/`convert_raw`/`find_passages` tests, `/`, `/plans`, `/climb` views, and `apps/cli` tests pass without regression.

## 7. Constraints & Non-Functional Requirements

- **Vault & privacy boundary**: `vault-view-server` serves handwritten images strictly on loopback (`127.0.0.1`) and rejects any path traversal or reads outside `0.Inbox/` and `3.Resources/0.Raw/Handwritten/` (_Source: DEC-AIC-0061 §Decision_, _Source: DEC-AIC-0074 §Decision_).
- **MCP ownership & write safety**: All vault discovery, image reads, and writes flow through `vault-mcp-server` with preview-before-write (`execute: false` → confirm → `execute: true`) (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0029 §Decision_).
- **Supported formats**: Strict whitelist of `.png`, `.jpg`, `.jpeg`, and `.webp` in v1.
- **Architecture boundaries**: Backend changes respect hexagonal boundaries (`domain` ← `application` ← `adapter` ← `app`) with zero external imports in `domain`/`application` (_Source: DEC-AIC-0051 §Decision_, _Source: DEC-AIC-0052 §Decision_); frontend changes follow `vault-view` Angular layered standards (`OnPush`, typed component taxonomy, lazy-loaded feature library, separate `.css` files) (_Source: DEC-AIC-0062 §Decision_, _Source: DEC-AIC-0063 §Decision_).
- **Testability**: All automated tests for domain, application, MCP server, view server, and `vault-view` remain zero-network and run in-memory or against temporary vaults.

## 8. Non-Goals

- **Functional non-goals**:
  - Uploading images via `vault-view` UI into `0.Inbox/` (deferred to v2).
  - Local offline OCR or Ollama vision transcription inside `coach` CLI or `vault-mcp-server` (deferred to v2).
  - HEIC, PDF scan, or non-image binary formats in v1.
  - Displaying book/article `3.Resources/0.Raw/` sources in the `/raw` gallery in v1.
  - In-browser image editing, cropping, rotation, or handwriting annotation.
- **Non-functional non-goals**:
  - Server-side image compression, thumbnail transcoding pipelines, or EXIF stripping in v1.
  - Mobile capture app or custom cloud sync daemon (relies on existing Obsidian/OS sync into `0.Inbox/`).

## 9. Open Questions

- [ ] What exact per-image maximum file size cap (e.g., ~10 MB) should `vault-mcp-server` enforce when returning image payloads over stdio MCP? — _Needed before: implementation_
