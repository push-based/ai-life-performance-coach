---
doc_type: evidence
id: EVID-AIC-0001
title: "Vault Graph Visual Grammar Audit and Pre-Attentive Encoding Benchmarks"
summary: "Live Chrome DevTools audit of apps/vault-view across a multi-entity fixture vault and external PKM/visualization benchmarks documenting entity recognizability gaps, hue collisions across 27 encodings, unfolded project-note and video-course clutter, invisible habit definitions, and mobile/filter chrome overlaps."
status: active
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-25
links: ["DEC-AIC-0031","DEC-AIC-0053","DEC-AIC-0054","DEC-AIC-0057","DEC-AIC-0058","DEC-AIC-0062"]
tags: ["kind/evidence","topic/vault-view"]
---

# EVID-AIC-0001: Vault Graph Visual Grammar Audit and Pre-Attentive Encoding Benchmarks

## What This Evidence Is

A live Chrome DevTools UI audit and external visual-encoding benchmark of the `apps/vault-view` graph surface (observed: `feat/165-surface-distilled-concepts` @ 2026-12-25) evaluating how quickly users can distinguish books, video courses, projects, workstreams, areas, five-level plans (`year`, `quarter`, `month`, `week`, `day`), and habits on first glance.

## Links

- `DEC-AIC-0031` — Habit definitions checked off per day
- `DEC-AIC-0053` — Separate workstreams category in the vault graph
- `DEC-AIC-0054` — Separate plans category in the vault graph
- `DEC-AIC-0057` — Separate project notes from project nodes
- `DEC-AIC-0058` — Five-state workstream lifecycle visuals
- `DEC-AIC-0062` — Angular frontend architecture standards for `vault-view`

## How to Reproduce

1. Create a fixture vault containing a Book (`raw_role: index` + chapters + concept), a Project with five Workstreams (`draft`, `ready`, `in-progress`, `finished`, `migrated`), a Habit workstream (`## Habits` per `DEC-AIC-0031`), a Video Course stored as a Project with eight lesson notes, two Areas, and five Plan levels (`Yearly` through `Daily`).
2. Serve the vault via `node apps/vault-view-server/dist/main.js --vault <fixture> --port 4798`.
3. Inspect `http://127.0.0.1:4798/` in Chrome DevTools at `1440x900` (default overview and Filters open) and `390x844` (mobile).

## Result

1. **Asymmetric pre-attentive recognizability** (observed: `apps/vault-view` @ 2026-12-25): Books stand out immediately (`r = 15`, rounded frame, open-book glyph, outer progress ring, always-on bold label, folded chapters). Projects, Areas, Workstreams, Habits, and Plans render as undifferentiated `5–11px` circles or tiny hexagons with no internal glyphs, no always-visible canvas legend, and uniform hexagon sizing across all five Plan levels (`Year` through `Day`).
2. **Graph clutter from unfolded project notes and video courses** (observed: fixture vault @ 2026-12-25): A single video course stored under `1.Projects/` with 8 lesson notes emitted 9 top-level orange nodes (33% of visible nodes) because Projects do not fold `project-notes` and courses lack a dedicated learning-source container.
3. **Color channel overload and hue collisions** (observed: `apps/vault-view/src/styles.css` @ 2026-12-25): 27 filterable states across 5 sections share overlapping hues (`--plan-week` and `--ws-ready` both `#38bdf8`; `--plan-day` and `--attempted` both `#fb7185`; `--plan-year` and `--tier1`/`--highlight` amber/gold; `--ws-finished` and `--complete` both `#34d399`; `--ws-migrated` `#c084fc` collides with `--areas` `#a78bfa`).
4. **Invisible habits** (observed: `libs/vault/application/src/lib/vault/view-graph.ts` @ 2026-12-25): `VaultViewGraph` exposes no `habitCount` field, so habit-bearing workstreams render identically to ordinary `in-progress` workstreams.
5. **Responsive and chrome collisions** (observed: Chrome DevTools @ 2026-12-25): At `390x844`, `HeaderShellComponent` overlaps the `Vault / Second brain` brand text with the `Graph` nav pill. At `1440x900`, opening the `Filters` drawer shifts `.filters-toggle.open` to `left: 300px`, colliding with `.layout-toggle` (`left: 124px`).

## Interpretation

- **Orthogonal visual channels (Bertin / Ware pre-attentive processing)**: Mapping entity type to silhouette + internal glyph, hierarchy to size tier, domain family to <=6 hues, and status/progress to rings or strokes eliminates hue collisions and lets users decode node types in under 500 ms without opening Filters.
- **Macro-node folding and lenses (Heptabase / Capacities / Tana benchmarks)**: Extending Book-style folding to Projects (hiding `project-notes` until expanded), modeling Video Courses as structured learning-source containers (play glyph + folded lessons), and offering one-click Graph Lenses (`All (Folded)`, `Learning`, `Execution`) prevents graph hairballs while preserving auto-computed layout.
- **Habits visibility**: Exposing `habitCount` from `## Habits` definitions (`DEC-AIC-0031`) lets the graph surface habit anchors with a repeat glyph without inventing separate habit files.
