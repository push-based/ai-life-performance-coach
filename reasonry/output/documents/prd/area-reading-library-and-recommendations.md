# PRD: Specialized Reading Area, Library Tracker, Basal Recommendations & /reading View

- **Target Issue**: `#192`
- **Status**: `shaped`
- **Tier**: Tier 2 (Full Brownfield PRD)
- **Affected Packages**: `libs/vault/domain`, `libs/vault/application`, `apps/vault-mcp-server`, `libs/vault/adapter-view`, `apps/vault-view-server`, `apps/vault-view`, `libs/vault-view/*` (new `feat-reading`), `skills/reading/`, `.agents/definitions/reading.json`, `docs/guide/`
- **Related ADRs**: `DEC-AIC-0009`, `DEC-AIC-0025`, `DEC-AIC-0048`, `DEC-AIC-0051`, `DEC-AIC-0052`, `DEC-AIC-0059`, `DEC-AIC-0060`, `DEC-AIC-0061`, `DEC-AIC-0062`, `DEC-AIC-0063`, `DEC-AIC-0068`, `DEC-AIC-0074`, `DEC-AIC-0078`, `DEC-AIC-0088`, `DEC-AIC-0095`, `DEC-AIC-0097`

## 1. Context & Problem Statement

Askesis recently introduced a reusable PARA Area personalization pattern (`type: area-profile` under `2.Areas/<Area>/Profile.md`, opt-in `webAccess` on dedicated Area agents, Basal `rank_decisions` integration, and dedicated `vault-view` Area tabs) starting with the Learning Area (_Source: DEC-AIC-0097 §Decision (decision, draft)_). Existing book workflows (`source` agent + `3.Resources/0.Raw/`) focus on converting and distilling raw ebooks and articles into Concepts (_Source: DEC-AIC-0088 §Decision (decision, draft)_, _Source: DEC-AIC-0095 §Decision (decision, draft)_).

However, solo life-vault readers lack a lightweight, dedicated **Reading Area** (`2.Areas/Reading/`) to curate and track what they are currently reading, have already read, and plan to read in a given year across two distinct tracks:

- **Growth / Learning** — non-fiction books and articles grouped by category, content, and how they relate to personal growth (`2.Areas/Learning/Skills/`, PARA Areas, and Goals).
- **Fun / Fiction** — fiction books and comics (fantasy, sci-fi, etc.) read for enjoyment.

Without a structured Reading library and profile, generative models lack grounded taste and growth context to discover new candidates on the internet and rank them objectively with Basal (`rank_decisions`), and users have no dedicated `/reading` shelf in `vault-view` before deciding later whether a book or article deserves full distillation and expression.

**What must NOT break**:
- All vault reads and writes remain owned by `vault-mcp-server` and `vault-view-server` with preview-before-write safety (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision (decision, draft)_).
- `vault-mcp-server` remains strictly offline / zero-network and `vault-view-server` remains loopback-only (`127.0.0.1`) (_Source: DEC-AIC-0074 §Decision_).
- Existing `source` agent (`ingest`, `synthesize`, `group`, `process-notes`), `learning` Area (`2.Areas/Learning/`, `/learning`, _Source: DEC-AIC-0097 §Decision (decision, draft)_), `learn` / `exam` / `teach` / `writing` / `planning` agents, Tier 2 sparring privacy (_Source: DEC-AIC-0025 §Decision_), Expressions (_Source: DEC-AIC-0095 §Decision (decision, draft)_), and all existing `vault-view` routes remain regression-free.

## 2. Personas & Surface Boundaries

