---
name: discover-reading
description: Discover new Growth (non-fiction books and articles) or Fun (fiction books and comics) reading candidates on the internet grounded in your Reading Area profile and library history, rank them objectively with Basal (`rank_decisions`), and preview adding chosen items to `planned`. Use when the user says "recommend a book", "find sci-fi comics like Saga", "what should I read next", or "rank these reading candidates".
---

# Discover Reading

Combine your private Reading Area context with web search and Basal (`rank_decisions`) to pick what to read next.

## Context & Privacy Rules

- `life-vault` is strictly offline; perform web searches only with your harness web tools.
- Obey the loopback-only vault-context privacy policy when calling `rank_decisions` (`decide-rank` skill): never send raw private note dumps outside loopback.
- **Large-library summarization (50+ items)**: when `list_reading` returns more than 50 items, summarize context before searching and ranking by keeping:
  1. `2.Areas/Reading/Profile.md` priorities, preferences, and focus horizon (`get_area_profile` with `area: "Reading"`),
  2. items matching the requested `track` (and `format` if specified),
  3. top-rated finished items (`rating >= 4`),
  4. currently `reading` and recently finished items, and
  5. all existing titles as a deduplication blocklist.

## Workflow

1. **Load Reading context**:
   - Call `get_area_profile` (`area: "Reading"`), `list_reading`, and (for Growth requests) `list_skills`.
2. **Search the web for candidates**:
   - Use harness web search to gather 4–8 concrete candidates (title, author, format, core thesis or genre fit, approximate length or reading time, and why it fits or expands on the user's library).
   - Exclude titles already present in `list_reading`.
3. **Rank candidates with Basal**:
   - Call `rank_decisions` (`askesis-mcp`) with clear criteria derived from the user's profile (relevance to growth goals or taste fit, novelty vs. already-read titles, effort/length fit, and distillation potential for Growth).
   - Present the ranked table with concise rationales.
4. **Preview adding chosen items**:
   - For any item the user selects, call `upsert_reading` with `status: "planned"` and `execute: false`, show the preview diff and `versions`, and write only after explicit confirmation with `execute: true`.
