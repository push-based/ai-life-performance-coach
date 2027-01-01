# @askesis/vault-view-feat-reading

**Reading library shelves, Growth/Fun filters, and item inspector for the [vault view](../../../docs/guide/vault-view.md).** It is lazy-loaded at `/reading` and binds `ReadingStore` to the Area Profile summary banner, status-grouped reading shelves (`Currently Reading`, `Planned`, `Read`, `Paused`, `Dropped`), facet filters, and a right-hand inspector drawer.

## What it does not do

- **No direct HTTP calls or vault mutations.** Network calls live in [`@askesis/vault-view-data-access`](../data-access/README.md) (`GET /reading.json` over loopback); v1 is strictly read-only, with all mutations owned by `vault-mcp-server`.
- **No external cover-art requests.** Cards use vector format glyphs and typography only, keeping the viewer strictly offline and loopback-only.
- **No sibling feature imports or leaked sub-components.** `@nx/enforce-module-boundaries` restricts `type:feat` to `type:ui`, `type:data-access`, `type:util`, and `scope:shared`; only `ReadingFeatureComponent` is exported from `src/index.ts`.

## Architecture fit

- **Scope:** `scope:vault-view`
- **Style:** `architecture:layered` (`type:feat`)
- **Depends on:** [`@askesis/vault-view-data-access`](../data-access/README.md), [`@askesis/vault-view-ui`](../ui/README.md), [`@askesis/vault-view-util`](../util/README.md)
- **Used by:** [`@askesis/vault-view`](../../../apps/vault-view/README.md) (lazy-loaded on `/reading`)

```text
[apps/vault-view route '/reading']
                │
                ▼
     [ReadingFeatureComponent] ──provides──▶ [ReadingStore]
      │        │          │          │
      ▼        ▼          ▼          ▼
 [Profile] [Shelves]   [Cards]  [Inspector] ──▶ [@askesis/vault-view-ui]
```

## Internal architecture & rules

- **Typed component folders & suffixes (DEC-AIC-0063):** The route entry lives at `src/lib/reading.component.ts` (`ReadingFeatureComponent`, `vault-reading-feature`), with five private pure `input()`/`output()` composite views under `src/lib/composite/<name>/` (`ReadingProfileBannerCompositeComponent`, `ReadingShelfListCompositeComponent`, `ReadingCardCompositeComponent`, `ReadingInspectorCompositeComponent`, `ReadingEmptyStateCompositeComponent`).
- **Thin feature container + pure composites:** `ReadingFeatureComponent` provides `ReadingStore` and handles keyboard shortcuts (`/` to focus search, `Esc` to clear search or close the inspector and restore focus); child composites never inject services or stores.
- **Graph link guard:** `type: reading` notes stay scoped to `/reading`, so the inspector deep-links into Graph (`/#open=<path>`) for linked `raw_source`, skills, areas, goals, concepts, and expressions (plus `/climb#note=<path>` for distilled concepts).
- **Component standards (DEC-AIC-0062):** `ChangeDetectionStrategy.OnPush` everywhere, external `.html`/`.css` files with zero inline styles, explicit `public`/`private` member accessibility, non-nested card triggers, and zero comments in source code (DEC-AIC-0011).

## Public surface

- `ReadingFeatureComponent` (`vault-reading-feature`) — Root route feature component providing `ReadingStore` and coordinating the [Reading Area](../../../docs/guide/reading.md) profile banner, Growth/Fun track split, facet and status filtering, status shelves, empty/loading/error states, and right-hand item inspector.

## How to extend it

1. Add new reading DTO fields, filters, or derived signals to `ReadingStore` in `@askesis/vault-view-data-access`.
2. Create or update a private `OnPush` composite under `src/lib/composite/<name>/` (`*CompositeComponent`) using `@askesis/vault-view-ui` atoms and molecules.
3. Wire inputs and outputs in `ReadingFeatureComponent` without exporting private composites from `src/index.ts`.
4. Run `npm exec nx lint @askesis/vault-view-feat-reading`, `npm exec nx typecheck @askesis/vault-view-feat-reading`, and `npm exec nx test @askesis/vault-view-feat-reading`.

## Running & testing

Unit tests run in Vitest; `ngc` type-checks all templates and strict signal inputs.

```sh
npm exec nx test @askesis/vault-view-feat-reading
npm exec nx lint @askesis/vault-view-feat-reading
npm exec nx typecheck @askesis/vault-view-feat-reading
```

## Key ADRs

- [DEC-AIC-0098](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0098-add-specialized-reading-area-library-tracker-basal-recommendations-and-reading-view.md) — Defines the Reading Area profile reuse, `type: reading` library model, `reading-area` tool profile, and `/reading` view.
- [DEC-AIC-0097](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0097-add-reusable-area-profiles-learning-area-agent-explicit-skills-with-derived-mastery-offline-online-course-ingestion-and-learning-view.md) — Establishes the reusable `type: area-profile` convention and PARA Area view pattern.
- [DEC-AIC-0062](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0062-establish-angular-frontend-architecture-standards-ui-component-types-and-nx-guardrails-for-vault-view.md) — Codifies smart container responsibilities, `OnPush`, external templates/styles, and Nx guardrails.
- [DEC-AIC-0063](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0063-adopt-typed-component-taxonomy-with-smart-components-ui-atoms-molecules-and-type-suffixes.md) — Adopts feature, smart, and composite component suffixes and directory rules.
- [DEC-AIC-0060](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md) — Governs the eight-section package README structure and Docusaurus ingestion.
