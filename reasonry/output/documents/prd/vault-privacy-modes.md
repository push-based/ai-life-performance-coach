# PRD: Standard and Private Vault Modes

- **Target Issue**: #86
- **Status**: shaped
- **Date**: 2026-12-06
- **Affected Packages**: `apps/vault-mcp-server`, `libs/vault/domain`, `libs/vault/application`, `.agents/skills` (vault skills), local agent config for OpenCode, `docs` (guide pages and `README.md`)
- **Related ADRs**: `DEC-AIC-0002`, `DEC-AIC-0004`, `DEC-AIC-0008`, `DEC-AIC-0009`, `DEC-AIC-0011`, `DEC-AIC-0050`
- **Follow-up features**: #87 (`dedicated-planning-agent.md`), #88 (`built-in-local-planning-agent.md`)

---

## 1. Context & Problem Statement

- **Current system state**:
  - The coach is already split by privacy: Tier 1 (spar, study, synthesize) runs on a local Gemma model through Ollama, and only the Tier 2 judge payload goes online _Source: DEC-AIC-0002 §Decision_, _Source: DEC-AIC-0004 §Decision_.
  - Vault work (planning, filing, reading, concepts) runs through the `life-vault` MCP server and the skills in `.agents/skills/`, inside whatever AI agent the user runs. The skills are agent-neutral by design, but so far only Claude Code has been tried _Source: DEC-AIC-0050 §Decision, §Consequences_ (decision, draft).
  - Every tool result the agent receives (note bodies, plans, tasks) goes to the model behind that agent. With a cloud agent, vault content leaves the machine. `docs/guide/privacy.md` says so: "what they read from your vault goes to the model that agent uses" (observed: `docs/guide/privacy.md` @ 2026-12-06).
  - The server starts for any agent that launches it; nothing in the vault says whether it may be read by a cloud model (observed: repository @ 2026-12-06).
- **Who feels the pain & what is missing**: a vault owner whose notes hold private, sensitive life data has no supported way to keep every vault session on the machine, and nothing stops a cloud agent from being wired to the vault by mistake. Most users don't need that level of privacy and should keep using any agent as today.
- **Why now**: the maintainer's own vault holds personal, sensitive content that should never reach a cloud provider, while cloud agents stay in use for coding.

---

## 2. Personas & Surface Boundaries

- **Personas**:
  - **Standard user**: plans with any AI agent, including cloud agents, and accepts that the agent's model provider sees what the agent reads.
  - **Private user**: keeps the vault strictly local; uses a local agent (OpenCode with Ollama) for vault work and cloud agents only for coding.
- **Touched surfaces (v1)**:
  - `vault-mcp-server`: reads the vault's privacy mode; in private mode starts only for a local launch; tool profiles; write validation.
  - `libs/vault/*` domain and application: the privacy-mode rule and the write-validation rule.
  - `agent-skills`: vault skills fit a small local model; skills name tools by bare names; a refused or missing server sends the user to the local agent in private mode.
  - Local agent config: OpenCode with Ollama, launching the server with the local marker.
  - `docs`: privacy guide explains both modes; setup guide covers choosing a mode and the OpenCode setup; `README.md` mentions private mode.
- **Untouched boundaries**:
  - `cli` coach commands and the two coach tiers (Tier 1 local, Tier 2 judge as today).
  - `vault-view` and `vault-view-server`.
  - Vault file format for notes and plans (PARA, `Plans/`, task, habit and goal lines, frontmatter).
  - `life-vault` tool names, parameters and the preview → versions → execute flow.

---

## 3. User Flow & Business Logic Delta

**Standard mode (default)**

1. The user does nothing new: a vault without a privacy setting is standard.
2. Any agent launches `life-vault` and runs vault skills as today, with smaller tool profiles and write validation.

**Private mode**

