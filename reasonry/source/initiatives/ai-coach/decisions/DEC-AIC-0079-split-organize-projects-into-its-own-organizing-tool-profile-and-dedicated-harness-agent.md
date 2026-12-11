---
doc_type: decision
id: DEC-AIC-0079
title: "Split organize-projects into its own organizing tool profile and dedicated harness agent"
summary: "Adds a dedicated organizing profile to vault-mcp-server, removes filing and project-structuring tools from the planning profile, moves their tool notes to skills/organize-projects/tools.md, and ships a dedicated organize-projects agent for Antigravity and Claude Code."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-11
links: ["DEC-AIC-0001","DEC-AIC-0022","DEC-AIC-0058","DEC-AIC-0074","DEC-AIC-0078"]
tags: ["kind/decision","topic/planning-skills","topic/vault-mcp","topic/architecture"]
---

# DEC-AIC-0079: Split organize-projects into its own organizing tool profile and dedicated harness agent

## Context

In `apps/vault-mcp-server/src/mcp/profiles.ts`, `TOOL_PROFILES.planning` previously included `capture`, `file_note`, `create_workstream`, `harvest_workstream`, `archive_project`, and `init_vault` solely because `organize-projects` lived alongside period-planning skills (observed: `profiles.ts` @ 2026-12-11). Keeping `capture` and `file_note` in the `planning` toolbox caused smaller models to leave stray inbox notes during simple task-adding requests (observed: `#87` / `local-agent-bench` @ 2026-12-06). `DEC-AIC-0078` introduced generated dedicated agents in `.agents/agents/` and `.claude/agents/` with strict skill-tool membership tests.

## Decision

1. **Add the `organizing` profile to `apps/vault-mcp-server/src/mcp/profiles.ts`.** Expose only the 14 tools needed for project, workstream, and area structuring (`planning_overview`, `read_note`, `list_notes`, `search`, `capture`, `file_note`, `create_workstream`, `add_tasks`, `update_task`, `set_frontmatter`, `edit_note`, `harvest_workstream`, `archive_project`, `init_vault`).
2. **Keep the `planning` profile strictly filing-free.** Remove `capture`, `file_note`, `create_workstream`, `harvest_workstream`, `archive_project`, and `init_vault` from `TOOL_PROFILES.planning`, leaving the 13 pure planning tools.
3. **Move organizing tool notes out of `skills/vault-planning/tools.md`.** Place `create_workstream`, `capture` + `file_note`, `harvest_workstream`, and `archive_project` guidance in `skills/organize-projects/tools.md`, and route standalone task-note creation in `skills/add-task/SKILL.md` to `organize-projects` so no planning skill mentions removed tools.
4. **Ship the dedicated `organize-projects` agent.** Add `.agents/definitions/organize-projects.json` bound to `profile: "organizing"` and regenerate `.agents/agents/` and `.claude/agents/` via `npm run agents:sync`, extending `profiles.test.ts` and `agents.test.ts` to verify both profiles and agents.

## Consequences

- The `planning` agent and `--profile planning` server can no longer call `capture`, `file_note`, `create_workstream`, `harvest_workstream`, or `archive_project`, preventing stray inbox notes during period planning.
- Project, workstream, and area creation, structural audits, workstream harvesting (`DEC-AIC-0058`), and project archiving (`DEC-AIC-0022`) have their own dedicated `organize-projects` agent in Antigravity and Claude Code.
- `vault-mcp-server` without `--profile` continues exposing all 38 tools, and `skills/organize-projects/` continues working directly without the dedicated agent.

## Alternatives Considered

- **Keep organizing tools inside `TOOL_PROFILES.planning`.** Rejected: keeps `capture` and `file_note` reachable from period planning, reproducing the benchmark failure mode `#87` set out to eliminate.
- **Reuse `TOOL_PROFILES.filing` for `organize-projects`.** Rejected: `filing` lacks `planning_overview`, `create_workstream`, `harvest_workstream`, `add_tasks`, `update_task`, `set_frontmatter`, and `edit_note`, which `organize-projects` requires.
