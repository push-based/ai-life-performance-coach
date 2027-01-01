# UI/UX Design Spec: Reading Area v2 — Interactive `/reading` Edits & Yearly Analytics

- **Target Issue**: `#193`
- **Target Surface**: `apps/vault-view` (`/reading` route — `libs/vault-view/feat-reading`, `libs/vault-view/data-access/src/lib/reading`)
- **Related PRD**: `reasonry/output/documents/prd/area-reading-v2-scheduling-interactive-import-analytics.md` (`FR-002`, `FR-004`, `FR-005`)
- **Governing ADRs**: `DEC-AIC-0062` (_Source: DEC-AIC-0062 §Decision (decision, draft)_), `DEC-AIC-0063` (_Source: DEC-AIC-0063 §Decision (decision, draft)_), `DEC-AIC-0074` (_Source: DEC-AIC-0074 §Decision_), `DEC-AIC-0088` (_Source: DEC-AIC-0088 §Decision (decision, draft)_), `DEC-AIC-0097` (_Source: DEC-AIC-0097 §Decision (decision, draft)_)
- **Status**: Ready for `builder` implementation and post-build `ui-audit`

---

## 1. Problem & Design Goals

In Reading Area v1 (`#192`), `/reading` is a calm, read-only shelf browser with a right-hand detail inspector. Reading Area v2 adds two browser-facing capabilities that must integrate into `/reading` without turning the library into a noisy form grid or pushing active shelves below the fold:

1. **Interactive Operational Edits (`FR-002`)**: Update `status`, `current_page` / `total_pages`, `rating` (1–5 + clear), and `distill_candidate` directly in `/reading` over loopback (`127.0.0.1`) with explicit saving feedback, client-side validation, and safe HTTP `409` stale-version conflict recovery.
2. **Yearly Reading Analytics & Recap (`FR-004`)**: Surface derived yearly reading metrics (finished items by format, finished vs. in-progress pages, Growth vs. Fun ratio, top categories/genres, average rating, and distillation-candidate conversion) synchronized with the existing `/reading` year filter and clickable for drill-down.

### Core UX Principles
- **Cards stay scannable and accessible**: Never nest interactive inputs inside `<button class="reading-card-trigger">`. Place all inline operational edit controls in a dedicated **Quick Edit** card at the top of the right-hand `vault-reading-inspector` drawer.
- **Above-the-fold shelf preservation**: Keep the Yearly Recap compact (~180px expanded, 44px collapsed) so `Currently Reading` cards remain visible above the fold on `1440×900` desktop viewports.
- **Zero-ambiguity metrics**: Separate finished pages (`status: read` `total_pages`) from in-progress pages (`reading`/`paused` `current_page`), and state the analytics scope (`All years` vs. specific year) explicitly.
- **Zero external overwrites**: Follow `DistillStore`'s HTTP `409` safety model — surface an inline conflict banner with **`Reload latest`** rather than silently clobbering edits made in Obsidian or via an agent.

---

## 2. User Flows

### Flow A: Inline Operational Edit (`FR-002`)
1. User clicks any card in `vault-reading-shelf-list` → `vault-reading-inspector` opens side-by-side (`minmax(340px, 420px)` on desktop, overlay drawer on `< 1024px`).
2. At the top of the inspector (directly beneath the title/action header), the **Quick Edit** section card exposes:
   - **Status** (`<select>`): changing immediately sends `POST /api/reading-update` with `{ path, version, patch: { status } }`.
   - **Progress** (`current_page` / `total_pages` numeric inputs, plus optional `finishedYear` when `status === 'read'`, + live progress bar + `Save` button / `Enter` key): validates locally (`>= 0`, `total_pages >= 1` when set, `current_page <= total_pages`, `1900 <= finishedYear <= 2100` when set) before sending `POST /api/reading-update`.
   - **Rating** (5-star radiogroup + `Clear` button): clicking a star immediately persists `rating: 1..5`; clicking the active star or `Clear` persists `rating: null`.
   - **Distillation Candidate** (`role="switch"` toggle): clicking immediately persists `distillCandidate: boolean`.
