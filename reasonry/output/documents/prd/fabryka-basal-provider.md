# PRD: Fabryka AI Hosted Basal Decision-Ranking Provider

- **Target Issue**: #92
- **Status**: shaped
- **Date**: 2026-12-08
- **Affected Packages**: `apps/cli`, `apps/coach-mcp-server`, `libs/coach/domain`, `libs/coach/application`, `libs/coach/adapter-fabryka`, `.agents/skills/decide-rank`, `apps/docs`
- **Related ADRs**: `DEC-AIC-0002`, `DEC-AIC-0009`, `DEC-AIC-0025`, `DEC-AIC-0051`, `DEC-AIC-0069`, `DEC-AIC-0071`

---

## 1. Context & Problem Statement

- **Current system state**: `ai-coach` provides decision ranking behind a provider-agnostic `DecisionModel` port (`libs/coach/application`) and `Deciding` use case, backed solely by `libs/coach/adapter-basal` speaking OpenAI-compatible `POST /v1/chat/completions` (`basal-3.0`, default `http://127.0.0.1:8080`) `_Source: DEC-AIC-0069 §Decision_`. Ranking is exposed to terminal users via `coach decide rank` (`apps/cli`, with optional preview-then-confirm vault saving `_Source: DEC-AIC-0009 §Decision_`) and to AI agents via `apps/coach-mcp-server` (`rank_decisions` tool) and `.agents/skills/decide-rank` `_Source: DEC-AIC-0071 §Decision_`. Remote decision endpoints are currently prohibited from receiving live vault context `_Source: DEC-AIC-0069 §Decision_`.
- **Who feels the pain & what is missing**: Users who do not run a local GPU or Docker inference server cannot use Basal decision ranking today. Furthermore, even when targeting a hosted endpoint, callers have no way to pass explicit user-supplied context text (`state`) or consciously opt in to sending vault context when desired.
- **Why now**: Fabryka AI (`https://fabryka.ai/pl/basal#demo`) hosts `Remek/basal-2.0-max` (Apache 2.0) via Basal's native `POST https://fabryka.ai/v1/systemone` API with `FABRYKA_API_KEY`, returning calibrated `choice` and `score` probabilities with zero generated tokens. Adding a dedicated `fabryka` provider enables decision ranking with zero local model setup.

---

## 2. Personas & Surface Boundaries

- **Primary personas**:
  - Solo vault user running `coach decide rank` from the terminal without hosting local models.
  - Obsidian + AI agent planner invoking `rank_decisions` via `coach-mcp-server` and the `decide-rank` skill against hosted Basal.
- **Touched surfaces & Nx packages**:
  - `libs/coach/adapter-fabryka` (new adapter implementing `DecisionModel` over `POST /v1/systemone`).
  - `libs/coach/domain` (extend vault-context policy for explicit remote consent; support optional free-text context).
  - `libs/coach/application` (propagate free-text context and explicit remote vault-context consent through `Deciding` and `DecisionModel`).
  - `apps/cli` (`decision.provider: "fabryka"`, `FABRYKA_API_KEY`, `--provider`, `--context-text`, `--allow-remote-vault-context`, composition wiring).
  - `apps/coach-mcp-server` (`decision.provider: "fabryka"`, `FABRYKA_API_KEY`, `context` and `allow_remote_vault_context` inputs on `rank_decisions`).
  - `.agents/skills/decide-rank` (document Fabryka provider, free-text context, and explicit remote vault consent rules).
  - `apps/docs` (update setup, configuration, commands, and privacy guide pages).
- **Untouched boundaries (explicitly unchanged in v1)**:
  - `libs/coach/adapter-basal` (continues speaking `/v1/chat/completions` for local loopback Basal).
  - `libs/coach/adapter-ollama` and `libs/coach/adapter-gemini` (`Tier2Payload` invariant stays untouched `_Source: DEC-AIC-0025 §Decision_`).
  - `apps/vault-mcp-server`, `apps/vault-view`, and `apps/vault-view-server`.

---

## 3. User Flow & Business Logic Delta

