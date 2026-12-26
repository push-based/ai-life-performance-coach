---
doc_type: decision
id: DEC-AIC-0089
title: "Fold project notes into expandable project hubs and support first-class video course containers in vault-view"
summary: "Folds project-notes inside their parent Project hub by default with radial expansion on click, extends vault-domain and view-graph.ts to recognize structured Video Courses (raw_role: course-index/lesson or type: course) with play-triangle hubs, progress rings, folded lessons, and distilled concept layout, and auto-expands parent containers on search or deep-link selection."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-26
links: ["EVID-AIC-0001","DEC-AIC-0053","DEC-AIC-0057","DEC-AIC-0058","DEC-AIC-0062","DEC-AIC-0088"]
tags: ["kind/decision","topic/vault-view"]
---

# DEC-AIC-0089: Fold project notes into expandable project hubs and support first-class video course containers in vault-view

## Context

Unlike Books (which fold chapters inside a single expandable hub), Projects previously placed every child `project-notes` file directly into the top-level force layout, and Video Courses stored under `1.Projects/` or `3.Resources/0.Raw/Courses/` had no dedicated container representation (`EVID-AIC-0001`). A single course with 8-20 lessons emitted 9-21 loose orange dots that visually dominated the graph.

## Decision

1. **Fold `project-notes` inside expandable Project hubs.** `GraphDataStore` indexes `projectNotesByProject` and `workstreamsByProject`, `computeForceLayout` excludes folded project notes from the top-level force simulation (routing springs to the parent Project hub), and `GraphFilterStore` tracks `expandedProjects` so `project-notes` stay folded until the user clicks the Project hub or searches/selects a folded child.
2. **Support first-class Video Course containers (`course-index` / `lesson`).** Extend `RawRole` in `libs/vault/domain` with `'course-index' | 'lesson'` (also recognizing `type: course` and index notes under `3.Resources/0.Raw/Courses/<Course>/`). `writeViewGraph` emits `course`, `lessonCount`, `lessonsComplete`, `conceptsFrom`, and `notesFrom`, and excludes course notes from `project: true` so they never render as orange project dots.
3. **Render Video Course hubs and radial expansion consistently with Books.** Render Video Courses as `r=15` Indigo/Blue rounded squares with a play-triangle glyph, outer progress ring, folded lessons, and Side-by-side / Orbital concept layout. Update `GraphDetailPanelSmartComponent` so selecting a Video Course displays its lessons and distilled concepts and selecting a Project displays its workstreams and folded project notes.

## Consequences

- Projects with many `project-notes` render as a single hub with child count by default and expand cleanly without overlapping neighbors.
- Video Courses render as structured Knowledge hubs with play glyphs and folded lessons, whether stored under `3.Resources/0.Raw/Courses/` or tagged `type: course`.
- Search hits and deep-links targeting a folded project note or course lesson automatically expand the parent container and frame the node.

## Alternatives Considered

- **Hide `project-notes` permanently via default filters.** Rejected: users still need progressive disclosure on click and search-to-frame discoverability without manually toggling filter chips.
- **Auto-migrate existing user folders from `1.Projects/` to `3.Resources/0.Raw/Courses/`.** Rejected: mutating user vault folders without consent violates vault ownership; recognizing `type: course` works in-place.
