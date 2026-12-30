# UI/UX Design Spec: Presentation Hubs, Folded Slides & Slide-Level Lineage in `vault-view`

- **Target Issue**: `#181` (`feat(vault): add presentation expression workflow, slide prompts, and presentation hubs`)
- **Builds On**: `#182` (`type: expression` & `Raw → Concept → Expression` lineage)
- **Target Surface**: `apps/vault-view` (`/` Graph view — `libs/vault-view/feat-graph`, `libs/vault-view/ui`, `libs/vault-view/data-access`, `libs/vault-view/util`)
- **Resolves PRD Open Questions**: `#2` (Presentation hub glyph, progress ring, and color role in `DEC-AIC-0088` orthogonal palette) and `#4` (Independent Presentation hub rendering when stored inside `1.Projects/<Project>/`)
- **Governing ADRs & Evidence**:
  - _Source: DEC-AIC-0062 §Decision (decision, draft)_ — Angular layered standards (`OnPush`, pure `ui` atoms/molecules, separate `.css` files, zero `data-access` imports in `ui`, no inline styles).
  - _Source: DEC-AIC-0088 §Decision (decision, draft)_ — Orthogonal pre-attentive visual grammar (silhouette + glyph + size tier + collision-free hue + status stroke/ring), `GraphLegendMoleculeComponent`, one-click Graph Lenses.
  - _Source: DEC-AIC-0089 §Decision (decision, draft)_ — Container folding rules (Books, Video Courses, Projects), radial expansion, and auto-expand on search or deep-link.
  - _Source: DEC-AIC-0095 §Decision (decision, draft)_ — First-class `type: expression` (`expression_kind: presentation`), chartreuse/lime `--expression` pill grammar, `Expression` Graph Lens, and `Raw → Concept → Expression` lineage arrows.
  - _Source: EVID-AIC-0001 §Interpretation (evidence, active)_ — Bertin/Ware pre-attentive channel separation and container-folding ergonomics.
  - _Source: DEC-AIC-0025 §Decision_ — Sparring/Tier 2 privacy boundaries (Presentations and Slides are never sparred and never carry mastery rings).

---

## 1. Presentation Hub & Folded Slide Visual Grammar (Resolves PRD Open Question #2)

### 1.1 Presentation Hub — Orthogonal Channel Allocation (Zero Collisions)

Under `DEC-AIC-0095`, flat Expressions (`blog`, `linkedin`, `x`, `article`) render as `28 × 20` (`rx="10"`) horizontal pills in chartreuse/lime (`--expression`: `#a3e635` dark / `#4d7c0f` light) with per-kind monochrome glyphs.

To make a **Presentation** (`n.expression && n.expressionKind === 'presentation'`) unmistakably part of the **Expression** family while elevating it to a first-class **expandable hub** matching Books and Video Courses (_Source: DEC-AIC-0089 §Decision (decision, draft)_):

| Channel | Encoding | Exact Specification | Collision Check |
|---|---|---|---|
| **Core Silhouette** | Expression container hub | **Larger Horizontal Hub Pill (Stadium)**: `<rect class="shape" x="-17" y="-11" width="34" height="22" rx="11" />` (`r = 15` layout reference, matching Book/Course `r = 15` hub tier; hit target `<circle r="27" fill="transparent" />`). | Distinct from Book/Course (`24×24` `rx="6"` square), Project (`28×28` `rx="6"` square), Area (45°-rotated square), Plan (hexagon), and flat Expressions (`28×20` pill, no progress ring). |
| **Color Role** | Domain family (`Expression`) | **`var(--expression)`** (`#a3e635` dark / `#4d7c0f` light) — 100% unified with `DEC-AIC-0095`. Zero new hues added to the orthogonal palette. | Zero collision with Books (`--resources` blue `228°`), Video Courses (`--courses` indigo `234°`), Projects (`--projects` orange `25°`), or Plans (`--plans` amber `43°`). |
| **Outer Progress Ring** | Slide completion `(prompted + ready) / total` | **Concentric Stadium Progress Track** (`46 × 34`, `rx="17"`, `4px` stroke, uniform `6px` clearance around the `34 × 22` core pill) using SVG `pathLength="100"`: track `var(--line-strong)`, combined `prompted + ready` arc `var(--bold)`, `ready` arc `var(--complete)` on top. Ambient halo `56 × 44`, `rx="22"` in `var(--expression)` at `opacity="0.1"`. | Mirrors Book & Video Course 2-tier progress rings (`complete` = `var(--complete)`, `in_progress` = `var(--bold)`, `untouched` = `var(--line-strong)`) while preserving the horizontal stadium silhouette at every concentric layer. |
| **Internal Glyph** | `presentation` channel | Scaled **slide-screen on stand** (`DEC-AIC-0095`): `<rect x="-6.5" y="-5" width="13" height="8" rx="1.4" />` + `<path d="M0,3V6M-3.5,6H3.5" />` (`stroke-width="1.6"`). | Distinct from Book (open-book), Video Course (play triangle), Project (flag), Area (compass), and other Expression glyphs (`blog`, `linkedin`, `x`, `article`). |
| **Fill vs. Stroke** | Expression status (`published` vs. `draft`) | **`published`**: solid `var(--expression)` fill + `var(--expression-ink)` glyph. **`draft`**: `fill="var(--expression)" fill-opacity="0.18"` + dashed `4 3` `var(--expression)` stroke + `var(--expression)` glyph. | Identical to `DEC-AIC-0095` Expression draft/published grammar. |
| **Expand / Collapse Count Badge** | Folded slide count (`N > 0`) | Top-right pill badge at `translate(21, -15)` (or `(21, 15)` if `habitCount > 0`): `20 × 14`, `rx="7"`. **Collapsed**: `fill="var(--panel-solid)"`, `stroke="var(--expression)"`, text `N` in `var(--text)`. **Expanded**: solid `fill="var(--expression)"`, `stroke="var(--halo)"`, text `N` in `var(--expression-ink)`. | Immediately signals expandability and current expand/collapse state without adding a separate button to the SVG. |
| **Canvas Label** | Title + progressed fraction | `${n.label}  ·  ${progressed}/${total}` (where `progressed = prompted + ready`, omitted when `total === 0`), centered below the ring at `labelY = r + 26` (`41px`), `baseFont = 13.5px`, `.label.strong`. | Matches Book (`label · complete/total`) and Video Course (`label · complete/total`). |
| **Mastery Ring** | Not applicable | Never rendered (`DEC-AIC-0025`). | Preserves strict non-sparrable boundary. |

