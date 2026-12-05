---
type: architecture
title: "Vault Planning Model, Habits & Preview-With-Versions Safety"
description: "Synthesizes the vault server planning contract: projects/workstreams/areas, Intermediate Packets, read-only plans view, habits, task addressing, and version-checked writes."
sources:
  - id: DEC-KI-0062
    resource: ../../source/initiatives/vault/decisions/DEC-KI-0062-plan-months-weeks-and-days-in-the-vault-against-projects-workstreams-and-areas-and-harvest-intermediate-packets-when-a-workstream-is-finalized.md
  - id: DEC-KI-0063
    resource: ../../source/initiatives/vault/decisions/DEC-KI-0063-show-plans-on-a-separate-read-only-plans-page-beside-the-vault-graph-with-a-goal-cascade-and-an-effort-timeline.md
  - id: DEC-KI-0064
    resource: ../../source/initiatives/vault/decisions/DEC-KI-0064-edit-planned-tasks-goals-and-project-notes-in-place-with-vault-tools-checked-against-the-preview-across-calls.md
  - id: DEC-KI-0065
    resource: ../../source/initiatives/vault/decisions/DEC-KI-0065-define-habits-apart-from-tasks-and-check-them-off-in-each-day-plan-so-a-missed-day-never-carries-over.md
  - id: DEC-KI-0066
    resource: ../../source/initiatives/vault/decisions/DEC-KI-0066-reach-done-and-cancelled-tasks-with-updatetask-keep-task-lines-out-of-editnote-and-number-preview-lines-as-the-task-addresses-do.md
  - id: DEC-KI-0067
    resource: ../../source/initiatives/vault/decisions/DEC-KI-0067-group-day-plans-into-a-folder-per-month.md
  - id: DEC-KI-0072
    resource: ../../source/initiatives/vault/decisions/DEC-KI-0072-group-the-tasks-in-a-plans-queries-by-project-then-by-workstream-or-area.md
generated:
  at: "2026-12-05T17:28:00+01:00"
  by: reasonry-synthesis
---

# Vault Planning Model, Habits & Preview-With-Versions Safety

## Projects, Workstreams, Areas & Intermediate Packets

Planning links every goal and task to an owner — a Project (bounded with deadline and definition of done), a Workstream (a finishable slice of a project), or an Area (an ongoing standard) (`DEC-KI-0062`). Finished workstreams are harvested into reusable **Intermediate Packets** before archival. Day plans are organized in monthly subfolders (`DEC-KI-0067`), and plan task queries group by project and then by workstream or area (`DEC-KI-0072`).

## Habits vs. Tasks

Habits are defined separately from tasks under `## Habits` and checked off per day plan so a missed day is recorded as missed rather than rolled over as overdue debt (`DEC-KI-0065`).

## Preview-With-Versions Write Safety & Line Addressing

All mutating vault planning tools preview edits first and emit per-note `versions` hashes that must be passed back on `execute: true` so concurrent Obsidian edits are never clobbered (`DEC-KI-0064`). Task lines (including done and cancelled tasks) are modified exclusively through `update_task` using 0-based body line numbers matching preview output, while `edit_note` handles prose and tables and refuses task-line edits (`DEC-KI-0066`).

## Read-Only Plans View

Plans render on a dedicated read-only Plans page beside the vault graph, showing the upward goal cascade and size-weighted effort timeline (`DEC-KI-0063`).
