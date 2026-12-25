---
name: ingest
description: Ingest raw ebooks or articles into markdown chapters in your Obsidian life vault — list unconverted raw files, convert PDF/EPUB sources into chapter notes, and check reading progress. Use when the user says "ingest a book", "convert this ebook", "what raw books do I have", or "prepare this book for reading".
argument-hint: '[book or file name]'
---

# Ingest raw sources

Convert raw books (`.pdf`, `.epub`) in `3.Resources/0.Raw/` into markdown chapter notes so you can read and distil them in Obsidian or `vault-view`.

## Flow

1. **List raw sources.** Call `list_raw` to see which books and articles are already converted and which still need conversion.
2. **Pick the target.** If the user named a book or file, match it against `list_raw`. If multiple match or none was named, list the unconverted files and **ask** which one to ingest.
3. **Preview conversion.** Call `convert_raw` with `execute: false` first (pass `author`, `title`, or `max_chars` if metadata is missing or you want to override it). Show the book title, chapter count, and target folder (`3.Resources/0.Raw/Books/...`).
4. **Confirm and execute.** **Ask** the user to confirm. Only after confirmation, call `convert_raw` with `execute: true` and the same parameters.
5. **Show next step.** Call `reading_progress` on the ingested book to confirm its chapters are ready, and remind the user to read and mark passages in Obsidian or `vault-view` (the browser Focus Reader) before running `synthesize`.

## Rules

- Reach the vault only through the `life-vault` MCP tools — never read or edit files directly.
- Never run `convert_raw` with `execute: true` before showing the preview and getting explicit confirmation.
- Do not read full chapters in the terminal; direct the user to Obsidian or `vault-view` for reading and progressive summarization.
