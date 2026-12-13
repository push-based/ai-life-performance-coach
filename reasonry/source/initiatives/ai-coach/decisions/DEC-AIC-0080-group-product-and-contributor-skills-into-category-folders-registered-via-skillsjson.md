---
doc_type: decision
id: DEC-AIC-0080
title: "Group product and contributor skills into category folders registered via skills.json"
summary: "Groups product skills into skills/{planning,organizing,deciding} and contributor skills into .agents/skills/{repo,nx}, registers all five category folders in .agents/skills.json, updates .claude/skills/ symlinks, and reflects the layout in root README.md."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-12
links: ["DEC-AIC-0050","DEC-AIC-0077","DEC-AIC-0078","DEC-AIC-0079"]
tags: ["kind/decision","topic/planning-skills","topic/governance","topic/architecture"]
---

# DEC-AIC-0080: Group product and contributor skills into category folders registered via skills.json

## Context

`DEC-AIC-0077` separated the 11 product skills into top-level `skills/` and kept the 10 contributor skills in `.agents/skills/`, and `DEC-AIC-0078` and `DEC-AIC-0079` introduced dedicated `planning` (`--profile planning`) and `organize-projects` (`--profile organizing`) harness agents. Both `skills/` and `.agents/skills/` remained flat, mixing planning, organizing, and decision-ranking product skills together, and mixing repo-specific contributor workflows with Nx workspace/CI skills (observed: repository @ 2026-12-12).

## Decision

1. **Group product skills by agent/domain under `skills/`.** Move the 9 planning skills into `skills/planning/`, `organize-projects` into `skills/organizing/`, and `decide-rank` into `skills/deciding/`. Remove the Claude-prefixed `allowed-tools` field from `skills/deciding/decide-rank/SKILL.md` so every product skill follows the agent-neutral frontmatter contract in `skills/README.md`.
2. **Group contributor skills by purpose under `.agents/skills/`.** Move `create-issue`, `package-readme`, and `root-readme` into `.agents/skills/repo/`, and move the 7 Nx/workspace skills (`nx-*`, `link-workspace-packages`, `monitor-ci`) into `.agents/skills/nx/`.
3. **Register every category folder in `.agents/skills.json` and update `.claude/skills/` symlinks.** Because Antigravity scans each `skills.json` entry one level deep, `.agents/skills.json` lists all five category directories (`skills/planning`, `skills/organizing`, `skills/deciding`, `.agents/skills/repo`, `.agents/skills/nx`). Relative symlinks in `.claude/skills/` stay one level deep and point to the new grouped paths.
4. **Resolve grouped skill paths in vault-mcp-server and document the layout.** Update `resolveSkillFolder` in `apps/vault-mcp-server/src/mcp/agents.ts` (and `profiles.test.ts`), regenerate `.agents/agents/*.md` and `.claude/agents/*.md` via `npm run agents:sync`, update Docusaurus (`apps/docs/src/sources.mjs`, `sidebars.mjs`, `package.json`), and surface the grouped directories in root `README.md` (`### Inside this repository`). This amends `DEC-AIC-0077`.

## Consequences

- Visitors and contributors can immediately see which product skills serve `planning`, `organizing`, and `deciding`, and which contributor skills are repo-specific versus Nx tooling.
- Antigravity and Claude Code continue discovering all 21 skills without duplicating files.
- Re-running `npx nx configure-ai-agents` may recreate Nx skills at the top level of `.agents/skills/`; maintainers move or prune them into `.agents/skills/nx/` if regenerated.
- External skill installers that scan only one level under `skills/` require pointing at a category directory or recursive discovery.

## Alternatives Considered

- **Keep flat directories and document groupings only in `skills/README.md`.** Rejected: directory listings in editors and GitHub still mixed unrelated agents and contributor tooling.
- **Group only `skills/` and leave `.agents/skills/` flat.** Rejected: `.agents/skills/` still mixed 3 repo workflow skills with 7 Nx skills.
