---
name: root-readme
description: Author, refactor, or review the root README.md in the ai-performance-coach repository following the seven-section product front-door blueprint (DEC-AIC-0066, extending DEC-AIC-0060). Use when updating the root README.md, adding a major user-facing feature to the product pitch, or auditing README.md quality and Docusaurus landing-page compatibility. Do NOT use for package READMEs (apps/*/README.md or libs/*/*/README.md); use package-readme instead.
---

# Root README Standard

Write and review the repository's root `README.md` so it serves as a sharp, authentic, newcomer-friendly product front door, and keep it cleanly separated from `docs/guide/*`, `ARCHITECTURE.md`, and package READMEs.

Governed by [DEC-AIC-0066](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0066-standardize-the-root-readme-with-a-seven-section-product-front-door-blueprint-and-agent-skill.md) (extending [DEC-AIC-0060](../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md)).

## Root `README.md` vs. Other Documentation

Keep every kind of documentation in its single home:

| Document                                | Audience                                           | Role                                                                                                                                      |
| --------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Root `README.md`**                    | New users deciding whether to try `ai-coach`       | Product front door and story: what problem it solves, how it helps, how to see it in Docusaurus, minimal quick start, why it exists.      |
| **`docs/guide/*.md`**                   | Users installing and operating `ai-coach`          | Full setup prerequisites, Obsidian plugins, Ollama/Gemini setup, command & config references, privacy, troubleshooting, and glossary.     |
| **`ARCHITECTURE.md` & Package READMEs** | Contributors and AI agents working on the codebase | System map, boundaries, internal rules, file-level provenance (such as `Code from kb-template`), verified Nx targets, and governing ADRs. |
| **`CONTRIBUTING.md`**                   | Contributors                                       | Workspace commands, house rules, commit conventions, and documentation workflow.                                                          |
| **`reasonry/`**                         | Contributors and AI agents                         | Architectural decision records (`DEC-AIC-*`, `DEC-KI-*`) and open questions.                                                              |

Never duplicate full prerequisite tables, Obsidian plugin tables, CLI command catalogs, configuration settings, or internal source file paths in `README.md`. Link to `docs/guide/*` or `ARCHITECTURE.md` instead.

## 1. Gather Facts Before Writing

Never guess commands, links, or capabilities. Verify against the repository first:

1. **Verify CLI and npm commands**: check root `package.json` scripts (`npm run coach -- ...`) and `coach.config.example.json` so every quick-start command runs as written.
2. **Verify Docusaurus targets**: check `apps/docs/src/sources.mjs` and `docs/guide/*.md` so every guide link and anchor resolves cleanly.
3. **Check assets and badges**: confirm `docs/assets/banner.png`, `LICENSE`, and workflow badge URLs exist.
4. **Preserve single-home boundaries**: if a detail belongs in `docs/guide/setup.md` or `ARCHITECTURE.md`, confirm it is already documented there before trimming it from `README.md`.

## 2. The Seven-Section Blueprint

The root `README.md` must include all seven sections in this exact order:

### 1. Hero

