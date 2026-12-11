# PRD: A Dedicated Planning Agent for Every Agent Harness

- **Target Issue**: #87
- **Status**: shaped
- **Date**: 2026-12-06
- **Affected Packages**: `.agents/` (agent definition and vault skills), generated harness agent files (Claude Code, Antigravity, Gemini CLI, Cursor, then OpenCode, Codex and Copilot as verified), `docs`
- **Related ADRs**: `DEC-AIC-0050`, `DEC-AIC-0060`
- **Depends on**: #86 (server tool profiles, privacy modes)

---

### Problem & motivation

- **Current system state**: vault skills run inside whatever general agent the user has open, with every `life-vault` tool (38) and that agent's own coding tools and instructions in the same context. The skills live once in `.agents/skills/` and are agent-neutral _Source: DEC-AIC-0050 §Decision_ (decision, draft). Nothing defines an agent whose only job is planning.
- **Who feels the pain & what is missing**: anyone who plans with an AI agent. A general agent carries tools and instructions planning never uses. In the baseline benchmark a model wandered into filing tools (`capture`, `file_note`) during a simple add-task request and left a stray note; with only the planning tools, the same model (gemma4 e4b) passed 5 of 6 scenarios instead of 4, with no writes before confirmation (observed: `local-agent-bench` `2026-12-06-baseline-screen`, `2026-12-06-precheck-planning-profile`).
- **Why now**: the server tool profiles from the vault-modes feature give each kind of session its own toolbox; a dedicated agent is how a user actually picks that toolbox in their harness. Planning comes first; climb, reading and filing agents follow the same pattern.

### Proposed capability / user flow

- **Affected surfaces / packages**: `agent-skills`, harness agent files, `docs`
- **Business logic delta**: Infrastructure / UX / workflow only — no domain rule change.

1. The user opens a supported agent harness in the repository.
2. They ask for vault planning ("plan my week"). Where the harness supports hand-off, the main agent passes it to the planning agent; the user can also invoke it by name.
3. The planning agent uses the vault-planning skills and, where the harness allows, sees only the planning tools.
4. It plans as the skills describe today: read, preview, confirm, execute.
5. A coding request ("plan the refactor") stays with the main agent.

### Scope & preserved behavior

- **FR-001** (`Change: new`): The repository holds one thin definition of the planning agent: its purpose, the vault skills it uses, and the tool profile it binds to. All planning rules stay in the skills.
  - _Challenge outcome: narrowed to a thin agent so rules never exist twice._
- **FR-002** (`Change: new`): From that definition, each supported harness gets its own agent file in the place and format that harness reads. v1 covers the harnesses whose agent format is verified at implementation time (so far Claude Code, Antigravity and Gemini CLI; Cursor reportedly); OpenCode, Codex and Copilot are added as each is verified.
  - _Challenge outcome: narrowed to verified harnesses first; all seven stay the goal._
- **FR-003** (`Change: new`): The generated agent files are committed, and a check fails when one differs from what the single definition produces.
  - _Challenge outcome: kept; files work right after cloning._
- **FR-004** (`Change: new`): The planning agent sees only the planning tools wherever the harness can enforce it (per-agent MCP server with the planning profile, or per-agent tool restriction). The docs list per harness whether the toolbox is enforced.
  - _Challenge outcome: narrowed to best effort, documented per harness._
- **FR-005** (`Change: new`): The planning agent uses the `life-vault` server the user registered, so it works in both vault modes: in private mode the user's own registration carries the vault path and the local marker. The agent file names the server and the profile only, never a path.
  - _Challenge outcome: narrowed to the user's registered server, keeping personal paths out of git._
- **FR-006** (`Change: new`): Where the harness supports hand-off, vault planning goes to the planning agent; the planning agent's description names vault planning only (days, weeks, months, goals, tasks in the life vault), with examples, so coding requests don't route to it.
  - _Challenge outcome: hand-off preferred; narrow description added from the FR-008 challenge._
