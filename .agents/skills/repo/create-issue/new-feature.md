# New Feature Shaping & PRD Workflow

Two-stage brownfield feature planning for `ai-coach`: facilitated discovery (Stage 1) followed by schema-driven GitHub Feature issue and optional brownfield PRD generation (Stage 2).

Governed by [DEC-AIC-0068](../../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0068-extend-create-issue-with-a-two-stage-brownfield-new-feature-shaping-and-schema-driven-prd-workflow.md) (extending [DEC-AIC-0067](../../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0067-adopt-an-issue-first-planning-workflow-with-the-create-issue-multi-agent-skill-and-zero-bloat-screenshot-attachment.md)). Validated against [references/feature-prd-schema.md](references/feature-prd-schema.md).

## Core Facilitator Rules

1. **Facilitator, never author.** Never invent user pain points, domain rules, preserved-behavior guarantees, acceptance criteria, or non-goals. Ask concise questions — prefer gray-area multi-select choices with a clearly marked recommended default when options are ambiguous.
2. **Ground in the brownfield codebase first.** Before asking Phase 1 questions, quickly inspect `docs/architecture.md`, relevant Nx packages (`apps/*`, `libs/*/*`), and related `reasonry/` decisions so you know what already exists and never ask questions the repo already answers.
3. **Explicit delta framing.** Every requirement must state what is `new`, what is `modified`, and what existing behavior is `preserved`.
4. **Resumable checkpoints for large features.** If a feature spans multiple sessions (or touches 3+ packages), offer to save structured shaping notes to `/tmp/issue-shaping/<slug>.md` (or a user-specified scratch path outside git) after Phase 4 and Phase 8 so the user can pause and resume without losing decisions. Never commit temporary shaping notes to git unless explicitly asked.
5. **Never invent answers.** Any unresolved gap or deferred choice goes verbatim into `## Open Questions` — never fill it in silently.

---

## Stage 1: Facilitated Feature Discovery (8 Phases)

Skip any question the user already answered in their opening message; summarize what you understood and ask only for what is missing. Keep each turn tight (2–4 questions max).

### Phase 1 — Current System & Motivation

Ground yourself in the repo, then confirm:

- **What exists today**: current capability, command, MCP tool, or UI flow (grounded in the codebase).
- **Who feels the pain & what is missing**: concrete friction or missing capability.
- **Why now**: trigger, blocker, or timing reason.
- **What must NOT break**: existing flows, vault file formats, MCP contracts, or offline/privacy guarantees that must stay intact.

### Phase 2 — Persona & Surface Boundaries

Confirm:

- **Primary persona(s)**: who triggers or benefits from this feature (e.g., solo vault user, CLI user, Obsidian + AI agent planner, contributor).
- **Touched surfaces & Nx packages**: select from `cli`, `vault-view`, `vault-mcp-server`, `vault-view-server`, `agent-skills`, `docs`, plus affected domain/application/adapter libraries (`libs/coach/*`, `libs/vault/*`, `libs/shared/*`).
- **Untouched boundaries**: explicitly note surfaces that will NOT change (for example, "CLI stays untouched; vault-view only").

### Phase 3 — Smallest Valuable Slice & Success Criteria

Lock scope before writing requirements:

- **Step-by-step delta user flow**: numbered walkthrough from user trigger to visible outcome.
- **Success criteria** (all three tiers):
  - **Primary**: the core user outcome that proves the feature works.
  - **Secondary**: supporting quality or usability signals (optional).
  - **Guardrail**: explicit regression checks proving preserved behavior did not break (for example, existing tests pass, existing vault markdown frontmatter stays backward-compatible, offline sparring remains network-free).
- **Scope-cost check**: offer one concrete cut that would make the first slice smaller and ask whether to keep or defer the extra piece.

### Phase 4 — Functional Requirements & User Stories

Draft numbered requirements and stories from the user's answers (do not invent new scope):

- **Functional Requirements (`FR-NNN`)**: each entry includes a concise observable behavior and an explicit brownfield tag:
  - `Change: new` — brand-new capability
  - `Change: modified` — alters an existing behavior (state before → after)
  - `Change: preserved` — existing behavior explicitly locked against regression
- **User Stories (`US-NN`)**: each linked to its `FR-NNN` with **Given / When / Then** acceptance criteria.

_(Checkpoint option: for large features, offer to save progress to `/tmp/issue-shaping/<slug>.md`.)_

### Phase 5 — Socratic Challenge Round

Challenge **every `FR-NNN`** (one targeted counter-argument per FR) to catch scope bloat, hidden coupling, or flawed assumptions before committing:

- Examples of useful challenges:
  - _"If we skip `FR-003` in v1, does the primary user flow still deliver value?"_
  - _"Modifying `FR-002` changes the vault MCP tool output — could an existing planning skill break if a field is renamed?"_
  - _"Does `FR-004` belong in domain code rather than a prompt so a model cannot bypass it?"_
