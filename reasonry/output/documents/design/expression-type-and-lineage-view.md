# UI/UX Design Spec: First-Class Expression Visual Grammar & Raw-to-Concept-to-Expression Lineage in `vault-view`

- **Target Issue**: `#182` (`feat(vault): add first-class expression note type and raw-to-concept-to-expression lineage in vault-view`)
- **Target Surface**: `apps/vault-view` (`/` Graph view — `libs/vault-view/feat-graph`, `libs/vault-view/ui`, `libs/vault-view/data-access`, `libs/vault-view/util`)
- **Resolves PRD Open Questions**: `#1` (Expression silhouette, internal glyph strategy, collision-free color role) and `#3` (`expression_kind` filter chips placement & interaction)
- **Governing ADRs & Evidence**:
  - _Source: DEC-AIC-0062 §Decision (decision, draft)_ — Angular layered standards (`OnPush`, pure `ui` atoms/molecules, separate `.css` files, zero `data-access` imports in `ui`, no inline styles).
  - _Source: DEC-AIC-0088 §Decision (decision, draft)_ — Orthogonal pre-attentive visual grammar (silhouette + glyph + size tier + collision-free hue + status stroke/ring), `GraphLegendMoleculeComponent`, one-click Graph Lenses.
  - _Source: DEC-AIC-0089 §Decision (decision, draft)_ — Container folding rules (Books, Video Courses, Projects) and auto-expand on search/deep-link.
  - _Source: EVID-AIC-0001 §Interpretation (evidence, active)_ — Bertin/Ware pre-attentive channel separation and Heptabase/Capacities/Tana lens benchmarks.
  - _Source: DEC-AIC-0025 §Decision_ — Sparring/Tier 2 privacy boundaries (`type: expression` notes are never sparred).

---

## 1. Expression Visual Grammar (Resolves PRD Open Question #1)

### 1.1 Orthogonal Channel Allocation (Zero Collisions)

Every existing `vault-view` entity uses a 1:1 radially symmetric silhouette (circle, rounded square, diamond, rotated square, hexagon). Assigning `type: expression` a **1.4:1 horizontal pill (stadium)** silhouette + a **Chartreuse/Lime hue (`84°`)** sitting in the 107° unoccupied gap between amber Plans (`38°–48°`) and emerald Tier-2/Complete (`155°–165°`) guarantees pre-attentive decoding in under 250 ms — even in grayscale or deuteranopia/protanopia.

| Channel | Encoding | Exact Specification |
|---|---|---|
| **Silhouette** | Entity type (`expression`) | **Horizontal Stadium / Pill**: `<rect x="-14" y="-10" width="28" height="20" rx="10" />` (`r = 12` layout/hit reference; hit target `<circle r="22" fill="transparent" />`). Never collides with Book/Course/Project (`rx=6` square), Raw (`rx=2.5–3` square), Concept (diamond), Area (45°-rotated square), Plan (hexagon), or Workstream/Note (circle). |
| **Color Role** | Domain family (`Expression`) | **Lime / Chartreuse (`84°`)** — distinct from `--resources` (`228°`), `--courses` (`234°`), `--areas` (`263°`), `--inbox` (`330°`), `--attempted` (`351°`), `--projects` (`25°`), `--plans` (`43°`), `--complete`/`--tier2` (`158°`), and `--workstreams` (`174°`). |
| **Fill vs. Stroke** | Lifecycle status (`published` vs. `draft`) | Mirrors `workstreamStatus === 'draft'` (_Source: DEC-AIC-0088 §Decision (decision, draft)_): **`published`** = solid fill + high-contrast ink glyph; **`draft`** = translucent tinted fill + dashed `4 3` stroke + `--expression` glyph. |
| **Internal Glyph** | Channel (`expression_kind`) | **Per-kind monochrome glyph** (see §1.2). |
| **Size Tier** | Hub-adjacent output | `28 × 20` (`r = 12`), sitting cleanly between Concepts (`r = 7`) / Workstreams (`r = 8–9`) and primary containers (Area `r = 13`, Project `r = 14`, Book/Course `r = 15`). Labels are always visible (`isHub`-style priority or `labelQuiet = false` in `Expression` lens; standard `labelled` logic with `font-weight: 600` in `All`/`Learning`). |
| **Mastery Ring** | Not applicable | Never rendered (`type: expression` notes are excluded from sparring per FR-006). |

