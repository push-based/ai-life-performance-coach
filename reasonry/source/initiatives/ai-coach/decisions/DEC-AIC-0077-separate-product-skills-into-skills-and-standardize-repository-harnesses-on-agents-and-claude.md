---
doc_type: decision
id: DEC-AIC-0077
title: "Separate product skills into skills/ and standardize repository harnesses on .agents/ and .claude/"
summary: "Moves the 11 user-facing product skills to top-level skills/ registered via .agents/skills.json and .claude/skills/, keeps contributor skills in .agents/skills/, removes unused harness folders, and trims root configuration clutter."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-11
links: ["DEC-AIC-0001","DEC-AIC-0050","DEC-AIC-0060","DEC-AIC-0067"]
tags: ["kind/decision","topic/planning-skills","topic/governance","topic/architecture"]
---

# DEC-AIC-0077: Separate product skills into skills/ and standardize repository harnesses on .agents/ and .claude/

## Context

Previously, `.agents/skills/` mixed 11 user-facing product skills (`vault-planning`, `plan-*`, `add-task`, `set-goal`, `organize-projects`, `review-period`, `decide-rank`) with 10 contributor skills (`create-issue`, `package-readme`, `root-readme`, `nx-*`, `link-workspace-packages`, `monitor-ci`), and the repository root held 32 tracked entries including six agent-tool folders (`.agents/`, `.claude/`, `.codex/`, `.cursor/`, `.gemini/`, `.opencode/`, `opencode.json`) plus Copilot copies under `.github/` (observed: repository @ 2026-12-11). Only Antigravity (`.agents/`) and Claude Code (`.claude/`) are actively maintained; keeping five extra harness directories added symlink maintenance (`DEC-AIC-0060`, `DEC-AIC-0067`) and obscured the product surface.

## Decision

1. **Separate product skills into top-level `skills/`.** Move the 11 user-facing coach and vault skills plus `skills/README.md` into `skills/`, leaving the 10 contributor skills in `.agents/skills/`. This amends point 1 of `DEC-AIC-0050`.
2. **Standardize on `.agents/` (Antigravity) and `.claude/` (Claude Code) only.** Register `skills/` in `.agents/skills.json` (`{ "entries": [{ "path": "skills" }] }`) so Antigravity discovers both product and contributor skills with zero symlinks or copies. Keep relative symlinks in `.claude/skills/` pointing to `../../skills/<product-skill>` and `../../.agents/skills/<contributor-skill>`. Remove `.codex/`, `.cursor/`, `.gemini/`, `.opencode/`, `opencode.json`, and `.github/{agents,prompts,skills}/`. This amends the five-harness symlink requirement in `DEC-AIC-0060` and `DEC-AIC-0067`.
3. **Clean up repository root clutter.** Inline `.prettierrc` and `commitlint.config.mjs` into `package.json`, remove `.vscode/` and empty `docs/kb-template-handoff/`, move `ARCHITECTURE.md` to `docs/architecture.md` (preserving the `/architecture` Docusaurus route), and move `.mcp.example.json` and `coach.config.example.json` into `examples/`.

## Consequences

- Visitors and skill installers immediately distinguish product skills (`skills/`) from contributor tooling (`.agents/skills/`).
- Repository root drops from 32 tracked entries to 25, with only two agent dot-directories (`.agents/` and `.claude/`).
- Adding a new product skill requires only one folder in `skills/` and one symlink in `.claude/skills/`; Antigravity picks it up automatically via `.agents/skills.json`.
- Other Agent Skills harnesses can still consume `skills/` directly, but this repository no longer commits harness-specific wrappers for Codex, Cursor, Gemini CLI, OpenCode, or Copilot.
- Docusaurus (`apps/docs/src/sources.mjs`, `sidebars.mjs`), `apps/vault-mcp-server/src/mcp/profiles.test.ts`, and documentation links are updated to the new paths.

## Alternatives Considered

- **Keep all skills in `.agents/skills/` and delete only unused harness folders.** Rejected: leaves product planning skills tangled with Nx and contributor workflow skills, hurting both repository clarity and external skill installation.
- **Keep all five harness directories synced via symlinks.** Rejected: unverified harnesses drifted and added maintenance overhead with no active users in this repository.
