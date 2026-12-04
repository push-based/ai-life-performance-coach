![ai-life-performance-coach by PushBased: Set goals across your projects, areas, and habits. Break them into workstreams of deliverable tasks to plan your years, quarters, months, weeks, and days, then turn completed workstreams into Intermediate Packets to help create new ones. Bring books, articles, and papers, then synthesize them to learn deeply and achieve mastery.](docs/assets/banner.png)

# ai-coach

[![CI](https://github.com/push-based/ai-life-performance-coach/actions/workflows/ci.yml/badge.svg)](https://github.com/push-based/ai-life-performance-coach/actions/workflows/ci.yml)
[![Docs](https://img.shields.io/badge/docs-site-2f6f5e)](https://push-based.github.io/ai-life-performance-coach/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Organize your notes, learn what you read until you can teach it, and plan your days, all inside one Obsidian vault.**

**📖 Full documentation & search: [push-based.github.io/ai-life-performance-coach](https://push-based.github.io/ai-life-performance-coach/)**

## The problem and how ai-coach solves it

Most of us read books, save articles, take notes, and write to-do lists. Yet a month later we can barely explain what we read, our notes sit disconnected in folders, and our daily tasks drift away from our real goals.

`ai-coach` works directly on your own [Obsidian](https://obsidian.md) vault (plain Markdown files) to close that gap in four ways:

- **Organize.** Keeps your vault structured in [PARA](docs/guide/glossary.md#para) (`0.Inbox` through `4.Archive`) where every task, goal, and idea links back to the project, workstream, area, or source it belongs to. It also turns finished workstreams into reusable [Intermediate Packets](docs/guide/glossary.md#intermediate-packet).
- **Learn.** Turns PDFs of books, courses, and papers into chapter notes, distills your marks into [concept notes](docs/guide/glossary.md#concept-note) in your own words, and walks each idea through a seven-step [climb](docs/guide/the-climb.md) from _Read_ to _Teach_. A demanding offline tutor spars with you without giving away the answer, and an online judge checks your explanations for gaps.
- **See.** Opens your vault locally in the browser ([vault view](docs/guide/vault-view.md)) with an interactive note graph, chapter reader, goal/plan timelines, and your learning climb.
- **Plan.** Connects to AI coding agents (Claude Code, Codex, Cursor, Gemini CLI, OpenCode) through [planning skills](.agents/skills/README.md) so your year, quarter, month, week, and day goals chain upward alongside tasks and daily habits.

## See it in action

Here is what an offline sparring exchange feels like when `ai-coach` pushes back on a vague answer:

```text
coach> Explain, as if to a newcomer, why a note is distilled in layers rather than all at once.
you> You bold what matters on the first pass, then highlight the best of the bold.
coach> You said "the best of the bold". What makes one bolded sentence better than
       another when you come back to the note months later?
```

Explore full walkthroughs and visuals on the [Docusaurus documentation site](https://push-based.github.io/ai-life-performance-coach/):

- [Your first session](docs/guide/first-session.md): take one book through the full loop from PDF to judged concept note.
- [The climb](docs/guide/the-climb.md): all seven steps from reading to teaching, with spaced reviews.
- [The vault view](docs/guide/vault-view.md): the note graph, chapter reader, plans timeline, and climb board in your browser.
- [Planning and habits](docs/guide/planning.md): goal cascades, workstreams, daily habits, and period reviews with an AI agent.

## Quick start

You need [Node.js 24+](https://nodejs.org), an [Obsidian](https://obsidian.md) vault, and [Ollama](https://ollama.com) with a [Gemma](https://ai.google.dev/gemma) model (plus an optional [Gemini API key](https://aistudio.google.com/apikey) for the judge and an AI coding agent for planning). Try it on a **copy** of your vault first:

```sh
npm install && npx nx run-many -t build
cp coach.config.example.json coach.config.json   # set vault and ollama.model
npm run coach -- init                            # preview and set up the PARA folders
npm run coach -- due                             # see what to study today
npm run coach -- view                            # open your vault in the browser
```

See [Setup](docs/guide/setup.md) for Ollama model pulls, Gemini `.env` configuration, Obsidian plugins (`Tasks`, `Periodic Notes`), and connecting your AI agent.

## Why it exists & safe by design

`ai-coach` grew out of reading many books and articles, talking with intelligent people, and listening to talks on learning, knowledge management, and personal effectiveness. I built it originally to help myself turn what I read into lasting understanding and keep my work and life aligned. Once it genuinely worked in daily practice, I decided to open-source it.

It is built around three non-negotiable guarantees:

- **One gatekeeper.** Only the [vault server](docs/guide/glossary.md#vault-server) reads or writes your vault. The CLI, the browser view, and your AI agent all go through it.
- **Preview first.** Every change is shown before it is written, and nothing is saved until you confirm. A note you edited in Obsidian in the meantime is never silently overwritten.
- **Your notes stay home.** Sparring runs offline on your machine. Only questions and your answers go to the online judge, never your notes. See [Privacy](docs/guide/privacy.md) for the exact boundaries.

## Where to go next

| I want to…                     | Read                                                                              |
| ------------------------------ | --------------------------------------------------------------------------------- |
| Install and connect everything | [Setup](docs/guide/setup.md)                                                      |
| Try the loop on a real book    | [Your first session](docs/guide/first-session.md)                                 |
| Go from familiar to mastered   | [The climb](docs/guide/the-climb.md)                                              |
| Plan my week and keep habits   | [Planning and habits](docs/guide/planning.md)                                     |
| See my vault in the browser    | [The vault view](docs/guide/vault-view.md)                                        |
| Look up a command or a setting | [Commands](docs/guide/commands.md) · [Configuration](docs/guide/configuration.md) |
| Pick how the coach pushes me   | [Coaching styles](docs/guide/coaching-styles.md)                                  |
| Know what leaves my machine    | [Privacy](docs/guide/privacy.md)                                                  |
| Fix an error                   | [Troubleshooting](docs/guide/troubleshooting.md)                                  |
| Understand a term              | [Glossary](docs/guide/glossary.md)                                                |
| See how it's built, and why    | [Architecture](ARCHITECTURE.md) · [Decisions](reasonry/README.md)                 |
| Change the code                | [Contributing](CONTRIBUTING.md)                                                   |

All of these pages are built from Markdown in this repository and published to the [documentation site](https://push-based.github.io/ai-life-performance-coach/).

## Credits, status & license

Kudos to [Kirill](https://github.com/Karnaukhov-kh), who wrote `kb-template` (now publicly released as [Reasonry](https://github.com/push-based/reasonry)). The vault server grew out of `kb-template` (see [Code from kb-template](ARCHITECTURE.md#code-from-kb-template) for provenance), and Reasonry (`@push-based/reasonry`) powers this project's [decision records](reasonry/README.md).

`ai-coach` is a personal project, used daily and still evolving. Small local models make mistakes, so treat a sparring verdict as a first opinion. That is what the judge is for.

[MIT](LICENSE) © 2026 push-based.