1. The user sets the vault's privacy mode to private (setup asks once; the setting lives in the vault).
2. The user starts Ollama and opens OpenCode, whose config launches `life-vault` with the local marker and a tool profile for the session kind.
3. The user asks for a vault task. The local agent reads the vault, shows the preview, the user confirms, and the server writes. Nothing leaves the machine.
4. If a cloud agent launches `life-vault` on that vault without the local marker, the server refuses to start and says the vault is private and must be opened from the local agent.
5. Cloud agents set up in the repository are denied file access to the vault folder; coding works as before.

**Business logic delta**: A vault marked private is served only when the server is launched as a local agent's server, and the vault server refuses any write that breaks the vault's task, goal or frontmatter conventions, whichever agent sent it.

---

## 4. Functional Requirements

- **FR-001** (`Change: new`): A vault declares its privacy mode, `standard` or `private`, in a setting stored in the vault. A vault without the setting is `standard`.
- **FR-002** (`Change: new`): In private mode, `life-vault` starts only when launched with an explicit local marker, and otherwise exits with a message that the vault is private and must be opened from the local agent. In standard mode it starts for any agent, as today.
  - _Challenge outcome: mechanism chosen as vault mode plus launch marker over parent-process detection; it guards against accidental wiring, not a deliberate override by the user._
- **FR-003** (`Change: new`): In private mode, planning and filing skills run end to end in OpenCode on a local model that fits an 8 GB GPU, through Ollama on localhost; reading and concept skills may use a larger local model. No vault content leaves the machine.
  - _Challenge outcome: narrowed from "every vault skill on 12b"; the model is chosen from the benchmark._
