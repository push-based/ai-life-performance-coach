---
doc_type: decision
id: DEC-AIC-0071
title: "Expose decision ranking to AI agents through a dedicated coach-mcp-server app and decide-rank skill"
summary: "Adds a dedicated scope:coach stdio MCP server (apps/coach-mcp-server) exposing rank_decisions over the Deciding use case with lazy vault-context bridging, plus the decide-rank Agent Skill in .agents/skills/ and .claude/skills/."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-07
links: ["DEC-AIC-0025","DEC-AIC-0048","DEC-AIC-0051","DEC-AIC-0069"]
tags: ["kind/decision","topic/architecture","topic/planning-skills"]
---

# DEC-AIC-0071: Expose decision ranking to AI agents through a dedicated coach-mcp-server app and decide-rank skill

## Context

`DEC-AIC-0069` introduced the provider-agnostic `DecisionModel` port, `Deciding` use case, `BasalDecisionModel` adapter, and `coach decide rank` CLI command, and established that future MCP exposure of decision ranking must remain in `scope:coach` rather than adding LLM or HTTP dependencies to `apps/vault-mcp-server` (observed: `DEC-AIC-0069` @ 2026-12-07). AI coding agents using `.agents/skills/` needed a first-class MCP tool and skill workflow to brainstorm candidate options and rank them with Basal under the same structured output schema and loopback-only vault-context privacy policy as the CLI.

## Decision

1. **Dedicated `apps/coach-mcp-server` app in `scope:coach`.** Create `@ai-coach/coach-mcp-server` (`scope:coach`, `architecture:hexagonal`, `type:app`, `app:coach-mcp-server`, bin `coach-mcp`) speaking MCP over stdio. Keeping it separate from `apps/vault-mcp-server` preserves `DEC-AIC-0048` and `DEC-AIC-0051` with zero changes to existing vault tools, and keeping it separate from `apps/cli` avoids pulling `@modelcontextprotocol/sdk` into the CLI binary.
2. **Read-only `rank_decisions` MCP tool matching CLI JSON output.** Expose `rank_decisions` accepting `candidates` (2+ strings or `{ id?, label, details? }` objects), optional `criteria`, optional `include_vault_context`, and optional `language`. Delegate directly to `Deciding` so the returned JSON matches `coach decide rank --json` and enforces the identical loopback-only vault-context privacy policy.
3. **Lazy vault-context bridging.** `apps/coach-mcp-server` connects to `apps/vault-mcp-server` through `@ai-coach/adapter-vault-mcp` only when a vault is configured and `Deciding` requests live vault context on a loopback endpoint. Remote endpoints and `include_vault_context: false` calls never spawn the vault server.
4. **`decide-rank` Agent Skill.** Add `.agents/skills/decide-rank/SKILL.md` (with symlink `.claude/skills/decide-rank`) so AI agents can generate or normalize candidate lists, call `rank_decisions` on `coach-mcp`, and present Basal's structured ranks and rationales without modifying any existing planning skill contracts.

## Consequences

- AI agents can brainstorm options and rank them with Basal using the exact same structured schema and privacy boundary as `coach decide rank`.
- `apps/vault-mcp-server`, `apps/cli`, and all existing planning skills remain 100% backward-compatible with zero regressions.
- `apps/coach-mcp-server` establishes the `scope:coach` MCP composition root if future coach capabilities are exposed to AI agents.

## Alternatives Considered

- **Add `rank_decisions` to `apps/vault-mcp-server`.** Rejected: violates `DEC-AIC-0051` (`scope:vault` cannot import `scope:coach`), pulls HTTP/LLM adapters into the vault server, and contradicts `DEC-AIC-0069`.
- **Embed the MCP server inside `apps/cli`.** Rejected: adds `@modelcontextprotocol/sdk` to `app:cli`'s external dependency whitelist and mixes interactive terminal flows with stdio MCP transport.
