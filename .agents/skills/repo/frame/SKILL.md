---
name: frame
description: Challenge problem framing, scope, assumptions, and solution premises on an open GitHub issue or brownfield PRD before researching or planning code changes. Use when the user says "frame this issue", "challenge this proposal", "sanity-check the scope", "is this the right problem", or wants to stress-test an issue before investing in planning.
---

# Frame

Stress-test whether a GitHub issue or PRD solves the right problem at the right scope before writing a plan or code.

## Inputs

- A GitHub issue number or URL (read via `gh api repos/<owner>/<repo>/issues/<number>`), and/or
- A brownfield PRD under `reasonry/output/documents/prd/<slug>.md`, plus
- Relevant governing decisions in `reasonry/source/initiatives/ai-coach/decisions/` (`DEC-AIC-*`) and open questions (`Q-AIC-*`).

Never create `context/changes/` folders. Keep framing artifacts in the conversation, as a comment on the GitHub issue (only after user confirmation), or as a promoted `Q-AIC-*` in `reasonry/source/initiatives/ai-coach/questions/` when a cross-cutting architectural unknown needs formal resolution (`DEC-AIC-0075`).

## Core Rules

1. **Challenge the premise, not just the details.** Ask whether the problem is real, whether an existing capability or ADR already addresses it, and what happens if we do nothing.
2. **Surface hidden coupling early.** Check package boundaries (`docs/architecture.md`, Nx project graph), privacy boundaries (`DEC-AIC-0074`), and existing product/contributor separation (`DEC-AIC-0077`, `DEC-AIC-0078`).
3. **Separate facts from assumptions.** Every non-obvious claim about the current system must be verified against code or `reasonry/` (`_Source: <ID> §<Section>_`). Unverified claims become explicit assumptions or open questions.
4. **Never invent requirements.** Propose sharper boundaries or smaller slices, then let the contributor decide.

## Workflow

1. **Read the issue and context**:
   - Inspect the issue body, labels, and comments.
   - If a PRD is linked, read `reasonry/output/documents/prd/<slug>.md`.
   - Search `reasonry/` (`search` / `read_document` via `reasonry-keeper`, or read `reasonry/source/initiatives/ai-coach/`) for governing or conflicting `DEC-AIC-*` records.
2. **Run the 5-point framing critique**:
   - **Problem clarity**: What user or contributor pain is observed vs. assumed?
   - **Root cause vs. symptom**: Is the issue patching a symptom of a deeper boundary or contract issue?
   - **Smallest valuable slice**: What can be cut or deferred without losing the core outcome?
   - **Preserved behavior & blast radius**: Which packages, contracts, CLI flags, or MCP tools must not regress?
   - **Reversibility & ADR impact**: Does this introduce a durable architectural, domain, privacy, or workflow choice that requires a `DEC-AIC-*` (`DEC-AIC-0001`) or supersedes an accepted decision?
3. **Produce the Framing Brief**:
   - **Verdict**: `Ready for research/plan`, `Needs scope cut`, or `Blocked on open question`.
   - **Key challenges** (3–5 concise bullets with concrete evidence from code or `DEC-AIC-*`).
   - **Proposed scope adjustments** (Keep / Cut / Defer table).
   - **Open questions to resolve** (note any that should become `Q-AIC-*`).
4. **Next step**: Offer to hand off to `research` (if ready), update the issue/PRD (after explicit user confirmation), or promote a blocking unknown to `Q-AIC-*`.
