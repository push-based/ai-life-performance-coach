---
type: architecture
title: "Architecture & Monorepo Boundaries"
description: "Synthesizes the Nx apps/libs layout, hexagonal ports-and-adapters boundaries, strict MCP isolation between coach and vault, and testing/code-style guardrails."
sources:
  - id: ai-coach/CHARTER
    resource: ../../source/initiatives/ai-coach/context/charter.md
  - id: DEC-AIC-0048
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0048-keep-the-vault-server-in-this-repository-behind-the-same-mcp-boundary.md
  - id: DEC-AIC-0051
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0051-organize-workspace-into-apps-and-libs-with-hexagonal-and-layered-boundaries.md
  - id: DEC-AIC-0052
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0052-split-the-vault-into-hexagonal-domain-application-and-adapter-libraries.md
  - id: DEC-AIC-0061
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0061-split-vault-server-into-pure-vault-mcp-server-and-dedicated-vault-view-server.md
  - id: DEC-AIC-0064
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0064-group-the-vault-domain-and-application-by-the-mcp-tool-groups-and-move-pure-reading-and-climb-rules-into-the-domain.md
  - id: DEC-AIC-0010
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0010-test-each-layer-and-drop-server-dependent-tests-for-now.md
  - id: DEC-AIC-0011
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0011-source-code-carries-no-comments.md
generated:
  at: "2026-12-05T17:20:00+01:00"
  by: reasonry-synthesis
---

# Architecture & Monorepo Boundaries

## Workspace Layout

The repository is an Nx monorepo split into deployable applications (`apps/*`) and reusable libraries (`libs/<scope>/*`) enforced by ESLint module-boundary tags (`DEC-AIC-0051`).

- **`apps/cli`** + **`libs/coach/*`**: Hexagonal coaching runtime (`domain`, `application`, `adapter-ollama`, `adapter-gemini`, `adapter-vault-mcp`, `adapter-local-state`).
- **`apps/vault-mcp-server`** + **`apps/vault-view-server`** + **`libs/vault/*`**: Hexagonal vault engine (`domain`, `application`, `adapter-fs`, `adapter-markdown`, `adapter-search`, `adapter-pdf`, `adapter-view`) split so pure MCP stdio tools stay isolated from HTTP UI endpoints (`DEC-AIC-0052`, `DEC-AIC-0061`).
- **`apps/vault-view`** + **`libs/vault-view/*`**: Angular layered frontend.
- **`apps/docs`**: Docusaurus site built directly from in-place repository Markdown.

## Non-Negotiable Boundaries

1. **Strict MCP boundary between coach and vault (`DEC-AIC-0048`)**: Even though the vault engine lives in this repository, `libs/coach/*` may never import `libs/vault/*`. `adapter-vault-mcp` is the sole bridge, communicating over stdio MCP.
2. **Pure domain rules (`DEC-AIC-0064`, `ai-coach/CHARTER`)**: Vault domain and application libraries are grouped by MCP tool group, and pure reading/climb rules live in dependency-free domain code rather than prompts or adapters.
3. **Layer-isolated tests (`DEC-AIC-0010`)**: Domain tests run directly on pure functions; application use cases test against in-memory fakes or temporary vaults with zero live Ollama, Gemini, or personal vault dependencies.
4. **No comments in source code (`DEC-AIC-0011`)**: Intent is carried by clear names, types, tests, and Reasonry decisions rather than inline comments.
