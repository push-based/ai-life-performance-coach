---
doc_type: decision
id: DEC-AIC-0083
title: "Built-in local planning agent with code-enforced write gate"
summary: "Add coach plan as a built-in local planning agent that connects to Ollama on loopback only, launches vault-mcp-server as a local agent with the planning tool profile, strips write-control flags from model tool schemas, and enforces preview -> confirm -> execute and server-sourced write reporting in application code."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-13
links: ["DEC-AIC-0002","DEC-AIC-0009","DEC-AIC-0051","DEC-AIC-0074","DEC-AIC-0078"]
tags: ["kind/decision","topic/architecture","topic/cli","topic/planning-skills"]
---

# DEC-AIC-0083: Built-in local planning agent with code-enforced write gate

## Context

Private vault mode (`DEC-AIC-0074`) previously relied on a third-party harness such as OpenCode to run planning skills on a local model. Benchmarking (`local-agent-bench` @ 2026-12-06, cited in `reasonry/output/documents/prd/built-in-local-planning-agent.md`) showed three problems with a general coding harness on small local models: OpenCode contacts `opencode.ai` on runs, its own prompt and coding tools add ~9–11k tokens to the first turn, and confirmation plus success reporting are left to model compliance rather than enforced in code. Shaped in issue #88.

## Decision

1. **Command surface (`coach plan`).** Add `plan` as a top-level direct domain in `apps/cli` (`coach plan [prompt ...]`), matching `coach teach` and `coach progress`.
2. **Localhost-only Ollama tool-calling adapter.** Implement `OllamaToolModel` in `libs/coach/adapter-ollama` implementing the `ToolModel` port in `libs/coach/application`. It reuses `assertLoopback` (`DEC-AIC-0002`) so any non-loopback `ollama.host` is refused before starting, and makes no network connections other than loopback `/api/chat`.
3. **Child-process MCP server with `--local-agent --profile planning`.** Extend `VaultClient` with an optional `profile` flag plus `listTools()` and `callRaw()`, and add `McpPlanningToolbox` in `libs/coach/adapter-vault-mcp`. Launching `vault-mcp-server serve --local-agent --profile planning` opens private vaults (`DEC-AIC-0074`) and exposes only the planning tool subset.
4. **Code-enforced write gate and server-sourced reporting (`DEC-AIC-0051`, `DEC-AIC-0009`).** `PlanningSession` in `libs/coach/application` strips `execute` and `versions` from write tool schemas shown to the model and strips them from model tool arguments. Every non-read-only tool call is first invoked with `execute: false`; if it produces changes, the CLI displays the preview lines and asks for confirmation; only on yes does the CLI invoke `execute: true` with the preview's `versions` and print the server's actual written lines. Whenever a turn ends with zero executed writes, the CLI explicitly reports that nothing was written to the vault.
5. **Dedicated agent definition, planning skills, fresh runs, English and Polish, shared model config.** The system prompt is built from `.agents/definitions/planning.json` (`DEC-AIC-0078`) with today's date, English/Polish language support, the catalog of declared planning skills, and `skills/planning/vault-planning/SKILL.md` preloaded. A built-in read-only `read_skill` tool (backed by `SkillStore`) lets the model load any declared planning skill or companion file (`conventions.md`, `tools.md`, `rules.md`) on demand without bloating the first prompt or allowing arbitrary file reads. Each run starts fresh so local context stays small while the vault holds persistent state. Model selection shares `ollama.model` / `OLLAMA_MODEL` with an optional `planning.model` / `OLLAMA_PLAN_MODEL` override and no hardcoded model default.

## Consequences

- Private-mode planning can run with zero outbound network traffic and deterministic write safety enforced in application code rather than prompts.
- Existing coach commands, Tier 1/Tier 2 coaching, `life-vault` tool contracts, and external MCP harnesses (OpenCode, Claude Code, Antigravity) remain unchanged.
- Future local agents (climb, reading, filing) can reuse `ToolModel`, `PlanningToolbox`, and the write-gate pattern.

## Alternatives Considered

- **Host `vault-mcp-server` in-process inside the CLI.** Rejected: spawning `vault-mcp-server serve --local-agent --profile planning` over stdio reuses `config.docsMcpBin`, keeps process isolation, and exercises the exact same MCP boundary and privacy guard as external agents.
- **Nest under `coach vault plan`.** Rejected: planning is a primary daily workflow alongside `coach teach` and `coach progress`, so a direct `coach plan` command is shorter and clearer.
- **Persist conversation history across runs.** Rejected: small local models degrade as context grows, and the vault itself is the durable state.
- **Require a separate hardcoded default planning model.** Rejected: sharing `ollama.model` with an optional `planning.model` / `OLLAMA_PLAN_MODEL` override avoids surprising users with an unpulled model name.
