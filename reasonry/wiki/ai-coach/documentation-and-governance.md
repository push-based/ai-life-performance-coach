---
type: rule
title: "Documentation, Reasonry & Issue-First Governance"
description: "Synthesizes single-home documentation rules, Docusaurus publishing, Conventional Commits, Reasonry knowledge-base operations, and the issue-first + brownfield PRD workflow."
sources:
  - id: DEC-AIC-0001
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0001-record-important-changes-in-adrs.md
  - id: DEC-AIC-0032
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0032-publish-the-docs-with-docusaurus-from-the-markdown-where-it-lives.md
  - id: DEC-AIC-0033
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0033-write-commit-messages-as-conventional-commits.md
  - id: DEC-AIC-0060
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md
  - id: DEC-AIC-0065
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0065-migrate-the-knowledge-base-to-the-reasonry-npm-package.md
  - id: DEC-AIC-0066
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0066-standardize-the-root-readme-with-a-seven-section-product-front-door-blueprint-and-agent-skill.md
  - id: DEC-AIC-0067
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0067-adopt-an-issue-first-planning-workflow-with-the-create-issue-multi-agent-skill-and-zero-bloat-screenshot-attachment.md
  - id: DEC-AIC-0068
    resource: ../../source/initiatives/ai-coach/decisions/DEC-AIC-0068-extend-create-issue-with-a-two-stage-brownfield-new-feature-shaping-and-schema-driven-prd-workflow.md
generated:
  at: "2026-12-05T17:20:00+01:00"
  by: reasonry-synthesis
---

# Documentation, Reasonry & Issue-First Governance

## Single-Home Documentation

Every kind of documentation lives in one canonical place and is published by `apps/docs` (Docusaurus) directly from in-place Markdown (`DEC-AIC-0032`, `DEC-AIC-0060`, `DEC-AIC-0066`):

- **`README.md`**: Seven-section product front door governed by the `root-readme` skill (`DEC-AIC-0066`).
- **`docs/guide/`**: User-facing setup, commands, configuration, privacy, troubleshooting, and glossary.
- **`CONTRIBUTING.md`**: How to build, test, file issues, and contribute.
- **`ARCHITECTURE.md` & package READMEs (`apps/*/README.md`, `libs/*/*/README.md`)**: Eight-section architectural blueprint governed by the `package-readme` skill (`DEC-AIC-0060`).
- **`reasonry/`**: Architectural truth (`source/`), synthesized topic maps (`wiki/`), and brownfield PRDs (`output/documents/prd/`).

## Issue-First Planning & Brownfield PRDs

All non-trivial work starts from a GitHub issue shaped against `.github/ISSUE_TEMPLATE/*.yml` using Conventional Commits titles (`DEC-AIC-0033`) and aligned labels (`bug`, `enhancement`, `feature`) via the `create-issue` skill (`DEC-AIC-0067`, `DEC-AIC-0068`):

- **Screenshots**: Staged in `/tmp/issue-screenshots/` and attached via GitHub's native `user-attachments` CDN — never committed to git.
- **New Feature PRDs**: Both Tier 1 and Tier 2 features run an 8-phase brownfield discovery and save their schema-validated PRD to `reasonry/output/documents/prd/<slug>.md`, citing `reasonry/source/` via `_Source: <ID> §<Section>_`.

## Reasonry Decision Lifecycle

Every important change ships with a decision record in the same commit (`DEC-AIC-0001`), managed by `@push-based/reasonry` (`DEC-AIC-0065`):

- Mint new decisions via `reasonry-keeper` (`upsert_document`) or `npx reasonry upsert`, never by copying files.
- Transition from `draft` to `accepted` when committed; never rewrite accepted decisions — supersede them instead.
- Validate with `npm run kb:check` and rebuild docs with `npx nx build docs`.