- Open with the banner image (`docs/assets/banner.png`), single H1 (`# ai-coach`), badges (CI, Docs site, License), a **one-sentence bold value proposition**, and a prominent link to the [Docusaurus documentation site](https://push-based.github.io/ai-life-performance-coach/).
- Keep it crisp so a visitor understands what `ai-coach` is before scrolling.

### 2. What problem it solves & how

- Start with the **core thesis**: why we learn and take notes in the first place (to deliver real projects). Show how everything starts from one simple note (one crazy idea that can grow into a big project needing resources, books, and deep learning, like this repo), and name the pain points when ideas, reading, and daily tasks drift apart.
- Lead with **Plan** and explain **how `ai-coach` solves it** across its four user-facing pillars:
  - **Plan (from year to day)**: AI-agent planning skills that turn an idea into a project with workstreams, tasks, daily habits, reviews, and year → quarter → month → week → day goal cascades.
  - **Organize**: PARA structure (`0.Inbox` through `4.Archive`) linking every task, goal, and resource to its owner, and harvesting Intermediate Packets from finished workstreams.
  - **Learn**: the 7-step climb from raw sources (books, courses, papers) to concept notes you can teach, backed by offline sparring and an online judge.
  - **See**: the local browser vault view (plans and goal timelines, note graph, chapter reader, and the learning climb).
- Focus on user outcomes, not internal package names or exhaustive command tables.

### 3. See it in action (optional — in Docusaurus)

- Optional until dedicated Docusaurus visuals/demos are ready. When present, point readers to the Docusaurus walkthroughs and visual guides ([Your first session](../../../docs/guide/first-session.md), [The climb](../../../docs/guide/the-climb.md), [The vault view](../../../docs/guide/vault-view.md), [Planning and habits](../../../docs/guide/planning.md)) rather than bloating `README.md` with large tables or screenshots.
- Optionally include **one** short, concrete terminal sparring snippet (4–6 lines) to convey the feel of the tutor immediately.

### 4. How it all started

- Tell the **authentic origin story** in 1–2 short paragraphs: `ai-coach` grew out of reading many books and articles, talking with intelligent people, and listening to talks. Built at the beginning to channel a flood of crazy ideas, goals, and a huge appetite for learning new things into an organized sequence of tasks to grind through and complete, and open-sourced once it genuinely worked in daily practice.
- Pair it with the **core trust principles** (3 short bullets):
  - **One gatekeeper**: only the vault server reads or writes your vault.
  - **Preview first**: every change is shown before writing, and concurrent edits in Obsidian are never silently overwritten.
  - **Your notes stay home**: sparring runs offline; only questions and answers go to the online judge (link to [Privacy](../../../docs/guide/privacy.md)).

### 5. Quick start

- Give the **minimal copy-pasteable happy path** to install, build, configure, and run `ai-coach` against a copy of a vault:
  - One short note naming the prerequisites at a glance (Node.js 24+, Obsidian, Ollama with a Gemma model; optional Gemini key & AI coding agent) with a link to [Setup](../../../docs/guide/setup.md) for installation, model pulls, `.env`, and Obsidian plugins (`Tasks`, `Periodic Notes`).
  - A compact 4–5 line shell block (`npm install && npx nx run-many -t build`, `cp coach.config.example.json coach.config.json`, `init`, `due`, `view`).
- No multi-step prerequisite tables or plugin tables here. Those live in `docs/guide/setup.md`.

### 6. Where to go next

- A single compact navigation table (`I want to…` / `Read`) linking to `docs/guide/*`, `ARCHITECTURE.md`, `reasonry/README.md`, and `CONTRIBUTING.md`, noting that all pages are published on the Docusaurus site.

### 7. Credits, status & license

- Short credits stating that this project would not be possible without [Reasonry](https://github.com/push-based/reasonry), made by [Kirill](https://github.com/Karnaukhov-kh) from the PushBased team (do not mention `kb-template` or list internal `libs/` or `apps/` source file paths in `README.md`).
- One-sentence project status (used daily and actively evolving under the PushBased organization; do not call it a "personal project"; note that small local models make mistakes so a sparring verdict is a first opinion).
- MIT License link (`LICENSE`).

## 3. Writing & Docusaurus Rules

`apps/docs/src/sources.mjs` ingests the root `README.md` directly as the documentation site's home page (`slug: '/'`, `title: 'Getting started'`), and `apps/docs/docusaurus.config.mjs` fails the build on any broken link or anchor (`onBrokenLinks: 'throw'`, `onBrokenAnchors: 'throw'`, `onBrokenMarkdownLinks: 'throw'`).

Follow these rules:

- **Plain words, human voice**: use "you", short sentences, and active voice. Sound like a person sharing a tool that worked for them, not marketing fluff.
- **No em dashes**: never use `—` in `README.md`. Use a full stop, a comma, a colon or parentheses instead.
- **Scannable length**: aim for **~90–140 lines** (~2 screens max on GitHub). Keep at most **one** compact link table (`Where to go next`); avoid reference, prerequisite, or file-inventory tables.
- **Link, don't duplicate**: link domain terms to `docs/guide/glossary.md`, setup details to `docs/guide/setup.md`, and architectural/provenance details to `ARCHITECTURE.md` and `reasonry/README.md`.
- **Single H1 and clean H2s**: one `# ai-coach` heading at the top and standard `##` headings for the sections. Do not skip heading levels.
- **Root-relative links**: use links relative to the repository root (`docs/guide/setup.md`, `ARCHITECTURE.md`, `reasonry/README.md`, `CONTRIBUTING.md`, `LICENSE`).
- **Verify with Docusaurus**: run `npx nx build docs` after every edit to `README.md` and confirm zero broken links or anchors.

## 4. Template

````markdown
![<alt text>](docs/assets/banner.png)

# ai-coach

[![CI](...)](...) [![Docs](...)](...) [![License: MIT](...)](LICENSE)

**<One-sentence value proposition>.**

**📖 Full documentation & search: [push-based.github.io/ai-life-performance-coach](https://push-based.github.io/ai-life-performance-coach/)**

## The problem and how ai-coach solves it

<2–3 short sentences naming the real pain points: passive reading that fades, notes that pile up, goals disconnected from daily work.>

ai-coach works on your own [Obsidian](https://obsidian.md) vault in four ways:

- **Plan.** <AI-agent planning skills turning an idea into a project with workstreams, tasks, habits, and year → day goals.>
- **Organize.** <PARA + linked projects, workstreams, areas, Intermediate Packets.>
- **Learn.** <Raw sources → concept notes → 7-step climb with offline sparring and an online judge.>
- **See.** <Browser vault view: plans, graph, reader, climb.>

## See it in action

<1 short sparring snippet or concise pointer to the Docusaurus walkthroughs: [Your first session](docs/guide/first-session.md), [The climb](docs/guide/the-climb.md), [The vault view](docs/guide/vault-view.md), [Planning and habits](docs/guide/planning.md).>

## How it all started

<1–2 short paragraphs: born from reading many books and articles, talking with intelligent people, and listening to talks; built to turn crazy ideas, goals, and a huge appetite for learning into an organized sequence of tasks to grind through and complete, then open-sourced once it worked.>

- **One gatekeeper.** <Only the vault server reads or writes your vault.>
- **Preview first.** <Every write is previewed; concurrent Obsidian edits are never overwritten.>
- **Your notes stay home.** <Offline sparring; only Q&A goes to the judge. Link to [Privacy](docs/guide/privacy.md).>

## Quick start

You need [Node.js 24+](https://nodejs.org), an [Obsidian](https://obsidian.md) vault, and [Ollama](https://ollama.com) with a Gemma model (plus an optional Gemini API key and AI coding agent). Try it on a **copy** of your vault first:

```sh
npm install && npx nx run-many -t build
cp coach.config.example.json coach.config.json   # set vault and ollama.model
npm run coach -- init                            # preview & set up PARA folders
npm run coach -- due                             # see what to study today
npm run coach -- view                            # open your vault in the browser
```

See [Setup](docs/guide/setup.md) for Ollama model pulls, Gemini `.env` setup, Obsidian plugins (`Tasks`, `Periodic Notes`), and connecting your AI agent.

## Where to go next

| I want to… | Read |
| ---------- | ---- |
| ...        | ...  |

## Credits, status & license

<State that this project would not be possible without Reasonry, made by Kirill from the PushBased team.>

<One-sentence status (actively evolving; do not describe it as a personal project).>

[MIT](LICENSE) © 2026 push-based.
````

## 5. Review Checklist

Before finishing any edit to the root `README.md`, verify every box:

- [ ] Target is the root `README.md` (not a package README; use `package-readme` for `apps/*` and `libs/*/*`).
- [ ] Required sections are present in order: Hero → Problem & how → (optional: See it in action) → How it all started → Quick start → Where to go next → Credits, status & license.
- [ ] Opens with the problem it solves and user outcomes, not internal architecture or file paths.
- [ ] If "See it in action" is included, it links into the Docusaurus guides without bloating the README.
- [ ] "How it all started" captures the authentic personal origin story and the three trust guarantees.
- [ ] Quick start is a minimal copy-pasteable happy path with every command verified against `package.json`, delegating detailed setup/plugins to `docs/guide/setup.md`.
- [ ] No prerequisite, Obsidian plugin, CLI flag, or internal file-inventory tables inside `README.md` (at most the single compact "Where to go next" link table).
- [ ] No em dashes (`—`) anywhere in `README.md`.
- [ ] Length is scannable (~90–140 lines), written in plain words for a newcomer, linking terms to `docs/guide/glossary.md`.
- [ ] `npx nx build docs` passes with zero broken links or anchors.
