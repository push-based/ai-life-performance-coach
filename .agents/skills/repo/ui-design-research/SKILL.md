---
name: ui-design-research
description: Run proactive UI/UX and visual craft research for apps/vault-view and apps/docs — covering user flows, information architecture, visual hierarchy, typography, color and surface systems, micro-interactions, accessibility, and external pattern benchmarking — saving reusable findings as EVID-AIC-* in reasonry/ and design specs in reasonry/output/documents/. Use when the user says "research UI patterns", "design this view", "benchmark UX for vault-view", "create a UI design spec", or wants evidence-backed visual and interaction direction before coding.
---

# UI Design Research

Produce evidence-backed UX, interaction, and visual craft direction for `apps/vault-view` and `apps/docs` before implementation begins.

## Scope & Boundaries

- **Target surfaces**: `apps/vault-view` (Angular app governed by `DEC-AIC-0062`) and `apps/docs` (Docusaurus documentation site governed by `DEC-AIC-0032` and `DEC-AIC-0060`).
- **Write scope**: You may write **only** reusable evidence (`EVID-AIC-*` under `reasonry/source/initiatives/ai-coach/evidence/` via `reasonry-keeper` `upsert_document`) and design specs under `reasonry/output/documents/` (e.g., `reasonry/output/documents/design/<slug>.md`).
- **No app source edits**: Never edit application code under `apps/` or `libs/`. Hand off approved specs to `builder` for implementation.
- **No `life-vault` access**: Never read or access the user's private Obsidian vault.

## Core Rules

1. **Ground in existing architecture first.** Inspect existing views, CSS tokens, shared UI components (`libs/vault-view/ui*` or `apps/vault-view`), and governing ADRs (`DEC-AIC-0062`, `DEC-AIC-0032`) before proposing new visual primitives.
2. **Evidence over taste.** Back visual and UX recommendations with concrete benchmarks, accessibility standards (WCAG 2.2 AA contrast, keyboard focus, reduced motion), or observed user-flow friction.
3. **Follow Reasonry citation rules.** Load `corpus-navigation` / `corpus-maintenance` via `reasonry-keeper` (`get_skill`). In `reasonry/output/documents/` specs, cite every non-obvious architectural or evidence claim as `_Source: <ID> §<Section>_` (adding `(<doc_type>, <status>)` when not an accepted decision).
4. **Preview before persisting.** Summarize proposed `EVID-AIC-*` records and design spec outlines and confirm with the user before writing files or calling `upsert_document(execute=true)`.

## Research Dimensions

Cover every dimension relevant to the target view:

1. **User Flow & Task Jobs**: Entry points, primary action, secondary actions, error/recovery paths, and progressive disclosure.
2. **Information Architecture**: Navigation hierarchy, grouping, scan order, and what is hidden until needed.
3. **Visual Hierarchy & Layout**: Grid, spacing rhythm, focal point, density, and responsive breakpoints.
4. **Typography & Readability**: Type scale, line length, tabular numerals for metrics/dates, and heading contrast.
5. **Color, Surface & Token System**: Semantic tokens (surface, border, ink, accent, status), light/dark parity, and contrast ratios.
6. **Micro-Interactions & States**: Transitions, feedback affordances, and the 7 UI states (`default`, `loading`, `empty`, `error`, `hover/focus`, `disabled/read-only`, `narrow/responsive`).
7. **Accessibility**: Semantic landmarks, keyboard navigation order, visible focus rings, ARIA live regions, and `prefers-reduced-motion`.
8. **External Pattern Benchmarks**: 2–4 concrete comparable tools or design systems, noting what transfers cleanly and what does not fit `ai-coach`.

## Deliverables

1. **Reusable Evidence (`EVID-AIC-*`)** (when findings apply beyond a single screen):
   - Created via `reasonry-keeper` `upsert_document` under `reasonry/source/initiatives/ai-coach/evidence/` with `owners: ["PushBased"]`, `reviewers: ["Maintainers"]`, `tags: ["kind/evidence" | "kind/reference", "topic/vault-view" | "topic/docs"]`.
   - Includes `## What This Evidence Is`, `## Result`, `## Interpretation`, and `## Links`.
2. **Design Spec (`reasonry/output/documents/design/<slug>.md`)**:
   - Problem & target surface, user flow, layout/component contract (respecting pure `ui` components per `DEC-AIC-0062`), token changes, 7-state specification, accessibility requirements, cited `_Source: ..._` links, and explicit handoff notes for `builder`.
3. **Next Step**: Hand off the design spec to `builder` (or `planner` if a new GitHub issue / plan phase is needed).
