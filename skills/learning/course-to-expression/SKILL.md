---
name: course-to-expression
description: Distill high-value Concepts from completed online course lessons, rank candidate Concepts with Basal (`rank_decisions`) to pick the strongest ideas for a blog post, social post, or presentation, and create a linked `type: expression` note preserving `Course -> Concept -> Expression` lineage. Use when the user says "turn this course into concepts", "which course concepts should I write about", "rank course concepts for a blog post", or "create an expression from this course".
argument-hint: '<course-title> [expression-kind]'
---

# Course -> Concept -> Expression synthesis & selection

Close the CODE loop for online courses: distill durable Concepts from completed lessons, rank the highest-leverage ideas with Basal, and connect them to first-class Expressions.

## Flow

1. **Inspect course, lessons, concepts, and expressions.**
   - Call `list_courses` and `list_skills` to inspect the target course's completed lessons, already-distilled concepts, and existing expressions.
   - Read completed lesson notes with `read_note` and check existing concepts with `list_notes` and `search` to avoid duplicates.
2. **Distill or extend Concepts (when needed).**
   - Propose new Concepts (`create_concept`) or extensions (`extend_concept`) grounded in the completed lesson notes via `passages` (`{ note: "3.Resources/0.Raw/Courses/.../<lesson>.md", quote: "..." }`), since raw course lessons under `3.Resources/0.Raw/Courses/` are raw material (`note.raw === true`). Reserve `from_notes` for the learner's own non-raw study notes.
   - Preview with `execute: false`, show diffs/warnings, and write with `execute: true` (passing `versions` for `extend_concept`) only after confirmation.
3. **Rank candidate Concepts with Basal.**
   - Call `climb` on the course's concepts to see mastery and climb progress, plus `list_expressions` to see what has already been published or drafted.
   - Load `decide-rank` (`skills/deciding/decide-rank/SKILL.md`) and invoke `rank_decisions` to rank candidate Concepts for the requested channel (`blog`, `linkedin`, `x`, `article`, `presentation`) by originality, learner mastery, practical impact, and audience fit.
4. **Create the linked Expression.**
   - Ask the user to confirm the chosen Concept(s), channel (`expression_kind`), title, and thesis.
   - Call `create_expression` with `execute: false` linking `from_concepts` (and optional `from_notes` for source course/lesson references) so `Course -> Concept -> Expression` lineage stays intact.
   - Execute with `execute: true` only after explicit confirmation.

## Rules

- Always link `from_concepts` on the new Expression so Graph (`/`) and `/learning` display complete `Course -> Concept -> Expression` provenance.
- Obey the loopback-only vault-context privacy policy whenever calling `rank_decisions`.
- Never write to the vault before the user confirms the preview.