3. On success: `ReadingStore` updates the item (including its new `version` token) and refreshes derived analytics/shelf grouping; Quick Edit shows a brief `Saved` indicator (`2.2s`).
4. On HTTP `409` (stale `version`): Quick Edit displays a warning banner with **`Reload latest`** (refreshes `GET /reading.json` and updates the inspector) and **`Dismiss`**.

### Flow B: Yearly Reading Analytics & Recap (`FR-004`)
1. User lands on `/reading`: `vault-reading-analytics` sits between `vault-reading-profile-banner` and `vault-reading-shelf-list` (expanded by default on desktop `>= 1024px` when `items.length > 0`; collapsed by default on mobile `< 640px`).
2. Default scope is `All years`: shows all-time finished count (with format breakdown), finished pages (+ in-progress sub-label), average rating, distillation conversion, Growth vs. Fun proportion bar, Top 5 categories, and a clickable **Yearly Pace** bar list.
3. Clicking a year bar (e.g., `2026`) or selecting `2026` in the toolbar's Year `<select>` scopes both the analytics panel (`2026 Reading Recap`) and the library shelves to `2026`. In single-year mode, the 3rd visual column switches from Yearly Pace to **Format Mix** (`Books`, `Articles`, `Comics`).
4. Clicking any category bar in Top Categories sets `store.setCategoryFilter(category)` to filter the shelves immediately.

---

## 3. Information Architecture & Layout

```text
+-----------------------------------------------------------------------------------+
| vault-reading-bar (sticky filter toolbar — unchanged v1 controls)                 |
| [All | Growth | Fun]  [Search...]  [Year v] [Category v] [Format v] [Distill (n)] |
| [All] [Reading] [Planned] [Read] [Paused] [Dropped]                       [Reset] |
+-----------------------------------------------------------------------------------+
| vault-reading-workspace (1fr | minmax(340px, 420px) when inspecting)              |
|                                                                                   |
|  main-pane                                         |  inspector-pane (when open)  |
|  +----------------------------------------------+  |  +------------------------+  |
|  | vault-reading-profile-banner                 |  |  | Header + Obsidian/URL  |  |
|  | Profile facts + 4 KPI tiles                  |  |  +------------------------+  |
|  +----------------------------------------------+  |  | Quick Edit (NEW)       |  |
|  | vault-reading-analytics (NEW, collapsible)   |  |  | - Status <select>      |  |
|  | [Eyebrow: YEARLY RECAP · 2026]   [Collapse]  |  |  | - Pages [cur]/[tot][S] |  |
|  | [Finished] [Pages Read] [Avg ★] [Distill %]  |  |  | - Rating ★★★★★ [Clear] |  |
|  | [Growth vs Fun] [Top Categories] [Pace/Fmt]  |  |  | - Distill [Switch]     |  |
|  +----------------------------------------------+  |  | [Inline save/409 bar]  |  |
|  | vault-reading-shelf-list                     |  |  +------------------------+  |
|  | Currently Reading / Planned / Read / ...     |  |  | Takeaways              |  |
|  +----------------------------------------------+  |  | Raw Source / Lineage   |  |
|                                                    |  +------------------------+  |
+-----------------------------------------------------------------------------------+
```

### Responsive Breakpoints
- **Desktop (`>= 1024px`)**: Analytics KPI strip uses `grid-template-columns: repeat(4, minmax(0, 1fr))`; breakdown row uses `grid-template-columns: repeat(3, minmax(0, 1fr))`. When inspector is open (`inspecting` class), `main-pane` narrows gracefully; use a CSS container query (`@container`) or `inspecting` modifier to switch the analytics breakdown row to 2 columns or 1 column when `main-pane < 760px` so bars never crush.
- **Tablet (`640px – 1023px`)**: Analytics KPI strip `2×2`, breakdown row `1fr`. Inspector uses existing fixed overlay sheet (`inset: 76px 10px 10px`).
- **Mobile (`< 640px`)**: Analytics defaults to collapsed (`44px` summary bar showing `Finished · Pages · Avg ★`); expanding stacks KPIs `2×2` and breakdowns vertically. Quick Edit inputs and star buttons enforce `>= 36px` height/hit area.

---

## 4. Component Architecture (`DEC-AIC-0062` & `DEC-AIC-0063`)

