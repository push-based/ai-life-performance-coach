# Learning Area View (`/learning`) — UI/UX Design Spec

- **Target surface**: `apps/vault-view` (new lazy-loaded `/learning` route & 5th top-shell nav tab) + `libs/vault-view/feat-learning` + `libs/vault-view/data-access` (`learning` store/API/DTOs) + `libs/vault-view/ui` (responsive 5-tab header refinement)
- **Target issue & PRD**: GitHub `#189` — `reasonry/output/documents/prd/area-learning-agent-and-online-courses.md` (`FR-001`, `FR-002`, `FR-006`, `FR-007`, `FR-008`, `US-07`, Open Question #2)
- **Status**: Proposed design spec for implementation handoff (`builder`)
- **Governing decisions**: `DEC-AIC-0011`, `DEC-AIC-0061` (`decision`, `draft`), `DEC-AIC-0062` (`decision`, `draft`), `DEC-AIC-0063` (`decision`, `draft`), `DEC-AIC-0074`, `DEC-AIC-0088` (`decision`, `draft`), `DEC-AIC-0089` (`decision`, `draft`), `DEC-AIC-0095` (`decision`, `draft`), `DEC-AIC-0096` (`decision`, `draft`)

---

## 1. Problem, Scope & User Jobs

Learners using Askesis's new `learning` Area agent (`2.Areas/Learning/Profile.md`, `type: skill` notes, and Course Roadmap entries under `3.Resources/0.Raw/Courses/`) need a dedicated visual surface in `apps/vault-view` to inspect their skill progression and online course roadmap without cluttering the Vault Link Graph (`/`).

### Primary User Jobs (`FR-007`, `US-07`)

1. **Check Area Profile & Learning Capacity at a glance**: See active preferences from `2.Areas/Learning/Profile.md` (weekly capacity, focus tracks, preferred platforms) alongside live vault totals (Skills mastered, average mastery, active courses, distilled concepts).
2. **Track Skill Mastery & Prerequisites transparently**: Scan explicit `type: skill` nodes grouped by track, see derived mastery percentages (`0–100%`) against target levels, understand *why* a skill has its current score (Courses completed, Concepts distilled, Climb mastery), and spot unmet `depends_on` prerequisites immediately.
3. **Manage the Online Course Roadmap**: Filter courses by status (`Active`, `Planned`, `Completed`, `Paused`), monitor lesson completion bars (`completed / total`), see target periods (`2026-Q4`, `2026-11`), and inspect `Course → Concept → Expression` yield.
4. **Drill into Lineage & Source Notes**: Click any Skill or Course to open a right-hand Inspector Drawer with clickable links to linked Courses, Concepts, Expressions, Climb (`/climb#note=<path>`), Obsidian (`obsidian://`), and Graph (`/#open=<path>`) to trace `Course → Concept → Expression` provenance (_Source: DEC-AIC-0089 §Decision (decision, draft)_, _Source: DEC-AIC-0095 §Decision (decision, draft)_).

### Explicit Non-Goals (from PRD §8)

- **Read-only visualization in v1**: No inline editing of `Profile.md`, Skills, or Course status in the browser; all mutations remain preview-then-confirm via `vault-mcp-server` and the `learning` agent (_Source: DEC-AIC-0009 §Decision_, _Source: DEC-AIC-0061 §Decision_).
- **Loopback-only data serving**: `GET /learning.json` is served exclusively by `apps/vault-view-server` over `127.0.0.1` with zero external network calls (_Source: DEC-AIC-0074 §Decision_).
- **No duplicate graph canvas**: Do not embed a second force-directed `ng-diagram` canvas inside `/learning`; use `/#open=<path>` deep-links into Graph (`/`) for spatial lineage exploration.

---

## 2. External Pattern Benchmarks

| Comparable Surface | Pattern Evaluated | What Transfers to `vault-view` `/learning` | What Does NOT Fit |
| :--- | :--- | :--- | :--- |
| **roadmap.sh / Khan Academy Skill Tracks** | Grouped topic tracks with prerequisite tags, clear completion bars, and click-to-inspect resource drawers | Track-grouped Skill Mastery Matrix ordered topologically (foundations → dependents), prerequisite status indicators, and right-hand detail drawer | Hand-drawn static SVG flowcharts that break on dynamic user vaults and collapse poorly on mobile (`390×844`) |
| **Linear Roadmap / Initiatives View** | Status-grouped initiative list (`Active`, `Planned`, `Completed`, `Paused`), progress bars with tabular numerals, target quarter/cycle chips, and instant right-hand inspector | Status-grouped Course Roadmap, `--mono` tabular progress (`7 / 12 lessons`), target period badges, and split inspector drawer | Drag-and-drop Gantt rescheduling or inline status mutations (violates read-only `vault-view` boundary) |
| **GitHub Projects / Notion Learning Hub** | Compact summary header strip with KPI metrics, segmented view tabs (`Overview` / `Skills` / `Courses`), and fast client-side search + filter bar | Compact Area Profile summary strip + 3-mode `SegmentedGroupMoleculeComponent` (`Overview`, `Skills`, `Courses`) + search `/` shortcut | Heavy spreadsheet table chrome or customizable multi-column property builders |

---

## 3. Resolving PRD Open Question #2 — Information Architecture & Layout

### Architectural Decision

**Adopt a Grouped Skill Track & Mastery Matrix + Status-Grouped Course Roadmap in a Unified Two-Section Workspace with Mode Tabs (`Overview` | `Skills` | `Courses`) and a Right-Hand Inspector Drawer** — instead of a freeform interactive DAG canvas.

### Rationale

1. **Zero mental-model duplication with Graph (`/`)**: `apps/vault-view` already owns an interactive force-directed graph canvas at `/` (`feat-graph`) with `Learning` and `Expression` lenses (_Source: DEC-AIC-0088 §Decision (decision, draft)_, _Source: DEC-AIC-0095 §Decision (decision, draft)_). Adding a second interactive DAG canvas at `/learning` would duplicate spatial navigation while making mastery percentages, transparent breakdowns, and course lesson progress harder to scan.
2. **Pre-attentive quantitative scanning**: A track-grouped Skill Mastery Matrix with topologically ordered cards (prerequisites placed before dependents within each track) plus explicit `depends_on` chips with met/unmet status dots communicates dependency order *and* mastery progress simultaneously.
3. **Full keyboard accessibility & mobile resilience**: Structured cards and buttons support linear `Tab` navigation, `Enter`/`Space` selection, and clean single-column stacking at `390×844` — whereas interactive DAG canvases require pan/zoom gestures that degrade sharply on narrow viewports.
4. **In-drawer DAG traversal + 1-click Graph handoff**: Clicking any prerequisite (`Depends on`) or downstream (`Unlocks`) chip in the Skill Inspector jumps directly to that Skill's drawer, and `Show in graph` (`/#open=<path>`) hands off spatial lineage inspection to Graph (`/`) in one click.

---

## 4. Top-Level `/learning` Route & Navigation Shell

### Route Registration (`apps/vault-view/src/app/app.routes.ts`)

Add a lazy-loaded route following `DEC-AIC-0062` (_Source: DEC-AIC-0062 §Decision (decision, draft)_):

```ts
{
  path: 'learning',
  loadComponent: () =>
    import('@askesis/vault-view-feat-learning').then(
      (m) => m.LearningFeatureComponent,
    ),
}
```

### Top Shell Navigation (`AppComponent.navItems` & `HeaderShellComponent`)

Add `Learning` as the 5th navigation item in `apps/vault-view/src/app/app.component.ts`:

1. `Graph` (`/`) — `Vault link graph`
2. `Plans` (`/plans`) — `Plans: goals and effort`
3. `Climb` (`/climb`) — `Climb: seven learning steps`
4. `Raw` (`/raw`) — `Raw: handwritten daily notes`
5. **`Learning` (`/learning`)** — `Learning: skills and course roadmap`

Also update the default `navItems` fallback in `HeaderShellComponent` (`libs/vault-view/ui/src/lib/shell/header/header.component.ts`) to stay consistent.

### Responsive Header Behavior (`1440×900` & `390×844`)

- **Desktop (`1440×900`)**: Brand emblem + title/subtitle on left, flex spacer, all 5 nav pills (`Graph`, `Plans`, `Climb`, `Raw`, `Learning`) with `gap: 6px`, and `Present`, `Theme`, `Refresh` buttons on right. Active `/learning` tab receives `.icon-btn.active` (`background: var(--accent-soft); border-color: var(--accent); color: var(--accent)`).
- **Mobile (`390×844`)**: At `390px` viewport (`358px` header inner width minus `3 × 36px` utility icon buttons = `236px` remaining), 5 text pills total `~260px`. To guarantee **zero horizontal page overflow and zero clipped tabs** in `libs/vault-view/ui/src/lib/shell/header/header.component.css`:
  - At `@media (max-width: 520px)`: set `.nav { min-width: 0; overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; }`, `.nav::-webkit-scrollbar { display: none; }`, and `.nav .icon-btn, .vault-header > .icon-btn { flex-shrink: 0; }`.
  - Keep `.icon-btn` height at `36px` (accessible touch target) and keep `.brand` hidden at `<= 440px` so the scrollable 5-tab nav pill strip has maximum horizontal room.
- **Keyboard & A11y**: All 5 links remain native `<a routerLink>` inside `<nav class="nav" aria-label="Vault views">`, with `aria-current="page"` applied via Angular Router (`routerLinkActive="active"` + `ariaCurrentWhenActive="page"`), and visible `2px solid var(--accent)` `:focus-visible` outline (`styles.css`).

---

## 5. Page Layout & Component Anatomy

Follow the established full-height shell geometry of `feat-plans`, `feat-climb`, and `feat-raw` (`padding-top: 84px; height: 100vh; display: flex; flex-direction: column; overflow: hidden`).

### 5.1 Top Control Bar (`.vault-learning-bar`)

Single sticky bar (`padding: 10px 24px`, `background: var(--panel-solid)`, `border-bottom: 1px solid var(--line)`, `gap: 12px`, `flex-wrap: wrap`):

1. **View Mode (`SegmentedGroupMoleculeComponent`)**:
   - `Overview` (default — shows Profile Banner + Skills Matrix + Course Roadmap)
   - `Skills (N)` (focuses Skill Matrix + Track filter chips)
   - `Courses (M)` (focuses Course Roadmap + Status filter chips)
2. **Search Input (`.search-wrap`)**:
   - `<input type="search">` (`placeholder="Filter skills, tracks, courses, or platforms…"`, `aria-label="Filter learning skills and courses"`), focused via `/` shortcut, with clear `×` button (`Esc` clears search when focused).
3. **Contextual Filter Chips (right side or wrapping cleanly)**:
   - When in `Overview` or `Courses`: Course status pills (`All`, `Active`, `Planned`, `Completed`, `Paused`) with tabular counts.
   - When in `Skills`: Track filter pills (`All tracks`, `<Track 1>`, `<Track 2>`, …) derived from `skills`.

### 5.2 Area Profile Summary Header (`LearningProfileBannerCompositeComponent`)

Rendered at the top of the workspace scroll area (max-width `1480px`, `margin: 0 auto`, `border-radius: 14px`, `background: var(--panel)`, `border: 1px solid var(--line)`, `padding: 14px 18px`):

- **Populated state (`profile !== null`)**:
  - **Left column**:
    - `EyebrowAtomComponent` (`Learning Area Profile`, color `var(--areas)`)
    - **Profile meta strip**: Weekly capacity badge (e.g. `6h / week` in `--mono`), Focus tracks (`TagAtomComponent` pills, max 5 shown + `+N more`), Preferred platforms (muted dot-separated list, e.g., `Frontend Masters · Coursera · YouTube`).
    - Subtle `NoteLinksMoleculeComponent` (`variant="link"`, `obsidianLabel="Edit Profile.md"`, `showGraph=false`) so the user can open `2.Areas/Learning/Profile.md` in Obsidian.
  - **Right column**:
    - Compact 4-metric KPI strip (`--mono`, `font-variant-numeric: tabular-nums`):
      - **Skills Mastered**: `<mastered> / <total>` (count with derived mastery `>= 80%`)
      - **Avg Mastery**: `<avg>%`
      - **Active Courses**: `<activeCount>`
      - **Concepts Distilled**: `<conceptsCount>`
- **Empty profile nudge (`profile === null`, when skills or courses exist)**:
  - Compact single-row calm banner (`border: 1px dashed color-mix(in srgb, var(--areas) 45%, var(--line))`, `background: color-mix(in srgb, var(--areas) 6%, var(--panel-solid))`):
    - Copy: *"No Learning Area profile yet — run `learning-profile` with the `learning` agent to configure weekly capacity, focus tracks, and preferred platforms in `2.Areas/Learning/Profile.md`."*

### 5.3 Workspace Split (`.vault-learning-workspace`)

- **Default (no selection)**: Single centered scrollable column (`max-width: 1480px`, `padding: 20px 24px 36px`).
- **Inspecting (Skill or Course selected)**:
  - **Desktop (`>= 1024px`)**: `display: grid; grid-template-columns: minmax(0, 1fr) minmax(340px, 420px); gap: 18px; overflow: hidden; padding: 16px 20px 20px;`. Left pane scrolls independently; right pane hosts `DetailDrawerMoleculeComponent` (`surface="panel"`, `closable=true`).
  - **Tablet & Mobile (`<= 1023px`)**: Right inspector opens as a fixed overlay sheet (`position: fixed; inset: 76px 10px 10px; z-index: 15; box-shadow: var(--shadow); border-radius: 16px;`), preserving exact scroll position underneath when closed via `Esc` or `×` (matching `feat-raw`).

### 5.4 Skill Track & Mastery Matrix (`LearningSkillMatrixCompositeComponent`)

- **Section Heading**: `Skills & Mastery` (`h2`, `12px`, uppercase, `letter-spacing: 0.08em`, `color: var(--muted)`).
- **Track Grouping**:
  - Skills grouped by `skill.track` (fallback: `General`), ordered alphabetically or by `profile.focusTracks` priority first.
  - Within each track, skills are **topologically ordered** (prerequisites with zero unmet track-local `depends_on` first, then dependent skills; alphabetical tie-break).
  - Responsive CSS grid per track: `grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px;`.
- **Skill Card Anatomy** (`<article class="skill-card">`, clickable primary button overlay or `<button type="button" class="skill-card">` with nested prerequisite chips handled cleanly via semantic structure so there are **zero nested interactive elements** — WCAG 2.2 compliance!):
  - **Accessibility note on card interactivity**: Make the card container an `<article class="skill-card" [class.selected]="...">` where the header/title is a `<button type="button" class="skill-card-trigger">` (or clicking the card body triggers selection while prerequisite chips are sibling `<button type="button">` elements in the footer with `$event.stopPropagation()`). This avoids invalid nested `<button>` inside `<button>`.
  - **Header Row**:
    - Skill Title (`15px`, `font-weight: 600`, `-webkit-line-clamp: 2`).
    - Right cluster: Target Level pill (`TagAtomComponent`, e.g., `Advanced`) + Derived Mastery `%` (`15px`, `--mono`, `font-weight: 650`, `font-variant-numeric: tabular-nums`, colored by mastery tier).
  - **Mastery Progress Bar**:
    - `height: 6px; border-radius: 999px; background: var(--untouched); overflow: hidden;`
    - Inner fill (`width: <mastery>%`, `role="progressbar"`, `aria-label="<Title> mastery"`, `aria-valuenow="<mastery>"`, `aria-valuemin="0"`, `aria-valuemax="100"`):
      - `>= 80%`: `var(--done)` (emerald)
      - `40–79%`: `var(--bold)` (cyan)
      - `1–39%`: `var(--courses)` (indigo)
      - `0%`: transparent (`0%` width)
  - **Transparent Mastery Breakdown Strip**:
    - Three compact `--mono` (`11.5px`) inline counters separated by `·`:
      - `<coursesCompleted>/<coursesTotal> courses`
      - `<conceptsCount> concepts`
      - `<climbPercent>% climb`
    - Ensures derived mastery is always explainable at a glance without hovering or opening the drawer.
  - **Prerequisite Row** (rendered only when `dependsOn.length > 0`):
    - Label `Requires:` (`11px`, `color: var(--muted)`) followed by compact clickable prerequisite chips (`<button type="button" class="prereq-chip">`):
      - `6px` status dot: `var(--done)` when prerequisite mastery `>= 70%`, `var(--slip)` (amber) when `< 70%` (visual blocker cue).
      - Clicking a prerequisite chip selects that prerequisite Skill in the inspector; hovering highlights its card in the matrix (`[class.prereq-highlighted]`) if visible!

### 5.5 Course Roadmap (`LearningCourseRoadmapCompositeComponent`)

- **Section Heading**: `Course Roadmap` (`h2`, `12px`, uppercase, `letter-spacing: 0.08em`, `color: var(--muted)`).
- **Status Grouping**:
  - When status filter is `All`: grouped into ordered subsections — **Active**, **Planned** (sorted by `targetPeriod` ascending), **Completed**, **Paused** — omitting empty groups.
  - When a specific status chip is active: flat responsive grid (`repeat(auto-fill, minmax(300px, 1fr))`, `gap: 14px`).
- **Course Card Anatomy** (`<article class="course-card" [class.selected]="...">`):
  - **Header Row**:
    - Small `24×24px` rounded-square Video Course badge (`rx=6`, `background: color-mix(in srgb, var(--courses) 14%, transparent)`, `color: var(--courses)`) with play-triangle SVG glyph — visually consistent with `DEC-AIC-0089` Graph Course hubs (_Source: DEC-AIC-0089 §Decision (decision, draft)_).
    - Course Title (`15px`, `font-weight: 600`, 2-line clamp, `<button type="button" class="course-card-trigger">`).
    - Status pill (`StatusPillAtomComponent`):
      - `Active` → `var(--bold-ink)`
      - `Planned` → `var(--planned)`
      - `Completed` → `var(--done-ink)`
      - `Paused` → `var(--ws-draft)`
  - **Meta Row**:
    - Platform pill (`TagAtomComponent`, e.g., `Frontend Masters`)
    - Target Period (`--mono`, `12px`, `color: var(--muted)`, e.g., `2026-Q4`)
    - Estimated duration (`--mono`, `12px`, `color: var(--muted)`, e.g., `14h`) if present
  - **Lesson Completion Progress Bar**:
    - Label row: `<lessonsComplete> / <lessonCount> lessons` (left, `--mono`, `12px`, tabular-nums) and `<percent>%` (right, `--mono`, `12px`). When `lessonCount === 0` (planned course not yet ingested), shows `Not ingested yet` in muted italic.
    - `6px` progress bar (`background: var(--untouched)`, fill `var(--done)` at `100%` or `completed`, else `var(--courses)`).
  - **Linked Skills & Lineage Footer**:
    - Linked Skill chips (clickable `<button type="button">` pills with `--areas` dot → opens that Skill in the inspector).
    - Lineage yield counts (`--mono`, `11.5px`):
      - `<conceptsCount> concepts` (`--resources` dot)
      - `<expressionsCount> expressions` (`--expression` dot)
    - Direct 1-click Graph lineage link: `<a [href]="graphNoteHref(course.path)">Graph ↗</a>` (`/#open=<coursePath>`) opening the Video Course hub in Graph (`/`) to inspect `Course → Concept → Expression` lineage (_Source: DEC-AIC-0089 §Decision (decision, draft)_, _Source: DEC-AIC-0095 §Decision (decision, draft)_).

### 5.6 Right-Hand Inspector Drawer

Wraps `DetailDrawerMoleculeComponent` (`surface="panel"`, `closable=true`, `ariaLabel="Learning details"`):

#### A. Skill Inspector (`LearningSkillInspectorCompositeComponent`)

1. **Header**: `EyebrowAtomComponent` (`Skill · <Track>`, `var(--areas)`), Title (`h2`, `18px`), Target Level `TagAtomComponent`, `NoteLinksMoleculeComponent` (`variant="button"`, `showGraph=true`, `graphLabel="Show in graph"` → `/#open=<skill.path>`, `obsidianLabel="Open in Obsidian"`).
2. **Derived Mastery Breakdown (`SectionCardAtomComponent`)**:
   - Large `--mono` mastery readout (`<mastery>%`) + progress bar + target level comparison.
   - 3-row transparent breakdown table:
     - **Courses**: `<completed> / <total>` completed
     - **Concepts**: `<count>` distilled
     - **Climb**: `<climbPercent>%` average across linked concepts (`read → teach`)
3. **Prerequisites & Unlocks (`SectionCardAtomComponent`, shown when non-empty)**:
   - `Depends on`: clickable buttons with met (`--done`) / unmet (`--slip`) status dot + mastery `%`; clicking switches inspector to that prerequisite Skill.
   - `Unlocks`: clickable buttons for downstream Skills that depend on this Skill.
4. **Linked Courses (`SectionCardAtomComponent`)**:
   - Clickable list of courses tagged with this skill (title, status pill, `X/Y lessons`); clicking switches inspector to that Course.
5. **Linked Concepts (`SectionCardAtomComponent`)**:
   - List of distilled concepts with Climb rung tag and quick links to Graph (`/#open=<path>`) and Climb (`/climb#note=<path>`).
6. **Derived Expressions (`SectionCardAtomComponent`, shown when `expressions.length > 0`)**:
   - List of `type: expression` notes derived from this skill's concepts/courses (`--expression` dot + `expression_kind` tag + title + Graph link `/#open=<path>`).

#### B. Course Inspector (`LearningCourseInspectorCompositeComponent`)

1. **Header**: `EyebrowAtomComponent` (`Course · <Platform>`, `var(--courses)`), Title (`h2`, `18px`), Status `StatusPillAtomComponent`, `NoteLinksMoleculeComponent` (`variant="button"`, `showGraph=true`, `graphLabel="Trace lineage in Graph"` → `/#open=<course.path>`, `obsidianLabel="Open course index"`), plus optional external URL button (`target="_blank" rel="noopener noreferrer"`) when `course.url` is set.
2. **Progress & Schedule (`SectionCardAtomComponent`)**:
   - Lesson progress bar (`X / Y lessons · Z%`), target period, estimated duration, and a `View in Plans` link (`/plans`) when scheduled.
3. **Linked Skills (`SectionCardAtomComponent`)**:
   - Clickable skill pills showing each linked Skill's current mastery `%`; clicking switches inspector to that Skill.
4. **Lessons (`SectionCardAtomComponent`)**:
   - Ordered list of `raw_role: lesson` notes (`1. …`, `2. …`) with completion dot (`--done` vs `--untouched`), title, and `NoteLinksMoleculeComponent` (`variant="icon"`). If `lessons.length === 0`, calm hint: *"No transcripts ingested yet — run `ingest-course` with the `learning` agent."*
5. **Distilled Concepts (`SectionCardAtomComponent`)**:
   - `Course → Concept` list with Climb rung pill and Graph/Climb links.
6. **Derived Expressions (`SectionCardAtomComponent`)**:
   - `Course → Concept → Expression` list (`--expression` dot, channel kind, published/draft status, Graph deep-link). If `concepts.length > 0 && expressions.length === 0`, subtle hint: *"Run `decide-rank` with the `learning` agent to pick the best concepts for a blog post, social post, or talk."*

---

## 6. Color, Surface & Token Discipline (WCAG 2.2 AA/AAA)

Reuses the existing orthogonal token palette in `apps/vault-view/src/styles.css` (`DEC-AIC-0088`, `DEC-AIC-0095`) with **only one new semantic ink token** (`--done-ink`) mirroring the existing `--bold` / `--bold-ink` pattern so emerald status text meets WCAG 2.2 AA (`>= 4.5:1`) in light mode as well as dark mode.

### Token Addition (`apps/vault-view/src/styles.css`)

| Token | Dark (`#0e1320` surface) | Light (`#ffffff` surface) | Purpose |
| :--- | :--- | :--- | :--- |
| `--done-ink` *(new)* | `#34d399` (**9.64:1** AAA; **7.90:1** on 12% pill) | `#047857` (**5.48:1** AA; **4.63:1** on 12% pill) | Accessible text & border for `Completed` course pills and `>= 80%` mastery labels |

### Verified Contrast Matrix (Existing + New Tokens)

| Semantic Role | Token | Dark Value & Contrast vs `#0e1320` | Light Value & Contrast vs `#ffffff` | WCAG 2.2 Compliance |
| :--- | :--- | :--- | :--- | :--- |
| Primary text | `--text` | `#eef2f8` (**16.50:1**) | `#0f172a` (**17.85:1**) | AAA text |
| Secondary / meta text | `--muted` | `#93a0b4` (**7.00:1**) | `#55627a` (**6.15:1**) | AA/AAA text |
| Area Profile & Skill eyebrow | `--areas` | `#a78bfa` (**6.81:1**) | `#7c3aed` (**5.70:1**) | AA text |
| Course hub glyph & progress fill | `--courses` | `#818cf8` (**6.22:1**) | `#4338ca` (**7.90:1**) | AA/AAA text & non-text |
| Active course pill / mid mastery text | `--bold-ink` | `#8ef0ff` (**14.18:1**) | `#0b6278` (**6.92:1**) | AA/AAA text |
| Mid mastery progress fill | `--bold` | `#22d3ee` (**10.26:1**) | `#0891b2` (**3.68:1**) | AA non-text (`>= 3.0:1`) |
| Completed pill / high mastery text | `--done-ink` | `#34d399` (**9.64:1**) | `#047857` (**5.48:1**) | AA/AAA text |
| Completed progress fill / met prereq dot | `--done` | `#34d399` (**9.64:1**) | `#059669` (**3.77:1**) | AA non-text (`>= 3.0:1`) |
| Planned course pill | `--planned` | `#8fa8ff` (**8.13:1**) | `#4f6ef7` (**4.28:1** → use `var(--courses)` `#4338ca` **7.90:1** or `14px` semibold) | AA (prefer `--courses` for small Planned pill text in light mode!) |
| Paused course pill | `--ws-draft` | `#94a3b8` (**7.23:1**) | `#64748b` (**4.76:1**) | AA text (avoid `--dropped` `#94a3b8` in light mode: `2.56:1` fails!) |
| Unmet prerequisite indicator dot | `--slip` | `#fbbf24` (**11.11:1**) | `#d97706` (**3.19:1**) | AA non-text dot (`>= 3.0:1`); pair with `--text` label |
| Expression lineage badge | `--expression` | `#a3e635` (**12.30:1**) | `#4d7c0f` (**4.99:1**) | AA/AAA text |
| Error banner | `--wrong` | `#fb7185` (**6.89:1**) | `#e11d48` (**4.70:1**) | AA text |

**Guardrail**: Never use `--complete` (`#10b981`, `2.54:1` in light) or `--dropped` (`#94a3b8`, `2.56:1` in light) as text color in light mode. Always use `--done-ink` for completed/mastered text and `--ws-draft` for paused text.

---

## 7. Component Taxonomy (`DEC-AIC-0062` / `DEC-AIC-0063`)

Every component below MUST set `ChangeDetectionStrategy.OnPush`, explicit `public`/`private` member modifiers, separate `.html` and `.css` files (zero `@Component({ styles })`, zero static `style="..."`), soft cap `~250 LOC` per file, and zero source comments (_Source: DEC-AIC-0011 §Decision_, _Source: DEC-AIC-0062 §Decision (decision, draft)_, _Source: DEC-AIC-0063 §Decision (decision, draft)_).

### 7.1 Data-Access Layer (`libs/vault-view/data-access/src/lib/learning/`)

| File | Responsibility |
| :--- | :--- |
| `learning.dto.ts` | Frontend-owned DTO interfaces (`LearningViewDto`, `LearningProfileDto`, `LearningSkillDto`, `LearningCourseDto`, `LearningLessonDto`, `LearningConceptRefDto`, `LearningExpressionRefDto`) |
| `learning-api.service.ts` | Pure Angular `HttpClient` service (`GET /learning.json`) |
| `learning.store.ts` | Focused signal store (`LearningStore`): loads data, reloads on `ShellStore.refreshTick()`, owns `activeTab`, `courseStatusFilter`, `trackFilter`, `searchQuery`, `selection`, and pure `computed()` selectors (topologically sorted track groups, status-grouped courses, skill lookup map, unlocks reverse index) |

### 7.2 Feature Library (`libs/vault-view/feat-learning/`)

Sole public export in `libs/vault-view/feat-learning/src/index.ts`: `LearningFeatureComponent`.

| Role (`DEC-AIC-0063`) | Directory & Class Name | Selector | State / `data-access` | Responsibility |
| :--- | :--- | :--- | :--- | :--- |
| **Feature** | `src/lib/learning.component.{ts,html,css}` → `LearningFeatureComponent` | `vault-learning-feature` | Injects `LearningStore` | Route shell, top control bar, keyboard shortcuts (`/` focus search, `Esc` close drawer/clear search), coordinates workspace + inspector |
| **Composite** | `composite/profile-banner/profile-banner.component.{ts,html,css}` → `LearningProfileBannerCompositeComponent` | `vault-learning-profile-banner` | Pure `input()`/`output()` (zero `data-access`) | Renders Area Profile summary strip + 4 KPI tiles, or calm empty-profile nudge |
| **Composite** | `composite/skill-matrix/skill-matrix.component.{ts,html,css}` → `LearningSkillMatrixCompositeComponent` | `vault-learning-skill-matrix` | Pure `input()`/`output()` (zero `data-access`) | Renders track-grouped, topologically sorted Skill cards with mastery bars, transparent breakdown strip, and clickable prerequisite chips |
| **Composite** | `composite/course-roadmap/course-roadmap.component.{ts,html,css}` → `LearningCourseRoadmapCompositeComponent` | `vault-learning-course-roadmap` | Pure `input()`/`output()` (zero `data-access`) | Renders status-grouped Course cards with play glyph, status pill, lesson progress bar, linked skill chips, concept/expression yield, and Graph lineage link |
| **Composite** | `composite/skill-inspector/skill-inspector.component.{ts,html,css}` → `LearningSkillInspectorCompositeComponent` | `vault-learning-skill-inspector` | Pure `input()`/`output()` (zero `data-access`) | Renders right-hand `DetailDrawerMoleculeComponent` for a selected Skill (breakdown, depends_on, unlocks, courses, concepts, expressions, Obsidian/Graph links) |
| **Composite** | `composite/course-inspector/course-inspector.component.{ts,html,css}` → `LearningCourseInspectorCompositeComponent` | `vault-learning-course-inspector` | Pure `input()`/`output()` (zero `data-access`) | Renders right-hand `DetailDrawerMoleculeComponent` for a selected Course (progress, schedule, linked skills, ordered lessons, distilled concepts, derived expressions, Obsidian/Graph links) |
| **Composite** | `composite/empty-state/empty-state.component.{ts,html,css}` → `LearningEmptyStateCompositeComponent` | `vault-learning-empty-state` | Pure `input()`/`output()` (zero `data-access`) | Renders full-page onboarding card when neither skills nor courses exist yet, listing exact `learning` agent skills to run |

*Why no `*SmartComponent`?* Unlike `feat-climb` (interactive drawing/sketch canvases) or `feat-graph` (`ng-diagram` canvas + focus reader), `/learning` is a cohesive read-only overview + inspector route. Holding state in `LearningFeatureComponent` + `LearningStore` and keeping all six sub-views pure `*CompositeComponent`s maximizes unit-testability and maintains strict `DEC-AIC-0063` separation.

### 7.3 Reused Shared UI Primitives (`@askesis/vault-view-ui`)

Reuse directly — **do not duplicate**:
- `HeaderShellComponent` (with 5-tab mobile scroll polish)
- `SegmentedGroupMoleculeComponent` (`Overview | Skills | Courses`)
- `DetailDrawerMoleculeComponent` (right-hand inspector frame)
- `MetricTilesMoleculeComponent` (optional KPI tiles in profile/inspector)
- `NoteLinksMoleculeComponent` (Obsidian `obsidian://` + Graph `/#open=` buttons/icons)
- `StatusPillAtomComponent`, `TagAtomComponent`, `ButtonAtomComponent`, `EyebrowAtomComponent`, `GlassCardAtomComponent`, `SectionCardAtomComponent`

---

## 8. 7-State Matrix for `/learning`

| # | State | Visual & Interactive Contract |
| :--- | :--- | :--- |
| **1** | **Default (Populated)** | `Overview` tab active. Top bar shows `Overview \| Skills (N) \| Courses (M)`, search input, and status chips. Profile Summary Header shows weekly capacity, focus tracks, platforms, and 4 KPI metrics. Below: `Skills & Mastery` (grouped by track, ordered topologically) followed by `Course Roadmap` (`Active` → `Planned` → `Completed` → `Paused`). No inspector open. |
| **2** | **Hover & Focus / Keyboard** | Cards elevate subtly on hover (`border-color: var(--line-strong); background: var(--raised-2)`). Hovering a `Requires:` prerequisite chip highlights the target Skill card in the matrix (`border-color: var(--areas)`). Pressing `/` focuses search; `Tab` moves linearly through controls, cards, prerequisite chips, and Graph links with `2px solid var(--accent)` `:focus-visible` rings; `Enter`/`Space` opens the inspector; `Esc` closes the inspector (or clears search if search is focused). All transitions respect `prefers-reduced-motion: reduce`. |
| **3** | **Selected / Inspector Open** | Selected Skill or Course card shows `border-color: var(--accent); background: var(--accent-soft)`. Desktop (`>= 1024px`) splits into scrollable main pane + `340–420px` right-hand `DetailDrawerMoleculeComponent`. Clicking a linked Course inside Skill Inspector (or a linked Skill inside Course Inspector, or a `Depends on`/`Unlocks` chip) smoothly transitions the inspector to that entity without losing filter state. |
| **4** | **Filtered** | Filtering by status (`Active`, `Planned`, `Completed`, `Paused`), track chip, or search query updates visible cards live and updates counts. When filters match zero Skills and zero Courses, render a calm `SectionCardAtomComponent` with *"No skills or courses match your current filters."* and a single `Clear filters` `ButtonAtomComponent`. |
| **5** | **Empty States (4 variants)** | (a) **No Profile only**: calm dashed `--areas` banner hinting `learning-profile`. (b) **No Skills yet** (courses exist): `SectionCardAtomComponent` inside Skills section hinting *"Add explicit `type: skill` notes under `2.Areas/Learning/Skills/` or run `learning-profile` with the `learning` agent."* (c) **No Courses yet** (skills exist): `SectionCardAtomComponent` inside Courses section hinting *"Run `research-courses` to find & Basal-rank courses, or `ingest-course` to import transcripts."* (d) **Completely Empty Learning Area** (no profile, no skills, no courses): centered `GlassCardAtomComponent` onboarding checklist with 3 numbered steps (`learning-profile` → `research-courses` → `schedule-course` / `ingest-course`) + `Refresh` button. |
| **6** | **Loading & Error** | **Loading**: `role="status" aria-busy="true"` with muted label (`Loading learning area…`) and subtle skeleton cards (1 wide profile skeleton + 3 skill skeletons + 3 course skeletons, no jarring pulse under `prefers-reduced-motion`). **Error**: `role="alert"` bordered card (`border: 1px solid var(--wrong); color: var(--wrong)`) showing the error message + `Retry` `ButtonAtomComponent`. |
| **7** | **Overflow & Mobile (`390×844`)** | Long skill/course titles clamp cleanly to 2 lines (`-webkit-line-clamp: 2`, full title in `title` attribute and unwrapped in Inspector). Track & skill grids use `minmax(0, 1fr)` so long unbroken strings never cause horizontal overflow. At `<= 1023px`, Inspector renders as a full-viewport overlay sheet (`inset: 76px 10px 10px`). At `390×844`, top shell `.nav` scrolls horizontally with zero page overflow, profile KPIs wrap into a `2×2` grid, and all interactive controls maintain `>= 36px` touch height. |

---

## 9. Accessibility Checklist

- **Landmarks**: Single `<main>` (from `AppComponent`), `<nav aria-label="Vault views">` with `aria-current="page"`, `<section aria-labelledby="...">` for Skills & Mastery and Course Roadmap, `<aside aria-label="Learning details">` via `DetailDrawerMoleculeComponent`.
- **Progress bars**: Every skill mastery bar and course lesson progress bar uses `role="progressbar"` with `aria-label`, `aria-valuenow`, `aria-valuemin="0"`, `aria-valuemax="100"`.
- **No nested interactive controls**: Skill and Course cards use semantic `<article>` containers with sibling `<button>`/`<a>` triggers rather than nesting `<button>` inside `<button>`.
- **Live announcements**: Loading uses `role="status" aria-busy="true"`; errors use `role="alert"`; filter result count changes announce politely if zero matches occur.
- **Reduced motion**: Inherit global `@media (prefers-reduced-motion: reduce)` in `apps/vault-view/src/styles.css`.

---

## 10. Builder Handoff Notes

1. **Token update**: Add `--done-ink` (`#34d399` dark / `#047857` light) to `apps/vault-view/src/styles.css`.
2. **Header responsive update**: Add `Learning` to `AppComponent.navItems` (and `HeaderShellComponent` defaults) and add the `@media (max-width: 520px)` scrollable `.nav` rule in `libs/vault-view/ui/src/lib/shell/header/header.component.css`.
3. **Nx library scaffolding**: Generate `libs/vault-view/feat-learning` with tags `scope:vault-view`, `architecture:layered`, `type:feat` matching `feat-raw` and `feat-plans`, exporting only `LearningFeatureComponent` from `src/index.ts`.
4. **Backend payload alignment**: `GET /learning.json` from `apps/vault-view-server` (`libs/vault/adapter-view`) should provide `vaultName`, `profile` (nullable), `skills[]` (including derived `mastery`, `coursesCompleted`, `coursesTotal`, `conceptsCount`, `climbPercent`, `dependsOn[]`, `linkedCourses[]`, `linkedConcepts[]`, `linkedExpressions[]`), and `courses[]` (including `status`, `platform`, `url`, `targetPeriod`, `estimatedHours`, `lessonCount`, `lessonsComplete`, `lessons[]`, `linkedSkills[]`, `concepts[]`, `expressions[]`).
5. **Verification gates**: Run `npx nx lint vault-view-feat-learning`, `npx nx typecheck vault-view-feat-learning`, `npx nx test vault-view-feat-learning`, `npx nx build vault-view`, and perform a post-build `ui-audit` at `1440×900` and `390×844` in both dark and light themes.
