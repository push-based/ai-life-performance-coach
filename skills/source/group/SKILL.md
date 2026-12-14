---
name: group
description: Sort a book's concept notes into 2 to 7 named groups and map how groups build on each other, then write the book's structure note in your Obsidian life vault. Use when the user says "group concepts for this book", "organize this book's concepts", "build a structure note", or "map how these ideas connect".
argument-hint: '<book>'
---

# Group concepts into a book structure

Help the user organize a book's concept notes into 2–7 meaningful groups and declare which groups build on which, then save the result as the book's structure note.

## Flow

1. **Gather the book's concepts.** Call `reading_progress`, `list_notes`, and `search` to find all concept notes linked to the book, and `read_note` on any existing structure note or ambiguous concepts.
2. **Draft groups with the user.** Propose 2–7 named groups covering every concept note from the book, plus directional `builds_on` edges (`from` → `to`) showing which groups depend on earlier ones.
3. **Refine together.** **Ask** the user to rename groups, move concepts, or adjust `builds_on` links until the structure reflects their own mental model.
4. **Preview, confirm, execute.** Call `write_structure` with `execute: false`, show the exact structure note preview, **ask** for confirmation, and execute with `execute: true` and the preview's `versions`.

## Rules

- Keep between 2 and 7 groups so the structure stays scannable and memorable.
- Every concept note for the book should appear in a group; call out any unassigned concepts before writing.
- Reach the vault only through the `life-vault` MCP tools and never write before the user confirms.
