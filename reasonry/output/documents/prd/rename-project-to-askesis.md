# PRD: Rename Project from ai-coach to Askesis (`askesis`) with Vault Migration

- **Target Issue**: `#183`
- **Status**: `shaped`
- **Tier**: Tier 2 (Full Brownfield PRD)
- **Affected Packages**: All `apps/*`, all `libs/*/*`, `skills/*`, `.agents/*`, `.claude/*`, `docs/*`, `README.md`, `CONTRIBUTING.md`, `package.json`, `eslint.config.mjs`, `tsconfig.base.json`, `coach.config.json` → `askesis.config.json`
- **Related ADRs**: `DEC-AIC-0001`, `DEC-AIC-0009`, `DEC-AIC-0025`, `DEC-AIC-0048`, `DEC-AIC-0051`, `DEC-AIC-0060`, `DEC-AIC-0062`, `DEC-AIC-0068`

## 1. Context & Problem Statement

The project originated as an offline cognitive sparring partner and was named `ai-life-performance-coach` / `ai-coach` (`coach` CLI, `Coach/`, `coach_id`, `@ai-coach/*`). It has since evolved into a local-first Obsidian system covering the full CODE + PARA loop: Planning (Year → Day, workstreams, habits), Organizing (Intermediate Packets), Distilling & the 7-step Learning Climb, Decision Ranking, and Expression (blog posts, social posts, and talks).

**Motivation & why now**: "AI life performance coach" no longer matches what the product does and sounds like a generic self-help app. Renaming the project to **Askesis** (`askesis`, Ancient Greek *ἄσκησις* — deliberate, disciplined mental and craft training; the grind rather than a magic shortcut) aligns the brand, CLI, workspace, and vault identity with the core philosophy of never outsourcing synthesis. `askesis` is verified available on GitHub (`push-based/askesis`), unscoped npm (`askesis`), and `@push-based/askesis` with zero active CLI collisions.

**What must NOT break**:
- Existing Obsidian vaults storing `Coach/sessions/`, `Coach/graph.json`, and `coach_id` frontmatter must never be silently corrupted or duplicated; migration runs only via explicit preview-then-confirm (`DEC-AIC-0009`) (_Source: DEC-AIC-0009 §Decision_).
- Historical accepted `DEC-AIC-*` decision records in `reasonry/source/initiatives/ai-coach/` stay immutable (_Source: DEC-AIC-0001 §Decision_); the rename is recorded in a new `DEC-AIC-*`.
- All existing planning, organizing, reading, climbing, sparring, blind-judging (Tier 2 privacy, _Source: DEC-AIC-0025 §Decision_), decision-ranking, writing, and `vault-view` capabilities remain functionally identical.

## 2. Personas & Surface Boundaries

- **Primary personas**: Existing `ai-coach` vault users migrating their vault and CLI config to `askesis`, newcomers adopting Askesis from docs/README, and repository contributors working in the Nx workspace.
- **Touched surfaces & Nx packages**:
  - Brand, repo & documentation (`README.md`, `CONTRIBUTING.md`, `docs/`, `skills/`, `.agents/`, `.claude/`, badges, Docusaurus site config) (_Source: DEC-AIC-0060 §Decision_).
  - CLI, MCP binaries & config (`coach` → `askesis`, `coach-mcp` → `askesis-mcp`, `coach-vault-mcp` → `askesis-vault-mcp`, `coach-vault-view` → `askesis-vault-view`, `npm run coach` → `npm run askesis`, `coach.config.json` → `askesis.config.json`).
  - Internal Nx workspace packages & ESLint boundaries (`@ai-coach/*` → `@askesis/*`, `libs/coach/*` → `libs/askesis/*`, `apps/coach-mcp-server` → `apps/askesis-mcp-server`, `scope:coach` → `scope:askesis`) (_Source: DEC-AIC-0051 §Decision_, _Source: DEC-AIC-0062 §Decision_).
  - Vault on-disk metadata & migration (`Coach/` → `Askesis/`, `coach_id` → `askesis_id`, plus preview-then-confirm `askesis migrate-vault` command and unmigrated-vault detection).
- **Untouched boundaries**:
  - Accepted historical `DEC-AIC-*` files under `reasonry/source/initiatives/ai-coach/` remain immutable.
  - Public npm publishing is out of scope for this rename issue.

## 3. User Flow & Business Logic Delta

