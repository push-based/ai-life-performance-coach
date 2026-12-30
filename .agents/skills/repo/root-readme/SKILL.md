---
name: root-readme
description: Author, refactor, or review the root README.md in the askesis repository following the seven-section product front-door blueprint (DEC-AIC-0066, extending DEC-AIC-0060). Use when updating the root README.md, adding a major user-facing feature to the product pitch, or auditing README.md quality and Docusaurus landing-page compatibility. Do NOT use for package READMEs (apps/*/README.md or libs/*/*/README.md); use package-readme instead.
---

# Root README Standard

Write and review the repository's root `README.md` so it serves as a sharp, authentic, newcomer-friendly product front door, and keep it cleanly separated from `docs/guide/*`, `docs/architecture.md`, and package READMEs.

Governed by [DEC-AIC-0066](../../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0066-standardize-the-root-readme-with-a-seven-section-product-front-door-blueprint-and-agent-skill.md) (extending [DEC-AIC-0060](../../../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md)).

## Root `README.md` vs. Other Documentation

Keep every kind of documentation in its single home:

| Document                                     | Audience                                           | Role                                                                                                                                      |
| -------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Root `README.md`**                         | New users deciding whether to try `askesis`        | Product front door and story: what problem it solves, how it helps, how to see it in Docusaurus, minimal quick start, why it exists.      |
| **`docs/guide/*.md`**                        | Users installing and operating `askesis`           | Full setup prerequisites, Obsidian plugins, Ollama/Gemini setup, command & config references, privacy, troubleshooting, and glossary.     |
| **`docs/architecture.md` & Package READMEs** | Contributors and AI agents working on the codebase | System map, boundaries, internal rules, file-level provenance (such as `Code from kb-template`), verified Nx targets, and governing ADRs. |
| **`CONTRIBUTING.md`**                        | Contributors                                       | Workspace commands, house rules, commit conventions, and documentation workflow.                                                          |
| **`reasonry/`**                              | Contributors and AI agents                         | Architectural decision records (`DEC-AIC-*`, `DEC-KI-*`) and open questions.                                                              |

Never duplicate full prerequisite tables, Obsidian plugin tables, CLI command catalogs, configuration settings, or internal source file paths in `README.md`. Link to `docs/guide/*` or `docs/architecture.md` instead.

## 1. Gather Facts Before Writing

Never guess commands, links, or capabilities. Verify against the repository first:

1. **Verify CLI and npm commands**: check root `package.json` scripts (`npm run askesis -- ...`) and `docs/examples/coach.config.example.json` so every quick-start command runs as written.
2. **Verify Docusaurus targets**: check `apps/docs/src/sources.mjs` and `docs/guide/*.md` so every guide link and anchor resolves cleanly.
3. **Check assets and badges**: confirm `docs/assets/banner.png`, `LICENSE`, and workflow badge URLs exist.
4. **Preserve single-home boundaries**: if a detail belongs in `docs/guide/setup.md` or `docs/architecture.md`, confirm it is already documented there before trimming it from `README.md`.

## 2. The Seven-Section Blueprint

The root `README.md` must include all seven sections in this exact order:

### 1. Hero

