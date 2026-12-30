# PRD: First-Class Expression Note Type & Raw-to-Concept-to-Expression Lineage View

- **Target Issue**: `#182`
- **Status**: `shaped`
- **Tier**: Tier 2 (Full Brownfield PRD)
- **Affected Packages**: `libs/vault/domain`, `libs/vault/application`, `apps/vault-mcp-server`, `libs/vault/adapter-view`, `apps/vault-view-server`, `apps/vault-view`, `libs/vault-view/*`, `skills/writing/`
- **Related ADRs**: `DEC-AIC-0009`, `DEC-AIC-0025`, `DEC-AIC-0029`, `DEC-AIC-0048`, `DEC-AIC-0051`, `DEC-AIC-0052`, `DEC-AIC-0059`, `DEC-AIC-0061`, `DEC-AIC-0062`, `DEC-AIC-0063`, `DEC-AIC-0068`, `DEC-AIC-0088`, `DEC-AIC-0089`

## 1. Context & Problem Statement

Today, `ai-coach` models Capture, Organize, and Distill entities as first-class types across `libs/vault/*` and `vault-view`: Raw Books and Video Courses (`raw_role: index | chapter | course-index | lesson`), Concept notes (`type: concept`), Project hubs, Workstreams, Plans, and Habit owners (_Source: DEC-AIC-0088 §Decision (decision, draft)_, _Source: DEC-AIC-0089 §Decision (decision, draft)_).

However, CODE's final stage — **Expression** (Docusaurus blog posts, LinkedIn posts, X posts, articles, and future presentations in `#181`) — has no first-class note type or visual lineage:

- Expression outputs drafted via `skills/writing/write-blog-post/` (or manually in the vault) are indistinguishable from ordinary notes in `vault-view` Graph.
- Users cannot visually trace how Raw notes and Books flow through distilled Concepts into Expressions (`Raw → Concept → Expression`), nor see from a Concept or Raw note which Expressions used it.
- Upcoming presentation/slide support (`#181`) belongs to Public Speaking rather than Writing, so a shared, domain-agnostic `type: expression` foundation must ship first.

**What must NOT break**:
- All vault reads and writes remain owned by `vault-mcp-server` and `vault-view-server` with preview-before-write safety (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0029 §Decision_, _Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision_).
- Existing Books, Video Courses, Project hubs, Plans, Habits, `list_raw`, `check_reading_integrity`, `due_for_review`, sparring/Tier 2 privacy (_Source: DEC-AIC-0025 §Decision_), and `apps/cli` stay unchanged.

## 2. Personas & Surface Boundaries

- **Primary persona**: Solo Obsidian life-vault user who synthesizes books/articles into concepts, publishes expressions across Docusaurus blogs, LinkedIn, X, and articles, and inspects knowledge lineage in `vault-view`.
- **Touched surfaces & Nx packages**:
  - `libs/vault/domain` (`scope:vault`, `architecture:hexagonal`, `type:domain`) — pure `type: expression` recognition, closed `expression_kind` enum (`blog | linkedin | x | article | presentation`), status (`draft | published`), and strict source-link validation rules (_Source: DEC-AIC-0052 §Decision_).
  - `libs/vault/application` (`scope:vault`, `architecture:hexagonal`, `type:application`) — `list_expressions` and preview-then-confirm `create_expression` use cases plus direct and transitive (1-hop via linked Concepts) `Raw → Concept → Expression` lineage and reverse `expressionsFrom` calculation in `graph.json`.
  - `apps/vault-mcp-server` (`scope:vault`, `architecture:hexagonal`, `type:app`) — `list_expressions` and `create_expression` MCP tools (_Source: DEC-AIC-0061 §Decision_).
  - `libs/vault/adapter-view` and `apps/vault-view-server` (`scope:vault`, `architecture:hexagonal`) — serve Expression nodes, provenance edges, and reverse links over loopback (`127.0.0.1`) (_Source: DEC-AIC-0061 §Decision_, _Source: DEC-AIC-0074 §Decision_).
  - `apps/vault-view` and `libs/vault-view/*` (`scope:vault-view`, `architecture:layered`) — Expression silhouette, glyph, collision-free color, `GraphLegendMoleculeComponent` entry, `Raw → Concept → Expression` lineage highlighting, bidirectional detail panel, and `Expression` Graph Lens (_Source: DEC-AIC-0059 §Decision_, _Source: DEC-AIC-0062 §Decision_, _Source: DEC-AIC-0063 §Decision_, _Source: DEC-AIC-0088 §Decision (decision, draft)_).
  - `skills/writing/` — update `write-blog-post` (and lightweight LinkedIn/X guidance) to record `type: expression` vault notes via `create_expression`.
