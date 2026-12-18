# @ai-coach/cli

**The terminal entry point and composition root for `coach`.** It loads your configuration, wires the real adapters into the application use cases, and drives interactive coaching sessions in the terminal. Touch this package when you change command-line flags, terminal prompts, or how commands are registered.

## What it does not do

- **No coaching rules or scheduling logic.** Review intervals, mastery rules, and session state live in [`@ai-coach/domain`](../../libs/coach/domain/README.md) and [`@ai-coach/application`](../../libs/coach/application/README.md).
- **No direct vault file I/O or LLM calls.** The CLI reaches your [vault](../../docs/guide/glossary.md) only through `@ai-coach/adapter-vault-mcp`, local models through `@ai-coach/adapter-ollama`, the online judge through `@ai-coach/adapter-gemini`, and decision models through `@ai-coach/adapter-basal`.
- **No cross-scope or unapproved external imports.** Enforced by Nx/ESLint: `scope:coach` cannot import `scope:vault` or `scope:vault-view`, and `app:cli` only allows `zod` and `node:*` external imports.

## Architecture fit

- **Scope:** `scope:coach`
- **Style:** `architecture:hexagonal` (`type:app`, `app:cli`)
- **Depends on:** `@ai-coach/domain`, `@ai-coach/application`, `@ai-coach/adapter-ollama`, `@ai-coach/adapter-gemini`, `@ai-coach/adapter-basal`, `@ai-coach/adapter-vault-mcp`, `@ai-coach/adapter-local-state`
- **Used by:** Terminal users invoking the `coach` binary

```text
[Terminal user] ──▶ [@ai-coach/cli] ──▶ [@ai-coach/application] ──▶ [@ai-coach/domain]
                          │
                          ├──▶ [@ai-coach/adapter-vault-mcp]
                          ├──▶ [@ai-coach/adapter-ollama]
                          ├──▶ [@ai-coach/adapter-gemini]
                          ├──▶ [@ai-coach/adapter-basal]
                          └──▶ [@ai-coach/adapter-local-state]
```

## Internal architecture & rules

- **Domain-grouped registry:** `DOMAINS` in `src/lib/cli.ts` is the single source of truth for command dispatch, domain-scoped help (`coach help <domain>`), and full `--help` output. Flat short aliases (such as `coach spar`, `coach ingest`, `coach climb`) resolve through the same registry. Commands declare whether they require a composed `Coach` instance (`needsCoach: false` for `vault view`).
- **One module per command, grouped by domain:** Commands live under `src/lib/commands/<domain>/<command>.ts` across ten domains (`progress`, `source`, `learn`, `exam`, `teach`, `decide`, `plan`, `organize`, `write`, `vault`) with colocated `*.spec.ts` tests.
- **Shared local agent runner (`src/lib/agent/`):** `loadAgentDefinition`, `loadAgentSkills`, and `runLocalAgent` run any local vault agent declared in `.agents/definitions/<name>.json` over a profile-scoped `McpAgentToolbox`, `LocalAgentSession`, and loopback-only Ollama `ToolModel`. `coach plan`, `coach organize`, `coach write`, `coach source agent`, `coach progress agent`, `coach learn agent`, `coach exam agent`, and `coach teach agent` delegate to this runner with their matching definitions.
- **Shared terminal helpers (`src/lib/terminal/`):** Pure terminal primitives with zero dependency on `Coach` — raw I/O and colors (`io.ts`), interactive prompts and `UsageError` (`prompts.ts`), and pure string formatters (`format.ts`).
- **App wiring (`src/lib/`):** `config.ts` loads and validates configuration, and `composition.ts` wires adapters into use cases with `AdapterOverrides` so tests can inject fakes. Vault filing previews (`previewThenApply`, `showFilingPlan`) live with the vault commands in `src/lib/commands/vault/filing.ts`.
- **Preview before write & exit codes:** Every vault or session write previews its plan and asks for confirmation. CLI argument errors exit `2`; known domain, application, usage, config, or offline errors print cleanly and exit `1`. Source code carries no comments (DEC-AIC-0011).

## Public surface

