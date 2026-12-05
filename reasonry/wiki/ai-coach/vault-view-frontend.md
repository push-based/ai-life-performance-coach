---
type: architecture
title: "Frontend (vault-view) Architecture"
description: "Synthesizes the Angular layered architecture, typed component taxonomy, frontend-owned DTOs, dedicated view server split, and vault graph visualization rules."
sources:
  - id: DEC-AIC-0053
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0053-separate-workstreams-into-their-own-category-in-the-vault-graph.md
  - id: DEC-AIC-0054
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0054-separate-plans-into-their-own-category-in-the-vault-graph.md
  - id: DEC-AIC-0056
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0056-expand-obsidian-tasks-query-blocks-when-the-vault-view-serves-a-note.md
  - id: DEC-AIC-0057
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0057-show-notes-in-a-project-folder-apart-from-the-project-in-the-vault-graph.md
  - id: DEC-AIC-0058
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0058-give-workstreams-their-own-five-state-lifecycle-and-distinct-visuals-in-the-vault-graph.md
  - id: DEC-AIC-0059
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0059-migrate-the-vault-view-to-an-angular-layered-application-with-frontend-owned-dtos.md
  - id: DEC-AIC-0061
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0061-split-vault-server-into-pure-vault-mcp-server-and-dedicated-vault-view-server.md
  - id: DEC-AIC-0062
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0062-establish-angular-frontend-architecture-standards-ui-component-types-and-nx-guardrails-for-vault-view.md
  - id: DEC-AIC-0063
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0063-adopt-typed-component-taxonomy-with-smart-components-ui-atoms-molecules-and-type-suffixes.md
generated:
  at: "2026-12-05T17:20:00+01:00"
  by: reasonry-synthesis
---

# Frontend (`vault-view`) Architecture

## Layered Angular Application & Server Split

`apps/vault-view` is an Angular application backed by the dedicated HTTP server `apps/vault-view-server` (kept separate from the pure stdio `apps/vault-mcp-server`, `DEC-AIC-0061`). The frontend owns its own DTO contracts and organizes libraries by layer (`feature`, `data-access`, `ui`, `util`) enforced via Nx tags (`DEC-AIC-0059`, `DEC-AIC-0062`).

## Component Standards & Taxonomy

All `vault-view` components follow strict standards (`DEC-AIC-0062`, `DEC-AIC-0063`):

- **Six-role taxonomy with explicit suffixes**: `feature`, `smart`, `composite`, `shell`, and pure `ui` atoms/molecules.
- **Pure UI boundary**: `ui` components inject zero `data-access` services.
- **Angular guardrails**: `ChangeDetectionStrategy.OnPush`, explicit `public`/`private` access modifiers, external `.css` files via `styleUrl` (no inline CSS), external `.html` templates over ~40 lines, ~250 LOC soft cap, and lazy-loaded feature routes.

## Vault Graph & Note Rendering Semantics

- **Distinct graph categories**: Workstreams (`DEC-AIC-0053`), Plans (`DEC-AIC-0054`), and project-folder notes (`DEC-AIC-0057`) render as distinct categories apart from parent project nodes.
- **Five-state workstream lifecycle**: Workstreams surface `draft`, `ready`, `in-progress`, `finished`, and `migrated` states with dedicated graph visuals (`DEC-AIC-0058`).
- **Tasks query expansion**: Serving a note through the vault view expands Obsidian Tasks query blocks into rendered task lists (`DEC-AIC-0056`).