- **Untouched boundaries**:
  - `apps/cli`, `apps/coach-mcp-server`, `libs/coach/*`, and external repositories (`docs/blog/`) are not scanned or mutated directly by `vault-view-server`.

## 3. User Flow & Business Logic Delta

**Business logic delta**: An Expression (`type: expression` with a closed `expression_kind` enum: `blog | linkedin | x | article | presentation`) is a first-class CODE output entity anywhere in PARA whose `from_concepts` and `from_notes` links are strictly validated against existing vault notes, exposing direct and transitive `Raw → Concept → Expression` lineage in `graph.json` and `vault-view`.

**Step-by-step delta user flow**:
1. The user drafts or publishes a Docusaurus blog post, LinkedIn post, X post, or article using `skills/writing/` (or `create_expression` via `life-vault` MCP), recording a vault note with `type: expression`, `expression_kind`, `status` (`draft | published`), optional `url` / `repo_path` / `published_on`, and explicit `from_concepts` / `from_notes` links.
2. `vault-mcp-server` strictly validates `expression_kind` against the closed enum and rejects any unresolved `from_concepts` / `from_notes` link, previewing (`execute: false`) before writing (`execute: true`).
3. `vault-view-server` computes direct and transitive (1-hop via linked Concepts) `Raw → Concept → Expression` lineage and reverse `expressionsFrom` links in `graph.json`.
4. In `vault-view` Graph (`/`), Expressions render with a distinct silhouette, glyph, collision-free color, and legend entry; appear in `All (Folded)`, `Learning`, and a new one-click `Expression` lens; highlight their full `Raw → Concept → Expression` chain on selection; and display bidirectional provenance in the detail panel.

## 4. Functional Requirements (`FR-NNN`)

- **FR-001** (`Change: new`): **First-class `type: expression` vault model** — Recognize `type: expression` notes anywhere in PARA (e.g., `2.Areas/Writing/`, `2.Areas/Public Speaking/`, `1.Projects/`) with a closed `expression_kind` enum (`blog | linkedin | x | article | presentation`), `status` (`draft | published`), optional `url` / `repo_path` / `published_on`, and structured source provenance (`from_concepts`, `from_notes`, plus body wikilinks), without colliding with `project`, `raw`, or `concept` flags.
  - _Socratic challenge outcome_: **Keep & harden** — closed enum guarantees strict, predictable kinds while already including `presentation` for `#181`.
- **FR-002** (`Change: new`): **Direct + transitive `Raw → Concept → Expression` lineage in `graph.json`** — Extend `VaultViewGraph` (`graph.json`) to expose Expression metadata (`expression: true`, `expressionKind`, `expressionStatus`), direct and transitive (1-hop via linked Concepts) `sourceConcepts` and `sourceRawNotes`, provenance edges connecting `Raw → Concept → Expression` (and direct `Raw → Expression`), and reverse `expressionsFrom` links on source Concepts and Raw notes.
  - _Socratic challenge outcome_: **Keep as-is** — including 1-hop transitive Raw sources via linked Concepts makes the full CODE arc visible even when an Expression only links Concepts.
- **FR-003** (`Change: new`): **Preview-then-confirm Expression MCP tools (`apps/vault-mcp-server`)** — Expose `list_expressions` (filterable by `expression_kind`, `status`, or source note) and `create_expression` (`execute: false` preview → `execute: true` confirm, _Source: DEC-AIC-0009 §Decision_), strictly validating `expression_kind` against the closed enum and rejecting unresolved `from_concepts` / `from_notes` links.
  - _Socratic challenge outcome_: **Keep & harden** — strict link rejection prevents broken provenance graphs at write time.
