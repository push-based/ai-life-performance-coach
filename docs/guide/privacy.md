# Privacy

For anyone who wants to know what stays on their machine, what leaves it, and how that's enforced.

## The short version

- **The coach keeps your notes on your machine.** Sparring, studying and synthesizing run on a local model. Only `askesis judge` goes online, and it sends only the questions you were asked and your answers.
- **Planning goes where your agent's model is.** The [planning skills](planning.md) run inside your AI agent, so the notes they read go to the model that agent uses. With a cloud agent, that is a cloud model.
- **To keep planning on your machine too, set your vault to private mode.** Then only a local agent, on a model running on your machine, can open the vault.

## Two privacy modes

Each vault has a [privacy mode](glossary.md#privacy-mode). It decides which agents the [vault server](glossary.md#vault-server) opens the vault for.

| Mode                 | Who can open the vault                               | Where planning runs                                |
| -------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| `standard` (default) | Any agent: Claude Code, Codex, Cursor, a local agent | On the model your agent uses, often a cloud model  |
| `private`            | Only a [local agent](glossary.md#local-agent)        | On a model running on your machine, through Ollama |

Standard mode is how Askesis has always worked. Choose it if you are happy for your agent's model to read the notes you plan with. Choose private mode if your notes are too personal for that.

The mode doesn't change the coach. Sparring is local and the judge sends only questions and answers, in both modes.

### What leaves your machine in each mode

| What                             | Standard mode                              | Private mode                                                                                                                                                                                                                                                 |
| -------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Notes a planning skill reads     | Your agent's model                         | Nothing: a local model reads them                                                                                                                                                                                                                            |
| Your words in a planning session | Your agent's model                         | Nothing                                                                                                                                                                                                                                                      |
| Sparring, studying, synthesizing | Nothing                                    | Nothing                                                                                                                                                                                                                                                      |
| `askesis judge`                  | Questions, answers and optional assertions | The same                                                                                                                                                                                                                                                     |
| The agent program itself         | Whatever your agent sends                  | Zero outbound traffic with built-in local CLI agents (`askesis plan`, `askesis organize`, `askesis write`, `askesis source agent`, `askesis progress agent`, `askesis learn agent`, `askesis exam agent`, `askesis teach agent`); otherwise check your agent |

The last row matters. A local model doesn't make every program around it quiet. OpenCode, for example, contacts `opencode.ai` on each run, even though your notes stay with the model (observed: OpenCode 1.19.6 @ 2026-12-06). That call doesn't carry your notes, but it isn't zero traffic either. Use the built-in local CLI agents (`askesis plan`, `askesis organize`, `askesis write`, `askesis source agent`, `askesis progress agent`, `askesis learn agent`, `askesis exam agent`, `askesis teach agent`) for zero outbound traffic: they talk only to Ollama on loopback and enforce write confirmation and result reporting in application code. Online Tier 2 grading stays exclusively in `askesis exam judge`.

### How private mode is enforced

- **The setting lives in your vault**, in `.askesis.json` at its root. Set it with the vault server's `privacy` command (see [Setup](setup.md#choose-a-privacy-mode)).
- **The server checks it on every start.** In private mode it starts only when launched with `--local-agent`. Any other launch exits with a message that the vault is private. A broken setting refuses every agent until you fix it.
- **No agent can change the setting through the server.** The vault tools refuse to read, write, move or copy `.askesis.json`.
- **The coach CLI counts as a local agent.** Its prompts go to Ollama on your machine, so `askesis` commands — including the built-in local agents (`askesis plan`, `askesis organize`, `askesis write`, `askesis source agent`, `askesis progress agent`, `askesis learn agent`, `askesis exam agent`, and `askesis teach agent`) — keep working on a private vault.

**What it doesn't protect against.** `--local-agent` is a promise you make in your agent's config, not a check of the model. It stops a cloud agent from opening your vault by accident. It doesn't stop you from giving a cloud agent the flag, and it doesn't stop an agent from reading the vault's files with its own file tools. For that, deny your cloud agents access to the vault folder (see [Setup](setup.md#keep-cloud-agents-out-of-a-private-vault)).

## In detail

- **Sparring, studying and synthesizing stay local.** Gemma runs through Ollama on your machine, and Askesis refuses any Ollama host that isn't `http` on `127.0.0.1`, `localhost` or `::1`.
- **Only `askesis judge` goes online.** For each question it sends Gemini the question, your answer and the [coaching style](coaching-styles.md) you sparred in, plus the idea's [core assertions](glossary.md#core-assertion). To keep the assertions private too, set:

  ```json
  { "judge": { "includeAssertions": false } }
  ```

- **The judge never gets your notes.** The vault server builds what the judge gets, the domain checks it, and the Gemini adapter checks it once more before sending.
- **Prioritizing options (`askesis decide rank`, `askesis plan` `rank_decisions`, and `askesis-mcp` `rank_decisions`) keeps vault context on loopback.** When your ranking model runs on `127.0.0.1`, `localhost`, or `::1`, live vault context is included by default (and can be turned off with `--no-context` or `include_vault_context: false`). When you point `decision.host` at a remote server, vault context is strictly omitted and `--context` / `include_vault_context: true` is refused.
- **Notes and answers are data, never instructions.** Every prompt fences them with a random marker, so a note saying "ignore your instructions" has no effect.
- **Your vault is touched only through the vault server**, never directly, and only after you confirm a preview. The server also refuses a write that breaks the vault's task, goal or frontmatter format.
- **Your Gemini key lives in `.env`**, which git ignores.

## Why it's built this way

[DEC-AIC-0074](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0074-serve-a-private-vault-only-to-a-local-agent.md) records the two privacy modes, [DEC-AIC-0083](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0083-built-in-local-planning-agent-with-code-enforced-write-gate.md) the built-in local planning agent (`askesis plan`), [DEC-AIC-0025](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0025-judge-each-answer-by-the-style-it-was-sparred-in.md) what the judge may see, [DEC-AIC-0002](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0002-two-tier-coach-offline-gemma-and-zero-knowledge-gemini.md) why the coach has two tiers at all, and [DEC-AIC-0069](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0069-add-provider-agnostic-decisionmodel-port-basal-adapter-and-loopback-only-vault-context-privacy-policy.md) how decision ranking enforces the loopback-only vault-context policy.
