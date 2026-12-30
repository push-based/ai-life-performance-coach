---
doc_type: decision
id: DEC-AIC-0094
title: "Standardize Askesis brand positioning, S6 vector mark, Hero Banner, and brand-assets contributor skill"
summary: "Establishes the finalized S6 pure-SVG logo mark (docs/assets/icon.svg, apps/docs/static/img/favicon.svg), single PushBased dark card Hero Banner and 1280x640 Social Preview with zero baked paragraphs, live synthetic vault-view showcase, refreshed push-based README.md and root-readme skill, and the Two-Lane brand-assets contributor skill registered across .agents/skills/repo/brand-assets/ and .claude/skills/brand-assets."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-30
links: ["DEC-AIC-0060","DEC-AIC-0066","DEC-AIC-0077","DEC-AIC-0080","DEC-AIC-0088","DEC-AIC-0093"]
tags: ["kind/decision","topic/docs","topic/governance"]
---

# DEC-AIC-0094: Standardize Askesis brand positioning, S6 vector mark, Hero Banner, and brand-assets contributor skill

## Context

Following the rename to Askesis (DEC-AIC-0093) and expansion into Expression, the public front door (README.md, docs/assets/icon.svg, docs/assets/banner.png, and Docusaurus home page) still carried legacy ai-life-performance-coach framing, a blurry multi-detail 32x32 icon, a prose-heavy raster banner, and no contributor skill governing visual consistency across README, docs, and docs/blog/ assets.

## Decision

1. **S6 pure-SVG logo mark.** Install the finalized S6 vector mark (solid crimson `#ff003c` Final Goal sun pierced by the white `#f8fafc` Askesis `A`, flanked by amber `#fb923c` Projects on the left and teal `#2dd4bf` Habits on the right inside a clipped PushBased dark rounded card) identically at `docs/assets/icon.svg` and `apps/docs/static/img/favicon.svg`.
2. **Single PushBased dark card Hero Banner, 1280x640 Social Preview, and live vault-view showcase.** Ship a deterministic HTML/SVG-rendered Hero Banner (`docs/assets/banner.png`) and matching `1280x640` OG Social Preview (`docs/assets/social-preview.png`, `apps/docs/static/img/social-preview.png`) with zero baked prose paragraphs, featuring the S6 mark, `askesis` wordmark, one-line hook, four pillars (Plan & Habits, Master & Spar, Express, Vault Graph), and terminal sparring proof, paired with a real `vault-view` showcase captured from a synthetic demo vault (`docs/assets/vault-view-showcase.png`).
3. **README.md positioning refresh and `root-readme` skill update.** Reposition `README.md` and `.agents/skills/repo/root-readme/SKILL.md` around Askesis's push-based AI wedge (Fluency Illusion vs. Askesis), elevate Express alongside Plan & Habits, Organize, Learn & Spar, and See, and preserve single-home documentation rules (DEC-AIC-0060, DEC-AIC-0066), scannable length, Docusaurus `slug: '/'` compatibility, and zero em dashes.
4. **`brand-assets` contributor skill.** Add `.agents/skills/repo/brand-assets/SKILL.md` (discoverable via `.agents/skills.json` and symlinked at `.claude/skills/brand-assets`) codifying locked PushBased + DEC-AIC-0088 palette tokens, the Two-Lane asset system (Lane A deterministic SVG/HTML-to-PNG vs. Lane B AI editorial illustrations for `docs/blog/` only with locked Prompt DNA and negative prompts), and a visual verification gate.

## Consequences

- First-time visitors immediately grasp Askesis's push-based value proposition on GitHub and Docusaurus, backed by crisp favicon legibility at 16px/32px and authentic terminal + vault-view visual proof.
- Contributors and AI agents follow one deterministic visual system for future README, docs, and blog assets without committing scratch exploration files.

## Alternatives Considered

- **Dual light/dark `<picture>` hero SVGs.** Deferred in favor of a single PushBased dark card PNG that renders consistently across GitHub dark/light themes, Docusaurus, and OG social cards.
- **Using AI image generation for logos and text banners.** Rejected: AI raster outputs blur at favicon sizes, hallucinate typography, and drift from locked DEC-AIC-0088 palette tokens.