#### Exact SVG Markup for the Presentation Hub (`graph-canvas.component.html`)

```html
<!-- Hit target -->
<circle r="27" fill="transparent" />

<!-- Selected pulse ring (disabled under prefers-reduced-motion) -->
@if (item.selected) {
  <rect
    x="-29"
    y="-23"
    width="58"
    height="46"
    rx="23"
    fill="none"
    stroke="var(--accent)"
    stroke-width="2"
    class="pulse"
  />
}

<!-- Lineage partner halo -->
@if (item.lineagePartner) {
  <rect
    x="-27"
    y="-21"
    width="54"
    height="42"
    rx="21"
    fill="none"
    stroke="var(--expression)"
    stroke-width="1.5"
    opacity="0.55"
  />
}

<!-- Ambient halo + Concentric stadium progress ring -->
<rect
  x="-28"
  y="-22"
  width="56"
  height="44"
  rx="22"
  fill="var(--expression)"
  opacity="0.1"
/>
<rect
  x="-23"
  y="-17"
  width="46"
  height="34"
  rx="17"
  fill="none"
  stroke="var(--line-strong)"
  stroke-width="4"
  pathLength="100"
/>
@if (item.slideProgressedPct > 0) {
  <rect
    x="-23"
    y="-17"
    width="46"
    height="34"
    rx="17"
    fill="none"
    stroke="var(--bold)"
    stroke-width="4"
    pathLength="100"
    [attr.stroke-dasharray]="item.slideProgressedPct + ' 100'"
    stroke-linecap="round"
  />
}
@if (item.slideReadyPct > 0) {
  <rect
    x="-23"
    y="-17"
    width="46"
    height="34"
    rx="17"
    fill="none"
    stroke="var(--complete)"
    stroke-width="4"
    pathLength="100"
    [attr.stroke-dasharray]="item.slideReadyPct + ' 100'"
    stroke-linecap="round"
  />
}

<!-- Core Hub Pill (solid published vs dashed draft) -->
<rect
  class="shape"
  x="-17"
  y="-11"
  width="34"
  height="22"
  rx="11"
  fill="var(--expression)"
  [attr.fill-opacity]="item.expressionDraft ? 0.18 : 1"
  [attr.stroke]="
    item.expressionDraft
      ? item.selected
        ? 'var(--text)'
        : item.hit
          ? 'var(--accent)'
          : 'var(--expression)'
      : item.stroke
  "
  [attr.stroke-width]="item.strokeWidth"
  [attr.stroke-dasharray]="item.expressionDraft ? '4 3' : null"
  [attr.filter]="item.selected ? 'url(#vault-glow)' : null"
/>

<!-- Slide-screen glyph -->
<rect
  class="expression-glyph"
  x="-6.5"
  y="-5"
  width="13"
  height="8"
  rx="1.4"
  fill="none"
  [attr.stroke]="item.expressionGlyphInk"
  stroke-width="1.6"
/>
<path
  class="expression-glyph"
  d="M0,3V6M-3.5,6H3.5"
  fill="none"
  [attr.stroke]="item.expressionGlyphInk"
  stroke-width="1.6"
  stroke-linecap="round"
/>

<!-- Slide-count expand/collapse badge (when slideTotal > 0) -->
@if (item.slideTotal > 0) {
  <g
    class="slide-count-badge"
    [attr.transform]="
      item.habitCount > 0 ? 'translate(21,15)' : 'translate(21,-15)'
    "
  >
    <rect
      [attr.x]="item.slideTotal > 9 ? -11 : -8.5"
      y="-7"
      [attr.width]="item.slideTotal > 9 ? 22 : 17"
      height="14"
      rx="7"
      [attr.fill]="
        item.presentationExpanded ? 'var(--expression)' : 'var(--panel-solid)'
      "
      [attr.stroke]="
        item.presentationExpanded ? 'var(--halo)' : 'var(--expression)'
      "
      stroke-width="1.4"
    />
    <text
      class="slide-count-glyph"
      x="0"
      y="3.1"
      text-anchor="middle"
      [attr.fill]="
        item.presentationExpanded ? 'var(--expression-ink)' : 'var(--text)'
      "
    >
      {{ item.slideTotal }}
    </text>
  </g>
}
```

