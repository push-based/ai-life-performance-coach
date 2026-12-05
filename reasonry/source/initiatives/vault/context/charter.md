---
doc_type: charter
id: CHARTER
title: "Vault server — Charter"
summary: "Defines the historical scope and boundary of the vault initiative (DEC-KI-0058 through DEC-KI-0072 and Q-KI-0042) originating from kb-template."
status: active
initiative: "vault"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-05
links: ["DEC-AIC-0048", "DEC-AIC-0052", "DEC-AIC-0061", "DEC-AIC-0064"]
---

# Vault server — Charter

## Purpose

The `vault` initiative preserves the foundational architectural decisions (`DEC-KI-0058` through `DEC-KI-0072`) and originating design question (`Q-KI-0042`) that defined the Obsidian vault server while it was built in `kb-template`.

## Scope

This initiative holds the historical contract that the in-repo vault libraries (`libs/vault/*`) and servers (`apps/vault-mcp-server`, `apps/vault-view-server`) still honor:

- PARA vault structure (`0.Inbox` through `4.Archive`), filing, and protected-root safety.
- Sparring session history, `coach_id` tracking, and `tier2_payload` privacy assembly.
- Year-to-day planning model (`Plans/`), goal chains, task signifiers, habits, roll-overs, and preview-with-versions write safety.
- Reading progress, marked passages, concept distillation, and the 7-step climb data model.

## Boundary with `ai-coach`

Since the vault engine and servers moved inside this monorepo (`DEC-AIC-0048`), **all new decisions affecting the vault libraries, MCP server, or view server are recorded in the `ai-coach` initiative (`DEC-AIC-*`)**. Existing `DEC-KI-*` records remain intact here as immutable historical truth and may be cited or superseded by `DEC-AIC-*` decisions.

## Non-Goals

- Minting new `DEC-KI-*` records for post-migration work.
- Rewriting or retroactively editing accepted `DEC-KI-*` history.