- For each challenge, let the user choose: **Keep as-is**, **Narrow**, **Defer to Non-Goals**, or **Drop**. Update the `FR-NNN` list accordingly.

### Phase 6 — Business Logic Delta, Constraints & NFRs

Capture:

- **Business logic delta**: one clear sentence stating the domain rule being added or changed — or explicitly state _"Infrastructure / UX / workflow only — no domain rule change."_ (Per `ai-coach` house rules, enforceable rules belong in domain code, not prompts.)
- **Backward-compatibility & migration constraints**: existing Obsidian vault notes, frontmatter, config files (`coach.config.json`), MCP tool signatures, or ADR constraints (`reasonry/`).
- **Outside-observable NFRs**: only verifiable external properties (latency, offline guarantee, privacy boundary, accessibility, zero-network testability).

### Phase 7 — Non-Goals

List explicit scope exclusions across both dimensions:

- **Functional non-goals**: adjacent capabilities explicitly out of scope for this issue.
- **Non-functional non-goals**: optimizations, migrations, or cross-platform support intentionally deferred.

### Phase 8 — Soft-Gate Quality Cross-Check

Review the shaped notes against [references/feature-prd-schema.md](references/feature-prd-schema.md) and flag any missing or weak item **by name**:

- Missing regression guardrail or `Change: preserved` requirement
- Any `FR-NNN` without a `Change:` tag or without a Given/When/Then `US-NN`
- Unchallenged `FR-NNN` from Phase 5
- Missing business logic delta (or explicit infra-only note)
- Missing non-goals
- Premature implementation details (internal function names, CSS classes, file-by-file refactors)

For each flagged item, ask the user whether to **fill it in now** or **accept the gap and route it verbatim into `## Open Questions`**.

---

## Stage 2: Feature Issue & Optional Brownfield PRD Generation

### 1. Run Pre-Generation Checks

Before rendering the final output, run all three guardrails from [references/feature-prd-schema.md](references/feature-prd-schema.md):

1. **Thin-input heuristic**: check for the five core signals (tagged `FR-NNN`, Given/When/Then `US-NN`, business logic delta, preserved behavior / guardrail, non-goals). If any are missing, warn the user explicitly by name. Proceed only if the user either supplies them or explicitly overrides, in which case mark each gap with `# TODO` and record it verbatim in `## Open Questions`.
2. **Implementation-leak lint**: check that requirements and acceptance criteria describe outside-observable behavior, not internal helper names, private class structures, or line-level refactors (unless explicitly required as an architectural constraint). Reframe leaks before previewing.
3. **Never-invent check**: confirm every factual claim, requirement, and decision came from the user or verified repo inspection, and every unresolved item appears verbatim in `## Open Questions`.

### 2. Choose Output Tier & Reasonry Integration

All New Feature PRDs (both Tier 1 and Tier 2) live in **`reasonry/output/documents/prd/<slug>.md`** — Reasonry's `output/` layer for deliverables written on top of the knowledge base.

