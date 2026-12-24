---
name: plan-review
description: Run an adversarial review of a proposed implementation plan before coding — checking feasibility, requirement coverage, Reasonry ADR compliance, Nx boundaries, and verification gaps. Use when the user says "review this plan", "critique the plan", "check this plan before we build", or wants a pre-implementation sanity check.
---

# Plan Review

Critique an implementation plan before any code is written so architectural mistakes, missing requirements, and weak verification gates are caught cheaply.

## Inputs

- The proposed implementation plan.
- The target GitHub issue (and linked PRD in `reasonry/output/documents/prd/<slug>.md`, if any).
- Governing `DEC-AIC-*` decisions in `reasonry/` and affected source files.

## Core Rules

1. **Read-only critique.** Never edit repository files during a plan review.
2. **Verify against the real codebase and `reasonry/`.** Check that every referenced file path, symbol, Nx target, and ADR actually exists and says what the plan claims.
3. **Prioritize high-impact defects.** Distinguish blocking flaws from minor polish. Do not pad the review with nitpicks.
4. **Every finding needs evidence and a concrete fix.** Cite the exact file, ADR ID, or requirement (`FR-NNN` / `US-NN`) and state what the plan should change.

## Review Checklist

1. **Requirement & Non-Goal Alignment**:
   - Does every `FR-NNN` / `US-NN` / acceptance criterion map to a concrete phase and test?
   - Does the plan violate any explicit non-goal or introduce unrequested scope?
2. **Architectural & Boundary Fitness**:
   - Does it respect Nx dependency boundaries (`docs/architecture.md`) and domain-first rules (rules in domain code, not prompts)?
   - Does it preserve `life-vault` privacy isolation (`DEC-AIC-0074`) and single-source agent sync (`DEC-AIC-0078`)?
   - For `apps/vault-view`, does it follow `DEC-AIC-0062` (`OnPush`, explicit access modifiers, no inline CSS, pure `ui` components) and sequence `product-designer` when UI/UX is touched?
3. **Reasonry & Documentation Compliance**:
   - If the change is architecturally significant (`DEC-AIC-0001`), does the plan include an implementing `DEC-AIC-*` via `upsert_document` / `npx reasonry upsert` and `npm run kb:check`?
   - Are documentation updates routed to their single home (`DEC-AIC-0060`)?
4. **Feasibility & Edge Cases**:
   - Are hidden callers, schema migrations, backward compatibility, and error paths addressed?
   - Are phase boundaries incremental and independently verifiable?
5. **Verification Strength**:
   - Do the planned tests actually prove the acceptance criteria (including negative/guardrail cases)?

## Output Format

- **Verdict**: `Approve`, `Approve with minor revisions`, or `Request revisions (blocking)`.
- **Findings** grouped by severity (`Blocking`, `Important`, `Suggestion`), each with:
  - Location (phase / requirement / ADR)
  - What is wrong and why it matters
  - Concrete recommended change
- **Missing Checks**: Any CI or guardrail commands omitted from the plan.
