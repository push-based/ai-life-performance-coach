---
name: elaborate
description: Deepen a concept note in your Obsidian life vault through why, connect, and apply elaboration questions in the learner's own words, then record the elaborate session. Use when the user says "elaborate on this concept", "connect this idea to my work", "why does this concept matter", or "run an elaborate session".
argument-hint: '<note>'
---

# Elaborate a concept note

Turn passive understanding into durable mental models by asking three own-words questions — **why** it matters, what it **connects** to, and where to **apply** it — then appending the verified elaborations to the concept note.

## Flow

1. **Locate and read the concept.** Use `climb`, `list_notes`, `search`, or `list_topics` to resolve the concept note, then call `read_note` to understand its core assertions and existing elaborations.
2. **Ask the three elaboration questions one by one:**
   - **why**: Why does this mechanism or principle work, or why does it matter? Check that the learner gives a real reason in their own words (not copied from the note).
   - **connect**: How does this connect to another note in the vault (search with `search` or `list_notes` if helpful) or to a named thing from the learner's own work?
   - **apply**: Where concretely (a named project, file, team, or decision) will the learner apply this?
3. **Push back gently on vague or copied answers.** If an answer copies phrasing from the note or omits a concrete link/place, ask the learner to rephrase in their own words before moving on.
4. **Preview, confirm, execute.** Call `record_session` with `kind: "elaborate"`, `tier: 1`, and the `elaborate.answers` array (`why`, `connect`, `apply`, with `links` / `named` as applicable) using `execute: false`. Show the preview, **ask** for confirmation, and only then call `record_session` with `execute: true`.

## Rules

- Keep every elaboration strictly in the learner's own words — never write the answers for them.
- Reach the vault only through the `life-vault` MCP tools and never write before the user confirms.