- **FR-004** (`Change: new`): **Expression visual grammar, lineage highlighting & bidirectional detail panel in `vault-view`** — Render Expressions in `vault-view` Graph (`/`, `feat-graph`) following `DEC-AIC-0088`'s orthogonal visual grammar (_Source: DEC-AIC-0088 §Decision (decision, draft)_): distinct Expression silhouette + glyph + collision-free color, legend entry in `GraphLegendMoleculeComponent`, `Raw → Concept → Expression` lineage highlighting on selection, bidirectional detail panel (source Concepts & Raw notes on Expressions; "Used in Expressions" on Concepts & Raw notes), visible in `All (Folded)` and `Learning`, plus a new one-click `Expression` Graph Lens.
  - _Socratic challenge outcome_: **Keep & extend** — adding a dedicated `Expression` lens alongside `All (Folded)` and `Learning` lets users isolate the full `Raw → Concept → Expression` pipeline in one click.
- **FR-005** (`Change: modified`): **Writing skills (`skills/writing/`) record `type: expression`** — `write-blog-post` currently writes Docusaurus posts without `type: expression` vault provenance → update `write-blog-post` (plus lightweight LinkedIn/X guidance) to preview and record a companion `type: expression` vault note via `create_expression` linking source Concepts and Raw notes (keeping the vault as single source of truth).
  - _Socratic challenge outcome_: **Keep as-is** — lightweight LinkedIn/X guidance keeps scope tight while covering all three current channels.
- **FR-006** (`Change: preserved`): **Preserved Books, Video Courses, Projects, Concepts, Plans, and Sparring boundaries** — Existing Books, Video Courses, Project hubs (_Source: DEC-AIC-0089 §Decision (decision, draft)_), Plans, Habits (_Source: DEC-AIC-0088 §Decision (decision, draft)_), `list_raw`, `check_reading_integrity`, `due_for_review`, sparring/Tier 2 privacy (_Source: DEC-AIC-0025 §Decision_), and `apps/cli` behavior remain unchanged; `type: expression` notes are never sparred as concepts or treated as raw reading sources.
  - _Socratic challenge outcome_: **Keep as-is** — also blocks `#181` so Presentations build directly on `type: expression` (`expression_kind: presentation`).

## 5. User Stories & Acceptance Criteria (`US-NN`)

- [ ] **US-01** (`FR-001`): **Given** vault notes with `type: expression` (`expression_kind`: `blog`, `linkedin`, `x`, or `article`) anywhere in PARA referencing Concepts and/or Raw notes, **When** the vault tree is parsed, **Then** each note is classified as an Expression with its kind, status, metadata, and resolved source links without moving files or colliding with `project`, `raw`, or `concept` flags.
- [ ] **US-02** (`FR-002`): **Given** a Raw book/note distilled into a Concept linked by a `type: expression` blog post (and another Expression linked directly to a Raw note), **When** `graph.json` is generated, **Then** the Expression exposes both direct and transitive (1-hop via Concept) Raw/Concept provenance, emits `Raw → Concept → Expression` edges, and populates reverse `expressionsFrom` links on source Concepts and Raw notes.
- [ ] **US-03** (`FR-003`): **Given** an agent calling `create_expression` on `vault-mcp-server`, **When** it passes an invalid `expression_kind` or an unresolved `from_concepts` / `from_notes` path, **Then** the server rejects the request; **When** inputs are valid, `execute: false` returns a preview without writing and `execute: true` writes the note, queryable via `list_expressions`.
- [ ] **US-04** (`FR-004`): **Given** a vault with Raw notes, Concepts, and Expressions (blog, LinkedIn, X), **When** the user opens `vault-view` Graph, toggles the `Expression` lens (or `Learning` / `All`), and selects an Expression or a source Concept/Raw note, **Then** Expressions render distinctly with a legend entry, the full `Raw → Concept → Expression` chain highlights, and the detail panel displays clickable bidirectional links.
- [ ] **US-05** (`FR-005`): **Given** a user drafting or publishing a Docusaurus blog post, LinkedIn post, or X post via `skills/writing/`, **When** the agent proposes saving the piece, **Then** it previews creating/updating a `type: expression` vault note via `create_expression` with its `expression_kind`, `status`, and source Concept/Raw links.
- [ ] **US-06** (`FR-006`): **Given** a vault with Books, Video Courses, Projects, Plans, Concepts, and Expressions, **When** `vault-view`, `vault-mcp-server`, and `coach` run, **Then** all existing entities behave identically and Expressions never appear in `due_for_review` or `list_raw`.

