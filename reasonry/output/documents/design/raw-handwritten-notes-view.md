# Raw Handwritten Daily Notes View (`/raw`) — UI/UX Design Spec

- **Target surface**: `apps/vault-view` (new `/raw` route & shell nav tab) + `libs/vault-view/feat-raw` + `libs/vault-view/data-access` + `libs/vault-view/ui` (responsive header refinement)
- **Target issue & PRD**: GitHub `#175` — `reasonry/output/documents/prd/handwritten-daily-notes-inbox-and-raw-view.md` (FR-004, US-04, Non-Goals)
- **Status**: Proposed design spec for implementation handoff
- **Governing decisions**: `DEC-AIC-0011`, `DEC-AIC-0061` (`decision`, `draft`), `DEC-AIC-0062` (`decision`, `draft`), `DEC-AIC-0063` (`decision`, `draft`), `DEC-AIC-0074`, `DEC-AIC-0088` (`decision`, `draft`)
- **Grounding evidence**: `EVID-AIC-0001` (`evidence`, `active`)

---

## 1. Problem, Scope & User Jobs

Users who write daily notes on paper and photograph them into `0.Inbox/` need a native visual surface in `apps/vault-view` to browse their handwritten archive and see unprocessed captures without opening Finder or Obsidian's raw folder tree.

### Primary User Jobs (FR-004)

1. **Scan archived handwritten daily notes visually**: Browse reverse-chronological daily notes from `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/` as recognizable portrait page cards grouped by month, showing date, multi-page count, and a short transcription snippet.
2. **Inspect a daily note deeply**: Open any archived note to read full-size handwriting page(s) with effortless multi-page stepping (`p1`, `p2`, `p3`…), read the companion transcription side-by-side, open `note.md` in Obsidian, and jump directly to distilled vault notes in the Graph (`/?note=...`) or Obsidian (`obsidian://`).
3. **Track pending captures in `0.Inbox/`**: Spot unprocessed `.png`, `.jpg`/`.jpeg`, and `.webp` photos still waiting in `0.Inbox/`, preview them read-only at full size to verify legibility, and see a clear non-intrusive cue to run `process-notes`.

### Explicit Non-Goals (from PRD §8)

- **Read-only in v1**: No file upload dropzone, no drag-and-drop into `0.Inbox/`, no delete/rename actions, and no in-browser image cropping, rotation, or handwriting annotation.
- **Handwritten notes only**: Do not display book/article PDF/EPUB sources from `3.Resources/0.Raw/` in `/raw`.
- **Loopback-only image serving**: All metadata and image bytes are served strictly over loopback (`127.0.0.1`) by `apps/vault-view-server` from `0.Inbox/` and `3.Resources/0.Raw/Handwritten/` _Source: DEC-AIC-0061 §Decision (decision, draft)_, _Source: DEC-AIC-0074 §Decision_.

---

## 2. External Pattern Benchmarks

| Comparable Surface | Pattern Evaluated | What Transfers to `vault-view` `/raw` | What Does NOT Fit |
| :--- | :--- | :--- | :--- |
| **Apple Photos / macOS Quick Look** | Darkroom matte framing around bright photos, reverse-chronological month grouping, bottom thumbnail filmstrip for multi-image bursts, `←`/`→` stepping, `Esc` dismiss | Matte darkroom surface (`--canvas`) so white paper photos never glare in dark mode; month-grouped grid; ordered page filmstrip; keyboard stepping | Crop/rotate/filter editing toolbars; upload/import dropzones (PRD §8 Non-Goals) |
| **Readwise Reader / Matter Inspector** | Side-by-side source document + structured notes/backlinks pane using serif reading typography | Side-by-side handwritten photo stage + `--serif` companion transcription + clickable distilled note backlinks | Inline text editing, highlight creation, or social sharing |
| **Capacities Daily Notes / Obsidian Gallery** | Date-keyed visual cards with distinct semantic color coding for Inbox vs. Permanent Resources and deep links back to the vault | `--inbox` vs. `--resources` color encoding matching Graph semantics _Source: DEC-AIC-0088 §Decision (decision, draft)_; `NoteLinksMoleculeComponent` for Obsidian + Graph jump | Freeform spatial canvas positioning (chronological timeline/grid scans much faster for daily notes) |

