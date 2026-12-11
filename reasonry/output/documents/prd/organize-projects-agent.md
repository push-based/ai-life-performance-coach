# PRD: Dedicated Organize-Projects Agent

- **Target Issue**: #105
- **Status**: shaped
- **Date**: 2026-12-11
- **Affected Packages**: `apps/vault-mcp-server`, `skills/` (`organize-projects`, `vault-planning`), `.agents/agents/`, `.claude/agents/`, `docs`
- **Related ADRs**: `DEC-AIC-0001`, `DEC-AIC-0022`, `DEC-AIC-0050`, `DEC-AIC-0058`, `DEC-AIC-0060`
- **Depends on**: #86 (server tool profiles), #104 (root & skills cleanup), #87 (dedicated planning agent pattern)

---

### Problem & motivation

- **Current system state**: `organize-projects` creates projects, workstreams, and areas, audits vault structure, harvests finished workstreams into Intermediate Packets (`DEC-AIC-0058`), and archives completed projects (`DEC-AIC-0022`). Because it calls `capture`, `file_note`, `create_workstream`, `harvest_workstream`, and `archive_project`, those tools currently sit inside `TOOL_PROFILES.planning` in `apps/vault-mcp-server/src/mcp/profiles.ts` (observed: `profiles.ts` @ 2026-12-11).
- **Who feels the pain & what is missing**: anyone planning with an AI agent — especially smaller/local models. Including `capture` and `file_note` in the planning toolbox caused models in benchmarks to leave stray notes during routine planning requests (observed: `#87` / `local-agent-bench` @ 2026-12-06). Removing those tools from the `planning` agent leaves `organize-projects` without a dedicated agent.
- **Why now**: #87 introduces the dedicated-agent pattern for Antigravity (`.agents/agents/`) and Claude Code (`.claude/agents/`). Splitting `organize-projects` into its own follow-up agent keeps the `planning` agent strictly filing-free while giving project/workstream/area structuring its own focused toolbox.

### Proposed capability / user flow

- **Affected surfaces / packages**: `vault-mcp-server`, `agent-skills`, `.agents/agents/`, `.claude/agents/`, `docs`
- **Business logic delta**: Infrastructure / UX / workflow only — no domain rule change (existing PARA folder rules, five-state workstream lifecycle, and archive rules stay unchanged).

1. The user opens Antigravity or Claude Code in the repository.
2. They ask to create a project, start a workstream, add an area, audit vault structure, harvest a finished workstream, or archive a completed project (or invoke the `organize-projects` agent by name).
3. Where the harness supports hand-off, the main agent routes vault-structure requests to the `organize-projects` agent while keeping routine day/week planning with the `planning` agent and coding requests with the main agent.
4. The `organize-projects` agent loads `organize-projects` and `vault-planning` and sees only the project-organizing toolbox (`planning_overview`, `read_note`, `list_notes`, `search`, `capture`, `file_note`, `create_workstream`, `add_tasks`, `update_task`, `set_frontmatter`, `edit_note`, `harvest_workstream`, `archive_project`).
5. It follows the existing preview → confirm → execute flow before writing to the vault.

### Scope & preserved behavior

