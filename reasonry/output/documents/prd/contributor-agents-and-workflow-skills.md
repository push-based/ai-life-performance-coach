# PRD: Contributor Workflow Skills and Dedicated Engineering & Product-Designer Agents

- **Target Issue**: #162
- **Status**: shaped
- **Affected Packages**: `agent-skills` (`.agents/`, `.claude/`), `apps/vault-mcp-server` (`agents:sync` / `agents:check`), `apps/cli` (local agent runner guardrail)
- **Related ADRs**: `DEC-AIC-0001`, `DEC-AIC-0011`, `DEC-AIC-0060`, `DEC-AIC-0067`, `DEC-AIC-0068`, `DEC-AIC-0074`, `DEC-AIC-0075`, `DEC-AIC-0077`, `DEC-AIC-0078`

---

## 1. Context & Problem Statement

Today, `ai-coach` defines **8 product agents** (`planning`, `organize-projects`, `source`, `progress`, `learn`, `exam`, `teach`, `writing`) in `.agents/definitions/*.json`, synchronized into `.agents/agents/*.md` and `.claude/agents/*.md` via `npm run agents:sync` and checked in CI via `npm run agents:check` _Source: DEC-AIC-0078 §Decision_. Contributor skills under `.agents/skills/repo/` currently cover only `create-issue`, `package-readme`, and `root-readme`, alongside Nx workspace skills under `.agents/skills/nx/` _Source: DEC-AIC-0077 §Decision_.

Contributors have a structured front door for shaping issues and PRDs (`create-issue`) _Source: DEC-AIC-0068 §Decision_ and a CI-enforced architectural knowledge base (`reasonry/`) _Source: DEC-AIC-0075 §Decision_, but lack:

1. Structured skills and dedicated contributor agents for the **post-issue engineering lifecycle**: framing challenge, codebase research, phased planning, adversarial plan review, phased implementation, post-implementation drift review, and agent-rule auditing.
2. A proactive **UI/UX research and visual craft** capability (plus contract-first UI auditing) to make `apps/vault-view` and `apps/docs` genuinely strong in UX and visually polished.
3. Support in `.agents/definitions/` and `agents:sync` for contributor agents that use workspace and engineering MCP tools without binding to a `life-vault` MCP profile.

## 2. Personas & Surface Boundaries

- **Primary persona**: Repository contributors and maintainers working in Antigravity or Claude Code.
- **Touched surfaces**:
  - `.agents/definitions/*.json`, `.agents/agents/*.md`, `.claude/agents/*.md`
  - `.agents/skills/repo/`, `.agents/skills.json`, `.claude/skills/`
  - `apps/vault-mcp-server` (`npm run agents:sync` and `npm run agents:check`)
  - `apps/cli` (local `coach <agent>` definition loader guardrail)
  - `reasonry/source/initiatives/ai-coach/decisions/` (implementing ADR per `DEC-AIC-0001`)
- **Untouched boundaries**:
  - All 8 product/vault agents and all product skills under `skills/`
  - Product runtime code in `libs/coach/*`, `libs/vault/*`, `apps/vault-view`, `apps/vault-view-server`, `apps/coach-mcp-server`
  - Private Obsidian vault data and `life-vault` privacy rules _Source: DEC-AIC-0074 §Decision_

## 3. User Flow & Business Logic Delta

### Step-by-Step Delta Flow

1. A contributor opens a bug, enhancement, or feature in Antigravity or Claude Code.
2. They invoke **`planner`** to shape the issue (`create-issue`), challenge problem/solution assumptions (`frame`), investigate the codebase and `reasonry/` decisions (`research`), and draft a phased implementation plan (`plan`).
3. When the work involves UI/UX in `apps/vault-view` or `apps/docs`, they invoke **`product-designer`** to run proactive UX/visual research (`ui-design-research`, saving reusable evidence under `reasonry/source/initiatives/ai-coach/evidence/` and specs under `reasonry/output/documents/`) and/or run a contract-first audit of an existing rendered view (`ui-audit` with 3–5 charges, 7-state matrix, and screenshot gate).
4. They invoke **`reviewer`** (`plan-review`) to challenge plan feasibility and architectural fitness before writing code.
5. They invoke **`builder`** (`implement` + Nx/README skills) to execute the approved plan phase by phase with verification gates.
6. Before opening or merging a PR, they invoke **`reviewer`** (`impl-review`) to audit the diff against the plan, `AGENTS.md`, and `reasonry/` decisions (and periodically run `rule-review` to keep agent rules healthy).