---

## 3. Information Architecture & User Flow

### Navigation Integration

Add a 4th top-level route and pill in `AppComponent.navItems` (`HeaderShellComponent`):

- `Graph` (`/`) — Vault link graph
- `Plans` (`/plans`) — Plans: goals and effort
- `Climb` (`/climb`) — Climb: seven learning steps
- **`Raw` (`/raw`)** — `title: 'Raw: handwritten daily notes'`

### Page Shell & Scan Order

Follow the exact full-height shell rhythm of `feat-plans` (`vault-plans-shell`) and `feat-climb` (`vault-climb-shell`) (`padding-top: 84px`, `height: 100vh`, `display: flex; flex-direction: column`) so switching tabs feels seamless:

1. **Top Control Bar (`.vault-raw-bar`)**:
   - **Left**: `SegmentedGroupMoleculeComponent` view filter — `All` (default), `Archived (N)`, `Pending (M)`.
   - **Middle**: Lightweight client-side search input (`placeholder="Filter by date, transcription, or filename…"` with `/` keyboard shortcut and clear `×` button).
   - **Right**: Compact `--mono` summary metric (`N notes · P pages`) + `--inbox` `StatusPillAtomComponent` (`M pending`) when `M > 0`.
2. **Workspace Body (`.vault-raw-workspace`)**:
   - **Overview Mode (no selection)**: Full-width scrollable canvas (`padding: 20px 24px 36px`, `max-width: 1480px`, `margin: 0 auto`):
     - **Section 1 — Pending in Inbox (`0.Inbox/`)**: Rendered at the top whenever `pending.length > 0` (and filter is `All` or `Pending`). Uses a horizontal scrollable strip (`All` mode) or responsive grid (`Pending` mode) with `--inbox` eyebrow accent and a compact read-only hint (`Run process-notes to transcribe & archive`). Omitted in `All` mode when `pending.length === 0` so archived notes start immediately at the top.
     - **Section 2 — Archived Handwritten Notes (`3.Resources/0.Raw/Handwritten/`)**: Reverse-chronological month groups (`December 2026`, `November 2026`, …) with uppercase muted month headings (`h2`, `12px`, `letter-spacing: 0.08em`, matching `feat-plans`) and a responsive CSS Grid (`repeat(auto-fill, minmax(220px, 1fr))`, `gap: 16px`).
   - **Inspector Mode (an archived note or pending image is selected)**:
     - **Desktop (`>= 1024px`)**: Master–Detail split (`grid-template-columns: minmax(280px, 340px) 1fr`).
       - **Left Rail**: Switches to a compact 1-column scrollable list (thumbnail `48x64` + date/filename + page count + 1-line snippet) so the user keeps timeline context and can step through notes with `↑`/`↓` while reading.
       - **Right Inspector Stage (`1fr`, minimum `540px`)**: Generous reading surface dedicated to the handwritten photo(s) + companion panel. Unlike `feat-plans`'s narrow `340px` text drawer, handwriting photos require the majority of viewport area to be legible.
     - **Tablet (`721px–1023px`) & Mobile (`<= 720px`)**: Inspector opens as a focused overlay sheet (`Esc` or `×` returns immediately to the exact scroll position in the gallery).

### Detailed Inspector Anatomy

1. **Inspector Header**:
   - `EyebrowAtomComponent` (`Archived · Handwritten` in `var(--resources)`, or `Pending · 0.Inbox` in `var(--inbox)`).
   - Title: `YYYY-MM-DD` in `--mono` (`18px`, `font-weight: 650`) + muted human weekday/date subtitle (`Saturday, Dec 26, 2026`), or filename in `--mono` for pending items.
   - Right actions: `StatusPillAtomComponent` (`3 pages` or `Pending`), `NoteLinksMoleculeComponent` (`variant="button"`, `obsidianLabel="Open note.md"`, `showGraph=false` for the raw `note.md`), and `Close (Esc)` `ButtonAtomComponent`.
