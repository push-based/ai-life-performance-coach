---
name: create-issue
description: Guide contributors and maintainers through an issue-first GitHub workflow for ai-coach — routing between Bug Reports, Enhancements, and facilitated brownfield New Feature shaping & PRD generation, capturing screenshots when relevant, previewing the full issue, and publishing via gh issue create (DEC-AIC-0067, DEC-AIC-0068). Use when the user says "create an issue", "file a bug", "report a bug", "something is broken", "open an enhancement", "improve this UI/feature", "propose a new feature", "shape a feature", "write a feature PRD", or wants to turn a problem or idea into a GitHub issue before implementing it.
---

# Create Issue

Turn a bug report, enhancement idea, or feature proposal into a scoped, verifiable GitHub issue before writing code.

Governed by [DEC-AIC-0067](../../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0067-adopt-an-issue-first-planning-workflow-with-the-create-issue-multi-agent-skill-and-zero-bloat-screenshot-attachment.md) and [DEC-AIC-0068](../../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0068-extend-create-issue-with-a-two-stage-brownfield-new-feature-shaping-and-schema-driven-prd-workflow.md). Aligned with `.github/ISSUE_TEMPLATE/*.yml`, [templates.md](templates.md), [screenshots.md](screenshots.md), [new-feature.md](new-feature.md), and [references/feature-prd-schema.md](references/feature-prd-schema.md).

## Core Rules

1. **Facilitator, not author.** Never invent reproduction steps, observed errors, current pain points, expected behavior, or design decisions. When required details are missing, ask concise, targeted questions (2–4 at a time).
2. **Always preview and confirm before publishing.** Show the exact title, labels, Markdown body, and any staged screenshot paths, and wait for explicit user approval before calling `gh issue create`.
3. **Conventional Commits titles.** Format titles as `<type>(<scope>): <imperative subject>` without a trailing period (DEC-AIC-0033):
   - Bug: `fix(<scope>): ...`
   - Enhancement: `feat(<scope>): ...`, `refactor(<scope>): ...`, or `docs(<scope>): ...`
   - New Feature: `feat(<scope>): ...`
4. **Aligned repository labels.** Always apply the primary label matching the issue form (`bug`, `enhancement`, or `feature`), plus optional secondary labels (`documentation`, `architecture`, `refactor`, `good first issue`) only when they fit.
5. **Zero git bloat for screenshots.** Never commit issue screenshots into the repository or upload them to third-party image hosts. Follow [screenshots.md](screenshots.md).

---

## Step 1: Route the Issue Type

Inspect what the user already gave you. If the type is unambiguous, confirm it briefly and continue; otherwise ask which of the three paths fits:

| Route              | When to choose it                                                         | Primary label | Next step                |
| ------------------ | ------------------------------------------------------------------------- | ------------- | ------------------------ |
| **A. Bug Report**  | Something is not working, crashes, or regressed.                          | `bug`         | Follow **Route A** below |
| **B. Enhancement** | Something works today, but could be better functionally, visually, or DX. | `enhancement` | Follow **Route B** below |
| **C. New Feature** | A brand-new capability or user workflow that does not exist yet.          | `feature`     | Follow **Route C** below |

---

## Route A: Bug Report (`bug`)

