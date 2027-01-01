---
doc_type: decision
id: DEC-AIC-0099
title: "Add Reading Area v2: Plans scheduling, interactive /reading operational edits, offline bulk & lubimyczytac.pl import, and derived yearly analytics"
summary: "Extends the Reading Area (DEC-AIC-0098) with Q/M/W/D Plans/ scheduling (schedule-reading defaulting task ownership to 2.Areas/Reading/), loopback-only version-checked operational updates via POST /api/reading-update (status, currentPage, totalPages, rating, distillCandidate, finishedYear), strictly offline preview-then-confirm bulk import (import_reading for Goodreads CSV, Markdown lists, and chrome-devtools-mcp extracted lubimyczytac.pl shelves), derived yearly reading analytics across MCP (reading_analytics) and /reading, and an extended TOOL_PROFILES['reading-area'] profile."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2027-01-01
links: ["DEC-AIC-0009","DEC-AIC-0025","DEC-AIC-0048","DEC-AIC-0052","DEC-AIC-0060","DEC-AIC-0061","DEC-AIC-0062","DEC-AIC-0063","DEC-AIC-0074","DEC-AIC-0078","DEC-AIC-0088","DEC-AIC-0097","DEC-AIC-0098"]
tags: ["kind/decision","topic/architecture","topic/vault-mcp","topic/vault-view"]
---

# DEC-AIC-0099: Add Reading Area v2: Plans scheduling, interactive /reading operational edits, offline bulk & lubimyczytac.pl import, and derived yearly analytics

## Context

Reading Area v1 (DEC-AIC-0098) established 2.Areas/Reading/Profile.md, type: reading library notes under 2.Areas/Reading/Library/, Basal-ranked discovery, and a read-only /reading view. Four operational gaps remained: splitting active books into Plans/ Q/M/W/D tasks was manual, quick updates to status/pages/rating/distill_candidate required leaving /reading, migrating existing Goodreads CSV, Markdown, or Polish lubimyczytac.pl libraries had to be done item by item, and there was no derived yearly reading analytics recap across MCP and /reading.

## Decision

1. **Standardized loopback write endpoint (`POST /api/reading-update`) with optimistic concurrency**: Add `/api/reading-update` to `WRITES` in `libs/vault/adapter-view/src/view.ts` (inheriting loopback host/origin validation, `x-vault-token` CSRF protection, and `application/json` checks). Every `ReadingItemSummary` returned by `GET /reading.json` and `list_reading` carries a 12-char content-hash `version` token. `updateReadingItem` validates only whitelisted operational fields (`status`, `currentPage`, `totalPages`, `rating`, `distillCandidate`, `finishedYear`), enforces `0 <= currentPage <= totalPages` against merged values, auto-defaults `finished_year` when transitioning to `read` if unset, updates frontmatter via `setFrontmatter` (preserving Markdown body and custom frontmatter keys), re-checks the on-disk file content right before writing, and returns `200 { item, analytics }`, `400`, `404`, or `409 { error, latest }`. Creating new `type: reading` notes remains in the `reading` agent (`upsert_reading` / `import_reading`) and Obsidian.

2. **Strictly offline bulk import (`import_reading`) with visible-browser `lubimyczytac.pl` extraction**: Implement pure RFC-4180 Goodreads CSV parsing, Markdown list/table parsing, Polish `lubimyczytac.pl` shelf-to-status mapping (`Przeczytane`, `Teraz czytam`, `Chcę przeczytać`, `Porzucone`, `Wstrzymane`/`Odłożone`), 10-point-to-5-point rating normalization, Polish/English category-to-track/format heuristics, and diacritic-insensitive deduplication (`readingDedupKey`) in `@askesis/vault-domain` and `@askesis/vault-application`. Expose `import_reading` in `apps/vault-mcp-server` with preview-then-confirm `versions` and zero network calls. Pair it with `skills/reading/import-reading/SKILL.md` and `chrome-devtools-mcp` in `.agents/definitions/reading.json` so `lubimyczytac.pl` extraction runs strictly in the user's visible browser session without bypassing login, cookie, or anti-bot gates, and always confirms inferred `growth` vs. `fun` tracks during preview.

3. **`Plans/` reading scheduling (`schedule-reading`) and extended `TOOL_PROFILES['reading-area']`**: Extend `TOOL_PROFILES['reading-area']` (keeping legacy `TOOL_PROFILES.reading` untouched) with `import_reading`, `reading_analytics`, `planning_overview`, `plan_period`, `plan_days`, `add_tasks`, `update_task`, `set_frontmatter`, and `edit_note`, while continuing to forbid `convert_raw`, `create_concept`, `record_session`, `tier2_payload`, and `archive_project`. Add `skills/reading/schedule-reading/SKILL.md` defaulting task ownership to `2.Areas/Reading/` with an explicit opt-in to link a deadline-backed Project under `1.Projects/`. Register `READING_ITEM_TYPE -> READING_ITEM_STATUSES` in `setFrontmatter`.

4. **Derived yearly reading analytics (`reading_analytics` & `/reading` Yearly Recap)**: Compute `ReadingAnalytics` (`overall`, `byYear` descending, and optional `selectedYear`) in `@askesis/vault-domain` separating `pagesFinished` (`totalPages ?? currentPage ?? 0` for `status: read`) from `pagesInProgress` (`currentPage ?? 0` for `reading | paused`), plus `byFormat`, `byTrack`, `growthRatio`, `averageRating`, `categoryBreakdown`, and `distillCandidates` / `distillConverted`. Expose via `reading_analytics` MCP tool and `GET /reading.json`, and render in `/reading` as a collapsible `ReadingAnalyticsCompositeComponent` synced with the year filter alongside `ReadingQuickEditCompositeComponent` in the inspector drawer.

5. **CLI Ollama agent scope**: Keep a built-in local Ollama CLI agent in `apps/cli` deferred to v3.

## Consequences

- Readers can bulk-import Goodreads CSV, Markdown, and `lubimyczytac.pl` libraries offline with idempotent deduplication, schedule books into `Plans/` Q/M/W/D tasks, quick-edit operational fields inline in `/reading` without risking Obsidian overwrites, and review accurate yearly analytics.
- `vault-mcp-server` remains strictly zero-network and `vault-view-server` remains strictly loopback-only (`127.0.0.1`).
- All v1 Reading Area (`DEC-AIC-0098`), `type: reading` sparring/raw exclusions, and `Plans/` contracts remain intact.
