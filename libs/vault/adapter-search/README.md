# @ai-coach/vault-adapter-search

**Ranks full-text search hits.** `rankWithFlexSearch` is the `SearchRanker` behind the `search` and `find_passages` tools, built on [FlexSearch](https://www.npmjs.com/package/flexsearch). You change this package when search results should be ranked differently.

## What it does not do

- **No choosing what to search.** Which notes and passages are searched, and with which summaries stripped, is decided in [`vault-application`](../application/README.md) (`searchNotes`, `searchPassages`).
- **No index on disk.** It ranks the units it is given, in memory, for each call.
- **Only `flexsearch`.** Nx boundaries (`adapter:vault-search`) forbid any other external import.

## Architecture fit

- **Scope:** `scope:vault`
- **Style:** `architecture:hexagonal` (`type:adapter`, `adapter:vault-search`)
- **Depends on:** `@ai-coach/vault-application` (the `SearchRanker` port)
- **Used by:** `@ai-coach/vault-mcp-server`, `@ai-coach/vault-view-server` (their composition roots)

```text
[search / find_passages] ──▶ searchNotes, searchPassages ──▶ SearchRanker ◀──implements── rankWithFlexSearch
```

## Internal architecture & rules

- **One function,** `rankWithFlexSearch` in `src/lib/flexsearch-ranker.ts`.
- **Titles count more than bodies,** and diacritics are folded, so Polish and English match alike.
- **Known gap:** it folds `ż`, `ó`, `ę` and `ś`, but not `ł`.
- **No comments in source code** ([DEC-AIC-0011](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0011-source-code-carries-no-comments.md)).

## Public surface

- `rankWithFlexSearch` — the `SearchRanker` passed to `createVault` as `deps.rank`.

## How to extend it

1. Change the `SearchRanker` port in `vault-application` first if the contract changes.
2. Adjust the ranking in `src/lib/flexsearch-ranker.ts`.
3. Cover the case in `src/lib/flexsearch-ranker.spec.ts`.
4. Run `npm exec nx test @ai-coach/vault-adapter-search` and `npm exec nx lint @ai-coach/vault-adapter-search`.

## Running & testing

```sh
npm exec nx test @ai-coach/vault-adapter-search
npm exec nx lint @ai-coach/vault-adapter-search
npm exec nx typecheck @ai-coach/vault-adapter-search
npm exec nx build @ai-coach/vault-adapter-search
```

The specs rank small in-memory units with Vitest.

## Key ADRs

- [DEC-AIC-0052](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0052-split-the-vault-into-hexagonal-domain-application-and-adapter-libraries.md) — puts ranking behind the `SearchRanker` port in its own adapter.
- [DEC-KI-0058](../../../reasonry/source/initiatives/vault/decisions/DEC-KI-0058-serve-a-personal-obsidian-vault-through-a-separate-vault-mode-with-fixed-para-folders-per-session-files-and-a-third-user-owned-mcp-server.md) — the vault server offers full-text search over the user's vault.
