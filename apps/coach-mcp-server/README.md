# @ai-coach/coach-mcp-server

**Stdio MCP server exposing `ai-coach` decision ranking to AI coding agents.** Register it as `coach-mcp` so agents running the `decide-rank` skill can generate candidate options and rank them with Basal using the same structured schema and privacy rules as the CLI.

## What it does not do

- **No direct vault file access.** It never reads or writes Markdown files on disk; live vault context is fetched over MCP through `@ai-coach/adapter-vault-mcp` (`apps/vault-mcp-server`).
- **No `scope:vault` imports.** Nx module boundaries isolate `scope:coach` from `scope:vault` ([DEC-AIC-0051](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0051-organize-workspace-into-apps-and-libs-with-hexagonal-and-layered-boundaries.md)).
- **No domain or ranking rules.** Candidate validation, ranking normalization, and the loopback-only vault-context policy live in `@ai-coach/domain` and `@ai-coach/application`.
- **No Ollama or Gemini dependencies.** It wires only the decision-ranking adapters (`@ai-coach/adapter-basal`, `@ai-coach/adapter-vault-mcp`, `@ai-coach/adapter-local-state`).

## Architecture fit

- **Scope:** `scope:coach`
- **Style:** `architecture:hexagonal` (`type:app`, `app:coach-mcp-server`)
- **Upstream callers:** AI coding agents (Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode) via the `decide-rank` skill over MCP stdio.
- **Downstream dependencies:** `@ai-coach/domain`, `@ai-coach/application`, `@ai-coach/adapter-basal`, `@ai-coach/adapter-vault-mcp`, `@ai-coach/adapter-local-state`, `@modelcontextprotocol/sdk`, `zod`.

```text
  AI agent (skills/deciding/decide-rank)
         │  MCP over stdio (rank_decisions)
         ▼
  apps/coach-mcp-server (composition root)
         │
         ▼
  @ai-coach/application (Deciding) ──► @ai-coach/domain (policy & validation)
         │                                       │
         ├──► @ai-coach/adapter-basal ──► Basal HTTP API (loopback or remote)
         └──► @ai-coach/adapter-vault-mcp ──► apps/vault-mcp-server (loopback only)
```

## Internal architecture & rules

- **Lazy vault connection:** `LazyVaultBridge` connects to `apps/vault-mcp-server` only when `Deciding` actually requests vault context (loopback endpoint with a configured vault and default/true `include_vault_context`). Remote endpoints or `include_vault_context: false` never spawn the vault server.
- **Same config and privacy rules as CLI:** reads `coach.config.json` (or `--config`) plus `DOCS_MCP_VAULT`, `DECISION_*`, and `BASAL_*` environment variables, and enforces the loopback-only vault-context policy.
- **Error translation:** `DomainError` and `ApplicationError` become MCP tool error responses (`isError: true`) with plain messages.
- **No comments in source code:** names and tests carry the meaning ([DEC-AIC-0011](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0011-source-code-carries-no-comments.md)).

## Public surface / Contract

- **Binary:** `coach-mcp serve [--config <path>] [--vault <path>] [--today YYYY-MM-DD]`
- **MCP tool:** `rank_decisions` (read-only) — accepts `candidates` (2+ strings or `{ id?, label, details? }` objects), optional `criteria`, optional `include_vault_context`, and optional `language`; returns the same JSON `DecisionRanking` structure as `coach decide rank --json`.
- See [Setup](../../docs/guide/setup.md#5-connect-your-ai-agent-optional) and [Configuration](../../docs/guide/configuration.md) for agent registration and settings.

## How to extend it

1. Define a new tool factory under `src/mcp/tools/` using `defineTool` with a `zod` schema and accurate `ToolAnnotations`.
2. Register the tool in `createCoachTools` in `src/mcp/server.ts` and update `COACH_MCP_INSTRUCTIONS`.
3. Wire any new `scope:coach` use case or adapter in `src/compose.ts`.
4. Add protocol tests using `Client` + `InMemoryTransport` in `src/mcp/server.spec.ts` and run `lint`, `typecheck`, and `test`.

## Running & testing

Start the server over stdio (typically configured in `.mcp.json` as `coach-mcp`):

```sh
node apps/coach-mcp-server/dist/main.js serve --vault /absolute/path/to/your-vault
node apps/coach-mcp-server/dist/main.js serve --config /absolute/path/to/coach.config.json
```

Verified Nx targets for `@ai-coach/coach-mcp-server`:

```sh
npm exec nx build @ai-coach/coach-mcp-server
npm exec nx test @ai-coach/coach-mcp-server
npm exec nx lint @ai-coach/coach-mcp-server
npm exec nx typecheck @ai-coach/coach-mcp-server
```

Tests run in Vitest with `InMemoryTransport` and stubbed `DecisionModel` / vault ports—zero network calls and zero spawned processes.

## Key ADRs

- [DEC-AIC-0071](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0071-expose-decision-ranking-to-ai-agents-through-a-dedicated-coach-mcp-server-app-and-decide-rank-skill.md) — introduces `apps/coach-mcp-server`, the `rank_decisions` MCP tool, and the `decide-rank` Agent Skill.
- [DEC-AIC-0069](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0069-add-provider-agnostic-decisionmodel-port-basal-adapter-and-loopback-only-vault-context-privacy-policy.md) — defines the provider-agnostic `DecisionModel` port, Basal adapter, loopback-only vault-context privacy policy, and `scope:coach` MCP boundary.
- [DEC-AIC-0051](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0051-organize-workspace-into-apps-and-libs-with-hexagonal-and-layered-boundaries.md) — enforces `scope:coach` vs `scope:vault` isolation and hexagonal dependency rules.
- [DEC-AIC-0048](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0048-keep-the-vault-server-in-this-repository-behind-the-same-mcp-boundary.md) — keeps all vault file access behind `apps/vault-mcp-server`.
- [DEC-AIC-0025](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0025-judge-each-answer-by-the-style-it-was-sparred-in.md) — establishes the privacy boundary ensuring private vault notes never leave the machine.
