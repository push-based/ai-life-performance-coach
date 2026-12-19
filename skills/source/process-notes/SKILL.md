---
name: process-notes
description: Process personal raw notes in your Obsidian life vault — categorize and file notes into projects, workstreams, areas, or resources, and distill ideas into new or extended concept notes. Use when the user says "process my notes", "process my inbox", "categorize raw notes", "file these notes", "distill raw notes", or "turn my inbox notes into concepts".
argument-hint: '[note-path | inbox | out_of_place]'
---

# Process raw vault notes

Turn raw personal notes (such as notes in `0.Inbox/`, `out_of_place`, or user-selected notes) into organized PARA notes under projects, workstreams, areas, or resources, and/or durable concept notes under `3.Resources/`.

## Flow

1. **Inspect raw notes.** Call `list_notes` (for example `bucket: "inbox"` or `bucket: "out_of_place"`) to find candidate raw notes, or use the note path(s) the user named. Call `read_note` on each candidate note.
2. **Survey vault structure and existing concepts.**
   - Call `list_notes` for `bucket: "projects"`, `bucket: "areas"`, and `bucket: "resources"` to see existing projects (`1.Projects/<Project>`), workstreams (`1.Projects/<Project>/Workstreams/<Workstream>`), areas (`2.Areas/<Area>`), and resource folders (`3.Resources/<Topic>`).
   - Call `list_notes` with `concept: true` and `search` (and `read_note` on close matches) to find existing concept notes that should be extended rather than duplicated.
   - If a raw note references a book or article under `3.Resources/0.Raw/`, optionally call `find_passages` to locate verbatim grounding quotes.
3. **Propose actions for each raw note.** Present a concise plan covering one or both of:
   - **Categorize & file** (`file_note`): recommend the best PARA destination:
     - **Project** (`1.Projects/<Project>`): belongs to a time-bound effort with an end and definition of done.
     - **Workstream** (`1.Projects/<Project>/Workstreams/<Workstream>`): belongs to a distinct part of a project (such as a folder workstream).
     - **Area** (`2.Areas/<Area>`): belongs to an ongoing standard or responsibility with no end date.
     - **Resource** (`3.Resources/<Topic>`): reference material or topic notes not tied to a single project.
     - If no matching project, workstream, or area exists yet, flag the gap and suggest creating the container with the `organize-projects` skill before filing.
   - **Distill into concept notes**:
     - **Extend existing concept** (`extend_concept`): preferred when a related concept already exists — propose `from_notes`, any new `core_assertions`, and optional verbatim `passages`.
     - **New concept** (`create_concept`): propose `title`, `summary` in the user's own words, `core_assertions` (1–6 concrete claims about the idea), `forbidden_buzzwords` (0–5 jargon terms), `from_notes` naming the originating raw note(s), and optional `passages` when quoting `3.Resources/0.Raw/`.
   - When a raw note will be **both filed and distilled**, file it first (`file_note`) so `from_notes` links to the note's final vault path.
4. **Preview, confirm, execute.** **Ask** the user which moves and concepts to keep, adjust, or skip. For each approved write, preview with `execute: false`, show the diff and any warnings (such as relative-link warnings from `file_note` or assertion/buzzword warnings from `create_concept`), get confirmation, and execute with `execute: true` (passing the preview's `versions` for `extend_concept`).

## Rules

- Prefer filing into an existing project, workstream, area, or resource folder over inventing ad-hoc folders.
- Prefer extending an existing concept note (`extend_concept`) over creating a near-duplicate (`create_concept`).
- Ground every concept in the user's raw note (`from_notes`) and/or verbatim quotes from `find_passages` — never invent quotes or facts.
- Reach the vault only through the `life-vault` MCP tools and never move or write notes before the user confirms.
