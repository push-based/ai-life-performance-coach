# @ai-coach/vault-mcp-server

**The vault MCP server.** It is the standalone stdio process that opens your Obsidian [vault](../../docs/guide/glossary.md), composes [`vault-application`](../../libs/vault/application/README.md) with its adapters, and exposes vault capabilities to `ai-coach` and AI agents over the [Model Context Protocol](https://modelcontextprotocol.io).

## What it does not do

- **No vault business rules or query projections.** Filtering, period math, planning projections, and write planning live in [`vault-domain`](../../libs/vault/domain/README.md) and [`vault-application`](../../libs/vault/application/README.md); handlers here stay thin transport wrappers.
- **No HTTP or browser UI hosting.** The local web UI backend lives in [`vault-view-server`](../vault-view-server/README.md), keeping Angular and HTTP adapters out of this app's dependency graph ([DEC-AIC-0061](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0061-split-vault-server-into-pure-vault-mcp-server-and-dedicated-vault-view-server.md)).
- **No coaching, LLM, or terminal UI logic.** Nothing in `scope:coach` may be imported here, and nothing in the workspace may import this app (enforced by Nx/ESLint boundary tags).
- **No unpreviewed writes.** Every mutating MCP tool previews first and writes only when called again with `execute: true` and matching version hashes.

## Architecture fit

- **Scope:** `scope:vault`
- **Style:** `architecture:hexagonal` (`type:app`, `app:vault-mcp-server`)
- **Depends on:** `@ai-coach/vault-application`, `@ai-coach/vault-domain`, `@ai-coach/vault-adapter-fs`, `@ai-coach/vault-adapter-markdown`, `@ai-coach/vault-adapter-pdf`, `@ai-coach/vault-adapter-search`, `@modelcontextprotocol/sdk`, `zod` (and `@ai-coach/vault-adapter-view` in its view integration tests)
- **Used by:** `coach` CLI (via [`adapter-vault-mcp`](../../libs/coach/adapter-vault-mcp/README.md) over stdio MCP) and external AI agents configured with `life-vault`

```text
[coach CLI / AI agent] ──MCP stdio──▶ [@ai-coach/vault-mcp-server] ──▶ [vault-application] ──▶ [vault-domain]
                                                    │
                                                    └──▶ [vault-adapter-* (fs, markdown, pdf, search)]
```

## Internal architecture & rules

- **Composition root:** `src/compose.ts` wires `createVault` to the filesystem, markdown, PDF, and search adapters.
- **CLI entrypoint (`src/main.ts`, `src/cli/serve.ts`):** Resolves the vault root through `resolveVaultForProcess` from [`vault-adapter-fs`](../../libs/vault/adapter-fs/README.md) and connects `McpServer` to `StdioServerTransport`.
- **MCP transport layer (`src/mcp/`):** `server.ts` registers every tool from `registry.ts` onto an `McpServer`. Tool modules are organized by domain (`notes/`, `reading/`, `climb/`, `planning/`); shared Zod primitives, annotation presets, and refusal helpers live in `src/mcp/shared/`, and tool modules do not cross-import one another.
- **No comments in source code:** Keep TypeScript source files comment-free ([DEC-AIC-0011](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0011-source-code-carries-no-comments.md)).

## Public surface

- **`coach-vault-mcp serve`** — starts the MCP server on stdio for `coach` and AI agents (see [Setup](../../docs/guide/setup.md) and [Configuration](../../docs/guide/configuration.md)).
- **MCP tool groups** — reading and searching notes (`list_notes`, `read_note`, `search`, `vault_graph`), sparring and [the climb](../../docs/guide/the-climb.md) (`due_for_review`, `tier2_payload`, `record_session`, `climb`, `rebuild_climb`, `write_structure`, `list_topics`, `save_guideline`), filing and raw books (`init_vault`, `capture`, `file_note`, `archive_project`, `list_raw`, `convert_raw`, `reading_progress`, `mark_read`, `write_summary`, `add_reading_notes`, `find_passages`, `marked_passages`, `create_concept`, `extend_concept`), and [planning](../../docs/guide/planning.md) (`planning_overview`, `plan_period`, `plan_days`, `add_tasks`, `add_habits`, `update_task`, `set_frontmatter`, `edit_note`, `create_workstream`, `roll_over`, `review_period`, `harvest_workstream`).

## How to extend it

1. Implement the domain rule or use case in [`vault-domain`](../../libs/vault/domain/README.md) or [`vault-application`](../../libs/vault/application/README.md) with unit tests.
2. Add a thin MCP tool under the matching domain folder in `src/mcp/` (`notes/`, `reading/`, `climb/`, or `planning/`) reusing primitives from `src/mcp/shared/schemas.ts`, and register it in `src/mcp/registry.ts`.
3. If `coach` or a planning skill calls the tool, wrap it in [`adapter-vault-mcp`](../../libs/coach/adapter-vault-mcp/README.md), add it to its session's tool profile in `src/mcp/profiles.ts`, and update [`skills/planning/vault-planning/tools.md`](../../skills/planning/vault-planning/tools.md) if it has a trap the tool's description can't carry.
4. Add handler/MCP tests in `src/mcp/mcp.test.ts` and run `npm exec nx run @ai-coach/vault-mcp-server:lint`, `typecheck`, `test`, and `build`.

## Running & testing

The build outputs `dist/main.js` (the `coach-vault-mcp` binary). The vault path comes from `--vault`, `DOCS_MCP_VAULT`, or `~/.config/docs-mcp/config.json`:

```sh
node apps/vault-mcp-server/dist/main.js serve --vault ~/Documents/my-vault
```

`serve` takes two more flags. `--local-agent` marks a launch by an agent whose model runs on this machine; a vault in private mode (`.ai-coach.json` at its root) refuses any launch without it, with exit code 3. `--profile planning|organizing|filing|reading` serves only that kind of session's tools. The `privacy` command shows or sets the vault's mode:

```sh
node apps/vault-mcp-server/dist/main.js privacy private --vault ~/Documents/my-vault
node apps/vault-mcp-server/dist/main.js serve --vault ~/Documents/my-vault --local-agent --profile planning
```

See [Setup](../../docs/guide/setup.md) and the [planning skills](../../skills/README.md#set-it-up) for full usage. Run `npm run agents:sync` (or `npm run agents:check`) to regenerate or verify `.agents/agents/` and `.claude/agents/` against `.agents/definitions/` and `src/mcp/profiles.ts`.

```sh
npm exec nx lint @ai-coach/vault-mcp-server
npm exec nx typecheck @ai-coach/vault-mcp-server
npm exec nx test @ai-coach/vault-mcp-server
npm exec nx build @ai-coach/vault-mcp-server
```

### Tests

Tests run with Vitest against isolated temporary directories and never touch your vault: `src/mcp/mcp.test.ts` tests MCP tool handlers and an in-memory MCP client/server connection, and `src/integration/` exercises `composeVault` with real adapters across `notes/`, `reading/`, `climb/`, and `planning/`.

## Key ADRs

- [DEC-AIC-0061](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0061-split-vault-server-into-pure-vault-mcp-server-and-dedicated-vault-view-server.md) — splits the pure MCP server from the local HTTP view server.
- [DEC-AIC-0048](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0048-keep-the-vault-server-in-this-repository-behind-the-same-mcp-boundary.md) — keeps the vault MCP server in this monorepo behind the MCP boundary.
- [DEC-AIC-0052](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0052-split-the-vault-into-hexagonal-domain-application-and-adapter-libraries.md) — defines the hexagonal split that `src/compose.ts` wires together.
- [DEC-AIC-0029](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0029-plan-the-vault-with-agent-skills-through-the-vault-tools-only.md) — requires agent planning skills to go exclusively through the vault MCP tools.
- [DEC-AIC-0074](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0074-serve-a-private-vault-only-to-a-local-agent.md) — serves a private vault only to a local agent, with tool profiles and write checks.
- [DEC-AIC-0060](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md) — governs this README's eight-section structure.
