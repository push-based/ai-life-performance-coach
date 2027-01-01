# PRD: Rework Learning Climb into 8-Step Ladder with Cross-Source Grouping, Reflections, Express/Teach Evidence, and Vault-View Practice

- **Target Issue**: `#196`
- **Status**: `shaped`
- **Tier**: Tier 2 (Full Brownfield PRD)
- **Affected Packages**: `libs/vault/domain`, `libs/vault/application`, `apps/vault-mcp-server`, `libs/vault/adapter-view`, `apps/vault-view-server`, `libs/vault-view/feat-climb`, `apps/vault-view`, `libs/askesis/adapter-vault-mcp`, `apps/cli`, `skills/*`, `.agents/definitions/*`, `docs/guide/the-climb.md`
- **Related ADRs**: `DEC-AIC-0009`, `DEC-AIC-0025`, `DEC-AIC-0037`, `DEC-AIC-0042`, `DEC-AIC-0044`, `DEC-AIC-0047`, `DEC-AIC-0064`, `DEC-AIC-0068`, `DEC-AIC-0074`, `DEC-AIC-0095`, `DEC-AIC-0096`, `DEC-AIC-0097`

## 1. Context & Problem Statement

Today, the Learning Climb tracks a 7-step ladder (`read` → `group` → `generate` → `elaborate` → `retrieve` → `space` → `teach`) per concept note in `libs/vault/domain` and `libs/vault/application`, exposed through `apps/vault-mcp-server`, `apps/cli` (`askesis climb` / `askesis progress`), and `apps/vault-view` (`/climb`) (_Source: DEC-AIC-0037 §Decision_, _Source: DEC-AIC-0064 §Decision_).

Now that Askesis also supports online courses and explicit skills (`DEC-AIC-0097`), first-class Expressions (`DEC-AIC-0095`), and Presentation/Slide workflows (`DEC-AIC-0096`), the original 7-step book-centric Climb has four concrete limitations:

1. **Narrow input and output steps**: `read` only recognizes book reading notes + chapter summaries (excluding articles, online courses, workshops, and raw reflection notes), `distill` is not tracked on the Climb ladder, `elaborate` duplicates effort instead of flowing directly into real Expressions (blog posts, articles, slides), and `teach` only counts simulated-student sessions (_Source: DEC-AIC-0044 §Decision_) rather than real-world talks, workshops, or courses.
2. **Book-centric grouping**: `group` only recognizes per-book structure notes (_Source: DEC-AIC-0042 §Decision_), preventing cross-source grouping by topic, skill, or presentation/talk.
3. **Exam-before-Teach framing**: `retrieve` and `space` are not explicitly framed as the **Exam** gate before real-world teaching (_Source: DEC-AIC-0047 §Decision_).
4. **Practice friction**: Concept self-practice (`Generate` and `Raw Reflections`) is CLI/agent-only; `apps/vault-view` (`/climb`) is currently read-only (`apps/vault-view-server` rejects `POST` requests with `405`, observed in `apps/vault-view-server/src/view.test.ts` @ 2027-01-01).

