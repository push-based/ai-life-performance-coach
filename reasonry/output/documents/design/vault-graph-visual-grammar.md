# Vault Graph Visual Grammar, Folding Containers & Lenses — Design Spec

- **Target surface**: `apps/vault-view` (Graph view `/` and shell header) + `libs/vault/application` (`view-graph.ts`)
- **Status**: Proposed design spec for implementation handoff
- **Governing decisions**: `DEC-AIC-0031`, `DEC-AIC-0053`, `DEC-AIC-0054`, `DEC-AIC-0057`, `DEC-AIC-0058`, `DEC-AIC-0062`
- **Grounding evidence**: `EVID-AIC-0001` (`evidence`, `active`)

## 1. Problem & User Flow

In the `apps/vault-view` graph, Books are immediately recognizable in under 500 ms because they combine five pre-attentive cues (larger `r=15` scale, rounded frame, open-book glyph, progress arc, and folded chapters), whereas Plans (`year`/`quarter`/`month`/`week`/`day`), Projects, Workstreams, Areas, and Habits collapse into undifferentiated `5–11px` shapes with hue collisions across 27 filter states and no visible canvas legend _Source: EVID-AIC-0001 §Result (evidence, active)_.

Additionally, Projects do not fold their child `project-notes` on the canvas, and Video Courses modeled as Projects dump every lesson note directly into the top-level force layout, polluting the graph _Source: EVID-AIC-0001 §Result (evidence, active)_.

### Target User Flow

1. **First-glance orientation (`<5s`)**: Opening `/` shows the **All (Folded)** lens by default—only macro hubs (Books, Video Courses, Projects, Areas, active top-level Plans) plus a compact, toggleable **Canvas Legend** pill.
2. **Lens switching**: One-click lens selector switches between **All (Folded)**, **Learning** (Books, Courses, Reading Notes, Concepts), and **Execution** (Projects, Workstreams, Areas, Plans, Habits).
3. **Progressive disclosure by clicking any container**:
   - Clicking a **Book** expands its chapter ring and concept layout (preserved).
   - Clicking a **Video Course** expands its lesson ring and distilled concepts.
   - Clicking a **Project** expands its folded `project-notes` and workstreams around the project hub.
   - Clicking a **Plan** highlights or unfolds its child period plans (`Year → Quarter → Month → Week → Day`).

## 2. Orthogonal Visual Grammar

Every visual channel carries exactly one semantic dimension _Source: EVID-AIC-0001 §Interpretation (evidence, active)_:

- **Silhouette + Internal Glyph** = Entity Type
- **Size Tier** = Hierarchy / Containment Level
- **Color Hue** = Domain Family (max 5 distinct hues, zero cross-category collisions)
- **Stroke / Ring / Badge** = Lifecycle Status or Progress

| Entity | Silhouette & Glyph | Size Tier | Domain Hue Family | Status / Progress Channel | Folding Behavior |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Book** | Rounded square + open-book glyph | Hub (`r=15`) | Knowledge (Blue) | Outer completion ring (emerald/cyan) | Folds `chapters` (preserved) |
| **Video Course** | Rounded square + play-triangle glyph | Hub (`r=15`) | Knowledge (Indigo/Blue) | Outer completion ring | Folds `lessons` like Books |
| **Project** | Rounded badge + target/flag glyph | Hub (`r=14`) | Execution (Orange) | Count badge (`N WS` / `M notes`) | Folds `project-notes` until expanded |
| **Area** | Soft-cornered compass/diamond-box + compass glyph | Hub (`r=13`) | Stewardship (Violet) | Always-on hub label | Anchor for Projects & Habits |
| **Workstream** | Circle/pill + 5-state stroke/check/double-ring | Mid (`r=8`) | Execution-Teal | 5-state lifecycle (`draft`, `ready`, `in-progress`, `finished`, `migrated`) _Source: DEC-AIC-0058 §Decision (decision, draft)_ | Grouped with parent Project |
| **Habit Owner** | Repeat loop glyph (`↻`) badge on owning workstream/area | Mid (`r=9`) | Stewardship / Routine | Habit count badge from `## Habits` _Source: DEC-AIC-0031 §Decision_ | Highlighted in Execution lens |
| **Plan (`Y/Q/M/W/D`)** | Hexagon with level letter glyph (`Y`, `Q`, `M`, `W`, `D`) | Scaled: `Y=14`, `Q=12`, `M=10`, `W=8`, `D=6` | Time (Gold/Amber luminance ramp) | Luminance steps by period level (no collision with cyan/rose/green) | Optional period folding (`Y→Q→M→W→D`) |
| **Concept Note** | Diamond | Leaf (`r=7`) | Knowledge (Blue) | Mastery ring (`attempted`, `tier1`, `tier2`) | Attached to Book/Course (`side-by-side` or `orbital`) |

