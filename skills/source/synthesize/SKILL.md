---
name: synthesize
description: Synthesize marked passages and reading notes from a book into concept notes in your Obsidian life vault — inspect reading progress and highlights, propose new concepts or extensions to existing concepts, and record chapter summaries or reading notes. Use when the user says "synthesize this book", "turn my highlights into concept notes", "extract concepts from chapter 3", or "add reading notes".
argument-hint: '<book> [chapter]'
---

# Synthesize concept notes from a source

Turn bolded and highlighted passages, page summaries, reading notes from a book, or completed online course lessons (`3.Resources/0.Raw/Courses/`, `raw_role: course-index | lesson`) into durable concept notes under `3.Resources/`.

## Flow

1. **Inspect progress and marks.**
   - For books: call `reading_progress` to see which chapters are read or distilled, then call `marked_passages` (or `find_passages` for a specific idea) to retrieve the user's highlights, bolded passages, and summaries.
   - For online courses: call `list_raw` or `list_notes` under `3.Resources/0.Raw/Courses/` and `read_note` on the course index and completed lesson notes (`raw_role: lesson`).
2. **Check existing concepts.** Call `list_notes` and `search` (and `read_note` on close matches) to see whether an idea already has a concept note that should be extended rather than duplicated.
3. **Propose concepts.** Present a concise list of candidate concepts to the user:
   - **New concept** (`create_concept`): title, core claim in the user's own words, and grounding `passages` (`{ note: "3.Resources/0.Raw/.../<chapter-or-lesson>.md", quote: "..." }`) from the book or completed course lesson notes so `Course -> Concept -> Expression` lineage stays intact (reserve `from_notes` for the learner's own non-raw study notes).
   - **Extend existing concept** (`extend_concept`): existing note path and the new evidence/angle from this source.
   - **Optional chapter bookkeeping**: `add_reading_notes`, `write_summary`, or `mark_read` if the user wants to record chapter-level notes or mark a chapter read.
4. **Preview, confirm, execute.** **Ask** the user which concepts to keep, merge, or drop. For each approved write, preview with `execute: false`, show the diff and any warnings, get confirmation, and execute with `execute: true` (passing the preview's `versions` for tools that return them, such as `extend_concept` and `add_reading_notes`).

## Rules

- Ground every concept in passages returned by `marked_passages`, `find_passages`, or `read_note` — never invent quotes or page numbers.
- Prefer extending an existing concept note (`extend_concept`) over creating a near-duplicate (`create_concept`).
- Reach the vault only through the `life-vault` MCP tools and never write before the user confirms.
