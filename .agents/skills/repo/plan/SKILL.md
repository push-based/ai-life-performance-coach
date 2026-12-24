---
name: plan
description: Draft a concrete, phased implementation plan grounded in a GitHub issue, optional PRD, codebase research, Reasonry ADRs, and Nx verification gates. Use when the user says "plan this issue", "create an implementation plan", "break down the phases", or wants a reviewable step-by-step engineering plan before writing code.
---

# Plan

Turn a framed, researched GitHub issue into a phased, verifiable implementation plan that `reviewer` can critique (`plan-review`) and `builder` can execute (`implement`).

## Inputs

- GitHub issue number/URL (and linked PRD in `reasonry/output/documents/prd/<slug>.md` if present).
- Source-backed research findings (run `research` first if the affected files and ADRs have not been verified yet).

Never create `context/changes/` folders. Keep the plan in the conversation (or an issue comment if the user explicitly asks to post it).

## Core Rules

1. **Trace every phase to requirements.** Map each phase to the issue's `FR-NNN` / `US-NN` items or acceptance criteria so nothing is dropped and no unrequested scope sneaks in.
2. **Respect repository architecture and house rules.**
   - `DEC-AIC-0001` / `DEC-AIC-0075`: Identify whether a new `DEC-AIC-*` ADR is required (and whether it resolves any `Q-AIC-*` or cites `EVID-AIC-*`).
   - `DEC-AIC-0011`: Source code carries no comments.
   - `DEC-AIC-0033`: Conventional Commits plan.
   - `DEC-AIC-0060`: Single-home documentation updates (`CONTRIBUTING.md`, `docs/guide/`, `docs/architecture.md`, package READMEs — never duplicate across docs).
   - `DEC-AIC-0062`: Angular standards when touching `apps/vault-view`.
   - `DEC-AIC-0074` / `DEC-AIC-0078`: Preserve `life-vault` privacy isolation and single-source `.agents/definitions/` sync.
3. **Every phase has a concrete verification gate.** Name the exact `npx nx` or `npm run` command that proves the phase works (`npx nx test <project>`, `npm run agents:check`, `npm run kb:check`, `npx nx build docs`, etc.).
4. **Flag UI/UX dependencies.** If the issue creates or changes a view in `apps/vault-view` or `apps/docs`, explicitly sequence `product-designer` (`ui-design-research` and/or `ui-audit`) before `builder` edits UI code.

## Plan Output Structure

1. **Goal & Scope**: 2–3 sentences plus explicit non-goals from the issue.
2. **Architectural & ADR Impact**: Governing `DEC-AIC-*` records, whether a new `DEC-AIC-*` ships in the same commit, and any open questions resolved.
3. **Phased Execution Plan**: 2–6 ordered phases. For each phase list:
   - **Objective** and covered `FR-NNN` / `US-NN`
   - **Files to create/modify** (exact paths)
   - **Key design & invariant decisions** (types, boundaries, edge cases)
   - **Verification gate** (exact command and expected pass condition)
4. **Risks & Rollback Notes**: Specific failure modes and how each is mitigated.
5. **Final Acceptance Checklist**: Exact CI-parity commands (`npx nx format:check --base="remotes/origin/main"`, `npm run kb:check`, `npm run agents:check`, `npx nx run-many -t lint test build typecheck`, `npx commitlint --from origin/main`).

## Next Step

Recommend running `plan-review` (via `reviewer`) before handing the approved plan to `builder`.
