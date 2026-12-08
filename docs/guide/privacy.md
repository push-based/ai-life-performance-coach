# Privacy

What stays on your machine, what leaves it, and how that's enforced.

## The short version

**Your notes never leave your machine.** Sparring, studying and synthesizing run on a local model. Only `coach judge` goes online, and it sends only the questions you were asked and your answers.

## In detail

- **Sparring, studying and synthesizing stay local.** Gemma runs through Ollama on your machine, and ai-coach refuses any Ollama host that isn't `http` on `127.0.0.1`, `localhost` or `::1`.
- **Only `coach judge` goes online.** For each question it sends Gemini the question, your answer and the [coaching style](coaching-styles.md) you sparred in, plus the idea's [core assertions](glossary.md#core-assertion). To keep the assertions private too, set:

  ```json
  { "judge": { "includeAssertions": false } }
  ```

- **Your notes are never sent anywhere**, not even to the judge. The vault server builds what the judge gets, the domain checks it, and the Gemini adapter checks it once more before sending.
- **Decision ranking (`coach decide rank` and `coach-mcp` `rank_decisions`) keeps vault context on loopback.** When your decision model runs on `127.0.0.1`, `localhost`, or `::1`, live vault context is included by default (and can be turned off with `--no-context` or `include_vault_context: false`). When you point `decision.host` at a remote server, vault context is strictly omitted and `--context` / `include_vault_context: true` is refused.
- **Notes and answers are data, never instructions.** Every prompt fences them with a random marker, so a note saying "ignore your instructions" has no effect.
- **Your vault is touched only through the vault server**, never directly, and only after you confirm a preview.
- **Your Gemini key lives in `.env`**, which git ignores.
- **The planning skills run inside your AI agent**, so what they read from your vault goes to the model that agent uses. They never run the coach's judge.

## Why it's built this way

[DEC-AIC-0025](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0025-judge-each-answer-by-the-style-it-was-sparred-in.md) records what the judge may see, [DEC-AIC-0002](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0002-two-tier-coach-offline-gemma-and-zero-knowledge-gemini.md) why the coach has two tiers at all, and [DEC-AIC-0069](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0069-add-provider-agnostic-decisionmodel-port-basal-adapter-and-loopback-only-vault-context-privacy-policy.md) how decision ranking enforces the loopback-only vault-context policy.
