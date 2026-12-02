# @ai-coach/vault-view-feat-plans

**Goal chain tree, effort timeline heatmap, and plan detail drawer for the [vault view](../../../docs/guide/vault-view.md).** It is lazy-loaded at `/plans` and binds `PlansStore` to the time-span toolbar, hierarchical goal tree, effort grid, and goal/row detail views.

## What it does not do

- **No direct HTTP calls or URL hash manipulation.** Network calls and hash synchronization live in [`@ai-coach/vault-view-data-access`](../data-access/README.md).
- **No sibling feature imports.** `@nx/enforce-module-boundaries` restricts `type:feat` to `type:ui`, `type:data-access`, `type:util`, and `scope:shared`.
- **No leaked internal sub-components.** Only `PlansPageComponent` is exported from `src/index.ts`; sub-components stay private to this library.

## Architecture fit

- **Scope:** `scope:vault-view`
- **Style:** `architecture:layered` (`type:feat`)
- **Depends on:** [`@ai-coach/vault-view-data-access`](../data-access/README.md), [`@ai-coach/vault-view-ui`](../ui/README.md), [`@ai-coach/vault-view-util`](../util/README.md)
- **Used by:** [`@ai-coach/vault-view`](../../../apps/vault-view/README.md) (lazy-loaded on `/plans`)

```text
[apps/vault-view route '/plans']
               │
               ▼
     [PlansPageComponent] ──provides──▶ [PlansStore]
       │       │        │
       ▼       ▼        ▼
  [GoalTree] [Timeline] [DetailPanel → GoalDetail / RowDetail] ──▶ [@ai-coach/vault-view-ui]
```

## Internal architecture & rules

- **One directory per component:** The route entry lives in `src/lib/feat-plans/`, with private views in `goal-tree/`, `effort-timeline/`, `plans-detail-panel/`, `plans-goal-detail/`, and `plans-row-detail/`.
- **Thin smart container + pure sub-views:** `PlansPageComponent` provides `PlansStore` and handles global shortcuts (`←`, `→`, `T`, `A`, `Esc`); all child components are purely `input()`/`output()`-driven.
- **Shared UI primitives:** Toolbar controls, segmented zoom buttons, badges, detail drawer chrome, and Obsidian/Graph note links come from `@ai-coach/vault-view-ui`.
- **Component standards (ADR-AIC-0062):** `ChangeDetectionStrategy.OnPush` everywhere, external `.html`/`.css` files for templates over ~40 lines, explicit `public`/`private` member accessibility, and zero comments in source code (ADR-AIC-0011).

## Public surface

- `PlansPageComponent` (`vault-plans-page`) — Root route component providing `PlansStore` and coordinating span navigation, goal selection, effort timeline zoom, and the detail drawer.

## How to extend it

1. Add any new plan queries or derived signals to `PlansStore` in `@ai-coach/vault-view-data-access` and pure period/formatting helpers to `@ai-coach/vault-view-util`.
2. Create or update a private `OnPush` view in its own `src/lib/<name>/` folder using `@ai-coach/vault-view-ui` primitives.
3. Pass inputs/outputs from `PlansPageComponent` or `PlansDetailPanelComponent` without exporting private components from `src/index.ts`.
4. Run `npm exec nx lint @ai-coach/vault-view-feat-plans`, `npm exec nx typecheck @ai-coach/vault-view-feat-plans`, and `npm exec nx test @ai-coach/vault-view-feat-plans`.

## Running & testing

Unit tests run in Vitest; `ngc` type-checks all templates and strict signal inputs.

```sh
npm exec nx test @ai-coach/vault-view-feat-plans
npm exec nx lint @ai-coach/vault-view-feat-plans
npm exec nx typecheck @ai-coach/vault-view-feat-plans
```

## Key ADRs

- [ADR-AIC-0059](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0059-migrate-the-vault-view-to-an-angular-layered-application-with-frontend-owned-dtos.md) — Establishes the Angular layered frontend and feature library split for the vault view.
- [ADR-AIC-0062](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0062-establish-angular-frontend-architecture-standards-ui-component-types-and-nx-guardrails-for-vault-view.md) — Codifies smart container responsibilities, `OnPush`, external templates/styles, and Nx guardrails.
- [ADR-AIC-0051](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0051-organize-workspace-into-apps-and-libs-with-hexagonal-and-layered-boundaries.md) — Defines workspace tags and `@nx/enforce-module-boundaries` constraints.
- [ADR-AIC-0060](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md) — Governs the eight-section package README structure and Docusaurus ingestion.
