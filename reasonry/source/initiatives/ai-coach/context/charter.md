---
doc_type: charter
id: CHARTER
title: "ai-coach — Charter"
summary: "Defines the scope, architectural guardrails, non-goals, and open-source governance model for the ai-coach initiative (DEC-AIC-*)."
status: active
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-05
links: ["DEC-AIC-0001", "DEC-AIC-0002", "DEC-AIC-0025", "DEC-AIC-0048", "DEC-AIC-0051", "DEC-AIC-0065", "DEC-AIC-0067", "DEC-AIC-0068"]
---

# ai-coach — Charter

## Purpose

The `ai-coach` initiative governs the architecture, domain rules, user workflows, and contributor standards of **`ai-performance-coach`** — an open-source personal learning, vault visualization, and year-to-day planning workspace stewarded by PushBased.

## Scope

All new architectural decisions (`DEC-AIC-*`), open architectural questions (`Q-AIC-*`), and evidence (`EVID-AIC-*`) for this repository belong in this initiative, covering:

- **Coach CLI & Learning Loop**: two-tier sparring (offline local Gemma via Ollama + zero-knowledge online Gemini judge), coaching styles, spaced repetition ladder, and the 7-step learning climb (`apps/cli`, `libs/coach/*`).
- **Vault Engine & Servers**: PARA vault reading/writing, planning model, habits, pure MCP stdio server (`apps/vault-mcp-server`), HTTP view server (`apps/vault-view-server`), and hexagonal vault libraries (`libs/vault/*`).
- **Frontend (`vault-view`)**: Angular layered application, graph & climb visualizations, and UI component standards (`apps/vault-view`, `libs/vault-view/*`).
- **Multi-Agent Skills & Governance**: planning skills, documentation blueprints (`package-readme`, `root-readme`), issue-first workflow (`create-issue`), and brownfield PRDs under `reasonry/output/documents/prd/`.
- **Documentation Site**: Docusaurus site built from in-place Markdown (`apps/docs`, `docs/guide/*`).

## Architectural Guardrails

1. **Privacy boundary**: raw vault notes never leave the machine; only the sanitized `Tier2Payload` reaches the online judge (`DEC-AIC-0002`, `DEC-AIC-0025`).
2. **Strict MCP boundary**: `ai-coach` reaches the Obsidian vault solely through the vault MCP server, never by reading or writing vault files directly (`DEC-AIC-0048`).
3. **Domain rules in code, not prompts**: enforceable rules live in domain libraries behind Nx module boundaries (`DEC-AIC-0051`).
4. **Preview before write**: mutating CLI commands and planning skills preview changes and wait for explicit confirmation (`DEC-AIC-0009`, `DEC-AIC-0030`).
5. **Issue-first & ADR-first governance**: non-trivial work starts from a GitHub issue (`DEC-AIC-0067`, `DEC-AIC-0068`) and important changes ship with an accepted `DEC-AIC-*` record in the same commit (`DEC-AIC-0001`).

## Non-Goals

- Cloud-hosted multi-tenant note storage or syncing private Obsidian vaults to external servers.
- Tight coupling between `libs/coach/*` and `libs/vault/*` outside the MCP contract.
- Storing historical `kb-template` vault decisions here (those remain immutable in the `vault` initiative).

## Ownership & Review Model

- **Owners**: `PushBased` (open-source project stewards).
- **Reviewers**: `Maintainers` (core and community maintainers reviewing PRs and architectural decisions).