**Motivation & why now**: Unifying Books, Articles, Courses, Workshops, Raw Reflections, Expressions, and Presentations under one coherent 8-step Learning Climb closes the gap between intake (`Learn` / `Distill`), active practice (`Group` / `Generate` / `Express`), retrieval mastery (`Exam`: `Retrieve` + `Space`), and real-world Protégé Effect teaching (`Teach`), while laying the foundation for a follow-up Talk dry-run and on-stage recording workflow (Issue #2).

**What must NOT break**:
- Existing concept notes, legacy 7-step `climb:` frontmatter summaries, and historical session records must remain valid and evaluate cleanly without manual vault edits (_Source: DEC-AIC-0037 §Decision_).
- Skill mastery derivation (including the 50% courses-only cap) and Presentation hubs must keep working without regression (_Source: DEC-AIC-0097 §Decision (decision, draft)_, _Source: DEC-AIC-0096 §Decision (decision, draft)_).
- `apps/vault-mcp-server` must remain strictly zero-network (_Source: DEC-AIC-0074 §Decision_), all vault writes must remain preview/domain-validated (_Source: DEC-AIC-0009 §Decision_), and Tier 2 judge privacy boundaries must stay intact (_Source: DEC-AIC-0025 §Decision_).

## 2. Personas & Surface Boundaries

- **Primary persona**: Solo Obsidian life-vault user and technical learner/speaker who takes in knowledge from books, articles, online courses, workshops, and personal raw reflections, practices concepts in both CLI/agent and `vault-view`, expresses ideas in blog posts and presentation slides, and proves mastery through spaced Exams and teaching.
- **Touched surfaces & Nx packages**:
  - `libs/vault/domain` — 8-step Climb step model (`learn`, `distill`, `group`, `generate`, `express`, `retrieve`, `space`, `teach`), legacy 7-step frontmatter compatibility (`read` → `learn`, preserving historical `elaborate` records), widened evidence evaluators, cross-source structure recognition, raw reflection discovery, and `teach` delivery modes (`simulated | talk | workshop | course`).
  - `libs/vault/application` — Climb evaluation, `rebuild_climb`, cross-source structure writes, raw reflection recording, real-world `teach` session recording, and view-model projection for `/climb`.
  - `apps/vault-mcp-server` — Updated Climb, structure, and session MCP tool schemas/responses preserving preview-then-confirm writes (_Source: DEC-AIC-0009 §Decision_) and zero-network operation (_Source: DEC-AIC-0074 §Decision_).
  - `libs/vault/adapter-view` & `apps/vault-view-server` — Serve the 8-step Climb view payload (with Exam grouping and linked raw reflections) plus new loopback-only (`127.0.0.1`) write endpoints for interactive Generate and Raw Reflection practice with Origin/CSRF checks and domain validation.
  - `libs/vault-view/feat-climb` & `apps/vault-view` — Render the 8-step ladder with Exam (`retrieve` + `space`) grouping, linked raw reflection notes, cross-source group context, and interactive offline Generate and Raw Reflection practice flows.
  - `libs/askesis/adapter-vault-mcp` & `apps/cli` — Full CLI parity (`askesis climb`, `askesis progress`, `askesis group`, `askesis generate`, `askesis teach`, reflection inspection).
  - `skills/*`, `.agents/definitions/*`, and `docs/guide/the-climb.md` — Updated agent skills (`learn`, `exam`, `teach`, `progress`, `source`, `learning`, `writing`) and newcomer-friendly documentation for the 8-step Climb.
- **Untouched boundaries**:
  - Talk dry-run recording/evaluation and on-stage talk recording workflow (explicitly deferred to linked follow-up Issue #2).
  - Tier 2 online judge and Basal ranking adapters (`libs/askesis/adapter-gemini`, `libs/askesis/adapter-basal`, `apps/askesis-mcp-server`).

## 3. User Flow & Business Logic Delta

**Business logic delta**: Replace the 7-step per-concept Climb (`read`, `group`, `generate`, `elaborate`, `retrieve`, `space`, `teach`) with an 8-step ladder (`learn` → `distill` → `group` → `generate` → `express` → `retrieve` → `space` → `teach`) where `learn` accepts books, articles, courses, workshops, or raw reflection notes, `distill` verifies learner-authored core assertions grounded in a source/reflection, `group` supports cross-source structure notes, `express` replaces `elaborate` via linked `type: expression` or `type: slide` notes, `retrieve` + `space` form the Exam gate, and `teach` accepts both simulated-student sessions and recorded real-world Talk/Workshop/Course deliveries — while preserving backward-compatible reading of legacy 7-step frontmatter and sessions.

**Step-by-step delta user flow**:
1. The learner captures knowledge from a book chapter, article, online course/lesson, workshop note, or raw reflection note (`learn`) and distills it into a concept note with learner-authored core assertions grounded in at least one source or reflection (`distill`).
2. The learner organizes concepts across one or more sources into a book, topic, skill, or presentation/talk structure note (`group`).
3. The learner practices pre-reveal recall (`generate`) and captures standalone raw reflection notes linked to the concept — either through CLI/agent commands or directly inside `vault-view` (`/climb`) via loopback-only write endpoints on `vault-view-server`.
4. The learner turns the concept into a linked `type: expression` (blog post, article, presentation) or `type: slide` note (`express`).
5. The learner passes spaced retrieval rounds (`retrieve` + `space`, visually framed as **Exam**) to unlock `teach`, then records either a simulated-student teach session or a real-world Talk, Workshop, or Course delivery (`teach`).

## 4. Functional Requirements (`FR-NNN`)

- **FR-001** (`Change: modified`): Replace the 7-step Climb ladder (`read`, `group`, `generate`, `elaborate`, `retrieve`, `space`, `teach`) with an 8-step ladder (`learn` → `distill` → `group` → `generate` → `express` → `retrieve` → `space` → `teach`), framing `retrieve` + `space` as the **Exam** stage gating `teach`. _(Socratic challenge outcome: Keep 8 distinct keys with legacy `read` mapped to `learn` on read and `retrieve` + `space` grouped visually as Exam.)_
- **FR-002** (`Change: modified`): Widen Step 1 (`learn`) evidence from book reading notes + chapter summaries only → completed book chapters, articles, online courses/lessons, workshops, or standalone raw reflection notes linked to the concept. _(Socratic challenge outcome: Keep as-is.)_
- **FR-003** (`Change: new`): Count `distill` as complete when a concept note contains learner-authored core assertions grounded in at least one raw source or reflection note. _(Socratic challenge outcome: Keep as-is.)_
- **FR-004** (`Change: modified`): Widen `group` from per-book structure notes only → cross-source structure notes organized by book, topic, skill, or presentation/talk. _(Socratic challenge outcome: Keep as-is.)_
- **FR-005** (`Change: new`): Surface standalone raw reflection notes (normal vault Markdown notes in `0.Inbox/` or `3.Resources/` linking to a concept) in `/climb` and CLI inspection as linked reflection context/evidence without altering the concept's core assertions. _(Socratic challenge outcome: Keep as-is.)_
- **FR-006** (`Change: modified`): Replace `elaborate` on the Climb ladder with `express`, satisfied when the concept is linked by at least one `type: expression` (blog post, article, presentation) (_Source: DEC-AIC-0095 §Decision (decision, draft)_) or `type: slide` note (_Source: DEC-AIC-0096 §Decision (decision, draft)_). _(Socratic challenge outcome: Narrowed from keeping both Elaborate and Express — replaced Elaborate entirely with Express to avoid redundant steps and double-counting.)_
- **FR-007** (`Change: modified`): Frame `retrieve` + `space` as the **Exam** gate before `teach`, and widen `teach` so once Exam is passed it accepts either a passed simulated-student teach session OR a recorded real-world teach session (`kind: teach` with delivery mode `simulated | talk | workshop | course` and optional link to a Presentation/Course note). _(Socratic challenge outcome: Keep as-is — explicit session recording avoids implicit auto-pass from unfinished presentations.)_
- **FR-008** (`Change: new`): Add interactive offline self-practice in `vault-view` (`/climb`) for **Generate** and **Raw Reflections** backed by new loopback-only (`127.0.0.1`) write endpoints on `vault-view-server` (with Origin/CSRF checks and domain validation), while maintaining full CLI and agent skill parity. _(Socratic challenge outcome: Keep as-is — loopback-only boundary with domain validation preserves safety while removing browser practice friction.)_
- **FR-009** (`Change: preserved`): Existing concept notes, legacy 7-step `climb:` frontmatter summaries (`read` mapped to `learn`, legacy `elaborate` sessions preserved in history), and past session logs evaluate cleanly without manual vault migration; `rebuild_climb` refreshes stale summaries deterministically.
- **FR-010** (`Change: preserved`): Skill mastery derivation (`DEC-AIC-0097`, including the 50% courses-only cap), Presentation hubs (`DEC-AIC-0096`), `vault-mcp-server`'s strict zero-network boundary (`DEC-AIC-0074`), and Tier 2 judge privacy boundaries (`DEC-AIC-0025`) remain intact.

## 5. User Stories & Acceptance Criteria (`US-NN`)

- [ ] **US-01** (`FR-001`, `FR-002`): **Given** a concept note linked to a course lesson, article, workshop note, or raw reflection note, **When** Climb progress is evaluated in CLI, MCP, or `/climb`, **Then** `learn` is marked complete and the 8-step ladder (`learn → distill → group → generate → express → retrieve → space → teach`) is reported with `retrieve` + `space` framed as Exam.
- [ ] **US-02** (`FR-003`): **Given** a concept note with learner-authored core assertions grounded in at least one raw source or reflection note, **When** Climb progress is evaluated, **Then** `distill` is marked complete.
- [ ] **US-03** (`FR-004`): **Given** a cross-source structure note grouping concepts for a topic, skill, or presentation/talk, **When** Climb progress is evaluated for a member concept, **Then** `group` is marked complete and shows the group context.
- [ ] **US-04** (`FR-005`): **Given** a standalone raw reflection Markdown note in `0.Inbox/` or `3.Resources/` linking to a concept note, **When** the learner inspects that concept in `/climb` or CLI, **Then** the reflection note appears as linked reflection context without altering the concept's core assertions.
- [ ] **US-05** (`FR-006`): **Given** a concept note linked by a `type: expression` (blog post, article, presentation) or `type: slide` note, **When** Climb progress is evaluated, **Then** `express` is marked complete.
- [ ] **US-06** (`FR-007`): **Given** a concept that has passed Exam (`retrieve` + `space`), **When** the learner records a `teach` session with delivery mode `talk`, `workshop`, `course`, or `simulated`, **Then** `teach` is marked complete; **When** Exam has not passed yet, **Then** `teach` remains locked.
- [ ] **US-07** (`FR-008`): **Given** `vault-view` connected to loopback `vault-view-server`, **When** the learner completes a Generate attempt or saves a Raw Reflection from `/climb`, **Then** the server validates origin and domain rules, persists the session or reflection note to the vault, and refreshes the concept's Climb state immediately.
- [ ] **US-08** (`FR-009`, `FR-010`): **Given** an existing vault with legacy 7-step `climb:` frontmatter and historical `elaborate` sessions, **When** `climb`, `rebuild_climb`, `/learning`, and Presentation hubs are queried, **Then** all legacy notes evaluate cleanly without manual edits and all preserved guardrails pass.

## 6. Success Criteria

- **Primary**: A learner can take a concept from any source (book, article, course, workshop, or raw reflection) through the full 8-step Climb (`learn → distill → group → generate → express → retrieve → space → teach`), practice Generate and Raw Reflections directly in `/climb` or CLI, and satisfy `teach` via either simulated-student or real-world Talk/Workshop/Course delivery after passing Exam.
- **Secondary**: Both `askesis climb` / `askesis progress` and `vault-view` (`/climb`) display the 8-step ladder with Exam (`retrieve` + `space`) framing, linked raw reflections, and cross-source groups clearly.
- **Guardrail**: Existing vaults with legacy 7-step `climb:` frontmatter and historical `elaborate`/`spar`/`teach` sessions load with zero errors; existing skill mastery (50% courses-only cap), Presentation hubs, zero-network `vault-mcp-server`, and Tier 2 privacy tests pass without regression.

## 7. Constraints & Non-Functional Requirements

- **Domain enforcement**: All Climb step evaluation, Exam gating, cross-source grouping, reflection linking, and write checks live in `libs/vault/domain` so neither AI agents nor UI clients can bypass them (_Source: DEC-AIC-0064 §Decision_).
- **Backward compatibility**: Legacy 7-step `climb:` frontmatter (`read`, `group`, `generate`, `elaborate`, `retrieve`, `space`, `teach`) and existing session files remain readable without manual edits; `rebuild_climb` updates summaries only after explicit preview-and-confirm (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0037 §Decision_).
- **Zero-network & loopback security**: `apps/vault-mcp-server` remains strictly offline/zero-network (_Source: DEC-AIC-0074 §Decision_). New write endpoints on `apps/vault-view-server` bind exclusively to `127.0.0.1`, enforce same-origin/CSRF checks, reject cross-origin requests, and validate all writes through `libs/vault/domain` + `libs/vault/application`.
- **Privacy boundary**: Raw reflection notes and local practice sessions never leak into Tier 2 online judge payloads (_Source: DEC-AIC-0025 §Decision_).
- **Deterministic testability**: All new domain rules, MCP tools, `vault-view-server` loopback endpoints, and UI practice components are covered by zero-network deterministic unit and integration tests.

## 8. Non-Goals

- **Functional non-goals**:
  - Talk dry-run recording, dry-run evaluation, and on-stage talk recording workflow (deferred to linked follow-up Issue #2).
  - Browser-based Exam sparring (`retrieve`/`space`) or simulated-student `teach` chat inside `vault-view` (remains in CLI and agent skills).
- **Non-functional non-goals**:
  - Automatic or silent on-disk migration rewriting existing concept notes' `climb:` frontmatter without user preview/confirmation.
  - Remote or multi-user access to `vault-view-server` write endpoints.

## 9. Open Questions

- [ ] Should the existing `askesis elaborate` CLI command and `skills/learn/elaborate/` skill be deprecated/removed or kept as an optional non-Climb practice helper now that `express` replaces `elaborate` on the Climb ladder? — _Needed before: implementation_
- [ ] Should `deriveSkillMastery` (`DEC-AIC-0097`) weight the 8 reworked Climb steps uniformly or weight `retrieve` / `space` / `teach` higher than `learn` / `distill`? — _Needed before: implementation_
