---
doc_type: decision
id: DEC-AIC-0070
title: "Save decision-ranking notes into any PARA folder via folder-aware capture and interactive preview-then-confirm"
summary: "Extends capture with an optional PARA destination folder (defaulting to 0.Inbox) so decision-ranking notes live alongside the project, workstream, area, or resource they belong to, and adds an interactive preview-then-confirm save prompt to coach decide rank."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-06
links: ["DEC-AIC-0009","DEC-AIC-0048","DEC-AIC-0051","DEC-AIC-0069"]
tags: ["kind/decision","topic/architecture","topic/cli","topic/vault-mcp"]
---

# DEC-AIC-0070: Save decision-ranking notes into any PARA folder via folder-aware capture and interactive preview-then-confirm

## Context

Slice 1 (`DEC-AIC-0069`) delivered read-only decision ranking via `coach decide rank`. Users often want to keep important decisions—candidates considered, criteria, ranked order, and rationales—inside the vault folder for the project, workstream, area, or resource the decision belongs to, while strictly preserving preview-before-write confirmation (`DEC-AIC-0009`) and the MCP vault boundary (`DEC-AIC-0048`).

## Decision

1. **Extend `capture` with an optional PARA `folder` parameter.** Update `planCapture` in `@ai-coach/vault-application`, the `capture` MCP tool in `apps/vault-mcp-server`, `VaultFiling` in `@ai-coach/application`, and `McpVaultFiling` in `@ai-coach/adapter-vault-mcp` to accept an optional `folder` under any canonical PARA root outside `0.Raw` (defaulting to `0.Inbox` when omitted). Existing callers remain 100% backward-compatible.
2. **Format decision notes purely in `@ai-coach/domain`.** Add `formatDecisionNote` and `defaultDecisionTitle` in `libs/coach/domain/src/lib/decide/decision-ranking.ts` to emit YAML frontmatter (`type: decision`, `date`, `provider`, `model`, `locality`, `vault_context`) plus the title, optional criteria, and ranked options list.
3. **Add `Deciding.save(input, execute)` in `@ai-coach/application`.** `Deciding.save` formats the Markdown note and delegates to `VaultFiling.plan({ kind: 'capture', ... }, execute)`, returning the target path, Markdown preview, and `FilingPlan`.
4. **Interactive preview-then-confirm in `coach decide rank`.** After printing the ranked list (skipped when `--json` is set), `coach decide rank` prompts `Save this decision to the vault? [y/N]`. When accepted, it prompts for title and target folder (defaulting to `0.Inbox`), previews the resolved vault path and full Markdown body, aborts on collisions, and writes only after explicit confirmation.

## Consequences

- Decisions live right next to the project, workstream, area, or resource they belong to (or in `0.Inbox` for quick capture).
- Canceling at either prompt leaves the vault completely untouched, honoring `DEC-AIC-0009`.
- Reusing `capture` avoids adding a redundant MCP tool while keeping all vault writes behind `apps/vault-mcp-server` (`DEC-AIC-0048`).

## Alternatives Considered

- **Add a dedicated `save_decision` MCP tool writing only to `Coach/decisions/`.** Rejected: separates decisions from the project/workstream/area context they belong to and duplicates `capture`'s collision and folder-creation logic.
