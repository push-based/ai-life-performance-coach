![ai-life-performance-coach by PushBased: Set goals across your projects, areas, and habits. Break them into workstreams of deliverable tasks to plan your years, quarters, months, weeks, and days, then turn completed workstreams into Intermediate Packets to help create new ones. Bring books, articles, and papers, then synthesize them to learn deeply and achieve mastery.](docs/assets/banner.png)

# ai-coach

[![CI](https://github.com/push-based/ai-life-performance-coach/actions/workflows/ci.yml/badge.svg)](https://github.com/push-based/ai-life-performance-coach/actions/workflows/ci.yml)
[![Docs](https://img.shields.io/badge/docs-site-2f6f5e)](https://push-based.github.io/ai-life-performance-coach/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Turn one note into a delivered project: plan your year down to your day, organize the resources it takes, and master what you read, all inside one Obsidian vault.**

**📖 Full documentation & search: [push-based.github.io/ai-life-performance-coach](https://push-based.github.io/ai-life-performance-coach/)**

## The problem and how ai-coach solves it

Why do we even take notes and learn? To deliver real projects. Everything starts with one crazy idea, a dream that comes into your mind while you walk, listen to music, or whenever your subconscious gets a moment to bring it to you. If you never write it down, it gets lost or caught by someone else. So you write it in a note, and that is where everything starts.

One note becomes a habit or grows into a huge project that demands resources, books, and deep learning (just like this repository). Yet without a system, ideas get buried in folders, books fade a month after you read them, and daily to-do lists drift away from the projects that matter. You need a system that helps you make it happen. That is what `ai-coach` is made for: bringing your craziest projects and dreams to life.

`ai-coach` works directly on your own [Obsidian](https://obsidian.md) vault (plain Markdown files) to carry an idea from first note to shipped project:

- **Plan (from year to day).** Connects to your AI coding agent through [planning skills](.agents/skills/README.md) so you can turn an idea into a project, split it into workstreams and tasks, and cascade goals from your year, quarter, and month down to your week and day alongside daily habits and period reviews.
- **Organize.** Keeps every note in [PARA](docs/guide/glossary.md#para) plus the folders managed by the vault server, so one quick inbox note can grow into a full project where every task, goal, and resource links back to its owner. When a workstream finishes, its reusable checklists and notes become [Intermediate Packets](docs/guide/glossary.md#intermediate-packet) for your next project:

  ```text
  0.Inbox/        quick notes waiting to be filed
  1.Projects/     work with a deadline, each split into workstreams
  2.Areas/        areas of your life and work with no end date - place where habits starts
  3.Resources/    what you know and learn (0.Raw/ for sources, Concepts/ for distilled ideas)
  4.Archive/      finished projects
  Plans/          year, quarter, month, week, and day plans
  Coach/          sparring sessions and graph data, managed by the vault server
  ```

- **Learn what your project needs.** Turns PDFs of books, courses, and papers into chapter notes, distills your marks into [concept notes](docs/guide/glossary.md#concept-note) in your own words, and walks each idea through a seven-step [climb](docs/guide/the-climb.md) from _Read_ to _Teach_. A demanding offline tutor spars with you without giving away the answer, and an online judge checks your explanations for gaps.
- **See.** Opens your vault locally in the browser ([vault view](docs/guide/vault-view.md)) with your plans and goal timelines, an interactive note graph, a chapter reader, and your learning climb.

## How it all started

`ai-coach` grew out of reading many books and articles, talking with intelligent people, and listening to talks on learning, knowledge management, and personal effectiveness. I built it at the beginning to help control my own flood of crazy ideas, ambitious goals, and huge appetite for learning new things, turning all of it into an organized sequence of tasks that I can grind through and brute-force myself into completing. The idea for offline sparring came to me while traveling by train with zero internet for 7 hours: one crazy idea popped into my head that I needed a workflow to master books with minimal to zero internet access. I wrote a note about it, and now it is a feature in this repo. Once it genuinely worked in daily practice, I decided to open-source it.

It is built around two non-negotiable guarantees:

- **One gatekeeper.** Only the [vault server](docs/guide/glossary.md#vault-server) reads or writes your vault. The CLI, the browser view, and your AI agent all go through it.
- **Preview first.** Every change is shown before it is written, and nothing is saved until you confirm. A note you edited in Obsidian in the meantime is never silently overwritten.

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

This project would not be possible without [Reasonry](https://github.com/push-based/reasonry), made by [Kirill](https://github.com/Karnaukhov-kh) from the PushBased team, which also powers this repository's [decision records](reasonry/README.md).

`ai-coach` is used daily and actively evolving. Small local models make mistakes, so treat a sparring verdict as a first opinion. That is what the judge is for.

[MIT](LICENSE) © 2026 push-based.
