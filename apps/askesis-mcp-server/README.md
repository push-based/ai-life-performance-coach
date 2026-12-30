# @askesis/askesis-mcp-server

**Stdio MCP server exposing `askesis` decision ranking to AI coding agents.** Register it as `askesis-mcp` so agents running the `decide-rank` skill can generate candidate options and rank them with Basal using the same structured schema and privacy rules as the CLI.

## What it does not do

- **No direct vault file access.** It never reads or writes Markdown files on disk; live vault context is fetched over MCP through `@askesis/adapter-vault-mcp` (`apps/vault-mcp-server`).
- **No `scope:vault` imports.** Nx module boundaries isolate `scope:askesis` from `scope:vault` ([DEC-AIC-0051](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0051-organize-workspace-into-apps-and-libs-with-hexagonal-and-layered-boundaries.md)).
- **No domain or ranking rules.** Candidate validation, ranking normalization, and the loopback-only vault-context policy live in `@askesis/domain` and `@askesis/application`.
- **No Ollama or Gemini dependencies.** It wires only the decision-ranking adapters (`@askesis/adapter-basal`, `@askesis/adapter-vault-mcp`, `@askesis/adapter-local-state`).

## Architecture fit

- **Scope:** `scope:askesis`
- **Style:** `architecture:hexagonal` (`type:app`, `app:askesis-mcp-server`)
- **Upstream callers:** AI coding agents (Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, OpenCode) via the `decide-rank` skill over MCP stdio.
- **Downstream dependencies:** `@askesis/domain`, `@askesis/application`, `@askesis/adapter-basal`, `@askesis/adapter-vault-mcp`, `@askesis/adapter-local-state`, `@modelcontextprotocol/sdk`, `zod`.

```text
  AI agent (skills/deciding/decide-rank)
         │  MCP over stdio (rank_decisions)
         ▼
  apps/askesis-mcp-server (composition root)
         │
         ▼
  @askesis/application (Deciding) ──► @askesis/domain (policy & validation)
         │                                       │
         ├──► @askesis/adapter-basal ──► Basal HTTP API (loopback or remote)
         └──► @askesis/adapter-vault-mcp ──► apps/vault-mcp-server (loopback only)
```

## Internal architecture & rules

- **Lazy vault connection:** `LazyVaultBridge` connects to `apps/vault-mcp-server` only when `Deciding` actually requests vault context (loopback endpoint with a configured vault and default/true `include_vault_context`). Remote endpoints or `include_vault_context: false` never spawn the vault server.
- **Same config and privacy rules as CLI:** reads `askesis.config.json` (or `--config`) plus `DOCS_MCP_VAULT`, `DECISION_*`, and `BASAL_*` environment variables, and enforces the loopback-only vault-context policy.
- **Error translation:** `DomainError` and `ApplicationError` become MCP tool error responses (`isError: true`) with plain messages.
- **No comments in source code:** names and tests carry the meaning ([DEC-AIC-0011](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0011-source-code-carries-no-comments.md)).

## Public surface / Contract

- **Binary:** `askesis-mcp serve [--config <path>] [--vault <path>] [--today YYYY-MM-DD]`
- **MCP tool:** `rank_decisions` (read-only) — accepts `candidates` (2+ strings or `{ id?, label, details? }` objects), optional `criteria`, optional `include_vault_context`, and optional `language`; returns the same JSON `DecisionRanking` structure as `askesis decide rank --json`.
- See [Setup](../../docs/guide/setup.md#5-connect-your-ai-agent-optional) and [Configuration](../../docs/guide/configuration.md) for agent registration and settings.

## How to extend it

1. Define a new tool factory under `src/mcp/tools/` using `defineTool` with a `zod` schema and accurate `ToolAnnotations`.
2. Register the tool in `createCoachTools` in `src/mcp/server.ts` and update `COACH_MCP_INSTRUCTIONS`.
3. Wire any new `scope:askesis` use case or adapter in `src/compose.ts`.
4. Add protocol tests using `Client` + `InMemoryTransport` in `src/mcp/server.spec.ts` and run `lint`, `typecheck`, and `test`.

## Running & testing

Start the server over stdio (typically configured in `.mcp.json` as `askesis-mcp`):

```sh
node apps/askesis-mcp-server/dist/main.js serve --vault /absolute/path/to/your-vault
node apps/askesis-mcp-server/dist/main.js serve --config /absolute/path/to/askesis.config.json
```

Verified Nx targets for `@askesis/askesis-mcp-server`:

```sh
npm exec nx build @askesis/askesis-mcp-server
npm exec nx test @askesis/askesis-mcp-server
npm exec nx lint @askesis/askesis-mcp-server
npm exec nx typecheck @askesis/askesis-mcp-server
```

Tests run in Vitest with `InMemoryTransport` and stubbed `DecisionModel` / vault ports—zero network calls and zero spawned processes.

## Key ADRs

- [DEC-AIC-0071](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0071-expose-decision-ranking-to-ai-agents-through-a-dedicated-coach-mcp-server-app-and-decide-rank-skill.md) — introduces `apps/askesis-mcp-server`, the `rank_decisions` MCP tool, and the `decide-rank` Agent Skill.
- [DEC-AIC-0069](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0069-add-provider-agnostic-decisionmodel-port-basal-adapter-and-loopback-only-vault-context-privacy-policy.md) — defines the provider-agnostic `DecisionModel` port, Basal adapter, loopback-only vault-context privacy policy, and `scope:askesis` MCP boundary.
- [DEC-AIC-0051](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0051-organize-workspace-into-apps-and-libs-with-hexagonal-and-layered-boundaries.md) — enforces `scope:askesis` vs `scope:vault` isolation and hexagonal dependency rules.
- [DEC-AIC-0048](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0048-keep-the-vault-server-in-this-repository-behind-the-same-mcp-boundary.md) — keeps all vault file access behind `apps/vault-mcp-server`.
- [DEC-AIC-0025](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0025-judge-each-answer-by-the-style-it-was-sparred-in.md) — establishes the privacy boundary ensuring private vault notes never leave the machine.