2. **Inspector Body** (side-by-side `grid-template-columns: minmax(0, 1.45fr) minmax(300px, 1fr)` at `>= 1360px`; vertical stack below `1360px`):
   - **Photo Stage**:
     - Matte darkroom container (`background: var(--canvas)`, `border: 1px solid var(--line)`, `border-radius: 14px`) displaying the active page with `object-fit: contain` and `max-height: min(68vh, 720px)`.
     - **Read-only Zoom toggle**: Clicking the image or pressing `Z` / clicking a subtle `Fit` / `100%` toggle button in the stage corner switches between `contain` (fit-to-frame) and scrollable `100%` native width for inspecting dense handwriting (strictly read-only; no crop/rotate/edit).
     - **Multi-Page Navigation** (shown only when `pages.length > 1`):
       - Ordered thumbnail filmstrip (`p1`, `p2`, `p3`…, `44x58px` thumbnails with `1`, `2`, `3` index badges and `2px solid var(--accent)` active border) below the stage.
       - `PagerMoleculeComponent` (`← Prev` · `Page 1 / 3` · `Next →`) wired to `ArrowLeft` / `ArrowRight`.
   - **Companion Panel**:
     - **For Archived Notes**:
       - **Distilled Notes** (`SectionCardAtomComponent`, heading `"Distilled Notes"`): List of notes linked from `note.md`. Each item displays note title, subtle folder/type tag (`TagAtomComponent`), and `NoteLinksMoleculeComponent` (`variant="link"`, `showGraph=true`) so users can click **Show in graph** (`/?note=...`) or **Open in Obsidian** (`obsidian://`) identically to `feat-graph`, `feat-plans`, and `feat-climb`. Shows muted `"No distilled notes linked yet"` when empty.
       - **Transcription** (`SectionCardAtomComponent`, heading `"Transcription"`): Companion Markdown text rendered in `var(--serif)` (`15px / 1.65`, `max-width: 62ch`) for comfortable side-by-side comparison against the handwriting.
       - **Source Metadata**: Compact `--mono` footer listing folder path (`3.Resources/0.Raw/Handwritten/YYYY-MM-DD/`) and active page filename (`p1.jpg`).
     - **For Pending Inbox Images**:
       - **Read-Only Inbox Callout** (`SectionCardAtomComponent` with `--inbox` top accent border): Explains *"This photo is waiting in `0.Inbox/`. Run `process-notes` with your AI agent to transcribe, distill items into your vault, and archive it into `3.Resources/0.Raw/Handwritten/`."*
       - **Source Metadata**: Vault-relative path (`0.Inbox/<filename>`), file extension (`PNG` / `JPG` / `WEBP`), and file size/modified date if provided by the API.

---

## 4. Visual Craft, Typography & Token System

Reuse existing `apps/vault-view/src/styles.css` semantic tokens verbatim so dark and light themes maintain parity with zero new colliding hues _Source: DEC-AIC-0088 §Decision (decision, draft)_:

| Element | Token / Value | Rationale |
| :--- | :--- | :--- |
| **Pending Inbox Accent** | `var(--inbox)` (`#f472b6` dark / `#db2777` light) | Matches Graph `0.Inbox` node color; instant cross-view semantic recognition |
| **Archived Raw Accent** | `var(--resources)` (`#6d8cff` dark / `#4f6ef7` light) | Matches Graph `3.Resources` family |
| **Active Selection / Focus** | `var(--accent)` + `var(--accent-soft)` | Consistent with active nav pills, selected graph nodes, and `:focus-visible` |
| **Photo Darkroom Stage** | `var(--canvas)` (`#0b101b` dark / `#ffffff` light) + `1px solid var(--line)` | Frames white/cream photographed paper cleanly without harsh glare in dark mode |
| **Overlay Page-Count Badge** | `rgba(7, 10, 18, 0.78)` pill with `#eef2f8` text (`--mono`, `11px`, `font-weight: 600`) | Guarantees `>= 7:1` WCAG AAA contrast over bright white handwritten paper in both dark and light themes |
| **Dates, Counts & Paths** | `var(--mono)` with `font-variant-numeric: tabular-nums` | Crisp vertical alignment across cards, filmstrip indices, and month headers |
| **Companion Transcription** | `var(--serif)`, `15px/1.65`, `color: var(--text)`, `max-width: 62ch` | Warm editorial contrast against UI chrome; optimizes reading comfort |
| **Card Aspect Ratio** | `aspect-ratio: 3 / 4`, `object-fit: cover`, `object-position: top center` | Matches standard A5/Letter portrait notebook pages and keeps the top date/title visible |
| **Multi-Page Stack Cue** | Subtle CSS `::before` offset layer (`top: -4px; inset-inline: 8px; height: 4px; border-radius: 8px 8px 0 0; border: 1px solid var(--line-strong); border-bottom: 0`) | Pre-attentively distinguishes multi-page daily notes from single-page notes without clutter |