### 1.2 Folded Slide Children (`n.slide === true`, `n.presentation != null`)

- **Default folded behavior**: Slides are excluded from the top-level force simulation (`computeForceLayout` routes their springs to `n.presentation`, identical to Book chapters & Video Course lessons) and hidden from `canvasVisibleIds` until their parent Presentation hub is in `expandedPresentations`.
- **Radial expansion**: Clicking the Presentation hub toggles `expandedPresentations`, placing slides radially around the hub using `chapterRingOf(slides.length)` (`ry = 50 + count * 6`, `rx = ry * 1.25`), ordered clockwise from 12 o'clock by `(slideOrder, id)`, and pushing unrelated nodes outside the expansion ellipse (`ox = rx + 240`, `oy = ry + 60`).
- **Silhouette & Size**: **Miniature 16:10 Slide Card** — `<rect class="shape" x="-8" y="-5.5" width="16" height="11" rx="2.5" />` (`r = 7` layout reference; hit target `<circle r="17" fill="transparent" />`). Visually distinct from Book chapters (`13×13` square), Course lessons (`13×13` square), Concepts (diamond), and Project notes (`r = 6.5` circle).
- **Status Visual Encoding (`slideStatus`: `'idea' | 'prompted' | 'ready'`)**:

| `slideStatus` | Card Fill | Card Stroke | Internal / Overlay Detail | Spoke to Hub |
|---|---|---|---|---|
| **`idea`** | `var(--expression)` at `fill-opacity="0.14"` | `var(--expression)` (`stroke-width="1.5"`, `stroke-dasharray="2.5 2"`) | Clean hollow card (or top-right amber dot when `hasPersonalNote === false`) | Dashed `.edge.spoke` (`2 4`) |
| **`prompted`** | Solid `var(--bold)` (`#22d3ee` dark / `#0891b2` light) | `var(--halo)` (`stroke-width="1.8"`) | Solid card matching Book/Course in-progress ring color | Solid `.edge.spoke.slide-progressed` (`var(--expression)`, `1.5px`, `opacity: 0.65`) |
| **`ready`** | Solid `var(--complete)` (`#34d399` dark / `#10b981` light) | `var(--halo)` (`stroke-width="1.8"`) | Crisp checkmark `<path d="M-2.8,0.2L-0.6,2.4L3.2,-2" fill="none" stroke="var(--halo)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />` | Solid `.edge.spoke.slide-progressed` (`var(--expression)`, `1.5px`, `opacity: 0.65`) |

- **Personal-Note Gate Indicator (`hasPersonalNote: boolean`)**:
  - When `hasPersonalNote === false` (on an `idea` slide that has not yet satisfied the `FR-002` human synthesis gate): render a small hollow amber dot at top-right `<circle cx="7.5" cy="-5" r="2.4" fill="var(--panel-solid)" stroke="var(--slip)" stroke-width="1.3" />` (`pointer-events: none`) and append `· Needs personal note` to the native `<title>` tooltip and `aria-label`.
  - When `hasPersonalNote === true`: omit the warning dot to keep ready/prompted slides visually calm; include `Personal note ✓` in the tooltip and detail panel.
- **Click / Hover / Selection**:
  - **Click / `Enter` / `Space`**: Selects the slide (`store.select(slide.id)`), opens `GraphSlideDetailCompositeComponent`, frames the slide, and activates slide-level lineage highlighting.
  - **Hover**: Lights connected spoke (to parent Presentation) and edges to linked Concepts; native `<title>` reads: `Slide <order> (<status>) · <title>\nPhase: <phase> · Personal note: <✓ | Missing>`.
  - **Selected pulse ring**: `<rect x="-13" y="-10.5" width="26" height="21" rx="6" fill="none" stroke="var(--accent)" stroke-width="2" class="pulse" />`.
- **Auto-expand on Search or Deep-Link**:
  - `GraphFilterStore.expandContainerForNode(node)` adds `node.presentation` to `expandedPresentations` whenever a slide is selected via search, detail-panel click, or URL hash `?open=<slideId>` — identical to Books (`expandedBooks`) and Video Courses (`expandedCourses`) (_Source: DEC-AIC-0089 §Decision (decision, draft)_).

### 1.3 Legend (`GraphLegendMoleculeComponent`)

Keep the existing **8-item, `248px`-wide** legend panel unchanged in footprint so it never crowds `900px` or `768px` viewports. Update the 8th row (`Expression`) subtitle in `libs/vault-view/ui/src/lib/molecules/graph-legend/graph-legend.component.html`:

- **Swatch**: Unchanged `28 × 20` (`rx="10"`) `--expression` pill.
- **Text**:
  - `<strong>Expression</strong>`
  - `<span>Pill · presentations expand · dashed draft</span>`

