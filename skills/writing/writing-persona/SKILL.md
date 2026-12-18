---
name: writing-persona
description: Create, evolve, and maintain writing persona notes in your private Obsidian life vault (`2.Areas/Writing/Personas/<Name>.md`) so the `writing` agent and writing skills keep your voice, tone, structure, and style consistent across sessions. Supports multiple named personas with a default flag, extracting style rules by diffing an AI draft against your final edited text, and auditing personas for contradictions or bloat. Use when the user says "create a writing persona", "define my writing style", "update my writing persona", "extract style rules from my edits", or "audit my writing persona".
argument-hint: '<create | update | maintain> [persona-name]'
---

# Create, evolve, and maintain writing personas

Keep your writing voice consistent across blog posts, articles, books, and other long-form work by storing structured persona notes in your private Obsidian life vault under `2.Areas/Writing/Personas/<Name>.md`.

## Vault convention

- **Folder**: `2.Areas/Writing/Personas/`
- **File name**: `<Name>.md` (for example `2.Areas/Writing/Personas/Technical Blog.md`, `2.Areas/Writing/Personas/Book.md`).
- **Frontmatter schema**:

```yaml
---
type: writing-persona
name: Technical Blog
default: true
audience: Senior engineers and architects
formats:
  - blog-post
  - article
updated: 2026-12-18
---
```

- **Multiple personas**: A vault may hold several named personas (one per format or audience). Exactly one persona should have `default: true` so downstream writing skills know which persona to load when the user does not name one.
- **No checkboxes**: Use plain bullet lists (`- ...`), never task checkboxes (`- [ ]`), inside persona notes — `edit_note` refuses edits that add, remove, or change task lines.

## Locate existing personas

Before creating, updating, or maintaining a persona, discover what already exists in the vault:

1. Call `list_notes` with folder `2.Areas/Writing/Personas` (and fall back to `search` for `type: writing-persona` if the folder does not exist yet).
2. If the user did not name a persona and more than one exists, list the personas (noting which has `default: true`) and **ask** which one to work on.
3. Call `read_note` on the target persona before proposing any edit.

## Create a persona

Run a short, structured interview to bootstrap a new persona note. Skip any question the user already answered.

1. **Identity & scope**: Ask for the persona's `name` (e.g., `Technical Blog`), target `formats` (e.g., `blog-post`, `article`, `book`), primary `audience` (who reads it, what they know, what they care about), and whether it should be the `default` persona (automatically `true` if it is the first persona).
2. **Voice & tone**: Ask about point of view (`I` / `we` / `you`), formality, directness, humor, and emotional register.
3. **Structure & pacing**: Ask how openings hook the reader, preferred section and paragraph rhythm, heading style, use of code/diagrams/callouts, and how pieces close.
4. **Vocabulary & phrasing**: Ask about preferred terms, sentence length, transitions, and concrete-vs-abstract balance.
5. **Anti-patterns**: Ask what to avoid — clichés, AI-isms, filler phrases, hedging, or structural habits the user dislikes.
6. **Reference examples**: Ask for 1–3 short excerpts that capture the target voice (pasted in chat or read from existing vault notes via `read_note`), with a one-line note on why each excerpt works.
7. **Draft the note** with these sections:
   - `# <Name>`
   - `## Identity & Audience`
   - `## Voice & Tone`
   - `## Structure & Pacing`
   - `## Vocabulary & Phrasing`
   - `## Anti-Patterns`
   - `## Reference Examples`
   - `## Evolution Log` (start with `- YYYY-MM-DD: Initial persona created.`)
8. **Preview, confirm, execute**:
   - Call `capture` with `title: "<Name>"`, `folder: "2.Areas/Writing/Personas"`, `body`, and `execute: false`.
   - If the new persona takes over `default: true` from an existing persona, also preview `set_frontmatter` (`default: false`, `updated: YYYY-MM-DD`, `execute: false`) on the previous default.
   - Show the full note and any frontmatter diff, **ask** for confirmation, then execute with `execute: true` (passing `versions` to `set_frontmatter`).

