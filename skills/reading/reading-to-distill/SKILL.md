---
name: reading-to-distill
description: Review Reading Library items flagged as `distill_candidate: true`, link an existing raw source under `3.Resources/0.Raw/`, inspect any derived Concepts or Expressions, and prepare a clean handoff to the `source` or `writing` agent. Use when the user says "which books should I distill", "link this book to its raw file", "check my distill queue", or "hand off this book to source".
---

# Reading to Distill

Keep the `reading` agent lightweight by managing distillation flags and raw-source links while delegating ingestion, synthesis, and writing to `source` and `writing`.

## Workflow

1. **Inspect the distill queue**:
   - Call `list_reading` with `distill_candidate: true` (or unfiltered if the user wants to pick new candidates from `reading` or `read` items).
   - Call `list_raw` to check whether a matching raw book or article already exists under `3.Resources/0.Raw/`.
   - Optionally call `list_expressions` or `search` to verify existing Expressions or Concepts.
2. **Update flags or link `raw_source`**:
   - If flagging an item (`distill_candidate: true`) or attaching `raw_source` to a matched `3.Resources/0.Raw/...` path, call `upsert_reading` with `execute: false`.
   - Show the preview diff and `versions`, then execute with `execute: true` only after explicit confirmation.
3. **Hand off cleanly**:
   - If the book or article has not been converted yet, tell the user to switch to the `source` agent (`ingest` and `synthesize` skills) to convert and distill it into Concept notes.
   - If Concepts already exist and the user wants to publish a post or talk, tell the user to switch to the `writing` agent (`write-blog-post` or `write-presentation` skills).
