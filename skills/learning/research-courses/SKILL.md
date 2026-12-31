---
name: research-courses
description: Research online courses across the web or a specific platform grounded in your Learning Area profile and skill gaps, rank candidates objectively with Basal (`rank_decisions`), and add chosen courses to your Course Roadmap. Use when the user says "find courses on X", "research online courses", "rank these courses", "what course should I take next", or "add this course to my roadmap".
argument-hint: '<topic-or-skill> [platform]'
---

# Research & rank online courses

Find strong online courses tailored to your Learning Area profile and skill gaps, rank them with Basal, and add selected courses to `3.Resources/0.Raw/Courses/`.

## Flow

1. **Load personal context.** Call `get_area_profile`, `list_skills`, and `list_courses` to see weekly capacity, preferred platforms, current skill mastery gaps, and courses already on the roadmap.
2. **Research candidates.** Use web search to find 3–6 high-signal online courses matching the topic, target skill level, and platform filter (if the user specified one). Capture each candidate's title, platform, URL, syllabus/modules, estimated hours, and hands-on depth.
3. **Rank with Basal.** Load `decide-rank` (`skills/deciding/decide-rank/SKILL.md`) and invoke `rank_decisions` with the candidate courses and explicit criteria aligned to the user's profile (skill gap fit, hands-on rigor, time fit against weekly capacity, platform preference, syllabus currency). Obey the loopback-only vault-context privacy policy.
4. **Present ranked shortlist.** Show Basal's ranked order, calibrated scores, estimated hours, and which `type: skill` notes each course advances. Ask the user which course(s) to add to the Course Roadmap and with what `status` (`planned` or `active`) and `target_period`.
5. **Preview, confirm, execute.** Call `upsert_course` with `execute: false` for each chosen course, show the diff and `versions`, and write with `execute: true` and `versions` only after confirmation.

## Rules

- Keep web research strictly in the agent harness; `life-vault` remains offline.
- Do not duplicate courses already returned by `list_courses` — offer to update an existing course via `upsert_course` instead.
- Never write to the vault before the user confirms the preview.
