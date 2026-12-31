---
name: write-presentation
description: Design and refine conference talks and presentations in your Obsidian life vault — creating presentation expressions (`type: expression`, `expression_kind: presentation`) and ordered slide notes (`type: slide`), grounding them in concept notes, enforcing a user-authored `## Personal Note` on every slide, drafting speaker talking points and PushBased `talk-kit` / Slidev-aware slide prompts, and exporting offline prompt packs. Use when the user says "create a presentation", "plan a talk", "turn my slide notes into slide prompts", "draft speaker notes", "export slide prompts", or "work on my presentation slides".
argument-hint: '[presentation-title-or-path]'
---

# Write a presentation and slide prompts

Turn mastered concept notes and your own per-slide personal notes into structured speaker talking points and specialized slide prompts — while keeping human synthesis in the driver's seat and keeping stored vault Markdown repo-agnostic.

## 1. Load optional writing persona

1. Discover available personas in the vault with `list_notes` on `2.Areas/Writing/Personas` (falling back to `search` for `type: writing-persona`).
2. If one persona exists (or one is marked `default: true` and the user did not name another), call `read_note` on it and apply its voice, tone, pacing, and anti-patterns to speaker talking points and slide copy.
3. If multiple personas exist and none is named, list them and **ask** which persona to use.
4. If no persona exists yet, proceed with clear, punchy, speaker-friendly language.

## 2. Inspect existing presentations and gather source concepts

1. Call `list_presentations` to see existing presentations, slide progress (`idea`, `prompted`, `ready`), and linked concepts.
2. When starting a new talk or expanding an existing one, use `list_notes`, `search`, and `read_note` to gather relevant concept notes (`3.Resources/Concepts/`) and supporting raw notes (including completed online course lessons under `3.Resources/0.Raw/Courses/` so `Course -> Concept -> Expression` lineage is preserved via `from_concepts` and `from_notes`).
3. Align with the user on:
   - **Title & destination folder** (defaults to `2.Areas/Public Speaking/<Title>/index.md`, or inside a project folder like `1.Projects/<Project>/<Title>/index.md`).
   - **Core thesis and talk phases** (for example: `Hook`, `Problem`, `Solution`, `Demo`, `Takeaways`).
   - **Ordered slide skeletons** (`order`, `title`, `phase`, `slide_type`, `from_concepts`, `from_notes`).

## 3. Create or update the presentation (preview before write)

1. To create a new presentation and optional initial slide skeletons (`status: idea`), call `create_presentation` with `execute: false`, show the preview, and write only after confirmation with `execute: true`.
2. To add or update individual slides, call `upsert_slide` with `execute: false`, show the diff and `versions`, and write only after confirmation with `execute: true` and the returned `versions`.
3. Use `edit_note` or `set_frontmatter` only for targeted edits on existing notes, always previewing first (`execute: false`) and passing back `versions` on `execute: true`.

## 4. Enforce the personal-note gate (never outsource synthesis)

- Every slide — **including structural `PHASE` openers and `END` cards** — must have a non-empty user-authored `## Personal Note` before it can move to `status: prompted` or `status: ready` or persist a `## Slide Prompt`.
- **Never fabricate or fill in `## Personal Note` on the user's behalf.** If a slide's `## Personal Note` is empty, ask the user for at least one concrete line in their own words (their angle, tension, story, or transition beat) and save it only after they confirm.
- The vault enforces this invariant across `upsert_slide`, `edit_note`, and `set_frontmatter`.

## 5. Draft `## Speaker Notes` and `## Slide Prompt`

Once a slide has a non-empty `## Personal Note` and its linked concepts are read with `read_note`:

1. **`## Speaker Notes`**:
   - Natural spoken narration matching the user's persona (if loaded).
   - Target timing (for example `~45s` or `~90s`).
   - `(cue)` markers for click/reveal/animation beats.
   - Explicit source citations referencing the linked concept notes.
2. **`## Slide Prompt`** (aware of PushBased `talk-kit` / Slidev conventions while keeping vault Markdown repo-agnostic):
   - **Slide type tag** (for example `TITLE`, `PHASE`, `STATEMENT`, `TWO_COLUMN`, `DIAGRAM`, `CODE`, `DEMO`, `TAKEAWAY`, `END`).
   - **Headline without a trailing period** — crisp, scannable, single idea.
   - **Single visual or component brief** — one focal diagram, comparison, code callout, or metric rather than wall-of-text bullets.
   - **Setup → payoff continuity** — how this slide bridges from the previous slide and sets up the next.
3. Call `upsert_slide` with `execute: false` to preview the updated `## Speaker Notes`, `## Slide Prompt`, and `status: "prompted"` (or `"ready"` when finalized), then apply with `execute: true` and `versions` after the user confirms.

## 6. Export offline for an external slide repository

- Inspect the compiled export in-session with `export_presentation_slides`.
- For deterministic offline export to disk (single bundle, per-slide directory with `README.md` manifest, or JSON), instruct the user to run:

```sh
askesis slides export "<Presentation Title>" --format bundle --out slides-prompts.md
askesis slides export "<Presentation Title>" --format dir --out ./slide-prompts
askesis slides export "<Presentation Title>" --format json --out slides.json
```

Never write directly into an external slide repository without explicit user confirmation; keep vault files repo-agnostic.
