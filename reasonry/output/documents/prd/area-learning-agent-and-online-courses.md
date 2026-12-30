# PRD: Personalized Area Agents, Learning Area & Online Courses Workflow

- **Target Issue**: `#189`
- **Status**: `shaped`
- **Tier**: Tier 2 (Full Brownfield PRD)
- **Affected Packages**: `libs/vault/domain`, `libs/vault/application`, `apps/vault-mcp-server`, `libs/vault/adapter-view`, `apps/vault-view-server`, `apps/vault-view`, `libs/vault-view/*` (new `feat-learning`), `skills/learning/`, `.agents/definitions/learning.json`, `docs/guide/`
- **Related ADRs**: `DEC-AIC-0009`, `DEC-AIC-0025`, `DEC-AIC-0029`, `DEC-AIC-0048`, `DEC-AIC-0051`, `DEC-AIC-0052`, `DEC-AIC-0059`, `DEC-AIC-0061`, `DEC-AIC-0062`, `DEC-AIC-0063`, `DEC-AIC-0068`, `DEC-AIC-0074`, `DEC-AIC-0078`, `DEC-AIC-0088`, `DEC-AIC-0089`, `DEC-AIC-0095`, `DEC-AIC-0096`

## 1. Context & Problem Statement

Today, Askesis supports generic vault workflows across Capture, Organize, Distill, Climb, Planning, and Expression (_Source: DEC-AIC-0088 §Decision (decision, draft)_, _Source: DEC-AIC-0089 §Decision (decision, draft)_, _Source: DEC-AIC-0095 §Decision (decision, draft)_, _Source: DEC-AIC-0096 §Decision (decision, draft)_), Basal decision ranking (`rank_decisions` / `decide-rank`), and vault-backed author personas for Writing (`2.Areas/Writing/Personas/`).

However, PARA Areas have no general personalization pattern, and learners pursuing online courses face five concrete gaps:

- There is no Area-personalized `learning` agent or vault-backed Area profile (`2.Areas/Learning/Profile.md`) that tailors course recommendations, weekly capacity, and skill priorities to the user's private goals.
- Learners cannot research courses across the web or a specific platform, rank candidates objectively with Basal (`rank_decisions`), and track a structured Course Roadmap tied to explicit Skills.
- Online course transcripts (`.srt`, `.vtt`, `.txt`, `.md`, pasted text, or public URLs) cannot be ingested cleanly into `3.Resources/0.Raw/Courses/` (`raw_role: course-index | lesson`).
- Breaking a multi-hour course into realistic Quarter, Month, Week, and Day plans/tasks inside `Plans/` is manual, leading to stalled courses.
- `vault-view` has no dedicated `/learning` visualization of the Skills being learned (derived from linked Courses, Concepts, and Climb progress) alongside the Course Roadmap, and no guided flow for ranking which distilled course Concepts make the strongest Expressions.

**What must NOT break**:
- All vault reads and writes remain owned by `vault-mcp-server` and `vault-view-server` with preview-before-write safety (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0029 §Decision_, _Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision_).
- `vault-mcp-server` remains strictly offline / zero-network and `vault-view-server` remains loopback-only (`127.0.0.1`) (_Source: DEC-AIC-0074 §Decision_).
- Existing `learn` agent (`generate`/`elaborate`/`study`), Books, Video Courses (`DEC-AIC-0089`), Concepts, Climb/Sparring/Tier 2 privacy (_Source: DEC-AIC-0025 §Decision_), Expressions & Presentations (`DEC-AIC-0095`, `DEC-AIC-0096`), and `Plans/` workflows remain regression-free.

## 2. Personas & Surface Boundaries

