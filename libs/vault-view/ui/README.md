# @ai-coach/vault-view-ui

**Reusable, accessible, presentational Angular UI primitives, composite controls, and layout frames for the [vault view](../../../docs/guide/vault-view.md).** It centralizes shared visual patterns—buttons, cards, detail drawers, tags, eyebrows, pagers, steppers, metric tiles, segmented groups, result panels, note action links, and the top shell header—so feature libraries stay focused on state wiring.

## What it does not do

- **No `data-access`, stores, or HTTP calls.** `@nx/enforce-module-boundaries` restricts `type:ui` inside `scope:vault-view` to `type:ui`, `type:util`, and `scope:shared`. Every component receives data through `input()` signals and reports user intent through `output()` signals.
- **No feature or domain business rules.** Graph filtering, planning calculations, and climb scoring belong in `libs/vault-view/util`, `libs/vault-view/data-access`, or `libs/vault-view/feat-*`.
- **No inline styles.** Component styles live in dedicated `.css` files styled exclusively with design tokens from `apps/vault-view/src/styles.css`.

## Architecture fit

- **Scope:** `scope:vault-view`
- **Style:** `architecture:layered` (`type:ui`)
- **Depends on:** `@ai-coach/vault-view-util`
- **Used by:** [`@ai-coach/vault-view`](../../../apps/vault-view/README.md), `@ai-coach/vault-view-feat-graph`, `@ai-coach/vault-view-feat-plans`, `@ai-coach/vault-view-feat-climb`

```text
[app shell / feat-graph / feat-plans / feat-climb]
                        │
          input() / output() bindings
                        ▼
             [@ai-coach/vault-view-ui]
                        │
                        ▼
            [@ai-coach/vault-view-util]
```

## Internal architecture & rules

- **Three UI component types (ADR-AIC-0062):**
  - _Primitives:_ `ButtonComponent`, `EyebrowComponent`, `GlassCardComponent`, `MetricTilesComponent`, `ResultPanelComponent`, `SectionCardComponent`, `StatusPillComponent`, `StepperComponent`, `TagComponent`.
  - _Composites:_ `PagerComponent`, `SegmentedGroupComponent`, `NoteLinksComponent`, `DetailDrawerComponent` (compose primitives while staying purely `input()`/`output()`-driven).
  - _Layout shells:_ `ShellHeaderComponent` (app-level chrome with navigation and view toggles).
- **Zoneless & `OnPush` everywhere:** Every component sets `ChangeDetectionStrategy.OnPush`, uses standalone `imports`, and uses `vault-*` kebab-case element selectors.
- **Separate CSS and external templates:** Every component uses `styleUrl` (never inline `styles:` or static `style="..."`), and templates longer than ~40 lines live in a sibling `.html` file (`shell-header.component.html`).
- **Shared surface primitives:** `src/styles/primitives.css` (imported by `apps/vault-view/src/styles.css`) provides `.glass` and `.icon-btn` for floating chrome and canvas overlays.
- **Code hygiene:** Explicit `public`/`private` member accessibility on every class member and zero comments in source code (ADR-AIC-0011).

## Public surface

- **Actions & navigation:** `ButtonComponent` (`vault-button`), `SegmentedGroupComponent` (`vault-segmented-group`), `PagerComponent` (`vault-pager`), `NoteLinksComponent` (`vault-note-links`), `ShellHeaderComponent` (`vault-shell-header`, `ShellNavItem`).
- **Surfaces & layout:** `DetailDrawerComponent` (`vault-detail-drawer`), `GlassCardComponent` (`vault-glass-card`), `SectionCardComponent` (`vault-section-card`), `ResultPanelComponent` (`vault-result-panel`).
- **Indicators & metrics:** `EyebrowComponent` (`vault-eyebrow`), `StatusPillComponent` (`vault-status-pill`), `TagComponent` (`vault-tag`), `StepperComponent` (`vault-stepper`, `StepperItem`), `MetricTilesComponent` (`vault-metric-tiles`, `MetricTileItem`).

## How to extend it

1. Create a dedicated directory `src/lib/<name>/` with `<name>.component.ts` and `<name>.component.css` (plus `<name>.component.html` if the template exceeds ~40 lines), using `ChangeDetectionStrategy.OnPush`, a `vault-*` selector, and signal `input()`/`output()` APIs only.
2. Style using CSS custom properties from `apps/vault-view/src/styles.css` so dark and light themes work automatically.
3. Re-export the component and its public option/item interfaces from `src/index.ts`.
4. Add Vitest unit tests in `src/lib/ui-primitives.spec.ts` (or a dedicated `<name>.component.spec.ts`), then run `npm exec nx lint @ai-coach/vault-view-ui`, `npm exec nx typecheck @ai-coach/vault-view-ui`, and `npm exec nx test @ai-coach/vault-view-ui`.

## Running & testing

Unit tests run in Vitest with Angular's zoneless `TestBed` and component resource resolution—no real browser or backend server is required.

```sh
npm exec nx test @ai-coach/vault-view-ui
npm exec nx lint @ai-coach/vault-view-ui
npm exec nx typecheck @ai-coach/vault-view-ui
```

## Key ADRs

- [ADR-AIC-0059](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0059-migrate-the-vault-view-to-an-angular-layered-application-with-frontend-owned-dtos.md) — Establishes the Angular layered frontend architecture for the vault view.
- [ADR-AIC-0062](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0062-establish-angular-frontend-architecture-standards-ui-component-types-and-nx-guardrails-for-vault-view.md) — Codifies UI component types, `OnPush`, separate CSS/HTML standards, and Nx lint/typecheck/test guardrails.
- [ADR-AIC-0051](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0051-organize-workspace-into-apps-and-libs-with-hexagonal-and-layered-boundaries.md) — Defines workspace tags and `@nx/enforce-module-boundaries` rules.
- [ADR-AIC-0060](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md) — Governs the eight-section package README structure and Docusaurus ingestion.
