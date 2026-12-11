---
doc_type: decision
id: DEC-AIC-0075
title: "Adopt Reasonry v2 preset layout and Decision-Question-Evidence workflow"
summary: "Completes the Reasonry v2 workspace layout (source/raw/, source/reports/, and initiative questions/ and evidence/ folders), aligns question templates and ai-coach kind/* tags, establishes the Decision–Question–Evidence lifecycle alongside brownfield PRDs, and keeps apps/docs Decisions-only."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-11
links: ["DEC-AIC-0001","DEC-AIC-0065","DEC-AIC-0068"]
tags: ["kind/decision","topic/governance","topic/architecture","topic/docs"]
---

# DEC-AIC-0075: Adopt Reasonry v2 preset layout and Decision-Question-Evidence workflow

## Context

After migrating from `kb/` to `@push-based/reasonry@2.0.0` (DEC-AIC-0065), the workspace retained parts of the legacy ADR/RFC setup (observed: `reasonry/` @ 2026-12-11): `source/raw/` and `source/reports/` did not exist, `reasonry.config.json` still required all nine legacy RFC headings on `question`, `reasonry/source/initiatives/ai-coach/initiative.json` only allowed `kind/decision`, and contributor/agent docs treated the knowledge base as Decisions plus PRDs without documenting how spikes, benchmarks, and open architectural questions fit into `evidence/` (`EVID-AIC-*`) and `questions/` (`Q-AIC-*`).

## Decision

1. **Complete the Reasonry v2 directory layout.** Add `reasonry/source/raw/.gitkeep`, `reasonry/source/reports/.gitkeep`, and `reasonry/source/initiatives/ai-coach/{questions,evidence}/.gitkeep` so the preset folders and `ai-coach` type folders exist on disk.
2. **Align `reasonry.config.json` templates with Reasonry v2 while preserving strict compatibility.** Reduce `types.question.template.required` to `["Summary", "Problem Statement", "Open Questions"]` and move the six legacy RFC sections (`Goals`, `Non-Goals`, `Proposal`, `Tradeoffs`, `Rollout Plan`, `Risks`) to `optional` so historical `Q-KI-0042` remains valid. Keep `Alternatives Considered` in `types.decision.template.optional` (with alias `Alternatives`) because 46 existing immutable `DEC-AIC-*` records omit it (observed: `reasonry/source/initiatives/ai-coach/decisions/` @ 2026-12-11); require new decisions by convention in `reasonry/source/initiatives/ai-coach/AGENTS.md` to include `## Alternatives Considered`.
3. **Expand `ai-coach/initiative.json` controlled `kind/*` tags.** Allow `kind/question`, `kind/evidence`, `kind/reference`, and `kind/process` alongside `kind/decision` so `Q-AIC-*` and `EVID-AIC-*` documents pass `reasonry check --strict`.
4. **Adopt the Decision – Question – Evidence workflow across contributor and agent docs.** Capture spikes, benchmarks, model evaluations, and PoCs as `EVID-AIC-*` in `evidence/` rather than embedding empirical findings inside brownfield PRDs; promote unresolved cross-cutting unknowns from PRDs into `questions/` (`Q-AIC-*`); settle open questions via a decision's frontmatter `resolves: ["Q-AIC-NNNN"]` plus `transition_status` (`resolved` with `succeeded_by: ["DEC-AIC-NNNN"]`); cite supporting evidence in a decision's flat `links: ["EVID-AIC-NNNN"]` and in `output/` documents via `_Source: <ID> §<Section> (<doc_type>, <status>)_`.
5. **Keep `apps/docs` Decisions-only.** `apps/docs/src/sources.mjs` continues publishing `DEC-AIC-*` from `decisions/` under `/decisions`. `questions/`, `evidence/`, and `output/documents/prd/` stay contributor and agent artifacts in git and Reasonry MCP.

## Consequences

- `Q-AIC-*` and `EVID-AIC-*` records can be created, tagged, and validated cleanly under `npm run kb:check` (`reasonry check --strict`).
- Brownfield PRDs in `reasonry/output/documents/prd/` stay focused on requirements and acceptance criteria while empirical spikes and benchmarks live as reusable `EVID-AIC-*` records.
- Existing immutable decisions (`DEC-AIC-0001` through `DEC-AIC-0048`) and historical `Q-KI-0042` stay valid under `--strict` without rewriting history.
- Contributor and agent instructions (`reasonry/source/initiatives/ai-coach/AGENTS.md`, `AGENTS.md`, `CONTRIBUTING.md`, `.agents/skills/create-issue/new-feature.md`) describe one coherent Decision – Question – Evidence lifecycle.

## Alternatives Considered

- **Make `Alternatives Considered` required in `reasonry.config.json`.** Rejected because `checkTemplateConformance` evaluates every source record under `--strict`, which would emit 46 warnings across immutable accepted decisions (`DEC-AIC-0001` through `DEC-AIC-0048`).
- **Publish `questions/` and `evidence/` in `apps/docs` now.** Rejected because `ai-coach` currently contains zero `Q-AIC-*` or `EVID-AIC-*` documents and those artifacts serve internal feature shaping and engineering research rather than the public architecture documentation site.
