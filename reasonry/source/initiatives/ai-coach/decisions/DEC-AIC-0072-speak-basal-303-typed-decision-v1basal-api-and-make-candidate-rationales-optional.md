---
doc_type: decision
id: DEC-AIC-0072
title: "Speak Basal 3.0.3 typed-decision /v1/basal API and make candidate rationales optional"
summary: "Amends DEC-AIC-0069 so @ai-coach/adapter-basal posts { state, lang, questions } to Basal 3.0.3's POST /v1/basal typed-decision endpoint (using choice up to 20 options and rank above) and makes free-text rationales optional across domain, CLI, MCP server, and saved decision notes."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-09
links: ["DEC-AIC-0069","DEC-AIC-0070","DEC-AIC-0071"]
tags: ["kind/decision","topic/architecture","topic/cli"]
---

# DEC-AIC-0072: Speak Basal 3.0.3 typed-decision /v1/basal API and make candidate rationales optional

## Context

`DEC-AIC-0069` originally specified `@ai-coach/adapter-basal` as an OpenAI-compatible `POST /v1/chat/completions` client expecting JSON-formatted ranks and free-text rationales. Testing against a live local `basal-serve` (`basal-engine==3.0.3`, Ollama mode with `Remek/basal-3.0-mini-GGUF:Q8_0`) showed that `basal-serve` does not expose `/v1/chat/completions` (observed: `GET /v1/capabilities` @ 2026-12-09). Its actual typed-decision endpoints are `POST /v1/basal` (alias `/v1/systemone`) and `POST /v1/decisions`, and Basal 3.0 is a calibrated typed-decision model (`output_tokens: 0`) that returns option `probabilities` and `confidence` rather than generated free-text rationales. Sending chat completion JSON prompts directly to the underlying Ollama weights failed with HTTP 500 (`prediction aborted, token repeat limit reached`).

## Decision

1. **Speak `POST /v1/basal` with `{ state, lang, questions }`.** Update `BasalDecisionModel` in `libs/coach/adapter-basal` to resolve `<host>/v1/basal` (preserving explicit `/v1/basal` or `/v1/systemone` paths), normalize language hints (`Polish` -> `pl`, `English` -> `en`), and send a typed question under `questions.decision`.
2. **Select `type: "choice"` or `type: "rank"` by candidate count.** Use `type: "choice"` with `criteria` keyed by candidate `id` up to `maxChoiceOptions` (default `20`, matching `basal-serve` Ollama mode's option limit) and map returned `probabilities` into sorted `RawRankedItem`s. When candidate count exceeds `maxChoiceOptions`, automatically switch to `type: "rank"` with `{ key, text }` candidates and `top: maxChoiceOptions`, mapping `ranking[].score` into sorted `RawRankedItem`s.
3. **Make `rationale` optional in the provider-agnostic domain contract.** Update `RawRankedItem` and `RankedCandidate` in `@ai-coach/domain` so `rationale` is optional, allowing calibrated typed-decision models like Basal 3.0.3 to omit free-text rationales while keeping future rationale-producing providers compatible. Update `formatDecisionNote`, `coach decide rank`, `coach-mcp` (`rank_decisions`), and the `decide-rank` skill to render cleanly when `rationale` is absent.
4. **Preserve the loopback-only vault-context privacy policy.** Keep `resolveVaultContextPolicy` in `@ai-coach/domain` and defense-in-depth remote checks in `BasalDecisionModel` unchanged so private vault context is only placed into `state` on loopback endpoints and strictly refused on remote endpoints.

## Consequences

- `coach decide rank` and `coach-mcp` (`rank_decisions`) work against real `basal-serve` 3.0.3 instances using calibrated probabilities instead of failing on a nonexistent `/v1/chat/completions` route.
- Decision rankings from Basal 3.0.3 carry calibrated probabilities without fabricated rationales, while the `DecisionModel` port remains compatible with future providers that do emit rationales.
- Loopback-only vault-context privacy guarantees (`DEC-AIC-0069`) and preview-then-confirm saving (`DEC-AIC-0070`) remain intact.

## Alternatives Considered

- **Add a second generative LLM pass to synthesize rationales for Basal's probabilities.** Rejected: adds latency, couples decision ranking to a second model configuration, and risks post-hoc rationalizations that do not reflect Basal's actual probability weights.
- **Keep `/v1/chat/completions` as a fallback mode in `adapter-basal`.** Rejected: Basal 3.0.3 does not support chat completions; maintaining dead protocol code adds complexity and hides misconfiguration.
