---
name: process-notes
description: Process personal raw notes in your Obsidian life vault — categorize and file Markdown notes and handwritten daily note photos or scanned PDFs from 0.Inbox/ into projects, workstreams, areas, or resources, archive handwritten pages into 3.Resources/0.Raw/Handwritten/, and distill ideas into new or extended concept notes. Use when the user says "process my notes", "process my inbox", "categorize raw notes", "file these notes", "distill raw notes", "process my handwritten notes", or "turn my inbox notes into concepts".
argument-hint: '[note-path | inbox | out_of_place]'
---

# Process raw vault notes

Turn raw personal notes — Markdown notes, handwritten daily note photos (`.png`, `.jpg`/`.jpeg`, `.webp`, up to 10 MiB), and scanned handwritten PDFs (`.pdf`, up to 25 MiB) in `0.Inbox/`, `out_of_place`, or user-selected paths — into organized PARA notes under projects, workstreams, areas, or resources, archived handwritten daily notes under `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/`, and/or durable concept notes under `3.Resources/`.

## Flow

1. **Inspect raw Markdown notes, handwritten photos, and scanned PDFs.**
   - Call `list_notes` (for example `bucket: "inbox"` or `bucket: "out_of_place"`) and `read_note` on each candidate Markdown note.
   - Call `list_inbox_images` to find unprocessed handwritten daily note photos and scanned `.pdf` files (with `pageCount`) in `0.Inbox/`. For each image, call `read_inbox_image` to inspect the handwriting directly via multimodal vision. For a `.pdf`, call `read_inbox_image` with `page: 1`, `page: 2`, ... up to `pageCount` to inspect each rasterized page within the 10 MiB MCP image cap (never read vault files directly off disk).
   - Group multi-page handwritten photos and/or scanned PDFs belonging to the same daily note date (`YYYY-MM-DD`) in page order before proposing actions.
2. **Survey vault structure and existing concepts.**
   - Call `list_notes` for `bucket: "projects"`, `bucket: "areas"`, and `bucket: "resources"` to see existing projects (`1.Projects/<Project>`), workstreams (`1.Projects/<Project>/Workstreams/<Workstream>`), areas (`2.Areas/<Area>`), and resource folders (`3.Resources/<Topic>`).
   - Call `list_notes` with `concept: true` and `search` (and `read_note` on close matches) to find existing concept notes that should be extended rather than duplicated.
   - If a raw note references a book or article under `3.Resources/0.Raw/`, optionally call `find_passages` to locate verbatim grounding quotes.
3. **Propose actions for each raw note.** Present a concise plan covering:
   - **Handwritten daily note photos and scanned PDFs** (`archive_handwritten_note` + PARA/concept distillation):
     - Archive the ordered page image(s) and/or scanned PDF(s) and full transcription into `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/` (`note.md` + `p1.<ext>`, `p2.<ext>`, ...; each scanned PDF page is rasterized into ordered `.png` files and the original `.pdf` is removed from `0.Inbox/`), passing the planned or existing `distilled` vault paths so `note.md` links to every distilled output.
     - Distill extracted project/workstream/area/resource notes with `capture` (targeting the appropriate PARA folder) and/or distill concept ideas with `create_concept` / `extend_concept` (setting `from_notes` to `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/note.md`).
   - **Categorize & file Markdown notes** (`file_note`): recommend the best PARA destination:
     - **Project** (`1.Projects/<Project>`): belongs to a time-bound effort with an end and definition of done.
     - **Workstream** (`1.Projects/<Project>/Workstreams/<Workstream>`): belongs to a distinct part of a project (such as a folder workstream).
     - **Area** (`2.Areas/<Area>`): belongs to an ongoing standard or responsibility with no end date.
     - **Resource** (`3.Resources/<Topic>`): reference material or topic notes not tied to a single project.
     - If no matching project, workstream, or area exists yet, flag the gap and suggest creating the container with the `organize-projects` skill before filing.
   - **Distill into concept notes**:
     - **Extend existing concept** (`extend_concept`): preferred when a related concept already exists — propose `from_notes`, any new `core_assertions`, and optional verbatim `passages`.
     - **New concept** (`create_concept`): propose `title`, `summary` in the user's own words, `core_assertions` (1–6 concrete claims about the idea), `forbidden_buzzwords` (0–5 jargon terms), `from_notes` naming the originating raw note(s), and optional `passages` when quoting `3.Resources/0.Raw/`.
   - **Write ordering**:
     - When a Markdown raw note will be **both filed and distilled**, execute `file_note` first so `from_notes` links to the note's final vault path.
     - When a handwritten daily note will be **archived and distilled**, execute `archive_handwritten_note` **first** (passing planned `distilled` paths) so `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/note.md` exists on disk before `create_concept` / `extend_concept` validates `from_notes`, then execute `capture` / `create_concept` / `extend_concept`.
4. **Preview, confirm, execute.** **Ask** the user which archives, moves, captures, and concepts to keep, adjust, or skip. For each approved write, preview with `execute: false`, show the diff and any warnings (such as planned-link warnings from `archive_handwritten_note`, relative-link warnings from `file_note`, or assertion/buzzword warnings from `create_concept`), get confirmation, and execute with `execute: true` (passing the preview's `versions` for `extend_concept`).

## Rules

- Prefer filing or capturing into an existing project, workstream, area, or resource folder over inventing ad-hoc folders.
- Prefer extending an existing concept note (`extend_concept`) over creating a near-duplicate (`create_concept`).
- Ground every concept in the user's raw note (`from_notes`) and/or verbatim quotes from `find_passages` — never invent quotes or facts.
- Reach the vault only through the `life-vault` MCP tools and never read, move, or write notes or images directly before the user confirms.
