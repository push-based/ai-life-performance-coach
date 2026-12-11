---
doc_type: decision
id: DEC-AIC-0074
title: "Serve a private vault only to a local agent"
summary: "Each vault is standard (any agent, the default) or private (only a local agent launched with --local-agent); the vault server enforces it, serves tool profiles per kind of session, checks every write, and the planning skills drop agent-specific frontmatter."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-06
links: ["DEC-AIC-0002","DEC-AIC-0025","DEC-AIC-0030","DEC-AIC-0048","DEC-AIC-0050"]
tags: ["kind/decision","topic/architecture","topic/vault-mcp","topic/planning-skills"]
---

# DEC-AIC-0074: Serve a private vault only to a local agent

## Context

The planning skills run inside the user's AI agent, so every note they read goes to that agent's model; with a cloud agent that is a cloud model (observed: `docs/guide/privacy.md` @ 2026-12-06). The coach's offline promise covers sparring, not planning. Some users want planning on their own machine too; others are happy with a cloud agent, so a hard switch for everyone would cost them for nothing. A spike and a baseline screen showed a local model on an 8 GB GPU can run the planning skills through OpenCode and Ollama, but fails when given all 38 tools, Claude Code's prefixed tool names from the skills' `allowed-tools`, or a preview it mistakes for a finished write (observed: `reasonry/output/documents/prd/vault-privacy-modes.md` §Spike evidence @ 2026-12-06). Shaped in issue #86.

## Decision

1. **Two privacy modes per vault.** `standard` (the default, and a vault without a setting) opens for any agent, as before. `private` opens only for a local agent. The mode lives in `.ai-coach.json` at the vault root and is set with the vault server's `privacy` command.
2. **The server enforces the mode on every start.** In private mode `serve` starts only with `--local-agent` and otherwise exits with code 3 and a message that the vault is private. A broken setting refuses every agent. The flag is the user's promise in a local agent's config: it guards against accidental wiring, not a deliberate override.
3. **No agent changes the setting through the server.** The vault's store refuses every write, move or copy of `.ai-coach.json`, and the note tools never read it.
4. **The coach CLI is a local agent.** It launches `serve --local-agent`, because its prompts go only to Ollama on loopback.
5. **Tool profiles by kind of session.** `serve --profile planning|filing|reading` exposes only that session's tools and instructions; without a profile every tool is served, as before. A profile is a subset of the same tools, so tool contracts are unchanged.
6. **The server checks every versioned write.** New or changed task lines, goal lines in year to week plans, and changed frontmatter must follow the vault's format; a problem refuses the preview and the execute and names the line. A preview that would write says so in a `notice` field.
7. **Skills carry nothing agent-specific, frontmatter included.** The planning skills drop `allowed-tools`, whose tool names need Claude Code's prefix and which other agents feed to their model. This replaces point 3 of DEC-AIC-0050 on `allowed-tools`; the rest of DEC-AIC-0050 stands. Claude Code users who want read tools without a prompt allow them in their own settings.
8. **Private mode names no harness.** Any local agent that launches `serve --local-agent` qualifies. The setup guide shows OpenCode with Ollama as a tested example and says it contacts `opencode.ai` on each run; the repository ships no OpenCode config. A built-in local planning agent (issue #88) is the intended default once it exists.
9. **Cloud agents' file access to a private vault is denied in each user's own agent settings,** because the vault path is personal and stays out of git. The setup guide shows how where the mechanism is known.

## Consequences

- Standard-mode vaults and agents behave as before; the default server still exposes all 38 tools.
- A private vault is opened by a cloud agent only if the user wires `--local-agent` into it on purpose.
- The privacy guarantee for planning depends on the local agent too: its own network traffic is outside the server's control.
- Planning prompts shrink: the planning profile's tool schemas are about 38 KB against 66 KB for all tools, and the tool guide halves to about 1,400 words (observed: `apps/vault-mcp-server` and `.agents/skills/vault-planning/tools.md` @ 2026-12-06).
- Malformed lines that any agent might write are refused in both modes; lines a write does not touch are left alone.
- Claude Code asks before each vault read tool unless the user allows them.

## Alternatives Considered

- **Detect the launching process instead of a flag.** Rejected: brittle across agents and platforms, and no stronger against a deliberate override.
- **Private mode for everyone.** Rejected: users happy with a cloud agent would lose its quality for nothing.
- **Keep the setting outside the vault.** Rejected: the mode belongs to the vault, and a setting in the vault travels with it; the store guard keeps agents from changing it.
- **Ship an OpenCode config in the repository.** Rejected: OpenCode is a stopgap that makes outbound calls, the built-in agent (#88) replaces it, and its config needs personal paths.
- **Keep `allowed-tools` in the skills.** Rejected: a local model called tools by those prefixed names and every call failed.