- **Primary persona**: Solo Obsidian life-vault learner using AI harness agents (Antigravity, Claude Code, etc.) who wants a personalized Learning Area workflow to plan online course roadmaps, ingest transcripts, schedule courses into realistic `Q/M/W/D` plans, synthesize concepts into Expressions, and track skill mastery visually in `vault-view`.
- **Touched surfaces & Nx packages**:
  - `libs/vault/domain` (`scope:vault`, `architecture:hexagonal`, `type:domain`) — pure `type: area-profile` and `type: skill` recognition, Course Roadmap metadata, derived Skill mastery rules, and transcript normalization (`.srt`/`.vtt`/`.txt`/`.md` timestamp stripping) (_Source: DEC-AIC-0052 §Decision_).
  - `libs/vault/application` (`scope:vault`, `architecture:hexagonal`, `type:application`) — use cases for reading/writing Area profiles, Skills, Course Roadmap entries, offline course transcript ingestion (`3.Resources/0.Raw/Courses/`), and emitting `/learning` view payloads + Course-to-Concept-to-Expression provenance.
  - `apps/vault-mcp-server` (`scope:vault`, `architecture:hexagonal`, `type:app`) — offline preview-then-confirm MCP tools for Area profiles, Skills, Course Roadmap, and transcript ingestion, plus `TOOL_PROFILES.learning` synced via `npm run agents:sync` (_Source: DEC-AIC-0061 §Decision_, _Source: DEC-AIC-0078 §Decision_).
  - `libs/vault/adapter-view` and `apps/vault-view-server` (`scope:vault`, `architecture:hexagonal`) — serve Skill Tree / Mastery Matrix and Course Roadmap payloads over loopback (`127.0.0.1`) (_Source: DEC-AIC-0061 §Decision_, _Source: DEC-AIC-0074 §Decision_).
  - `apps/vault-view` and `libs/vault-view/*` (`scope:vault-view`, `architecture:layered`) — new lazy-loaded `/learning` route (`libs/vault-view/feat-learning`) showing the Skill Tree / Mastery Matrix and Course Roadmap, linking into Graph (`/`) for `Course → Concept → Expression` lineage (_Source: DEC-AIC-0059 §Decision_, _Source: DEC-AIC-0062 §Decision_, _Source: DEC-AIC-0063 §Decision_).
  - `skills/learning/` & `.agents/definitions/learning.json` — new dedicated `learning` Area agent and skills (`research-courses`, `schedule-course`, `ingest-course`, `learning-profile`, Basal course & concept ranking).
  - `docs/guide/` — single-home user documentation for the Learning Area workflow and `/learning` view (_Source: DEC-AIC-0060 §Decision_).
- **Untouched boundaries**:
  - `apps/cli` (no new built-in local Ollama CLI agent in v1), `libs/askesis/adapter-gemini`, `apps/askesis-mcp-server` core protocol (reused via existing `rank_decisions`), and automated scraping behind paywalled course logins.

## 3. User Flow & Business Logic Delta

**Business logic delta**: Each PARA Area can declare a private vault-backed `type: area-profile` note loaded by Area-scoped repo agents/skills, and the Learning Area models explicit `type: skill` nodes (whose actual mastery is derived automatically from linked Courses, Concepts, and Climb states) plus Course Roadmap entries (`planned | active | completed | paused`) whose offline-ingested transcripts (`3.Resources/0.Raw/Courses/`), scheduled `Q/M/W/D` plans, and Basal-ranked Concepts feed into `Course → Concept → Expression` lineage and a dedicated `/learning` view.

**Step-by-step delta user flow**:
1. The user initializes or updates their private `2.Areas/Learning/Profile.md` (`type: area-profile`) and explicit Skill notes (`type: skill` under `2.Areas/Learning/Skills/`) with target levels and prerequisites.
2. Through the new `learning` Area agent (`.agents/definitions/learning.json` + `skills/learning/`), the user researches online courses across the web or a specified platform, ranks candidate courses against their profile & skill gaps using Basal (`rank_decisions`), and previews adding chosen courses to their roadmap (`execute: false` → confirm → `execute: true`).
3. The user splits an active course into Quarter, Month, Week, and Day goals/tasks inside `Plans/` via the course-scheduling skill, respecting their Area profile's weekly learning capacity.
4. When taking a course, the user drops `.srt`/`.vtt`/`.txt`/`.md` transcripts in `0.Inbox/`, pastes transcript text, or has the agent fetch a public URL (e.g., YouTube/public course page), then invokes offline preview-then-confirm MCP ingestion to create/update `3.Resources/0.Raw/Courses/<Course>/` (`raw_role: course-index | lesson`).
5. As lessons complete, the learner distills Concepts (`create_concept`), optionally uses Basal (`rank_decisions`) to select the highest-leverage Concepts from finished courses for Expressions (`blog`, `linkedin`, `x`, `article`, `presentation`), and inspects their Skill Tree / Mastery Matrix + Course Roadmap in `vault-view` at `/learning` (jumping into Graph `/` for `Course → Concept → Expression` lineage).