### 1.4 Color Tokens & WCAG 2.2 AA Contrast

**Zero new palette hues required.** All Presentation hub and Slide states reuse verified tokens from `apps/vault-view/src/styles.css` (`--expression`, `--expression-ink`, `--bold`, `--complete`, `--slip`, `--line-strong`, `--panel-solid`, `--halo`, `--text`, `--accent`):

| Visual Pair | Dark Theme Ratio | Light Theme Ratio | WCAG 2.2 AA Status |
|---|---|---|---|
| `--expression` on `--bg` (`#070a12` / `#f6f7fb`) | **12.75 : 1** | **4.67 : 1** | Pass (AA / AAA) |
| `--expression-ink` on `--expression` (hub glyph & expanded count badge) | **12.75 : 1** | **4.99 : 1** | Pass (AA / AAA) |
| `--bold` (`prompted` arc/card) on `--bg` | **11.42 : 1** | **3.92 : 1** | Pass (UI graphics `>= 3:1`) |
| `--complete` (`ready` arc/card) on `--bg` | **10.76 : 1** | **3.05 : 1** | Pass (UI graphics `>= 3:1`) |
| `--slip` (`Needs personal note` dot/pill) on `--panel-solid` | **11.08 : 1** | **3.18 : 1** | Pass (UI graphics `>= 3:1`) |

---

## 2. Graph Lenses & Project Independence (Resolves PRD Open Question #4)

### 2.1 Project Independence Rule (Resolving PRD Open Question #4)

**Decision**: A Presentation hub living inside `1.Projects/<Project>/` **always renders as its own independent top-level Presentation hub** (linked to the parent Project hub via a standard graph edge when referenced, never folded into `projectNotesByProject`), and its folded Slides are **never** treated as loose orange `project-notes` dots.

**Exact invariants across `util` and `data-access`**:
1. `view-graph.ts` sets `project: false` on both Presentation hubs (`expression: true, expressionKind: 'presentation'`) and Slides (`slide: true, presentation: <hubId>`).
2. `GraphDataStore.parentProjectId(n)` returns `null` when `n.expression === true` OR `n.slide === true` (or `Boolean(n.presentation)`).
3. `GraphDataStore.projectNotesByProject` skips any node with `n.expression || n.slide`.
4. `buildRenderedNodes` excludes `n.expression || n.slide` from `projectChildCount` on the parent Project hub.
5. `bucketOfNode(n)` never classifies a Slide as `'project-notes'` (if `n.slide`, return `'resources'` or keep `n.bucket`, and `fillOfNode(n)` explicitly routes `n.slide` to slide-status colors before bucket fallback).
6. If a Presentation index lives in `1.Projects/<Project>/` and links to the Project note (or shares `container`), it stays an independent top-level Presentation hub in the force layout with a visible link edge to the Project hub when both are shown in `All (Folded)`.

### 2.2 Visibility Matrix Across Graph Lenses

| Lens | Presentation Hub (`expressionKind: 'presentation'`) | Folded Slides (`n.slide`) | Parent Project (`1.Projects/<Project>/`) |
|---|---|---|---|
| **`All (Folded)` (`all`)** | Visible at top level (collapsed by default) | Visible only when parent Presentation is expanded (or auto-expanded on search/deep-link) | Visible (linked to Presentation via edge, never folds it) |
| **`Learning` (`learning`)** | **Visible** (completes Capture → Distill → Express arc) | **Visible** when parent Presentation is expanded | Hidden (unless book-linked) |
| **`Expression` (`expression`)** | **Visible** when `Presentation` (`Slides`) channel chip is active | **Visible** when parent Presentation is visible **and** expanded; hidden automatically if `Slides` channel chip is toggled off | Hidden |
| **`Execution` (`execution`)** | **Hidden** (consistent with `DEC-AIC-0095`) | **Hidden** | Visible |

*Channel chip integration*: The existing `GRAPH_EXPRESSION_KINDS` entry `['presentation', 'Presentation']` (displayed as `Slides (N)` in the contextual `Channel` bar in `GraphCanvasSmartComponent.expressionKindCounts`) works out-of-the-box to filter Presentation hubs and their expanded slides in `Expression` lens.

---

## 3. Lineage Highlighting (`Raw → Concept → Presentation` & Slide-Level Lineage)

### 3.1 Aggregated Hub Provenance & Slide Provenance

1. **Backend aggregation (`view-graph.ts`)**:
   - On each **Presentation hub**, `sourceConcepts`, `sourceRawNotes`, and `directSourceRawNotes` are the **union** of provenance from the Presentation index note AND all of its child slide notes.
   - On each **Slide**, `sourceConcepts` and `sourceRawNotes` reflect that specific slide's linked concepts and their 1-hop upstream raw notes.
   - On each **Concept** and **Raw note**, `expressionsFrom` includes the Presentation hub ID if linked from either the Presentation index or any of its slides.