All components use `ChangeDetectionStrategy.OnPush`, explicit `public`/`private` access modifiers, separate `.html` and `.css` files (zero inline styles), zero comments in source code, and stay under the ~250 LOC soft cap (_Source: DEC-AIC-0062 §Decision (decision, draft)_, _Source: DEC-AIC-0063 §Decision (decision, draft)_).

### Data-Access Layer (`libs/vault-view/data-access/src/lib/reading/`)

1. **`reading.dto.ts`**:
   - Extend `ReadingItemDto` with `version: string` (opaque concurrency token from `vault-view-server`).
   - Add `ReadingOperationalPatchDto`:
     ```ts
     export interface ReadingOperationalPatchDto {
       status?: ReadingStatusDto;
       currentPage?: number | null;
       totalPages?: number | null;
       rating?: number | null;
       distillCandidate?: boolean;
       finishedYear?: number | null;
     }
     ```
   - Add `UpdateReadingItemRequestDto` (`{ path: string; version: string; patch: ReadingOperationalPatchDto }`) and `UpdateReadingItemResponseDto` (`{ item: ReadingItemDto; analytics?: ReadingAnalyticsDto }`).
   - Add `ReadingAnalyticsBucketDto` (`finishedCount`, `finishedByFormat: { book: number; article: number; comic: number }`, `finishedPages`, `inProgressPages`, `growthCount`, `funCount`, `averageRating: number | null`, `ratedCount`, `distillCandidates`, `distillConverted`, `topCategories: { category: string; count: number }[]`) and `ReadingAnalyticsDto` (`allTime: ReadingAnalyticsBucketDto`, `byYear: Record<string, ReadingAnalyticsBucketDto>`, `years: { year: number; finishedCount: number; finishedPages: number }[]`).
   - Add `analytics?: ReadingAnalyticsDto` to `ReadingViewDto`.
2. **`reading-api.service.ts`**:
   - Add `updateReading(body: UpdateReadingItemRequestDto): Observable<UpdateReadingItemResponseDto>` calling `POST /api/reading-update`.
3. **`reading.store.ts`**:
   - Add write state signals:
     - `saveState = signal<'idle' | 'saving' | 'saved' | 'conflict' | 'error'>('idle')`
     - `saveError = signal<string | null>(null)`
     - `savingPath = signal<string | null>(null)`
   - Add `analyticsExpanded = signal<boolean>(true)` (or responsive initial state in feature component).
   - Add `activeAnalytics = computed(...)` selecting `byYear[year]` when `yearFilter()` is a numeric year, `allTime` when `'all'`, and `null` when `'unscheduled'`.
   - Add `updateItem(path: string, patch: ReadingOperationalPatchDto): Promise<boolean>`:
     - Sets `saveState('saving')`, `savingPath(path)`, `saveError(null)`.
     - Calls `api.updateReading({ path, version: item.version, patch })`.
     - On success: updates `data` immutably with the returned `item` and `analytics` (or reloads `GET /reading.json` if `analytics` omitted), sets `saveState('saved')`, schedules a `2200ms` reset to `'idle'` (cleaned up via `DestroyRef`).
     - On `HttpErrorResponse` with `status === 409`: sets `saveState('conflict')` and `saveError('This note changed outside vault-view. Reload the latest version before editing.')`.
     - On any other error: sets `saveState('error')` and `saveError(normalizeHttpError(err, 'Could not save reading update'))`.
   - Clear `saveState`/`saveError` whenever `selectItem(nextPath)` switches to a different note.

### Feature & Composite Components (`libs/vault-view/feat-reading/src/lib/`)