- **FR-001** (`Change: new`): Add a dedicated `vault-mcp-server` tool profile for project organizing exposing only the tools `organize-projects` calls (`planning_overview`, `read_note`, `list_notes`, `search`, `capture`, `file_note`, `create_workstream`, `add_tasks`, `update_task`, `set_frontmatter`, `edit_note`, `harvest_workstream`, `archive_project`).
- **FR-002** (`Change: modified`): `TOOL_PROFILES.planning` currently includes `capture`, `file_note`, `create_workstream`, `harvest_workstream`, and `archive_project` → remove those project-structuring/filing tools from the `planning` profile so the `planning` agent cannot call them.
- **FR-003** (`Change: new`): Define a thin `organize-projects` agent (purpose, skills `organize-projects` + `vault-planning`, tool profile) using the exact single-definition + Antigravity (`.agents/agents/`) and Claude Code (`.claude/agents/`) pattern established by #87, with no personal paths in committed files.
- **FR-004** (`Change: new`): Scope the `organize-projects` agent description strictly to vault project/workstream/area structuring and harvesting, with clear examples so coding requests stay with the main agent and period planning stays with the `planning` agent.
- **FR-005** (`Change: new`): Extend #87's tool-membership check so CI fails if `organize-projects` references any tool missing from its server profile, or if any planning skill references a tool removed from `planning`.
- **FR-006** (`Change: preserved`): `organize-projects` stays one canonical copy in `skills/organize-projects/` and continues to work directly without the agent _Source: DEC-AIC-0050 §Decision_ (decision, draft).
- **FR-007** (`Change: preserved`): Workstream five-state lifecycle (`draft`, `ready`, `in-progress`, `finished`, `migrated`), Intermediate Packet harvesting, project archiving knowledge-note prompt, and preview → versions → execute semantics stay unchanged _Source: DEC-AIC-0022 §Decision_, _Source: DEC-AIC-0058 §Decision_ (decision, draft).
- **FR-008** (`Change: preserved`): Private-vault local-marker enforcement and general coding sessions in Antigravity and Claude Code stay unaffected.
- **Constraints & NFRs**: No personal vault paths in committed agent files _Source: DEC-AIC-0050 §Decision_ (decision, draft); docs follow documentation homes _Source: DEC-AIC-0060 §Decision_; shipping records the profile/agent split in `reasonry/` _Source: DEC-AIC-0001 §Decision_.

### Non-goals

- Supporting harnesses beyond Antigravity (`.agents/`) and Claude Code (`.claude/`).
- Changing PARA folder structure, workstream lifecycle states, or `harvest_workstream` / `archive_project` behavior.
- Climb, reading, or general inbox-filing agents (separate future issues).
- Per-agent model selection.

### Acceptance criteria / success criteria

- **Primary**: In both Antigravity and Claude Code, a project/workstream/area structuring or harvesting request reaches the `organize-projects` agent with only its profile's tools, while the `planning` agent no longer sees `capture`, `file_note`, `create_workstream`, `harvest_workstream`, or `archive_project`.
- **Secondary**: Period planning sessions in the `planning` agent cannot accidentally create stray inbox notes via `capture`/`file_note`.
- **Guardrail**: `skills/organize-projects/` still works directly without the agent; `vault-mcp-server` without `--profile` still exposes all tools; existing tests, lint, docs build, and `npm run kb:check` pass.

- [ ] **US-01** (`FR-001`): **Given** `vault-mcp-server` started with the organize-projects profile, **When** an agent lists tools, **Then** it sees only the project-organizing tool subset and every tool `organize-projects` calls is present.
- [ ] **US-02** (`FR-002`): **Given** `vault-mcp-server` started with `--profile planning`, **When** the `planning` agent lists tools, **Then** `capture`, `file_note`, `create_workstream`, `harvest_workstream`, and `archive_project` are absent.
- [ ] **US-03** (`FR-003`): **Given** the `organize-projects` agent definition, **When** harness files are generated/checked, **Then** both `.agents/agents/` and `.claude/agents/` contain up-to-date agent files with no personal paths.
- [ ] **US-04** (`FR-004`): **Given** a harness with hand-off, **When** the user says "start a workstream for Meetups 2027", **Then** the `organize-projects` agent handles it; **When** they say "plan my week", **Then** the `planning` agent handles it; **When** they say "create a new Nx library", **Then** the main agent handles it.
- [ ] **US-05** (`FR-005`): **Given** a skill referencing a tool outside its agent's profile, **When** the CI check runs, **Then** it fails and names the skill and tool.
- [ ] **US-06** (`FR-006`, `FR-007`, `FR-008`): **Given** a general session without the agent or `vault-mcp-server` without `--profile`, **When** the user runs `organize-projects` or codes in the repo, **Then** existing behavior is unchanged.

### Mockups / references

- Depends on #86, #104, and #87 (`reasonry/output/documents/prd/dedicated-planning-agent.md`).

## Open Questions

- [ ] What should the `--profile` CLI value be named in `vault-mcp-server` (`organizing`, `projects`, or `organize-projects`)? — _Needed before: implementation_
- [ ] Should `init_vault` belong to the `organize-projects` profile, stay only in `filing` / unprofiled mode, or both? — _Needed before: implementation_
- [ ] Should `organize-projects` also handle hand-off from `planning` when a planning session discovers a task with no owner project/workstream/area? — _Needed before: implementation_
