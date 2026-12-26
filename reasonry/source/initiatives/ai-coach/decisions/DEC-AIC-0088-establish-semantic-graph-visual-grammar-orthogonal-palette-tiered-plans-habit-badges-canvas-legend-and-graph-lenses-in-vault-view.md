---
doc_type: decision
id: DEC-AIC-0088
title: "Establish semantic graph visual grammar, orthogonal palette, tiered plans, habit badges, canvas legend, and graph lenses in vault-view"
summary: "Replaces undifferentiated node circles and colliding rainbow colors in apps/vault-view with an orthogonal pre-attentive visual grammar (distinct silhouettes, glyphs, and hub sizes for Books, Projects, Areas, Workstreams, Plans, Concepts, and Habit owners), exposes habitCount in graph.json, adds a pure GraphLegendMoleculeComponent, and introduces one-click Graph Lenses with an empty filtered state."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-26
links: ["EVID-AIC-0001","DEC-AIC-0031","DEC-AIC-0053","DEC-AIC-0054","DEC-AIC-0057","DEC-AIC-0058","DEC-AIC-0062"]
tags: ["kind/decision","topic/vault-view"]
---

# DEC-AIC-0088: Establish semantic graph visual grammar, orthogonal palette, tiered plans, habit badges, canvas legend, and graph lenses in vault-view

## Context

In `apps/vault-view`, Books were immediately recognizable via rounded square frames, open-book glyphs, progress rings, and `r=15` sizing, while Projects, Areas, Workstreams, Plans (`year` through `day`), and Habit owners collapsed into undifferentiated `5-11px` shapes with no internal glyphs, uniform Plan hexagon sizing, no visible canvas legend, and five cross-category color hue collisions (`EVID-AIC-0001`). Notes defining `## Habits` (`DEC-AIC-0031`) exposed no `habitCount` in `GET /graph.json` and were visually indistinguishable from ordinary workstreams or areas.

## Decision

1. **Expose `habitCount` in `GET /graph.json`.** `writeViewGraph` in `libs/vault/application/src/lib/vault/view-graph.ts` computes `habitCount` via `parseHabits(note.body).habits.length` for non-plan notes (0 for plan notes) and exposes it on `VaultViewGraph` and `GraphNodeDto`.
2. **Adopt an orthogonal visual grammar and collision-free palette.** Replace the rainbow plan palette with a monochrome warm gold/amber luminance ramp (`--plan-year` through `--plan-day`) and keep all five workstream states (`DEC-AIC-0058`) within a single teal/slate execution family so no hues collide across Plans, Workstreams, Areas, or Mastery rings.
3. **Encode entity types with silhouettes, internal glyphs, and size tiers.** Render Projects as `r=14` rounded badges with a flag glyph and child count, Areas as `r=13` rotated soft diamond-boxes with a compass glyph, Plans as scaled hexagons (`Y=14, Q=12, M=10, W=8, D=6`) with level letter glyphs (`Y`/`Q`/`M`/`W`/`D`), and Habit owners (`habitCount > 0`) with a repeat glyph (`↻`) badge on the canvas and a Habits pill in the detail drawer.
4. **Add pure `GraphLegendMoleculeComponent` and one-click Graph Lenses.** Add `vault-graph-legend` in `libs/vault-view/ui` (`DEC-AIC-0062`, `OnPush`, zero `data-access` imports) and add `activeLens` (`all` | `learning` | `execution`), `setLens`, and `resetFilters` in `GraphFilterStore` with an actionable empty-canvas card when filters hide all nodes.

## Consequences

- First-time viewers can distinguish every core entity by silhouette, glyph, and size tier without relying on hue alone or opening the Filters drawer.
- Plans and Workstreams no longer collide in hue with each other, Areas, or Mastery states in either dark or light theme.
- Habit-bearing workstreams and areas surface their `## Habits` definitions (`DEC-AIC-0031`) on both the graph canvas and the detail view without creating separate markdown files per habit.
- Switching between `All (Folded)`, `Learning`, and `Execution` lenses focuses the canvas in one click while preserving Book expansion, Focus Reader, and five-state workstream semantics.

## Alternatives Considered

- **Keep the existing rainbow plan colors and rely only on tooltips.** Rejected: cross-category hue collisions (`--plan-week` vs `--ws-ready`, `--plan-day` vs `--attempted`) degrade pre-attentive scanning (`EVID-AIC-0001`).
- **Emit synthetic habit nodes in `graph.json`.** Rejected: violates `DEC-AIC-0031` (habits live under `## Habits` inside owning notes) and would add graph clutter.
