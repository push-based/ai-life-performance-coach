---
type: guide
title: "Vault MCP & Multi-Agent Planning Skills"
description: "Synthesizes the Obsidian PARA planning model, preview-with-versions write safety, habits, missed vs. cancelled tasks, and shared multi-agent skill distribution."
sources:
  - id: DEC-AIC-0030
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0030-plan-the-vault-with-the-full-set-of-vault-planning-tools.md
  - id: DEC-AIC-0031
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0031-plan-habits-as-definitions-checked-off-per-day-never-carried-over.md
  - id: DEC-AIC-0035
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0035-keep-day-plans-in-a-folder-per-month.md
  - id: DEC-AIC-0036
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0036-fix-ticked-tasks-with-update-task-and-place-tasks-by-heading-path.md
  - id: DEC-AIC-0050
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0050-keep-the-planning-skills-in-agentsskills-for-every-agent.md
  - id: DEC-AIC-0055
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0055-distinguish-missed-tasks-from-cancelled-tasks-with-missed-and-an-indented-reason-line.md
  - id: DEC-KI-0062
    resource: ../../source/initiatives/vault/decisions/DEC-KI-0062-plan-months-weeks-and-days-in-the-vault-against-projects-workstreams-and-areas-and-harvest-intermediate-packets-when-a-workstream-is-finalized.md
  - id: DEC-KI-0064
    resource: ../../source/initiatives/vault/decisions/DEC-KI-0064-edit-planned-tasks-goals-and-project-notes-in-place-with-vault-tools-checked-against-the-preview-across-calls.md
generated:
  at: "2026-12-05T17:20:00+01:00"
  by: reasonry-synthesis
---

# Vault MCP & Multi-Agent Planning Skills

## Planning Model & File Layout

Vault planning operates over Obsidian PARA notes (`1.Projects/`, `2.Areas/`, `3.Resources/`, `Plans/`) with upward-chaining outcome goals and size-weighted tasks (`#S` = 1, `#M` = 3, `#L` = 8) (`DEC-KI-0062`).

- **Daily plans**: Organized in monthly subfolders at `Plans/Daily/<year>/<MM>-<Month>/YYYY-MM-DD.md` (`DEC-AIC-0035`).
- **Habits**: Stored as recurring definitions under `## Habits` via `add_habits`, checked off per day plan, and never carried over when missed (`DEC-AIC-0031`).
- **Missed vs. cancelled tasks**: Missed tasks carry `[-]` + `#missed` + optional indented `- missed: <reason>` bullet, kept distinct from intentionally cancelled tasks (`DEC-AIC-0055`).
- **Closed tasks & nested headings**: Closed tasks are edited via `update_task` with `include_closed: true`, and new tasks target nested sections by heading path (`DEC-AIC-0036`).

## Preview-With-Versions Write Safety

Every mutating vault MCP tool (`plan_period`, `plan_days`, `add_tasks`, `update_task`, `add_habits`, `roll_over`, `set_frontmatter`, `edit_note`, `create_workstream`, `harvest_workstream`) previews first by default and returns note `versions` hashes (`DEC-AIC-0030`, `DEC-KI-0064`). Executing passes those `versions` back so concurrent edits in Obsidian are never silently overwritten.

## Multi-Agent Skill Distribution

All skills live once in `.agents/skills/<skill>/` following the Agent Skills format and are symlinked via relative paths (`../../.agents/skills/<skill>`) into `.claude/skills/`, `.codex/skills/`, `.cursor/skills/`, `.gemini/skills/`, and `.opencode/skills/` (`DEC-AIC-0050`).