**Business logic delta**: Replace the `ai-coach` / `coach` identity across brand, CLI/MCP binaries, config, Nx workspace packages (`@askesis/*`), and vault on-disk metadata (`Askesis/`, `askesis_id`) while enforcing a preview-then-confirm `askesis migrate-vault` workflow whenever an unmigrated `Coach/` vault is encountered.

**Step-by-step delta user flow**:
1. A user with an existing `Coach/` vault upgrades to **Askesis** (`askesis`), updates `coach.config.json` → `askesis.config.json`, and runs `askesis migrate-vault`.
2. `askesis migrate-vault` previews every planned vault change (`Coach/sessions/` → `Askesis/sessions/`, `Coach/graph.json` → `Askesis/graph.json`, and `coach_id:` → `askesis_id:` across notes) without mutating disk (`execute: false`), and executes only after explicit user confirmation (`execute: true`).
3. If a user runs any `askesis` command against an unmigrated vault containing `Coach/`, Askesis refuses to silently duplicate or corrupt state and prints clear instructions to run `askesis migrate-vault`.
4. All daily workflows run cleanly under `askesis` (`askesis plan`, `askesis spar`, `askesis write`, `askesis view`, `askesis-mcp`, `askesis-vault-mcp`, `askesis-vault-view`).

## 4. Functional Requirements (`FR-NNN`)

- **FR-001** (`Change: modified`): **Brand, repository, and documentation** — Rename `ai-coach` / `ai-life-performance-coach` / `ai-performance-coach` → **Askesis** (`askesis`, `push-based/askesis`) across `README.md`, `CONTRIBUTING.md`, `docs/`, `skills/`, `.agents/`, `.claude/`, badges, and Docusaurus site configuration.
  - _Socratic challenge outcome_: **Keep as-is** — single consistent brand across docs, skills, and README prevents newcomer confusion.
- **FR-002** (`Change: modified`): **CLI, MCP binaries, and configuration** — Rename binaries (`coach` → `askesis`, `coach-mcp` → `askesis-mcp`, `coach-vault-mcp` → `askesis-vault-mcp`, `coach-vault-view` → `askesis-vault-view`), root script (`npm run coach` → `npm run askesis`), and config file (`coach.config.json` → `askesis.config.json`).
  - _Socratic challenge outcome_: **Keep as-is** — clean-slate 7-character CLI command with zero ecosystem collisions.
- **FR-003** (`Change: modified`): **Internal Nx workspace packages & ESLint boundaries** — Rename `@ai-coach/*` → `@askesis/*`, `libs/coach/*` → `libs/askesis/*`, `apps/coach-mcp-server` → `apps/askesis-mcp-server`, and `scope:coach` → `scope:askesis` while preserving hexagonal and layered module boundaries (_Source: DEC-AIC-0051 §Decision_, _Source: DEC-AIC-0062 §Decision_).
  - _Socratic challenge outcome_: **Keep as-is** — keeps internal private workspace scope aligned with the new name (`@askesis/*`), matching how `@ai-coach/*` worked previously.
- **FR-004** (`Change: new`): **Vault on-disk rename & `askesis migrate-vault`** — Switch vault storage from `Coach/` (`Coach/sessions/`, `Coach/graph.json`) and `coach_id` frontmatter to `Askesis/` (`Askesis/sessions/`, `Askesis/graph.json`) and `askesis_id`, shipping a preview-then-confirm `askesis migrate-vault` command (_Source: DEC-AIC-0009 §Decision_) plus clear detection & guidance when an unmigrated `Coach/` folder is present.
  - _Socratic challenge outcome_: **Keep as-is** — explicit preview-then-confirm migration avoids dual-read complexity while protecting existing Obsidian vaults.
- **FR-005** (`Change: preserved`): **Immutable Reasonry KB & unchanged runtime capabilities** — Accepted `DEC-AIC-*` IDs and `reasonry/source/initiatives/ai-coach/` stay immutable (_Source: DEC-AIC-0001 §Decision_), with the rename recorded in a new `DEC-AIC-*`; all existing planning, organizing, reading, climb, sparring, blind-judging (Tier 2 privacy, _Source: DEC-AIC-0025 §Decision_), decision-ranking, writing, and `vault-view` behaviors remain intact.
  - _Socratic challenge outcome_: **Keep as-is** — preserves audit trail and prevents unnecessary churn across historical ADRs.

## 5. User Stories & Acceptance Criteria (`US-NN`)

