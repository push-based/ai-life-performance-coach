# PRD: Provider-Agnostic Decision Ranking with Basal Adapter

- **Target Issue**: #82, #83, #84
- **Status**: shaped
- **Date**: 2026-12-06
- **Affected Packages**: `apps/cli`, `libs/coach/domain`, `libs/coach/application`, new decision-model adapter (`libs/coach/adapter-*`), `apps/vault-mcp-server` (or coach MCP boundary — see Open Questions), `.agents/skills`, `apps/docs`
- **Related ADRs**: `DEC-AIC-0002`, `DEC-AIC-0009`, `DEC-AIC-0025`, `DEC-AIC-0048`, `DEC-AIC-0051`

---

## 1. Context & Problem Statement

- **Current system state**: `ai-coach` is a hexagonal monorepo with two model tiers (observed: `ARCHITECTURE.md` @ 2026-12-06):
  - **Tier 1 (Local Partner)**: seven coaching ports (`SparringPartner`, `StudyPartner`, `StyleClassifier`, `SynthesisPartner`, `StructurePartner`, `ElaborationPartner`, `TeachPartner`) backed solely by `libs/coach/adapter-ollama` over loopback HTTP `_Source: DEC-AIC-0002 §Decision_`.
  - **Tier 2 (Online Judge)**: `Judge` backed solely by `libs/coach/adapter-gemini`, restricted strictly to anonymized `Tier2Payload` objects so private vault notes never leave the machine `_Source: DEC-AIC-0025 §Decision_`.
  - **Vault & Planning**: `apps/vault-mcp-server` owns all vault reads/writes behind MCP `_Source: DEC-AIC-0048 §Decision_`, and every mutating vault action follows a preview-then-confirm flow `_Source: DEC-AIC-0009 §Decision_`.
- **Who feels the pain & what is missing**: Today, a user (or an AI agent running planning/learning skills) can brainstorm candidate options with Generative AI—such as books to read, tasks to prioritize, plans, or what to learn next—but `ai-coach` has no dedicated **decision-ranking** capability or model port to evaluate and prioritize those candidates against live vault context.
- **Why now**: The release of `silnik inferencyjny 3.0.3` and `basal-3.0` (with strong Polish and Central/Eastern European language support) provides a dedicated decision-making model worth integrating behind a provider-agnostic port so future decision models (e.g. `jev`) can also be plugged in without rewriting coaching or vault flows.

---

## 2. Personas & Surface Boundaries

- **Primary personas**:
  - Solo vault user making prioritization decisions from the terminal (`coach` CLI).
  - Obsidian + AI agent planner generating candidate options via Generative AI and invoking Basal to rank them.
- **Touched surfaces & Nx packages (v1)**:
  - `apps/cli` (new decision-ranking CLI command, optional `coach.config.json` configuration block, composition root wiring).
  - `libs/coach/domain` & `libs/coach/application` (decision-ranking domain rules, loopback-only vault-context policy, provider-agnostic decision-model port, use case, in-memory fakes).
  - New decision-model adapter package for Basal (`silnik inferencyjny 3.0.3` / `basal-3.0`).
  - MCP tool + `.agents/skills` workflow so AI agents can invoke Basal ranking alongside existing planning/learning skills.
  - `apps/docs` (user guide for configuring and running decision ranking).
- **Untouched boundaries (explicitly unchanged in v1)**:
  - `apps/vault-view`, `apps/vault-view-server`, and `libs/vault-view/*` (deferred to a follow-up issue).
  - `libs/coach/adapter-ollama` and `libs/coach/adapter-gemini` (Tier 1 sparring/study/teach and Tier 2 judging stay untouched).
  - Existing vault Markdown schemas and existing planning/reading MCP tool signatures.

---

## 3. User Flow & Business Logic Delta