- **Primary persona**: Solo Obsidian life-vault reader using AI harness agents (Antigravity, Claude Code, etc.) who wants a personalized Reading Area to organize yearly Growth (non-fiction books and articles) and Fun (fiction books and comics) shelves, get context-aware web recommendations ranked by Basal, flag strong distillation candidates for later `source`/`writing` handoff, and browse their library visually in `vault-view`.
- **Touched surfaces & Nx packages**:
  - `libs/vault/domain` (`scope:vault`, `architecture:hexagonal`, `type:domain`) — pure `type: reading` recognition, track/format/status/year/rating/page-progress/link metadata rules, and exclusion from Climb, sparring, raw reading lists, and Tier 2 payloads (_Source: DEC-AIC-0052 §Decision_).
  - `libs/vault/application` (`scope:vault`, `architecture:hexagonal`, `type:application`) — use cases for listing and preview-then-confirm upserting `type: reading` notes under `2.Areas/Reading/Library/`, resolving optional links to `raw_source`, `skills`, `areas`, `goals`, and linked Concepts/Expressions, and building the `/reading` view payload.
  - `apps/vault-mcp-server` (`scope:vault`, `architecture:hexagonal`, `type:app`) — offline preview-then-confirm MCP tools (`list_reading`, `upsert_reading`, reusing `get_area_profile` / `upsert_area_profile`), plus `TOOL_PROFILES.reading` synced via `npm run agents:sync` (_Source: DEC-AIC-0061 §Decision (decision, draft)_, _Source: DEC-AIC-0078 §Decision_).
  - `libs/vault/adapter-view` and `apps/vault-view-server` (`scope:vault`, `architecture:hexagonal`) — serve read-only Reading Area profile and library payloads over loopback (`127.0.0.1`) (_Source: DEC-AIC-0061 §Decision (decision, draft)_, _Source: DEC-AIC-0074 §Decision_).
  - `apps/vault-view` and `libs/vault-view/*` (`scope:vault-view`, `architecture:layered`) — new lazy-loaded `/reading` route (`libs/vault-view/feat-reading`) displaying the Area Profile banner, Growth vs. Fun tabs/filters, status shelves, year & category filters, page progress, and inspector drawer with 1-click Graph (`/`) deep-links (_Source: DEC-AIC-0059 §Decision (decision, draft)_, _Source: DEC-AIC-0062 §Decision (decision, draft)_, _Source: DEC-AIC-0063 §Decision (decision, draft)_).
  - `skills/reading/` & `.agents/definitions/reading.json` — dedicated `reading` Area agent (opt-in `webAccess: true`, _Source: DEC-AIC-0097 §Decision (decision, draft)_) and skills for Reading profile setup, library management, context-aware web discovery + Basal `rank_decisions` ranking, and distillation-candidate handoff.
  - `docs/guide/` — single-home user documentation for the Reading Area workflow and `/reading` view (_Source: DEC-AIC-0060 §Decision_).
- **Untouched boundaries**:
  - `apps/cli` (no built-in local Ollama CLI agent in v1), `libs/askesis/adapter-gemini`, `apps/askesis-mcp-server` core protocol (reused via existing `rank_decisions`), `Plans/` scheduling tools, `3.Resources/0.Raw/` ingestion pipeline (`source`), and browser write endpoints on `vault-view-server`.

## 3. User Flow & Business Logic Delta

**Business logic delta**: Extend the reusable `type: area-profile` convention (`DEC-AIC-0097`) to a specialized Reading Area (`2.Areas/Reading/`) with first-class `type: reading` library notes (`growth` vs. `fun` tracks; `book`, `article`, `comic` formats; `planned | reading | read | paused | dropped` statuses; yearly shelves, ratings, page progress, and optional `distill_candidate` / `raw_source` / `skills` / `areas` links) that feed context-aware web discovery + Basal `rank_decisions` and a read-only `/reading` view in `vault-view`, while keeping `type: reading` isolated from raw reading ingestion, Climb, and Tier 2 sparring.

