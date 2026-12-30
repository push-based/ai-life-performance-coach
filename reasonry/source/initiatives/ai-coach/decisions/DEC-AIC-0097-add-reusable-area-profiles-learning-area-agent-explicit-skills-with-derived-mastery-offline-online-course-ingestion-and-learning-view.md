---
doc_type: decision
id: DEC-AIC-0097
title: "Add reusable area profiles, Learning Area agent, explicit skills with derived mastery, offline online-course ingestion, and /learning view"
summary: "Introduces a reusable two-layer type: area-profile convention (2.Areas/<Area>/Profile.md), explicit type: skill notes with transparent derived mastery (0.35 * courseScore + 0.65 * conceptScore, capped at 50% for courses-only), Course Roadmap metadata and strictly offline ingest_course transcript normalization, TOOL_PROFILES.learning with opt-in webAccess on ProductAgentDefinition and Basal rank_decisions, and a lazy-loaded /learning Skill Matrix and Course Roadmap route in vault-view."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-30
links: ["DEC-AIC-0009","DEC-AIC-0025","DEC-AIC-0052","DEC-AIC-0061","DEC-AIC-0062","DEC-AIC-0063","DEC-AIC-0074","DEC-AIC-0078","DEC-AIC-0088","DEC-AIC-0089","DEC-AIC-0095","DEC-AIC-0096"]
tags: ["kind/decision","topic/architecture","topic/vault-mcp","topic/planning-skills","topic/vault-view"]
---

# DEC-AIC-0097: Add reusable area profiles, Learning Area agent, explicit skills with derived mastery, offline online-course ingestion, and /learning view

## Context

Askesis supported generic Capture, Organize, Distill, Climb, Planning, and Expression workflows alongside Basal decision ranking (rank_decisions), but PARA Areas had no reusable personalization pattern and learners pursuing online courses lacked structured tooling. Learners needed a vault-backed Learning Area profile, explicit skill tracking without manual progress bookkeeping, internet and platform course research paired with Basal ranking, offline transcript ingestion into 3.Resources/0.Raw/Courses/, realistic Q/M/W/D course scheduling, Course -> Concept -> Expression synthesis, and a dedicated /learning visual surface in vault-view without cluttering the Vault Link Graph (/).

## Decision

