---
doc_type: decision
id: DEC-AIC-0084
title: "Publish series-aware Docusaurus blog from docs/blog with build-time series catalog"
summary: "Enable the Docusaurus blog at /blog sourced in place from docs/blog/ with local search indexing, a docs/blog/series.json catalog grouped into Feature Series and Beginner Guides, and a build-time blog-series plugin powering the Series Hub and in-post Part X of Y navigation."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-17
links: ["DEC-AIC-0032","DEC-AIC-0060"]
tags: ["kind/decision","topic/docs","topic/architecture"]
---

# DEC-AIC-0084: Publish series-aware Docusaurus blog from docs/blog with build-time series catalog

## Context

`apps/docs` published operational guides (`docs/guide/`), package READMEs, architecture docs, and ADRs (`reasonry/`) with Docusaurus blogging disabled (`DEC-AIC-0032`). Readers looking for long-form reasoning, mental models, and sequential learning paths had no dedicated space separate from concise operational reference (`DEC-AIC-0060`). Shaped in issue #97.

## Decision

1. **In-place blog source (`docs/blog/`).** Enable `@docusaurus/preset-classic` blog at `/blog` reading Markdown directly from `docs/blog/` (extending `DEC-AIC-0032` with zero copied prose), reusing the `obsidianCallouts` and `repoLinks` remark plugins, and enabling local search indexing (`indexBlog: true`, `blogDir: docs/blog`) in `@easyops-cn/docusaurus-search-local`.
2. **Declarative series catalog (`docs/blog/series.json`) and frontmatter.** Declare named series under two categories (`feature-series` for Feature Series and `beginner-guides` for Beginner Guides) in `docs/blog/series.json`. Blog posts opt into a series with `series` and `series_order` frontmatter fields.
3. **Build-time series plugin (`apps/docs/src/plugins/blog-series.mjs`).** Load `docs/blog/series.json` and post frontmatter at build time, fail the build if a post references an unknown series ID, sort posts by `series_order`, and publish the grouped catalog and per-route `Part X of Y` metadata via Docusaurus global data.
4. **Series Hub and in-post navigation.** Render `SeriesHub` on page 1 of `/blog` (`BlogListPage`) and `SeriesNav` inside each series post (`BlogPostItem`) showing `Part X of Y`, the ordered series list, and previous/next series links.
5. **Single-home split (`DEC-AIC-0060`) and privacy boundary.** Blog posts explain *why* and mental models while linking to `/guide/*` for commands and settings. Private Obsidian vault notes remain local; only explicitly curated Markdown files committed to `docs/blog/` are published.

## Consequences

- Readers can browse Feature Series and Beginner Guides sequentially and search blog posts alongside operational guides using the existing 100% local search index.
- Broken links, broken anchors, duplicate routes, and unknown series IDs fail `npx nx build docs` immediately.
- Future articles (#139 and follow-up series posts) and writing skills (#143) have a stable, declarative frontmatter contract (`series`, `series_order`).

## Alternatives Considered

- **Store blog posts inside `apps/docs/blog/`.** Rejected: `DEC-AIC-0032` keeps all repository Markdown in canonical top-level homes (`docs/`) rather than inside the Docusaurus app directory.
- **Use Docusaurus tags alone instead of a series catalog.** Rejected: tags are unordered and flat, so they cannot group Feature Series vs. Beginner Guides or render `Part X of Y` sequential navigation.
- **Add an external search or commenting service.** Rejected: violates the static, local-only documentation site design.
