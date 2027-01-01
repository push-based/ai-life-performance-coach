---
name: manage-reading
description: Add, update, filter, and review books, articles, and comics in your Reading Library (`2.Areas/Reading/Library/`) across Growth and Fun tracks, statuses (`planned`, `reading`, `read`, `paused`, `dropped`), yearly shelves, ratings, page progress, and takeaways. Use when the user says "add this book to my reading list", "mark this book as reading", "update my page progress", "rate this comic", or "show my reading shelf".
---

# Manage Reading

Curate `type: reading` notes under `2.Areas/Reading/Library/` through offline preview-then-confirm `life-vault` tools.

## Workflow

1. **Inspect current shelves**:
   - Call `list_reading` (with optional `track`, `format`, `status`, `year`, `category`, or `distill_candidate` filters) to avoid duplicates and see current state.
   - Call `reading_analytics` (with an optional `year`) whenever the user asks for yearly totals, pages read, Growth vs. Fun ratio, average rating, category breakdown, or distillation-candidate conversion stats.
   - When linking Growth items, optionally call `list_skills` or `list_notes` to resolve exact Skill or Area note paths.
2. **Prepare the item fields**:
   - `title` and `author`
   - `track`: `growth` (non-fiction books and articles) or `fun` (fiction books and comics)
   - `format`: `book`, `article`, or `comic`
   - `status`: `planned`, `reading`, `read`, `paused`, or `dropped`
   - `categories`: topic categories or fiction genres
   - `target_year` / `finished_year`
   - Optional `rating` (`1`–`5`), page progress (`current_page` / `total_pages`) for books and comics, or `url` / `estimated_minutes` for articles
   - Optional `distill_candidate: true`, `raw_source`, `skills`, `areas`, `goals`
   - `body`: concise takeaways or why this item matters
3. **Preview and confirm before writing**:
   - Because `upsert_reading` re-renders the note from the arguments you supply, when updating a single property (such as `current_page`, `status`, or `rating`), pass the item's existing fields from `list_reading` or `read_note` alongside the changed field so omitted metadata or takeaways are never dropped.
   - Call `upsert_reading` with `execute: false`.
   - Show the user the diff, warnings, and `versions`.
   - Only after explicit confirmation, call `upsert_reading` with `execute: true` and the returned `versions`.
