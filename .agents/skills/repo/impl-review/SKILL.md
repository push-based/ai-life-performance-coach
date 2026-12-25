---
name: impl-review
description: Audit a post-implementation git diff against the GitHub issue, approved plan, AGENTS.md house rules, Reasonry ADRs, and test/CI gates before opening or merging a PR. Use when the user says "review my changes", "audit this diff", "check my implementation", "impl-review", or wants a thorough pre-PR code review.
---

# Implementation Review

Audit a completed implementation diff for plan drift, architectural regressions, rule violations, and missing verification before opening or merging a PR.

## Inputs

- The current branch diff (`git diff origin/main...HEAD` and `git status`),
- The target GitHub issue (and linked PRD / approved plan), and
- Active governing decisions in `reasonry/` plus `AGENTS.md` / `CONTRIBUTING.md`.

## Core Rules

1. **Read-only audit.** Never edit repository files during an implementation review; report actionable findings for `builder` to fix.
2. **Cite exact files and lines.** Every finding must reference the concrete file path, symbol/line range, and violated requirement or ADR.
3. **Check behavior, not just style.** Prioritize correctness, security/privacy isolation, contract fidelity, and test coverage over cosmetic preferences.

## Audit Checklist

1. **Plan & Issue Fidelity**:
   - Does the diff satisfy every `FR-NNN` / `US-NN` and acceptance criterion on the issue?
   - Is there unintended scope creep or violation of explicit non-goals?
2. **House Rules & Architectural Invariants**:
   - **No source comments** (`DEC-AIC-0011`): Flag any added comments in `.ts`/`.js`/`.mjs` source files.
   - **Privacy & tool boundaries** (`DEC-AIC-0074`, `DEC-AIC-0078`): Verify zero personal path leaks, no `life-vault` exposure on contributor agents, and synced `.agents/agents/` + `.claude/agents/`.
   - **Frontend standards** (`DEC-AIC-0062`, when `apps/vault-view` is touched): `OnPush`, explicit access modifiers, no inline CSS, pure `ui` components, no `data-access` imports in `ui`.
   - **Single-home docs** (`DEC-AIC-0060`): No duplicated command/config docs across `README.md`, `docs/guide/`, and package READMEs.
   - **Decision record** (`DEC-AIC-0001`, `DEC-AIC-0075`): If the change is architecturally significant, confirm a valid `DEC-AIC-*` record is included, uses `resolves:` / `links:` properly, and passes `npm run kb:check`.
3. **Code & Test Quality**:
   - Are error paths, invalid inputs, and boundary guardrails tested?
   - Are tests deterministic (temp dirs/fakes, never pointing at a real vault)?
4. **CI & Commit Hygiene**:
   - Check that `npm run agents:check`, `npm run kb:check`, `npx nx format:check --base="remotes/origin/main"`, `npx nx run-many -t lint test build typecheck`, and `npx commitlint --from origin/main` pass (or note which ones were not yet run).

## Output Format

- **Verdict**: `Ready to merge`, `Ready after minor fixes`, or `Changes requested (blocking)`.
- **Findings** grouped by severity (`Blocking`, `Important`, `Nit`), each with file/line reference, violated rule/requirement, and concrete fix.
- **Verification Matrix**: Table showing status of `lint`, `test`, `build`, `typecheck`, `format:check`, `kb:check`, `agents:check`, and `commitlint`.
