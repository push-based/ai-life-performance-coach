---
name: generate
description: Practice pre-reveal generation on a concept note or raw chapter in your Obsidian life vault — make an honest attempt before seeing the answer, then check and correct every core assertion and record the generate session. Use when the user says "generate on this concept", "test my guess before reading", "run a generate session", or "try to recall before checking".
argument-hint: '<note>'
---

# Generate before revealing

Build stronger encoding by asking the learner to generate an answer in their own words _before_ revealing the note's core assertions, then grading each assertion honestly (`got it`, `wrong`, or `missed`) and recording the session.

## Flow

1. **Locate the target note.** Use `climb`, `list_notes`, `search`, or `list_topics` to resolve the concept note (or raw chapter) the user named, then call `read_note` to inspect its title and core assertions internally.
2. **Prompt without leaking.** Present only the concept title (or chapter framing) and ask the learner to attempt an explanation in their own words (at least 10 words, or `/idk` if they truly do not know). Record the ISO timestamp (`attempted_at`) when they submit their attempt.
3. **Reveal and mark assertions.** Only _after_ the learner attempts (or says `/idk`), record `revealed_at` and show the note's core assertions. Walk through each assertion with the learner and mark it `got it`, `wrong` (with a short correction in their own words), or `missed`.
4. **Preview, confirm, execute.** Call `record_session` with `kind: "generate"`, `tier: 1`, `challenge`, `answer`, and the `generate` payload (`attempted_at`, `revealed_at`, `idk`, `marks`), with `execute: false` first. Show the preview, **ask** for confirmation, and only then call `record_session` with `execute: true`.

## Rules

- Never reveal the note's body or core assertions before the learner submits their attempt (or `/idk`).
- Ensure `attempted_at` is strictly before `revealed_at` and every `wrong` mark carries a correction.
- Reach the vault only through the `life-vault` MCP tools and never write before the user confirms.