| Component | Role (`DEC-AIC-0063`) | Selector | Responsibility | Est. LOC |
| --- | --- | --- | --- | --- |
| `ReadingFeatureComponent` | Feature (`src/lib/reading.component.*`) | `vault-reading-feature` | Route container wiring `ReadingStore` to filter bar, profile banner, `vault-reading-analytics`, shelf list, and `vault-reading-inspector`. | ~200 TS / ~185 HTML |
| `ReadingQuickEditCompositeComponent` | Composite (`composite/reading-quick-edit/`) | `vault-reading-quick-edit` | Pure `input()`/`output()` inline editor for `status`, `currentPage`/`totalPages`, `rating` (1–5 + clear), `distillCandidate`, local validation, saving badge, and 409 conflict recovery banner. | ~150 TS / ~145 HTML |
| `ReadingAnalyticsCompositeComponent` | Composite (`composite/reading-analytics/`) | `vault-reading-analytics` | Pure `input()`/`output()` collapsible yearly recap panel with 4 KPI tiles and 3 pure-CSS horizontal/vertical proportion bars (Growth vs Fun, Top Categories, Yearly Pace or Format Mix). | ~110 TS / ~145 HTML |
| `ReadingInspectorCompositeComponent` | Composite (`composite/reading-inspector/`) | `vault-reading-inspector` | Slimmed detail drawer hosting `<vault-reading-quick-edit>` at top, plus read-only metadata (estimated minutes, target/finished year, categories), Takeaways, Raw Source, Growth Links, and Concepts/Expressions. | ~115 TS / ~180 HTML |

---

## 5. Visual Tokens, Typography & Craft

Reuse existing CSS custom properties from `apps/vault-view/src/styles.css` — **zero new hex literals** and full dark/light parity (_Source: DEC-AIC-0088 §Decision (decision, draft)_):

| Element | Dark / Light Token | Notes |
| --- | --- | --- |
| Panel surface & borders | `var(--panel)`, `var(--raised)`, `var(--raised-2)`, `var(--line)`, `var(--line-strong)` | Matches `profile-banner` and `reading-card` (`14px` radius). |
| Tabular numbers (KPIs, pages, counts, `%`) | `font-family: var(--mono); font-variant-numeric: tabular-nums;` | Required on all metrics, progress counts, and inputs. |
| Growth / Fun proportion bar | `var(--resources)` (Growth) / `var(--inbox)` (Fun) | Matches existing `.track-chip.growth` and `.track-chip.fun`. |
| Category & Yearly Pace bars | `var(--accent)` fill over `var(--raised-2)` track | Hover highlights row border with `var(--line-strong)`. |
| Star rating (active / hover) | `var(--highlight)` (dark), `var(--tier1)` (light via `:host-context([data-theme='light'])`) | Matches existing `.stars-group` contrast. |
| Distill switch active | `var(--bold)` border/fill, `var(--bold-ink)` label | Matches existing `.distill-toggle.active`. |
| Save states | `Saved`: `var(--done)` / `var(--done-soft)`; `409 Conflict`: `var(--slip)`; `Validation / Network Error`: `var(--wrong)` | Never rely on color alone — pair with text + `role="alert"` / `role="status"`. |

---

## 6. Accessibility Specification (WCAG 2.2 AA)

- **Landmarks & Regions**:
  - `vault-reading-analytics` wraps in `<section aria-label="Reading analytics recap">`.
  - Collapse toggle uses `<button type="button" [attr.aria-expanded]="expanded()" aria-controls="reading-analytics-body">`.
- **Quick Edit Controls**:
  - Status `<select>` has explicit `<label for="reading-edit-status">Status</label>`.
  - Page inputs have `<label for="reading-edit-current-page">Current page</label>` and `<label for="reading-edit-total-page">Total pages</label>`, `inputmode="numeric"`, `aria-invalid` when validation fails, and `aria-describedby` pointing to the inline error element.
  - Star rating uses `role="radiogroup" aria-label="Rating"` with 5 `<button type="button" role="radio" [attr.aria-checked]="item().rating === idx">` buttons (`aria-label="Rate N out of 5"`), supporting `ArrowLeft`/`ArrowRight` or standard Tab navigation, plus a focusable `Clear` button (`aria-label="Clear rating"`).
  - Distillation toggle uses `<button type="button" role="switch" [attr.aria-checked]="item().distillCandidate">`.
- **Live Regions**:
  - Saving/saved badge uses `role="status" aria-live="polite"`.
  - Validation errors, HTTP `409` conflict banner, and network error banner use `role="alert"`.
- **Focus & Reduced Motion**:
  - Focus never jumps unexpectedly after an inline save (focus stays on the control the user just edited).
  - All transitions honor the global `@media (prefers-reduced-motion: reduce)` rule in `apps/vault-view/src/styles.css`.
  - All interactive targets maintain `>= 32px` height on desktop (`>= 36px` on `<= 640px`).

