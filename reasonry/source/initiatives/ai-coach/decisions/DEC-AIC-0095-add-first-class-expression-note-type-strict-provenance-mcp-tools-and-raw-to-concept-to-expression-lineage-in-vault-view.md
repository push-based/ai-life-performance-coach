---
doc_type: decision
id: DEC-AIC-0095
title: "Add first-class expression note type, strict provenance MCP tools, and Raw-to-Concept-to-Expression lineage in vault-view"
summary: "Introduces type: expression across vault domain, application, MCP server, and vault-view with a closed expression_kind enum (blog, linkedin, x, article, presentation), strict source-link validation, direct plus 1-hop transitive Raw-to-Concept-to-Expression lineage in graph.json, and an orthogonal pill visual grammar with an Expression lens in vault-view."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-30
links: ["DEC-AIC-0009","DEC-AIC-0025","DEC-AIC-0052","DEC-AIC-0061","DEC-AIC-0062","DEC-AIC-0088","DEC-AIC-0089","EVID-AIC-0001"]
tags: ["kind/decision","topic/architecture","topic/vault-mcp","topic/vault-view"]
---

# DEC-AIC-0095: Add first-class expression note type, strict provenance MCP tools, and Raw-to-Concept-to-Expression lineage in vault-view

## Context

Askesis modeled Capture, Organize, and Distill entities as first-class types across libs/vault/* and vault-view (Books, Video Courses, Concepts, Projects, Workstreams, Plans, and Habits per DEC-AIC-0088 and DEC-AIC-0089), but CODE's final stage — Expression (blog posts, LinkedIn posts, X posts, articles, and presentations) — had no domain type, no provenance validation, and no visual lineage in vault-view. Writing outputs were indistinguishable from ordinary notes, and users could not trace how Raw notes and Books flowed through distilled Concepts into published Expressions.

## Decision

1. **First-class `type: expression` domain model (`libs/vault/domain`)**: Recognize notes with `type: expression` anywhere in PARA without colliding with `project`, `raw`, or `concept` flags. Enforce a closed `expression_kind` enum (`blog | linkedin | x | article | presentation`), lifecycle `status` (`draft | published`, default `draft`), optional `url`, `repo_path`, and `published_on` (`YYYY-MM-DD`), and structured provenance (`from_concepts`, `from_notes`, plus body wikilinks). Never treat Expression notes as raw reading sources or sparred concepts (`due_for_review`, `record_session`, `tier2_payload`, `list_raw`).
2. **Direct + 1-hop transitive lineage in `graph.json` (`libs/vault/application`)**: Compute `sourceConcepts`, `sourceRawNotes` (union of direct `from_notes` raw notes and 1-hop transitive raw notes cited by linked Concepts), `directSourceRawNotes`, and reverse `expressionsFrom` on source Concepts and Raw notes (including folded Book/Course hubs). Emit provenance edges connecting `Raw -> Concept -> Expression` and direct `Raw -> Expression`.
3. **Preview-then-confirm MCP tools (`apps/vault-mcp-server`)**: Expose `list_expressions` (filterable by `expression_kind`, `status`, or `source` path) and `create_expression` (`execute: false` preview -> `execute: true` write, per DEC-AIC-0009), strictly rejecting invalid `expression_kind`, unresolved `from_concepts` or `from_notes` paths, non-concept targets in `from_concepts`, invalid dates, self-links, and path collisions while allowing zero sources with a non-blocking warning. Register both tools in the `writing` profile and update `skills/writing/write-blog-post/SKILL.md`.
4. **Orthogonal Expression visual grammar and `Expression` lens in `vault-view` (`apps/vault-view`, `libs/vault-view/*`)**: Extending DEC-AIC-0088, render Expressions as `28x20` (`rx=10`) horizontal pills in chartreuse/lime (`--expression`: `#a3e635` dark / `#4d7c0f` light) with per-kind monochrome glyphs (`blog`, `linkedin`, `x`, `article`, `presentation`), solid published vs. translucent dashed draft styling, no mastery rings, and one compact legend row. Add an `Expression` Graph Lens with a contextual `Channel` chip strip, `Expression kinds` filter section, directed trimmed lineage arrows (`#vault-lineage-arrow`), 2-hop neighborhood retention, `GraphExpressionDetailCompositeComponent`, and reverse `Used in expressions` cards on Concept, Book, Course, and Chapter detail views.

## Consequences

- Users trace the complete Capture -> Distill -> Express arc in `vault-view` and navigate bidirectionally between Raw sources, Concepts, and Expressions.
- Strict write-time link validation in `create_expression` prevents broken provenance graphs.
- Including `presentation` in the closed `expression_kind` enum establishes a clean foundation for future presentation/slide workflows without schema churn.
- Existing Books, Video Courses, Projects, Workstreams, Plans, Habits, and Tier 2 sparring privacy boundaries remain unchanged.

## Alternatives Considered

- **Free-form `expression_kind` string**: Rejected because typos and ad-hoc labels fragment filtering, channel chips, and per-kind glyphs in `vault-view`.
- **Scanning `docs/blog/` directly from `vault-view-server`**: Rejected to preserve the Obsidian life vault as the single source of truth and avoid coupling `vault-view-server` to external repository layouts.
- **Single shared glyph for all Expressions**: Rejected because the pill silhouette and `--expression` hue already encode `type: expression`, leaving the internal glyph channel free to distinguish channels (`blog`, `linkedin`, `x`, `article`, `presentation`) at a glance.
