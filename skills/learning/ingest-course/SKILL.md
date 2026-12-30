---
name: ingest-course
description: Ingest online course transcripts (`.srt`, `.vtt`, `.txt`, `.md`, pasted text, or text fetched from public URLs) offline into `3.Resources/0.Raw/Courses/<Course>/` (`raw_role: course-index` and ordered `lesson` notes) with timestamps stripped. Use when the user says "ingest this course", "import course transcripts", "convert these srt files", or "add lessons to my course".
argument-hint: '<course-title> [inbox-path-or-url]'
---

# Ingest online course transcripts

Normalize course transcripts into clean, timestamp-free Markdown lesson notes under `3.Resources/0.Raw/Courses/<Course>/`.

## Flow

1. **Locate transcript sources.**
   - If the user dropped `.srt`, `.vtt`, `.txt`, or `.md` files in `0.Inbox/` or `3.Resources/0.Raw/`, inspect what exists with `list_notes` or `list_raw` (and `list_courses` / `list_skills` to match existing courses and skills).
   - If the user pasted transcript text directly, keep each lesson's title and text in order.
   - If the user gave a public URL (such as a public lecture or YouTube transcript page), fetch the public text in the agent harness first — never expect `life-vault` to make network calls, and never scrape behind paywalled logins.
2. **Confirm course metadata and lesson order.** Present the proposed course title, `status`, `platform`, `url`, `target_period`, `estimated_hours`, linked `skills`, and ordered lesson titles (`01-...`, `02-...`).
3. **Preview offline ingestion.** Call `ingest_course` with `execute: false` (passing local vault-relative `source_path` entries and/or inline `content` entries, plus `overwrite: true` only when intentionally updating existing lessons).
4. **Confirm and write.** Show the created/updated course index and lesson paths, diffs, any empty-transcript warnings, and `versions`. Run `ingest_course` with `execute: true` and `versions` only after explicit confirmation.

## Rules

- `ingest_course` is strictly offline and strips BOM, `WEBVTT` headers, `NOTE`/`STYLE`/`REGION` blocks, SRT cue numbers, timestamp arrows, inline HTML/ASS tags, and rolling auto-caption duplicates automatically.
- Never attempt credentialed scraping behind paywalled course platforms.
- Never write to the vault before the user confirms the preview.
