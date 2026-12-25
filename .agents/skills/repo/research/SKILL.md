---
name: research
description: Run source-backed codebase and Reasonry knowledge-base research for a GitHub issue before designing an implementation plan. Use when the user says "research this issue", "investigate how X works", "find affected packages", "check existing ADRs for X", or needs verified file paths, contracts, and constraints before planning.
---

# Research

Gather verified, source-backed facts from the codebase and `reasonry/` so implementation planning rests on evidence instead of guesses.

## Inputs

- A GitHub issue number/URL (and optional PRD in `reasonry/output/documents/prd/<slug>.md`), or a concrete technical question scoped to this repository.

Never create `context/changes/` folders. Reusable spikes, benchmarks, or technical references belong in `reasonry/source/initiatives/ai-coach/evidence/` (`EVID-AIC-*`, `DEC-AIC-0075`); routine pre-plan research stays in the conversation or feeds directly into `plan`.

## Core Rules

1. **Read before claiming.** Cite exact file paths, symbol names, and line numbers for every codebase fact.
2. **Query `reasonry/` first for why.** Load `corpus-navigation` via `reasonry-keeper` (`get_skill`), search relevant `DEC-AIC-*`, `Q-AIC-*`, and `EVID-AIC-*` documents, and read them with `read_document`. Never treat a `superseded` decision as active.
3. **Check Nx structure and boundaries.** Use `nx-workspace` patterns (`npx nx show projects`, `npx nx show project <name> --json`) to map affected apps, libs, targets, and dependency tags.
4. **No code edits.** Research is strictly read-only on repository source files.

## Workflow

1. **Scope the research questions**: List 3–6 concrete questions the plan needs answered (entry points, data/schema contracts, tests, CI checks, governing ADRs).
2. **Inspect architectural memory (`reasonry/`)**:
   - Find active `DEC-AIC-*` constraints affecting the touched packages (e.g., `DEC-AIC-0011` no code comments, `DEC-AIC-0060` single-home docs, `DEC-AIC-0062` Angular `vault-view` standards, `DEC-AIC-0074` vault privacy isolation, `DEC-AIC-0078` agent sync).
   - Check for open `Q-AIC-*` or existing `EVID-AIC-*` records.
3. **Inspect the codebase**:
   - Trace the exact entry points, types/schemas, composition roots, and existing test suites.
   - Check CI/hook gates (`.github/workflows/ci.yml`, `.husky/pre-push`, `package.json` scripts).
   - Note any edge cases, hidden callers, or invariants that tests currently assert.
4. **Deliver the Research Summary**:
   - **Governing ADRs & Constraints**: Active `DEC-AIC-*` IDs and what each requires.
   - **Affected Packages & Entry Points**: Exact paths, symbols, and responsibilities.
   - **Existing Test & Verification Surface**: Exact `npx nx` / `npm run` commands covering the area.
   - **Risks & Unknowns**: Concrete gaps, edge cases, or open questions that `plan` must resolve.
   - **Optional Evidence Promotion**: If the research produced durable empirical findings (benchmark, PoC, API capability audit), offer to record it as `EVID-AIC-*` via `upsert_document`.
