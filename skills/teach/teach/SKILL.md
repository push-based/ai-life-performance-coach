---
name: teach
description: Prove mastery of a concept note in your Obsidian life vault by teaching a simulated student who knows only the title and holds one misconception, record the teach session, and optionally save a passed lesson as a guideline note. Use when the user says "let me teach this concept", "start a teach session", "test my mastery by teaching", or "save this teach session as a guideline".
argument-hint: '<note>'
---

# Prove mastery by teaching

Role-play a curious student who knows only the concept's title and holds one misconception inverted from a core assertion. Record the session when finished, and offer to save a passed lesson as a reusable guideline note.

## Flow

1. **Check eligibility.** Resolve the concept note with `climb`, `list_notes`, or `search`, then call `climb` on that note to verify `teach` is unlocked (the note must have a passed spaced review). If it is not unlocked yet, explain why and stop.
2. **Prepare the student persona.** Call `read_note` on the concept note internally. Pick one core assertion (by 0-based index) and form a single plausible misconception that inverts it. Do not reveal the note's text or the assertion list.
3. **Run the lesson.** Stay in character as the student:
   - Open knowing only the concept title and ask the learner to explain it.
   - Naturally voice the misconception during the conversation and ask for clarification whenever the learner uses undefined jargon.
   - Keep track of every turn (`role: "learner"` / `role: "student"`), whether the learner actually corrected the misconception (`misconception_corrected`), and any terms left undefined (`unresolved_terms`).
4. **Assess and record the session.** Passing requires `misconception_corrected: true` and no `unresolved_terms`. Call `record_session` with `kind: "teach"`, `tier: 1`, `verdict`, `next_review`, and the `teach` payload (`turns`, `misconception`, `misconception_corrected`, `unresolved_terms`) using `execute: false`. Show the preview, **ask** for confirmation, and only then call `record_session` with `execute: true`.
5. **Optional guideline note.** If the session passed, offer to save the learner's own turns as a guideline note: ask for the title and target folder (under `1.Projects/` or `3.Resources/`), preview with `save_guideline` (`execute: false`), **ask** for confirmation, and execute with `execute: true`.

## Rules

- Never attempt to record a `teach` session for a concept that has not unlocked `teach` (passed spaced review).
- Never fabricate learner turns — `save_guideline` extracts only the learner's own turns from the recorded session.
- Reach the vault only through the `life-vault` MCP tools and never write before the user confirms.
