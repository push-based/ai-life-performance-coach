# PRD: Presentation Expression Workflow, Slide Prompts & Presentation Hubs

- **Target Issue**: `#181`
- **Blocked By**: `#182` (`type: expression` & lineage view)
- **Status**: `shaped`
- **Tier**: Tier 2 (Full Brownfield PRD)
- **Affected Packages**: `libs/vault/domain`, `libs/vault/application`, `apps/vault-mcp-server`, `libs/vault/adapter-view`, `apps/vault-view-server`, `apps/vault-view`, `libs/vault-view/*`, `skills/writing/`, `apps/cli`
- **Related ADRs**: `DEC-AIC-0009`, `DEC-AIC-0025`, `DEC-AIC-0029`, `DEC-AIC-0048`, `DEC-AIC-0051`, `DEC-AIC-0052`, `DEC-AIC-0059`, `DEC-AIC-0061`, `DEC-AIC-0062`, `DEC-AIC-0063`, `DEC-AIC-0068`, `DEC-AIC-0088`, `DEC-AIC-0089`

## 1. Context & Problem Statement

Today, `ai-coach` covers the Capture, Organize, Distill, and learning-climb stages for books and articles (`3.Resources/0.Raw/` → synthesized Concept notes under `3.Resources/Concepts/` → cognitive sparring and spaced review), and supports article Expression through `skills/writing/write-blog-post/` and the local `coach write` agent (`apps/cli`).

However, there is no Expression workflow for turning mastered concepts into conference talks and presentations:

- Users who author slide decks in an external repository (such as Slidev + PushBased `talk-kit`, exemplified by `stop-chatting-with-your-docs`) have no structured vault workflow to capture per-slide personal notes, link source concepts, and transform those notes into specialized slide prompts and speaker talking points.
- In `vault-view` (`apps/vault-view`), Books (`raw_role: index | chapter`) and Video Courses (`raw_role: course-index | lesson` or `type: course`) render as first-class expandable hubs with folded child notes, progress rings, and linked concepts (_Source: DEC-AIC-0089 §Decision (decision, draft)_), whereas presentations have no first-class hub representation and appear only as ungrouped or loose project dots.

**Motivation & why now**: Expression is the final stage of CODE. Extending Expression beyond Docusaurus articles to conference talks lets learners synthesize mastered concepts into structured, reusable slide prompts and speaker notes while keeping human synthesis in the driver's seat (every slide starts from a user-authored personal note) and giving presentations the same visual clarity in `vault-view` as Books and Video Courses.

**What must NOT break**:
- All vault reads and writes remain owned by `vault-mcp-server` and `vault-view-server`; AI agents never bypass MCP to touch vault files directly (_Source: DEC-AIC-0029 §Decision_, _Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision_).
- Every vault write remains preview-before-write (`execute: false` → user confirmation → `execute: true` with `versions`) (_Source: DEC-AIC-0009 §Decision_).
- Existing Books, Video Courses, Project hubs (_Source: DEC-AIC-0089 §Decision (decision, draft)_), Docusaurus blog writing (`write-blog-post`), `list_raw`, `check_reading_integrity`, sparring/Tier 2 privacy boundaries (_Source: DEC-AIC-0025 §Decision_), and offline guarantees stay untouched.

## 2. Personas & Surface Boundaries

- **Primary persona**: Solo Obsidian life-vault user and technical speaker who synthesizes books/articles into concepts, designs talks from those concepts, writes personal notes per slide, generates specialized slide prompts and speaker talking points for an external slide repository, and tracks presentation progress visually in `vault-view`.
- **Touched surfaces & Nx packages**:
  - `libs/vault/domain` (`scope:vault`, `architecture:hexagonal`, `type:domain`) — pure presentation/slide recognition rules (frontmatter `type: presentation`, ordered slide files, status lifecycle `idea | prompted | ready`, linked concepts) and the domain-enforced non-empty `## Personal Note` gate (_Source: DEC-AIC-0052 §Decision_).
  - `libs/vault/application` (`scope:vault`, `architecture:hexagonal`, `type:application`) — use cases for creating/listing presentations, managing slides with preview-before-write and personal-note validation across all slide write paths, exporting compiled slide prompts and speaker talking points, and emitting presentation hub data in the view graph.
  - `apps/vault-mcp-server` (`scope:vault`, `architecture:hexagonal`, `type:app`) — preview-then-confirm MCP tools for presentations, slides, and prompt-pack export (_Source: DEC-AIC-0061 §Decision_).
  - `libs/vault/adapter-view` and `apps/vault-view-server` (`scope:vault`, `architecture:hexagonal`) — serve presentation hub and folded slide data in the loopback graph payload (_Source: DEC-AIC-0061 §Decision_).
  - `apps/vault-view` and `libs/vault-view/*` (`scope:vault-view`, `architecture:layered`) — first-class expandable Presentation hub in `feat-graph` matching Books and Video Courses (_Source: DEC-AIC-0059 §Decision_, _Source: DEC-AIC-0062 §Decision_, _Source: DEC-AIC-0063 §Decision_, _Source: DEC-AIC-0088 §Decision (decision, draft)_, _Source: DEC-AIC-0089 §Decision (decision, draft)_).
  - `skills/writing/` — new talk-kit-aware presentation agent skill wired into the `writing` agent (and optionally discovering `2.Areas/Writing/Personas/`).
  - `apps/cli` (`scope:coach`, `architecture:hexagonal`, `type:app`) — `coach slides export` deterministic offline export command alongside the existing `coach write` local agent.
