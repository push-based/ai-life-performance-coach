# PRD: Reading Area v2 — Plans Scheduling, Interactive /reading Edits, Bulk & lubimyczytac.pl Import, and Yearly Analytics

- **Target Issue**: `#193`
- **Status**: `shaped`
- **Tier**: Tier 2 (Full Brownfield PRD)
- **Affected Packages**: `libs/vault/domain`, `libs/vault/application`, `apps/vault-mcp-server`, `libs/vault/adapter-view`, `apps/vault-view-server`, `libs/vault-view/data-access`, `libs/vault-view/feat-reading`, `skills/reading/`, `.agents/definitions/reading.json`, `docs/guide/`
- **Related ADRs**: `DEC-AIC-0009`, `DEC-AIC-0025`, `DEC-AIC-0048`, `DEC-AIC-0051`, `DEC-AIC-0052`, `DEC-AIC-0060`, `DEC-AIC-0061`, `DEC-AIC-0062`, `DEC-AIC-0063`, `DEC-AIC-0068`, `DEC-AIC-0074`, `DEC-AIC-0078`, `DEC-AIC-0097`
- **Prerequisite Issue**: `#192`

## 1. Context & Problem Statement

Issue `#192` introduces the v1 Reading Area (`2.Areas/Reading/Profile.md`, `type: reading` library notes under `2.Areas/Reading/Library/`, dedicated `reading` agent with web discovery + Basal `rank_decisions`, distillation-candidate metadata, and a read-only `/reading` view in `vault-view`), extending the reusable `type: area-profile` pattern (_Source: DEC-AIC-0097 §Decision (decision, draft)_).

Once a reader actively maintains a Reading library across Growth (non-fiction books and articles) and Fun (fiction books and comics), four concrete gaps remain:

- Turning a multi-hundred-page book into realistic weekly and daily reading sessions inside `Plans/` (`Q/M/W/D`) is manual, making ambitious yearly reading lists easy to stall.
- Updating quick operational fields (`status`, `current_page`, `rating`, `distill_candidate`) while browsing `/reading` requires switching back to Obsidian or an agent chat because v1 `/reading` is read-only.
- Readers migrating an existing book history — whether from Goodreads CSV exports, Markdown reading lists, or Polish `lubimyczytac.pl` user profiles — must add items one by one, delaying the library context that powers generative discovery and Basal ranking.
- There is no derived yearly reading recap or analytics view (books/pages finished per year, Growth vs. Fun ratio, category/genre distribution, average rating, distillation-candidate conversion) to inform yearly reviews and next-year goals.

**What must NOT break**:
- All `#192` v1 `type: reading` frontmatter and `type: area-profile` contracts (_Source: DEC-AIC-0097 §Decision (decision, draft)_).
- Single-owner vault servers with preview-before-write safety (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision (decision, draft)_).
- Strictly offline / zero-network `vault-mcp-server` and loopback-only (`127.0.0.1`) `vault-view-server` (_Source: DEC-AIC-0074 §Decision_).
- Tier 2 sparring privacy (_Source: DEC-AIC-0025 §Decision_), existing `source`, `learning`, `learn`, `exam`, `teach`, `writing`, and `planning` workflows, and exclusion of `type: reading` notes from `due_for_review`, `record_session`, `tier2_payload`, and `list_raw`.

## 2. Personas & Surface Boundaries

