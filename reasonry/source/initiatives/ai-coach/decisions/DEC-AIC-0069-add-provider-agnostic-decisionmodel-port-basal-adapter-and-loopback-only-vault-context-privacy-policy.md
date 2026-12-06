---
doc_type: decision
id: DEC-AIC-0069
title: "Add provider-agnostic DecisionModel port, Basal adapter, and loopback-only vault-context privacy policy"
summary: "Introduces a provider-agnostic DecisionModel port and Deciding use case in the coach hexagonal core, implements the first adapter for Basal (basal-3.0 over OpenAI-compatible HTTP) in libs/coach/adapter-basal, exposes coach decide rank in apps/cli, and enforces a loopback-only vault-context privacy policy."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-06
links: ["DEC-AIC-0002","DEC-AIC-0025","DEC-AIC-0048","DEC-AIC-0051"]
tags: ["kind/decision","topic/architecture","topic/cli"]
---

# DEC-AIC-0069: Add provider-agnostic DecisionModel port, Basal adapter, and loopback-only vault-context privacy policy

## Context

`ai-coach` previously supported two model roles: local Tier 1 sparring/study/teach partners (`libs/coach/adapter-ollama`, loopback-only) and an online Tier 2 zero-knowledge judge (`libs/coach/adapter-gemini`, restricted to `Tier2Payload`). Users and AI agents had no dedicated decision-ranking capability or port to prioritize generic candidate options (books, tasks, plans, learning topics) against live vault context (observed: `ARCHITECTURE.md` @ 2026-12-06). Integrating `basal-3.0` (`silnik inferencyjny 3.0.3`) behind a provider-agnostic port enables decision ranking now while allowing future decision models (such as `jev`) to plug in without changing domain rules or use cases.

## Decision

1. **Provider-agnostic `DecisionModel` port and `Deciding` use case.** Define `DecisionModel` (`provider`, `endpoint`, `rank(request)`) in `libs/coach/application` and pure candidate validation, ranking normalization, endpoint locality classification, and vault-context formatting in `libs/coach/domain`. Future decision models implement the same port without touching core logic.
2. **Loopback-only vault-context privacy policy.** `resolveVaultContextPolicy` in `libs/coach/domain` classifies the configured endpoint as `loopback` (`127.0.0.1`, `localhost`, `::1`) or `remote`. On loopback, live vault context (active projects, areas, due reviews, reading progress, capped at 4,000 characters) is included by default with explicit opt-out (`--no-context`). On remote endpoints, vault context is strictly omitted and explicit opt-in (`--context`) throws `DecisionPrivacyError`. Adapters enforce the same remote privacy check as defense in depth.
3. **Basal adapter in `libs/coach/adapter-basal`.** Create `@ai-coach/adapter-basal` (`scope:coach`, `architecture:hexagonal`, `type:adapter`, `adapter:basal`) speaking OpenAI-compatible `POST /v1/chat/completions` with JSON-object structured output, optional Bearer token authentication for remote endpoints, nonce-fenced prompts supporting Polish and English, one retry on malformed JSON, and translation of network/schema failures into `UnavailableError` and `UnusableReplyError`.
4. **Optional `decision` config and `coach decide rank` CLI command.** Add an optional `decision` section to `coach.config.json` (plus `DECISION_*` / `BASAL_*` env overrides) while preserving strict unknown-key rejection and full backward compatibility for configs without `decision`. Make Ollama initialization lazy in `composeCoach` so `coach decide rank` (and flat alias `coach rank`) works without requiring `ollama.model`.
5. **Future MCP surface stays in `scope:coach`.** When decision ranking is exposed to AI agents via MCP (Slice 3), it will live in a dedicated `scope:coach` MCP surface rather than adding LLM/HTTP dependencies to `apps/vault-mcp-server`, preserving `DEC-AIC-0048` and `DEC-AIC-0051`.

## Consequences

- Terminal users can rank any generic list of candidates offline with live vault context on loopback or standalone on remote endpoints via `coach decide rank`.
- Private vault notes never leave loopback, preserving the privacy boundary established in `DEC-AIC-0002` and `DEC-AIC-0025`.
- Existing `adapter-ollama`, `adapter-gemini`, `vault-mcp-server`, `vault-view`, and existing `coach.config.json` files remain completely untouched and backward-compatible.

## Alternatives Considered

- **Hardcode Basal directly inside `apps/cli` or `adapter-ollama`.** Rejected: couples decision ranking to one provider and violates the hexagonal port boundary needed for future models such as `jev`.
- **Allow sending vault context to remote decision endpoints via opt-in in v1.** Rejected: violates the loopback-only privacy invariant (`DEC-AIC-0025`); remote context sharing is deferred to v2.