- **Untouched boundaries**:
  - `libs/coach/domain`, `libs/coach/adapter-gemini`, `libs/coach/adapter-basal`, and `apps/coach-mcp-server` stay untouched (no changes to sparring, judging, Tier 2 payloads, or decision ranking).
  - External slide repositories (e.g., `stop-chatting-with-your-docs`) are never written to directly by `ai-coach`.

## 3. User Flow & Business Logic Delta

**Business logic delta**: Building on `type: expression` from `#182`, a presentation is a first-class Expression container (an index note with `type: expression` and `expression_kind: presentation` in Public Speaking / Projects — defaulting to `2.Areas/Public Speaking/` or `1.Projects/` — plus one Markdown file per ordered slide anywhere in PARA) whose slides are domain-gated so no slide can transition to `prompted` or persist a generated slide prompt without a non-empty user-authored `## Personal Note`, and which renders in `vault-view` as an expandable hub with progress ring and folded slides matching Books and Video Courses.

**Step-by-step delta user flow**:
1. The user creates a presentation folder (defaulting to `1.Projects/` or `2.Areas/Speaking/`, or anywhere in PARA) containing a presentation index note (`type: presentation`) and ordered slide notes (1 Markdown file per slide), linking relevant concept notes (`[[...]]`) and writing a `## Personal Note` on each slide.
2. Through an AI agent or `coach write` running the new presentation skill in `skills/writing/` (optionally loading a writing persona from `2.Areas/Writing/Personas/`), the user refines talk thesis/phases and converts each slide's personal note + linked concepts into:
   - **Speaker talking points** (`## Speaker Notes`: narration, timing, `(cue)` animation beats, and source citations), and
   - **Specialized slide prompt** (`## Slide Prompt`: aware of PushBased `talk-kit` / Slidev conventions — slide type tag, headline without trailing period, single visual/component brief, setup → payoff continuity — while keeping the stored vault Markdown schema repo-agnostic).
3. Every vault write previews first (`execute: false`), enforces the non-empty `## Personal Note` domain gate on all slide write paths, and writes only after explicit user confirmation (`execute: true` with `versions`).
4. The user runs `coach slides export <presentation>` (or the MCP export tool) offline to export the compiled slide prompts and speaker talking points for use in an external slide repository.
5. In `vault-view` Graph (`/`), each presentation renders as a single expandable hub with an outer progress ring (`(prompted + ready) / total slides`), folded slide children expanding radially on click (and auto-expanding on search/deep-link), and linked concepts visible in the graph and detail panel.

## 4. Functional Requirements (`FR-NNN`)

- **FR-001** (`Change: new`): **Presentation & slide vault model** — Recognize presentations anywhere in PARA (defaulting to `2.Areas/Public Speaking/` or `1.Projects/`) as `type: expression` with `expression_kind: presentation` (building on `#182`) on the index note + 1 Markdown file per ordered slide with phase, order, status `idea | prompted | ready`, linked concept `[[...]]` references, `## Personal Note`, and optional `## Speaker Notes` / `## Slide Prompt`, keeping the stored Markdown schema repo-agnostic.
  - _Socratic challenge outcome_: **Keep as-is** — 1 Markdown file per slide mirrors Book chapters and Video Course lessons (`DEC-AIC-0089`) and maps directly to folded child nodes in `vault-view`.
- **FR-002** (`Change: new`): **Domain-enforced personal note gate** — Enforce in vault domain on **all** vault writes targeting slide notes (both dedicated presentation MCP tools and generic `edit_note` / `set_frontmatter`) that a slide cannot transition to `prompted` or persist a `## Slide Prompt` while `## Personal Note` is empty or whitespace-only.
  - _Socratic challenge outcome_: **Keep & harden** — running the domain gate across both dedicated and generic write paths prevents bypassing the "never outsource synthesis" invariant.