### 1.2 Per-Kind Internal Glyphs vs. Shared Glyph (Decision & Rationale)

**Decision**: Use **per-kind monochrome glyphs** inside the shared Expression pill silhouette, with a generic fallback glyph for unknown kinds.

**Rationale**:
- The **pill silhouette + `--expression` color** already encodes `type: expression` redundantly across two pre-attentive channels (form + hue).
- Using a single shared glyph would waste the internal glyph channel on a third redundant signal while forcing users to hover or click to distinguish a Docusaurus blog post from a LinkedIn post, X post, article, or presentation (`#181`).
- Per-kind glyphs match how Books (open-book glyph) and Video Courses (play-triangle glyph) share the rounded-square hub silhouette while differentiating media type (_Source: DEC-AIC-0089 §Decision (decision, draft)_), and how Plans share the hexagon silhouette while differentiating level via `Y/Q/M/W/D` glyphs (_Source: DEC-AIC-0088 §Decision (decision, draft)_).

All glyphs render centered at `(0, 0)` inside the `28 × 20` pill using `stroke-linecap="round"`, `stroke-linejoin="round"`, and `pointer-events: none`:

| `expression_kind` | Visual Metaphor | Exact SVG Markup (centered at `0,0`) | Glyph Ink (`published` / `draft`) |
|---|---|---|---|
| `blog` | RSS / broadcast waves | `<circle cx="-4" cy="3.5" r="1.2" [attr.fill]="glyphInk" /><path d="M-4,-0.2A3.8,3.8 0 0 1 -0.2,3.6M-4,-3.8A7.4,7.4 0 0 1 3.4,3.6" fill="none" [attr.stroke]="glyphInk" stroke-width="1.6" stroke-linecap="round" />` | `var(--expression-ink)` / `var(--expression)` |
| `linkedin` | `in` monogram | `<text class="expression-glyph-text" x="0" y="3.8" text-anchor="middle" [attr.fill]="glyphInk">in</text>` (`font: 800 10.5px/1 var(--font); letter-spacing: -0.04em;`) | `var(--expression-ink)` / `var(--expression)` |
| `x` | Bold geometric `X` | `<path d="M-4.2,-4.2L4.2,4.2M4.2,-4.2L-4.2,4.2" fill="none" [attr.stroke]="glyphInk" stroke-width="1.9" stroke-linecap="round" />` | `var(--expression-ink)` / `var(--expression)` |
| `article` | Document text lines | `<path d="M-5,-3.2H5M-5,0H5M-5,3.2H1.5" fill="none" [attr.stroke]="glyphInk" stroke-width="1.6" stroke-linecap="round" />` | `var(--expression-ink)` / `var(--expression)` |
| `presentation` | Slide screen on stand (ready for `#181`) | `<rect x="-5.5" y="-4.5" width="11" height="6.8" rx="1.2" fill="none" [attr.stroke]="glyphInk" stroke-width="1.5" /><path d="M0,2.3V5M-3,5H3" fill="none" [attr.stroke]="glyphInk" stroke-width="1.5" stroke-linecap="round" />` | `var(--expression-ink)` / `var(--expression)` |
| _fallback_ | Outbound paper-plane | `<path d="M-5,0.5L5,-4.2L2,4.2L-0.5,1.2Z" fill="none" [attr.stroke]="glyphInk" stroke-width="1.5" stroke-linejoin="round" />` | `var(--expression-ink)` / `var(--expression)` |

### 1.3 Draft vs. Published Canvas Treatment

