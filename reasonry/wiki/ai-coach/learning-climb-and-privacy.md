---
type: overview
title: "Learning Climb, Sparring & Privacy Boundary"
description: "Synthesizes the two-tier offline/online coaching architecture, outbound privacy boundary, four coaching styles, spaced repetition ladder, and seven-step learning climb."
sources:
  - id: DEC-AIC-0002
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0002-two-tier-coach-offline-gemma-and-zero-knowledge-gemini.md
  - id: DEC-AIC-0005
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0005-tier1-socratic-dialogue-rules.md
  - id: DEC-AIC-0006
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0006-blind-claim-extraction-and-the-verdict-rule.md
  - id: DEC-AIC-0007
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0007-schedule-reviews-on-a-fixed-ladder-from-vault-history.md
  - id: DEC-AIC-0013
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0013-set-gemma-context-window-explicitly.md
  - id: DEC-AIC-0014
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0014-anchor-tier1-on-a-focus-and-keep-the-note-out-of-the-dialogue.md
  - id: DEC-AIC-0018
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0018-keep-every-round-inside-its-chapter.md
  - id: DEC-AIC-0019
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0019-coaching-styles.md
  - id: DEC-AIC-0024
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0024-drop-a-tier1-gap-only-on-the-learners-own-words.md
  - id: DEC-AIC-0025
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0025-judge-each-answer-by-the-style-it-was-sparred-in.md
  - id: DEC-AIC-0037
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0037-track-the-climb-of-seven-learning-steps-per-concept.md
  - id: DEC-AIC-0047
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0047-pass-retrieve-and-open-teach-after-spaced-passes-in-two-styles.md
generated:
  at: "2026-12-05T17:20:00+01:00"
  by: reasonry-synthesis
---

# Learning Climb, Sparring & Privacy Boundary

## Two-Tier Architecture & Privacy Boundary

`ai-coach` splits learning into two strictly separated tiers (`DEC-AIC-0002`, `DEC-AIC-0025`):

- **Tier 1 (Offline Sparring Partner)**: Runs locally on Gemma via loopback-only Ollama with an explicit context window (`num_ctx`, default 16,384 tokens, `DEC-AIC-0013`). It reads concept notes, anchors on a single focus sentence while keeping the raw note body out of dialogue (`DEC-AIC-0014`), and runs a bounded Socratic exchange (`DEC-AIC-0005`).
- **Tier 2 (Zero-Knowledge Online Judge)**: Receives only `Tier2Payload` — challenges, learner answers, the coaching style used (`DEC-AIC-0025`), and optionally the concept's core assertions. Raw vault notes, titles, paths, and metadata never leave the machine. The judge extracts atomic claims blindly and passes only flawless answers (`DEC-AIC-0006`).

## Sparring Rules, Styles & Review Ladder

- **Concept notes only (`DEC-AIC-0018`)**: Sparring targets concept notes and their core assertions; raw chapters and book indexes are reference material only.
- **Four coaching styles (`DEC-AIC-0019`)**: `feynman`, `socratic`, `applied`, and `formal` are defined in domain code and selectable per note.
- **Gap verification (`DEC-AIC-0024`)**: A Tier 1 gap is dropped only when the learner's own words — not the coach's hints — cover it in the transcript.
- **Fixed spaced-repetition ladder (`DEC-AIC-0007`)**: Review intervals are computed purely from vault session history (fail → 1 day; Tier 1 pass → 3 days; Tier 2 passes step up 7 → 14 → 30 → 60 → 120 → 240 → 365 days).

## The Seven-Step Climb

Each concept note tracks seven ordered steps in the domain (`DEC-AIC-0037`): `read` → `group` → `generate` → `retrieve` → `elaborate` → `space` → `teach`. `retrieve` counts only on a passed Tier 1 spar, and `teach` unlocks after spaced passes across two coaching styles (`DEC-AIC-0047`).