- **FR-003** (`Change: new`): **Preview-then-confirm MCP tools for presentations** — Expose `life-vault` MCP tools (`execute: false` → `execute: true` with `versions`) to create/list presentations, manage slides (enforcing `FR-002`), and export compiled slide prompts and speaker talking points (_Source: DEC-AIC-0009 §Decision_).
  - _Socratic challenge outcome_: **Keep & harden** — dedicated presentation tools plus domain validation on generic writes guarantee consistent enforcement and clean previews.
- **FR-004** (`Change: new`): **Talk-kit-aware presentation agent skill (`skills/writing/`)** — Add a product agent skill wired into the `writing` agent (and optionally discovering `2.Areas/Writing/Personas/` using the same pattern as `write-blog-post`) that turns linked concepts and each slide's `## Personal Note` into speaker talking points (narration, timing, `(cue)` beats, source citations) and specialized slide prompts aware of PushBased `talk-kit` / Slidev conventions while keeping vault Markdown repo-agnostic.
  - _Socratic challenge outcome_: **Keep & extend** — optional persona discovery reuses existing author voice without blocking users who have no persona configured.
- **FR-005** (`Change: new`): **Deterministic CLI export (`apps/cli`)** — Add `coach slides export` alongside `coach write` so users can deterministically export a presentation's compiled slide prompts and speaker talking points offline for an external slide repository.
  - _Socratic challenge outcome_: **Narrow** — keep `coach write` + `coach slides export` in v1 and defer full deterministic CRUD (`init`, `add`, `status`) to v2.
- **FR-006** (`Change: new`): **First-class Presentation hub in `vault-view` Graph** — Render each presentation in `vault-view` (`/`, `feat-graph`) as an expandable container matching Books and Video Courses (_Source: DEC-AIC-0089 §Decision (decision, draft)_): distinct presentation glyph, outer progress ring showing `(prompted + ready) / total slides`, folded slide children expanding radially on click (and auto-expanding on search or deep-link), linked concepts displayed in the graph and detail panel, and exclusion from loose orange project dots.
  - _Socratic challenge outcome_: **Keep as-is** — consistent hub grammar keeps talks first-class and uncluttered alongside Books and Video Courses.
- **FR-007** (`Change: preserved`): **Preserved Books, Video Courses, Projects, writing, and sparring boundaries** — Existing Books (`raw_role: index | chapter`), Video Courses (`course-index | lesson`, `type: course`), Project hubs (_Source: DEC-AIC-0089 §Decision (decision, draft)_), `write-blog-post`, `list_raw`, `check_reading_integrity`, sparring/Tier 2 privacy (_Source: DEC-AIC-0025 §Decision_), and offline guarantees remain unchanged; presentations and slides are never sparred as concepts or treated as raw reading sources.
  - _Socratic challenge outcome_: **Keep as-is** — presentations are Expression artifacts, not Raw reading inputs or Concept sparring units.

## 5. User Stories & Acceptance Criteria (`US-NN`)

- [ ] **US-01** (`FR-001`): **Given** a presentation index note (`type: presentation`) and ordered slide notes in a vault folder anywhere in PARA, **When** the vault tree is parsed, **Then** the presentation and its slides (phase, order, status, personal-note presence, linked concepts) are indexed in-place without moving files.
- [ ] **US-02** (`FR-002`): **Given** a slide note whose `## Personal Note` section is empty or whitespace-only, **When** a user or agent attempts to write a `## Slide Prompt` or set status to `prompted` via any vault write tool (dedicated or generic `edit_note` / `set_frontmatter`), **Then** the vault domain rejects the write with a clear validation error.
- [ ] **US-03** (`FR-003`): **Given** a local agent or CLI connected to `vault-mcp-server`, **When** it invokes a presentation write with `execute: false`, **Then** it receives a before/after preview and version tokens without mutating disk, and writes only on `execute: true` with matching versions.
- [ ] **US-04** (`FR-004`): **Given** a presentation whose slides each have a non-empty `## Personal Note` and linked concepts, **When** the user runs the presentation skill (via AI agent or `coach write`), **Then** the agent drafts talk-kit-aware slide prompts and speaker talking points grounded in those concepts (optionally applying a discovered writing persona) and previews every write before execution.
- [ ] **US-05** (`FR-005`): **Given** a configured local vault containing a presentation, **When** the user runs `coach slides export <presentation>`, **Then** the CLI outputs the compiled slide prompts and speaker talking points offline.
- [ ] **US-06** (`FR-006`): **Given** a presentation with 10 slides (4 `prompted`/`ready`, 6 `idea`) linked to 3 concepts, **When** the user opens `vault-view` Graph, **Then** it renders as a single expandable hub with a 40% progress ring (excluded from loose orange project dots), expands its 10 slides radially on click, and displays its slides and linked concepts in the detail panel.
- [ ] **US-07** (`FR-007`): **Given** a vault containing Books, Video Courses, Projects, Concepts, and a Presentation, **When** `vault-view`, `vault-mcp-server`, and `coach` commands run, **Then** existing Books, Courses, Projects, `write-blog-post`, `list_raw`, `check_reading_integrity`, and sparring flows behave identically and presentations never appear in `due_for_review`.

