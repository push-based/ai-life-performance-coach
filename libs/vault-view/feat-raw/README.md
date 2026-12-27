# @ai-coach/vault-view-feat-raw

**Handwritten daily notes gallery, pending inbox photo strip, and multi-page photo inspector for the [vault view](../../../docs/guide/vault-view.md).** It is lazy-loaded at `/raw` and binds `RawStore` to the filter toolbar, pending `0.Inbox/` photo strip, month-grouped archived gallery (`3.Resources/0.Raw/Handwritten/`), and side-by-side photo/transcription inspector.

## What it does not do

- **No direct HTTP calls or image uploads.** Network calls and loopback image URLs live in [`@ai-coach/vault-view-data-access`](../data-access/README.md); v1 is strictly read-only.
- **No sibling feature imports.** `@nx/enforce-module-boundaries` restricts `type:feat` to `type:ui`, `type:data-access`, `type:util`, and `scope:shared`.
- **No leaked internal sub-components.** Only `RawFeatureComponent` is exported from `src/index.ts`; composite sub-components stay private to this library.

## Architecture fit

- **Scope:** `scope:vault-view`
- **Style:** `architecture:layered` (`type:feat`)
- **Depends on:** [`@ai-coach/vault-view-data-access`](../data-access/README.md), [`@ai-coach/vault-view-ui`](../ui/README.md), [`@ai-coach/vault-view-util`](../util/README.md)
- **Used by:** [`@ai-coach/vault-view`](../../../apps/vault-view/README.md) (lazy-loaded on `/raw`)

```text
[apps/vault-view route '/raw']
               │
               ▼
      [RawFeatureComponent] ──provides──▶ [RawStore]
       │        │         │
       ▼        ▼         ▼
 [PendingStrip] [Gallery] [NoteInspector] ──▶ [@ai-coach/vault-view-ui]
```

## Internal architecture & rules

- **Typed component folders & suffixes (DEC-AIC-0063):** The route entry lives at `src/lib/raw.component.ts` (`RawFeatureComponent`, `vault-raw-feature`), with private pure `input()`/`output()` composite views under `src/lib/composite/<name>/` (`PendingInboxStripCompositeComponent`, `ArchivedNotesGalleryCompositeComponent`, `RawNoteInspectorCompositeComponent`).
- **Thin feature container + pure composites:** `RawFeatureComponent` provides `RawStore` and handles global shortcuts (`/`, `↑`, `↓`, `←`, `→`, `Z`, `Esc` guarded against presentation mode); all child components are purely `input()`/`output()`-driven composites.
- **Shared UI primitives:** Filter buttons, eyebrows, status pills, tags, section cards, pagers, and Obsidian/Graph note links come from `@ai-coach/vault-view-ui`.
- **Component standards (DEC-AIC-0062):** `ChangeDetectionStrategy.OnPush` everywhere, external `.html`/`.css` files, explicit `public`/`private` member accessibility, and zero comments in source code (DEC-AIC-0011).

## Public surface

- `RawFeatureComponent` (`vault-raw-feature`) — Root route feature component providing `RawStore` and coordinating filtering, pending inbox display, month-grouped archived gallery, and the multi-page inspector.

## How to extend it

1. Add any new raw note queries or derived signals to `RawStore` in `@ai-coach/vault-view-data-access`.
2. Create or update a private `OnPush` view in `src/lib/composite/<name>/` (`*CompositeComponent`) using `@ai-coach/vault-view-ui` atoms and molecules.
3. Pass inputs/outputs from `RawFeatureComponent` without exporting private components from `src/index.ts`.
4. Run `npm exec nx lint @ai-coach/vault-view-feat-raw`, `npm exec nx typecheck @ai-coach/vault-view-feat-raw`, and `npm exec nx test @ai-coach/vault-view-feat-raw`.

## Running & testing

Unit tests run in Vitest; `ngc` type-checks all templates and strict signal inputs.

```sh
npm exec nx test @ai-coach/vault-view-feat-raw
npm exec nx lint @ai-coach/vault-view-feat-raw
npm exec nx typecheck @ai-coach/vault-view-feat-raw
```

## Key ADRs

- [DEC-AIC-0059](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0059-migrate-the-vault-view-to-an-angular-layered-application-with-frontend-owned-dtos.md) — Establishes the Angular layered frontend and feature library split for the vault view.
- [DEC-AIC-0062](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0062-establish-angular-frontend-architecture-standards-ui-component-types-and-nx-guardrails-for-vault-view.md) — Codifies smart container responsibilities, `OnPush`, external templates/styles, and Nx guardrails.
- [DEC-AIC-0063](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0063-adopt-typed-component-taxonomy-with-smart-components-ui-atoms-molecules-and-type-suffixes.md) — Adopts feature, smart, and composite component suffixes and directory rules.
- [DEC-AIC-0051](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0051-organize-workspace-into-apps-and-libs-with-hexagonal-and-layered-boundaries.md) — Defines workspace tags and `@nx/enforce-module-boundaries` constraints.
- [DEC-AIC-0060](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md) — Governs the eight-section package README structure and Docusaurus ingestion.
