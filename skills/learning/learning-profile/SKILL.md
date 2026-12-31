---
name: learning-profile
description: Initialize or update your private Learning Area profile (`2.Areas/Learning/Profile.md`) and explicit Skill notes (`2.Areas/Learning/Skills/*.md`) with weekly capacity, focus horizon, preferred platforms, target levels, and prerequisites. Use when the user says "set up my learning profile", "update my learning capacity", "add a skill", "configure my skill tree", or "show my learning profile".
argument-hint: '[area-or-skill]'
---

# Learning Area profile & skill tree setup

Keep your private Learning Area strategy, weekly capacity, preferred platforms, and explicit Skill notes up to date in your Obsidian life vault.

## Flow

1. **Read current state.** Call `get_area_profile` (defaults to `Learning`) and `list_skills` to inspect the existing profile, skill tracks, derived mastery scores, and prerequisite links.
2. **Gather or refine profile details.** Ask concise, targeted questions only for missing or changing fields:
   - `weekly_capacity_hours`: realistic hours per week for studying courses.
   - `focus_horizon`: target period (for example `2026-Q4`).
   - `priorities`: ordered focus tracks or topics.
   - `preferred_platforms`: preferred course providers (for example `Frontend Masters`, `Coursera`, `YouTube`, `MIT OCW`).
   - `preferences`: learning preferences (for example hands-on labs, short lessons, project-based courses).
3. **Shape explicit Skill notes.** For any new or updated skill:
   - Confirm `title`, `track`, `target_level` (`awareness`, `foundational`, `proficient`, `advanced`, `mastery`), `status` (`planned`, `active`, `paused`, `achieved`), and prerequisite `depends_on` skills.
   - Remind the user that actual skill mastery is derived automatically from linked Courses, distilled Concepts, and Climb progress — never set manually.
4. **Preview, confirm, execute.**
   - Call `upsert_area_profile` with `execute: false`, show the diff and `versions`, and run with `execute: true` and `versions` only after explicit confirmation.
   - Call `upsert_skill` with `execute: false` for each skill change, show the diff and `versions`, and run with `execute: true` and `versions` only after confirmation.

## Rules

- Keep all personal goals, capacity, and preferences strictly inside the private vault (`2.Areas/Learning/Profile.md`).
- Never invent prerequisite skills; link only existing `type: skill` notes (or create prerequisite skills first).
- Never write to the vault before the user confirms the preview.