- **`published` (default if status omitted)**:
  - `<rect class="shape" x="-14" y="-10" width="28" height="20" rx="10" fill="var(--expression)" [attr.stroke]="item.stroke" [attr.stroke-width]="item.strokeWidth" />`
  - Internal glyph color: `var(--expression-ink)`.
- **`draft`**:
  - `<rect class="shape" x="-14" y="-10" width="28" height="20" rx="10" fill="var(--expression)" fill-opacity="0.16" [attr.stroke]="item.selected ? 'var(--text)' : item.hit ? 'var(--accent)' : 'var(--expression)'" [attr.stroke-width]="item.selected || item.hit ? 2.5 : 2" stroke-dasharray="4 3" />`
  - Internal glyph color: `var(--expression)`.
- **Selected pulse ring** (both `draft` and `published`):
  - `<rect x="-19" y="-15" width="38" height="30" rx="15" fill="none" stroke="var(--accent)" stroke-width="2" class="pulse" />`

### 1.4 Color Tokens & WCAG 2.2 AA Contrast Verification

Add to `apps/vault-view/src/styles.css`:

```css
/* :root (dark theme) */
--expression: #a3e635;
--expression-ink: #070a12;
--expression-soft: rgba(163, 230, 53, 0.16);
--edge-lineage: #a3e635;

/* :root[data-theme='light'] */
--expression: #4d7c0f;
--expression-ink: #ffffff;
--expression-soft: rgba(77, 124, 15, 0.12);
--edge-lineage: #4d7c0f;
```

| Pair | Dark Theme Ratio | Light Theme Ratio | WCAG 2.2 AA Requirement |
|---|---|---|---|
| `--expression` on `--bg` (`#070a12` / `#f6f7fb`) | **12.75 : 1** (AAA) | **4.67 : 1** (AA) | `>= 3.0 : 1` (UI/graphics), `>= 4.5 : 1` (text) |
| `--expression` on `--panel-solid` (`#0e1320` / `#ffffff`) | **12.02 : 1** (AAA) | **4.99 : 1** (AA) | `>= 4.5 : 1` (text) |
| `--expression-ink` on `--expression` (solid pill glyph) | **12.75 : 1** (AAA) | **4.99 : 1** (AA) | `>= 3.0 : 1` (icon), `>= 4.5 : 1` (text) |

### 1.5 Legend Entry in `GraphLegendMoleculeComponent`

Keep the legend compact by adding **one** entry at the bottom of `.legend-list` in `libs/vault-view/ui/src/lib/molecules/graph-legend/graph-legend.component.html` (8 items total, preserving the `248px` panel width):

- **Swatch** (`viewBox="-20 -20 40 40"`):
  - Solid pill `<rect x="-14" y="-10" width="28" height="20" rx="10" fill="var(--expression)" />` with the `blog` broadcast-wave glyph in `var(--expression-ink)` (plus a subtle dashed outer arc or clean solid pill matching the other legend entries).
- **Text**:
  - `<strong>Expression</strong>`
  - `<span>Pill · solid published · dashed draft</span>`

---

## 2. Graph Lenses & Filtering (Resolves PRD Open Question #3)

### 2.1 One-Click `Expression` Graph Lens

Extend `GraphLensKey` in `libs/vault-view/util/src/lib/graph.ts`:

```ts
export type GraphLensKey = 'all' | 'learning' | 'expression' | 'execution';

export const GRAPH_LENSES: readonly [GraphLensKey, string][] = [
  ['all', 'All (Folded)'],
  ['learning', 'Learning'],
  ['expression', 'Expression'],
  ['execution', 'Execution'],
];
```

- **Placement**: Inside the existing `Lens` `<vault-segmented-group>` in `GraphCanvasControlsCompositeComponent`, ordered right after `Learning` so the toolbar reads along the CODE arc (`All (Folded)` → `Learning` → `Expression` → `Execution`).
- **Persistence**: Persist `'expression'` in `localStorage` under `GRAPH_LENS_STORAGE_KEY` alongside `'learning'` and `'execution'`.
- **Folding invariant**: `type: expression` notes are **never** folded into Projects, Books, or Video Courses even when stored under `1.Projects/` or `2.Areas/`. `parentProjectId(n)` must return `null` when `n.expression === true`.