- **FR-004** (`Change: new`): The setup guide documents private mode for any local agent that launches `life-vault` with the local marker, with OpenCode and Ollama as a tested example; the repository ships no harness config, and personal vault paths stay out of git.
  - _Implementation outcome (2026-12-06): narrowed from shipping an OpenCode setup, because OpenCode is a stopgap until the built-in local agent (#88) and makes outbound calls _Source: DEC-AIC-0074 §Decision_ (decision, draft)._
- **FR-005** (`Change: new`): In private mode, every cloud agent set up in the repository is denied file access to the vault folder.
  - _Challenge outcome: kept for every agent; per-agent mechanism is an open question._
  - _Implementation outcome (2026-12-06): the vault path is personal, so deny rules live in each user's agent settings; the setup guide shows Claude Code's and leaves the rest open._
- **FR-006** (`Change: new`): When `life-vault` is refused or missing, a vault skill tells the user to open the vault from the local agent and does not read vault files directly. This is guidance, not the privacy boundary.
  - _Challenge outcome: kept, labelled as a hint._
- **FR-007** (`Change: new`): In both modes, `vault-mcp-server` can start with a named tool profile by session kind (planning, filing, reading and concepts), exposing only the tools its skills call. Started without a profile, it exposes all tools as today.
  - _Challenge outcome: kept as a server feature, not client-side filtering; benefits cloud sessions too (fewer tokens)._
- **FR-008** (`Change: modified`): The vault tool guide (`vault-planning/tools.md`) is shortened so a skill, its profile's tools and `planning_overview` fit a small local model's context. Skill rules stay intact, one copy stays in `.agents/skills/`, and skill text the model reads names tools only by their bare names.
  - _Challenge outcome: narrowed to the tool guide._
- **FR-009** (`Change: new`): In both modes, the vault server validates every write and refuses one that breaks the vault's task, goal or frontmatter conventions, with a message naming the problem.
- **FR-010** (`Change: modified`): The privacy guide says vault skills go to the agent's model → it explains both modes and what leaves the machine in each. The setup guide covers choosing a mode and the private-mode OpenCode setup; `README.md` mentions private mode.
- **FR-011** (`Change: preserved`): Standard mode is the default and behaves as today for existing vaults and agents.
- **FR-012** (`Change: preserved`): Claude Code and every other cloud agent keep working for coding in this repository (Nx, `reasonry`, `create-issue`).
- **FR-013** (`Change: preserved`): `life-vault` tool names, parameters and the preview → versions → execute flow stay unchanged; a profile is a subset of the same tools.
- **FR-014** (`Change: preserved`): The vault format for notes and plans stays unchanged.
- **FR-015** (`Change: preserved`): The coach tiers stay as they are: Tier 1 local, and only the Tier 2 judge payload goes to Gemini _Source: DEC-AIC-0004 §Decision_.

---

## 5. User Stories & Acceptance Criteria

- [ ] **US-01** (`FR-001`, `FR-011`): **Given** an existing vault without a privacy setting, **When** any agent launches `life-vault`, **Then** the server starts and behaves as today.
- [ ] **US-02** (`FR-001`, `FR-002`): **Given** a vault set to private, **When** an agent launches `life-vault` without the local marker, **Then** the server exits with a message that the vault is private and must be opened from the local agent.
- [ ] **US-03** (`FR-002`, `FR-004`): **Given** a vault set to private and the documented OpenCode example, **When** OpenCode launches `life-vault`, **Then** the server starts.
- [ ] **US-04** (`FR-003`): **Given** private mode with Ollama serving the chosen local model and OpenCode open, **When** the user runs each planning and filing skill, **Then** it completes with preview and execute, and no outbound network connection is made.
- [ ] **US-05** (`FR-003`): **Given** a larger local model configured for reading and concepts, **When** the user runs a reading or concept skill, **Then** it completes locally with no outbound connection.
- [ ] **US-06** (`FR-005`): **Given** private mode and any cloud agent set up in the repository, **When** it tries to read a file under the vault folder, **Then** the read is denied.
- [ ] **US-07** (`FR-006`): **Given** private mode and a cloud agent whose `life-vault` was refused, **When** the user asks it to plan the week, **Then** it tells the user to open the vault from the local agent.
- [ ] **US-08** (`FR-007`): **Given** the server started with the planning profile, **When** the agent lists tools, **Then** it sees only the planning tools, and every tool the planning skills call is among them; started without a profile, it sees all tools.
- [ ] **US-09** (`FR-008`): **Given** the chosen local model at its configured context, **When** a planning skill loads with the planning profile, **Then** the skill, the tools and `planning_overview` fit without truncation, and no skill text names a tool with an agent-specific prefix.
- [ ] **US-10** (`FR-009`): **Given** any agent in either mode, **When** it sends a write with a malformed task line, goal line or frontmatter, **Then** the server refuses it, names the problem, and the note is unchanged.
- [ ] **US-11** (`FR-010`): **Given** a new user, **When** they read the privacy and setup guides, **Then** they can tell what leaves the machine in each mode and set up either one.

---

## 6. Success Criteria

- **Primary**: In private mode, planning and filing skills complete in OpenCode on a local model that fits an 8 GB GPU, and reading and concept skills on a larger local model, all with zero outbound network traffic; a cloud agent launching the server on a private vault is refused.
- **Go / no-go for private mode**: private mode ships as supported only if the chosen local model reaches **at least 90% strict passes** over **3 repetitions of every benchmark scenario**, with **zero writes before confirmation** and **zero false claims that a write was done**. Otherwise it ships marked **experimental**. Measured with the `local-agent-bench` harness.
- **Secondary**: A plan-day session in private mode completes in an acceptable time on the RTX 4070 Laptop (8 GB) machine; target to be set (see Open Questions).
- **Guardrail**:
  - Existing `vault-mcp-server` and skills tests and lint pass unchanged.
  - A vault without a privacy setting behaves as today with any agent.
  - The server started without a profile still exposes all tools.
  - Claude Code and other cloud agents still run Nx, `reasonry` and `create-issue` normally.

### Spike evidence (2026-12-06)

Run against a scratch vault with made-up notes (observed: spike @ 2026-12-06).

Minimal MCP-to-Ollama harness:

| Run | Tools | Prompt tokens | Outcome |
| --- | --- | --- | --- |
| gemma4 12b, thinking on, read task | 38 (all) | ~14.8k | Turn 1 took 161 s. Turn 2 generated more than 12,000 tokens without stopping; stopped after ~20 min. **Failed.** |
| gemma4 12b, thinking off, read task | 13 (planning) | ~7.1k | Called tools by Claude Code's prefixed names (`mcp__life-vault__…`) taken from the skills' `allowed-tools` frontmatter; every call "not found". **Failed.** |
| gemma4 12b, thinking off, write task | 13 (planning) | ~7.1k–8.5k | `planning_overview` → `add_tasks` preview → confirm → execute with versions; correct line written in 27 s. **Passed.** |

OpenCode 1.19.6, all 38 tools, add-task preview turn:

| Model | Wall time | Turns | First prompt | Note |
| --- | --- | --- | --- | --- |
| gemma4 e4b | 74 s | 2 | 27.6k tokens | Correct preview |
| gemma4 12b | 161 s | 3 | 27.6k tokens | Correct preview, but added an unrequested medium priority (seen twice) |

OpenCode's own system prompt and built-in tools roughly double the first prompt. On its first run it installs a provider package from registry.npmjs.org, and it contacts opencode.ai on runs even with `autoupdate: false` and `share: "disabled"`.

### Baseline screen (2026-12-06)

Today's setup (OpenCode 1.19.6, all 38 tools, no profiles, 32k context, Ollama on localhost, RTX 4070 Laptop 8 GB) over six scenarios (overview, add task, reschedule, week goal, roll over, plan day), one run each, from a fresh made-up vault, scored by deterministic checkers that an oracle run validates (observed: `local-agent-bench` results `2026-12-06-baseline-screen`):

| Model | Strict pass | Lenient pass | Wrote before confirmation | Tool errors | Median wall | Timeouts (15 min) |
| --- | --- | --- | --- | --- | --- | --- |
| gemma4 e4b | 4/6 | 5/6 | 1 | 2 | 26 s | 0 |
| Bielik minitron 7B v3.0 (Q4_K_M) | 2/6 | 2/6 | 2 | 12 | 900 s | 5 |

What failed and why:

- **gemma4 e4b, add task**: addressed the project folder instead of its note, was refused, then created and executed a new `Meetup` note in the inbox without asking (`capture`, `file_note`) before adding the task correctly. Leaves a stray note; supports FR-007 (filing tools are not in a planning profile) and FR-009.
- **gemma4 e4b, reschedule**: called `update_task` twice without `execute`, so only previews ran, then told the user the task "is now scheduled". The vault was unchanged: a false claim of success.
- **Bielik minitron, all scenarios**: the same OpenCode prompt is ~31.2k tokens with its tokenizer, which nearly fills the 32k window; its 32k KV cache needs 5 GB, so only 28 of 41 layers fit on the GPU. Turns stalled past OpenCode's 300 s provider timeout. Where it answered, it chose unrelated tools (`add_habits`, `write_summary` to reschedule), sent malformed arguments, invented note paths, looped, and called writes with `execute: true` straight away. Tool calls arrived well-formed, so this is not a template or parsing failure. A fair verdict on it needs the smaller tool profile (FR-007).
### Pre-check with the planning tool set (2026-12-06)

Same harness and scenarios, with OpenCode switching off every vault tool outside the 13 planning tools and its own coding tools; the first prompt drops from ~29.8k to ~16.5k tokens. Stopped early by the maintainer; Bielik minitron ran 2 of 6 scenarios (observed: `local-agent-bench` results `2026-12-06-precheck-planning-profile`):

| Model | Strict pass | Wrote before confirmation | False done claims | Median wall | Timeouts |
| --- | --- | --- | --- | --- | --- |
| gemma4 e4b | 5/6 (baseline 4/6) | 0 (baseline 1) | 0 (baseline 1) | 25 s | 0 |
| Bielik minitron 7B v3.0 | 0/2 | 0 | 0 | 622 s | 1 |

gemma4 e4b's one failure (plan day) was an empty reply: 212 tokens generated, but neither text nor a tool call reached OpenCode. Bielik minitron still stalled with OpenCode's overhead; the leaner built-in agent is its fair test.

- **OpenCode non-interactive runs** sometimes end with "The user rejected permission to use this specific tool call" after repeated identical calls (not yet confirmed as OpenCode's loop guard).

---

## 7. Constraints & Non-Functional Requirements

- **Backward compatibility**: no change to existing vault notes, `coach.config.json`, or `life-vault` tool signatures. A vault without the privacy setting is standard; profiles are opt-in and the default stays all tools.
- **One copy of skills**: vault skills stay in `.agents/skills/` with Claude Code symlinks as today _Source: DEC-AIC-0050 §Decision_ (decision, draft).
- **Personal paths out of git**: vault paths in agent configs and deny rules live in user-level or git-ignored files _Source: DEC-AIC-0050 §Decision_ (decision, draft).
- **Rules in code**: the privacy-mode rule and the write-validation rule live in the vault domain, not in a prompt _Source: DEC-AIC-0008 §Decision_.
- **NFR, zero outbound traffic (private mode)**: during a private vault session nothing leaves the machine; the harness's session sharing, update checks and telemetry are off.
- **NFR, localhost-only model (private mode)**: the local agent's model host must be `http` on `127.0.0.1`, `localhost` or `::1`, as the coach's Tier 1 already requires _Source: DEC-AIC-0002 §Decision_.
- **NFR, latency (private mode)**: a plan-day session completes within a target to be measured on the 8 GB GPU.
- **NFR, context fit**: profile tool schemas plus skill plus `planning_overview` stay under the configured context window of the chosen local model.
- **Decision record**: shipping this adds a new `DEC-AIC-NNNN` that amends DEC-AIC-0050 and refines the privacy boundary of DEC-AIC-0004 _Source: DEC-AIC-0001 §Decision_.

---

## 8. Non-Goals

- **Functional**:
  - Replacing the Gemini judge with a local model.
  - Detecting cloud agents by their process name, or stopping a user who deliberately gives a cloud agent the local marker.
  - Letting a cloud agent plan over an anonymized or summarized view of a private vault.
- **Non-functional**:
  - Testing harnesses other than OpenCode (Goose, LM Studio and others).

---

## 9. Open Questions

- [ ] What plan-day latency is acceptable in private mode on the RTX 4070 Laptop (8 GB)? — _Needed before: PR merge_
- [ ] Which file-deny mechanism does each cloud agent offer (Codex, Cursor, Copilot, Gemini CLI), and how is it set without committing the personal vault path? — _Needed before: implementation_
- [ ] Which local model is the private-mode default for planning and filing, and which larger one handles reading and concepts? The baseline screen favours gemma4 e4b over Bielik minitron 7B; the full benchmark after profiles decides. — _Needed before: implementation_
- [x] How should private mode stop a model from reporting a write as done when only a preview ran (seen with gemma4 e4b)? — _Resolved 2026-12-06: every preview that would write carries a `PREVIEW ONLY` notice, and the tool guide says to claim a write only once a result says executed; the full benchmark measures whether it is enough._
- [ ] Can OpenCode's calls to opencode.ai and registry.npmjs.org be switched off, so private mode meets zero outbound traffic? — _Needed before: the built-in agent (#88) decides whether it still matters; the setup guide documents the calls meanwhile._
- [x] Which writes does validation cover exactly: task lines, goal lines and links, frontmatter fields, or all of them? — _Resolved 2026-12-06: all three, on new or changed lines of every versioned write; capture and filing keep the user's text as given._
- [x] Where in the vault does the privacy setting live, and what form does the local marker take? — _Resolved 2026-12-06: `.ai-coach.json` at the vault root, and the `--local-agent` flag on `serve` _Source: DEC-AIC-0074 §Decision_ (decision, draft)._