## 6. Success Criteria

- **Primary**: A user records a Docusaurus blog post, LinkedIn post, or X post as a `type: expression` vault note with strictly validated links to its source Concepts and/or Raw notes, switches to the `Expression` (or `Learning` / `All`) lens in `vault-view` Graph, sees the distinct Expression node and highlighted `Raw → Concept → Expression` chain, and navigates bidirectionally in the detail panel between Expressions, Concepts, and Raw notes.
- **Secondary**: `list_expressions` queries Expressions by `expression_kind`, `status`, or source note, and `presentation` is already accepted in the `expression_kind` enum so `#181` plugs in cleanly.
- **Guardrail**: Existing Books, Video Courses, Project hubs, Plans, Habits, `list_raw`, `check_reading_integrity`, `due_for_review`, sparring/Tier 2 privacy tests, and `apps/cli` pass without regression.

## 7. Constraints & Non-Functional Requirements

- **Vault ownership & preview-before-write**: All vault reads and writes flow through `vault-mcp-server` and `vault-view-server` with preview-before-write (`execute: false` → confirm → `execute: true`) (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0029 §Decision_, _Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision_).
- **Offline & privacy boundary**: `vault-view-server` runs strictly on loopback (`127.0.0.1`) (_Source: DEC-AIC-0074 §Decision_); `type: expression` notes never enter the Tier 2 judge payload (_Source: DEC-AIC-0025 §Decision_).
- **Architecture boundaries**: Hexagonal boundaries in `libs/vault/*` (`domain` ← `application` ← `adapter` ← `app`, zero external imports in `domain`/`application`, _Source: DEC-AIC-0051 §Decision_, _Source: DEC-AIC-0052 §Decision_) and Angular layered standards in `vault-view` (`OnPush`, typed component taxonomy, separate `.css` files, _Source: DEC-AIC-0062 §Decision_, _Source: DEC-AIC-0063 §Decision_).
- **Testability**: All automated tests across `libs/vault/*`, `apps/vault-mcp-server`, `apps/vault-view-server`, `apps/vault-view`, and `libs/vault-view/*` run deterministically with zero network access.

## 8. Non-Goals

- **Functional non-goals**:
  - Presentation/slide container hubs, per-slide personal note gates, talk-kit slide prompts, and `coach slides export` (covered in `#181`, which builds on top of this prerequisite).
  - Direct publishing or API integration with LinkedIn, X, or Docusaurus git commits from `vault-mcp-server`.
  - Scanning external repositories (`docs/blog/`) directly from `vault-view-server` (the vault remains the single source of truth).
  - Treating `type: expression` notes as sparred concepts (`due_for_review`, `coach spar`) or raw reading sources (`list_raw`, `check_reading_integrity`).
- **Non-functional non-goals**:
  - Auto-migrating existing writing notes or drafts in the user's vault without consent.
  - Arbitrary multi-hop graph traversal beyond `Raw → Concept → Expression` lineage.

## 9. Open Questions

- [ ] What exact silhouette, internal glyph(s) (shared Expression glyph vs. per-kind icon for `blog` / `linkedin` / `x` / `article`), and collision-free color role in `DEC-AIC-0088`'s orthogonal palette should Expressions use in `vault-view`? — _Needed before: implementation_
- [ ] Should `create_expression` require at least one source link (`from_concepts` or `from_notes`), or allow zero sources for standalone expressions while still strictly rejecting any invalid/unresolved link when provided? — _Needed before: implementation_
- [ ] Should `vault-view` also include a filter chip by `expression_kind` (`blog`, `linkedin`, `x`, `article`) inside the `Expression` lens or Filters drawer? — _Needed before: implementation_
