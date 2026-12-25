---
name: group
description: Sort a book's concept notes into 2 to 7 named groups and map how groups build on each other, then write the book's structure note in your Obsidian life vault. Use when the user says "group concepts for this book", "organize this book's concepts", "build a structure note", or "map how these ideas connect".
argument-hint: '<book>'
---

# Group concepts into a book structure

Help the user organize a book's concept notes into 2–7 meaningful groups and declare which groups build on which, then save the result as the book's structure note.

## Flow

1. **Gather the book's concepts.** Call `reading_progress`, `list_notes`, `list_topics`, and `search` to find all concept notes linked to the book, and `read_note` on any existing structure note or ambiguous concepts. Present the concept list to the user.
2. **Let the user build the structure first.** **Ask** the user to sort every concept note from the book into 2–7 named groups in their own words and declare directional `builds_on` edges (`from` → `to`) showing which groups depend on earlier ones. Never propose a structure or group names before the user draws their own (`DEC-AIC-0042`).
3. **Question and refine together.** Once the user supplies their groups and layers, you may ask up to three brief questions about gaps, overlaps, or missing dependencies — without proposing replacements — and let the user adjust their structure if they choose.
4. **Preview, confirm, execute.** Call `write_structure` with `execute: false`, show the exact structure note preview and any warnings, **ask** for confirmation, and execute with `execute: true` and the preview's `versions`.

## Rules

- Never propose a structure, group names, or `builds_on` edges before the user supplies their own (`DEC-AIC-0042`).
- Keep between 2 and 7 groups so the structure stays scannable and memorable.
- Every concept note for the book must appear in exactly one group; call out any unassigned concepts before writing.
- Reach the vault only through the `life-vault` MCP tools and never write before the user confirms.