- Open with the clean Askesis Hero Banner (`docs/assets/banner.png`, governed by the `brand-assets` skill), single H1 (`# Askesis`), badges (CI, Docs site, License), a **one-sentence bold value proposition** capturing the full loop (_"Turn ideas into plans, sources into mastery, and knowledge into shipped work, local-first inside your Obsidian vault."_), and a prominent link to the [Docusaurus documentation site](https://push-based.github.io/askesis/).
- Keep it crisp so a visitor understands what Askesis is and why it beats pull-based AI within 5 seconds.

### 2. What problem it solves & how

- Lead with the **Fluency Illusion vs. Askesis** contrast: explain why pull-based "chat with your docs" tools create the illusion of understanding while notes pile up and goals drift, and how push-based **Askesis** (_askēsis_, deliberate mental training) never outsources synthesis.
- Explain **how Askesis solves it** across its user-facing pillars:
  - **Plan & Habits (from year to day)**: AI-agent planning skills and local private mode turning an idea into a project with workstreams, tasks, daily habits, reviews, and year -> quarter -> month -> week -> day goal cascades.
  - **Organize**: PARA structure (`0.Inbox/` through `4.Archive/`, `Plans/`, `Askesis/`) linking every task, goal, and resource to its owner, and harvesting Intermediate Packets from finished workstreams.
  - **Learn & Spar**: raw sources (books, courses, papers, handwritten notes) -> concept notes -> the 7-step climb backed by offline Gemma sparring and an online blind judge.
  - **Express**: turn grounded vault concepts and distilled sources into blog posts, articles, and talks in your own voice.
  - **See**: the local browser vault view (semantic graph, plans and goal timelines, chapter reader, raw inbox, and the learning climb).
- Focus on user outcomes, not internal package names or exhaustive command tables.

### 3. See it in action

- Include **one** short, concrete terminal sparring snippet (4-6 lines) to convey the feel of push-based offline sparring immediately, plus the `vault-view` showcase image (`docs/assets/vault-view-showcase.png`, governed by `brand-assets`).
- Point readers to the Docusaurus walkthroughs ([Your first session](../../../../docs/guide/first-session.md), [The climb](../../../../docs/guide/the-climb.md), [The vault view](../../../../docs/guide/vault-view.md), [Planning and habits](../../../../docs/guide/planning.md)) rather than bloating `README.md` with large tables or extra screenshots.

### 4. How it all started

- Tell the **authentic origin story** in 1–2 short paragraphs: `askesis` grew out of reading many books and articles, talking with intelligent people, and listening to talks. Built at the beginning to channel a flood of crazy ideas, goals, and a huge appetite for learning new things into an organized sequence of tasks to grind through and complete, and open-sourced once it genuinely worked in daily practice.
- Pair it with the **core trust principles** (2 short bullets):
  - **One gatekeeper**: only the vault server reads or writes your vault.
  - **Preview first**: every change is shown before writing, and concurrent edits in Obsidian are never silently overwritten.

### 5. Quick start

- Give the **minimal copy-pasteable happy path** to install, build, configure, and run `askesis` against a copy of a vault:
  - One short note naming the prerequisites at a glance (Node.js 24+, Obsidian, Ollama with a Gemma model; optional Gemini key & AI coding agent) with a link to [Setup](../../../../docs/guide/setup.md) for installation, model pulls, `.env`, and Obsidian plugins (`Tasks`, `Periodic Notes`).
  - A compact 4–5 line shell block (`npm install && npx nx run-many -t build`, `cp docs/examples/coach.config.example.json askesis.config.json`, `init`, `due`, `view`).
- No multi-step prerequisite tables or plugin tables here. Those live in `docs/guide/setup.md`.

### 6. Where to go next

- A single compact navigation table (`I want to…` / `Read`) linking to `docs/guide/*`, `docs/architecture.md`, `reasonry/README.md`, and `CONTRIBUTING.md`, noting that all pages are published on the Docusaurus site.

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
- **Link, don't duplicate**: link domain terms to `docs/guide/glossary.md`, setup details to `docs/guide/setup.md`, and architectural/provenance details to `docs/architecture.md` and `reasonry/README.md`.
- **Single H1 and clean H2s**: one `# Askesis` heading at the top and standard `##` headings for the sections. Do not skip heading levels.
- **Root-relative links**: use links relative to the repository root (`docs/guide/setup.md`, `docs/architecture.md`, `reasonry/README.md`, `CONTRIBUTING.md`, `LICENSE`).
- **Verify with Docusaurus**: run `npx nx build docs` after every edit to `README.md` and confirm zero broken links or anchors.

## 4. Template

````markdown
![<alt text>](docs/assets/banner.png)

# Askesis

[![CI](...)](...) [![Docs](...)](...) [![License: MIT](...)](LICENSE)

**<One-sentence value proposition>.**

**📖 Full documentation & search: [push-based.github.io/askesis](https://push-based.github.io/askesis/)**

## The problem and how Askesis solves it

<2–3 short sentences naming the real pain points: passive reading that fades, notes that pile up, goals disconnected from daily work.>

Askesis works on your own [Obsidian](https://obsidian.md) vault in four ways:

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

## Quick start

You need [Node.js 24+](https://nodejs.org), an [Obsidian](https://obsidian.md) vault, and [Ollama](https://ollama.com) with a Gemma model (plus an optional Gemini API key and AI coding agent). Try it on a **copy** of your vault first:

```sh
npm install && npx nx run-many -t build
cp docs/examples/coach.config.example.json askesis.config.json   # set vault and ollama.model
npm run askesis -- init                            # preview & set up PARA folders
npm run askesis -- due                             # see what to study today
npm run askesis -- view                            # open your vault in the browser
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
- [ ] "How it all started" captures the authentic personal origin story and the two trust guarantees.
- [ ] Quick start is a minimal copy-pasteable happy path with every command verified against `package.json`, delegating detailed setup/plugins to `docs/guide/setup.md`.
- [ ] No prerequisite, Obsidian plugin, CLI flag, or internal file-inventory tables inside `README.md` (at most the single compact "Where to go next" link table).
- [ ] No em dashes (`—`) anywhere in `README.md`.
- [ ] Length is scannable (~90–140 lines), written in plain words for a newcomer, linking terms to `docs/guide/glossary.md`.
- [ ] `npx nx build docs` passes with zero broken links or anchors.
