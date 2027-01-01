# Reading area and library tracker

This page is for you if you want a lightweight, personalized [Reading Library](glossary.md#reading-library) in your vault across **Growth** (non-fiction books and articles) and **Fun** (fiction books and comics), with context-aware web recommendations ranked by Basal and a dedicated `/reading` shelf in the [vault view](vault-view.md#reading).

## How the pieces fit

The Reading Area reuses the private [Area Profile](glossary.md#area-profile) pattern (`2.Areas/Reading/Profile.md`) and stores each tracked title as a `type: reading` note under `2.Areas/Reading/Library/`:

- **Two tracks:** `growth` (non-fiction books and articles tied to skills, areas, or goals) and `fun` (fiction books and comics read for enjoyment).
- **Three formats:** `book`, `article`, and `comic`. Books and comics can track page progress (`current_page` / `total_pages`); articles can store a `url` and `estimated_minutes`.
- **Five shelves:** `planned`, `reading`, `read`, `paused`, and `dropped`, with `target_year`, `finished_year`, optional `1–5` `rating`, and short takeaways in the note body.
- **Clean boundaries:** `type: reading` notes never enter [Climb](glossary.md#climb) review queues, sparring sessions, raw resource lists, or [Tier 2](glossary.md#tier-1-tier-2) judge payloads.

## 1. Set up your Reading profile

Switch to the `reading` agent in your AI harness and run the `reading-profile` skill. It calls `get_area_profile` (`area: "Reading"`) and previews writing `2.Areas/Reading/Profile.md` with:

- Your yearly intent (`focus_horizon`, such as `"2026 · 24 books"`).
- Favorite Growth categories and Fun genres (`priorities`).
- Preferred formats or reading sources (`preferred_platforms`) and taste notes (`preferences`).

Every vault write previews its diff and `versions` first; nothing is saved until you confirm.

## 2. Track books, articles, and comics

Use the `manage-reading` skill with the `reading` agent to add or update items via `upsert_reading` and filter shelves via `list_reading`:

- Filter by `track`, `format`, `status`, `year`, `category`, or `distill_candidate`.
- Update `current_page` / `total_pages` while reading, or record `finished_year`, `rating`, and short takeaways when you finish.
- Optionally link Growth items to existing [Skill](glossary.md#skill) notes (`2.Areas/Learning/Skills/`), [Area](glossary.md#area) notes, or goals.

## 3. Discover and rank what to read next

Use the `discover-reading` skill to ask the `reading` agent for new Growth or Fun candidates. The agent reads your private Reading profile and library, searches the web using harness tools while keeping the [vault server](glossary.md#vault-server) strictly offline, ranks candidates with Basal (`rank_decisions`), and previews adding chosen titles as `planned`.

## 4. Flag distillation candidates for handoff

When a Growth book or article deserves deeper [distilling](glossary.md#distill), use `reading-to-distill` to set `distill_candidate: true` and link its `raw_source` under `3.Resources/0.Raw/` once ingested. Actual raw ebook conversion and [concept note](glossary.md#concept-note) synthesis stay with the `source` agent, and long-form publishing stays with the `writing` agent.

## 5. Browse your shelves at `/reading`

Open `/reading` in the [vault view](vault-view.md#reading) to see your Area Profile banner, Growth/Fun track switcher, year/category/format/distill filters, status shelves, page progress bars, and right-hand inspector drawer with one-click links into Graph (`/`).
