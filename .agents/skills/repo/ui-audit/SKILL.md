---
name: ui-audit
description: Run a contract-first UI/UX audit of an existing rendered view in apps/vault-view or apps/docs, producing 3 to 5 prioritized contract charges with a 7-state matrix and Chrome DevTools screenshot gate before visual edits. Use when the user says "audit this UI", "run ui-audit on vault-view", "review this screen's UX", "check visual craft and states", or wants a structured UI critique before changing styles or components.
---

# UI Audit

Audit a live rendered view in `apps/vault-view` or `apps/docs` into 3–5 concrete, contract-first remediation charges before any visual code is edited.

## Scope & Boundaries

- **Target surfaces**: Rendered screens in `apps/vault-view` or `apps/docs`.
- **Write scope**: You may write **only** audit specs/reports under `reasonry/output/documents/` (when requested) and reusable findings as `EVID-AIC-*` via `reasonry-keeper`. Capture screenshots strictly to `/tmp/ui-audit/` (never commit screenshots into the repository).
- **No app source edits**: Never edit application code under `apps/` or `libs/`. Hand off the prioritized charges to `builder` for implementation.
- **No `life-vault` access**: Never read or access the user's private Obsidian vault.

## Core Rules

1. **Screenshot gate before judging.** Inspect the live rendered view with Chrome DevTools MCP (`navigate_page`, `take_screenshot`, `take_snapshot`, `resize_page`, `list_console_messages`, `list_network_requests`) before writing charges. Never audit a view from source code alone when a local dev server is reachable; if the surface is not running, ask the user to start it (`npx nx serve vault-view` or `npx nx serve docs`) and report the exact URL needed.
2. **Contract-first, not pixel-polishing.** Anchor every charge in a violated contract: design token discipline, shared `ui` component boundary (`DEC-AIC-0062`), information hierarchy, accessibility/focus order, or missing state handling.
3. **Cap at 3–5 prioritized charges.** Consolidate related visual symptoms into 3–5 high-leverage charges ordered by user impact so `builder` receives a focused, actionable brief instead of a 40-item nitpick list.
4. **Always complete the 7-state matrix.** Explicitly verify all 7 states for the audited view and mark any untested state as `Not observed (needs verification)`.

## Audit Workflow

1. **Inspect Live Surface (Screenshot Gate)**:
   - Open or select the target URL via Chrome DevTools MCP.
   - Capture desktop (e.g., `1440x900`) and narrow/mobile (e.g., `390x844`) screenshots to `/tmp/ui-audit/<slug>-<viewport>.png`.
   - Check `list_console_messages` and `list_network_requests` for runtime errors, failed assets, or layout-breaking warnings.
   - Inspect DOM/accessibility tree (`take_snapshot`) and keyboard focus order (`press_key` `Tab`).
2. **Inspect Contracts in Code (Read-Only)**:
   - Read the view's component/template/CSS files and shared tokens.
   - For `apps/vault-view`, check compliance with `DEC-AIC-0062` (pure `ui` components, separate `.css` files, no inline styles, semantic tokens).
3. **Evaluate the 7-State Matrix**:
   Score each state as `Pass`, `Weak`, `Missing`, or `Not observed`:
   - `Default` (populated happy path)
   - `Loading` (async fetch / skeleton / spinner without layout shift)
   - `Empty` (zero items / first-run guidance)
   - `Error` (recoverable failure message and retry path)
   - `Hover / Focus` (visible keyboard focus ring, clear interactive affordance)
   - `Disabled / Read-only` (clear non-interactive cue and contrast)
   - `Narrow / Responsive` (no horizontal overflow, legible tap targets and hierarchy)
4. **Distill 3–5 Contract Charges**:
   For each charge provide:
   - **Charge title & priority** (`P0` / `P1` / `P2`)
   - **Contract violated** (token, component boundary, state, a11y, or hierarchy)
   - **Observed evidence** (exact DOM/CSS path + `/tmp/ui-audit/...` screenshot path)
   - **Target contract** (what `done` looks like for `builder`, with acceptance verification)
5. **Handoff**:
   - Present the screenshot paths, 7-state matrix, and 3–5 charges.
   - Offer to save the audit to `reasonry/output/documents/design/<slug>-audit.md` (if requested) and hand off implementation to `builder`.