**Step-by-step delta user flow**:
1. The user initializes or updates their private `2.Areas/Reading/Profile.md` (`type: area-profile`) with reading preferences, favorite growth categories and fiction genres, preferred formats, and yearly reading intent.
2. Through the new `reading` Area agent (`.agents/definitions/reading.json` + `skills/reading/`), the user adds and updates `type: reading` notes under `2.Areas/Reading/Library/` with track (`growth | fun`), format (`book | article | comic`), status (`planned | reading | read | paused | dropped`), categories/genres, `target_year` / `finished_year`, optional rating (1–5), optional page progress (`current_page` / `total_pages`), short takeaways / "why it matters", and optional links (`raw_source`, `skills`, `areas`, `goals`) via preview-then-confirm MCP tools.
3. As the library grows, the user asks the `reading` agent to discover new book, article, or comic candidates on the internet grounded in their Reading profile and library history, rank candidates with Basal (`rank_decisions`), and preview adding chosen items to `planned`.
4. When a growth book or article looks worth distilling later, the user flags `distill_candidate: true` (and links `raw_source` once ingested via `source`), surfacing linked Concepts and Expressions when present without duplicating distillation or writing inside the `reading` agent.
5. The user opens `/reading` in `vault-view` to browse their Area Profile banner, Growth vs. Fun tabs/filters, status shelves, year & category filters, page progress, and inspector drawer with 1-click links into Graph (`/`).

## 4. Functional Requirements (`FR-NNN`)

- **FR-001** (`Change: new`): **Reading Area Profile & Dedicated `reading` Agent** — Reuse `type: area-profile` (`2.Areas/Reading/Profile.md`, _Source: DEC-AIC-0097 §Decision (decision, draft)_) loaded by a new dedicated `reading` Area agent (`.agents/definitions/reading.json` with opt-in `webAccess: true`, `TOOL_PROFILES.reading`, and `skills/reading/`) synced across harnesses via `npm run agents:sync` (_Source: DEC-AIC-0078 §Decision_).
  - _Socratic challenge outcome_: **Keep as-is** — reusing `type: area-profile` validates the multi-Area personalization pattern; whether Reading adds optional top-level profile fields is tracked in `## Open Questions`.
- **FR-002** (`Change: new`): **Reading Library Domain Model (`type: reading`) & Offline MCP Tools** — Recognize `type: reading` notes under `2.Areas/Reading/Library/` capturing title, author, `track` (`growth | fun`), `format` (`book | article | comic`), `status` (`planned | reading | read | paused | dropped`), `categories` / `genres`, `target_year`, `finished_year`, optional `rating` (1–5), optional page progress (`current_page` / `total_pages`), `distill_candidate`, optional links (`raw_source`, `skills`, `areas`, `goals`), and short takeaway / "why it matters" body, managed through offline preview-then-confirm MCP tools (`list_reading`, `upsert_reading`, plus `get_area_profile` / `upsert_area_profile`) (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0074 §Decision_).
  - _Socratic challenge outcome_: **Keep as-is** — optional `url` / `estimated_minutes` fields for `format: article` are tracked in `## Open Questions`.
- **FR-003** (`Change: new`): **Context-Aware Web Discovery & Basal Ranking** — Add a Reading Area skill that reads `2.Areas/Reading/Profile.md` and `2.Areas/Reading/Library/` as context to search the internet for new book, article, or comic candidates, rank them with Basal (`rank_decisions` / `decide-rank`) under the loopback-only privacy policy (_Source: DEC-AIC-0074 §Decision_), and preview adding selected items as `planned`.
  - _Socratic challenge outcome_: **Keep as-is** — context-summarization strategy for large libraries (50+ items) is tracked in `## Open Questions`.
- **FR-004** (`Change: new`): **Distillation & Expression Handoff Metadata** — Support `distill_candidate: boolean` and optional `raw_source` linking (`3.Resources/0.Raw/...`) on `type: reading` notes, surfacing linked Concepts and Expressions when present (_Source: DEC-AIC-0095 §Decision (decision, draft)_) while delegating actual raw ingestion, synthesis, and writing to `source` and `writing`.
  - _Socratic challenge outcome_: **Keep as-is** — keeps `reading` lightweight while preserving a clean bridge to `source` and `writing`.