No new global CSS variables are required in `apps/vault-view/src/styles.css` (all colors compose from existing semantic tokens via `color-mix()`).

---

## 5. 7-State & Edge-Case Matrix

| State | Trigger / Condition | Visual & Behavioral Contract |
| :--- | :--- | :--- |
| **1. Loading** | Initial `GET /raw.json` or manual header Refresh | Control bar stays mounted; workspace renders `role="status"` `aria-busy="true"` muted loading bar + 6 static/subtle-pulse `3:4` skeleton cards (`var(--raised)`). Pulse animation disabled under `prefers-reduced-motion: reduce`. |
| **2. Empty Vault (No Handwritten Notes Yet)** | `archived.length === 0 && pending.length === 0` | Centered `GlassCardAtomComponent` (`max-width: 440px`) with minimalist notebook SVG icon, heading *"No handwritten notes yet"*, concise 2-step read-only guide (*"1. Drop `.png`, `.jpg`, or `.webp` photos of your daily notes into `0.Inbox/`. 2. Run `process-notes` with your agent to transcribe, distill, and archive them."*), and a **Refresh** `ButtonAtomComponent`. |
| **3. Pending-Only** | `archived.length === 0 && pending.length > 0` | **Pending in Inbox** section renders prominently at top with full photo cards + click-to-inspect read-only preview. Below it, a compact muted `SectionCardAtomComponent` states *"No archived handwritten notes yet — run `process-notes` to transcribe and archive your pending inbox photos."* |
| **4. Archived-Only** | `archived.length > 0 && pending.length === 0` | Month-grouped Archived gallery starts immediately at top (no empty pending banner wasting space in `All` mode). Selecting the `Pending (0)` filter tab shows a calm `"Inbox is clear — no unprocessed handwritten photos in 0.Inbox/"` message. |
| **5. Populated Multi-Page (+ Filtered-Empty)** | `archived.length > 0` (including multi-page notes) and `pending.length > 0` | Both sections render cleanly. Multi-page cards display the top stacked-paper edge + `N pages` badge; clicking opens the Master–Detail Inspector with filmstrip thumbnails, `PagerMoleculeComponent`, serif transcription, and `NoteLinksMoleculeComponent` distilled links. If the search input yields 0 matches, show an inline empty card with a one-click **Clear filter** button. |
| **6. Image Load Error / Broken Link / API Error** | `<img>` `(error)`, broken distilled note path, or `GET /raw.json` HTTP failure | **Image error**: Never show a broken browser icon; render a framed `--raised` dashed fallback tile with broken-image icon, filename in `--mono`, `"Image unavailable"`, and a per-image **Retry** button. Companion transcription and distilled links stay fully usable. **Broken distilled link**: `NoteLinksMoleculeComponent` surfaces its inline `role="status"` error without disrupting the view. **API error**: Inline error panel (`color: var(--wrong)`) with human-readable message and **Retry** button (matching `feat-climb`). |
| **7. Narrow / Responsive (`390x844` & `768x1024`) + Hover / Focus / Read-Only** | Viewport `<= 720px` / `<= 1023px`, keyboard focus, hover, reduced motion | **Mobile (`390x844`)**: `HeaderShellComponent` fits all 4 nav pills (`Graph`, `Plans`, `Climb`, `Raw`) + 3 utility icons with zero overflow (tighten `.nav .icon-btn` padding below `480px` and hide the 34px brand SVG below `420px`, building on `EVID-AIC-0001 §Result (evidence, active)`). Pending strip scrolls horizontally with `scroll-snap-type: x mandatory`; Archived gallery switches to 2 columns; Inspector opens as a full-viewport sheet (`Photo → Filmstrip/Pager → Distilled Links → Transcription`). **Hover/Focus**: Subtle card border lift (`--line-strong`), `:focus-visible` `2px solid var(--accent)`, `prefers-reduced-motion` disables transitions. |

