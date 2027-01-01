---
name: reading-profile
description: Initialize or update your private Reading Area profile (`2.Areas/Reading/Profile.md`) with yearly reading intent, favorite Growth categories, Fun fiction genres, preferred formats, and reading preferences. Use when the user says "set up my reading profile", "update my reading preferences", "configure my reading area", or "show my reading profile".
---

# Reading Profile

Maintain your private Reading Area profile at `2.Areas/Reading/Profile.md` (`type: area-profile`) using the `life-vault` MCP server.

## Workflow

1. **Read current state**:
   - Call `get_area_profile` with `area: "Reading"`.
   - Optionally call `list_reading` and `list_skills` to ground suggestions in existing shelves and active skills.
2. **Gather or refine profile fields**:
   - `focus_horizon`: yearly or seasonal intent (for example, `"2026"` or `"2026 · 24 books"`).
   - `weekly_capacity_hours`: optional weekly reading hours.
   - `priorities`: favorite Growth categories (for example, `Distributed Systems`, `Engineering Leadership`) and Fun genres (for example, `Epic Fantasy`, `Hard Sci-Fi`).
   - `preferences`: taste notes, pacing, or balance between Growth and Fun.
   - `preferred_platforms`: preferred reading formats or sources (for example, `EPUB`, `Print`, `Long-form blogs`, `Comics`).
   - `body`: optional free-form Markdown notes about your reading goals for the year.
3. **Preview and confirm before writing**:
   - Call `upsert_area_profile` with `area: "Reading"` and `execute: false`.
   - Show the user the preview diff and `versions`.
   - Only after explicit confirmation, call `upsert_area_profile` with `execute: true` and the returned `versions`.