### Business Logic Delta

Contributor workflow and agent-generation tooling only — no product domain rule change.

## 4. Functional Requirements (`FR-NNN`)

- **FR-001** (`Change: modified`): Extend `.agents/definitions/*.json` and `npm run agents:sync` / `npm run agents:check` to support contributor agent definitions (workspace tools + optional non-vault MCP servers such as Chrome DevTools and Reasonry Keeper) without requiring a `life-vault` MCP profile, while continuing to generate `.agents/agents/*.md` and `.claude/agents/*.md` with zero personal paths and CI drift checks _Source: DEC-AIC-0078 §Decision_. _(Challenge: Kept — single generator avoids `.agents/` vs. `.claude/` drift.)_
- **FR-002** (`Change: new`): Add 7 contributor delivery skills under `.agents/skills/repo/` (wired into `.agents/skills.json` and `.claude/skills/`): `frame`, `research`, `plan`, `plan-review`, `implement`, `impl-review`, and `rule-review`, adapted to GitHub Issues (`DEC-AIC-0067`/`DEC-AIC-0068`), `reasonry/` (`DEC-AIC-0075`), and Nx tasks rather than `context/changes/`. _(Challenge: Kept all 7.)_
- **FR-003** (`Change: new`): Add 2 design skills under `.agents/skills/repo/` (wired into `.agents/skills.json` and `.claude/skills/`):
  - `ui-design-research`: proactive UI/UX research (user flows, information architecture, visual hierarchy, typography, color/surface systems, micro-interactions, accessibility, external pattern benchmarking) storing reusable findings as `EVID-AIC-*` in `reasonry/source/initiatives/ai-coach/evidence/` and design specs in `reasonry/output/documents/`.
  - `ui-audit`: contract-first audit of an existing rendered view in `apps/vault-view` or `apps/docs` into 3–5 charges (design tokens, shared UI component contracts, 7-state matrix, focus/a11y, Chrome DevTools screenshot gate) before visual edits.
    _(Challenge: Kept with `reasonry/` evidence + output spec storage.)_
- **FR-004** (`Change: new`): Define and generate 4 contributor agents via `.agents/definitions/`:
  - `planner` (`create-issue`, `frame`, `research`, `plan`, `nx-workspace`)
  - `builder` (`implement`, `nx-generate`, `nx-run-tasks`, `link-workspace-packages`, `package-readme`, `root-readme`)
  - `reviewer` (`plan-review`, `impl-review`, `rule-review`)
  - `product-designer` (`ui-design-research`, `ui-audit`; allowed to write design specs and `reasonry/` evidence, forbidden from editing app source code, handing off implementation to `builder`)
    _(Challenge: Narrowed `product-designer` write scope to design specs and `reasonry/` evidence only.)_
- **FR-005** (`Change: preserved`): All 8 existing product/vault agents, `skills/`, `create-issue`, `life-vault` privacy isolation _Source: DEC-AIC-0074 §Decision_, and the local `coach <agent>` CLI runner remain intact; additionally, the local `coach <agent>` CLI runner explicitly rejects contributor agent definitions. _(Challenge: Kept explicit local-runner guardrail.)_

## 5. User Stories & Acceptance Criteria (`US-NN`)