### 2.2 Visibility Matrix Across Lenses

| Lens | Expressions | Concepts | Raw (Books / Courses / Notes) | Projects / Workstreams / Plans / Areas |
|---|---|---|---|---|
| `All (Folded)` (`all`) | Visible (top-level) | Visible | Visible (folded hubs) | Visible (folded projects) |
| `Learning` (`learning`) | **Visible** (completes Capture → Distill → Express arc) | Visible | Visible | Hidden (unless book-linked) |
| `Expression` (`expression`) | **Visible** (matching active `expression_kind` filters) | **Only** Concepts referenced in `sourceConcepts` of visible Expressions | **Only** Raw notes in `sourceRawNotes` (direct or 1-hop via source Concepts) of visible Expressions (anchored to parent Book/Course hub when folded) | Hidden |
| `Execution` (`execution`) | **Hidden** | Hidden | Hidden | Visible |

*Pruning rule in `Expression` lens*: Compute `expressionLineageIds` dynamically from the **currently visible** Expressions (after `hiddenExpressionKinds` and `hiddenBuckets` are applied). If the user filters to `Blog` only, Concepts and Raw notes exclusive to LinkedIn/X posts are pruned automatically.

### 2.3 `expression_kind` Filter Chips (Resolves PRD Open Question #3)

**Decision**: Include `expression_kind` filter chips in **two synchronized surfaces** backed by a single `hiddenExpressionKinds` signal in `GraphFilterStore`:

1. **Contextual inline chip strip in `.canvas-toolbar` (ONLY when `activeLens() === 'expression'`)**:
   - Progressive disclosure: zero extra chrome in `All (Folded)`, `Learning`, or `Execution` lenses.
   - Renders as a sibling `.toolbar-group.glass` inside `.canvas-toolbar` (wrapping cleanly below the `Lens` group when `filters-open` or narrow viewport):
     - Label: `Channel`
     - Chips: `Blog`, `LinkedIn`, `X`, `Article`, `Slides` (toggle buttons with `aria-pressed`, showing count `(N)` per kind; clicking toggles inclusion in `hiddenExpressionKinds`, or clicking an "All" reset chip clears `hiddenExpressionKinds` when any kind is hidden).
     - Hide kinds with `count === 0` in the contextual toolbar strip (keeping it ultra-compact — e.g. if the user only has Blog and LinkedIn posts, only `All | Blog (4) | LinkedIn (7)` appear).
2. **Filters drawer (`GraphFiltersSmartComponent`)**:
   - Add `['expression', 'Expressions', 'pill']` to `GRAPH_KINDS` under **Kinds**.
   - Add a new **Expression kinds** section (`Blog`, `LinkedIn`, `X`, `Article`, `Presentation`) with pill marks (`var(--expression)`) and per-kind counts (shown whenever `expressionCount > 0`, or always visible like `Workstream states` for consistency).
   - `resetFilters()` clears `hiddenExpressionKinds` back to `new Set()`.

---

## 3. Lineage Highlighting (`Raw → Concept → Expression`)

### 3.1 Neighborhood Expansion (`GraphFilterStore.neighbourhoodOf`)

Currently `neighbourhoodOf(focal)` keeps only 1-hop neighbors, which would hide transitive Raw sources (`Raw → Concept → Expression`, 2 hops) when an Expression is selected. Extend `neighbourhoodOf(focal)`:

- **When `focal.expression` is true**:
  - Keep `focal.id`, every id in `focal.sourceConcepts`, every id in `focal.sourceRawNotes` (mapping folded chapters/lessons to their parent Book/Course hub id if not expanded, and keeping the chapter/lesson if expanded), plus direct graph neighbors.
- **When `focal.concept` is true**:
  - Keep existing upstream Raw sources + direct neighbors + every id in `focal.expressionsFrom`.
