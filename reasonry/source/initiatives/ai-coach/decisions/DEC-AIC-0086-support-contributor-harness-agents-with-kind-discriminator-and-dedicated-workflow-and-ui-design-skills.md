---
doc_type: decision
id: DEC-AIC-0086
title: "Support contributor harness agents with kind discriminator and dedicated workflow and UI design skills"
summary: "Extends .agents/definitions/*.json with a kind discriminator (product default vs. contributor with workspaceTools and optional non-vault MCP servers), adds 9 contributor workflow and UI design skills plus 4 generated contributor agents (planner, builder, reviewer, product-designer), and rejects contributor definitions in the local coach CLI."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-24
links: ["DEC-AIC-0001","DEC-AIC-0062","DEC-AIC-0067","DEC-AIC-0068","DEC-AIC-0074","DEC-AIC-0075","DEC-AIC-0077","DEC-AIC-0078"]
tags: ["kind/decision","topic/architecture","topic/governance","topic/planning-skills"]
---

# DEC-AIC-0086: Support contributor harness agents with kind discriminator and dedicated workflow and UI design skills

## Context

`DEC-AIC-0078` established `.agents/definitions/*.json` and `npm run agents:sync` / `agents:check` to generate Antigravity (`.agents/agents/*.md`) and Claude Code (`.claude/agents/*.md`) files for the 8 product/vault agents bound to `life-vault` tool profiles (`DEC-AIC-0074`). Contributors already had an issue-first front door (`create-issue`, `DEC-AIC-0067`/`DEC-AIC-0068`) and CI-enforced architectural memory (`reasonry/`, `DEC-AIC-0075`), but lacked dedicated contributor agents and skills for post-issue engineering delivery (framing, research, phased planning, plan review, phased implementation, implementation review, rule review) and proactive UI/UX research plus contract-first UI auditing for `apps/vault-view` and `apps/docs` (observed: issue #162 @ 2026-12-24).

## Decision

1. **Extend `.agents/definitions/*.json` with a `kind` discriminator (`product` default vs. `contributor`).** Existing product definitions remain valid with `kind` omitted (defaulting to `product`) and continue binding `mcpServer` + `profile`. Contributor definitions declare `kind: "contributor"`, an explicit `workspaceTools` allowlist (`read`, `write`, `edit`, `shell`, `web`) mapped to Antigravity and Claude Code tool names by `apps/vault-mcp-server/src/mcp/agents.ts`, and optional non-vault `extraMcpServers` (such as `reasonry-keeper` and `chrome-devtools-mcp`). `parseAgentDefinition` rejects contributor definitions that declare `mcpServer`, `profile`, or a `life-vault` MCP server (`DEC-AIC-0074`).
2. **Add 9 contributor skills under `.agents/skills/repo/` wired into `.agents/skills.json` and `.claude/skills/`.** Add 7 delivery skills (`frame`, `research`, `plan`, `plan-review`, `implement`, `impl-review`, `rule-review`) grounded in GitHub Issues, `reasonry/`, and Nx (with no `context/changes/` folders), plus 2 UI design skills (`ui-design-research` saving reusable `EVID-AIC-*` findings and specs under `reasonry/output/documents/`, and `ui-audit` producing 3–5 contract charges with a 7-state matrix and Chrome DevTools screenshot gate grounded in `DEC-AIC-0062`).
3. **Define and generate 4 contributor agents via `npm run agents:sync`.** Add `.agents/definitions/{planner,builder,reviewer,product-designer}.json`, keeping `reviewer` strictly read-only (`read`, `shell`) and `product-designer` scoped to design specs and `reasonry/` evidence only (forbidden from editing app source code, handing off implementation to `builder`), with zero `life-vault` MCP access on all four agents.
4. **Reject contributor definitions in the local `coach <agent>` CLI runner.** `apps/cli/src/lib/agent/definition.ts` explicitly throws a `ConfigError` if a caller attempts to load a `kind: "contributor"` definition, preserving all 8 product agents and local runner boundaries.

## Consequences

- Contributors in Antigravity and Claude Code can invoke `planner`, `product-designer`, `reviewer`, and `builder` immediately after cloning, with CI drift checks (`npm run agents:check`) and zero personal path leaks.
- All 8 product agents, `skills/`, and `life-vault` privacy boundaries remain unchanged, and `parseAgentDefinition` + `findSkillToolViolations` enforce `life-vault` exclusion in unit tests.
- Local `coach <agent>` CLI commands fail fast with a clear `ConfigError` if pointed at a contributor agent definition.
- Adding future contributor agents requires only a new `kind: "contributor"` JSON file in `.agents/definitions/` and running `npm run agents:sync`.

## Alternatives Considered

- **Make `mcpServer` and `profile` optional without an explicit `kind` field.** Rejected: an implicit union makes validation ambiguous and weakens the guardrail in `apps/cli` that must clearly reject contributor definitions.
- **Maintain contributor agent Markdown files separately from `.agents/definitions/`.** Rejected: duplicates harness formatting logic and loses single-source-of-truth drift checks (`npm run agents:check`) across `.agents/agents/` and `.claude/agents/`.
- **Expose contributor agents through the local `coach <agent>` CLI.** Rejected: contributor engineering workflows require repository workspace tools, GitHub CLI, and engineering MCP servers rather than the loopback-only vault-scoped `coach` runtime.
