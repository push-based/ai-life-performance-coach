# Reading Area View (`/reading`) & 6-Tab Shell Header — UI/UX Design Spec

- **Target surface**: `apps/vault-view` (new lazy-loaded `/reading` route & 6th top-shell nav tab) + `libs/vault-view/feat-reading` + `libs/vault-view/data-access` (`reading` store/API/DTOs) + `libs/vault-view/ui` (responsive 6-tab header refinement)
- **Target issue & PRD**: GitHub `#192` — `reasonry/output/documents/prd/area-reading-library-and-recommendations.md` (`FR-001`, `FR-002`, `FR-004`, `FR-005`, `FR-006`, `US-05`, Open Questions #2, #4, #5)
- **Status**: Proposed design spec for implementation handoff (`builder`)
- **Governing decisions**: `DEC-AIC-0009`, `DEC-AIC-0011`, `DEC-AIC-0025`, `DEC-AIC-0048`, `DEC-AIC-0059` (`decision`, `draft`), `DEC-AIC-0061` (`decision`, `draft`), `DEC-AIC-0062` (`decision`, `draft`), `DEC-AIC-0063` (`decision`, `draft`), `DEC-AIC-0074`, `DEC-AIC-0088` (`decision`, `draft`), `DEC-AIC-0095` (`decision`, `draft`), `DEC-AIC-0097` (`decision`, `draft`)

---

## 1. Problem, Scope & User Jobs

Solo life-vault readers using the new `reading` Area agent (`2.Areas/Reading/Profile.md` and `type: reading` notes under `2.Areas/Reading/Library/`) need a dedicated read-only `/reading` view in `apps/vault-view` to browse their yearly reading shelves across **Growth** (non-fiction books and articles) and **Fun** (fiction books and comics), inspect progress and ratings, spot items flagged as `distill_candidate`, and jump straight into Graph (`/`) for linked raw sources, skills, concepts, and expressions.

### Primary User Jobs (`FR-005`, `US-05`)

1. **Check Reading Area Profile & yearly momentum at a glance**: See active preferences from `2.Areas/Reading/Profile.md` (focus horizon, favorite growth categories and fiction genres, preferred formats, optional weekly capacity) alongside live KPI counts (`Reading now`, `Read (<year>)`, `Planned`, `Distill queue`).
2. **Switch cleanly between Growth and Fun tracks**: Filter the library between `All`, `Growth`, and `Fun` without losing status, year, category/genre, format, or `distill_candidate` filters.
3. **Scan status shelves with scannable progress & rating cues**: Browse items grouped into `Currently Reading`, `Planned`, `Read`, `Paused`, and `Dropped` shelves, comparing format (`book | article | comic`), rating (`1–5`), page progress (`current_page / total_pages`) or reading time (`estimated_minutes`), and `distill_candidate` status.
4. **Inspect takeaways & jump to Graph lineage in one click**: Open a right-hand Inspector Drawer for any item to read takeaways / "why it matters", open the note in Obsidian (`obsidian://`), open external article URLs when present, and follow 1-click `/#open=<path>` Graph links for `raw_source`, `skills`, `concepts`, and `expressions` (plus `/climb#note=<path>` for distilled concepts).

### Explicit Non-Goals (from PRD §8)

- **Read-only browser surface in v1**: No inline editing of `Profile.md`, status, rating, or page progress in `vault-view`; all mutations stay preview-then-confirm via `vault-mcp-server` (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0061 §Decision (decision, draft)_).
- **Loopback-only data serving**: `GET /reading.json` is served exclusively by `apps/vault-view-server` over `127.0.0.1` with zero external network calls (_Source: DEC-AIC-0074 §Decision_).
- **No cover-art scraping or external image requests**: Cards use crisp vector format glyphs and typography only — zero third-party book cover CDNs, keeping `vault-view` strictly offline and loopback-only (_Source: DEC-AIC-0074 §Decision_).
- **No duplicate graph canvas**: Spatial exploration remains owned by Graph (`/`); `/reading` hands off via `/#open=<path>` deep-links (_Source: DEC-AIC-0088 §Decision (decision, draft)_).

---

## 2. External Pattern Benchmarks

| Comparable Surface | Pattern Evaluated | What Transfers to `vault-view` `/reading` | What Does NOT Fit |
| :--- | :--- | :--- | :--- |
| **Literal.club / StoryGraph** | Status shelves (`Reading`, `To Read`, `Read`, `Paused`, `DNF`), clean page progress bars, format badges, and compact star ratings | Status-grouped shelves with `Paused` and `Dropped` collapsed by default, tabular `current_page / total_pages` bars, and `★ N/5` rating badges | Heavy book-cover grids requiring external cover-image APIs or social feed chrome |
| **Readwise Reader / Matter** | Fast keyboard `/` filtering, reading-time indicators (`~18 min read`) for articles, and split-pane right-hand inspector with notes/highlights | Reading-time fallback (`estimated_minutes`) for `format: article`, `/` search shortcut, and persistent split inspector drawer (`>= 1024px`) | Inline annotation editing or remote RSS/web clipping inside the viewer |
| **Askesis `/learning` (`feat-learning`)** | Full-height shell (`padding-top: 84px`), sticky control bar with `SegmentedGroupMoleculeComponent`, Area Profile banner with 4 KPI tiles, and `DetailDrawerMoleculeComponent` inspector | Direct architectural & visual continuity across PARA Area views (`DEC-AIC-0097`), reusing `vault-view-ui` atoms and molecules | Skill mastery formula and prerequisite DAG matrix (specific to `Learning`) |

---

## 3. Responsive 6-Tab Top-Shell Header Strategy (PRD Open Question #5)

Adding `Reading` as the 6th top-shell tab (`Graph | Plans | Climb | Raw | Learning | Reading`) increases desktop nav pill width from `~330px` (5 tabs) to `~404px` (6 tabs) (observed: `libs/vault-view/ui/src/lib/shell/header/header.component.css` @ 2026-12-31). The current header breakpoints (`720px`, `520px`, `480px`, `440px`) were tuned for 5 tabs and would squeeze or clip tabs between `521px` and `860px`.

### 3.1 Route & Navigation Registration

1. **Lazy route (`apps/vault-view/src/app/app.routes.ts`)** (_Source: DEC-AIC-0062 §Decision (decision, draft)_):
   ```ts
   {
     path: 'reading',
     loadComponent: () =>
       import('@askesis/vault-view-feat-reading').then(
         (m) => m.ReadingFeatureComponent,
       ),
   }
   ```
2. **Nav items (`apps/vault-view/src/app/app.component.ts` & default in `HeaderShellComponent`)**:
   - `Graph` (`/`) — `Vault link graph`
   - `Plans` (`/plans`) — `Plans: goals and effort`
   - `Climb` (`/climb`) — `Climb: seven learning steps`
   - `Raw` (`/raw`) — `Raw: handwritten daily notes`
   - `Learning` (`/learning`) — `Learning: skills and course roadmap`
   - **`Reading` (`/reading`)** — `Reading: library shelves and recommendations`

### 3.2 Breakpoint Ladder (`libs/vault-view/ui/src/lib/shell/header/header.component.css`)

| Viewport Range | Brand Area | Nav Strip (`.nav`) | Utility Actions (`Present`, `Theme`, `Refresh`) | Guarantee |
| :--- | :--- | :--- | :--- | :--- |
| **`>= 901px`** (Desktop `1440×900`, `1024×768`) | Emblem + `Vault` / `Second brain` | All 6 pills inline, `gap: 6px`, `padding: 0 10px`, `white-space: nowrap` | `Present` shows icon + text; `Theme` & `Refresh` icon-only | Total width `~778px`; zero crowding or wrapping |
| **`721px–900px`** (Compact desktop / landscape tablet) | Emblem + `Vault` / `Second brain` | All 6 pills inline, `gap: 4px`, `padding: 0 9px` | `.vault-header > .icon-btn .txt` hidden (`Present` becomes 36px icon button, saving `~58px`) | Total width `~695px`; all 6 tabs visible without scrolling |
| **`601px–720px`** (Portrait tablet) | Emblem only (`.brand > div` hidden, saving `~86px`) | All 6 pills inline, `gap: 4px`, `padding: 0 8px` | 3 icon-only buttons (`36px` each), header insets `8px` | Total width `~555px`; all 6 tabs visible without clipping |
| **`481px–600px`** (Large phone / narrow split) | Emblem only (`34px`) | `.spacer { display: none; }`; `.nav { flex: 1 1 auto; min-width: 0; overflow-x: auto; scrollbar-width: none; scroll-snap-type: x proximity; scroll-padding-inline: 12px; }` + subtle right-edge fade mask; pills `flex-shrink: 0; white-space: nowrap` | 3 icon-only buttons (`flex-shrink: 0`) | Zero horizontal page overflow; smooth horizontal swipe for 6 tabs |
| **`<= 480px`** (Mobile `390×844`, `360×800`) | `.brand { display: none; }` (upgraded from `440px`) | Full-width scrollable pill strip (`~226px` available at `390px`), `padding: 0 8px`, `font-size: 12.5px`, `min-height: 36px` | 3 icon-only buttons (`flex-shrink: 0`) | Maximizes nav strip width while preserving `36px` touch targets |

### 3.3 Active-Tab Visibility Contract on Narrow Viewports

Because `Reading` is the 6th (rightmost) tab, navigating directly to `/reading` on a `390×844` viewport would leave the active pill scrolled off-screen unless centered/revealed.
- In `HeaderShellComponent` (pure presentational `shell` component, zero `data-access` imports per _Source: DEC-AIC-0062 §Decision (decision, draft)_): on navigation / active-link update (or `afterRenderEffect` watching the active `.icon-btn.active` element inside `.nav`), call `activeEl.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'auto' })` when `navEl.scrollWidth > navEl.clientWidth`.
- Keep all 6 links as native `<a routerLink>` inside `<nav class="nav" aria-label="Vault views">` with `routerLinkActive="active"` and `ariaCurrentWhenActive="page"`. Never hide tabs inside a hamburger menu in v1 so desktop/tablet stay 1-click and mobile avoids focus-trap popover overhead.

---

## 4. `/reading` Information Architecture & Visual Hierarchy

Follow the established full-height shell geometry of `feat-learning` (`padding-top: 84px; height: 100vh; display: flex; flex-direction: column; overflow: hidden`) so switching between `Learning` and `Reading` feels cohesive.

### 4.1 Top Control Bar (`.vault-reading-bar`)

Sticky control bar (`padding: 10px 24px`, `background: var(--panel-solid)`, `border-bottom: 1px solid var(--line)`, `display: flex; flex-direction: column; gap: 8px;` — two clean horizontal rows on desktop, wrapping naturally on narrow screens):

- **Row 1 — Primary Track Split, Search & Facet Selects**:
  1. **Track Segmented Control (`SegmentedGroupMoleculeComponent`)** (`ariaLabel="Reading track"`):
     - `All (N)` — default
     - `Growth (G)` — non-fiction books & articles
     - `Fun (F)` — fiction books & comics
  2. **Search Input (`.search-wrap`)**:
     - `<input #searchInput id="reading-search" type="search" placeholder="Filter titles, authors, categories, or takeaways…" aria-label="Filter reading library">`
     - Focused via `/` shortcut; `×` clear button (`Esc` clears search when focused).
  3. **Year Select (`<select class="facet-select" aria-label="Filter by year">`)**:
     - `All years`, followed by descending years derived from `finishedYear ?? targetYear` (e.g., `2026 (14)`, `2025 (22)`), plus `Unscheduled` if any items lack both years.
  4. **Category / Genre Select (`<select class="facet-select" aria-label="Filter by category or genre">`)**:
     - `All categories`, dynamically scoped to categories/genres present in the active track (sorted alphabetically with counts).
  5. **Format Select (`<select class="facet-select" aria-label="Filter by format">`)**:
     - `All formats`, `Books`, `Articles`, `Comics`.
  6. **Distill Queue Toggle (`<button type="button" class="filter-chip distill-toggle" [attr.aria-pressed]="store.distillOnly()">`)**:
     - Sparkle/flask glyph + `Distill` + tabular count of `distill_candidate: true` items. Toggles one-click isolation of distillation candidates for `source` handoff.

- **Row 2 — Status Filter Chips (`role="group" aria-label="Filter by reading status"`)**:
  - `All`, `Reading`, `Planned`, `Read`, `Paused`, `Dropped` — pill buttons (`height: 32px` desktop / `36px` mobile) with `--mono` tabular counts reflecting the active track/search/facet scope.
  - When any filter is active (`store.hasActiveFilters()`), display a subtle trailing `Reset` text button (`Clear all filters`).

### 4.2 Area Profile Summary Banner (`ReadingProfileBannerCompositeComponent`)

Rendered at the top of `.main-pane` (`max-width: 1480px; margin: 0 auto; border-radius: 14px; background: var(--panel); border: 1px solid var(--line); padding: 14px 18px`):

- **Populated state (`profile !== null`)**:
  - **Left column**:
    - `EyebrowAtomComponent` (`Reading Area Profile`, color `var(--areas)`) + `NoteLinksMoleculeComponent` (`variant="link"`, `obsidianLabel="Edit Profile.md"`, `[showGraph]="false"`).
    - **Profile facts row**:
      - Focus horizon / yearly goal badge (e.g. `2026 · 24 books` or `p.focusHorizon`) in `--mono`.
      - Weekly capacity badge if set (`p.weeklyCapacityHours + 'h / week'`).
      - Priorities / favorite categories & genres as `TagAtomComponent` pills (max 5 visible + `+N more`).
    - **Preferred formats / sources line** (muted dot-separated string from `p.preferredPlatforms` or `p.preferences` if present).
  - **Right column — 4-Metric KPI Strip (`--mono`, `font-variant-numeric: tabular-nums`)**:
    1. `Reading now` (`readingCount`)
    2. `Read (<currentYear>)` (`readThisYearCount`, with subtle tooltip showing all-time `readTotalCount`)
    3. `Planned` (`plannedCount`)
    4. `Distill queue` (`distillCandidateCount`)
- **Unconfigured profile nudge (`profile === null`, when library has `>= 1` item)**:
  - Compact panel with `--areas` eyebrow and copy: `No Reading Area profile yet — run reading-profile with the reading agent to configure favorite growth categories, fiction genres, and yearly intent in 2.Areas/Reading/Profile.md.`

### 4.3 Status Shelves (`ReadingShelfListCompositeComponent`)

Shelves render in reading-workflow priority order, each with a heading (`<h3>`), status color dot, and tabular item count:

| Shelf Order | Status Key | Heading | Status Color Token | Default Disclosure (`statusFilter === 'all'`) |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `reading` | `Currently Reading` | `var(--accent)` | Expanded |
| 2 | `planned` | `Planned` | `var(--planned)` | Expanded |
| 3 | `read` | `Read` | `var(--done)` | Expanded |
| 4 | `paused` | `Paused` | `var(--slip)` | Collapsed (`<details>` / disclosure button) unless `statusFilter === 'paused'` or search active |
| 5 | `dropped` | `Dropped` | `var(--dropped)` | Collapsed (`<details>` / disclosure button) unless `statusFilter === 'dropped'` or search active |

- **Shelf sorting**:
  - `reading`: highest progress % first, then alphabetically by title.
  - `planned`: `distillCandidate` first, then `targetYear` ascending (unscheduled last), then title.
  - `read`: `finishedYear` descending, then `rating` descending, then title.
  - `paused` / `dropped`: alphabetically by title.
- **Grid rhythm**: `display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 14px;` (single-column below `640px`).

### 4.4 Reading Item Card (`ReadingCardCompositeComponent`)

Pure `input()`/`output()` composite (`OnPush`, zero `data-access`). Matches the `course-roadmap` interaction pattern: main card body is a single `<button type="button" class="reading-card-trigger" [attr.aria-pressed]="selected()">`, while external/Graph quick-links live in a sibling `.reading-card-footer` so interactive elements are never nested.

**Card Visual Scan Order (top to bottom)**:
1. **Top Meta Row**:
   - **Format Badge** (icon + label — never color-only):
     - `book`: open-book SVG (`13px`) + `Book`
     - `article`: document-lines SVG (`13px`) + `Article`
     - `comic`: 2×2 panel-grid SVG (`13px`) + `Comic`
   - **Track Chip**:
     - `Growth`: subtle `var(--resources)` tint (`#6d8cff` dark / `#4f6ef7` light)
     - `Fun`: subtle `var(--inbox)` tint (`#f472b6` dark / `#db2777` light — orthogonal to status and plan tokens per _Source: DEC-AIC-0088 §Decision (decision, draft)_)
   - **Status Pill** (`StatusPillAtomComponent`) right-aligned.
2. **Title & Author**:
   - Title: `15px`, `font-weight: 620`, `line-height: 1.3`, clamped to 2 lines (`-webkit-line-clamp: 2`).
   - Author: `12.5px`, `color: var(--muted)`, single-line ellipsis (omitted cleanly if null).
3. **Signals Row (Rating, Year, Distill Candidate)**:
   - **Rating** (when `rating !== null`, 1–5): filled star SVG + tabular `4/5` (`color: var(--highlight)` in dark, `var(--tier1)` `#d97706` in light for >= 4.5:1 AA contrast on light surfaces) with `aria-label="Rated 4 out of 5"`.
   - **Year**: `--mono` tag showing `finishedYear` (for `read`, e.g., `2026`) or `targetYear` (e.g., `Target 2026`).
   - **`distill_candidate` Badge** (when `distillCandidate === true`): compact pill with distillation/sparkle glyph + `Distill` using `var(--bold)` border/tint and `var(--bold-ink)` text (`#8ef0ff` dark / `#0b6278` light — WCAG AA compliant and visually distinct from `var(--expression)` derived expressions).
4. **Progress / Reading-Time Indicator**:
   - **Books & Comics with page counts (`currentPage !== null && totalPages !== null && totalPages > 0`)**:
     - Top labels (`--mono`, `tabular-nums`): `p. 142 / 320` on left, `44%` on right.
     - `4px` rounded track (`role="progressbar"`, `aria-label="<title> reading progress"`, `aria-valuenow`, `aria-valuemin="0"`, `aria-valuemax="100"`), fill color `var(--done)` when `status === 'read' || pct === 100`, `var(--accent)` when `reading`, `var(--slip)` when `paused`.
   - **Articles (or items without page counts) with `estimatedMinutes !== null`**:
     - Clock SVG (`12px`) + `--mono` text: `~18 min read` (or `~1h 15m read` for `>= 60` min).
   - **Items with neither**: omit the progress block so `planned` cards stay lean and never show a misleading `0%` bar.
5. **Categories / Genres & Sibling Footer**:
   - Up to 3 `TagAtomComponent` pills (`categories` / `genres`) + `+N` overflow tag.
   - `.reading-card-footer` (separated by `1px solid var(--line)`):
     - Compact provenance indicators if present: `Raw` dot (when `rawSource` linked), `N concepts`, `N expressions`.
     - 1-click `Graph ↗` link (`/#open=<graphTargetPath>`) when a Graph-addressable target exists (`rawSource?.path` or item `path` if `type: reading` is indexed in Graph; see §5.2).

### 4.5 Right-Hand Inspector Drawer (`ReadingInspectorCompositeComponent`)

Wraps `DetailDrawerMoleculeComponent` (`surface="panel"`, `[closable]="true"`, `ariaLabel="Reading item details"`, `(closed)="closed.emit()"`).

- **Desktop (`>= 1024px`)**: `.vault-reading-workspace.inspecting` switches to `display: grid; grid-template-columns: minmax(0, 1fr) minmax(340px, 420px); gap: 18px; overflow: hidden;` with independent scrolling for `.main-pane` and `.inspector-pane`.
- **Narrow (`< 1024px`)**: `.inspector-pane` renders as a fixed overlay sheet (`position: fixed; inset: 76px 10px 10px; z-index: 15; overflow-y: auto; border-radius: 16px; box-shadow: var(--shadow);`).

**Inspector Sections (top to bottom)**:
1. **Header**:
   - `EyebrowAtomComponent` (`Growth · Book` / `Fun · Comic` / `Growth · Article`, color `var(--resources)` for Growth, `var(--inbox)` for Fun).
   - `<h2>` Item title + muted Author line.
   - Badge strip: `StatusPillAtomComponent`, Rating stars (`5` star SVGs with `aria-label="Rated N out of 5"` + `N/5`), Year tag, `Distill candidate` pill (when true).
   - Primary action buttons:
     - `NoteLinksMoleculeComponent` (`variant="button"`, `obsidianLabel="Open note in Obsidian"`, `[showGraph]="showItemGraphLink()"`, `graphLabel="Show in Graph"`).
     - External URL button (`Read article ↗` / `Source URL ↗` via `ButtonAtomComponent` with `target="_blank" rel="noopener noreferrer"`) when `item.url` is set.
2. **Progress & Metadata (`vault-section-card heading="Progress & Details"`)**:
   - Full page-progress bar (`current_page / total_pages · N%`) when present and/or `estimated_minutes` reading time.
   - Full list of `categories` / `genres` as `TagAtomComponent` pills (no 3-tag truncation).
   - Optional `target_year` / `finished_year` metadata rows.
3. **Takeaways & Why It Matters (`vault-section-card heading="Takeaways"`)**:
   - Clean readable prose (`line-height: 1.55`, max-measure `60ch`) rendering the note's takeaway / "why it matters" excerpt. If empty, show a muted hint: `No takeaways recorded yet — update this note via the reading agent or Obsidian.`
4. **Distillation & Raw Source (`vault-section-card heading="Distillation & Raw Source"`)**:
   - Always shown for Growth items (and for Fun items if `distillCandidate` or `rawSource` is present).
   - Displays `distill_candidate` status (`Flagged for distillation — hand off to the source agent to ingest & synthesize` when true).
   - When `rawSource` is linked: row with `rawSource.title`, `Open in Obsidian` icon (`NoteLinksMoleculeComponent variant="icon"`), and **1-click `/#open=<rawSource.path>` `Graph ↗` link**.
5. **Linked Skills, Areas & Goals (`vault-section-card heading="Growth Links"`)** — rendered when `linkedSkills.length + linkedAreas.length + linkedGoals.length > 0`:
   - **Skills**: each skill displays title (and optional mastery % if resolved) with **1-click `/#open=<skill.path>` `Graph ↗` link**.
   - **Areas & Goals**: each displays title + type badge with **1-click `/#open=<path>` `Graph ↗` link**.
6. **Distilled Concepts & Derived Expressions (`vault-section-card heading="Concepts & Expressions"`)** — rendered when `concepts.length > 0 || expressions.length > 0`:
   - **Concepts**: title, Climb progress (`X/7 · mastery`), **`Climb`** (`/climb#note=<concept.path>`), and **1-click `/#open=<concept.path>` `Graph ↗` link**.
   - **Expressions**: title, `var(--expression)` dot + `kind` tag, and **1-click `/#open=<expression.path>` `Graph ↗` link**.

---

## 5. Color, Typography & Component Architecture Contracts

### 5.1 Semantic Token Reuse (Zero New Global Color Collisions)

All tokens already exist in `apps/vault-view/src/styles.css` (observed @ 2026-12-31) with dark and light theme parity and orthogonal hues (_Source: DEC-AIC-0088 §Decision (decision, draft)_):

| Visual Element | Dark Token | Light Token | WCAG AA Note |
| :--- | :--- | :--- | :--- |
| Reading Area eyebrow | `--areas` (`#a78bfa`) | `--areas` (`#7c3aed`) | High contrast on `--panel` |
| Track: `Growth` | `--resources` (`#6d8cff`) | `--resources` (`#4f6ef7`) | Paired with `12%` soft tint |
| Track: `Fun` | `--inbox` (`#f472b6`) | `--inbox` (`#db2777`) | Orthogonal to status & plan ramps |
| Status: `reading` | `--accent` (`#8fa8ff`) | `--accent` (`#4f6ef7`) | Active reading focus |
| Status: `planned` | `--planned` (`#8fa8ff`) | `--planned` (`#4f6ef7`) | Matches Plans/Courses planned |
| Status: `read` | `--done` (`#34d399`) | `--done-ink` (`#047857`) | Use `--done-ink` for text in light theme |
| Status: `paused` | `--slip` (`#fbbf24`) | `--slip` (`#d97706`) | Warm amber pause cue |
| Status: `dropped` | `--dropped` (`#64748b`) | `--dropped` (`#94a3b8`) | Low-emphasis slate |
| Rating star + value | `--highlight` (`#fbbf24`) | `--tier1` (`#d97706`) | Avoid light `#f59e0b` text on white |
| `distill_candidate` pill | `--bold-ink` (`#8ef0ff`) / `--bold` border | `--bold-ink` (`#0b6278`) / `--bold` border | Distinct from `--expression` lime |
| Derived expressions | `--expression` (`#a3e635`) | `--expression` (`#4d7c0f`) | Consistent with `/learning` & Graph |

- **Typography**: All counts, years, ratings (`4/5`), page numbers (`p. 142 / 320`), percentages (`44%`), and reading times (`~18 min`) MUST use `font-family: var(--mono); font-variant-numeric: tabular-nums;`.

### 5.2 Typed Component Taxonomy (`DEC-AIC-0062`, `DEC-AIC-0063`)

Every component MUST declare `ChangeDetectionStrategy.OnPush`, explicit `public`/`private` member accessibility, separate `.css` files (zero inline `styles:` or static `style="..."`), external `.html` templates over ~40 lines, ~250 LOC soft cap, and zero source comments (_Source: DEC-AIC-0011 §Decision_, _Source: DEC-AIC-0062 §Decision (decision, draft)_, _Source: DEC-AIC-0063 §Decision (decision, draft)_).

- **`libs/vault-view/data-access`**:
  - `ReadingApiService` (`GET /reading.json`) + frontend-owned `ReadingViewDto` / `ReadingItemDto` / `ReadingProfileDto` types.
  - `ReadingStore` (provided at `ReadingFeatureComponent` level, injecting `ReadingApiService` and `ShellStore` refresh trigger): owns `trackFilter` (`all | growth | fun`), `statusFilter` (`all | reading | planned | read | paused | dropped`), `yearFilter`, `categoryFilter`, `formatFilter` (`all | book | article | comic`), `distillOnly`, `searchQuery`, `selectedPath`, and derived `shelfGroups`, `statusCounts`, `availableYears`, `availableCategories`, `kpiCounts`.
- **`libs/vault-view/feat-reading`** (exports **only** `ReadingFeatureComponent` from `src/index.ts`):
  - `src/lib/reading.component.{ts,html,css}` — `ReadingFeatureComponent` (`vault-reading-feature`)
  - `src/lib/composite/profile-banner/` — `ReadingProfileBannerCompositeComponent` (`vault-reading-profile-banner`)
  - `src/lib/composite/shelf-list/` — `ReadingShelfListCompositeComponent` (`vault-reading-shelf-list`)
  - `src/lib/composite/reading-card/` — `ReadingCardCompositeComponent` (`vault-reading-card`)
  - `src/lib/composite/reading-inspector/` — `ReadingInspectorCompositeComponent` (`vault-reading-inspector`)
  - `src/lib/composite/empty-state/` — `ReadingEmptyStateCompositeComponent` (`vault-reading-empty-state`)
- **`libs/vault-view/util`**: reuse `graphNoteHref(path)`, `obsidianUri(vaultName, path)`, and `isGlobalShortcut(ev)`.
- **Graph link guard (PRD Open Question #4)**: If `type: reading` notes are excluded from Graph (`/`) nodes, set `[showGraph]="false"` on the item's own `NoteLinksMoleculeComponent` and expose 1-click `/#open=<path>` Graph links strictly on linked `raw_source`, `skills`, `areas`, `goals`, `concepts`, and `expressions` (each of which is a Graph node). If `type: reading` notes *are* included in Graph (`/`), set `[showGraph]="true"` on the item as well. Expose this cleanly via a boolean DTO/helper flag (`inGraph?: boolean`) so the UI never renders a dead Graph link.

---

## 6. Complete 7-State Matrix

| State | Trigger Condition | Visual & Layout Contract | Copy / Recovery Action | Accessibility & Focus |
| :--- | :--- | :--- | :--- | :--- |
| **1. Empty** | `!loading && !error && profile === null && items.length === 0` | Centered `ReadingEmptyStateCompositeComponent` inside `.scroll-pane` (matching `feat-learning` empty state) with 3-step onboarding card (`1. Configure Profile.md`, `2. Add books/articles/comics`, `3. Discover & Basal-rank candidates`). | Mentions `reading-profile`, `upsert_reading`, and `reading` agent; includes `Refresh` `vault-button`. | Semantic `<h2>`, ordered `<ol>`, focusable `Refresh` button. |
| **2. Loading** | `store.loading() === true` | `.state-wrap` showing muted label + 1 skeleton banner (`92px`) + 3-card skeleton grid (`148px` each) with `var(--raised)` fill and `1px solid var(--line)`. | `Loading reading library…` | `role="status" aria-busy="true"`; no animated shimmer when `prefers-reduced-motion: reduce`. |
| **3. Populated** | `!loading && !error && (profile !== null \|\| items.length > 0)` | Area Profile banner (or profile setup nudge if `profile === null`) + status shelves (`Currently Reading`, `Planned`, `Read` expanded; `Paused`, `Dropped` collapsed by default) + cards. | Live KPI counts, shelf counts, progress bars / reading times, rating badges, `distill_candidate` pills. | `<section aria-labelledby>` per shelf, `role="progressbar"` with `aria-valuenow/min/max`, `aria-label` on ratings. |
| **4. Filtered-empty** | `items.length > 0 && filteredItems().length === 0` | Keep Profile Banner visible; replace shelves with a `vault-section-card` `.zero-matches` banner listing active filter summary. | `No reading items match your current filters.` + primary `Clear filters` `vault-button`. | `role="status"` live announcement; clicking `Clear filters` resets all filters and returns focus to `#reading-search`. |
| **5. Error** | `store.error() !== null` | `.state-wrap` containing `.error-card` with `border: 1px solid var(--wrong)` and `color-mix(in srgb, var(--wrong) 10%, var(--panel-solid))`. | Displays error message + `Retry` `vault-button` calling `store.refresh()`. | `role="alert"` for immediate screen-reader announcement. |
| **6. Narrow-viewport** | Viewport `<= 600px` (e.g., `390×844`) & `< 1024px` | Header: `.brand` hidden `<= 480px`, `.nav` horizontally scrollable with active `Reading` tab auto-scrolled into view, `36px` touch targets, zero page overflow. Control bar: wraps cleanly; `<select>` facets use `min-height: 36px`. Shelves: 1-column card stack. | Identical content without truncation of critical metadata (title, status, progress/time). | Native `<select>` controls on mobile, no horizontal page scroll (`document.documentElement.scrollWidth <= window.innerWidth`). |
| **7. Inspector-open** | `store.selectedItem() !== null` | Desktop `>= 1024px`: 2-column split grid (`minmax(0, 1fr) minmax(340px, 420px)`). Narrow `< 1024px`: fixed overlay sheet (`inset: 76px 10px 10px; z-index: 15`). Selected card shows `border-color: var(--accent)` and `background: var(--accent-soft)`. | Full takeaways, Obsidian link, external URL (if any), `distill_candidate` status, and 1-click `/#open=<path>` Graph links for `raw_source`, `skills`, `concepts`, `expressions`. | Selected card sets `aria-pressed="true"`; on open, focus moves to inspector drawer close button or heading; `Esc` or `×` closes drawer and restores focus to the triggering card button. |

---

## 7. Accessibility & Keyboard Focus Rules

1. **Landmarks & Headings**:
   - Top header uses `<header>` + `<nav aria-label="Vault views">` with `aria-current="page"` on the active tab.
   - `/reading` content renders inside `<main class="vault-main">` (`AppComponent`), using `<h2>` for shelf/inspector section headings and `<h3>` for status shelf headings (no skipped heading levels).
2. **Keyboard Shortcuts**:
   - `/` (when not focused in an input/select/textarea via `isGlobalShortcut`): focuses `#reading-search`.
   - `Escape`:
     1. If `#reading-search` is focused and non-empty → clears `searchQuery`.
     2. Else if inspector drawer is open → closes drawer and restores focus to the previously selected card trigger button.
     3. Else delegates to shell (`P` presentation mode exit via `handleShellShortcut`).
   - `Tab` / `Shift+Tab`: linear focus order through Track tabs → Search → Facet selects → Distill toggle → Status chips → Profile banner link → Shelf disclosure buttons → Reading cards → Footer links → Inspector drawer.
3. **Focus Visibility & Motion**:
   - Inherit global `:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }` from `apps/vault-view/src/styles.css` — never strip focus outlines.
   - Respect `@media (prefers-reduced-motion: reduce)` already defined globally; avoid decorative animations.
4. **Non-Color Redundancy**:
   - Every format (`Book`, `Article`, `Comic`), track (`Growth`, `Fun`), status (`Reading`, `Planned`, `Read`, `Paused`, `Dropped`), rating (`4/5`), and `distill_candidate` (`Distill`) carries an explicit text label alongside its icon or color tint.

---

## 8. Builder Handoff Checklist

1. **Header (`libs/vault-view/ui/src/lib/shell/header/` + `apps/vault-view/src/app/app.component.ts`)**:
   - Add `Reading` (`/reading`) as the 6th nav item in `AppComponent.navItems` and `HeaderShellComponent` defaults.
   - Apply the responsive 6-tab breakpoint ladder (`900px`, `720px`, `600px`, `480px`) and active-tab `scrollIntoView({ inline: 'nearest', block: 'nearest' })` on narrow viewports.
2. **Route & Library (`apps/vault-view`, `libs/vault-view/data-access`, `libs/vault-view/feat-reading`)**:
   - Register lazy `/reading` route in `app.routes.ts`.
   - Scaffold `libs/vault-view/feat-reading` with Nx tags (`scope:vault-view`, `architecture:layered`, `type:feat`), Vitest `test`, `typecheck`, and `lint` targets (_Source: DEC-AIC-0062 §Decision (decision, draft)_).
   - Implement `ReadingApiService`, `ReadingStore`, `ReadingFeatureComponent`, and the five pure `composite/*` components with `OnPush`, separate `.css` files, and zero source comments (_Source: DEC-AIC-0011 §Decision_, _Source: DEC-AIC-0063 §Decision (decision, draft)_).
3. **Verification Gate**:
   - Run `nx lint`, `nx typecheck`, and `nx test` across `vault-view`, `vault-view-ui`, `vault-view-data-access`, and `vault-view-feat-reading`.
   - Verify rendered `/reading` and 6-tab header in dark & light themes at `1440×900` and `390×844` (confirming zero horizontal page overflow and active `Reading` tab visibility) via `ui-audit` before PR merge.