2. **Selecting (or hovering) a Presentation Hub**:
   - **Collapsed**: `computeActiveLineage` highlights `Raw → Concept → Presentation` in `var(--edge-lineage)` (`2.2px`) with `#vault-lineage-arrow` arrowheads (anchoring collapsed Book chapters / Course lessons to their parent Book/Course hub). `neighbourhoodOf(presentation)` keeps all aggregated `sourceConcepts`, `sourceRawNotes`, and direct neighbors (such as a parent Project hub, softly dimmed via `.lineage-dim` so the lineage spine dominates).
   - **Expanded**: `neighbourhoodOf(presentation)` also keeps all radial Slides. `computeActiveLineage` highlights `Raw → Concept → Slide` (for concepts linked by specific slides), `Raw → Concept → Presentation` (for index-level concepts), and the `Slide → Presentation` spokes of slides that participate in lineage, so the full flow `Raw → Concept → Slide → Presentation` reads continuously.
3. **Selecting (or hovering) an Expanded Slide**:
   - `neighbourhoodOf(slide)` keeps: the slide itself, its parent Presentation hub (`slide.presentation`), all sibling slides in the same presentation (giving spatial context on the radial ring), the slide's `sourceConcepts`, and the slide's upstream `sourceRawNotes` (anchored to Book/Course hub if collapsed).
   - `computeActiveLineage(slide.id, ...)`:
     - `nodeIds`: `{ slide.id, parentPresentation.id, ...slide.sourceConcepts, ...anchored(slide.sourceRawNotes) }`.
     - `edgeKeys`: `Raw → Concept`, `Concept → Slide` (or direct `Raw → Slide`), and the `Slide → Presentation` spoke.
     - Sibling slides not in `nodeIds` dim to `opacity: 0.35` (`.lineage-dim`), isolating the focal slide's exact lineage chain.
4. **Trimmed Arrow Clearance (`trimmedLineagePath`)**:
   - Extend `trimmedLineagePath()` in `graph-canvas-scene.ts`:
     - Presentation hub: clearance `1 / Math.hypot(ux / 25, uy / 19) + 3` so arrowheads stop cleanly at the outer edge of the `46 × 34` progress ring.
     - Slide card: clearance `1 / Math.hypot(ux / 9, uy / 6.5) + 3` so arrowheads stop cleanly at the `16 × 11` slide border.
   - Extend `lineageRank(n)`: `raw = 0`, `concept = 1`, `slide = 2`, `presentation / expression = 3` so arrows always orient forward along `Raw → Concept → Slide → Presentation`.

---

## 4. Detail Panels (`DEC-AIC-0062` Compliant)

Both new detail panels live under `libs/vault-view/feat-graph/src/lib/composite/` as pure `input()`/`output()` components (`ChangeDetectionStrategy.OnPush`, separate `.html` and `.css` files, zero `GraphStore` / `data-access` service imports, no source comments per `DEC-AIC-0011`) (_Source: DEC-AIC-0062 §Decision (decision, draft)_). `GraphDetailPanelSmartComponent` routes `n.slide` → `vault-graph-slide-detail`, and `n.expression && n.expressionKind === 'presentation'` → `vault-graph-presentation-detail` (checked before generic `vault-graph-expression-detail`).

### 4.1 `GraphPresentationDetailCompositeComponent` (`vault-graph-presentation-detail`)

**Inputs / Outputs**:
- `node = input.required<GraphNodeDto>()`
- `vaultName = input.required<string>()`
- `slides = input.required<readonly GraphNodeDto[]>()` (pre-sorted by `(slideOrder, id)`)
- `expanded = input.required<boolean>()`
- `neighbors = input.required<readonly GraphNodeDto[]>()`
- `sourceConcepts = input<readonly GraphNodeDto[]>([])` (aggregated index + slides)
- `sourceRawNotes = input<readonly ExpressionRawSource[]>([])` (aggregated index + slides)
- `toggleExpand = output<string>()`
- `selectNode = output<string>()`

**Section Stack**:
1. **Header Card (`vault-section-card`)**:
   - `<vault-eyebrow label="Presentation" color="var(--expression)" />`
   - `<h2>{{ node().title }}</h2>`
   - `<div class="path">{{ node().id }}</div>`
   - `.meta-pills`: `<vault-status-pill label="Presentation" color="var(--expression)" />` + `<vault-status-pill [label]="statusLabel()" [color]="statusColor()" />` (`Published` → `var(--complete)`, `Draft` → `var(--ws-draft)`).
   - `.actions`:
     - When `slides().length > 0`: `<vault-button variant="primary" (clicked)="toggleExpand.emit(node().id)">{{ expanded() ? 'Collapse ' + slides().length + ' slides' : 'Expand ' + slides().length + ' slides' }}</vault-button>`
     - `<vault-note-links variant="button" [vaultName]="vaultName()" [notePath]="obsidianNotePath()" />`
     - Optional `<vault-button [href]="url" target="_blank" rel="noopener noreferrer">Open published ↗</vault-button>` when `node().expressionUrl` is present.