- [ ] **US-01** (`FR-001`): **Given** the updated repository docs, README, and skills, **When** `npx nx build docs` and `npm run agents:check` run, **Then** both succeed with zero broken links and user-facing guides reference `askesis`.
- [ ] **US-02** (`FR-002`): **Given** an `askesis.config.json` config file, **When** the user invokes `askesis`, `askesis-mcp`, `askesis-vault-mcp`, or `askesis-vault-view`, **Then** all commands and MCP servers start and execute normally.
- [ ] **US-03** (`FR-003`): **Given** the renamed `@askesis/*` workspace packages and `scope:askesis` tags, **When** `npm exec nx run-many -- -t lint test build typecheck` runs, **Then** all projects pass with hexagonal and layered module boundaries enforced.
- [ ] **US-04** (`FR-004`): **Given** an existing Obsidian vault containing `Coach/sessions/` and notes with `coach_id`, **When** the user runs `askesis migrate-vault`, **Then** Askesis previews all file moves and frontmatter updates, makes zero writes if declined, and cleanly migrates to `Askesis/` and `askesis_id` only after confirmation; running another `askesis` command before migration prints clear migration guidance instead of silently creating a parallel `Askesis/` folder.
- [ ] **US-05** (`FR-005`): **Given** `reasonry/source/initiatives/ai-coach/`, **When** `npm run kb:check` runs, **Then** all accepted `DEC-AIC-*` decisions remain immutable and valid alongside the new rename decision.

## 6. Success Criteria

- **Primary**: The entire repository builds, lints, typechecks, and runs under **Askesis** (`askesis`, `@askesis/*`, `askesis.config.json`, `Askesis/`, `askesis_id`), and an existing `Coach/` vault migrates cleanly via preview-then-confirm `askesis migrate-vault` with zero lost sessions or broken note IDs.
- **Secondary**: `npx nx build docs`, `npm run kb:check`, and `npm run agents:check` pass with zero broken links or stale `coach` command references in active user guides and skills.
- **Guardrail**: All existing unit/integration tests across CLI, MCP servers, vault domain/application, and `vault-view` pass without functional regression, and historical `DEC-AIC-*` files remain untouched.

## 7. Constraints & Non-Functional Requirements

- **Vault migration safety**: `askesis migrate-vault` strictly enforces preview-before-write (`execute: false` → confirm → `execute: true`) (_Source: DEC-AIC-0009 §Decision_) and never silently modifies or duplicates vault data.
- **Architecture & quality gates**: `@nx/enforce-module-boundaries` (_Source: DEC-AIC-0051 §Decision_, _Source: DEC-AIC-0062 §Decision_), `npm run kb:check`, `npm run agents:check`, `npx nx build docs`, and `npm exec nx run-many -- -t lint test build typecheck` must all pass cleanly.
- **Privacy & offline guarantees**: Loopback-only Ollama / `vault-view-server` and Tier 2 blind-judge payload invariants remain unchanged (_Source: DEC-AIC-0025 §Decision_, _Source: DEC-AIC-0048 §Decision_).
- **Testability**: All migration tests (preview, confirm, decline, idempotency, unmigrated vault detection) run deterministically in-memory or against temporary vaults with zero network access.

## 8. Non-Goals

- **Functional non-goals**:
  - Rewriting or renumbering historical accepted `DEC-AIC-*` decision records in `reasonry/source/initiatives/ai-coach/`.
  - Changing any learning, planning, sparring, privacy, or graph business rules beyond the rename and vault migration.
- **Non-functional non-goals**:
  - Publishing packages to the public npm registry as part of this issue (`@askesis/*` remains private workspace packages; `@push-based/askesis` can be published separately if desired).

## 9. Open Questions

- [x] Should the GitHub repository rename (`push-based/ai-life-performance-coach` → `push-based/askesis`) happen in the same release PR (updating all links/badges/Pages URLs) or as a coordinated manual step immediately after merge? — _Resolved: Update all links, badges, and Docusaurus/Pages URLs to `push-based/askesis` in this PR._
- [x] Should `askesis` fail fast with migration instructions if `coach.config.json` is found without `askesis.config.json`, or print a deprecation warning while reading `coach.config.json`? — _Resolved: Fail fast with clear migration instructions._
- [x] Should the MCP server registration key in `.mcp.json` and agent skills stay `life-vault` or be renamed to `askesis-vault`? — _Resolved: Keep `life-vault`._