## Update / evolve a persona

Support two ways to evolve an existing persona:

### A. From direct feedback

1. Call `read_note` on the target persona.
2. Turn the user's feedback (new style rules, tone shifts, examples, anti-patterns, or audience/format changes) into concise, actionable bullets placed under the matching section(s).
3. Check whether any proposed rule contradicts an existing rule in the note; flag the conflict and **ask** how to resolve it.

### B. From an AI draft vs. the user's final edited text

1. Obtain both texts: the AI draft and the user's final edited version (pasted by the user, read from a vault note via `read_note`, or read from a local file if the user points to one).
2. Call `read_note` on the target persona.
3. Compare the draft against the final edited version to extract recurring, transferable style signals — ignore one-off factual or topic edits. Look for:
   - **Openings & structure**: how the user rewrote hooks, transitions, headings, or conclusions.
   - **Voice & POV**: shifts in formality, directness, personal voice, or certainty.
   - **Cuts & anti-patterns**: phrases, hedging, clichés, or filler the user consistently deleted.
   - **Word choice & rhythm**: sentence-length tightening, preferred vocabulary, concrete replacements.
4. Present each candidate rule concisely with a brief before/after snippet from the diff, and **ask** the user which rules to add, adjust, or drop.

### Preview, confirm, execute (both paths)

1. Preview body changes with `edit_note` (`execute: false`), including a one-line dated entry appended to `## Evolution Log`.
2. Preview frontmatter updates (at minimum `updated: YYYY-MM-DD`, plus any changes to `default`, `audience`, or `formats`) with `set_frontmatter` (`execute: false`). If `default` switches to `true`, preview setting `default: false` on the previous default persona as well.
3. Show the exact before/after preview, **ask** for confirmation, and only then execute with `execute: true` and each preview's `versions`.

## Maintain / audit a persona

Run a maintenance pass to keep the persona concise, coherent, and effective for the `writing` agent:

1. Read the target persona with `read_note` (or all personas under `2.Areas/Writing/Personas` if auditing the whole set).
2. Check for:
   - **Contradictions**: rules that pull in opposite directions (for example conflicting POV, formality, or paragraph-length rules).
   - **Redundancy & bloat**: duplicate bullets across sections, overly verbose guidance that wastes prompt context, or a long `## Evolution Log` that should be trimmed to recent or major shifts.
   - **Stale examples**: reference excerpts that no longer match current rules.
   - **Schema & default hygiene**: missing frontmatter keys (`type`, `name`, `default`, `audience`, `formats`, `updated`), zero or multiple personas marked `default: true`, or accidental task checkboxes (`- [ ]`).
   - **Coverage gaps**: empty or vague `## Voice & Tone` or `## Anti-Patterns` sections.
3. Present a short audit summary grouped by issue type and propose concrete fixes (merges, prunes, rewrites, frontmatter repairs).
4. **Ask** which fixes to apply, preview all approved changes with `edit_note` and `set_frontmatter` (`execute: false`), show the diff, get confirmation, and execute with `execute: true` and the preview's `versions`.

## Rules

- **Private vault only**: Never write, copy, or commit personal writing personas or their excerpts into the public `ai-coach` repository. Personas live strictly inside the user's private Obsidian vault (`2.Areas/Writing/Personas/`).
- **No silent rewrites**: Never modify a persona note automatically in the background or without showing a preview and receiving explicit user confirmation.
- **Vault tools only**: Reach the Obsidian vault exclusively through the `life-vault` MCP tools (`list_notes`, `read_note`, `search`, `capture`, `edit_note`, `set_frontmatter`) — never touch vault files directly on disk.
- **Keep it crisp**: Prefer short, concrete, testable rules over long prose so the `writing` agent can apply the persona reliably without context bloat.
