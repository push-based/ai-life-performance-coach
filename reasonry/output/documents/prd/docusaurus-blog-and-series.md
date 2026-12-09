# PRD: Docusaurus Blog with Feature Series and Starter Article

- **Target Issue**: `#97`
- **Status**: `shaped`
- **Tier**: Tier 1 (Compact Brownfield PRD)
- **Affected Packages**: `docs` (`apps/docs`, `docs/blog/`, light cross-links in `docs/guide/`)
- **Related ADRs**: `DEC-AIC-0032`, `DEC-AIC-0060`, `DEC-AIC-0068`

### Problem & motivation

`apps/docs` currently publishes operational guides (`docs/guide/`), package READMEs, architecture docs, and ADRs (`reasonry/`), with Docusaurus blogging disabled (`blog: false`, `indexBlog: false`) (observed: `apps/docs/docusaurus.config.mjs` @ 2026-12-09). Readers who want to understand the deeper reasoning, mental models, and background behind features like Planning (or follow a curated beginner learning path) have no dedicated long-form narrative space or sequential reading experience.

Adding a series-aware Docusaurus blog lets readers pick a feature (starting with Planning) or a Beginner Guide and read posts in order, while keeping `docs/guide/` focused on concise operational reference (_Source: DEC-AIC-0060 §Decision_).

### Proposed capability / user flow

- **Affected surfaces / packages**: `docs` (`apps/docs`, `docs/blog/`, light cross-links in `docs/guide/`)
- **Untouched boundaries**: `cli`, `coach-mcp-server`, `vault-mcp-server`, `vault-view`, `vault-view-server`, and all `libs/*` stay untouched.
- **Business logic delta**: Infrastructure / documentation UX only — no coach or vault domain rule change.

1. A reader clicks **Blog** in the docs navbar (or follows a "Deep dive" link from a guide page such as `docs/guide/planning.md`).
2. On `/blog`, the reader browses a **Series Hub** grouped by **Feature Series** (e.g., Planning) and **Beginner Guides**, and selects a series.
3. Opening any post in a series displays an in-post **"Part X of Y"** series navigation block with the ordered list of posts and previous/next links.
4. The reader can search across both operational guides and blog posts using the existing local search bar.
5. Authors draft articles in their private Obsidian vault and publish finished Markdown posts into `docs/blog/` (manual or agent-assisted; private vault notes are never synced automatically).

### Scope & preserved behavior

- **FR-001** (`Change: new`): Enable the Docusaurus blog at `/blog`, sourcing published posts from in-place Markdown under `docs/blog/` with local search indexing enabled for blog content (_Source: DEC-AIC-0032 §Decision_).
- **FR-002** (`Change: new`): Organize blog posts into named **series** (supporting both **Feature Series** such as Planning and **Beginner Guides**) with a series hub/index view where readers can pick a series and view its posts in reading order.
- **FR-003** (`Change: new`): Display an in-post series navigation block (**"Part X of Y"**, ordered series list, and previous/next links within the series) on every post belonging to a series.
- **FR-004** (`Change: new`): Publish Article 1 (*Introduction to ai-coach & Reasoning*) in the starter series (drafted from the author's vault notes) as the initial live post proving the blog and series experience end-to-end.
- **FR-005** (`Change: modified`): Add a **Blog** entry to the docs navbar/footer and light "Deep dive" cross-links from relevant `docs/guide/` pages without renaming or restructuring existing guide pages.
- **FR-006** (`Change: preserved`): Preserve all existing Docusaurus routes (`/`, `/guide/*`, `/architecture`, `/planning`, `/decisions/*`), strict broken-link/anchor enforcement (`onBrokenLinks`, `onBrokenAnchors`, `onBrokenMarkdownLinks: 'throw'`), CommonMark parsing, Obsidian callouts, local-only search, and the single-home documentation split where blog posts explain *why / concepts* and link to `docs/guide/` for *how / CLI flags / settings* (_Source: DEC-AIC-0032 §Decision_, _Source: DEC-AIC-0060 §Decision_).
- **Constraints & NFRs**:
  - `npx nx build docs` must pass with zero broken links, broken anchors, or duplicate routes.
  - Search remains 100% local static indexing (no external analytics, search APIs, or commenting trackers).
  - Private vault notes remain local; only explicitly curated Markdown files committed to `docs/blog/` are published.

### Non-goals

- **Articles 2 & 3 (*CODE Pipeline*, *PARA Structure*)**: Deferred to follow-up PRs once drafted in the author's vault (this issue ships the series infrastructure + Article 1).
- **Deep `docs/guide/` reorganization**: Rewriting, renaming, or restructuring existing guide pages is deferred to a dedicated follow-up issue.
- **Automated vault-to-blog sync / MCP publisher**: No automated script or MCP tool reads or exports from the private Obsidian vault in v1.
- **External comments, analytics, or multi-language (i18n) blog**: English only, static-site only.

### Acceptance criteria / success criteria

- **Primary**: A reader can navigate to `/blog`, browse the Series Hub, open Article 1 (*Introduction to ai-coach & Reasoning*), and see its "Part X of Y" series context and links back to operational docs.
- **Secondary**: Searching a key term from Article 1 in the Docusaurus local search bar returns the blog post alongside relevant guide pages.
- **Guardrail**: `npx nx build docs` succeeds with zero broken links/anchors, all existing `/`, `/guide/*`, `/architecture`, `/planning`, and `/decisions/*` routes remain intact, and blog posts link to `docs/guide/` rather than duplicating CLI/config reference tables.

- [ ] **US-01** (`FR-001`): **Given** a Markdown post exists in `docs/blog/`, **When** `npx nx build docs` runs and a reader visits `/blog`, **Then** the post is rendered at `/blog/<slug>` and is discoverable via the local search bar.
- [ ] **US-02** (`FR-002`): **Given** one or more posts carry series metadata, **When** a reader opens the blog Series Hub, **Then** series are grouped by category (Feature Series / Beginner Guides) and list their posts in sequential reading order.
- [ ] **US-03** (`FR-003`): **Given** a reader opens a post belonging to a series, **When** the post renders, **Then** an in-post series navigation block shows the post's position ("Part X of Y"), the ordered series list, and previous/next links where applicable.
- [ ] **US-04** (`FR-004`): **Given** Article 1 (*Introduction to ai-coach & Reasoning*) is drafted from the author's vault and placed in `docs/blog/`, **When** the site is built, **Then** Article 1 is published as Part 1 of the starter series with no broken links.
- [ ] **US-05** (`FR-005`, `FR-006`): **Given** the updated navbar and light guide cross-links, **When** a reader clicks **Blog** from any docs page or follows a deep-dive link from `docs/guide/`, **Then** navigation works cleanly and all existing docs routes build with zero broken links or anchors.

## Open Questions

- [ ] What should the starter series be named (e.g., **Planning** vs. **Foundations**) given Article 1 is *Introduction to ai-coach & Reasoning* followed by *CODE Pipeline* and *PARA Structure*? — _Needed before: implementation_