## 4. Functional Requirements (`FR-NNN`)

- **FR-001** (`Change: new`): **Vault-backed Area Personalization Pattern** — Support a reusable `type: area-profile` convention (`2.Areas/<Area>/Profile.md` capturing preferences, target skills, weekly capacity, and platforms) loaded automatically by a new dedicated `learning` Area agent (`.agents/definitions/learning.json` + `skills/learning/`), keeping personal data strictly inside the private vault while keeping the existing `learn` agent focused on active concept study (`generate`, `elaborate`, `study`).
  - _Socratic challenge outcome_: **Keep as-is** — separating `learning` (Area strategy, courses, roadmap, scheduling) from `learn` (active concept encoding) keeps agent responsibilities crisp and establishes a reusable Area-personalization pattern.
- **FR-002** (`Change: new`): **Skill & Course Roadmap Domain Model** — Recognize explicit `type: skill` notes (`2.Areas/Learning/Skills/`, with target level and prerequisite links) whose actual mastery is derived automatically from linked Courses, Concepts, and Climb states, alongside Course Roadmap metadata (`planned | active | completed | paused`, platform, URL, estimated duration/lessons, target period, linked skills) without colliding with Books, Projects, Concepts, or Expressions.
  - _Socratic challenge outcome_: **Keep as-is** — explicit `type: skill` notes keep the Skill Tree intentional and clean while automated mastery derivation eliminates manual bookkeeping.
- **FR-003** (`Change: new`): **Internet & Platform Course Research + Basal Ranking** — Add a Learning Area skill that searches the web or a user-specified platform for candidate courses grounded in the user's Area profile and skill gaps, and ranks candidate courses (as well as distilled course Concepts for future Expressions) via Basal (`rank_decisions` / `decide-rank`) under the loopback-only vault-context privacy policy (_Source: DEC-AIC-0074 §Decision_).
  - _Socratic challenge outcome_: **Keep as-is** — harness AI agents perform web/platform research while Basal provides calibrated, structured decision ranking.
- **FR-004** (`Change: new`): **Offline Course Transcript Ingestion (`vault-mcp-server`)** — Expose preview-then-confirm MCP ingestion (`execute: false` → `execute: true` with `versions`, _Source: DEC-AIC-0009 §Decision_) that normalizes local `.srt`/`.vtt`/`.txt`/`.md` files or agent-provided transcript text (including text fetched by the AI agent from public URLs) into `3.Resources/0.Raw/Courses/<Course>/` (`raw_role: course-index | lesson`) while keeping `vault-mcp-server` strictly offline / zero-network (_Source: DEC-AIC-0074 §Decision_).
  - _Socratic challenge outcome_: **Keep as-is** — keeping web/public-URL fetching in the AI agent skill preserves `vault-mcp-server`'s strict zero-network guarantee.
- **FR-005** (`Change: new`): **Course-to-Period Splitting Skill (`Q / M / W / D`)** — Add a dedicated Learning skill that splits a course's modules/lessons into realistic Quarter, Month, Week, and Day plans and tasks via existing `Plans/` tools (`plan_period`, `plan_days`, `add_tasks`), honoring the user's Area capacity and existing scheduling rules.
  - _Socratic challenge outcome_: **Keep as-is** — composing directly on existing `Plans/` tools avoids duplicating planning logic while maximizing course completion.
- **FR-006** (`Change: modified`): **Course → Concept → Expression Synthesis & Selection** — Currently `synthesize` and `writing` workflows focus primarily on Books and general notes → extend them so completed courses/lessons (`course-index | lesson`) distill smoothly into Concepts (`create_concept`), appear cleanly in `Course → Concept → Expression` lineage, and pair with Basal (`rank_decisions`) to pick the best Concepts for Expressions.
  - _Socratic challenge outcome_: **Keep as-is** — closes the full CODE loop for online courses.
