# @ai-coach/vault-view-feat-climb

**Seven-step learning climb ladder, `ng-diagram` structure drawing board, and freehand sketch pad for the [vault view](../../../docs/guide/vault-view.md).** It is lazy-loaded at `/climb` and connects `ClimbStore` to the Stairs, Draw, and Sketch tabs.

## What it does not do

- **No direct HTTP calls.** Structure, reveal, generate, and sketch endpoints are invoked through `ClimbStore` in [`@ai-coach/vault-view-data-access`](../data-access/README.md).
- **No sibling feature imports.** `@nx/enforce-module-boundaries` restricts `type:feat` to `type:ui`, `type:data-access`, `type:util`, and `scope:shared`.
- **No leaked internal sub-components.** Only `ClimbPageComponent` is exported from `src/index.ts`; tabs, diagram board, and reveal panel stay private to this library.

## Architecture fit

- **Scope:** `scope:vault-view`
- **Style:** `architecture:layered` (`type:feat`)
- **Depends on:** [`@ai-coach/vault-view-data-access`](../data-access/README.md), [`@ai-coach/vault-view-ui`](../ui/README.md), [`@ai-coach/vault-view-util`](../util/README.md), `ng-diagram`
- **Used by:** [`@ai-coach/vault-view`](../../../apps/vault-view/README.md) (lazy-loaded on `/climb`)

```text
[apps/vault-view route '/climb']
               │
               ▼
     [ClimbPageComponent] ──provides──▶ [ClimbStore]
       │       │       │
       ▼       ▼       ▼
  [StairsTab] [DrawTab → Board + RevealPanel] [SketchTab] ──▶ [@ai-coach/vault-view-ui]
```

## Internal architecture & rules

- **One directory per component:** The route entry lives in `src/lib/feat-climb/`, with private components in `climb-stairs-tab/`, `climb-draw-tab/`, `climb-reveal-panel/`, `climb-sketch-tab/`, `climb-board/`, and `climb-board-nodes/`.
- **Preview-before-write UX:** Structure saves, Generate recordings, and PNG sketch uploads always preview first in `<vault-result-panel>` before the user confirms the write.
- **Interactive drawing isolation:** `ClimbBoardComponent` encapsulates `ng-diagram` (`provideNgDiagram()`, custom concept and layer node templates) behind `load()` and `drawing()`.
- **Component standards (ADR-AIC-0062):** `ChangeDetectionStrategy.OnPush` everywhere, external `.html`/`.css` files for templates over ~40 lines, explicit `public`/`private` member accessibility, and zero comments in source code (ADR-AIC-0011).

## Public surface

- `ClimbPageComponent` (`vault-climb-page`) — Root route component providing `ClimbStore`, tab switching, book/topic selection, and keyboard shortcuts (`A`, `P`, `↑`/`↓`).

## How to extend it

1. Add any new climb API calls or state signals to `ClimbStore` in `@ai-coach/vault-view-data-access` and pure climb step helpers to `@ai-coach/vault-view-util`.
2. Create or update a private `OnPush` component in its own `src/lib/<name>/` folder using `@ai-coach/vault-view-ui` primitives.
3. Wire it into `ClimbPageComponent` or the owning tab without exporting private components from `src/index.ts`.
4. Run `npm exec nx lint @ai-coach/vault-view-feat-climb`, `npm exec nx typecheck @ai-coach/vault-view-feat-climb`, and `npm exec nx test @ai-coach/vault-view-feat-climb`.

## Running & testing

Unit tests run in Vitest; `ngc` type-checks all templates, `ng-diagram` node templates, and strict signal bindings.

```sh
npm exec nx test @ai-coach/vault-view-feat-climb
npm exec nx lint @ai-coach/vault-view-feat-climb
npm exec nx typecheck @ai-coach/vault-view-feat-climb
```

## Key ADRs

- [ADR-AIC-0059](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0059-migrate-the-vault-view-to-an-angular-layered-application-with-frontend-owned-dtos.md) — Establishes the Angular layered frontend and feature library split for the vault view.
- [ADR-AIC-0062](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0062-establish-angular-frontend-architecture-standards-ui-component-types-and-nx-guardrails-for-vault-view.md) — Codifies smart container responsibilities, `OnPush`, external templates/styles, and Nx guardrails.
- [ADR-AIC-0051](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0051-organize-workspace-into-apps-and-libs-with-hexagonal-and-layered-boundaries.md) — Defines workspace tags and `@nx/enforce-module-boundaries` constraints.
- [ADR-AIC-0060](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md) — Governs the eight-section package README structure and Docusaurus ingestion.
