# @ai-coach/vault-application

**Use cases and ports for the life vault.** This package implements everything you can do with a vault: scanning notes, recording sparring sessions, filing notes, converting PDFs, distilling books, creating concepts, tracking the climb, planning periods, rolling over tasks, reviewing periods, and building view projections. Change this package when adding or modifying vault behavior.

## What it does not do

- **No direct disk, PDF, YAML, or network I/O.** All external effects go through ports in `VaultDeps` (`NoteStore`, `FrontmatterParser`, `SearchRanker`, `PdfReader`, `digest`, `randomHex`).
- **No MCP transport, HTTP server, or CLI output.** [`vault-mcp-server`](../../../apps/vault-mcp-server/README.md) exposes these use cases over MCP and [`vault-view-server`](../../../apps/vault-view-server/README.md) serves the browser UI.
- **No cross-scope imports.** Nothing outside `scope:vault` may import this package.

## Architecture fit

- **Scope:** `scope:vault`
- **Style:** `architecture:hexagonal` (`type:application`)
- **Depends on:** `@ai-coach/vault-domain`, `@ai-coach/util-path`
- **Used by:** `@ai-coach/vault-adapter-view`, `@ai-coach/vault-mcp-server`, `@ai-coach/vault-view-server`

```text
[vault-mcp-server / vault-view-server]
        │
        ▼
[@ai-coach/vault-application] ──▶ [@ai-coach/vault-domain]
        │
        └──▶ Ports (NoteStore, FrontmatterParser, PdfReader, SearchRanker)
```

## Internal architecture & rules

- **Modular use-case folders:** Large workflows are decomposed into focused sub-modules under `src/lib/` (`vault/`, `scan/`, `search/`, `plans/`, `note-edits/`, `climb/`, `climb-writes/`, `record/`, `filing/`, `harvest/`, `distill/`, `concept/`, `convert/`), each re-exported through its own `index.ts`, so callers import one consistent surface.
- **Composed `Vault` facade:** `createVault(deps, opts)` assembles four domain slices (`sessions`, `filing`, `planning`, `climb`) over a shared runtime context.
- **Preview before write:** Every mutating use case returns a plan first and writes only when `execute: true`. Planners read an immutable `VaultTree` snapshot and reject writes if a note's version hash changed since preview.
- **No comments in source code:** Follow [ADR-AIC-0011](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0011-source-code-carries-no-comments.md).

## Public surface

- **Facade & ports** — `createVault`, `Vault`, `VaultDeps`, `VaultOptions`, `NoteStore`.
- **Sessions & review** — `planSession`, `executeSession`, `reviewPeriod`, `rollOver`, `harvestWorkstream`.
- **Planning & note edits** — `planPeriod`, `planDays`, `planningOverview`, `plansView`, `updateTasks`, `addTasks`, `addHabits`, `setFrontmatter`, `editNote`, `createWorkstream`.
- **Books, concepts & climb** — `planConvert`, `bookProgress`, `planConcept`, `climbOf`, `addReadingNotes`, `writeStructure`, `saveGuideline`, `extendConcept`, `climbView`, `writeViewGraph`.
- **Filing & search** — `planInit`, `planCapture`, `planFileNote`, `planArchiveProject`, `searchNotes`, `searchPassages`, `expandTasksQueries`.

See the [glossary](../../../docs/guide/glossary.md) for domain terms and [`vault-mcp-server`](../../../apps/vault-mcp-server/README.md) for the exposed MCP tools.

## How to extend it

1. Implement the pure planner and executor in a focused module under `src/lib/` (using `VaultTree` for reads and `NoteStore` only in the execute step).
2. Wire the operation into the matching slice under `src/lib/vault/` and add its method signature to `Vault` in `src/lib/vault/types.ts`.
3. Add in-memory unit tests using `createMemoryNoteStore` from `src/testing/`.
4. Run `npm exec nx test @ai-coach/vault-application` and `npm exec nx lint @ai-coach/vault-application`.

## Running & testing

```sh
npm exec nx test @ai-coach/vault-application
npm exec nx lint @ai-coach/vault-application
npm exec nx typecheck @ai-coach/vault-application
npm exec nx build @ai-coach/vault-application
```

Unit tests run in memory with Vitest and `createMemoryNoteStore`. Integration tests against real temporary vault directories live in [`vault-mcp-server`](../../../apps/vault-mcp-server/README.md).

## Key ADRs

- [ADR-AIC-0052](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0052-split-the-vault-into-hexagonal-domain-application-and-adapter-libraries.md) — Defines the hexagonal split, `NoteStore` port, and `VaultTree` snapshot rule.
- [ADR-AIC-0048](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0048-keep-the-vault-server-in-this-repository-behind-the-same-mcp-boundary.md) — Keeps vault capabilities behind the MCP boundary.
- [ADR-AIC-0061](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0061-split-vault-server-into-pure-vault-mcp-server-and-dedicated-vault-view-server.md) — Separates MCP tool hosting from the local HTTP view server.
- [ADR-AIC-0011](../../../kb/source/initiatives/ai-coach/decisions/ADR-AIC-0011-source-code-carries-no-comments.md) — Requires self-explanatory code without inline comments.
