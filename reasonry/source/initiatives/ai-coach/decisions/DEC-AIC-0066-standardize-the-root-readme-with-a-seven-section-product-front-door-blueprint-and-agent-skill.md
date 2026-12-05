---
doc_type: decision
id: DEC-AIC-0066
title: "Standardize the root README with a seven-section product front-door blueprint and agent skill"
summary: "Extends DEC-AIC-0060 by defining a repo-specific seven-section product front-door blueprint for the root README.md, shipping it as the multi-agent root-readme skill, and relocating internal file-level provenance (Code from kb-template) to ARCHITECTURE.md."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-04
tags: ["kind/decision", "topic/docs", "topic/governance"]
links: ["DEC-AIC-0001", "DEC-AIC-0050", "DEC-AIC-0060", "DEC-AIC-0065"]
---

# DEC-AIC-0066: Standardize the root README with a seven-section product front-door blueprint and agent skill

## Context

DEC-AIC-0060 established an eight-section blueprint and reusable `package-readme` skill for package READMEs (`apps/*/README.md` and `libs/*/*/README.md`) while keeping the root `README.md` separate as the user-facing product front door. However, DEC-AIC-0060 did not define a concrete structure or agent skill for the root `README.md`. Over time, `README.md` grew to 191 lines with six tables, duplicating setup prerequisites and Obsidian plugin tables from `docs/guide/setup.md` and carrying an internal file-level `Code from kb-template` provenance table (observed: `README.md` @ 2026-12-04).

## Decision

1. **Standardize the root `README.md` on a seven-section product front-door blueprint** in this exact order:
   1. **Hero** — banner image, `# ai-coach`, badges, one-sentence value proposition, and prominent Docusaurus site link.
   2. **The problem and how ai-coach solves it** — lead with real user pain points and explain how `ai-coach` solves them across Organize (PARA), Learn (the 7-step climb), See (browser vault view), and Plan (year-to-day AI-agent planning).
   3. **See it in action** — link to the Docusaurus walkthroughs (`first-session`, `the-climb`, `vault-view`, `planning`), with at most one short terminal sparring snippet.
   4. **Quick start** — minimal copy-pasteable happy path, delegating full prerequisites, Ollama model pulls, Gemini `.env` setup, and Obsidian plugin tables to `docs/guide/setup.md`.
   5. **Why it exists & safe by design** — the personal origin story (distilled from books, articles, talks, and conversations; built first for personal use and open-sourced once it worked) paired with the three trust guarantees (one gatekeeper, preview-before-write, offline sparring).
   6. **Where to go next** — one compact link table to `docs/guide/*`, `ARCHITECTURE.md`, `reasonry/README.md`, and `CONTRIBUTING.md`.
   7. **Credits, status & license** — short kudos to Kirill and Reasonry, project status, and MIT license.
2. **Keep internal file-level provenance out of `README.md`.** Move the `Code from kb-template` file table to `ARCHITECTURE.md#code-from-kb-template` and link to it from `README.md` and `docs/guide/glossary.md`.
3. **Ship the standard as a repo-specific multi-agent skill (`root-readme`).** Store the canonical skill at `.agents/skills/root-readme/SKILL.md`, symlink it into `.claude/skills/`, `.codex/skills/`, `.cursor/skills/`, `.gemini/skills/`, and `.opencode/skills/` via relative symlinks (`../../.agents/skills/root-readme`), and list it in `.agents/skills/README.md`.
4. **Keep Docusaurus compatibility strict.** Because `apps/docs/src/sources.mjs` ingests `README.md` as the documentation site's `/` home page, every change to `README.md` must pass `npx nx build docs` with zero broken links or anchors.

## Consequences

- Root `README.md` drops from ~191 lines and six tables to a ~95-line scannable product front door with one navigation table.
- Contributors and AI agents across all five harnesses share one canonical `root-readme` skill alongside `package-readme`, preventing future drift.
- Setup prerequisites and Obsidian plugin details remain single-homed in `docs/guide/setup.md`, and `Code from kb-template` provenance lives in `ARCHITECTURE.md`.
- The `See it in action` section links directly into Docusaurus and can be polished further as visual showcases are added to `apps/docs`.

## Alternatives Considered

- **Make `root-readme` a generic cross-repository skill.** Rejected: `ai-coach`'s root `README.md` is tightly coupled to its Docusaurus `/` landing page, `docs/guide/*` single-home split, and personal origin story.
- **Leave the root `README.md` without a skill and rely on DEC-AIC-0060 prose.** Rejected: without a concrete blueprint, template, and checklist, `README.md` drifted back into duplicating `docs/guide/setup.md` and internal architecture details.