- **Business logic delta**: Decision ranking validates a generic list of candidates and enforces the loopback-only vault-context policy—including live vault context by default on loopback endpoints (with opt-out) and never sending vault context to remote endpoints—before returning a structured ranked order and optional preview-then-confirm vault save.
- **Step-by-step delta user flow**:
  1. A user (in the CLI) or a Generative AI agent (via MCP / Agent Skill) supplies a generic list of candidate items (e.g., books, tasks, plans, learning topics, or any other options) and optional decision criteria/goal.
  2. The system resolves the configured decision-model provider (Basal in v1) and checks whether the configured endpoint is loopback or remote.
  3. On a **loopback** endpoint, live vault context is gathered by default unless the user explicitly disables vault context; on a **remote** endpoint, vault context is strictly omitted.
  4. The decision-model adapter sends the candidates (plus criteria and allowed context) to Basal (`basal-3.0` on `silnik inferencyjny 3.0.3`) and parses a structured ranked list (rank/score + brief rationale per candidate).
  5. The ranked list is returned to the user or calling AI agent.
  6. Optionally, the user chooses to save the decision ranking to the vault; the system displays a preview first and writes only after explicit confirmation `_Source: DEC-AIC-0009 §Decision_`.

---

## 4. Functional Requirements (`FR-NNN`)

- **FR-001** (`Change: new`): Provide a provider-agnostic decision-making model port and optional `coach.config.json` / environment configuration, with Basal (`silnik inferencyjny 3.0.3` / `basal-3.0`) as the first adapter implementation so future decision models (e.g., `jev`) can plug into the same port. *(Socratic outcome: Narrowed/reframed from Basal-only to provider-agnostic port + Basal adapter.)*
- **FR-002** (`Change: new`): Accept a generic, domain-agnostic list of candidate items (books, tasks, plans, learning topics, or any other decision options) plus optional decision criteria/goal, and return a structured ranked list containing ordered rank/score and a concise rationale per candidate. *(Socratic outcome: Narrowed to a single generic candidate schema rather than hardcoded per-category schemas.)*
- **FR-003** (`Change: new`): Enforce a loopback-only vault-context privacy policy: when targeting a local loopback endpoint, include live vault context by default with an explicit opt-out to rank without context; when targeting a remote (non-loopback) endpoint, strictly omit vault context in v1 so private vault notes never leave the machine `_Source: DEC-AIC-0025 §Decision_`. *(Socratic outcome: Narrowed to Option B — loopback-only vault context in v1; remote vault-context opt-in deferred to Non-Goals/v2.)*
- **FR-004** (`Change: new`): Expose decision ranking via both `apps/cli` and an MCP tool + `.agents/skills` workflow so terminal users and Generative AI agents can generate candidates and rank them through Basal. *(Socratic outcome: Kept as-is; MCP hosting boundary recorded in Open Questions.)*
- **FR-005** (`Change: new`): Allow optional persistence of a completed decision ranking into the vault via the standard preview-then-confirm flow `_Source: DEC-AIC-0009 §Decision_`. *(Socratic outcome: Kept as-is.)*
- **FR-006** (`Change: preserved`): Preserve 100% backward compatibility for existing Tier 1 (`adapter-ollama`), Tier 2 (`adapter-gemini` and `Tier2Payload` invariant), strict `coach.config.json` validation (configs without decision-model settings continue working unchanged), existing MCP vault/planning tools, and `vault-view`. *(Socratic outcome: Kept as-is.)*

---

## 5. User Stories & Acceptance Criteria (`US-NN`)

- [ ] **US-01** (`FR-001`): **Given** a Basal endpoint and model (`basal-3.0`) configured under the decision-model section in `coach.config.json` or env vars, **When** decision ranking is invoked, **Then** `ai-coach` connects through the decision-model port to Basal without requiring changes to existing `ollama` or `judge` configuration.
- [ ] **US-02** (`FR-002`): **Given** a generic list of candidate items and optional criteria, **When** Basal ranks them, **Then** the system returns a structured ranked list with rank/score and brief rationale per candidate, or a clear error if the endpoint is unreachable or returns an unusable reply.
- [ ] **US-03** (`FR-003`): **Given** a local loopback Basal endpoint, **When** ranking runs with default options, **Then** live vault context is included; **When** the user disables vault context, **Then** only candidates and criteria are sent.
- [ ] **US-04** (`FR-003`): **Given** a remote (non-loopback) Basal endpoint, **When** ranking runs, **Then** no vault context is sent off-machine (and requesting vault context on a remote host is rejected or refused with a clear privacy message).
- [ ] **US-05** (`FR-004`): **Given** a terminal user running `coach` or an AI agent running a skill/MCP tool on generated candidates, **When** decision ranking is invoked, **Then** both surfaces return the same structured ranked output.
- [ ] **US-06** (`FR-005`): **Given** a completed ranking result, **When** the user chooses to save it to the vault, **Then** a preview of the vault write is shown first and the file is written only after explicit confirmation.
- [ ] **US-07** (`FR-006`): **Given** an existing `coach.config.json` with no decision-model configuration, **When** existing `coach` commands (`spar`, `judge`, `study`, etc.), vault MCP tools, or `vault-view` are used, **Then** behavior is completely unchanged and unknown config keys are still rejected.