---

## 6. Keyboard Navigation & Accessibility (WCAG 2.2 AA)

- **Landmarks & Semantics**:
  - `<section aria-labelledby="raw-pending-heading">` for Pending in Inbox and `<section aria-labelledby="raw-archived-heading">` for Archived Handwritten Notes.
  - Each gallery card is a native `<button type="button">` (not a clickable `<div>`) with `[attr.aria-pressed]="isSelected"` and descriptive `aria-label` (e.g., `"2026-12-26, 3 pages, 2 distilled notes"`).
  - Inspector uses `<aside aria-label="Handwritten note details" aria-live="polite">`.
  - Every `<img>` uses `loading="lazy"` in the gallery grid, `decoding="async"`, and meaningful `alt` text (`"Handwritten daily note 2026-12-26, page 2 of 3"` or `"Pending inbox photo IMG_1042.jpg"`).
- **Keyboard Shortcuts** (guarded by `isGlobalShortcut(ev)` from `@ai-coach/vault-view-util` so typing in the search box never triggers them):
  - `/` — Focus the search filter input.
  - `ArrowUp` / `ArrowDown` — Step to previous/next note when an item is selected.
  - `ArrowLeft` / `ArrowRight` — Step to previous/next page when a multi-page archived note is open in the Inspector.
  - `z` / `Z` — Toggle Fit / 100% zoom on the active photo stage.
  - `Escape` — Close the Inspector (or clear search if Inspector is closed and search is non-empty); returns focus cleanly to the originating card button. Must guard against `shell.present()` so exiting presentation mode does not simultaneously close the inspector.
- **Contrast & Motion**:
  - All text meets WCAG 2.2 AA (`>= 4.5:1` body/labels, `>= 3:1` UI borders/icons) in both dark and light themes; translucent photo badges use fixed dark scrim `#070a12` at `78%` opacity with `#eef2f8` ink.
  - Respect global `@media (prefers-reduced-motion: reduce)` from `apps/vault-view/src/styles.css`.

---

## 7. Angular Layered Component & Data-Access Breakdown (`DEC-AIC-0062` / `DEC-AIC-0063`)

All new frontend code strictly follows `DEC-AIC-0062` (`OnPush`, explicit `public`/`private` modifiers, separate `.css` files with zero inline styles, external `.html` over ~40 lines, ~250 LOC soft cap, lazy route, zero comments per `DEC-AIC-0011`) and the six-role component taxonomy in `DEC-AIC-0063` _Source: DEC-AIC-0062 §Decision (decision, draft)_, _Source: DEC-AIC-0063 §Decision (decision, draft)_.

### 7.1 App Shell (`apps/vault-view`)

- `apps/vault-view/src/app/app.routes.ts`: Add lazy-loaded `/raw` route importing `RawFeatureComponent` from `@ai-coach/vault-view-feat-raw`.
- `apps/vault-view/src/app/app.component.ts`: Add `{ label: 'Raw', route: '/raw', title: 'Raw: handwritten daily notes' }` to `navItems`.

### 7.2 Shared UI Library (`libs/vault-view/ui`, `type:ui`)

- **Reused as-is (zero `data-access` imports)**:
  - `HeaderShellComponent`, `SegmentedGroupMoleculeComponent`, `PagerMoleculeComponent`, `NoteLinksMoleculeComponent`, `SectionCardAtomComponent`, `StatusPillAtomComponent`, `EyebrowAtomComponent`, `ButtonAtomComponent`, `GlassCardAtomComponent`, `TagAtomComponent`.
- **Responsive update**:
  - `libs/vault-view/ui/src/lib/shell/header/header.component.css`: Add `@media (max-width: 480px)` / `@media (max-width: 420px)` polish so 4 nav tabs (`Graph`, `Plans`, `Climb`, `Raw`) + 3 action buttons fit cleanly at `390x844` with zero horizontal overflow.

