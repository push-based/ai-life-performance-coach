---
doc_type: decision
id: DEC-AIC-0098
title: "Add specialized Reading Area, library tracker, Basal recommendations, and /reading view"
summary: "Extends the reusable type: area-profile convention to a dedicated Reading Area (2.Areas/Reading/Profile.md) with type: reading library notes under 2.Areas/Reading/Library/ across Growth and Fun tracks, offline preview-then-confirm MCP tools (list_reading, upsert_reading), a dedicated reading-area tool profile and reading agent with opt-in webAccess and Basal rank_decisions, and a lazy-loaded /reading shelf view with a responsive 6-tab vault-view header."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-31
links: ["DEC-AIC-0009","DEC-AIC-0025","DEC-AIC-0052","DEC-AIC-0060","DEC-AIC-0061","DEC-AIC-0062","DEC-AIC-0063","DEC-AIC-0074","DEC-AIC-0078","DEC-AIC-0088","DEC-AIC-0095","DEC-AIC-0097"]
tags: ["kind/decision","topic/architecture","topic/vault-mcp","topic/vault-view"]
---

# DEC-AIC-0098: Add specialized Reading Area, library tracker, Basal recommendations, and /reading view

## Context

Askesis introduced a reusable PARA Area personalization pattern (type: area-profile under 2.Areas/<Area>/Profile.md, opt-in webAccess on dedicated Area agents, Basal rank_decisions integration, and dedicated vault-view Area tabs) starting with the Learning Area (DEC-AIC-0097). Existing book workflows under the source agent and 3.Resources/0.Raw/ focus on full raw-text conversion and concept distillation, leaving solo life-vault readers without a lightweight Reading Area to organize yearly Growth (non-fiction books and articles) and Fun (fiction books and comics) shelves, discover and Basal-rank new reading candidates from their taste and growth history, or browse their library in vault-view before deciding whether an item warrants distillation.

## Decision

1. **Reuse `type: area-profile` without schema forks (`2.Areas/Reading/Profile.md`)**: Keep `2.Areas/Reading/Profile.md` strictly on the DEC-AIC-0097 `type: area-profile` frontmatter schema (storing yearly intent in `focus_horizon`, favorite Growth categories and Fun genres in `priorities`, format preferences in `preferred_platforms`, and reading taste in `preferences` plus Markdown body).
2. **First-class `type: reading` library notes (`libs/vault/domain/src/lib/reading-library/`, `libs/vault/application/src/lib/reading-library/`)**: Recognize `type: reading` notes under `2.Areas/Reading/Library/` with `track` (`growth | fun`), `format` (`book | article | comic`), `status` (`planned | reading | read | paused | dropped`), `categories` (merging optional `genres`), `target_year`, `finished_year`, optional `rating` (1-5), optional page progress (`current_page`, `total_pages`), optional article metadata (`url`, `estimated_minutes`), `distill_candidate`, optional links (`raw_source`, `skills`, `areas`, `goals`), and takeaway body. Exclude `readingItem` notes from `concept`, `expression`, `slide`, `rawRole`, `raw`, `due_for_review`, `record_session`, `tier2_payload`, `list_raw`, course discovery, and Vault Link Graph (`/`) nodes (keeping `type: reading` scoped to `/reading` with 1-click deep-links to linked `raw_source`, `skills`, `areas`, `goals`, `concepts`, and `expressions` in Graph).
3. **Dedicated `TOOL_PROFILES['reading-area']` and `reading` agent (`apps/vault-mcp-server`, `.agents/definitions/reading.json`, `skills/reading/`)**: Preserve legacy `TOOL_PROFILES.reading` intact and add a tight `TOOL_PROFILES['reading-area']` exposing only `get_area_profile`, `upsert_area_profile`, `list_reading`, `upsert_reading`, `list_notes`, `read_note`, `search`, `list_raw`, `list_skills`, and `list_expressions`. Bind `.agents/definitions/reading.json` to `profile: "reading-area"` with opt-in `webAccess: true` and `askesis-mcp`'s `rank_decisions`, paired with four skills (`reading-profile`, `manage-reading`, `discover-reading`, `reading-to-distill`). For libraries exceeding 50 items, `discover-reading` summarizes context by profile, active track, top-rated items (`rating >= 4`), currently reading and recent reads, and a deduplication title blocklist before web search and Basal ranking.
4. **Read-only `/reading` view and responsive 6-tab header (`libs/vault/adapter-view`, `libs/vault-view/data-access`, `libs/vault-view/feat-reading`, `libs/vault-view/ui`, `apps/vault-view`)**: Serve `GET /reading.json` over loopback (`127.0.0.1`), register `/reading` and `/app/reading` SPA fallback routes, and add lazy-loaded `@askesis/vault-view-feat-reading` (`ReadingFeatureComponent` as sole public export) with an Area Profile banner, Growth/Fun track split, status shelves (`Paused` and `Dropped` collapsed by default), year/category/format/distill filters, page progress and reading-time indicators, and a right-hand inspector drawer with 1-click `/#open=<path>` and `/climb#note=<path>` deep-links. Update `HeaderShellComponent` with a 6-tab breakpoint ladder (`900px`, `720px`, `600px`, `480px`) and automatic `scrollIntoView` for the active tab on narrow viewports.

## Consequences

- `type: area-profile` is validated as a reusable multi-Area personalization pattern across both Learning and Reading without schema drift.
- `vault-mcp-server` remains strictly zero-network (DEC-AIC-0074) with preview-before-write safety (DEC-AIC-0009), and `vault-view-server` remains strictly loopback-only.
- Legacy `TOOL_PROFILES.reading` remains backward-compatible while the new `reading` agent is strictly sandboxed from raw conversion, concept creation, sparring, and planning writes.
- Keeping `type: reading` out of Graph (`/`) prevents visual clutter while preserving 1-click Graph navigation for linked raw sources, skills, concepts, and expressions.
- The 6-tab `vault-view` header stays usable down to `390x844` mobile viewports with zero horizontal page overflow.

## Alternatives Considered

- **Overwriting `TOOL_PROFILES.reading` for the new agent**: Rejected because existing callers and tests rely on legacy `TOOL_PROFILES.reading`; introducing `TOOL_PROFILES['reading-area']` avoids collisions and enforces tighter least-privilege boundaries.
- **Indexing `type: reading` notes as nodes in Graph (`/`)**: Rejected to keep the spatial link graph focused on knowledge synthesis and planning while `/reading` serves shelf browsing and deep-links to Graph for linked raw sources, skills, concepts, and expressions.
- **Folding Reading Library tracking into the `source` agent**: Rejected because `source` is strictly offline and focused on raw ebook conversion and concept synthesis, whereas `reading` needs opt-in web discovery and Basal ranking without raw conversion or concept-write tools.
