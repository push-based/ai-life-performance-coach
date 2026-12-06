# @ai-coach/adapter-basal

**The Basal decision-ranking adapter, powered by an OpenAI-compatible inference server (`basal-3.0`).** It implements the provider-agnostic `DecisionModel` port so `ai-coach` can rank generic candidate options (books, tasks, plans, or learning topics) with concise rationales in Polish or English.

## What it does not do

- **No decision or privacy rules.** Candidate validation, ranking normalization, and the loopback-only vault-context policy live in [`@ai-coach/domain`](../domain/README.md) and [`@ai-coach/application`](../application/README.md).
- **No vault access or file I/O.** It never reads the Obsidian vault directly and cannot import anything from `scope:vault` (enforced by Nx module boundaries).
- **No Tier 1 sparring or Tier 2 judging.** Local Gemma coaching stays in [`@ai-coach/adapter-ollama`](../adapter-ollama/README.md) and online judging stays in [`@ai-coach/adapter-gemini`](../adapter-gemini/README.md).

## Architecture fit

- **Scope:** `scope:coach`
- **Style:** `architecture:hexagonal` (`type:adapter`, `adapter:basal`)
- **Depends on:** `@ai-coach/domain`, `@ai-coach/application`, `zod`, Node built-ins
- **Used by:** [`@ai-coach/cli`](../../../apps/cli/README.md) (composition root only)

```text
[@ai-coach/cli] ──wires──▶ [Deciding use case] ──uses──▶ [DecisionModel port]
                                                               ▲
                                                               │ implements
                                                    [@ai-coach/adapter-basal] ──HTTP──▶ Basal (/v1/chat/completions)
```

## Internal architecture & rules

- **OpenAI-compatible HTTP client:** `BasalDecisionModel` posts to `<host>/v1/chat/completions` with `response_format: { type: 'json_object' }` and optional `Authorization: Bearer <apiKey>` when configured.
- **Defense-in-depth privacy guard:** Even if called directly, `BasalDecisionModel` checks endpoint locality via `classifyDecisionEndpoint` and throws `DecisionPrivacyError` if `vaultContext` is supplied for a remote (non-loopback) host.
- **Prompt fencing & retry:** Untrusted criteria, candidates, and vault context are wrapped in random nonce tags (`<context-...>`, `<candidates-...>`). Malformed JSON or schema mismatches are retried once before failing.
- **Error translation:** Network and HTTP errors become `UnavailableError`; malformed or schema-invalid replies become `UnusableReplyError`. Source code carries no comments (DEC-AIC-0011).

## Public surface

- `BasalDecisionModel` — implements `DecisionModel` from `@ai-coach/application`.
- `BasalOptions` — configuration interface (`model`, `host`, `apiKey`, `temperature`, `timeoutMs`, `fetch`, `nonce`).
- `DEFAULT_BASAL_HOST` (`http://127.0.0.1:8080`) and `DEFAULT_BASAL_MODEL` (`basal-3.0`).

## How to extend it

1. Update the prompt builder (`src/lib/basal-prompts.ts`) or response Zod schema (`src/lib/basal-decision-model.ts`) if the `DecisionModel` port gains new fields.
2. Preserve the defense-in-depth remote privacy check and nonce fencing on all prompt inputs.
3. Add unit tests in `src/lib/basal-decision-model.spec.ts` against the loopback stub HTTP server or injected `fetch`.
4. Run `npm exec nx test @ai-coach/adapter-basal` and `npm exec nx lint @ai-coach/adapter-basal`.

## Running & testing

Tests run in isolation using a temporary loopback `node:http` stub server and an injected `fetch` stub—no live Basal server or network access is needed.

```sh
npm exec nx test @ai-coach/adapter-basal
npm exec nx lint @ai-coach/adapter-basal
npm exec nx typecheck @ai-coach/adapter-basal
npm exec nx build @ai-coach/adapter-basal
```

## Key ADRs

- [DEC-AIC-0069](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0069-add-provider-agnostic-decisionmodel-port-basal-adapter-and-loopback-only-vault-context-privacy-policy.md) — introduces the provider-agnostic `DecisionModel` port, Basal adapter, and loopback-only vault-context privacy policy.
- [DEC-AIC-0025](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0025-judge-each-answer-by-the-style-it-was-sparred-in.md) — establishes the privacy boundary ensuring private vault notes never leave the machine.
- [DEC-AIC-0051](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0051-organize-workspace-into-apps-and-libs-with-hexagonal-and-layered-boundaries.md) — defines the `scope:coach`, `architecture:hexagonal`, and `type:adapter` Nx boundary rules.