- **When `focal.raw` is true (Book, Video Course, Chapter, Lesson, or standalone Raw note)**:
  - Keep existing chapters/lessons/concepts/reading notes + every id in `focal.expressionsFrom`, **plus** any bridging Concept ids that connect `focal` to a transitive Expression in `focal.expressionsFrom` so the full `Raw → Concept → Expression` path stays unbroken.

### 3.2 Visual Highlighting on the Canvas (`GraphCanvasSmartComponent`)

Compute `activeLineage = { nodeIds: ReadonlySet<string>, edgeKeys: ReadonlySet<string> } | null` when a node with provenance (Expression, or Concept/Raw with `expressionsFrom.length > 0`) is **selected** (or **hovered** when nothing is selected):

- **Directional arrowhead marker** in `<defs>` of `graph-canvas.component.html`:
  ```html
  <marker
    id="vault-lineage-arrow"
    viewBox="0 0 10 10"
    refX="9"
    refY="5"
    markerWidth="6"
    markerHeight="6"
    orient="auto-start-reverse"
  >
    <path d="M1,1.5L9,5L1,8.5Z" fill="var(--edge-lineage)" />
  </marker>
  ```
- **Lineage edges** (`Raw → Concept`, `Concept → Expression`, direct `Raw → Expression` in `activeLineage.edgeKeys`):
  - Class `.edge.lineage`: `stroke: var(--edge-lineage); stroke-width: 2.2; opacity: 0.95;` with `marker-end="url(#vault-lineage-arrow)"` (edges oriented from source → downstream so arrows point `Raw → Concept → Expression`).
- **Lineage partner nodes** (in `activeLineage.nodeIds`, excluding the focal selected node itself):
  - Full `opacity: 1`, `.label.quiet` forced to `opacity: 1` (so every node in the chain is readable without hovering).
  - Subtle outer halo ring in `var(--expression)` (`stroke-width: 1.5`, `opacity: 0.55`, matching node silhouette) to distinguish provenance partners from incidental neighbors.
- **Non-lineage neighbors** (still visible in the neighborhood, e.g., an Area or Project linked to the Concept):
  - Softly dimmed via `.node.lineage-dim { opacity: 0.35; }` and `.edge.lineage-dim { opacity: 0.18; }` so the `Raw → Concept → Expression` spine is the unmistakable focal point without hiding context.
- **Status bar text**: When an Expression is selected, `statusText()` reads e.g. `5 of 142 notes · lineage of <Title> · Esc shows all`.

---

## 4. Bidirectional Detail Panel

Respecting `DEC-AIC-0062` (_Source: DEC-AIC-0062 §Decision (decision, draft)_): extend `EntityListShape` in `libs/vault-view/ui` with `'pill'` (`.mark.pill { width: 14px; height: 9px; border-radius: 999px; }`), keep all detail views as pure `input()`/`output()` composite components with `ChangeDetectionStrategy.OnPush`, separate `.html` and `.css` files, and zero `data-access` imports.

### 4.1 New `GraphExpressionDetailCompositeComponent` (`vault-graph-expression-detail`)

Rendered in `GraphDetailPanelSmartComponent` when `n.expression === true` (checked before the generic `vault-graph-note-detail` fallback):

1. **Header Card (`vault-section-card`)**:
   - `<vault-eyebrow [label]="kindLabel()" color="var(--expression)" />` (`Blog post` / `LinkedIn post` / `X post` / `Article` / `Presentation`)
   - `<h2>{{ node().title }}</h2>`
   - `<div class="path">{{ node().id }}</div>`
   - **Status & kind pill row** (`.meta-pills`, `display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px;`):
     - `<vault-status-pill [label]="kindShortLabel()" color="var(--expression)" />`
     - `<vault-status-pill [label]="statusLabel()" [color]="statusColor()" />` (`Published` → `var(--complete)`, `Draft` → `var(--ws-draft)`)
   - **Actions row**:
     - `<vault-note-links variant="button" [vaultName]="vaultName()" [notePath]="obsidianNotePath()" />`
     - If `node().expressionUrl` is non-empty: `<vault-button [href]="node().expressionUrl" target="_blank" rel="noopener noreferrer">Open published ↗</vault-button>`
