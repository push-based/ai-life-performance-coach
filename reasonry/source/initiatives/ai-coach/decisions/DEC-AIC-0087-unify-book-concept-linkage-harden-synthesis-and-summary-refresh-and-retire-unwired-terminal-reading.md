---
doc_type: decision
id: DEC-AIC-0087
title: "Unify book-concept linkage, harden synthesis and summary refresh, and retire unwired terminal reading"
summary: "Unifies book-to-concept ownership across source_passages, reading-notes from_notes, and body links, enables summary revision with climb.read refresh, adds reading integrity diagnostics, routes synthesis through marked_passages, and removes the unwired coach read session."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-25
links: ["DEC-AIC-0023","DEC-AIC-0028","DEC-AIC-0037","DEC-AIC-0042"]
tags: ["kind/decision","topic/vault-mcp","topic/cli","topic/architecture"]
---

# DEC-AIC-0087: Unify book-concept linkage, harden synthesis and summary refresh, and retire unwired terminal reading

## Context

The book reading and distillation pipeline (`list_raw` / `convert_raw` -> reading/marking -> `marked_passages` / `create_concept` / `extend_concept` -> `write_structure`) had drifted across layers (observed: repository audit @ 2026-12-25, issue #164):

- Book-to-concept discovery used two conflicting mechanisms: body wikilinks in `reading_progress` / `Grouping.open` vs. `source_passages` in `climbOf` / `write_structure`. Concepts distilled from a book's `reading-notes` (`from_notes`) or body links were visible in `reading_progress` but rejected by `write_structure`.
- `write_summary` refused to revise an existing summary and left `climb.read` stale on citing concepts until a manual `rebuild_climb`.
- `marked_passages` split sentences on common abbreviations and silently dropped unlocatable marks, while `coach source synthesize` duplicated mark extraction, hid `create_concept` warnings, lacked chapter scoping, and could not extend existing concepts.
- `libs/coach/application/src/lib/source/reading.ts` (`coach read`, DEC-AIC-0043) remained unwired after reading moved to Obsidian and the browser Focus Reader (`apps/vault-view`).

## Decision

1. **Unify book-to-concept ownership in `vault-domain` (`chaptersOf`).** A concept belongs to a book if any of its `source_passages`, its `from_notes` (where the referenced note is a `type: reading-notes` file pointing at a chapter), or its body wikilinks resolve to a raw note of that book. `reading_progress`, `Grouping`, `write_structure`, `climbOf`, and `conceptsQuoting` all read from this single function.
2. **Expose per-chapter concepts and refine book stage calculation.** `reading_progress` attaches `concepts` to each chapter and keeps a multi-chapter book in `stage = 'distilling'` until all chapters are complete and concepts exist (avoiding premature `stage = 'concepts'` after a single concept).
3. **Allow `write_summary` to revise existing summaries and refresh `climb:` automatically.** Updating a chapter summary updates the `> [!summary]` callout in place and refreshes `climb:` frontmatter on all citing concepts.
4. **Route `coach source synthesize` through `marked_passages` with diagnostics and `extend_concept`.** `marked_passages` uses abbreviation-aware sentence splitting and returns `{ passages, skipped }`. `coach source synthesize [book] [chapter]` supports chapter scoping, filters already-quoted passages, displays `create_concept` warnings, and offers `extend_concept` on title collisions.
5. **Add `check_reading_integrity` MCP tool.** Detects broken `source_passages[].note`, `from_notes[]`, `reading-notes.chapter`, `structure.groups[].concepts[]`, and ungrouped book concepts, exposed in the `source` and `reading` tool profiles.
6. **Retire unwired terminal reading (`DEC-AIC-0043`).** Remove unwired `libs/coach/application/src/lib/source/reading.ts` and supersede `DEC-AIC-0043`; reading and progressive summarization happen in Obsidian or `coach vault view` (Focus Reader), while `add_reading_notes` and `write_summary` remain available via MCP.

## Consequences

- Every concept belonging to a book (via `source_passages`, `from_notes`, or body wikilinks) is consistently recognized by `reading_progress`, `Grouping`, `write_structure`, and `climbOf`.
- Revising a chapter summary immediately updates `climb.read` on citing concepts without requiring `rebuild_climb`.
- Broken reading/distillation references and ungrouped book concepts are detectable with exact paths via `check_reading_integrity`.
- `skills/source/*`, `TOOL_PROFILES.source`, and CLI hints stay aligned with `DEC-AIC-0042` and MCP tool schemas.

## Alternatives Considered

- **Restrict book ownership strictly to `source_passages` only.** Rejected: concepts distilled from a book's `reading-notes` (`from_notes`, with `passages: []`) or legacy wikilinks would become invisible to `write_structure` and `climb.read`.
- **Keep unwired `reading.ts` as dead code.** Rejected: maintaining an unreachable terminal reading session alongside Obsidian and Focus Reader creates drift and obsolete CLI hints.
