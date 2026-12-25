---
name: implement
description: Execute an approved phased implementation plan cleanly in ai-coach — following Nx workflows, Reasonry ADR rules, no-comment source conventions, and phase-by-phase verification gates. Use when the user says "implement this plan", "build phase 1", "execute the approved plan", or hands off a shaped issue and plan to build.
---

# Implement

Execute an approved implementation plan phase by phase with disciplined verification at every step.

## Inputs

- An approved implementation plan tied to an open GitHub issue (and optional PRD in `reasonry/output/documents/prd/<slug>.md`).
- If UI/UX changes are included, the design spec or `ui-audit` charges from `product-designer`.

Never create `context/changes/` folders. Work directly in the repository on the feature/fix branch (`feat/<number>-<slug>`, `fix/<number>-<slug>`, etc.).

## Core Rules

1. **Follow repository house rules unconditionally**:
   - **No comments in source code** (`DEC-AIC-0011`). Names and tests carry the meaning.
   - **Rules in code, not prompts**: Enforce invariants with TypeScript types, parsers, schemas, and tests.
   - **Nx first**: Use `nx-generate` for scaffolding, `link-workspace-packages` for workspace deps, and `npx nx` (`nx-run-tasks`) for build/lint/test/typecheck.
   - **Single-home docs** (`DEC-AIC-0060`): Update the exact canonical doc home; use `package-readme` / `root-readme` skills when touching READMEs.
   - **Angular `vault-view` standards** (`DEC-AIC-0062`): `OnPush`, explicit `public`/`private`, separate `.css`, external `.html` over ~40 lines, ~250 LOC soft cap, pure `ui` components.
   - **ADR in the same commit** (`DEC-AIC-0001`, `DEC-AIC-0075`): For important changes, author the `DEC-AIC-*` via `upsert_document` or `npx reasonry upsert` (never copy an existing file), transition to `accepted` when ready, and verify with `npm run kb:check`.
2. **Stay strictly within plan scope.** If you discover an unexpected architectural flaw or scope change, stop and surface it rather than silently expanding scope.
3. **Verify every phase before advancing.** Do not stack broken phases on top of each other.

## Phase Execution Loop

For each phase in the approved plan:

1. **Confirm phase scope and files** before editing.
2. **Implement the minimal, clean change** matching the plan and existing codebase conventions.
3. **Add or update tests** covering both happy paths and negative/guardrail cases.
4. **Run the phase verification gate** (targeted `npx nx test <project>`, `npx nx lint <project>`, `npx nx typecheck <project>`, `npm run agents:sync` / `npm run agents:check` if `.agents/definitions/` changed).
5. **Fix all failures** before moving to the next phase.

## Final Verification Gate (Before Handoff to `reviewer`)

Run the full CI-parity verification suite and report exact pass/fail results:

- `npm run agents:check` (when agent definitions or harness files changed)
- `npm run kb:check` (when `reasonry/` changed)
- `npx nx run-many -t lint test build typecheck`
- `npx nx format:check --base="remotes/origin/main"` (or run `npx nx format:write` on modified files if needed)
- `npx commitlint --from origin/main` (after committing, using Conventional Commits per `DEC-AIC-0033`)

Hand off the completed diff to `reviewer` (`impl-review`) before opening or merging the PR.