2. **Slide Progress Card (`vault-section-card heading="Slide progress"`)**:
   - Header-end pill: `<vault-status-pill vaultCardHeaderEnd [label]="progressPct() + '%'" [color]="progressColor()" />` (`(prompted + ready) / total`, `0%` when 0 slides).
   - **Segmented Progress Bar** (`role="progressbar"`, `aria-valuenow`, `aria-valuemin="0"`, `aria-valuemax="100"`, `aria-label`):
     - `8px`-tall rounded track (`var(--raised-2)`) containing `.seg-ready` (`var(--complete)`, width `readyPct%`) and `.seg-prompted` (`var(--bold)`, width `promptedPct%`).
   - **Status Breakdown Tiles** (`<vault-metric-tiles [tiles]="progressTiles()" />`):
     - `Ready` (`readyCount`) · `Prompted` (`promptedCount`) · `Idea` (`ideaCount`) (tabular numerals).
   - Optional metadata `<dl class="rows">` (shown when `publishedOn` or `repoPath` is set): `Published on`, `Repo path` (`.mono-truncate` with `title`), `PARA`.
3. **Slides Card (`vault-section-card heading="Slides"`)**:
   - Header-end pill: `<vault-status-pill vaultCardHeaderEnd [label]="progressedCount() + '/' + slides().length" color="var(--expression)" />`.
   - **Ordered Slides Grouped by Phase**:
     - Group consecutive/matching `slidePhase` values in slide-order sequence (if all slides lack a phase, render a single ungrouped list without a phase header).
     - Each phase header (`.phase-heading`): uppercase `11px` muted label + phase slide count (e.g., `PROBLEM · 3`).
     - Each slide row (`<button type="button" class="slide-row" (click)="selectNode.emit(slide.id)">`):
       - Monospace order badge (`01`, `02`, …; `font-variant-numeric: tabular-nums`).
       - Status mark (`.slide-mark`: hollow dashed `--expression` for `idea`, solid `--bold` for `prompted`, solid `--complete` for `ready`).
       - Title (single-line ellipsis) + personal-note check subtitle (`Personal note ✓` in `var(--muted)` or `Needs personal note` in `var(--slip)` when `!slide.hasPersonalNote`).
       - Right-aligned `<vault-status-pill>` (`Idea` / `Prompted` / `Ready`).
     - Clicking any slide row emits `selectNode.emit(slide.id)`, which auto-expands the Presentation hub and selects/frames that slide on the canvas.
   - Empty state (`slides().length === 0`): `"No slides yet. Create ordered slide notes with a ## Personal Note to start building this presentation."`
4. **Source Concepts Card (`vault-section-card heading="Source concepts"`)**:
   - Aggregated from presentation index + all slides; `vaultCardHeaderEnd` count pill + `<vault-entity-list [items]="sourceConceptItems()" emptyText="No source concepts linked yet." (selectItem)="selectNode.emit($event)" />`.
5. **Source Raw Notes Card (`vault-section-card heading="Source raw notes"`)**:
   - Aggregated direct + 1-hop via concepts; `vaultCardHeaderEnd` count pill + `<vault-entity-list [items]="sourceRawItems()" emptyText="No raw sources linked directly or via concepts." (selectItem)="selectNode.emit($event)" />`.
6. **Linked Notes Card (`vault-section-card heading="Linked"`, shown only when non-empty)**:
   - Remaining neighbors deduplicated against slides, `sourceConcepts`, and `sourceRawNotes` (surfaces parent `1.Projects/<Project>/` hub when linked).

### 4.2 `GraphSlideDetailCompositeComponent` (`vault-graph-slide-detail`)

**Inputs / Outputs**:
- `node = input.required<GraphNodeDto>()`
- `parentPresentation = input<GraphNodeDto | null>(null)`
- `vaultName = input.required<string>()`
- `concepts = input<readonly GraphNodeDto[]>([])`
- `prevSlideId = input<string | null>(null)`
- `nextSlideId = input<string | null>(null)`
- `selectNode = output<string>()`

**Section Stack**:
1. **Header Card (`vault-section-card`)**:
   - `<vault-eyebrow label="Slide" [color]="statusColor()" />`
   - `<h2>{{ node().title }}</h2>`
   - **Parent Presentation breadcrumb / back-link** (matching `GraphChapterDetailCompositeComponent`):
     - `@if (parentPresentation(); as parent) { <div class="parent-link"><vault-button size="sm" (clicked)="selectNode.emit(parent.id)">↑ {{ parent.title }}</vault-button></div> }`
   - **Metadata pill row** (`.meta-pills`):
     - Order & Phase pill: e.g., `#03 · Problem` (or `#03` if no phase) in `var(--expression)`.
     - Status pill: `Idea` (`var(--ws-draft)`), `Prompted` (`var(--bold)`), or `Ready` (`var(--complete)`).
     - Personal-note gate badge: `Personal note ✓` (`var(--complete)`) when `node().hasPersonalNote`, or `Needs personal note` (`var(--slip)`) when `!node().hasPersonalNote`.
   - **Actions row** (`.actions`):
     - `<vault-note-links variant="button" [vaultName]="vaultName()" [notePath]="obsidianNotePath()" />`
     - Optional prev/next slide navigation (`← Prev` / `Next →`) when `prevSlideId()` / `nextSlideId()` is non-null, letting speakers step through slides sequentially without leaving the drawer.
