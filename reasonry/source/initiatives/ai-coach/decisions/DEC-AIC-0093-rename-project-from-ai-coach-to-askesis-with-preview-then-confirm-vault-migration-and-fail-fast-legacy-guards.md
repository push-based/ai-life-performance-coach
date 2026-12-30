---
doc_type: decision
id: DEC-AIC-0093
title: "Rename project from ai-coach to Askesis with preview-then-confirm vault migration and fail-fast legacy guards"
summary: "Renames the product, CLI/MCP binaries, config file, Nx workspace packages (@askesis/*, libs/askesis/*, apps/askesis-mcp-server, scope:askesis), and vault storage (Askesis/, askesis_id, .askesis.json) to Askesis while preserving immutable DEC-AIC-* history, keeping the life-vault MCP registration key, and shipping a preview-then-confirm askesis migrate-vault command with fail-fast guards for legacy Coach/ vaults and coach.config.json."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-30
links: ["DEC-AIC-0001","DEC-AIC-0009","DEC-AIC-0025","DEC-AIC-0051","DEC-AIC-0060","DEC-AIC-0062"]
tags: ["kind/decision","topic/architecture","topic/vault-mcp","topic/cli"]
---

# DEC-AIC-0093: Rename project from ai-coach to Askesis with preview-then-confirm vault migration and fail-fast legacy guards

## Context

The project began as an offline cognitive sparring partner (`ai-life-performance-coach` / `ai-coach`, `coach` CLI, `Coach/`, `coach_id`, `@ai-coach/*`). It now covers the full local-first CODE + PARA loop (Planning, Organizing with Intermediate Packets, Distilling & the 7-step Learning Climb, Decision Ranking, and Expression). Renaming to **Askesis** (`askesis`) aligns brand, CLI, workspace, and vault identity with deliberate mental training while protecting existing user vaults from silent duplication or data loss.

## Decision

1. **Brand, repository, CLI/MCP binaries, and configuration.** Rename user-facing brand and GitHub/Pages URLs (`push-based/askesis`), CLI and MCP binaries (`askesis`, `askesis-mcp`, `askesis-vault-mcp`, `askesis-vault-view`), root script (`npm run askesis`), and config file (`askesis.config.json` and `~/.config/askesis/config.json`, state dir `~/.local/state/askesis`). Keep the MCP server registration key `life-vault` unchanged to avoid breaking active MCP client configurations.
2. **Fail-fast legacy config guard.** When `askesis.config.json` is absent and a legacy `coach.config.json` (or `~/.config/ai-coach/config.json`) exists, `askesis` and `askesis-mcp` fail fast with clear migration instructions rather than silently reading legacy config.
3. **Nx workspace packages and boundaries.** Rename `@ai-coach/*` to `@askesis/*`, `libs/coach/*` to `libs/askesis/*`, `apps/coach-mcp-server` to `apps/askesis-mcp-server`, and `scope:coach` / `app:coach-mcp-server` tags to `scope:askesis` / `app:askesis-mcp-server`, preserving all hexagonal and layered module boundaries (`DEC-AIC-0051`, `DEC-AIC-0062`).
4. **Vault storage rename and preview-then-confirm `askesis migrate-vault`.** Switch vault storage to `Askesis/` (`Askesis/sessions/`, `Askesis/graph.json`), `askesis_id` frontmatter, and `.askesis.json` privacy config, while accepting legacy `coach-session` fences and `coach_id` fields when parsing migrated session files. Ship `migrateVault` in `@askesis/vault-application`, `askesis-vault-mcp migrate`, and `askesis migrate-vault` enforcing preview (`execute: false`) before confirmation (`execute: true`) (`DEC-AIC-0009`). Both `askesis-vault-mcp serve` and `askesis-vault-view` detect unmigrated `Coach/` or `.ai-coach.json` vaults and refuse to start with clear instructions to run `askesis migrate-vault`.
5. **Immutable Reasonry KB history.** Keep `reasonry/source/initiatives/ai-coach/` and all historical accepted `DEC-AIC-*` records untouched (`DEC-AIC-0001`).

## Consequences

- Existing vaults cannot silently split into parallel `Coach/` and `Askesis/` folders; users see every planned file move and frontmatter rename before any write occurs.
- Migrated session files remain readable immediately without rewriting historical session JSON payloads.
- All Nx boundaries, Docusaurus docs, agent definitions, and Reasonry KB checks stay green under the new identity.

## Alternatives Considered

- **Silent dual-read of `Coach/` and `Askesis/` or fallback reading of `coach.config.json`.** Rejected: dual-read introduces ambiguous precedence, risks split-brain state, and complicates every vault read/write path.
- **Renaming `reasonry/source/initiatives/ai-coach/` and renumbering `DEC-AIC-*`.** Rejected: breaks immutability (`DEC-AIC-0001`) and invalidates cross-references across issues, PRs, and documentation.