Mirror `.github/ISSUE_TEMPLATE/bug_report.yml` (full template in [templates.md](templates.md#1-bug-report)). Gather:

1. **Affected area / package**: `cli`, `vault-view`, `vault-mcp-server`, `vault-view-server`, `docs`, `agent-skills`, or `other`.
2. **What is not working**: Clear, factual description of the broken behavior.
3. **Steps to reproduce**: Exact commands, clicks, or inputs needed to trigger it.
4. **Screenshots / terminal output**:
   - If this affects a web surface (`vault-view`, `docs`, etc.), offer to capture a screenshot (and console/network errors) following [screenshots.md](screenshots.md).
   - If this affects the CLI or MCP server, ask for or capture the exact terminal output / stack trace.
5. **How it should work**: Expected behavior and concrete acceptance criteria for verifying the fix.
6. **Environment** (optional, ask when relevant): OS, Node.js version, browser or AI agent harness.

**Ask** only for the fields the user has not already supplied.

---

## Route B: Enhancement (`enhancement`)

Mirror `.github/ISSUE_TEMPLATE/enhancement.yml` (full template in [templates.md](templates.md#2-enhancement)). Gather:

1. **Enhancement type**: `Functional`, `Visual / UI`, `Both (Functional & Visual)`, or `DX / Workflow`.
2. **Affected area / package**: `cli`, `vault-view`, `vault-mcp-server`, `vault-view-server`, `docs`, `agent-skills`, or `other`.
3. **Current behavior**: What works today and specifically where it falls short.
4. **Screenshots / visuals**:
   - For `Visual / UI` or `Both`, proactively offer to capture a screenshot of the current state (plus accept any reference image or mockup) following [screenshots.md](screenshots.md).
5. **Desired behavior**: How it should work or look better, plus concrete acceptance criteria checkboxes.

**Ask** only for the fields the user has not already supplied.

---

## Route C: New Feature (`feature`)

Read [new-feature.md](new-feature.md) and [references/feature-prd-schema.md](references/feature-prd-schema.md) and run the two-stage brownfield feature planning workflow:

1. **Stage 1 — Facilitated Feature Discovery (8 phases)** grounded in `docs/architecture.md`, affected Nx packages, and `reasonry/` ADRs:
   - Current system & motivation (including what must NOT break)
   - Persona & surface boundaries
   - Smallest valuable slice & Primary / Secondary / Guardrail success criteria
   - Functional requirements (`FR-NNN` tagged `Change: new | modified | preserved`) & Given/When/Then `US-NN` user stories
   - Socratic challenge round (one targeted counter-argument per `FR-NNN`)
   - Business logic delta (one sentence or explicit infra-only note), backward-compatibility constraints & outside-observable NFRs
   - Explicit non-goals (functional & non-functional)
   - Soft-gate quality cross-check (flagging weak/missing items by name and routing accepted gaps to `## Open Questions`)
   - Optional resumable checkpoints in `/tmp/issue-shaping/<slug>.md` for multi-session features
2. **Stage 2 — Schema-Driven Output**:
   - Run the thin-input heuristic check, implementation-leak lint, and never-invent guardrail (`## Open Questions`).
   - Validate against [references/feature-prd-schema.md](references/feature-prd-schema.md).
   - Write the PRD to `reasonry/output/documents/prd/<slug>.md` (following `reasonry/AGENTS.md` `_Source: <ID> §<Section>_` citations) for both **Tier 1** (compact PRD + matching GitHub Feature issue) and **Tier 2** (full 10-section brownfield PRD + linked GitHub Feature issue).
   - Continue to **Step 2** (if mockups/screenshots apply), **Step 3 (Preview and Confirm)**, and **Step 4 (Publish)** — including creating `feat/<number>-<slug>` from `origin/main`, committing and pushing the PRD, and linking both the branch and pushed PRD blob URL in the published issue.

---

## Step 2: Capture Screenshots (When Applicable)

Read [screenshots.md](screenshots.md) before capturing or attaching images. In summary:

- **Path A — Chrome DevTools MCP**: navigate to the running local web surface, call `take_screenshot` saving to `/tmp/issue-screenshots/<slug>-<n>.png`, and for bug reports also check `list_console_messages` and `list_network_requests`.
- **Path B — `claude --chrome` / browser-attached harness**: capture via the harness's browser screenshot tool to `/tmp/issue-screenshots/` (or paste directly into the opened issue).
- **Path C — Manual**: accept user-provided local image path(s) or note that the user will drag-and-drop into the created issue.

Never invent screenshots and never save them inside the git repository.

---

## Step 3: Preview and Confirm

Present a single, complete preview to the user:

- **Title**: `<type>(<scope>): <subject>`
- **Labels**: `<primary>` (and any secondary labels)
- **Body**: Full rendered Markdown matching [templates.md](templates.md)
- **Staged screenshots** (if any): exact `/tmp/issue-screenshots/...` paths and which attachment path will run after creation
- **Route C PRD & branch** (when a PRD is generated): `reasonry/output/documents/prd/<slug>.md` plus the planned `feat/<number>-<slug>` branch from `origin/main` that will commit and push the PRD after issue creation

**Stop and ask for confirmation.** Do not run `gh issue create` until the user explicitly approves (or edits and approves).

---

## Step 4: Publish and Attach Screenshots

1. Write the approved body to a temporary file (e.g., `/tmp/issue-body.md`) so quotes and code fences are never mangled by the shell, and create the issue:

   ```sh
   gh issue create \
     --title "<title>" \
     --label "<label1>" --label "<label2>" \
     --body-file /tmp/issue-body.md
   ```

   If an older `gh` CLI fails with a classic Projects GraphQL deprecation error (`projectCards`), fall back to the REST API:

   ```sh
   gh api -X POST repos/push-based/ai-life-performance-coach/issues \
     -f title="<title>" \
     -F body=@/tmp/issue-body.md \
     -f "labels[]=<label1>" \
     --jq '{number, url: .html_url}'
   ```

2. Remove `/tmp/issue-body.md`.
3. **Route C only — branch, commit, push, and link the PRD** (full commands in [new-feature.md](new-feature.md#3-preview-confirm-and-publish)):
   - Update `Target Issue` in `reasonry/output/documents/prd/<slug>.md` with `#<number>` and run `npm run kb:check`.
   - Check `git status --porcelain` (excluding the new PRD file). If clean, branch `feat/<number>-<slug>` from `origin/main`; if dirty, isolate only the PRD in a temporary `git worktree` off `origin/main` so unrelated local changes are never swept in.
   - Stage only `reasonry/output/documents/prd/<slug>.md`, commit with `docs(kb): add PRD for <subject> (#<number>)`, and push `feat/<number>-<slug>` to `origin`.
   - Patch the created GitHub issue body (`gh api -X PATCH repos/<owner>/<repo>/issues/<number>`) so `### Mockups / references` includes clickable links to the starting branch (`.../tree/feat/<number>-<slug>`) and the pushed PRD (`.../blob/feat/<number>-<slug>/reasonry/output/documents/prd/<slug>.md`).
4. If screenshots were staged in `/tmp/issue-screenshots/`, complete attachment following [screenshots.md](screenshots.md#attaching-screenshots-to-github) (automated upload if the browser session is signed in to GitHub, or open the issue via `gh issue view <number> --web` with the exact local file path(s) for one-step drag-and-drop).
5. Return the created issue number and URL (plus the pushed branch and PRD URLs for Route C) to the user.