- **Business logic delta**: Extend the domain vault-context policy so remote decision endpoints remain vault-context-free by default, accept explicit user-supplied free-text context anytime, and permit live vault context only with explicit remote consent (amending `DEC-AIC-0069` upon implementation).
- **Step-by-step delta user flow**:
  1. A user (in `apps/cli`) or AI agent (via `apps/coach-mcp-server` / `decide-rank`) configures `decision.provider: "fabryka"` (via `coach.config.json`, `DECISION_PROVIDER=fabryka`, or CLI `--provider fabryka`) and sets `FABRYKA_API_KEY`.
  2. The caller supplies 2+ candidates, optional criteria, optional free-text context (`--context-text` / `context`), and optionally opts into remote live vault context (`--context --allow-remote-vault-context` / `allow_remote_vault_context: true`).
  3. The domain policy enforces privacy: live vault notes are omitted by default on remote endpoints and refused on plain `--context` / `include_vault_context: true`; they are gathered and sent only when explicit remote consent is provided. Explicit free-text context is sent whenever provided.
  4. The Fabryka adapter builds a single `POST https://fabryka.ai/v1/systemone` request containing `state` (criteria, optional free-text context, optional consented vault context, and candidate descriptions) plus both a `choice` question across all candidates and one `score` question per candidate on a built-in fit scale.
  5. The adapter parses calibrated probabilities and fit scores from the JSON response and maps them into the standard `DecisionRanking` contract (`rank`, `score`, deterministic `rationale`).
  6. The CLI displays the ranked options (preserving optional preview-then-confirm vault saving `_Source: DEC-AIC-0009 §Decision_`), and `coach-mcp-server` returns the structured JSON ranking.

---

## 4. Functional Requirements (`FR-NNN`)

- **FR-001** (`Change: new`): **Dedicated `fabryka` decision provider** — Support `decision.provider: "fabryka"` in `coach.config.json`, `DECISION_PROVIDER=fabryka`, and a per-run CLI override (`--provider basal|fabryka`). Default host to `https://fabryka.ai` and model to `basal-2.0-max`, reading the bearer key from `FABRYKA_API_KEY` (falling back to `DECISION_API_KEY` / `decision.apiKey`). Fail clearly when the API key is missing or on HTTP 401/402, and apply bounded retries (honoring `Retry-After`) on transient 429/5xx overload. *(Socratic outcome: Kept as-is, including `--provider` CLI flag.)*
- **FR-002** (`Change: new`): **Native `POST /v1/systemone` multi-question ranking (`choice` + per-candidate `score`)** — Execute ranking in one `POST /v1/systemone` call containing `state` plus one `choice` question over all candidates and one `score` question per candidate on a built-in fit scale, mapping calibrated probabilities and fit scores into the existing `DecisionRanking` shape (`rank`, `score`, deterministic `rationale`). *(Socratic outcome: Kept as-is; primary score formula recorded in Open Questions.)*
- **FR-003** (`Change: new`): **Explicit free-text context input** — Allow callers to pass arbitrary user-supplied context text (`--context-text <text>` in `coach decide rank`, `context` in MCP `rank_decisions`) to any decision provider without reading from the vault. *(Socratic outcome: Kept as-is.)*
- **FR-004** (`Change: modified`): **Remote live vault-context opt-in** — _Before_: remote endpoints strictly refused live vault context (`DecisionPrivacyError` on `--context` / `include_vault_context: true`) `_Source: DEC-AIC-0069 §Decision_`. _After_: remote endpoints still omit live vault context by default and still refuse plain `--context` / `include_vault_context: true`, unless an explicit remote-consent opt-in (`--allow-remote-vault-context` in CLI / `allow_remote_vault_context: true` in MCP) is also supplied. *(Socratic outcome: Kept as-is; single-flag vs two-flag CLI ergonomics recorded in Open Questions.)*
- **FR-005** (`Change: modified`): **MCP & skill exposure** — Expose `fabryka` provider configuration, free-text `context`, and explicit remote vault-context opt-in in `apps/coach-mcp-server` (`rank_decisions`) and `.agents/skills/decide-rank` `_Source: DEC-AIC-0071 §Decision_`. *(Socratic outcome: Kept as-is; provider selection stays in server config/env.)*
- **FR-006** (`Change: preserved`): **Existing local Basal & offline workflows unchanged** — Preserve 100% backward compatibility for existing `coach.config.json` files (with or without `decision`), local loopback `basal` ranking with default vault context, `coach decide rank` preview-then-confirm vault saving `_Source: DEC-AIC-0009 §Decision_`, Ollama sparring `_Source: DEC-AIC-0002 §Decision_`, and Gemini Tier 2 judging `_Source: DEC-AIC-0025 §Decision_`. *(Socratic outcome: Kept as-is.)*