- **FR-005** (`Change: new`): **Read-Only `/reading` Route in `vault-view`** — Serve a loopback-only reading payload from `vault-view-server` and add a lazy-loaded `/reading` route (`libs/vault-view/feat-reading`, _Source: DEC-AIC-0062 §Decision (decision, draft)_, _Source: DEC-AIC-0063 §Decision (decision, draft)_) with an Area Profile banner, Growth vs. Fun track tabs/filters, status shelves (`reading`, `planned`, `read`, plus `paused`/`dropped`), year & category filters, page-progress indicators, and an inspector drawer with 1-click links into Graph (`/`).
  - _Socratic challenge outcome_: **Keep as-is** — responsive nav layout for a 6th top-shell tab is tracked in `## Open Questions`.
- **FR-006** (`Change: preserved`): **Preserved Vault, Source, Learning, Privacy & Planning Contracts** — Preserve single-owner vault servers (_Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision (decision, draft)_), preview-before-write (_Source: DEC-AIC-0009 §Decision_), zero-network `vault-mcp-server` & loopback-only `vault-view-server` (_Source: DEC-AIC-0074 §Decision_), Tier 2 privacy (_Source: DEC-AIC-0025 §Decision_), existing `source`, `learning` (_Source: DEC-AIC-0097 §Decision (decision, draft)_), `learn`, `exam`, `teach`, `writing`, and `planning` agents, and existing `vault-view` routes; `type: reading` notes never enter `due_for_review`, `record_session`, `tier2_payload`, or `list_raw`.
  - _Socratic challenge outcome_: **Keep as-is** — Graph (`/`) node visibility for `type: reading` is tracked in `## Open Questions`.

## 5. User Stories & Acceptance Criteria (`US-NN`)

- [ ] **US-01** (`FR-001`): **Given** a vault with `2.Areas/Reading/Profile.md` (`type: area-profile`), **When** the user invokes the `reading` Area agent, **Then** the agent loads private reading preferences and goals without modifying `learning` or `source` agents.
- [ ] **US-02** (`FR-002`): **Given** a user adding or updating a book, article, or comic via `upsert_reading`, **When** `execute: false` runs followed by `execute: true` with `versions`, **Then** a `type: reading` note under `2.Areas/Reading/Library/` is previewed and written with track, format, status, categories/genres, year, optional rating, optional page progress, and links while `vault-mcp-server` makes zero network calls.
- [ ] **US-03** (`FR-003`): **Given** a populated Reading profile and library, **When** the user asks the `reading` agent for new book, article, or comic recommendations, **Then** the agent searches the web using library context, ranks candidates via Basal (`rank_decisions`), and previews adding chosen items as `planned`.
- [ ] **US-04** (`FR-004`): **Given** a `type: reading` item flagged `distill_candidate: true` and linked to a `raw_source`, **When** the library is indexed, **Then** the item exposes its distillation candidate status and linked `raw_source` (and derived Concepts/Expressions when present) while leaving ingestion and writing to `source` and `writing`.
- [ ] **US-05** (`FR-005`): **Given** a vault containing Growth and Fun reading items across multiple years and statuses, **When** the user opens `/reading` in `vault-view`, **Then** they see the Area Profile banner, Growth/Fun track filters, status shelves, year & category filters, page progress, and an inspector drawer with 1-click links into Graph (`/`).
- [ ] **US-06** (`FR-006`): **Given** a vault containing `type: reading` notes alongside Books, Courses, Concepts, Skills, Expressions, and Plans, **When** `vault-mcp-server`, `vault-view-server`, and `askesis` run, **Then** all existing flows behave identically and `type: reading` notes never appear in `due_for_review`, `record_session`, `tier2_payload`, or `list_raw`.

## 6. Success Criteria

- **Primary**: A user sets up `2.Areas/Reading/Profile.md`, tracks Growth (non-fiction books/articles) and Fun (fiction books/comics) items under `2.Areas/Reading/Library/` across `planned | reading | read | paused | dropped` with ratings, takeaways, and page progress, uses the `reading` agent to discover & Basal-rank new candidates from their library context, flags distillation candidates for later handoff, and browses their shelves at `/reading` in `vault-view`.
- **Secondary**: `type: area-profile` is reused cleanly across a second PARA Area (`Reading`) without breaking `Learning`, and `/reading` links directly into Graph (`/`) for linked raw sources, skills, concepts, and expressions.
- **Guardrail**: Existing `source` agent, `learning` Area (`/learning`), `learn`/`exam`/`teach`/`writing`/`planning` agents, Tier 2 sparring privacy, `vault-mcp-server` zero-network boundary, and all existing `vault-view` routes pass without regression.

