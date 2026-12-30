---
doc_type: decision
id: DEC-AIC-0096
title: "Add presentation expression workflow, universal personal-note slide gate, offline slide export, and expandable presentation hubs in vault-view"
summary: "Extends type: expression (DEC-AIC-0095) with presentation containers (expression_kind: presentation) and ordered type: slide notes, enforces a universal non-empty ## Personal Note gate on all slide writes including structural slides, adds preview-then-confirm presentation MCP tools, offline askesis slides export (--format bundle|dir|json), the write-presentation skill, and first-class expandable Presentation hubs with concentric stadium progress rings and 16:10 folded slide cards in vault-view."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-30
links: ["DEC-AIC-0009","DEC-AIC-0025","DEC-AIC-0052","DEC-AIC-0061","DEC-AIC-0062","DEC-AIC-0088","DEC-AIC-0089","DEC-AIC-0095","EVID-AIC-0001"]
tags: ["kind/decision","topic/architecture","topic/vault-mcp","topic/cli","topic/vault-view"]
---

# DEC-AIC-0096: Add presentation expression workflow, universal personal-note slide gate, offline slide export, and expandable presentation hubs in vault-view

## Context

Building on first-class expressions (DEC-AIC-0095), Askesis supported article and blog expression via write-blog-post, but had no structured workflow for conference presentations. Technical speakers who author decks in external repositories (such as Slidev + PushBased talk-kit) needed a repo-agnostic vault representation for per-slide personal notes, speaker talking points, and slide prompts without outsourcing human synthesis, plus a first-class expandable Presentation hub in vault-view matching Books and Video Courses (DEC-AIC-0089).

## Decision

1. **Presentation container & ordered slide model (`libs/vault/domain`, `libs/vault/application`)**: Model a presentation as an index note (`type: expression`, `expression_kind: presentation`, defaulting to `2.Areas/Public Speaking/<Title>/index.md` and recognized anywhere in PARA including `1.Projects/`) plus one ordered Markdown file per slide (`type: slide`, `status: idea | prompted | ready`, `order`, `phase`, `slide_type`, `slide_of`, `from_concepts`, `from_notes`, `## Personal Note`, optional `## Speaker Notes` and `## Slide Prompt`). Exclude slides from `concept`, `raw`, `rawRole`, `expression`, `due_for_review`, `record_session`, and `list_raw`.
2. **Universal `FR-002` personal-note gate**: Enforce in `libs/vault/domain` (`slideWriteProblems` invoked unconditionally by `checkNoteWrite`) across all slide write paths (`upsert_slide`, `edit_note`, and `set_frontmatter`) that no slide — including structural `PHASE` and `END` slides — may transition to `prompted` or `ready` or persist a `## Slide Prompt` while `## Personal Note` is empty, whitespace-only, or HTML-comment-only. Branch `type: slide` and `type: expression` status validation ahead of PARA path rules in both `write-checks.ts` and `frontmatter.ts`.
3. **Preview-then-confirm MCP tools & writing skill (`apps/vault-mcp-server`, `skills/writing/write-presentation/`)**: Expose `list_presentations`, `create_presentation`, `upsert_slide` (`execute: false` preview returning `versions` -> `execute: true` with `versions`, per DEC-AIC-0009), and `export_presentation_slides` in the `writing` profile. Wire `write-presentation` into `.agents/definitions/writing.json` to discover optional personas in `2.Areas/Writing/Personas/` and draft talk-kit-aware slide prompts and speaker notes while keeping vault Markdown repo-agnostic.
4. **Deterministic offline CLI export (`libs/askesis/adapter-vault-mcp`, `apps/cli`)**: Add `askesis slides export <presentation> [--format bundle|dir|json] [--out <path>]` accessing the vault exclusively through `@askesis/adapter-vault-mcp` (`export_presentation_slides`), supporting single Markdown bundles, per-slide numbered directories with `README.md` manifests, and JSON output.
5. **Expandable Presentation hubs & 16:10 folded slide cards in `vault-view` (`libs/vault-view/*`, `apps/vault-view`)**: Render Presentations as `34x22` (`rx=11`) `--expression` stadium hubs with concentric `46x34` (`rx=17`) 2-tier progress rings (`ready` emerald + `prompted` cyan), slide-screen glyphs, top-right count badges, radial expansion of `16x10` (`16x11`, `rx=2.5`) slide cards (`idea` hollow dashed, `prompted` cyan, `ready` emerald with checkmark, hollow amber `--slip` dot when missing a personal note), independent top-level rendering even when stored inside `1.Projects/`, aggregated hub and slide-level `Raw -> Concept -> Slide -> Presentation` lineage, and `GraphPresentationDetailCompositeComponent` / `GraphSlideDetailCompositeComponent` detail drawers.

## Consequences

- Human synthesis remains strictly enforced in domain code on every slide write path, preventing AI agents from generating slide prompts without user-authored personal notes.
- Presentations stored inside `1.Projects/<Project>/` render as independent top-level Presentation hubs linked to their parent Project without cluttering loose orange project notes.
- Speakers can iterate locally via `write-presentation` and export deterministic prompt packs offline with `askesis slides export` for any external slide engine.
- Existing Books, Video Courses, Projects, Workstreams, Plans, Habits, `write-blog-post`, and Tier 2 sparring privacy boundaries (DEC-AIC-0025) remain unchanged.

## Alternatives Considered

- **Exempting `PHASE` and `END` slides from the personal-note gate**: Rejected because structural transitions and closing calls-to-action still carry the speaker's narrative intent; requiring at least one line keeps the invariant universal and eliminates tag-spoofing bypasses.
- **Coupling stored vault Markdown to Slidev / `talk-kit` frontmatter**: Rejected so vault notes remain durable, repo-agnostic Markdown while `talk-kit` conventions live in the `write-presentation` skill and export formatting.
- **Folding Presentations inside `1.Projects/<Project>/` into the Project hub**: Rejected because Presentations are first-class Expression containers with their own folded slide rings and progress metrics.