### 7.3 Data Access (`libs/vault-view/data-access/src/lib/raw/`, `type:data-access`)

- `raw.dto.ts`: Frontend-owned DTOs (`RawViewDto` including `vaultName: string`, `RawHandwrittenNoteDto`, `RawPageDto`, `RawDistilledLinkDto`, `PendingInboxImageDto`).
- `raw.api.ts`: Injectable HTTP service calling loopback `GET /raw.json` and constructing encoded loopback image URLs (`GET /raw-image?path=...`).
- `raw.store.ts`: Feature-scoped signal store (`RawStore`) owning `loading`, `error`, `view`, `filterTab` (`'all' | 'archived' | 'pending'`), `searchQuery`, `selection` (`{ kind: 'archived'; date: string } | { kind: 'pending'; path: string } | null`), `pageIndex`, computed `monthGroups` (`{ monthKey: string; label: string; notes: RawHandwrittenNoteDto[] }[]`), computed `filteredPending`, and `refresh()` subscribed to `ShellStore.refreshCount()`.

### 7.4 New Feature Library (`libs/vault-view/feat-raw`, `scope:vault-view`, `architecture:layered`, `type:feat`)

Public barrel `src/index.ts` exports **only** `RawFeatureComponent` _Source: DEC-AIC-0063 §Decision (decision, draft)_:

| Role | Class & Selector | Path | Responsibility |
| :--- | :--- | :--- | :--- |
| **Feature** | `RawFeatureComponent` (`vault-raw-feature`) | `src/lib/raw.component.{ts,html,css}` | Route entry container; provides `RawStore`; wires control bar (`SegmentedGroup`, search, summary pills), keyboard shortcuts, loading/error/empty states, and coordinates gallery + inspector |
| **Composite** | `PendingInboxStripCompositeComponent` (`vault-pending-inbox-strip`) | `src/lib/composite/pending-inbox-strip/pending-inbox-strip.component.{ts,html,css}` | Pure `input()`/`output()` horizontal strip / grid of `0.Inbox/` pending photo cards with `--inbox` accent, error-safe thumbnails, and `(selected)` output |
| **Composite** | `ArchivedNotesGalleryCompositeComponent` (`vault-archived-notes-gallery`) | `src/lib/composite/archived-notes-gallery/archived-notes-gallery.component.{ts,html,css}` | Pure `input()`/`output()` month-grouped card grid (plus `[compact]="true"` vertical rail mode when inspector is open); renders 3:4 covers, multi-page stack cue, `N pages` badge, date, 2-line transcription excerpt, and distilled count |
| **Composite** | `RawNoteInspectorCompositeComponent` (`vault-raw-note-inspector`) | `src/lib/composite/raw-note-inspector/raw-note-inspector.component.{ts,html,css}` | Pure `input()`/`output()` detail stage for archived or pending items: darkroom photo stage with fit/100% zoom toggle and broken-image retry fallback, multi-page filmstrip + `PagerMoleculeComponent`, `NoteLinksMoleculeComponent` distilled links, `--serif` transcription, or read-only pending inbox callout |

---

## 8. Handoff Notes for `builder`

1. **Scaffold via Nx**: Use `nx-generate` / existing `libs/vault-view/feat-plans` configuration as the template for `libs/vault-view/feat-raw` (`scope:vault-view`, `architecture:layered`, `type:feat`) with `lint`, `typecheck`, and `test` targets (`DEC-AIC-0062`).
2. **Coordinate loopback image URLs with `libs/vault/adapter-view`**: `raw.api.ts` uses `GET /raw.json` and `GET /raw-image?path=...`, and `RawNoteInspectorCompositeComponent` appends a retry counter query param (e.g., `&retry=1`) when the user clicks **Retry** on a failed image.
3. **Verify zero-network tests**: Cover `RawStore` (grouping, filtering, page clamping, refresh) and all 7 UI states (loading, empty vault, pending-only, archived-only, populated multi-page, image load error fallback, and keyboard stepping) in Vitest without network calls.
4. **Run post-implementation visual check**: Once implemented, run `ui-audit` at `1440x900` (dark & light) and `390x844` (mobile) to verify 4-tab header fit, darkroom paper framing, multi-page filmstrip alignment, and zero console errors.
