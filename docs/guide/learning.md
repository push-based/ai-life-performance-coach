# Learning area and online courses

This page is for you if you want to plan online courses, track skills, and turn lessons into lasting knowledge in your Obsidian vault. It explains how the dedicated `learning` agent works with your [Area Profile](glossary.md#area-profile), [Skills](glossary.md#skill), [Course Roadmap](glossary.md#course-roadmap), and the `/learning` page in the [vault view](glossary.md#vault-view).

You run these workflows through the dedicated **`learning`** agent in Antigravity or Claude Code. Unlike the `learn` agent (which runs active recall, [generate](glossary.md#generate), [elaborate](glossary.md#elaborate), and [study](glossary.md#study) on individual [concept notes](glossary.md#concept-note)), the `learning` agent owns your broader Learning [Area](glossary.md#area): researching courses, ingesting transcripts, scheduling study time into `Plans/`, and choosing which distilled concepts to publish.

All vault writes go through the offline [vault server](glossary.md#vault-server) (`--profile learning`) with a preview-then-confirm step. Web searches and public-URL fetches happen only inside your AI harness agent, never inside `vault-mcp-server`.

## 1. Set up your Area Profile and Skills

Start by configuring your private preferences in `2.Areas/Learning/Profile.md` (`type: area-profile`). Ask the `learning` agent to run `learning-profile` ("set up my learning profile" or "update my weekly learning capacity").

Your [Area Profile](glossary.md#area-profile) stores:

- **Weekly capacity** (`weekly_capacity_hours`): how many hours you can realistically study each week.
- **Focus horizon** (`focus_horizon`): your current window, such as `2026-Q4`.
- **Priorities** (`priorities`): ordered skill tracks you want to emphasize.
- **Preferences & platforms** (`preferences`, `preferred_platforms`): learning style notes and preferred platforms (for example, Frontend Masters, Coursera, or YouTube).

Next, create explicit [Skill](glossary.md#skill) notes under `2.Areas/Learning/Skills/<Skill>.md` (`type: skill`). Each skill names its `track`, `target_level` (`awareness`, `foundational`, `proficient`, `advanced`, or `mastery`), `status`, and optional `depends_on` prerequisites.

You never edit your mastery percentage by hand. Askesis derives each skill's mastery transparently from your linked courses, [concept notes](glossary.md#concept-note), and [climb](glossary.md#climb) progress:

- **Courses + Concepts**: `0.35 × courseScore + 0.65 × conceptScore`.
- **Concepts only**: `100%` of `conceptScore` (weighted by completed Climb steps and sparring mastery).
- **Courses only**: capped at **50%** (`min(50, round(0.5 × courseScore))`). Watching lessons without distilling and sparring concepts can never claim full mastery.

`type: area-profile` and `type: skill` notes are never sparred, never appear in `due_for_review`, and never enter the online [judge](glossary.md#judge) payload.

## 2. Research and rank courses with Basal

Ask the `learning` agent to run `research-courses` ("find courses on distributed systems" or "rank these courses"). The agent:

1. Loads your `2.Areas/Learning/Profile.md`, existing Skills, and current [Course Roadmap](glossary.md#course-roadmap).
2. Searches the web or a platform you specify for candidate courses that close your skill gaps.
3. Calls Basal (`rank_decisions`, following the loopback-only [privacy](privacy.md) policy) to score and rank candidates against your capacity, goals, and prerequisites.
4. Previews adding your chosen courses to the roadmap (`planned`, `active`, `completed`, or `paused`) with `platform`, `url`, `target_period`, `estimated_hours`, and linked `skills`, and writes only after you confirm.

## 3. Ingest course transcripts offline

When you start a course, ask the `learning` agent to run `ingest-course` ("ingest this course" or "convert these srt files"). You can provide:

- Local `.srt`, `.vtt`, `.txt`, or `.md` files (for example, dropped in `0.Inbox/`),
- Pasted transcript text, or
- A public URL (such as a public lecture or YouTube page) that the agent fetches and passes as plain text.

The offline `ingest_course` tool strips timestamps, cue numbers, and WebVTT headers, previews the resulting `raw_role: course-index` and ordered `raw_role: lesson` notes under `3.Resources/0.Raw/Courses/<Course>/`, and writes them once you confirm.

## 4. Schedule lessons into Q / M / W / D plans

To keep a multi-hour course moving, ask the `learning` agent to run `schedule-course` ("schedule this course into my quarter" or "split this course into weekly tasks").

The skill reads your `weekly_capacity_hours` from `2.Areas/Learning/Profile.md` and composes directly with Askesis's [planning](planning.md) tools (`plan_period`, `plan_days`, `add_tasks`) to spread lessons across Quarter, Month, Week, and Day plans. By default, course tasks live under `2.Areas/Learning/`, with an explicit opt-in if you prefer a deadline-backed [Project](glossary.md#project) under `1.Projects/`.

## 5. Turn courses into Concepts and Expressions

As you finish lessons, [distill](glossary.md#distill) key ideas into [concept notes](glossary.md#concept-note) (`create_concept`) and climb them with `learn`, `exam`, and `teach`.

When a course has distilled concepts, ask the `learning` agent to run `course-to-expression` ("which course concepts should I write about?" or "rank course concepts for a blog post"). It uses Basal (`rank_decisions`) to pick the strongest concepts for a blog post, social post, or conference presentation and creates a linked `type: expression` note preserving full `Course → Concept → Expression` lineage.

## 6. Inspect your progress at `/learning`

Start the [vault view](vault-view.md) (`askesis view`) and open the **Learning** tab (`/learning`):

- **Area Profile Banner**: shows your weekly capacity, focus tracks, preferred platforms, and four live metrics (Skills Mastered, Average Mastery, Active Courses, Concepts Distilled).
- **Skills & Mastery Matrix**: groups your skills by track in topological order (prerequisites before dependents), with mastery progress bars, transparent breakdowns (`courses · concepts · climb`), and clickable prerequisite chips.
- **Course Roadmap**: groups courses by status (`Active`, `Planned`, `Completed`, `Paused`) with lesson completion bars, target periods, linked skills, and concept/expression counts.
- **Inspector Drawer & Graph Lineage**: click any Skill or Course to inspect its breakdown, prerequisites, unlocks, lessons, concepts, and expressions, or jump directly into the Link Graph (`/#open=<path>`) and Climb (`/climb#note=<path>`) to trace `Course → Concept → Expression` lineage.