| Tier                                       | When to use                                                                                       | Output                                                                                                                                                                                                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tier 1 — Standard New Feature**          | Focused feature touching 1–2 packages                                                             | Compact PRD written to `reasonry/output/documents/prd/<slug>.md` **plus** a matching GitHub issue (`gh issue create --label feature`, template in [templates.md](templates.md#3-new-feature)) linking to the PRD                                                      |
| **Tier 2 — Large / Multi-Package Feature** | Cross-cutting feature touching 3+ packages, domain + MCP + UI, or requiring multi-session shaping | Full 10-section brownfield PRD written to `reasonry/output/documents/prd/<slug>.md` (validated against [references/feature-prd-schema.md](references/feature-prd-schema.md)) **plus** a linked GitHub issue summarizing scope, `FR-NNN` list, and acceptance criteria |

**Reasonry rules for `reasonry/output/documents/prd/<slug>.md`** (per `reasonry/AGENTS.md` and `DEC-AIC-0075`):

- **Cite what you build on**: trace every non-obvious architectural constraint, preserved-behavior claim, or empirical finding to its Reasonry source as `_Source: <ID> §<Section>_` (add `(<doc_type>, <status>)` whenever the source is not an accepted decision, for example `_Source: EVID-AIC-0001 §Result (evidence, active)_`).
- **Capture spikes, benchmarks, and PoCs as Evidence (`EVID-AIC-*`)**: when feature shaping or validation involves a spike, benchmark, model comparison, or PoC, store the findings in `reasonry/source/initiatives/ai-coach/evidence/` (`EVID-AIC-NNNN` via `npx reasonry upsert` with `kind/evidence` or `kind/reference` plus `topic/*` tags) instead of burying raw measurements inside the PRD. Cite the `EVID-AIC-*` from the PRD and reference it in the implementing decision's `links:`.
- **Promote major architectural unknowns to Questions (`Q-AIC-*`)**: if `## Open Questions` contains a cross-cutting architectural question that needs formal resolution before implementation, offer to record it as a `Q-AIC-NNNN` in `reasonry/source/initiatives/ai-coach/questions/` via `npx reasonry upsert` (`kind/question`, lean template: `## Summary`, `## Problem Statement`, `## Open Questions`).
- **Keep `decisions/` for durable decisions (`DEC-AIC-*`)**: when the feature is implemented, lasting architectural choices ship as an accepted `DEC-AIC-NNNN` in `reasonry/source/initiatives/ai-coach/decisions/` (`DEC-AIC-0001`). List any settled `Q-AIC-*` in `resolves: ["Q-AIC-NNNN"]` (and transition the question to `resolved` with `succeeded_by: ["DEC-AIC-NNNN"]`) and cite supporting `EVID-AIC-*` in `links: ["EVID-AIC-NNNN"]`.

### 3. Preview, Confirm, and Publish

Return to **Step 3 (Preview and Confirm)** and **Step 4 (Publish and Attach Screenshots)** in [SKILL.md](SKILL.md):

1. **Preview and confirm**:
   - Show the PRD path (`reasonry/output/documents/prd/<slug>.md`) and content preview, the planned feature branch name (`feat/<number>-<slug>` from `origin/main`), plus the GitHub issue title (`feat(<scope>): <imperative subject>`), labels (`feature` plus optional `architecture` / `documentation`), and Markdown body.
   - Wait for explicit user confirmation before writing `reasonry/output/documents/prd/<slug>.md`, creating the GitHub issue, or creating/pushing a git branch.
2. **Write PRD and publish the GitHub issue**:
   - Write `reasonry/output/documents/prd/<slug>.md`.
   - Publish the issue via `gh issue create` (or the REST fallback in [SKILL.md](SKILL.md#step-4-publish-and-attach-screenshots)) to obtain `#<number>`.
   - Update the PRD header's `Target Issue` field with `#<number>` and run `npm run kb:check`.
3. **Branch from `origin/main`, commit, and push the PRD**:
   - **Check working-tree cleanliness first** (`git status --porcelain`), ignoring only the newly created `reasonry/output/documents/prd/<slug>.md`:
     - **Clean working tree**: fetch `origin`, branch cleanly from `origin/main` (`git fetch origin && git checkout -b feat/<number>-<slug> origin/main`), confirm `reasonry/output/documents/prd/<slug>.md` is present with `Target Issue: #<number>`, run `npm run kb:check`, stage **only** the PRD file (`git add reasonry/output/documents/prd/<slug>.md`), commit with a Conventional Commit message (`docs(kb): add PRD for <subject> (#<number>)`), and push (`git push -u origin feat/<number>-<slug>`).
     - **Dirty working tree (unrelated uncommitted changes present)**: never sweep unrelated changes into the PRD commit or discard the user's work. Isolate the PRD safely using a temporary git worktree off `origin/main`:
       ```sh
       git fetch origin
       git worktree add -b feat/<number>-<slug> /tmp/prd-worktree-<number> origin/main
       mkdir -p /tmp/prd-worktree-<number>/reasonry/output/documents/prd
       mv reasonry/output/documents/prd/<slug>.md /tmp/prd-worktree-<number>/reasonry/output/documents/prd/<slug>.md
       (
         cd /tmp/prd-worktree-<number> &&
         npm run kb:check &&
         git add reasonry/output/documents/prd/<slug>.md &&
         git commit -m "docs(kb): add PRD for <subject> (#<number>)" &&
         git push -u origin feat/<number>-<slug>
       )
       git worktree remove /tmp/prd-worktree-<number>
       ```
       (Alternatively, ask the user if they prefer to stash/commit their unrelated work first and switch directly to `feat/<number>-<slug>`.)
4. **Link the pushed branch and PRD blob URL in the GitHub issue**:
   - Resolve the repository slug (`gh repo view --json nameWithOwner -q .nameWithOwner`, e.g., `push-based/ai-life-performance-coach`).
   - Update `### Mockups / references` in the published issue body so it includes clickable links to both:
     - Starting branch: `[feat/<number>-<slug>](https://github.com/<owner>/<repo>/tree/feat/<number>-<slug>)`
     - PRD: `[reasonry/output/documents/prd/<slug>.md](https://github.com/<owner>/<repo>/blob/feat/<number>-<slug>/reasonry/output/documents/prd/<slug>.md)`
   - Patch the issue via REST (`gh api -X PATCH repos/<owner>/<repo>/issues/<number> -F body=@/tmp/issue-body.md`) and remove `/tmp/issue-body.md`.
5. **Cleanup**:
   - Return the issue URL, branch URL, and PRD blob URL to the user.
   - Clean up temporary `/tmp/issue-shaping/<slug>.md` notes only when the user confirms they are no longer needed.