2. **Metadata Card (`vault-section-card`, `<dl class="rows">`)**:
   - `Kind`: `Blog` | `LinkedIn` | `X` | `Article` | `Presentation`
   - `Status`: `Published` | `Draft`
   - `Published on` (only when `node().publishedOn` is set; `font-variant-numeric: tabular-nums`)
   - `Repo path` (only when `node().repoPath` is set; monospace `.mono-truncate` with full path `title` attribute)
   - `PARA`: `bucketLabel(node())`
   - *Explicitly omitted*: `Mastery` and `Next review` (Expressions are never sparred).
3. **Source Concepts Card (`vault-section-card heading="Source concepts"`)**:
   - `vaultCardHeaderEnd` count pill when `sourceConceptItems().length > 0`.
   - `<vault-entity-list [items]="sourceConceptItems()" emptyText="No source concepts linked yet." (selectItem)="selectNode.emit($event)" />`
   - Item mapping: `shape: 'diamond'`, `color: fillOfNode(c)`, `badgeLabel: masteryLabel(c.mastery)` (when `c.mastery !== 'unsparred'`).
4. **Source Raw Notes Card (`vault-section-card heading="Source raw notes"`)**:
   - `vaultCardHeaderEnd` count pill when `sourceRawItems().length > 0`.
   - `<vault-entity-list [items]="sourceRawItems()" emptyText="No raw sources linked directly or via concepts." (selectItem)="selectNode.emit($event)" />`
   - Item mapping: `shape: 'square'`, `color: fillOfNode(r)`, **`subtitle` distinguishes provenance hop**:
     - `'Direct source'` when directly listed in `from_notes` / direct link
     - `'Via ' + conceptTitle` (or `'Via ' + count + ' concepts'`) when derived transitively (1-hop via a source Concept)
     - `'Direct · via ' + conceptTitle` if both direct and transitive
5. **Note Body Preview Card (`vault-section-card`)**:
   - `<vault-note-reader-smart [noteId]="node().id" />`
6. **Other Linked Notes Card (`vault-section-card heading="Linked"`, shown only when non-empty)**:
   - Remaining neighbors deduplicated against `sourceConcepts` and `sourceRawNotes`.

### 4.2 Reverse "Used in Expressions" Section on Concept & Raw Detail Views

Add optional `expressions = input<readonly GraphNodeDto[]>([])` to:
- `GraphNoteDetailCompositeComponent` (Concepts & standalone Raw notes)
- `GraphBookDetailCompositeComponent` (Books & Video Courses)
- `GraphChapterDetailCompositeComponent` (Chapters)

When `expressionItems().length > 0`, render:

```html
<vault-section-card heading="Used in expressions">
  <vault-status-pill
    vaultCardHeaderEnd
    [label]="expressionItems().length + ''"
    color="var(--expression)"
  />
  <vault-entity-list
    [items]="expressionItems()"
    [limit]="12"
    (selectItem)="selectNode.emit($event)"
  />
</vault-section-card>
```

Each `EntityListItem` renders:
- `shape: 'pill'`, `color: 'var(--expression)'`
- `title: expr.title`
- `subtitle`: `${kindLabel(expr.expressionKind)}${expr.publishedOn ? ' · ' + expr.publishedOn : ''}`
- `badgeLabel`: `expr.expressionStatus === 'published' ? 'Published' : 'Draft'`
- `badgeColor`: `expr.expressionStatus === 'published' ? 'var(--complete)' : 'var(--ws-draft)'`

Clicking any row emits `selectNode`, framing that Expression on the canvas and lighting up its full `Raw → Concept → Expression` lineage.

---

## 5. 7-State Specification Matrix