- **FR-007** (`Change: new`): A check fails when a skill the planning agent uses names a tool that is not in the planning agent's toolbox.
  - _Challenge outcome: added from the FR-007 challenge (the tool guide names filing tools)._
- **FR-008** (`Change: preserved`): The vault skills stay one copy in `.agents/skills/` and still work without the agent.
- **FR-009** (`Change: preserved`): `life-vault` tool names, parameters and the preview → versions → execute flow stay unchanged.
- **FR-010** (`Change: preserved`): Coding in any harness is unaffected.
- **Constraints & NFRs**: harness agent files carry no personal paths _Source: DEC-AIC-0050 §Decision_ (decision, draft); docs follow the documentation homes _Source: DEC-AIC-0060 §Decision_; shipping this adds a decision record for agent definitions _Source: DEC-AIC-0001 §Decision_.

### Non-goals

- Climb, reading and filing agents (later issues, same pattern).
- Harnesses without custom-agent support get no agent file; the docs say so.
- Choosing a model per agent.
- Enforcing the toolbox in harnesses that offer no way to restrict tools.

### Acceptance criteria / success criteria

- **Primary**: In each v1 harness, a vault-planning request reaches the planning agent, which runs the session with the vault-planning skills and, where the harness can enforce it, only the planning tools.
- **Secondary**: On the benchmark, the planning agent scores at least as well as the same model running the skills in a general agent with all tools.
- **Guardrail**: the vault skills work unchanged without the agent; existing tests and lint pass; coding requests in every harness stay with the main agent.

- [ ] **US-01** (`FR-001`, `FR-002`): **Given** the single planning-agent definition, **When** the harness files are generated, **Then** each v1 harness has a planning agent file in its own place and format, with no personal path in it.
- [ ] **US-02** (`FR-003`): **Given** a harness agent file edited by hand, **When** the check runs, **Then** it fails and names the file.
- [ ] **US-03** (`FR-004`): **Given** the planning agent in a harness that can enforce the toolbox, **When** it lists its tools, **Then** only the planning tools are there; **and** the docs say for every v1 harness whether the toolbox is enforced.
- [ ] **US-04** (`FR-005`): **Given** a private vault whose `life-vault` registration carries the local marker, **When** the planning agent starts in a local harness, **Then** the server starts; **and** in a cloud harness without the marker it is refused.
- [ ] **US-05** (`FR-006`): **Given** a harness with hand-off, **When** the user asks "plan my week", **Then** the planning agent handles it; **When** the user asks "plan the refactor of this module", **Then** the main agent handles it.
- [ ] **US-06** (`FR-007`): **Given** a planning skill that names a tool outside the planning toolbox, **When** the check runs, **Then** it fails and names the skill and the tool.
- [ ] **US-07** (`FR-008`, `FR-010`): **Given** a general coding session, **When** the user plans with the skills directly or codes, **Then** both work as before.

### Mockups / references

- Agent definition formats (checked 2026-12-06): Claude Code, Gemini CLI and Antigravity use Markdown files with YAML frontmatter; Antigravity requires `name` and `description` and can attach MCP servers per subagent; Cursor's format is reported as nearly identical to Claude Code's (article, not official docs).
- Benchmark: `local-agent-bench` results `2026-12-06-baseline-screen` and `2026-12-06-precheck-planning-profile`.

## Open Questions

- [ ] What are the exact agent file formats and locations for OpenCode, Codex and Copilot, and do they support custom agents at all? — _Needed before: adding each harness_
- [ ] Which v1 harnesses let an agent start its own MCP server with a profile, which only restrict tools, and which support hand-off? — _Needed before: implementation_
- [ ] Where does the single definition live, and is generation an Nx target? — _Needed before: implementation_
- [ ] Does the planning agent use `organize-projects`, whose tools (`capture`, `file_note`, `harvest_workstream`) are filing tools? Either the planning profile includes them or the skill moves to the filing agent. — _Needed before: implementation_