---

## 5. User Stories & Acceptance Criteria (`US-NN`)

- [ ] **US-01** (`FR-001`, `FR-002`): **Given** `FABRYKA_API_KEY` is set and `provider` is `fabryka`, **When** a user runs `coach decide rank "Option A" "Option B" --criteria "Best fit"`, **Then** `ai-coach` calls `POST https://fabryka.ai/v1/systemone` with `choice` + per-candidate `score` questions (no vault notes) and outputs ranked candidates with calibrated scores and rationales.
- [ ] **US-02** (`FR-003`): **Given** `provider` is `fabryka`, **When** a user passes `--context-text "Only 2 hours available today"`, **Then** that text is included in `state` while live vault notes remain excluded.
- [ ] **US-03** (`FR-004`): **Given** `provider` is `fabryka`, **When** a user passes `--context` alone, **Then** the request is refused with a privacy error; **When** they pass `--context --allow-remote-vault-context`, **Then** the live vault context brief is included in `state` and `usedVaultContext` is `true`.
- [ ] **US-04** (`FR-005`): **Given** `coach-mcp-server` is configured with `DECISION_PROVIDER=fabryka`, **When** an agent invokes `rank_decisions` with `candidates`, `criteria`, and optional `context`, **Then** it returns the structured JSON ranking from Fabryka.
- [ ] **US-05** (`FR-006`): **Given** an existing `coach.config.json` without `decision.provider`, **When** existing `coach` commands run against loopback `basal`, **Then** behavior and output are unchanged.

---

## 6. Success Criteria

- **Primary**: A user with `FABRYKA_API_KEY` and no local inference server running can rank candidates via `coach decide rank` and `coach-mcp-server` (`rank_decisions`) using Fabryka AI's `POST /v1/systemone` (`basal-2.0-max`), receiving calibrated `choice` + `score` rankings with optional free-text context or explicit opt-in vault context.
- **Secondary**: Switching between local `basal` and hosted `fabryka` works cleanly via `coach.config.json`, `DECISION_PROVIDER`, or `--provider` without changing `ollama` or `judge` configuration.
- **Guardrail**: All existing `adapter-basal`, `adapter-ollama`, `adapter-gemini`, `coach-mcp-server`, `vault-mcp-server`, and `coach.config.json` test suites pass with zero regressions, and plain `--context` on a remote host is still refused without explicit remote consent.

---

## 7. Constraints & Non-Functional Requirements

- **Architectural boundaries**: Respect Nx hexagonal module boundaries (`scope:coach`, `type:adapter`, inward-only dependencies) `_Source: DEC-AIC-0051 §Decision_`.
- **Payload & secret hygiene**: Enforce Fabryka's 64 KiB JSON request limit with a clear error when exceeded; never print, log, or persist `FABRYKA_API_KEY`.
- **Privacy boundary**: Private vault notes remain omitted by default on remote hosts and require explicit remote consent; `Tier2Payload` rules for Gemini remain untouched `_Source: DEC-AIC-0025 §Decision_`.
- **Testability**: Domain, application, and adapter tests must be 100% deterministic and offline using in-memory fakes and stubbed `fetch` / local HTTP servers.
- **Language support**: Prompt/state construction and deterministic rationales must support Polish and English cleanly.

---

## 8. Non-Goals

- **Functional non-goals**:
  - User-customizable `score` rubrics or standalone `noul` boolean checks in v1 (built-in fit scale only).
  - Supporting Fabryka's chat-completion models (e.g., `bielik-11b-v3.1`) or replacing Ollama / Gemini.
  - Migrating the existing local `basal` adapter from `/v1/chat/completions` to `/v1/systemone`.
  - Adding a `vault-view` web UI for decision ranking.
- **Non-functional non-goals**:
  - Streaming responses (not applicable to zero-token `/v1/systemone` calls).
  - Client-side caching of Fabryka responses.

---

## 9. Open Questions

- [ ] Primary ranking score formula: use calibrated `choice` probability (0..1) as the primary sort `score` (with per-candidate fit `score` displayed in `rationale`), or a weighted blend of `choice` probability and normalized fit `score`? — _Needed before: implementation_
- [ ] Remote vault-context CLI ergonomics: require both `--context --allow-remote-vault-context` or allow `--allow-remote-vault-context` alone to imply `--context`? — _Needed before: implementation_
