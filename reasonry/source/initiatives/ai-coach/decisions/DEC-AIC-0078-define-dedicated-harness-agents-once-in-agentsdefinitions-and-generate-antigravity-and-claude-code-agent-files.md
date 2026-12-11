---
doc_type: decision
id: DEC-AIC-0078
title: "Define dedicated harness agents once in .agents/definitions/ and generate Antigravity and Claude Code agent files"
summary: "Stores thin agent definitions in .agents/definitions/*.json bound to vault-mcp-server tool profiles, generates committed Antigravity (.agents/agents/) and Claude Code (.claude/agents/) files with no personal paths, and enforces drift and skill-tool membership checks in CI."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-11
links: ["DEC-AIC-0001","DEC-AIC-0050","DEC-AIC-0074","DEC-AIC-0077"]
tags: ["kind/decision","topic/planning-skills","topic/vault-mcp","topic/architecture"]
---

# DEC-AIC-0078: Define dedicated harness agents once in .agents/definitions/ and generate Antigravity and Claude Code agent files

## Context

Running vault planning skills inside a general coding agent exposes all 38 `life-vault` tools plus coding instructions in the same context. In local-model benchmarks, smaller models wandered into unrelated tools during routine planning requests (observed: `#87` / `local-agent-bench` @ 2026-12-06). `DEC-AIC-0074` added server tool profiles (`planning`, `filing`, `reading`) to `apps/vault-mcp-server`, and `DEC-AIC-0077` standardized repository harnesses on Antigravity (`.agents/`) and Claude Code (`.claude/`). Both harnesses read Markdown custom-agent files with YAML frontmatter, but their frontmatter keys for tool allowlists and MCP server bindings differ.

## Decision

1. **Store one thin canonical definition per dedicated agent in `.agents/definitions/<name>.json`.** Each definition declares only `name`, routing `description` (scoped narrowly to vault workflows with explicit non-coding exclusions), `mcpServer` (`life-vault`), `profile` (matching `TOOL_PROFILES` in `apps/vault-mcp-server/src/mcp/profiles.ts`), `skills`, and brief `instructions`. All domain and workflow rules remain in `skills/`.
2. **Generate and commit harness agent files for Antigravity and Claude Code.** `apps/vault-mcp-server/src/mcp/agents.ts` renders `.agents/agents/<name>.md` (Antigravity: `subagent`, `mainAgent`, `skills`, `tools`) and `.claude/agents/<name>.md` (Claude Code: `mcpServers`, `skills`, `tools` allowlisting `Read` plus `mcp__life-vault__<tool>` for each tool in `TOOL_PROFILES[profile]`). Generated files reference `life-vault` by name only and never embed personal vault paths.
3. **Enforce drift, privacy, and skill-tool checks in CI.** `npm run agents:sync` regenerates harness files and `npm run agents:check` fails when committed files drift. `apps/vault-mcp-server/src/mcp/agents.test.ts` runs on every `nx test` to verify zero drift, zero personal path leaks, and that every `life-vault` tool referenced in an agent's skills belongs to its `TOOL_PROFILES[profile]`.
4. **Ship the dedicated `planning` agent first.** `.agents/definitions/planning.json` binds `vault-planning`, `plan-*`, `add-task`, `set-goal`, and `review-period` to the `planning` profile; `organize-projects` and future domain agents follow the same pattern.

## Consequences

- Users in Antigravity and Claude Code get a dedicated `planning` agent immediately after cloning, with zero personal paths in git and no duplicated planning rules.
- Hand-editing a generated agent file or referencing a tool outside an agent's profile breaks `nx test` immediately and names the offending file or skill/tool.
- Skills in `skills/` remain agent-neutral and continue to work directly without invoking the dedicated agent.
- Adding another dedicated agent (such as `organize-projects`) requires only a new JSON file in `.agents/definitions/` and running `npm run agents:sync`.

## Alternatives Considered

- **Maintain separate hand-written `.agents/agents/` and `.claude/agents/` Markdown files.** Rejected: tool lists would drift from `TOOL_PROFILES` and instructions would diverge between harnesses.
- **Symlink one shared Markdown file across `.agents/agents/` and `.claude/agents/`.** Rejected: Claude Code requires `mcp__life-vault__<tool>` prefixed tool allowlists and `mcpServers`, whereas Antigravity uses `subagent`/`mainAgent` and bare tool names.
