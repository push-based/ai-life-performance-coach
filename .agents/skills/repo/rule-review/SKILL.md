---
name: rule-review
description: Audit and score repository agent rules, skills, and agent definitions (AGENTS.md, reasonry/AGENTS.md, .agents/definitions/, .agents/skills/, skills/) for contradictions, staleness, bloat, and harness drift. Use when the user says "review our agent rules", "audit AGENTS.md", "check our skills for drift", or "run rule-review".
---

# Rule Review

Audit the repository's agent governance surface so rules stay concise, non-contradictory, accurate to the current codebase, and aligned across Antigravity and Claude Code.

## Scope

Inspect whichever subset the contributor requests (or all of them for a full audit):

- Root `AGENTS.md` and `CONTRIBUTING.md`
- `reasonry/AGENTS.md` and `reasonry/source/initiatives/ai-coach/AGENTS.md`
- `.agents/definitions/*.json`, `.agents/agents/*.md`, `.claude/agents/*.md`
- `.agents/skills.json`, `.agents/skills/{repo,nx}/*/SKILL.md`, `skills/*/*/SKILL.md`, `.claude/skills/*`

## Core Rules

1. **Read-only audit.** Report concrete findings and proposed edits; do not modify files unless explicitly asked to hand off fixes.
2. **Check precedence, not just text.** Under `reasonry/AGENTS.md`, initiative rules take precedence over workspace rules; across the repo, accepted `DEC-AIC-*` records govern documented conventions.
3. **Verify claims against reality.** Check that every file path, CLI command, skill name, and symlink named in rules actually exists.

## Scoring Rubric (1–5 per dimension)

1. **Accuracy & Freshness**: Do all referenced paths, commands, tool names, and ADR IDs match the current repository?
2. **Consistency & Non-Contradiction**: Do `AGENTS.md`, `CONTRIBUTING.md`, `skills/`, `.agents/definitions/`, and `reasonry/` agree with each other?
3. **Harness Parity & Sync**: Do `.agents/skills.json`, `.claude/skills/` symlinks, `.agents/agents/*.md`, and `.claude/agents/*.md` match `.agents/definitions/*.json` (`npm run agents:check`)?
4. **Security & Isolation**: Are `life-vault` privacy boundaries (`DEC-AIC-0074`) and zero personal path leaks (`DEC-AIC-0078`) preserved everywhere?
5. **Signal-to-Noise (Anti-Bloat)**: Are rules concrete, imperative, and free of redundant prose or duplicated documentation (`DEC-AIC-0060`)?

## Output Format

- **Scorecard**: 1–5 score for each of the 5 dimensions with a one-line justification.
- **Findings** grouped by severity (`Blocking`, `Important`, `Cleanup`), each citing exact file paths and the specific contradiction, broken reference, or bloat item.
- **Recommended Actions**: Prioritized list of targeted edits (and whether any change warrants a `DEC-AIC-*` update).