---

## 6. Success Criteria

- **Primary**: Given any generic list of candidate items (e.g., books, tasks, plans, or learning topics) and optional decision criteria, Basal returns a structured ranked list with clear rationales—grounded in live vault context by default on loopback, or standalone without vault context—via CLI and MCP/Agent Skills, with optional preview-then-confirm vault persistence.
- **Secondary**: A second decision-making model (such as `jev`) can later be added by implementing the same provider-agnostic port without modifying domain rules or use cases.
- **Guardrail**: Existing `ollama` sparring, `gemini` judging (`Tier2Payload` invariant), strict `coach.config.json` validation, vault MCP planning tools, and `vault-view` pass all existing test suites with zero regressions, and no vault context ever leaves loopback.

---

## 7. Constraints & Non-Functional Requirements

- **Architectural boundaries**: Respect Nx module boundaries (`scope:coach` vs `scope:vault`, hexagonal inward dependencies, `allowedExternalImports`) `_Source: DEC-AIC-0051 §Decision_`.
- **Offline & privacy guarantee**: Runs 100% offline when Basal is hosted on loopback; private vault context never leaves loopback `_Source: DEC-AIC-0002 §Decision_`, `_Source: DEC-AIC-0025 §Decision_`.
- **Vault write safety**: Optional vault persistence must follow preview-before-write confirmation `_Source: DEC-AIC-0009 §Decision_`.
- **Testability**: Domain and application logic must be 100% unit-testable with zero network calls using in-memory fakes; adapter tests run against a local stub HTTP server.
- **Language support**: Prompts, candidate inputs, and rationales must handle both Polish and English cleanly.

---

## 8. Non-Goals

- **Functional non-goals**:
  - `vault-view` Web UI for decision ranking (deferred to a dedicated follow-up issue).
  - Sending private vault context to remote (non-loopback) endpoints (deferred to v2).
  - Replacing Ollama (Tier 1 sparring/study/teach) or Gemini (Tier 2 judge).
  - Multimodal (`basal-omni-2.0`) image or audio inputs in v1.
  - Implementing additional decision-model adapters (`jev`, etc.) in v1 — only the provider-agnostic port and Basal adapter ship in this issue.
  - Hardcoded domain-specific candidate taxonomies (books, tasks, plans, and learning topics are illustrative examples, not fixed types).
- **Non-functional non-goals**:
  - Auto-installing, bundling, or managing the `silnik inferencyjny 3.0.3` server lifecycle.
  - Automatic vault writes without explicit preview-then-confirm.

---

## 9. Open Questions

- [ ] What is the exact HTTP API contract of `silnik inferencyjny 3.0.3` / `basal-3.0` (endpoint path, request/response JSON schema, structured output support, and authentication header for remote endpoints)? — _Needed before: implementation_
- [ ] Where should the decision-ranking MCP tool live given that `ARCHITECTURE.md` and `DEC-AIC-0051` isolate `scope:coach` from `scope:vault` and `apps/vault-mcp-server` currently has zero LLM/HTTP dependencies (e.g., a new coach MCP server vs. a dedicated port in `vault-mcp-server`)? — _Needed before: implementation_
- [ ] What vault directory path and Markdown frontmatter/body format should be used when saving a decision-ranking result (`FR-005`)? — _Needed before: implementation_
- [ ] Which exact vault-context slices (active goals, plans, reading progress, due-for-review items) should be included by default on loopback, and how should the context-window budget be capped? — _Needed before: implementation_
