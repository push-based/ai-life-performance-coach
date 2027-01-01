---
name: import-reading
description: Bulk-import existing reading histories into `2.Areas/Reading/Library/` from Goodreads CSV exports, structured Markdown reading lists, or Polish `lubimyczytac.pl` user profile shelves read via `chrome-devtools-mcp` in the user's visible browser session, with offline deduplication and preview-then-confirm writes via `import_reading`. Use when the user says "import my Goodreads CSV", "import this reading list", "import my lubimyczytac.pl profile", or "bulk import books".
argument-hint: '<goodreads-csv | markdown | lubimyczytac-url>'
---

# Import Reading Library (Goodreads CSV, Markdown, & lubimyczytac.pl)

Import existing reading histories offline with deterministic deduplication and preview-then-confirm safety.

## Workflow

1. **Choose the import source**:
   - **Goodreads CSV (`format: "goodreads-csv"`)**: Ask the user for the CSV text (or paste/provide the export). Pass it directly to `import_reading` with `format: "goodreads-csv"`.
   - **Markdown reading list (`format: "markdown"`)**: Accept bulleted/checkbox lists or Markdown tables and pass the text to `import_reading` with `format: "markdown"`.
   - **`lubimyczytac.pl` profile (`format: "json"`)**:
     - Use the browser tools (`list_pages`, `new_page`, `navigate_page`, `take_snapshot`, `click`, `wait_for`, `evaluate_script`) in the user's **visible browser session** to open the user's `lubimyczytac.pl` profile shelves.
     - **Never** bypass login, cookie consent, CAPTCHA, or anti-bot gates. If a login, consent banner, or verification gate appears, stop and ask the user to complete it directly in the visible browser window, then continue once they confirm.
     - Extract structured records (`title`, `author`, `shelf`, `categories`, `rating`, `ratingScale: 10`, `totalPages`, `dateRead`, `url`) for each shelf (_Przeczytane_, _Teraz czytam_, _Chcę przeczytać_, _Porzucone_, _Wstrzymane_ / _Odłożone_).
     - Pass the extracted array to the strictly offline `import_reading` tool with `format: "json"` and `records`.
2. **Verify deterministic mapping & preview**:
   - `import_reading` runs strictly offline (`life-vault` makes zero network calls), maps Goodreads and Polish `lubimyczytac.pl` shelves to `read` / `reading` / `planned` / `paused` / `dropped`, normalizes 10-point ratings (`1..10`) to 5-point ratings (`1..5`), infers `format` and `track` (`growth | fun`) from categories, and deduplicates against existing vault notes and intra-batch duplicates.
   - Always call `import_reading` with `execute: false` first.
   - Show the user:
     - Every book to be created, explicitly highlighting any item where `inferredTrack: true` so the user can confirm or override `growth` vs. `fun` before writing.
     - All `skippedDuplicates` (existing notes, intra-batch duplicates, or path collisions) and any warnings.
3. **Confirm and write**:
   - If the user adjusts any `track` (`growth` / `fun`), `format`, or `status`, re-run the preview with their overrides.
   - Only after explicit user confirmation, call `import_reading` with `execute: true` and the preview `versions`.
   - Optionally call `reading_analytics` afterward to show the updated library totals.

## Rules

- Keep all browser access in the harness (`chrome-devtools-mcp`); `life-vault` remains strictly offline.
- Never overwrite existing `type: reading` notes during bulk import.
- Always confirm inferred `growth` vs. `fun` track classifications with the user during preview.
