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

Use the `manage-reading` skill with the `reading` agent to add or update items via `upsert_reading`, filter shelves via `list_reading`, and inspect yearly reading stats via `reading_analytics`:

- Filter by `track`, `format`, `status`, `year`, `category`, or `distill_candidate`.
- Update `current_page` / `total_pages` while reading, or record `finished_year`, `rating`, and short takeaways when you finish.
- Optionally link Growth items to existing [Skill](glossary.md#skill) notes (`2.Areas/Learning/Skills/`), [Area](glossary.md#area) notes, or goals.

## 3. Bulk-import existing shelves (`import-reading`)

Use the `import-reading` skill to import an existing library offline with deduplication and preview-then-confirm writes via `import_reading`:

- **Goodreads CSV (`goodreads-csv`)**: parses RFC-4180 exports, mapping `Exclusive Shelf`, `My Rating`, `Number of Pages`, `Date Read`, and custom `Bookshelves`.
- **Markdown reading lists (`markdown`)**: imports bulleted/checkbox lists and Markdown tables.
- **`lubimyczytac.pl` profiles (`json`)**: the `reading` agent uses `chrome-devtools-mcp` in your visible browser session to read your shelves (_Przeczytane_, _Teraz czytam_, _Chcę przeczytać_, _Porzucone_, _Wstrzymane_ / _Odłożone_) and maps 10-point ratings to 1–5 stars while keeping the [vault server](glossary.md#vault-server) strictly offline. If a login, cookie banner, or verification gate appears, you complete it directly in the browser.

Always review the preview and confirm inferred `growth` vs. `fun` tracks before applying. Re-running an import skips already-present titles cleanly.

## 4. Schedule books into `Plans/` (`schedule-reading`)

Use the `schedule-reading` skill to split an active or planned book or comic into Quarter, Month, Week, and Day plans and tasks in `Plans/` (`plan_period`, `plan_days`, `add_tasks`, `update_task`). Tasks attach to `2.Areas/Reading/` by default, with an explicit opt-in to link a deadline-backed [Project](glossary.md#project) under `1.Projects/`.

## 5. Discover and rank what to read next

Use the `discover-reading` skill to ask the `reading` agent for new Growth or Fun candidates. The agent reads your private Reading profile and library, searches the web using harness tools while keeping the [vault server](glossary.md#vault-server) strictly offline, ranks candidates with Basal (`rank_decisions`), and previews adding chosen titles as `planned`.

## 6. Flag distillation candidates for handoff

When a Growth book or article deserves deeper [distilling](glossary.md#distill), use `reading-to-distill` to set `distill_candidate: true` and link its `raw_source` under `3.Resources/0.Raw/` once ingested. Actual raw ebook conversion and [concept note](glossary.md#concept-note) synthesis stay with the `source` agent, and long-form publishing stays with the `writing` agent.

## 7. Browse, quick-edit, and review analytics at `/reading`

Open `/reading` in the [vault view](vault-view.md#reading) to see your Area Profile banner, collapsible **Yearly Recap** analytics strip (finished items, finished vs. in-progress pages, Growth vs. Fun ratio, top categories, average rating, distillation conversion), Growth/Fun track switcher, status shelves, and right-hand inspector drawer with inline **Quick Edit** controls (`status`, pages, `finished_year`, 1–5 star rating, and `distill_candidate`).
