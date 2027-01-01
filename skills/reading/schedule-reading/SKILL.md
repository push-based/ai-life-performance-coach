---
name: schedule-reading
description: Split an active or planned book or comic from your Reading Library (`2.Areas/Reading/Library/`) into realistic Quarter, Month, Week, and Day plans and tasks in `Plans/`, honoring your Reading Area profile's weekly capacity. Defaults to owning tasks under `2.Areas/Reading/` with an explicit opt-in to link a deadline-backed Project under `1.Projects/`. Use when the user says "schedule this book", "plan my reading schedule", "split this book into weekly tasks", or "fit this book into my quarter".
argument-hint: '<book-title> [target-period]'
---

# Schedule Reading into Q / M / W / D Plans

Turn an active or planned book or comic into realistic Quarter, Month, Week, and Day reading sessions without overloading your weekly reading capacity.

## Workflow

1. **Inspect capacity, book progress, and current plans**:
   - Call `get_area_profile` with `area: "Reading"` to read `weekly_capacity_hours` and `focus_horizon`.
   - Call `list_reading` to inspect the target item's `status`, `current_page`, `total_pages`, `target_year`, and `track`.
   - Call `planning_overview` for the target period to inspect current workload, goals, and scheduling rules.
2. **Confirm task owner**:
   - Default to attaching reading tasks directly to `2.Areas/Reading/` (the Reading Area note) so ongoing reading stays lightweight.
   - Explicitly ask if the user prefers to opt in to linking a dedicated deadline-backed Project under `1.Projects/` instead (only when reading serves a firm external deadline such as a book club, talk, or exam).
3. **Propose the Q / M / W / D breakdown**:
   - Calculate remaining pages (`total_pages - (current_page ?? 0)`) and estimate weekly page targets that fit comfortably within `weekly_capacity_hours`.
   - Present the proposed Quarter/Month/Week goal links, weekly reading tasks with sizes (`#S`/`#M`/`#L`) and page checkpoints, and optional day-level blocks.
   - Ask the user to approve or adjust the pace before previewing writes.
4. **Preview, confirm, and execute**:
   - Preview each change with `execute: false` using `add_tasks`, `plan_period`, `plan_days`, or `update_task` (and `set_frontmatter` or `upsert_reading` if marking the book `reading` or updating `target_year`).
   - Show the diffs and `versions`, then re-run with `execute: true` and `versions` only after explicit confirmation.

## Rules

- Respect `weekly_capacity_hours` from `2.Areas/Reading/Profile.md`; warn the user if the requested target window exceeds their capacity.
- Every task and goal must follow the vault's planning conventions (link its owner and parent goal).
- Never write to the vault before the user confirms each preview.
