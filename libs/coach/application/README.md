# @ai-coach/application

**The things you can do with the coach**, written once and independent of any model, vault or screen. Each command you type maps to one _use case_ here. A use case says what it needs ("something that can read notes", "a sparring partner", "a judge") as an interface called a **port**; adapters provide the real implementations and the `cli` plugs them in. You change this package when a command's flow changes.

## What it does not do

- **No I/O.** No Node built-ins, no SDKs, no files, network or clock. Lint enforces it; anything touching the outside world is a port.
- **No learning rules.** What a pass, a gap or a review date means lives in [`@ai-coach/domain`](../domain/README.md); use cases call those rules.
- **No adapters and no `scope:vault`.** Nx boundaries let `type:application` depend only on domain, application and util libraries.

## Architecture fit

- **Scope:** `scope:coach`
- **Style:** `architecture:hexagonal` (`type:application`)
- **Depends on:** `@ai-coach/domain`
- **Used by:** `@ai-coach/cli` and every `adapter-*` package (which implement its ports)

```text
[cli command] ──▶ [use case] ──▶ domain rules
                      │
                      └──▶ ports ◀── adapter-vault-mcp · adapter-ollama · adapter-gemini · adapter-basal · adapter-local-state
```

## Internal architecture & rules

- **One folder per CLI command group** under `src/lib/`, the same split as the [`cli`](../../../apps/cli/README.md) and [`@ai-coach/domain`](../domain/README.md): `source/` (`Ingesting`, `Reading`, `Synthesizing`, `Grouping`), `learn/` (`Generating`, `Elaborating`, `Studying`), `exam/` (`Review`, `Sparring` and its conversation, `Judging`), `teach/` (`Teaching`), `decide/` (`Deciding`), `progress/` (`Climbing`), `vault/` (`Filing`), and `agent/` (`LocalAgentSession`, `buildLocalAgentSystemPrompt`, and the code-enforced `write-gate`, with `plan/` re-exporting planning aliases). Each use case takes its ports in its constructor, and each folder is re-exported through its own `index.ts`.
- **`shared/`** holds the errors, the note-history helpers and `findBook`. Every folder depends only on `shared/` and `ports/`, never on another command group.
- **Ports live in `src/lib/ports/`**, grouped by who provides them: `vault.ts`, `library.ts`, `models.ts`, `state.ts`, and `agent.ts` (`AgentToolbox`, `ToolModel`, `SkillStore`, with `planning.ts` re-exporting `PlanningToolbox`).
- **Errors are user-ready.** All errors extend `ApplicationError` with a message you can show as is; most use cases fall back sensibly on `UnusableReplyError` instead of ending your session.
- **Preview before write.** Use cases plan a change, show it, and execute only after confirmation, passing the vault's version hashes back.
- **The judge sees only the Tier 2 payload.** Judging builds it from the vault and refuses to send it if it doesn't match what was recorded (`PayloadMismatchError`).
- **Test fakes mirror the ports.** `src/testing/` holds in-memory fakes split like `ports/`: `vault.ts` (`InMemoryVault`), `library.ts` (`InMemoryLibrary`), `models.ts` (scripted partners, judge and classifier) and `state.ts` (`InMemoryPending`, `FixedClock`), re-exported through `index.ts`. They're for specs only and aren't part of the build.
- **No comments in source code** ([DEC-AIC-0011](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0011-source-code-carries-no-comments.md)).

## Public surface

- **Use cases** — `Review` (`coach due`, `list`), `Sparring`, `Judging`, `Studying`, `Synthesizing`, `Climbing`, `Generating`, `Elaborating`, `Grouping`, `Ingesting` (`coach source ingest`), `Reading`, `Teaching`, `Deciding` (`coach decide rank`), `Filing` (`coach file`, `capture`, `archive`, `init`), and the shared local agent runtime (`LocalAgentSession`, `buildLocalAgentSystemPrompt`, `sanitizeToolForModel`, `stripWriteControlArgs`, `parseWritePayload`, plus `PlanningSession` aliases). The [commands guide](../../../docs/guide/commands.md) describes what each command does.
- **Ports** — `NotesRepository`, `SessionLog`, `VaultFiling`, `Library`, `AgentToolbox` (provided by `adapter-vault-mcp`); `SparringPartner`, `StudyPartner`, `StyleClassifier`, `SynthesisPartner`, `ElaborationPartner`, `StructurePartner`, `TeachPartner`, `ToolModel` (`adapter-ollama`); `Judge` (`adapter-gemini`); `DecisionModel` (`adapter-basal`); `PendingJudgements`, `Clock` (`adapter-local-state`); `SkillStore` (`cli`).
- **Errors** — `UnavailableError`, `UnusableReplyError`, `VaultRefusedError`, `NotFoundError`, `NotSparrableError`, `ChallengeLeakError`, `PayloadMismatchError`, `ContextTooSmallError`.

```ts
import { Studying } from '@ai-coach/application';

const studying = new Studying({
  notes: vault,
  partner: studyPartner,
  classifier,
  rules,
});
const { note, session } = await studying.open(path);
```

## How to extend it

1. Describe what the use case needs as a port method in the matching file under `src/lib/ports/`.
2. Write the flow in the folder of the command group that runs it, calling domain rules for every decision and ports for every effect.
3. Add the method to the matching fake in `src/testing/` and cover the flow in a spec next to the use case.
4. Run `npm exec nx test @ai-coach/application` and `npm exec nx lint @ai-coach/application`, then implement the port in its adapter.

## Running & testing

```sh
npm exec nx test @ai-coach/application
npm exec nx lint @ai-coach/application
npm exec nx typecheck @ai-coach/application
npm exec nx build @ai-coach/application
```

Specs run with Vitest against the in-memory fakes in `src/testing/`, so they need no model, vault or network.

## Key ADRs

- [DEC-AIC-0008](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0008-hexagonal-architecture-enforced-by-nx-boundaries.md) — use cases and ports in a hexagonal layer enforced by Nx boundaries.
- [DEC-AIC-0004](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0004-only-the-tier2-payload-leaves-the-machine.md) — only the Tier 2 payload leaves the machine.
- [DEC-AIC-0009](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0009-a-terminal-cli-with-previews-before-every-write.md) — every write is previewed before it runs.
- [DEC-AIC-0010](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0010-test-each-layer-and-drop-server-dependent-tests-for-now.md) — each layer is tested with fakes instead of real services.
- [DEC-AIC-0083](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0083-built-in-local-planning-agent-with-code-enforced-write-gate.md) — defines the shared local agent session and code-enforced preview → confirm → execute write-gate.