2. **Linked Concepts Card (`vault-section-card heading="Linked concepts"`)**:
   - `vaultCardHeaderEnd` count pill when non-empty + `<vault-entity-list [items]="conceptItems()" emptyText="No concepts linked to this slide yet." (selectItem)="selectNode.emit($event)" />` (diamond marks + mastery badges).
3. **Rendered Note Body Card (`vault-section-card`)**:
   - `<vault-note-reader-smart [noteId]="node().id" />` — renders the full slide note (`## Personal Note`, `## Speaker Notes`, `## Slide Prompt`) cleanly inside the detail drawer.

---

## 5. 7-State Specification Matrix (Presentation Hub & Slides)

| State | Graph Canvas (`GraphCanvasSmartComponent`) | Controls / Filters / Legend | Detail Panel (`Presentation` & `Slide`) |
|---|---|---|---|
| **1. Default (Collapsed)** | Presentation hub renders as `34×22` (`rx="11"`) `--expression` pill + `46×34` (`rx="17"`) stadium progress ring (`ready` emerald + `prompted` cyan) + slide-screen glyph + top-right count badge (`N`) + label `Title · progressed/total`. Slides remain folded. Never folded into `1.Projects/`. | Visible in `All (Folded)`, `Learning`, and `Expression` lenses (`Slides (N)` chip in contextual `Channel` bar); hidden in `Execution`. Compact `248px` legend row reads `Pill · presentations expand · dashed draft`. | Selecting hub opens `vault-graph-presentation-detail` with `Expand N slides` button, progress bar, phase-grouped Slides list, aggregated Source concepts & Source raw notes, and Linked notes. |
| **2. Expanded (Radial Slides)** | Clicking the Presentation hub (or `Expand N slides` button) expands slides radially via `chapterRingOf(N)` clockwise from 12 o'clock and pushes unrelated nodes outside the ellipse. Count badge fills solid `--expression`. Slides render as `16×11` (`rx="2.5"`) cards (`idea` hollow dashed, `prompted` cyan, `ready` emerald + check; amber dot if missing personal note). | Camera smoothly frames hub + radial slides (`framePresentation`). `Esc` clears selection while keeping expanded state (matching Books & Video Courses). | Primary header button flips to `Collapse N slides`. Clicking any slide row in the drawer selects & frames that slide and transitions the drawer to `vault-graph-slide-detail`. |
| **3. Hover** | Hovering a collapsed Presentation hub highlights aggregated `Raw → Concept → Presentation` lineage edges (`var(--edge-lineage)` + arrows) and dims unrelated nodes (`0.16`). Hovering an expanded Slide lights its spoke to the Presentation + linked Concept edges and shows tooltip with order, phase, status, and personal-note status. | Slide rows and entity list rows highlight with `--raised-2` background and `--line-strong` border. | Native `title` tooltips reveal truncated paths and full slide titles. |
| **4. Focus / Keyboard** | Both Presentation hubs (`aria-label="<Title>, Presentation, <status>, <progressed> of <total> slides"`) and expanded Slides (`aria-label="Slide <order>, <Title>, <status>, <Personal note present | Needs personal note>"`) are `tabindex="0" role="button"` with a `3px` `var(--accent)` `:focus-visible` stroke. `Enter`/`Space` toggles expansion on hub or selects slide; `Esc` clears selection. | All lens controls, `Slides` channel chip (`aria-pressed`), `Expand/Collapse` button, phase slide rows, and `← Prev` / `Next →` slide steppers follow logical DOM tab order with `2px` `var(--accent)` `:focus-visible` rings. | `vault-note-reader-smart` links and `Open in Obsidian` retain native focus outlines. |
| **5. Selected / Lineage Active** | Selected Presentation hub displays animated concentric stadium pulse (`58×46`, `rx="23"`, disabled under `prefers-reduced-motion`). Selected Slide displays `26×21` (`rx="6"`) pulse, keeps parent Presentation + sibling slides + slide's `Raw → Concept → Slide` chain visible, and softly dims non-lineage siblings (`opacity: 0.35`). | Status bar reads `X of Y notes · lineage of <Title> · Esc shows all` for both Presentation hubs and Slides. | `vault-graph-presentation-detail` or `vault-graph-slide-detail` stays synchronized; clicking any Concept or Raw source navigates seamlessly to that node while preserving bidirectional `Used in expressions` back-links. |
| **6. Empty (0 Slides) / Partial / 100% Ready** | **0 slides**: Progress ring track shows empty `var(--line-strong)`, count badge omitted, label omits `· 0/0`, clicking selects without radial expansion. **Partial (e.g. 4/10)**: Combined `prompted + ready` cyan arc (`40%`) + `ready` emerald arc on top, label `Title · 4/10`. **100% Ready**: Full emerald `var(--complete)` stadium ring (`100%`). | Search hit or deep-link (`?open=<slideId>`) auto-expands parent Presentation hub and frames the slide. | **0 slides**: `Expand` button hidden, progress bar shows `0%`, `Slides` card shows helpful empty copy. **Partial / 100%**: Segmented bar + `Ready / Prompted / Idea` tiles reflect exact counts. |
| **7. Long Titles / Many Slides (25+) & Narrow (`<=960px`)** | Canvas labels render with `4px` `var(--halo)` text-stroke; long titles truncate cleanly with `…` on canvas while full title appears in `<title>` and drawer. For 25+ slides, `chapterRingOf(N)` scales ellipse radii (`ry = 50 + N*6`) and `framePresentation` fits all points into the viewport. | At `<=960px`, `.canvas-toolbar` scrolls horizontally for the 4-lens control and wraps the contextual `Channel` chip strip cleanly without overlapping `.legend-dock`. | Drawer `h2` wraps across lines; `.path` uses `overflow-wrap: anywhere`; `.slide-row` truncates long slide titles with `text-overflow: ellipsis` while keeping monospace order (`01`) on the left and `<vault-status-pill>` pinned at the right (`flex: none`). Long slide lists scroll naturally inside `vault-detail-drawer`. |

