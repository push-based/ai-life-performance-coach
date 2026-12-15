---
name: progress
description: Inspect where each concept note stands on the seven-step learning climb (read, group, generate, elaborate, retrieve, space, teach), check due reviews and topics, and rebuild drifted climb summaries in your Obsidian life vault. Use when the user says "check my learning progress", "show my climb", "what should I learn next", "which concepts are due", or "rebuild climb summaries".
argument-hint: '[note or topic]'
---

# Inspect learning climb progress

Show where concept notes stand across the seven learning steps (`read`, `group`, `generate`, `elaborate`, `retrieve`, `space`, `teach`), highlight skipped steps and next actions, and repair any drifted `climb:` frontmatter summaries.

## Flow

1. **Inspect the climb.** Call `climb` (with `note` when the user named a specific concept, or omitted for all concept notes). Call `due_for_review` to see what is due today and `list_topics` if the user asks by topic.
2. **Summarize status clearly.** Report for each concept (or the requested subset):
   - completed steps with dates,
   - the recommended next step,
   - any skipped steps below a completed one,
   - whether `teach` is unlocked (requires a passed spaced review),
   - any concept whose stored `climb:` summary does not match the vault evidence.
3. **Check details if asked.** Use `list_notes`, `search`, or `read_note` when the user wants to inspect a specific concept note or locate a note by keyword.
4. **Rebuild drifted summaries (only if needed and confirmed).** If `climb` reports mismatched summaries and the user wants to fix them:
   - Call `rebuild_climb` with `execute: false` to preview the changes.
   - Show the exact notes that will be updated and **ask** for confirmation.
   - Only after confirmation, call `rebuild_climb` with `execute: true` and the preview's `versions`.

## Rules

- Reach the vault only through the `life-vault` MCP tools — never read or edit vault files directly.
- Never run `rebuild_climb` with `execute: true` before showing the preview and getting explicit confirmation.
- Keep advice grounded in vault evidence returned by `climb`, `due_for_review`, and `list_topics`.
