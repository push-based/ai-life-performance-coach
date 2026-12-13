# PRD: A Built-In Local Planning Agent

- **Target Issue**: #88
- **Status**: accepted
- **Date**: 2026-12-06
- **Affected Packages**: `apps/cli`, `libs/coach/application`, `libs/coach/adapter-ollama`, `libs/coach/adapter-vault-mcp`, `apps/vault-mcp-server`, `docs`
- **Related ADRs**: `DEC-AIC-0002`, `DEC-AIC-0004`, `DEC-AIC-0008`, `DEC-AIC-0009`, `DEC-AIC-0074`, `DEC-AIC-0078`, `DEC-AIC-0083`
- **Depends on**: #86 (privacy modes, planning profile), #87 (planning agent definition)

---

### Problem & motivation

- **Current system state**: private mode runs vault planning in a third-party harness (OpenCode) on a local model. The coach CLI already talks to Ollama, refuses any host that isn't localhost _Source: DEC-AIC-0002 §Decision_, and previews before every write _Source: DEC-AIC-0009 §Decision_.
- **Who feels the pain & what is missing**: the private user. The benchmark showed what a general harness costs on a small local model (observed: `local-agent-bench` @ 2026-12-06):
  - OpenCode contacts opencode.ai on runs and registry.npmjs.org on first run, so private mode can't promise zero outbound traffic out of the box.
  - Its own prompt and coding tools add ~9–11k tokens: ~16.5k tokens with the planning tools, against ~7k in a minimal harness with the same tools. Bielik minitron 7B nearly filled its 32k window with all tools and stalled past OpenCode's 300 s provider timeout; with the planning tools it still passed 0 of the 2 scenarios it ran.
  - Confirmation and success reporting are left to the model: a model wrote before the user confirmed, and another reported a reschedule as done when only a preview had run.
- **Why now**: private mode needs an agent whose privacy and safety are enforced in code, not by a third-party tool's configuration or a model's good behaviour.

### Proposed capability / user flow

- **Affected surfaces / packages**: `cli`, `libs/coach/*` (application, Ollama and vault adapters), `vault-mcp-server`, `docs`
- **Business logic delta**: A write proposed by the model in the built-in agent is applied only after the user confirms its preview in the CLI, and the CLI, not the model, reports what was written.

1. The user runs the planning command of the coach CLI.
2. The CLI starts the vault server as a local agent's server with the planning profile, and connects to Ollama on localhost.
3. The user plans in the terminal; the model reads the vault through the planning tools.
4. When the model proposes a write, the CLI gets the preview from the server, shows it, and asks the user.
5. On yes, the CLI executes it with the preview's versions and shows what the server actually wrote; on no, nothing is written.

### Scope & preserved behavior

- **FR-001** (`Change: new`): The coach CLI has a planning command that runs a planning conversation in the terminal with a local model through Ollama on localhost only, under the same host rule as Tier 1.
- **FR-002** (`Change: new`): The model cannot execute a write itself: every write it proposes is previewed by the CLI, shown to the user, and executed only after the user's yes, with the preview's versions.
- **FR-003** (`Change: new`): After each write the CLI reports the server's actual result; a model's claim that something was written is never shown as the outcome.
- **FR-004** (`Change: new`): The command uses the dedicated planning agent's definition and the server's planning profile.
- **FR-005** (`Change: new`): A session makes no network connection other than to Ollama on localhost.
- **FR-006** (`Change: new`): The command counts as a local agent, so it opens a private vault.
- **FR-007** (`Change: preserved`): Existing coach commands and the two coach tiers stay unchanged.
- **FR-008** (`Change: preserved`): OpenCode and other MCP clients remain a supported way to run private mode.
- **FR-009** (`Change: preserved`): `life-vault` tool names, parameters and the preview → versions → execute flow stay unchanged.
- **Constraints & NFRs**: confirmation and result reporting live in application code, not prompts _Source: DEC-AIC-0008 §Decision_; localhost-only model host _Source: DEC-AIC-0002 §Decision_; zero outbound connections, verifiable with a network trace.

### Non-goals

- Local climb, reading or filing agents (later issues, same pattern).
- A graphical interface.
- Cloud models in the built-in agent.

### Acceptance criteria / success criteria

- **Primary**: On the benchmark scenarios, the built-in agent with the chosen local model meets the vault-modes go/no-go bar (≥90% strict over 3 repetitions, zero writes before confirmation, zero false claims of a write) with zero outbound connections.
- **Secondary**: With the same model, the built-in agent uses a smaller first prompt and finishes scenarios faster than OpenCode.
- **Guardrail**: existing coach commands and their tests pass unchanged; Tier 1 and Tier 2 behave as before.

- [x] **US-01** (`FR-001`, `FR-005`): **Given** Ollama on localhost, **When** the user runs the planning command, **Then** a planning conversation starts and a network trace shows connections only to localhost.
- [x] **US-02** (`FR-001`): **Given** an Ollama host that isn't localhost in the config, **When** the user runs the planning command, **Then** it refuses to start, as Tier 1 does.
- [x] **US-03** (`FR-002`): **Given** the model proposes a write, **When** the user answers no, **Then** nothing is written.
- [x] **US-04** (`FR-002`, `FR-003`): **Given** the model proposes a write, **When** the user answers yes, **Then** the CLI executes it with the preview's versions and shows the lines the server actually wrote.
- [x] **US-05** (`FR-003`): **Given** the model claims a change was made without any write, **When** the turn ends, **Then** the CLI shows that nothing was written.
- [x] **US-06** (`FR-006`): **Given** a private vault, **When** the user runs the planning command, **Then** the vault opens.

### Mockups / references

- Benchmark: `local-agent-bench` results `2026-12-06-baseline-screen` and `2026-12-06-precheck-planning-profile`; the full benchmark compares the built-in agent with OpenCode on the same model.

## Open Questions

- [x] What is the command called (`coach plan` or another name)? — _Resolved: `coach plan` (top-level direct domain, matching `coach teach` and `coach progress`)._
- [x] Does the CLI host the vault server in-process or start it as a child process? — _Resolved: child process over stdio MCP (`serve --local-agent --profile planning`), matching `McpVault`._
- [x] Is a conversation kept between runs, or does each run start fresh? — _Resolved: each run starts fresh; the vault holds persistent state and local context stays small._
- [x] Does the agent support planning in Polish as well as English? — _Resolved: yes, both English and Polish are supported, honoring the user's language and `sparring.language`._
- [x] Which local model is the default, and does it share the coach's `ollama.model` setting or get its own? — _Resolved: shares `ollama.model` / `OLLAMA_MODEL` with an optional `planning.model` / `OLLAMA_PLAN_MODEL` override (no hardcoded default)._