- [ ] **US-01** (`FR-001`): **Given** a contributor agent definition in `.agents/definitions/` without a `life-vault` profile, **When** a contributor runs `npm run agents:sync` and `npm run agents:check`, **Then** valid Antigravity (`.agents/agents/<name>.md`) and Claude Code (`.claude/agents/<name>.md`) agent files are generated with zero personal paths and pass CI drift checks.
- [ ] **US-02** (`FR-002`): **Given** an open GitHub issue (and optional PRD in `reasonry/output/documents/prd/`), **When** a contributor invokes any of `frame`, `research`, `plan`, `plan-review`, `implement`, `impl-review`, or `rule-review`, **Then** the skill operates directly against GitHub Issues, `reasonry/`, and Nx targets without creating `context/changes/` folders.
- [ ] **US-03** (`FR-003`): **Given** a new or existing view in `apps/vault-view` or `apps/docs`, **When** a contributor runs `ui-design-research` or `ui-audit`, **Then** `ui-design-research` produces evidence-backed UX/visual direction (`EVID-AIC-*` / design spec) and `ui-audit` produces 3–5 prioritized contract charges with a 7-state checklist and screenshot gate.
- [ ] **US-04** (`FR-004`): **Given** a contributor opens Antigravity or Claude Code in this repository, **When** they invoke `planner`, `builder`, `reviewer`, or `product-designer`, **Then** each agent loads only its scoped skills and tools, `product-designer` writes only design specs/evidence (never app source code), and none of the four agents have `life-vault` MCP access.
- [ ] **US-05** (`FR-005`): **Given** the updated agent schema and generator, **When** `npm run agents:check`, the full Nx test suite, and local `coach <agent>` runner tests execute, **Then** all 8 existing product agents remain unchanged, all existing tests pass, and attempting to load a contributor agent in the local `coach` CLI runner fails with a clear error.

## 6. Success Criteria

- **Primary**: Contributors can run the complete issue-to-PR loop (`planner` → `product-designer` → `reviewer` → `builder` → `reviewer`) in both Antigravity and Claude Code with CI-enforced agent synchronization.
- **Secondary**: `product-designer` produces reusable, evidence-backed UX/visual research (`EVID-AIC-*`) and repeatable UI contract audits for `apps/vault-view` and `apps/docs`.
- **Guardrail**: Zero regressions across the 8 product agents, `npm run agents:check`, `npm run kb:check`, `npx nx run-many -t lint test build typecheck`, and `life-vault` privacy isolation.

## 7. Constraints & Non-Functional Requirements

- Must follow `.agents/skills/repo/` + `.agents/skills.json` + `.claude/skills/` symlink conventions _Source: DEC-AIC-0077 §Decision_.
- Must maintain single-source-of-truth generation from `.agents/definitions/` with zero personal paths and CI drift enforcement _Source: DEC-AIC-0078 §Decision_.
- Contributor agents must never be granted `life-vault` MCP tools _Source: DEC-AIC-0074 §Decision_.
- Implementation must ship with an accepted `DEC-AIC-*` decision record _Source: DEC-AIC-0001 §Decision_, no source code comments _Source: DEC-AIC-0011 §Decision_, and single-home documentation _Source: DEC-AIC-0060 §Decision_.

## 8. Non-Goals

- **Functional non-goals**:
  - Do not import `10x-cli-*` helper skills, `context/changes/` state folders, greenfield onboarding skills (`10x-shape`, `10x-tech-stack-selector`, `10x-bootstrapper`, `10x-infra-research`, `10x-health-check`), `10x-lesson`, or `10x-roadmap`.
  - Do not expose contributor agents as end-user `coach <agent>` CLI commands.
- **Non-functional non-goals**:
  - Do not redesign or audit specific `apps/vault-view` or `apps/docs` screens as part of this issue — those follow in dedicated issues using `product-designer`.

## 9. Open Questions

- [ ] Exact discriminator field shape in `.agents/definitions/*.json` for contributor vs. product agents (e.g., `kind: "product" | "contributor"` vs. optional `mcpServer`/`profile` with explicit `tools`) — _Needed before: implementation (to be finalized in the implementing `DEC-AIC-*` ADR)_.