- **FR-007** (`Change: new`): **Dedicated `/learning` Route in `vault-view`** — Add a lazy-loaded `/learning` route (`libs/vault-view/feat-learning`, _Source: DEC-AIC-0062 §Decision (decision, draft)_, _Source: DEC-AIC-0063 §Decision (decision, draft)_) rendering the Skill Tree / Mastery Matrix and Course Roadmap timeline (with deep-links into Graph `/` for `Course → Concept → Expression` lineage).
  - _Socratic challenge outcome_: **Keep as-is** — a dedicated `/learning` surface keeps Graph (`/`) uncluttered while giving Skills and Course Roadmaps first-class visual clarity.
- **FR-008** (`Change: preserved`): **Preserved Vault, Privacy, Learning, Expression & Planning Contracts** — Preserve single-owner vault servers (_Source: DEC-AIC-0029 §Decision_, _Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision_), preview-before-write (_Source: DEC-AIC-0009 §Decision_), loopback-only `vault-view-server` & zero-network `vault-mcp-server` (_Source: DEC-AIC-0074 §Decision_), Tier 2 privacy (_Source: DEC-AIC-0025 §Decision_), existing `learn` agent (`generate`/`elaborate`/`study`), Books, Video Courses (_Source: DEC-AIC-0089 §Decision (decision, draft)_), Expressions & Presentations (_Source: DEC-AIC-0095 §Decision (decision, draft)_, _Source: DEC-AIC-0096 §Decision (decision, draft)_), and `Plans/` behavior; `type: skill` and `type: area-profile` notes are never sparred or treated as raw reading sources.
  - _Socratic challenge outcome_: **Keep as-is** — strict regression guardrail across all existing vault domains.

## 5. User Stories & Acceptance Criteria (`US-NN`)

- [ ] **US-01** (`FR-001`): **Given** a vault with `2.Areas/Learning/Profile.md` (`type: area-profile`), **When** the user invokes the `learning` Area agent, **Then** the agent loads the user's private preferences, target skills, and weekly capacity without modifying the existing `learn` concept-study agent.
- [ ] **US-02** (`FR-002`): **Given** explicit `type: skill` notes under `2.Areas/Learning/Skills/` linked to Courses and Concepts, **When** the vault is indexed, **Then** each Skill's mastery is derived automatically from its linked Courses, Concepts, and Climb states without colliding with Books, Projects, Concepts, or Expressions.
- [ ] **US-03** (`FR-003`): **Given** a user asking to find courses on a topic (across the web or on a specified platform), **When** the `learning` agent runs course research and calls `rank_decisions`, **Then** it presents Basal-ranked course recommendations aligned with the user's Area profile and previews adding selected courses to the roadmap (`execute: false` → `execute: true`).
- [ ] **US-04** (`FR-004`): **Given** local transcript files (`.srt`/`.vtt`/`.txt`/`.md`) or agent-provided transcript text from a public URL, **When** the offline MCP course-ingestion tool runs, **Then** `execute: false` previews normalized `course-index` and `lesson` notes under `3.Resources/0.Raw/Courses/<Course>/` with timestamps stripped, and `execute: true` writes them with zero network calls from `vault-mcp-server`.
- [ ] **US-05** (`FR-005`): **Given** an active course with ordered lessons and a user's weekly learning capacity, **When** the user runs the course-splitting skill, **Then** the agent previews distributing modules/lessons across Quarter, Month, Week, and Day plans/tasks via existing `Plans/` tools and writes only after confirmation.
- [ ] **US-06** (`FR-006`): **Given** a completed course with distilled Concepts, **When** the user asks which concepts to turn into a blog post, social post, or presentation, **Then** the agent ranks candidate Concepts with Basal (`rank_decisions`) and connects the resulting `type: expression` note cleanly into `Course → Concept → Expression` lineage.
- [ ] **US-07** (`FR-007`): **Given** a vault with Skills, Courses (planned/active/completed), and distilled Concepts, **When** the user opens `/learning` in `vault-view`, **Then** they see the Skill Tree / Mastery Matrix and Course Roadmap with progress indicators and clickable links into Graph (`/`).
- [ ] **US-08** (`FR-008`): **Given** a vault containing Books, Video Courses, Projects, Concepts, Expressions, Presentations, Skills, and Area Profiles, **When** `vault-mcp-server`, `vault-view-server`, and `askesis` run, **Then** all existing flows behave identically and `type: skill` / `type: area-profile` notes never appear in `due_for_review`, `record_session`, `tier2_payload`, or `list_raw`.

