# @askesis/vault-view-feat-learning

**Skill mastery matrix, course roadmap, and learning inspector for the [vault view](../../../docs/guide/vault-view.md).** It is lazy-loaded at `/learning` and binds `LearningStore` to the Area Profile summary banner, track-grouped topologically ordered Skill Mastery Matrix, status-grouped Course Roadmap, and right-hand Skill/Course inspector drawers.

## What it does not do

- **No direct HTTP calls or vault mutations.** Network calls live in [`@askesis/vault-view-data-access`](../data-access/README.md) (`GET /learning.json` over loopback); v1 is strictly read-only, with all mutations owned by `vault-mcp-server`.
- **No duplicate graph canvas.** Spatial `Course → Concept → Expression` exploration stays in `@askesis/vault-view-feat-graph` via `/#open=<path>` deep-links.
- **No sibling feature imports or leaked sub-components.** `@nx/enforce-module-boundaries` restricts `type:feat` to `type:ui`, `type:data-access`, `type:util`, and `scope:shared`; only `LearningFeatureComponent` is exported from `src/index.ts`.

## Architecture fit

- **Scope:** `scope:vault-view`
- **Style:** `architecture:layered` (`type:feat`)
- **Depends on:** [`@askesis/vault-view-data-access`](../data-access/README.md), [`@askesis/vault-view-ui`](../ui/README.md), [`@askesis/vault-view-util`](../util/README.md)
- **Used by:** [`@askesis/vault-view`](../../../apps/vault-view/README.md) (lazy-loaded on `/learning`)

```text
[apps/vault-view route '/learning']
                │
                ▼
     [LearningFeatureComponent] ──provides──▶ [LearningStore]
      │        │          │          │
      ▼        ▼          ▼          ▼
 [Profile] [Skills]  [Courses]  [Inspectors] ──▶ [@askesis/vault-view-ui]
```

## Internal architecture & rules

- **Typed component folders & suffixes (DEC-AIC-0063):** The route entry lives at `src/lib/learning.component.ts` (`LearningFeatureComponent`, `vault-learning-feature`), with six private pure `input()`/`output()` composite views under `src/lib/composite/<name>/` (`LearningProfileBannerCompositeComponent`, `LearningSkillMatrixCompositeComponent`, `LearningCourseRoadmapCompositeComponent`, `LearningSkillInspectorCompositeComponent`, `LearningCourseInspectorCompositeComponent`, `LearningEmptyStateCompositeComponent`).
- **Thin feature container + pure composites:** `LearningFeatureComponent` provides `LearningStore` and handles global shortcuts (`/` to focus search, `Esc` to clear search or close the inspector); child composites never inject services or stores.
- **Shared UI primitives:** Mode tabs, detail drawers, status pills, tags, section cards, buttons, eyebrows, and Obsidian/Graph note links come from `@askesis/vault-view-ui`.
- **Component standards (DEC-AIC-0062):** `ChangeDetectionStrategy.OnPush` everywhere, external `.html`/`.css` files with zero inline styles, explicit `public`/`private` member accessibility, accessible non-nested card triggers, and zero comments in source code (DEC-AIC-0011).

## Public surface

- `LearningFeatureComponent` (`vault-learning-feature`) — Root route feature component providing `LearningStore` and coordinating the [Learning Area](../../../docs/guide/learning.md) overview, filtering, Skill Mastery Matrix, Course Roadmap, empty/loading/error states, and right-hand Skill/Course inspectors.

## How to extend it

1. Add new learning DTO fields, filters, or derived signals to `LearningStore` in `@askesis/vault-view-data-access`.
2. Create or update a private `OnPush` composite under `src/lib/composite/<name>/` (`*CompositeComponent`) using `@askesis/vault-view-ui` atoms and molecules.
3. Wire inputs and outputs in `LearningFeatureComponent` without exporting private composites from `src/index.ts`.
4. Run `npm exec nx lint @askesis/vault-view-feat-learning`, `npm exec nx typecheck @askesis/vault-view-feat-learning`, and `npm exec nx test @askesis/vault-view-feat-learning`.

## Running & testing

Unit tests run in Vitest; `ngc` type-checks all templates and strict signal inputs.

```sh
npm exec nx test @askesis/vault-view-feat-learning
npm exec nx lint @askesis/vault-view-feat-learning
npm exec nx typecheck @askesis/vault-view-feat-learning
```

## Key ADRs

- [DEC-AIC-0097](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0097-add-reusable-area-profiles-learning-area-agent-explicit-skills-with-derived-mastery-offline-online-course-ingestion-and-learning-view.md) — Defines Area Profiles, explicit Skills with derived mastery, Course Roadmap ingestion, and the `/learning` route.
- [DEC-AIC-0059](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0059-migrate-the-vault-view-to-an-angular-layered-application-with-frontend-owned-dtos.md) — Establishes the Angular layered frontend and feature library split for the vault view.
- [DEC-AIC-0062](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0062-establish-angular-frontend-architecture-standards-ui-component-types-and-nx-guardrails-for-vault-view.md) — Codifies smart container responsibilities, `OnPush`, external templates/styles, and Nx guardrails.
- [DEC-AIC-0063](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0063-adopt-typed-component-taxonomy-with-smart-components-ui-atoms-molecules-and-type-suffixes.md) — Adopts feature, smart, and composite component suffixes and directory rules.
- [DEC-AIC-0060](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md) — Governs the eight-section package README structure and Docusaurus ingestion.