## 6. Success Criteria

- **Primary**: A user creates a presentation from vault concepts with a personal note on each slide, generates talk-kit-aware slide prompts and speaker talking points via `coach write` or an AI agent with preview-before-write and domain enforcement of personal notes, exports the prompt pack offline with `coach slides export`, and sees the presentation as an expandable hub with progress ring and folded slides in `vault-view` Graph.
- **Secondary**: Existing writing personas (`2.Areas/Writing/Personas/`) are discovered automatically when present, and searching or deep-linking a folded slide in `vault-view` auto-expands its parent Presentation hub.
- **Guardrail**: Existing Books, Video Courses, Project hubs, `write-blog-post`, `list_raw`, `check_reading_integrity`, sparring/Tier 2 privacy tests, and `vault-view` routes pass without regression.

## 7. Constraints & Non-Functional Requirements

- **Vault ownership & preview-before-write**: All vault reads and writes flow through `vault-mcp-server` and `vault-view-server` with preview-before-write (`execute: false` → confirm → `execute: true` with `versions`) (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0029 §Decision_, _Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision_).
- **Offline & privacy boundary**: `coach slides export` and `vault-view` run completely offline on loopback (`127.0.0.1`); presentation and slide notes never enter the Tier 2 judge payload (_Source: DEC-AIC-0025 §Decision_).
- **Architecture boundaries**: Backend libraries enforce hexagonal boundaries (`domain` ← `application` ← `adapter` ← `app`) with zero external or Node built-in imports in `domain`/`application` (_Source: DEC-AIC-0051 §Decision_, _Source: DEC-AIC-0052 §Decision_); frontend changes follow `vault-view` Angular layered standards (`OnPush`, typed component taxonomy, separate `.css` files) (_Source: DEC-AIC-0062 §Decision_, _Source: DEC-AIC-0063 §Decision_).
- **Repo-agnostic vault format**: Stored presentation and slide Markdown files remain independent of any specific slide engine; PushBased `talk-kit` / Slidev prompt conventions live in the presentation skill and export formatting.
- **Testability**: All automated tests across `libs/vault/*`, `apps/vault-mcp-server`, `apps/vault-view-server`, `apps/vault-view`, `libs/vault-view/*`, and `apps/cli` run deterministically with zero network access.

## 8. Non-Goals

- **Functional non-goals**:
  - Direct Slidev / Vue / SVG code generation or git commits inside external presentation repositories.
  - Full deterministic terminal CRUD commands (`coach slides init`, `coach slides add`, `coach slides status`) — deferred to v2 (`coach write` + `coach slides export` cover v1).
  - Automated image/meme downloading or Slidev preview rendering inside `vault-view`.
  - Treating presentations or slides as sparred concepts (`due_for_review`, `coach spar`) or raw reading material (`list_raw`, `check_reading_integrity`).
- **Non-functional non-goals**:
  - Coupling the stored vault Markdown schema to a single slide engine.
  - Auto-migrating existing talk notes or projects into a fixed vault folder.

## 9. Open Questions

- [ ] Should structural slides (such as `PHASE` openers or `END` cards) also require a non-empty `## Personal Note` (even 1 line), or be exempt from the personal-note gate? — _Needed before: implementation_
- [ ] What exact visual glyph and color role in `vault-view` Graph (`DEC-AIC-0088` orthogonal palette) should distinguish a Presentation hub from Books and Video Courses? — _Needed before: implementation_
- [ ] Should `coach slides export` output a single combined Markdown prompt bundle, a directory of per-slide prompt files, or support a format flag? — _Needed before: implementation_
- [ ] When a presentation lives inside a larger `1.Projects/<Project>/` folder, should it always render as its own independent Presentation hub linked to the parent Project? — _Needed before: implementation_
