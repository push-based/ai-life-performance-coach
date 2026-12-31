---
name: schedule-course
description: Split an online course's lessons into realistic Quarter, Month, Week, and Day plans and tasks in `Plans/`, honoring your Learning Area profile's weekly capacity. Defaults to owning tasks under `2.Areas/Learning/` with an explicit opt-in to create a deadline-backed Project under `1.Projects/`. Use when the user says "schedule this course", "split this course into weekly tasks", "plan my study schedule", or "fit this course into my quarter".
argument-hint: '<course-title> [target-period]'
---

# Schedule an online course into Q / M / W / D plans

Turn an active or planned course into realistic Quarter, Month, Week, and Day study blocks without overloading your weekly learning capacity.

## Flow

1. **Inspect capacity, course, and existing plans.**
   - Call `get_area_profile` to read `weekly_capacity_hours` and `focus_horizon`.
   - Call `list_courses` to inspect the course's lessons, completion count, `estimated_hours`, and `target_period`.
   - Call `planning_overview` for the target period to see current workload, goals, and scheduling rules.
2. **Confirm task owner.**
   - Default to attaching course tasks directly to `2.Areas/Learning/` (for example `2.Areas/Learning/Learning.md` or the Area note) so ongoing learning stays lightweight.
   - Explicitly ask if the user prefers to opt in to a dedicated deadline-backed Project under `1.Projects/` instead (only when the course has a firm external deadline or certification date).
3. **Propose the Q / M / W / D breakdown.**
   - Divide remaining lessons into weekly chunks that stay within `weekly_capacity_hours`.
   - Show the proposed Quarter/Month/Week goal links, task list with sizes (`#S`/`#M`/`#L`) and scheduled dates, and any day-level blocks.
   - Ask the user to approve or adjust the pace before previewing writes.
4. **Preview, confirm, execute.**
   - Preview each change with `execute: false` using `add_tasks`, `plan_period`, `plan_days`, or `update_task` (and `upsert_course` if updating `status` to `active` or setting `target_period`).
   - Show the diffs and `versions`, then re-run with `execute: true` and `versions` only after explicit confirmation.

## Rules

- Respect `weekly_capacity_hours` from `2.Areas/Learning/Profile.md`; warn the user if the requested target period exceeds their capacity.
- Every task and goal must follow the vault's planning conventions (link its owner and parent goal).
- Never write to the vault before the user confirms each preview.