---

## 7. Seven-State Matrix

| State | `vault-reading-analytics` | `vault-reading-quick-edit` |
| --- | --- | --- |
| **1. Default** | Expanded on desktop (`>= 1024px`) showing active year or all-time KPIs + 3 breakdowns; interactive year/category bars show subtle hover affordance. | Reflects selected item's `status`, `currentPage`/`totalPages`, `rating`, and `distillCandidate`; `Save` button for pages is disabled until dirty. |
| **2. Loading / Saving** | Covered by existing `/reading` skeleton (`skeleton-banner` + `skeleton-grid`); no layout shift once hydrated. | Header displays `Saving…` (`role="status"`). Controls disabled (`[disabled]="isSaving()"`) to serialize concurrent edits on the same note. |
| **3. Empty** | Hidden on completely empty library (`isCompletelyEmpty()`). On `yearFilter === 'unscheduled'` or a year with `0` finished items, shows compact 1-line empty hint (`"No finished items in 2026 yet"` + in-progress pages if any) without broken `0/0` NaN bars. | Handles null fields cleanly: empty page inputs with placeholders (`0` / `Total`), 5 outline stars with `"Unrated"` label (no `Clear` button), switch off. |
| **4. Error / Conflict (409)** | Falls back cleanly if `analytics` is absent from payload (client-side derivation from `items()`). | **Validation error**: red inline message under page inputs, `Save` disabled. **409 Conflict**: amber/red banner with **`Reload latest`** + **`Dismiss`**; edits blocked until reloaded or dismissed. **Network/5xx**: error banner with **`Retry`**. |
| **5. Hover / Focus** | Clickable year/category bar rows highlight border (`var(--line-strong)`) and show `2px solid var(--accent)` focus-visible ring. | Hovering star `N` previews stars `1..N` in `var(--highlight)`; all inputs/buttons show `2px solid var(--accent)` `:focus-visible` ring. |
| **6. Disabled / Read-only** | Non-clickable when a year has 0 items; `Unscheduled` scope disables drill-down bars. | All Quick Edit inputs/buttons disabled while `saveState() === 'saving'` or `saveState() === 'conflict'` (until `Reload latest` or `Dismiss`). |
| **7. Narrow / Responsive** | Collapsed by default on `<= 640px` (`44px` summary strip); expanded stacks KPIs `2×2` and breakdowns `1fr`. When desktop inspector is open, uses container-aware `2-col` / `1-col` breakdown grid. | Inside inspector (`340px` min-width or mobile overlay): page inputs wrap cleanly (`minmax(0, 1fr)`), star buttons `36×36px` on touch, action buttons wrap without horizontal overflow. |

---

## 8. Builder Handoff Checklist

1. **Backend contract alignment**: Ensure `GET /reading.json` includes `version` on each `ReadingItemDto` and derived `analytics` (`ReadingAnalyticsDto`), and `POST /api/reading-update` validates `version` (returning HTTP `409` with `{ error, latest }` on mismatch), updates only the requested operational frontmatter fields (`status`, `currentPage`, `totalPages`, `rating`, `distillCandidate`, `finishedYear`) without altering Markdown body, and returns `200` with `{ item, analytics }`.
2. **Component boundaries**: Keep `ReadingQuickEditCompositeComponent` and `ReadingAnalyticsCompositeComponent` strictly pure (`input()`/`output()` only, zero `ReadingStore` injection) inside `libs/vault-view/feat-reading/src/lib/composite/`.
3. **Tests**: Add Vitest specs for `ReadingStore` (PATCH success, 409 conflict recovery, validation/error states, analytics year scoping), `ReadingQuickEditCompositeComponent` (status, pages validation + save, rating set/clear, distill switch, 409 banner), and `ReadingAnalyticsCompositeComponent` (all-time vs single-year, empty/zero-rated edge cases, year/category click outputs).
4. **Post-build verification**: Hand back to `product-designer` for a `ui-audit` pass across desktop (`1440×900`) and mobile (`390×844`) in dark and light themes.