---

## 6. Accessibility & Reduced Motion Checklist

- **No color-only status encoding**: Presentation hub uses silhouette (stadium pill + concentric progress ring) + slide-screen glyph + count badge; Slides use silhouette (16:10 card) + dashed/solid/checkmark encoding + text pills (`Idea` / `Prompted` / `Ready`) + explicit `Personal note ✓` / `Needs personal note` labels.
- **Progress bar semantics**: `GraphPresentationDetailCompositeComponent`'s progress bar uses `role="progressbar"`, `aria-valuenow`, `aria-valuemin="0"`, `aria-valuemax="100"`, and a descriptive `aria-label` (e.g., `"4 of 10 slides prompted or ready"`).
- **Keyboard expand/collapse & stepping**: `Enter`/`Space` on a Presentation hub toggles expansion and selects it; `← Prev` / `Next →` buttons in `GraphSlideDetailCompositeComponent` allow keyboard-only deck traversal.
- **Reduced motion**: Respects `@media (prefers-reduced-motion: reduce)` in `graph-canvas.component.css` so `.pulse` animations on Presentation hubs and Slides are disabled.

---

## 7. Handoff Notes for `planner` and `builder`

1. **DTO & Util Layer (`libs/vault-view/data-access`, `libs/vault-view/util`)**:
   - Extend `GraphNodeDto` and `GraphNodeLike` with slide & presentation hub fields:
     - `slide?: boolean`
     - `presentation?: string | null` (parent Presentation hub node ID)
     - `slideOrder?: number | null`
     - `slidePhase?: string | null`
     - `slideStatus?: 'idea' | 'prompted' | 'ready' | null`
     - `hasPersonalNote?: boolean`
     - `slideCount?: number | null`
     - `slidesPrompted?: number | null`
     - `slidesReady?: number | null`
   - Update `GraphDataStore`: add `presentations`, `slidesByPresentation`, `presentationCounts(id)`, exclude `n.slide` from `parentProjectId`, `projectNotesByProject`, and `sparrable`.
   - Update `GraphFilterStore`: add `expandedPresentations` signal, `togglePresentation(id)`, auto-expand `node.presentation` in `expandContainerForNode(node)`, filter folded slides in `canvasVisibleIds` (hiding slides when parent Presentation is collapsed or filtered out by `hiddenExpressionKinds`), and extend `neighbourhoodOf(focal)` for Presentation hubs and Slides.
   - Update `libs/vault-view/util/src/lib/graph.ts`: `entityKindLabelOf`, `fillOfNode`, `bucketOfNode`, `kindOfNode`, and `nodeMatchesLens` for `n.slide`.
   - Update `libs/vault-view/util/src/lib/graph-layout.ts`: fold `n.presentation` in `computeForceLayout`, and place radial slides + push non-lineage nodes in `placeBookChaptersAndReaders` via `slidesByPresentation` and `expandedPresentations`.
2. **UI Primitives (`libs/vault-view/ui`)**:
   - Update the 8th row subtitle of `GraphLegendMoleculeComponent` to `Pill · presentations expand · dashed draft`.
3. **Graph Feature (`libs/vault-view/feat-graph`)**:
   - Update `GraphCanvasScene` & `GraphCanvasSmartComponent`: Presentation hub concentric stadium progress ring + count badge + `framePresentation()`, expanded Slide 16:10 card rendering + status/personal-note encoding, `computeActiveLineage` for Presentation hubs & Slides, and `trimmedLineagePath` clearances.
   - Add `GraphPresentationDetailCompositeComponent` and `GraphSlideDetailCompositeComponent` (pure `input()`/`output()`, `OnPush`, external `.html`/`.css`, zero `data-access` imports, zero comments per `DEC-AIC-0011`) and wire them in `GraphDetailPanelSmartComponent`.
4. **Verification**:
   - Run `npx nx affected -t lint,typecheck,test,build`.
   - Visually audit dark + light themes at `1440×900` and `390×844` (capturing audit screenshots strictly to `/tmp/ui-audit/`): collapsed Presentation hub with progress ring, expanded radial Slides (`idea` / `prompted` / `ready` + missing personal note dot), Presentation living inside `1.Projects/<Project>/`, `Expression` lens + `Slides` channel filter, Slide-level lineage arrows, and 0-slide empty state.