## 6. Success Criteria

- **Primary**: A user sets up `2.Areas/Learning/Profile.md` and `type: skill` notes, uses the `learning` agent to research & Basal-rank online courses, splits a chosen course into `Q/M/W/D` plans, ingests its transcripts offline into `3.Resources/0.Raw/Courses/`, distills Concepts & Basal-ranks the best ones for Expressions, and inspects their Skill Tree + Course Roadmap at `/learning` in `vault-view`.
- **Secondary**: The `type: area-profile` convention is generic enough that future Area agents can adopt it without schema changes, and `/learning` links directly into Graph (`/`) for `Course → Concept → Expression` lineage.
- **Guardrail**: Existing `learn` agent, Books, Video Courses, Concepts, Climb/Sparring/Tier 2 privacy, Expressions, Presentations, `Plans/`, `vault-mcp-server` zero-network boundary, and `vault-view` routes pass without regression.

## 7. Constraints & Non-Functional Requirements

- **Vault ownership & preview-before-write**: All vault reads and writes flow through `vault-mcp-server` and `vault-view-server` with preview-before-write (`execute: false` → confirm → `execute: true` with `versions`) (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0029 §Decision_, _Source: DEC-AIC-0048 §Decision_, _Source: DEC-AIC-0061 §Decision_).
- **Offline & privacy boundary**: `vault-mcp-server` makes zero network calls; `vault-view-server` runs strictly on loopback (`127.0.0.1`) (_Source: DEC-AIC-0074 §Decision_); `type: skill` and `type: area-profile` notes never enter the Tier 2 judge payload (_Source: DEC-AIC-0025 §Decision_); Basal vault-context sharing obeys the loopback-only privacy policy.
- **Architecture boundaries**: Hexagonal boundaries in `libs/vault/*` (`domain` ← `application` ← `adapter` ← `app`, zero external or Node built-in imports in `domain`/`application`, _Source: DEC-AIC-0051 §Decision_, _Source: DEC-AIC-0052 §Decision_) and Angular layered standards in `vault-view` (`OnPush`, typed component taxonomy, separate `.css` files, _Source: DEC-AIC-0062 §Decision (decision, draft)_, _Source: DEC-AIC-0063 §Decision (decision, draft)_).
- **Agent definition sync**: `.agents/definitions/learning.json` and `skills/learning/` stay in sync across Antigravity and Claude Code via `npm run agents:sync` and `npm run agents:check` (_Source: DEC-AIC-0078 §Decision_).
- **Testability**: All automated tests across `libs/vault/*`, `apps/vault-mcp-server`, `apps/vault-view-server`, `apps/vault-view`, and `libs/vault-view/*` run deterministically with zero network access.

## 8. Non-Goals

- **Functional non-goals**:
  - Built-in local Ollama CLI agent for the Learning Area in `apps/cli` (deferred to v2; v1 targets harness AI agents + MCP + skills).
  - Automated browser scraping or credentialed extraction behind paywalled course platforms (Udemy, Coursera, etc.).
  - Per-user agent/skill code generation stored inside the Obsidian vault itself (only private profile/roadmap data lives in the vault).
  - Implementing Area agents for other Areas (`Health`, `Work`, `Public Speaking`, etc.) in this issue — only establishing the reusable `type: area-profile` pattern and shipping `Learning` first.
- **Non-functional non-goals**:
  - Auto-migrating existing course or learning notes in the user's vault without explicit preview and confirmation.

## 9. Open Questions

- [ ] What exact mastery derivation formula/weights should compute a Skill's progress from its linked Courses, Concepts, and Climb states (`read → teach`)? — _Needed before: implementation_
- [ ] What visual layout should `/learning` use for the Skill Tree (interactive DAG vs. grouped Track/Matrix + Course Roadmap timeline)? — _Needed before: implementation_
- [ ] What exact frontmatter fields should `type: area-profile` (`2.Areas/<Area>/Profile.md`) standardize so future Areas (`Health`, `Work`, `Public Speaking`) reuse it without migration? — _Needed before: implementation_
- [ ] Should the course-splitting skill (`FR-005`) create a dedicated Course Project under `1.Projects/` automatically, attach course tasks directly to `2.Areas/Learning/`, or let the user choose per course? — _Needed before: implementation_