- **Primary persona**: Solo Obsidian life-vault reader using AI harness agents (Antigravity, Claude Code, etc.) and `vault-view` who wants to bulk-import existing reading histories (including Goodreads CSV, Markdown lists, and `lubimyczytac.pl` profiles), schedule books into `Plans/` Q/M/W/D tasks, update reading progress inline from `/reading`, and review yearly reading analytics.
- **Touched surfaces & Nx packages**:
  - `libs/vault/domain` (`scope:vault`, `architecture:hexagonal`, `type:domain`) — pure Goodreads CSV / Markdown / structured JSON import normalization and deduplication rules, plus derived yearly reading analytics calculations (_Source: DEC-AIC-0052 §Decision_).
  - `libs/vault/application` (`scope:vault`, `architecture:hexagonal`, `type:application`) — use cases for `importReading` (preview-then-confirm with `versions`), version-checked operational updates to `type: reading` notes, and derived yearly reading analytics payloads.
  - `apps/vault-mcp-server` (`scope:vault`, `architecture:hexagonal`, `type:app`) — offline `import_reading` and reading-analytics MCP tools wired into `TOOL_PROFILES.reading` (_Source: DEC-AIC-0061 §Decision (decision, draft)_, _Source: DEC-AIC-0078 §Decision_).
  - `libs/vault/adapter-view` and `apps/vault-view-server` (`scope:vault`, `architecture:hexagonal`) — loopback-only (`127.0.0.1`) validated, version-checked write endpoint(s) for inline `/reading` operational updates plus analytics data in `GET /reading.json` (_Source: DEC-AIC-0074 §Decision_).
  - `libs/vault-view/data-access` and `libs/vault-view/feat-reading` (`scope:vault-view`, `architecture:layered`) — inline status/page/rating/distill-candidate controls and yearly reading analytics/recap panels in `/reading` (_Source: DEC-AIC-0062 §Decision (decision, draft)_, _Source: DEC-AIC-0063 §Decision (decision, draft)_).
  - `skills/reading/` & `.agents/definitions/reading.json` — new `schedule-reading` skill (composing on `Plans/` tools) and `import-reading` / `lubimyczytac.pl` browser-assisted extraction skill (using `chrome-devtools-mcp` in the user's visible browser session).
  - `docs/guide/` — single-home documentation updates for Reading v2 scheduling, inline edits, bulk/`lubimyczytac.pl` import, and yearly analytics (_Source: DEC-AIC-0060 §Decision_).
- **Untouched boundaries**:
  - `apps/cli` (deferred unless promoted from Open Questions), `libs/askesis/adapter-gemini`, `apps/askesis-mcp-server` core protocol, `3.Resources/0.Raw/` ingestion & Kindle highlights distillation (`source`), and headless/credentialed anti-bot bypassing.

## 3. User Flow & Business Logic Delta

**Business logic delta**: Extend the `#192` Reading Area (`2.Areas/Reading/`) with `Plans/` Q/M/W/D reading scheduling (`schedule-reading`), loopback-only inline status/page/rating/distill-candidate edits in `/reading`, strictly offline preview-then-confirm bulk import (`import_reading` supporting Goodreads CSV, structured Markdown lists, and `chrome-devtools-mcp` extracted `lubimyczytac.pl` profile shelves) with deduplication, and derived yearly reading analytics across MCP and `/reading`, while preserving all `#192` schemas, zero-network `vault-mcp-server`, loopback-only `vault-view-server`, and Tier 2 privacy guarantees.

**Step-by-step delta user flow**:
1. The user imports an existing book history either from a local Goodreads CSV / Markdown reading list, or by having the `reading` agent read their `lubimyczytac.pl` profile shelves via `chrome-devtools-mcp` in the user's visible browser session (with the user handling any login/cookie/anti-bot prompts directly). The agent calls the strictly offline `import_reading` MCP tool (`execute: false` deduplication preview → confirm → `execute: true` with `versions`) to write `type: reading` notes under `2.Areas/Reading/Library/`.
2. For an active or planned book/comic, the user runs the `schedule-reading` skill, which reads `total_pages` / remaining pages and `2.Areas/Reading/Profile.md` weekly capacity to preview distributing reading tasks across `Plans/` (`Q/M/W/D` via `plan_period`, `plan_days`, `add_tasks`).
3. While reading, the user opens `/reading` in `vault-view` and updates `status`, `current_page`, `rating`, or `distill_candidate` inline over loopback (`127.0.0.1`) with version-checked persistence.
4. During weekly, monthly, or yearly reviews, the user inspects derived yearly reading analytics (books/articles/comics finished, pages read, Growth vs. Fun ratio, category breakdown, average ratings, distillation-candidate conversion) via MCP or directly in `/reading`.

## 4. Functional Requirements (`FR-NNN`)

- **FR-001** (`Change: new`): **`Plans/` Reading Scheduling Skill (`schedule-reading`)** — Add a Reading Area skill that splits an active or planned book/comic (using `total_pages` / remaining pages and `2.Areas/Reading/Profile.md` weekly capacity) into realistic Quarter, Month, Week, and Day plans/tasks via existing `Plans/` tools (`plan_period`, `plan_days`, `add_tasks`) with preview-then-confirm safety (_Source: DEC-AIC-0009 §Decision_).
  - _Socratic challenge outcome_: **Keep as-is** — default task ownership (`2.Areas/Reading/` vs. per-book `1.Projects/`) is tracked in `## Open Questions`.
- **FR-002** (`Change: modified`): **Interactive `/reading` View in `vault-view`** — Currently `/reading` (`#192`) is read-only → add loopback-only write endpoints on `vault-view-server` (`127.0.0.1`, _Source: DEC-AIC-0074 §Decision_) and inline controls in `/reading` so users can update `status`, `current_page` / `total_pages`, `rating`, and `distill_candidate` directly from the browser with validated, version-checked persistence.
  - _Socratic challenge outcome_: **Keep as-is** — whether browser writes also include creating new `type: reading` notes is tracked in `## Open Questions`.
- **FR-003** (`Change: new`): **Offline Bulk Library Import (`import_reading`) & `lubimyczytac.pl` Browser-Assisted Skill** — Expose a strictly offline preview-then-confirm MCP tool (`execute: false` → `versions` → `execute: true`, _Source: DEC-AIC-0009 §Decision_) that imports local Goodreads CSV exports, structured Markdown reading lists, or agent-extracted structured JSON records into `type: reading` notes under `2.Areas/Reading/Library/` (deduplicating against existing entries and mapping shelves, ratings, page counts, and years). Pair it with a Reading Area skill that uses `chrome-devtools-mcp` in the user's visible browser session to read `lubimyczytac.pl` profile shelves (e.g., *Przeczytane*, *Teraz czytam*, *Chcę przeczytać*) and pass the extracted records into `import_reading` while keeping `vault-mcp-server` strictly zero-network (_Source: DEC-AIC-0074 §Decision_) and leaving any login/cookie/anti-bot prompts to the user in the browser.
  - _Socratic challenge outcome_: **Keep as-is** — default `lubimyczytac.pl` shelf-to-status and Polish category-to-track (`growth | fun`) mapping rules are tracked in `## Open Questions`.
- **FR-004** (`Change: new`): **Yearly Reading Analytics & Recap** — Compute derived reading statistics in `libs/vault/application` (books/articles/comics finished per year, total pages read, Growth vs. Fun ratio, category/genre breakdown, average rating, distillation-candidate conversion count) exposed via MCP and rendered as a recap/analytics section in `/reading`.
  - _Socratic challenge outcome_: **Keep as-is** — whether page totals count only finished (`status: read`) items or also in-progress `current_page` is tracked in `## Open Questions`.
- **FR-005** (`Change: preserved`): **Preserved `#192` v1 Reading, Vault, Privacy & Planning Contracts** — Preserve `#192` `type: reading` frontmatter compatibility, `type: area-profile` (_Source: DEC-AIC-0097 §Decision (decision, draft)_), single-owner vault servers (_Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision (decision, draft)_), preview-before-write (_Source: DEC-AIC-0009 §Decision_), zero-network `vault-mcp-server` & loopback-only `vault-view-server` (_Source: DEC-AIC-0074 §Decision_), Tier 2 privacy (_Source: DEC-AIC-0025 §Decision_), and existing `source`/`learning`/`planning` workflows; `type: reading` notes never enter `due_for_review`, `record_session`, `tier2_payload`, or `list_raw`.
  - _Socratic challenge outcome_: **Keep as-is** — strict regression guardrail across `#192` and existing vault domains.

## 5. User Stories & Acceptance Criteria (`US-NN`)

- [ ] **US-01** (`FR-001`): **Given** an active or planned `type: reading` book with `total_pages` and a `2.Areas/Reading/Profile.md` weekly capacity, **When** the user runs `schedule-reading`, **Then** the agent previews distributing reading tasks across Quarter, Month, Week, and Day plans via existing `Plans/` tools and writes only after confirmation.
- [ ] **US-02** (`FR-002`): **Given** a user viewing `/reading` in `vault-view` served on `127.0.0.1`, **When** they update an item's `status`, `current_page`, `rating`, or `distill_candidate`, **Then** `vault-view-server` validates and persists the change to the note's frontmatter without altering its Markdown body and refreshes the UI state.
- [ ] **US-03** (`FR-003`): **Given** a local Goodreads CSV export or structured Markdown reading list, **When** `import_reading` runs with `execute: false` followed by `execute: true` with `versions`, **Then** new `type: reading` notes are previewed and created under `2.Areas/Reading/Library/` while duplicates are skipped/reported and `vault-mcp-server` makes zero network calls.
- [ ] **US-04** (`FR-003`): **Given** a `lubimyczytac.pl` user profile open in the user's browser via `chrome-devtools-mcp`, **When** the `reading` agent extracts shelf entries and calls `import_reading` (`execute: false` → `execute: true` with `versions`), **Then** extracted books are mapped to `type: reading` statuses/ratings/years, deduplicated, previewed, and written to `2.Areas/Reading/Library/` while `vault-mcp-server` makes zero network calls.
- [ ] **US-05** (`FR-004`): **Given** a vault containing Growth and Fun reading items across multiple years, **When** the user queries reading analytics via MCP or opens `/reading`, **Then** derived counts (finished items per year, pages read, Growth vs. Fun ratio, category breakdown, average rating, distillation candidates) match the underlying vault notes deterministically.
- [ ] **US-06** (`FR-005`): **Given** a vault with Reading v2 writes, imports, and scheduled tasks alongside Books, Courses, Concepts, Skills, Expressions, and Plans, **When** `vault-mcp-server`, `vault-view-server`, and `askesis` run, **Then** all v1 `#192` and existing vault contracts behave without regression and `type: reading` notes never enter `due_for_review`, `record_session`, `tier2_payload`, or `list_raw`.

## 6. Success Criteria

- **Primary**: A user bulk-imports an existing Goodreads CSV, Markdown list, or `lubimyczytac.pl` profile offline with deduplication preview, schedules an active book into `Plans/` Q/M/W/D tasks via `schedule-reading`, updates `status`/`current_page`/`rating`/`distill_candidate` inline from `/reading` in `vault-view`, and reviews accurate yearly reading analytics across MCP and `/reading`.
- **Secondary**: Inline browser updates reject stale concurrent writes cleanly without corrupting Markdown frontmatter or body content, and bulk import is idempotent when re-run on the same export or `lubimyczytac.pl` profile.
- **Guardrail**: All `#192` Reading v1 flows, `Plans/` workflows, `source`/`learning`/`learn`/`exam`/`teach`/`writing` agents, Tier 2 sparring privacy, `vault-mcp-server` zero-network boundary, and loopback-only `vault-view-server` guarantees pass without regression.

## 7. Constraints & Non-Functional Requirements

- **Vault ownership & concurrency**: All vault writes flow through `vault-mcp-server` (preview-then-confirm with `versions`, _Source: DEC-AIC-0009 §Decision_) or loopback-only `vault-view-server` (`127.0.0.1`, version-checked) (_Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision (decision, draft)_).
- **Offline & privacy boundary**: `vault-mcp-server` makes zero network calls; `vault-view-server` runs strictly on loopback (`127.0.0.1`) (_Source: DEC-AIC-0074 §Decision_); `lubimyczytac.pl` extraction happens strictly in the harness agent via `chrome-devtools-mcp` in the user's visible browser session without bypassing login or anti-bot gates; `type: reading` notes never enter the Tier 2 judge payload (_Source: DEC-AIC-0025 §Decision_).
- **Architecture boundaries**: Hexagonal boundaries in `libs/vault/*` (zero external or Node built-in imports in `domain`/`application`, _Source: DEC-AIC-0051 §Decision_, _Source: DEC-AIC-0052 §Decision_) and Angular layered standards in `vault-view` (`OnPush`, separate `.css` files, _Source: DEC-AIC-0062 §Decision (decision, draft)_, _Source: DEC-AIC-0063 §Decision (decision, draft)_).
- **Agent definition sync**: `.agents/definitions/reading.json` and `skills/reading/` stay in sync via `npm run agents:sync` and `npm run agents:check` (_Source: DEC-AIC-0078 §Decision_).
- **Testability**: All automated tests run deterministically with zero network access (testing Goodreads CSV, Markdown, and `lubimyczytac.pl`-shaped JSON payloads offline).

## 8. Non-Goals

- **Functional non-goals**:
  - Headless credentialed scraping or bypassing login/CAPTCHA/anti-bot gates on Goodreads, `lubimyczytac.pl`, StoryGraph, or Amazon/Kindle (browser extraction runs only in the user's interactive browser session via `chrome-devtools-mcp`).
  - Kindle highlights ingestion into `3.Resources/0.Raw/` (remains owned by the `source` agent and distillation workflows).
  - Built-in local Ollama CLI agent in `apps/cli` (deferred unless promoted from Open Questions).
- **Non-functional non-goals**:
  - Auto-migrating or overwriting existing `type: reading` notes during bulk import without explicit preview and confirmation.

## 9. Open Questions

- [ ] Should `schedule-reading` attach reading tasks directly to `2.Areas/Reading/` by default (with an optional Project link), or automatically create a `1.Projects/` note per scheduled book? — _Needed before: implementation_
- [ ] Should interactive `/reading` in `vault-view` limit browser writes to lightweight operational fields (`status`, `current_page`, `rating`, `distill_candidate`), or also support creating new `type: reading` items from the browser? — _Needed before: implementation_
- [ ] What exact `lubimyczytac.pl` shelf-to-status and Polish category/genre-to-track (`growth | fun`) mapping rules should the extraction skill apply by default (e.g., prompting the user to confirm `growth` vs. `fun` classification during preview)? — _Needed before: implementation_
- [ ] Should page-count analytics count only finished (`status: read`) items with `total_pages`, or also include `current_page` from `reading` / `paused` items? — _Needed before: implementation_
- [ ] Should a built-in local Ollama CLI agent in `apps/cli` stay deferred to v3, or be added to v2 scope? — _Needed before: implementation_