1. **Reusable two-layer `type: area-profile` schema (`libs/vault/domain`, `libs/vault/application`)**: Standardize `2.Areas/<Area>/Profile.md` with `type: area-profile`, structured frontmatter (`area`, `weekly_capacity_hours`, `focus_horizon`, `priorities`, `preferences`, `preferred_platforms`, `updated`), and freeform Markdown body so future PARA Areas (`Health`, `Work`, `Public Speaking`) adopt personalization without schema migrations. Exclude `area-profile` notes from sparring, Climb, raw reading sources, and Tier 2 judge payloads.
2. **Explicit `type: skill` notes & transparent derived mastery (`libs/vault/domain`, `libs/vault/application`)**: Model skills explicitly under `2.Areas/Learning/Skills/` (`type: skill`, `track`, `target_level: awareness | foundational | proficient | advanced | mastery`, `status: planned | active | paused | achieved`, `depends_on`) while deriving actual mastery deterministically via `deriveSkillMastery`: `0.35 * courseScore + 0.65 * conceptScore` when both courses and concepts exist, `conceptScore` when only concepts exist, and `min(50, round(0.5 * courseScore))` (50% cap) when only courses exist so watching videos without distilling and sparring concepts can never reach mastery. Exclude `skill` notes from `due_for_review`, `record_session`, `tier2_payload`, and `list_raw`.
3. **Course Roadmap metadata & strictly offline `ingest_course` (`libs/vault/domain`, `libs/vault/application`, `apps/vault-mcp-server`)**: Extend `raw_role: course-index` (and `type: course`) with roadmap fields (`status: planned | active | completed | paused`, `platform`, `url`, `target_period`, `estimated_hours`, `skills`). Normalize `.srt`, `.vtt`, `.txt`, and `.md` transcripts (stripping timestamps, cue indexes, and WebVTT headers) into `3.Resources/0.Raw/Courses/<Course>/` via preview-then-confirm (`execute: false` -> `versions` -> `execute: true`, per DEC-AIC-0009) while keeping `vault-mcp-server` strictly offline / zero-network (DEC-AIC-0074). Any web search or public-URL transcript fetching happens strictly inside the harness AI agent skill before calling `ingest_course`.
4. **`TOOL_PROFILES.learning`, opt-in `webAccess`, and Basal `rank_decisions` (`apps/vault-mcp-server`, `.agents/definitions/learning.json`, `skills/learning/`)**: Add `TOOL_PROFILES.learning` exposing `get_area_profile`, `upsert_area_profile`, `list_skills`, `upsert_skill`, `list_courses`, `upsert_course`, and `ingest_course` alongside planning, concept, climb, and expression tools. Add opt-in `webAccess?: boolean` to `ProductAgentDefinition` (defaulting to `false` for all other agents) so only the dedicated `learning` agent enables web research tools in generated harness definitions (`npm run agents:sync`), while keeping `learn` focused on active concept study (`generate`, `elaborate`, `study`). Wire five Learning skills (`learning-profile`, `research-courses`, `ingest-course`, `schedule-course`, `course-to-expression`) plus `decide-rank` (`askesis-mcp`'s `rank_decisions`) for Basal-ranked course selection and Course -> Concept -> Expression prioritization.
5. **Lazy-loaded `/learning` Skill Matrix & Course Roadmap in `vault-view` (`libs/vault/adapter-view`, `apps/vault-view-server`, `libs/vault-view/data-access`, `libs/vault-view/feat-learning`, `apps/vault-view`)**: Serve `GET /learning.json` over loopback (`127.0.0.1`) and add a lazy-loaded `/learning` route (`@askesis/vault-view-feat-learning`) with a 5th responsive top-shell tab, Area Profile summary banner, track-grouped topologically ordered Skill Mastery Matrix with transparent breakdown and clickable prerequisite chips, status-grouped Course Roadmap, right-hand Skill and Course inspector drawers, and 1-click Graph (`/#open=<path>`) and Climb (`/climb#note=<path>`) deep-links for `Course -> Concept -> Expression` lineage.

## Consequences

- Personal learning preferences, capacity, skill trees, and roadmaps remain private inside the user's Obsidian vault while reusable `type: area-profile` conventions prepare the ground for future Area agents.
- `vault-mcp-server` preserves its strict zero-network boundary (DEC-AIC-0074) and preview-before-write safety (DEC-AIC-0009), while `vault-view-server` remains strictly loopback-only.
- Skill mastery is auditable and honest: passive course completion caps at 50% until the learner distills Concepts and advances through the Climb.
- Dedicated `learning` agent responsibilities stay cleanly separated from `learn` (active concept encoding) and `exam` (sparring), and `/learning` keeps Graph (`/`) uncluttered while deep-linking directly into `Course -> Concept -> Expression` lineage.
- Existing Books, Video Courses (DEC-AIC-0089), Expressions (DEC-AIC-0095), Presentations (DEC-AIC-0096), Plans, and Tier 2 sparring privacy boundaries (DEC-AIC-0025) remain regression-free.

## Alternatives Considered

- **Fetching public course URLs directly inside `vault-mcp-server`**: Rejected because it would break the zero-network boundary of `vault-mcp-server` (DEC-AIC-0074); keeping web search and public-URL fetching in the harness agent skill preserves offline vault server guarantees.
- **Allowing 100% skill mastery from completed courses alone**: Rejected because watching lessons without active recall or synthesis creates an illusion of competence; weighting Concepts at 65% and capping courses-only at 50% aligns mastery with the Climb.
- **Rendering `/learning` as a second interactive force-directed DAG canvas**: Rejected because `apps/vault-view` already owns the spatial Graph at `/`; a track-grouped topologically sorted Skill Matrix + status-grouped Course Roadmap provides faster quantitative scanning, cleaner mobile/keyboard accessibility, and 1-click Graph handoff.
- **Folding Learning Area workflows into the existing `learn` agent**: Rejected because `learn` is scoped to active concept encoding (`generate`, `elaborate`, `study`) without web access or planning writes; a dedicated `learning` Area agent keeps tool profiles and permissions tight.