- **Progress (`coach progress` / `coach climb`):** cross-stage overview tracking the seven-step [climb](../../docs/guide/the-climb.md) across `source`, `learn`, `exam`, and `teach`, plus `agent` (`coach progress agent` / `coach climb agent`) for the built-in local `progress` agent.
- **Source (`coach source`):** `ingest`, `synthesize`, `group`, `agent` — convert raw PDF/EPUB books into chapter Markdown notes, distill [concept notes](../../docs/guide/glossary.md), group concepts, or run the built-in local `source` agent over Ollama and the `source` MCP profile (read and mark chapters in Obsidian or `coach vault view`).
- **Learn (`coach learn`):** `generate`, `elaborate`, `study`, `agent` — actively encode concepts, close failed gaps, or run the built-in local `learn` agent over Ollama and the `learn` MCP profile.
- **Exam (`coach exam`):** `due`, `list`, `spar`, `judge`, `agent` — inspect due notes, run offline [Tier 1](../../docs/guide/glossary.md) sparring, run online [Tier 2](../../docs/guide/glossary.md) judging, or run the built-in local `exam` agent over Ollama and the `exam` MCP profile.
- **Teach (`coach teach`):** `teach <note>`, `agent` — prove mastery by teaching a naive student and optionally saving a guideline, or run the built-in local `teach` agent over Ollama and the `teach` MCP profile.
- **Decide (`coach decide`):** `rank <option> <option> [...]` — rank generic candidate options using the configured decision model (Basal by default), grounded in live vault context on loopback endpoints, with optional preview-then-confirm saving into any PARA folder.
- **Plan (`coach plan`):** built-in local planning conversation powered by the shared local agent runner (`runLocalAgent`) over loopback-only Ollama, the `planning` MCP profile, and in-process `rank_decisions` (`decide-rank`, enforcing loopback-only vault context), with code-enforced preview → confirm → execute before every vault write.
- **Organize (`coach organize`):** built-in local project-organizing conversation powered by `runLocalAgent` over loopback-only Ollama and the `organizing` MCP profile, shaping projects, workstreams, areas, and Intermediate Packets with code-enforced write confirmation.
- **Write (`coach write`):** built-in local writing conversation powered by `runLocalAgent` over loopback-only Ollama and the `writing` MCP profile (`writing-persona` and `skills/writing/` skills via `read_skill`), drafting long-form content and managing writing persona notes with code-enforced write confirmation.
- **Vault (`coach vault`):** `capture`, `file`, `archive`, `init`, `view` — organize PARA folders and open the browser graph view.
- **Programmatic entry points:** `run`, `DOMAINS`, `COMMANDS`, `USAGE`, `formatDomainUsage`, `composeCoach`, `loadConfig`, `Terminal`, `ProcessTerminal`, `UsageError`.

See the [commands guide](../../docs/guide/commands.md) and [configuration guide](../../docs/guide/configuration.md) for full references.

## How to extend it

1. Create `src/lib/commands/<domain>/<name>.ts` using shared helpers from `src/lib/terminal/`, and export it from `src/lib/commands/index.ts`.
2. Add a `CommandSpec` entry under the matching domain in `DOMAINS` inside `src/lib/cli.ts` so dispatch, domain help, and `--help` output stay in sync.
3. Add a colocated `src/lib/commands/<domain>/<name>.spec.ts` using a scripted `Terminal` and stubbed `Coach` use cases.
4. Run `npm exec -- nx run-many -t lint typecheck test build -p @ai-coach/cli` and update [commands.md](../../docs/guide/commands.md) if the user-facing surface changed.

## Running & testing

From the repository root, after building (`npm run coach` loads `.env` from the root):

```sh
npm run coach -- <domain> <command> [options]

npm run coach                              # show what is due today (coach exam due)
npm run coach -- source ingest             # convert a raw PDF or EPUB into chapter notes
npm run coach -- exam spar --style devil   # spar due notes in devil's-advocate style
npm run coach -- progress                  # inspect the seven-step climb across all stages
```

See the [commands guide](../../docs/guide/commands.md) for the full command and option reference.

```sh
npm exec nx lint @ai-coach/cli
npm exec nx typecheck @ai-coach/cli
npm exec nx test @ai-coach/cli
npm exec nx build @ai-coach/cli
```

Tests drive commands with a scripted `Terminal` and stubbed use cases, so they need no vault, Ollama, or Gemini.

## Key ADRs

- [DEC-AIC-0008](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0008-hexagonal-architecture-enforced-by-nx-boundaries.md) — Enforces hexagonal boundaries so the CLI acts as the sole composition root for `scope:coach`.
- [DEC-AIC-0009](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0009-a-terminal-cli-with-previews-before-every-write.md) — Establishes the terminal interface and the preview-before-write rule for all mutations.
- [DEC-AIC-0051](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0051-organize-workspace-into-apps-and-libs-with-hexagonal-and-layered-boundaries.md) — Places `@ai-coach/cli` in `apps/` with `scope:coach`, `architecture:hexagonal`, and `type:app` tags.
- [DEC-AIC-0060](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md) — Defines the eight-section architectural README format and Docusaurus link rules.
- [DEC-AIC-0083](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0083-built-in-local-planning-agent-with-code-enforced-write-gate.md) — Establishes the built-in local agent runtime with code-enforced preview → confirm → execute and loopback-only Ollama.