## 3. Token & Color System Updates

Resolve the five hue collisions identified in `apps/vault-view/src/styles.css` _Source: EVID-AIC-0001 §Result (evidence, active)_:

- **Time / Plans**: Replace the rainbow plan palette (`--plan-year` amber, `--plan-quarter` yellow, `--plan-month` lime, `--plan-week` cyan, `--plan-day` rose) with a single **warm gold/amber luminance ramp** across all 5 levels so Plans never collide with `--ws-ready` (cyan) or `--attempted` (rose).
- **Workstreams**: Keep a single teal/slate execution family differentiated primarily by stroke/fill/checkmark/double-ring (`DEC-AIC-0058`) rather than colliding with `--areas` (violet) or `--complete` (emerald).
- **Contrast**: All glyphs inside filled hubs use `var(--halo)` or `var(--cell-filled-ink)` meeting WCAG 2.2 AA (>= 4.5:1 for text/labels, >= 3:1 for non-text icons).

## 4. Component & Data Contracts (`DEC-AIC-0062`)

1. **`libs/vault/application/src/lib/vault/view-graph.ts`**:
   - Add `habitCount: number` (count of habit definitions under `## Habits` per `DEC-AIC-0031`) to `VaultViewGraph` nodes.
   - Add `course` container support (`rawRole: 'course-index' | 'lesson'` or `course: string | null`) for structured video courses under `3.Resources/0.Raw/Courses/` (and/or `type: course` frontmatter).
2. **`libs/vault-view/ui`** (pure `input()`/`output()`, `OnPush`, zero `data-access` imports _Source: DEC-AIC-0062 §Decision (decision, draft)_):
   - `GraphLegendMoleculeComponent` (`vault-graph-legend`): compact collapsible legend showing the entity silhouettes, glyphs, and size tiers.
   - Reuse `SegmentedGroupMoleculeComponent` for the 3 Graph Lenses (`All (Folded)`, `Learning`, `Execution`).
   - Fix `HeaderShellComponent` below `540px` so the brand title/subtitle never collides with the `Graph` nav pill _Source: EVID-AIC-0001 §Result (evidence, active)_.
3. **`libs/vault-view/data-access` & `libs/vault-view/feat-graph`**:
   - Add `expandedProjects` (and `expandedCourses`) signals in `GraphFilterStore` mirroring `expandedBooks`.
   - Add `activeLens: 'all' | 'learning' | 'execution'` signal in `GraphFilterStore` with persisted preference.
   - Reposition `.layout-toggle` in `GraphCanvasControlsCompositeComponent` so opening `Filters` never overlaps it _Source: EVID-AIC-0001 §Result (evidence, active)_.

## 5. 7-State & Accessibility Contract

- **Default**: Folded hubs with clear silhouettes, glyphs, and compact legend; zero loose lesson/project-note clutter.
- **Loading / Error**: Preserve existing loading status banner and error retry button.
- **Empty / Filtered-out**: When active filters/lens hide all nodes, display an inline empty-canvas card with a one-click **Reset filters** button.
- **Hover / Focus**: Hovering or keyboard-focusing any node shows its entity type badge (`Project`, `Week plan`, `Habit workstream`, `Area`, etc.) in the tooltip and preserves `:focus-visible` outlines.
- **Disabled / Read-only**: Archived items remain hidden by default and visibly muted in Filters.
- **Narrow / Responsive (`390x844`)**: Zero header text/nav overlap, zero control collision, zero horizontal overflow, `prefers-reduced-motion` respected.

## 6. Handoff to `builder`

Split implementation across three focused GitHub issues:
1. **Visual grammar, orthogonal palette, tiered Plan hexagons, Habit glyphs, Canvas Legend, and Graph Lenses**.
2. **Collapsible Project containers (`project-notes` folding) and first-class Video Course source/container support**.
3. **Mobile `390px` header overlap and desktop `Filters` / `Book concepts` toggle collision bug fix**.