| State | Graph Canvas (`GraphCanvasSmartComponent`) | Controls / Filters | Detail Panel (`GraphExpressionDetailCompositeComponent` & Reverse Section) |
|---|---|---|---|
| **1. Default** | Expressions render as `28×20` (`rx=10`) `--expression` pills with per-kind monochrome glyphs. Visible in `All (Folded)`, `Learning`, and `Expression` lenses; hidden in `Execution`. Legend includes 1 compact `Expression` row. | `Lens` segmented group shows `All (Folded) \| Learning \| Expression \| Execution`. Contextual `Channel` strip hidden until `Expression` lens is active. | Overview shows vault stats. Selecting any Concept/Raw note with `expressionsFrom` reveals the `Used in expressions` card. |
| **2. Hover** | Hovering an Expression, Concept, or Raw note with lineage highlights connected provenance edges in `var(--edge-lineage)` (`2.2px`) with directional arrows and fades unrelated nodes (`opacity: 0.16`). Native `<title>` tooltip reads: `<Kind> (<Status>) · <Title>\n<N> concepts · <M> raw sources`. | Channel chips and lens segments show `--raised-2` hover background and `--line-strong` border. | Entity list rows highlight with `--raised-2` background and `--line-strong` border. |
| **3. Focus / Keyboard** | Each Expression `<g class="node" tabindex="0" role="button" [attr.aria-label]="title + ', ' + kind + ', ' + status">` shows a `3px` `var(--accent)` focus stroke via `:focus-visible .shape`. `Enter`/`Space` selects; `Esc` clears selection and restores full lens view. | All lens segments, channel filter chips (`aria-pressed`), and legend toggle are keyboard reachable in logical DOM order with `2px` `var(--accent)` `:focus-visible` ring. | Entity list buttons, `Open in Obsidian`, and `Open published ↗` follow standard tab order with visible `:focus-visible` outlines. |
| **4. Selected / Active** | Selected Expression displays an animated `var(--accent)` pill pulse ring (`38×30, rx=15`, disabled under `prefers-reduced-motion: reduce`). Full `Raw → Concept → Expression` chain stays visible with `var(--edge-lineage)` directional edges and forced-visible labels; non-lineage neighbors softly dim (`0.35`). | Active lens segment highlighted; `statusText` announces `lineage of <Title> · Esc shows all`. | `vault-graph-expression-detail` opens with kind/status pills, optional external URL/repo path/published date, clickable `Source concepts` and `Source raw notes` (direct vs. via-concept). |
| **5. Empty / Zero-Expressions** | Switching to `Expression` lens when the vault has `0` expressions renders `.empty-state.glass` (`role="status"`): title `"No expressions in this vault yet"`, copy `"Create a blog, LinkedIn, X, article, or presentation note with type: expression to see your Raw → Concept → Expression lineage here."`, and a `"Show all notes"` button (`setLens('all')`). When expressions exist but filters hide all of them, keep `"No notes match these filters"` + `"Reset filters"`. | Contextual `Channel` strip hidden when total vault expressions === 0. | On an Expression with zero sources, `Source concepts` and `Source raw notes` show explicit `emptyText` messages. On Concepts/Raw notes with zero expressions, `Used in expressions` card is omitted to avoid empty-card noise. |
| **6. Draft vs. Published** | **`published`**: solid `var(--expression)` fill + `var(--expression-ink)` glyph. **`draft`**: `fill-opacity="0.16"` + `stroke-dasharray="4 3"` `var(--expression)` border + `var(--expression)` glyph. Both maintain `>= 4.67:1` contrast in light & dark themes. | Tooltip and filter counts include both statuses (future status filter not needed in MVP). | Header shows `Published` (`var(--complete)`) or `Draft` (`var(--ws-draft)`) pill; `Open published ↗` button and `Published on` row only render when their respective fields are populated. |
| **7. Long Title / Overflow & Narrow (`<=960px`)** | Canvas labels render with `4px` `var(--halo)` text-stroke for legibility over edges; long titles (>32 chars) truncate cleanly with `…` on the canvas while full title appears in `<title>` tooltip and detail drawer. | At `<=960px`, `.canvas-toolbar` uses `overflow-x: auto` for the 4-option `Lens` segmented control and wraps the contextual `Channel` chip bar cleanly below without overlapping `.legend-dock` or `.controls`. | Detail drawer `h2` wraps across lines; `.path` and `Repo path` use `overflow-wrap: anywhere` / single-line ellipsis with full-value `title` tooltip; `EntityListMoleculeComponent` truncates `b` and `small` with `text-overflow: ellipsis` while keeping the `Published`/`Draft` status pill pinned at the right edge (`flex: none`). |

