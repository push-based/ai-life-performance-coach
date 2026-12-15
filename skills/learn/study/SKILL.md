---
name: study
description: Work through a concept note's gaps and mental models in a read-only local study conversation in your Obsidian life vault to prepare for retrieval sparring. Use when the user says "study this concept", "help me understand this note", "walk me through my gaps", or "review this idea before sparring".
argument-hint: '<note>'
---

# Guided study session

Help the learner close gaps on a concept note through an interactive, read-only study conversation grounded in the note's assertions and related concepts.

## Flow

1. **Locate and inspect the concept.** Use `climb`, `list_notes`, `search`, or `list_topics` to find the concept note, and call `read_note` on it (and any recent failed session or linked concept notes if helpful).
2. **Diagnose what is unclear.** Ask the learner what feels fuzzy or which assertion tripped them up in past practice.
3. **Explain and probe.** Clarify one piece at a time using concrete examples, contrasts, and counter-examples, then ask the learner to restate the mechanism in their own words to check understanding.
4. **Suggest the next step.** When the learner feels solid, point them to the next climb step (such as `elaborate` or local sparring with the `exam` agent).

## Rules

- Keep `study` read-only — do not write or record a session unless the user explicitly switches to `generate` or `elaborate`.
- Reach the vault only through the `life-vault` MCP tools — never read or edit vault files directly.
- Keep all note content local; never send vault notes to external services.