## 7. Constraints & Non-Functional Requirements

- **Vault ownership & preview-before-write**: All vault reads and writes flow through `vault-mcp-server` and `vault-view-server` with preview-before-write (`execute: false` → confirm → `execute: true` with `versions`) (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision (decision, draft)_).
- **Offline & privacy boundary**: `vault-mcp-server` makes zero network calls; `vault-view-server` runs strictly on loopback (`127.0.0.1`) (_Source: DEC-AIC-0074 §Decision_); `type: reading` notes never enter the Tier 2 judge payload (_Source: DEC-AIC-0025 §Decision_); Basal vault-context sharing obeys the loopback-only privacy policy.
- **Architecture boundaries**: Hexagonal boundaries in `libs/vault/*` (`domain` ← `application` ← `adapter` ← `app`, zero external or Node built-in imports in `domain`/`application`, _Source: DEC-AIC-0051 §Decision_, _Source: DEC-AIC-0052 §Decision_) and Angular layered standards in `vault-view` (`OnPush`, typed component taxonomy, separate `.css` files, _Source: DEC-AIC-0062 §Decision (decision, draft)_, _Source: DEC-AIC-0063 §Decision (decision, draft)_).
- **Agent definition sync**: `.agents/definitions/reading.json` and `skills/reading/` stay in sync across Antigravity and Claude Code via `npm run agents:sync` and `npm run agents:check` (_Source: DEC-AIC-0078 §Decision_).
- **Testability**: All automated tests across `libs/vault/*`, `apps/vault-mcp-server`, `apps/vault-view-server`, `apps/vault-view`, and `libs/vault-view/*` run deterministically with zero network access.

## 8. Non-Goals

- **Functional non-goals**:
  - `Plans/` Q/M/W/D reading scheduling skill (deferred to v2; v1 uses a lightweight yearly shelf).
  - Direct raw ebook/article ingestion or concept synthesis inside the `reading` agent (delegated to existing `source` and `writing` agents).
  - Inline browser status/rating write endpoints on `/reading` in `vault-view` (v1 `/reading` is read-only).
  - External bulk import (e.g., Goodreads CSV or Kindle highlights import).
  - Built-in local Ollama CLI agent in `apps/cli`.
- **Non-functional non-goals**:
  - Auto-migrating existing book/raw notes in a user's vault without explicit preview and confirmation.

## 9. Open Questions

- [ ] Should `2.Areas/Reading/Profile.md` stay strictly on the existing `DEC-AIC-0097` `type: area-profile` frontmatter fields (placing reading-specific targets/genres inside `preferences` / `priorities` + Markdown body), or add optional top-level fields such as `yearly_book_target`? — _Needed before: implementation_
- [ ] For `format: article`, should `type: reading` include optional `url` and `estimated_minutes` fields alongside optional `current_page` / `total_pages` for books and comics? — _Needed before: implementation_
- [ ] When a Reading library grows beyond ~50 items, what context-summarization strategy should the discovery skill use (e.g., filtering by track, top-rated items, and recent reads) before searching the web and calling Basal `rank_decisions`? — _Needed before: implementation_
- [ ] Should `type: reading` notes appear as nodes in the main Vault Link Graph (`/`) when linked to `raw_source` / `skills` / `areas`, or stay scoped to `/reading` with 1-click deep-links to linked nodes in Graph (`/`)? — _Needed before: implementation_
- [ ] With `/reading` adding a 6th top-shell tab in `vault-view` (`Graph`, `Plans`, `Climb`, `Raw`, `Learning`, `Reading`), what responsive nav layout keeps narrow viewports uncluttered? — _Needed before: implementation_
