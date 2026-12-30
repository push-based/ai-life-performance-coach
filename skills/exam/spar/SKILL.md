---
name: spar
description: Run offline Tier 1 retrieval sparring on due or chosen concept notes in your Obsidian life vault, record the Tier 1 session, inspect sanitized Tier 2 payloads, and hand off to coach exam judge for online Tier 2 grading. Use when the user says "spar with me", "what is due for review", "quiz me on my notes", "test my recall", or "check my tier 2 payload".
argument-hint: '[note ...]'
---

# Offline Tier 1 retrieval sparring

Test recall locally on due or selected concept notes without sending any note content off the machine, record the Tier 1 verdict and next review date, and hand off to `askesis exam judge` when the user wants online Tier 2 grading.

## Flow

1. **Pick what to spar.**
   - If the user did not name a note, call `due_for_review` to see due concept notes (already interleaved by group/book) and unsparred notes.
   - If the user named specific notes, resolve them with `climb`, `list_notes`, or `search`.
   - Call `read_note` on each chosen note to read its core assertions internally.
2. **Run Tier 1 retrieval.** Present one concrete challenge per note without quoting the answer. Ask the learner to answer in their own words. Probe follow-ups if an answer is vague or misses a core assertion.
3. **Assess verdict and gaps.** Give an honest Tier 1 `pass` or `fail`, list any specific mental-model gaps, and propose the `next_review` date (`YYYY-MM-DD`).
4. **Preview, confirm, execute.** Call `record_session` with `kind: "spar"`, `tier: 1`, and the items (`note`, `challenge`, `answer`, `verdict`, `gaps`, `next_review`) using `execute: false`. Show the preview, **ask** for confirmation, and only then call `record_session` with `execute: true`.
5. **Tier 2 boundary.**
   - If the user wants to inspect exactly what would be sent to the online judge for a recorded session, call `tier2_payload` (read-only; returns only challenges, answers, and optional `core_assertions`, never note bodies).
   - Direct the user to run `askesis exam judge` explicitly in their terminal when they want online Tier 2 grading by Gemini.

## Rules

- Tier 1 sparring stays strictly local — never send full notes, paths, titles, or vault bodies to any online judge or external service.
- Never record a Tier 2 verdict (`tier: 2`) from a local sparring session; Tier 2 grading belongs exclusively to `askesis exam judge`.
- Reach the vault only through the `life-vault` MCP tools and never write before the user confirms.
