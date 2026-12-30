# PRD: Askesis Brand Positioning, S6 Logo, README Refresh & `brand-assets` Skill

- **Target Issue**: `#184`
- **Status**: `shaped`
- **Tier**: Tier 2 (Full Brownfield PRD)
- **Affected Packages**: `README.md`, `docs/assets/*`, `apps/docs/static/img/*`, `.agents/skills/repo/root-readme/`, `.agents/skills/repo/brand-assets/`, `.agents/skills.json`, `.claude/skills/`
- **Related ADRs**: `DEC-AIC-0060`, `DEC-AIC-0066`, `DEC-AIC-0068`, `DEC-AIC-0077`, `DEC-AIC-0080`, `DEC-AIC-0088`

## 1. Context & Problem Statement

As the repository renames to **Askesis** (#183) and expands into Expression (#182, #181), its public front door (`README.md`, `docs/assets/banner.png`, `docs/assets/icon.svg`, and Docusaurus home page ingested at `slug: '/'`) still reflects the earlier "AI life performance coach" framing (_Source: DEC-AIC-0066 §Decision_):

- `README.md` buries the sharpest developer wedge (*"Stop chatting with your docs"* — push-based, local-first AI inside Obsidian that never outsources synthesis) under generic life-coach copy and omits concrete visual proof (`vault-view` showcase and terminal sparring snippet).
- `docs/assets/icon.svg` packs an octagon, brain silhouette, 8 spokes, and 8 mini-shapes into `32×32`, blurring at favicon/avatar sizes.
- `docs/assets/banner.png` bakes 45 words of prose into a raster PNG and omits the **Express** pillar.
- There is no contributor skill governing visual asset creation, leaving future README visuals, Docusaurus diagrams, and `docs/blog/` headers vulnerable to visual drift.

**What must NOT break**:
- Single-home documentation boundaries (`README.md` vs. `docs/guide/*` vs. `docs/architecture.md` vs. `reasonry/`) stay intact (_Source: DEC-AIC-0060 §Decision_, _Source: DEC-AIC-0066 §Decision_).
- `apps/docs` ingests `README.md` cleanly at `slug: '/'` with zero broken links or anchors (`npx nx build docs`).
- Skill discovery remains synchronized across `.agents/skills.json` and `.claude/skills/` (`npm run agents:check`) (_Source: DEC-AIC-0077 §Decision_, _Source: DEC-AIC-0080 §Decision_).

## 2. Personas & Surface Boundaries

- **Primary personas**: First-time developers evaluating Askesis on GitHub / Docusaurus (5-second comprehension), and contributors / AI agents creating new README, docs, and blog visuals.
- **Touched surfaces**:
  - `docs/assets/` and `apps/docs/static/img/` — finalized **S6** vector logo (`icon.svg` / `favicon.svg`), Hero Banner (`banner.png` or dual SVGs), Social Preview (`social-preview.png`), and `vault-view` showcase screenshot.
  - `README.md` and `.agents/skills/repo/root-readme/SKILL.md` — updated positioning, four pillars (Plan & Habits, Master & Spar, Express, Vault Graph), "Why Askesis?" contrast, and concise visual proof.
  - `.agents/skills/repo/brand-assets/`, `.agents/skills.json`, and `.claude/skills/` — new contributor skill codifying the Askesis visual system.
- **Untouched boundaries**:
  - Runtime code, Nx package names, CLI binaries, and vault storage migration are handled in #183 (not this issue).
  - `vault-view` UI screens and Docusaurus layout/navigation stay untouched beyond logo/favicon/social-preview and the ingested `README.md`.

## 3. User Flow & Business Logic Delta

**Business logic delta**: Infrastructure / brand / contributor-workflow only — no vault or learning domain rule change.

**Step-by-step delta user flow**:
1. A visitor lands on the **Askesis** GitHub repository or Docusaurus home page (`slug: '/'`) and immediately sees the **S6** geometric mark (amber **Projects** on the left and teal **Habits** on the right gathered by the crisp white **Askesis `A`** piercing the solid crimson **Final Goal** sun), a clean Hero Banner with zero baked paragraphs, a 5-second hook (*"Stop chatting with your docs"*), a crisp contrast against pull-based AI, a terminal sparring proof, and a real `vault-view` showcase.
2. When a contributor or AI agent needs a new README diagram, Docusaurus graphic, social preview, or blog post cover (`docs/blog/`), they invoke `.agents/skills/repo/brand-assets/`, which enforces locked PushBased + `DEC-AIC-0088` palette tokens, deterministic SVG/HTML rendering for diagrams/UI, locked prompt DNA + negative prompts for editorial illustrations, and a visual verification gate.

## 4. Functional Requirements (`FR-NNN`)

- **FR-001** (`Change: new`): **Askesis S6 Vector Logo (`docs/assets/icon.svg`, `apps/docs/static/img/favicon.svg`)** — Ship the finalized **S6** pure-SVG logo mark (solid crimson `#ff003c` Final Goal sun pierced by the crisp white `#f8fafc` Askesis `A`, flanked by twin gathering branches with `#fb923c` amber Projects on the left and `#2dd4bf` teal Habits on the right, matching _Source: DEC-AIC-0088 §Decision (decision, draft)_), verified crisp at 16px, 32px, and 512px on dark and light backgrounds.
  - _Socratic challenge outcome_: **Keep as-is** — pure SVG guarantees zero blur at favicon sizes and exact semantic alignment with `vault-view`.
- **FR-002** (`Change: modified`): **Hero Banner & Social Preview (`docs/assets/banner.png`, `docs/assets/social-preview.png`, `apps/docs/static/img/social-preview.png`)** — Replace the wordy `ai-life-performance-coach` banner with a clean Askesis Hero Banner (S6 mark + `askesis` wordmark + *"Stop chatting with your docs. Plan, master offline, and ship your ideas."* + 4 pillars: Plan & Habits, Master & Spar, Express, Vault Graph + terminal sparring proof) and matching `1280×640` Social Preview, with zero baked paragraph prose.
  - _Socratic challenge outcome_: **Keep as-is** — removing prose paragraphs from raster images prevents drift and improves mobile readability.
- **FR-003** (`Change: modified`): **Root `README.md` Positioning Refresh & `root-readme` Skill Update** — Reposition `README.md` and `.agents/skills/repo/root-readme/SKILL.md` around Askesis's push-based AI wedge (Fluency Illusion vs. Askesis), elevate **Express** as a first-class pillar, and add concise visual proof (`vault-view` showcase + short terminal sparring snippet) while maintaining scannable length (~90–140 lines), single-home docs rules (_Source: DEC-AIC-0060 §Decision_, _Source: DEC-AIC-0066 §Decision_), Docusaurus `slug: '/'` compatibility, and zero em dashes.
  - _Socratic challenge outcome_: **Keep as-is** — updating `root-readme` alongside `README.md` prevents future edits from reverting to the old `ai-coach` framing.
- **FR-004** (`Change: new`): **`brand-assets` Contributor Skill (`.agents/skills/repo/brand-assets/`)** — Add and register a contributor skill (wired into `.agents/skills.json` and `.claude/skills/`, _Source: DEC-AIC-0077 §Decision_, _Source: DEC-AIC-0080 §Decision_) defining the two-lane asset system (Lane A: deterministic SVG/HTML-to-PNG for logos, banners, diagrams, and UI frames using locked PushBased + `DEC-AIC-0088` tokens; Lane B: AI editorial illustrations with locked prompt DNA, strict negative prompts, and aspect ratio contracts) plus a visual verification gate.
  - _Socratic challenge outcome_: **Keep as-is** — codifying the two-lane system keeps all future README, docs, and blog imagery cohesive.
- **FR-005** (`Change: preserved`): **Preserved Docusaurus build, single-home docs boundaries, and zero git bloat** — `npx nx build docs`, `npm run agents:check`, `npm run kb:check`, and all `docs/guide/*` pages remain valid with zero broken links or anchors, and scratch/temporary exploration assets are never committed to git.
  - _Socratic challenge outcome_: **Keep as-is** — protects documentation integrity and keeps git history clean.

## 5. User Stories & Acceptance Criteria (`US-NN`)

- [ ] **US-01** (`FR-001`): **Given** the finalized S6 SVG logo installed at `docs/assets/icon.svg` and `apps/docs/static/img/favicon.svg`, **When** rendered at 16px, 32px, and 512px on dark and light backgrounds, **Then** the crimson Goal sun, white `A`, amber Projects, and teal Habits remain crisp and recognizable.
- [ ] **US-02** (`FR-002`): **Given** the updated Hero Banner and `1280×640` Social Preview, **When** viewed on GitHub README and OG card previews, **Then** the S6 mark, `askesis` wordmark, short tagline, 4 pillars (including Express), and terminal sparring proof display cleanly with zero baked paragraphs.
- [ ] **US-03** (`FR-003`): **Given** the refreshed `README.md` and updated `root-readme` skill, **When** `npx nx build docs` runs, **Then** Docusaurus builds with zero broken links/anchors, `README.md` stays scannable (~90–140 lines) with zero em dashes, and clearly contrasts push-based Askesis against "chat with your docs".
- [ ] **US-04** (`FR-004`): **Given** `.agents/skills/repo/brand-assets/` registered in `.agents/skills.json` and `.claude/skills/`, **When** `npm run agents:check` runs and an agent invokes the skill, **Then** agent sync checks pass and the skill provides locked palette tokens, Lane A/B rules, negative prompts, and visual verification steps.
- [ ] **US-05** (`FR-005`): **Given** the full repository after these updates, **When** `npx nx build docs`, `npm run agents:check`, and `npm run kb:check` run, **Then** all checks pass with zero regressions and zero stray temporary assets committed.

## 6. Success Criteria

- **Primary**: A first-time visitor understands what Askesis does and why it beats "chat with your docs" within 5 seconds on GitHub and Docusaurus, backed by the S6 logo, clean Hero Banner, terminal proof, and `vault-view` showcase; contributors can generate visually consistent future assets using `.agents/skills/repo/brand-assets/`.
- **Secondary**: The S6 favicon is unmistakably legible at 16×16 and 32×32 in both dark and light browser tabs, and the `brand-assets` skill is discoverable via `.agents/skills.json` and `.claude/skills/`.
- **Guardrail**: `npx nx build docs`, `npm run agents:check`, and `npm run kb:check` pass with zero errors or warnings, and no single-home documentation rules (`DEC-AIC-0060`, `DEC-AIC-0066`) are broken.

## 7. Constraints & Non-Functional Requirements

- **Docusaurus ingestion**: `apps/docs` ingests `README.md` at `slug: '/'` with strict broken-link and anchor checks (`npx nx build docs` must pass).
- **Skill registration**: `.agents/skills/repo/brand-assets/` must register cleanly in `.agents/skills.json` and `.claude/skills/` and pass `npm run agents:check` (_Source: DEC-AIC-0077 §Decision_, _Source: DEC-AIC-0080 §Decision_).
- **Visual tokens & legibility**: All brand assets follow the PushBased dark canvas (`#132226 → #121629 → #221036`), PushBased crimson (`#ff003c`), and `DEC-AIC-0088` semantic colors (`#fb923c` Projects, `#2dd4bf` Habits) (_Source: DEC-AIC-0088 §Decision (decision, draft)_).

## 8. Non-Goals

- **Functional non-goals**:
  - Executing the code, package, CLI, and vault storage rename itself (covered in #183).
  - Redesigning `vault-view` UI screens or Docusaurus site navigation beyond logo/favicon/social-preview and the ingested `README.md`.
  - Building a runtime CLI command or web app for image generation (`brand-assets` is a contributor skill).
- **Non-functional non-goals**:
  - Committing scratch exploration contact sheets or unoptimized raw screenshots to git.

## 9. Open Questions

- [x] Should the Hero Banner ship as dual light/dark `<picture>` SVGs (`hero-dark.svg` / `hero-light.svg`) or a single dark-mode PNG/SVG matching the current PushBased dark card aesthetic? — _Resolved: Single PushBased dark card PNG (`docs/assets/banner.png`) + matching `1280×640` `social-preview.png`._
- [x] Should this issue execute immediately after #183 (full `askesis` rename) or be merged as part of the #183 release milestone so `README.md` commands (`askesis ...`) match the live CLI? — _Resolved: Executed immediately after #183 (PR #185 merged to `main`)._