---

## 6. Accessibility & Reduced Motion Checklist

- **ARIA labels on Expression SVG nodes**: Include entity kind and status in `aria-label` (e.g., `"How Spaced Repetition Works, Blog post, published"`), never relying on shape or color alone.
- **Channel filter chips**: `<button type="button" [attr.aria-pressed]="!isHidden(kind)">` inside a `<div role="group" aria-label="Filter expressions by channel">`.
- **External links**: `Open published ↗` includes `target="_blank" rel="noopener noreferrer"` and visually hidden or explicit `aria-label` noting it opens in a new tab.
- **Reduced motion**: Respect existing `@media (prefers-reduced-motion: reduce)` rule in `graph-canvas.component.css` so the selected pill `.pulse` animation is disabled.

---

## 7. Handoff Notes for `planner` and `builder`

1. **DTO & Util Layer (`libs/vault-view/data-access`, `libs/vault-view/util`)**:
   - Extend `GraphNodeDto` and `GraphNodeLike` with `expression: boolean`, `expressionKind: 'blog' | 'linkedin' | 'x' | 'article' | 'presentation' | null`, `expressionStatus: 'draft' | 'published' | null`, `expressionUrl?: string | null`, `repoPath?: string | null`, `publishedOn?: string | null`, `sourceConcepts?: string[] | null`, `sourceRawNotes?: string[] | null`, `expressionsFrom?: string[] | null`.
   - Extend `GraphLensKey`, `GRAPH_LENSES`, `GraphKindKey`, `GRAPH_KINDS`, `GRAPH_EXPRESSION_KINDS`, `entityKindLabelOf`, `nodeMatchesLens`, `fillOfNode`, and `kindOfNode` in `libs/vault-view/util/src/lib/graph.ts`.
   - Ensure `parentProjectId(n)` returns `null` for `n.expression === true`.
2. **UI Primitives (`libs/vault-view/ui`)**:
   - Add `'pill'` to `EntityListShape` and `.mark.pill` CSS in `entity-list.component.css`.
   - Add the `Expression` row to `GraphLegendMoleculeComponent`.
3. **Graph Feature (`libs/vault-view/feat-graph`)**:
   - Add `--expression`, `--expression-ink`, `--expression-soft`, `--edge-lineage` tokens in `apps/vault-view/src/styles.css` (dark + light).
   - Update `GraphFilterStore` (`activeLens` `'expression'`, `hiddenExpressionKinds`, `expressionLineageIds`, extended `neighbourhoodOf`).
   - Update `GraphCanvasScene` & `GraphCanvasSmartComponent` (pill silhouette, 5 per-kind glyphs, draft dashed variant, lineage arrow marker, lineage edge/node classes, zero-expressions empty state copy).
   - Update `GraphCanvasControlsCompositeComponent` (4-lens segmented group + contextual `Channel` chip bar when `activeLens() === 'expression'`) and `GraphFiltersSmartComponent` (`Kinds` + `Expression kinds` section).
   - Add `GraphExpressionDetailCompositeComponent` (`OnPush`, external `.html`/`.css`, zero `data-access` imports, no comments per `DEC-AIC-0011`) and wire reverse `Used in expressions` into `GraphNoteDetailCompositeComponent`, `GraphBookDetailCompositeComponent`, and `GraphChapterDetailCompositeComponent`.
4. **Verification**: After implementation, run `nx affected -t lint,typecheck,test,build` and visually verify dark + light themes at `1440×900` and `390×844` (including `Expression` lens, draft vs. published pills, lineage arrows, and zero-expressions empty state).
