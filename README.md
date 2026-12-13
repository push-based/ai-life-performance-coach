![ai-life-performance-coach by PushBased: Set goals across your projects, areas, and habits. Break them into workstreams of deliverable tasks to plan your years, quarters, months, weeks, and days, then turn completed workstreams into Intermediate Packets to help create new ones. Bring books, articles, and papers, then synthesize them to learn deeply and achieve mastery.](docs/assets/banner.png)

# ai-coach

[![CI](https://github.com/push-based/ai-life-performance-coach/actions/workflows/ci.yml/badge.svg)](https://github.com/push-based/ai-life-performance-coach/actions/workflows/ci.yml)
[![Docs](https://img.shields.io/badge/docs-site-2f6f5e)](https://push-based.github.io/ai-life-performance-coach/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**An AI coach that holds you to your goals and makes what you read stick, inside your Obsidian vault.**

**📖 Full documentation & search: [push-based.github.io/ai-life-performance-coach](https://push-based.github.io/ai-life-performance-coach/)**

## The problem and how ai-coach solves it

Why do we even take notes and learn? To deliver real projects and to change how we live and work. Everything starts with one crazy idea, a dream that comes into your mind while you walk, listen to music, or whenever your subconscious gets a moment to bring it to you. If you never write it down, it gets lost or caught by someone else. So you write it in a note, and that is where everything starts.

One note grows into a huge [project](docs/guide/glossary.md#project) that demands resources, books, and deep learning (just like this repository). Another becomes a change in an [area](docs/guide/glossary.md#area) of your life or work, such as your health or your craft: a good [habit](docs/guide/glossary.md#habit) you want to build, or a bad one you want to break. Areas have no deadline, but they need the same care as projects.

Yet without a system, ideas get buried in folders, books fade a month after you read them, and daily to-do lists drift away from the projects and areas that matter. You need a system that helps you make it happen. That is what `ai-coach` is made for: bringing your craziest projects, dreams, and better habits to life.

`ai-coach` works directly on your own [Obsidian](https://obsidian.md) vault (plain Markdown files) to carry an idea from first note to a shipped project or a lasting habit:

- **Plan (from year to day).** Talk your plans through with your AI coding agent, using the [planning skills](skills/README.md). Turn an idea into a project or a new habit in one of your areas. Break a project into workstreams and tasks. Set goals for the year, and let them flow down through the quarter and month to your week and today. Your daily habits and regular reviews fit right in. For notes too personal for a cloud model, switch your vault to [private mode](docs/guide/privacy.md#two-privacy-modes), and plan with a [local agent](docs/guide/glossary.md#local-agent) on your own machine.
- **Organize.** Every note has its place, using [PARA](docs/guide/glossary.md#para) plus a few folders the [vault server](docs/guide/glossary.md#vault-server) looks after. A quick inbox note can grow into a full project, and every task, goal, and resource links back to where it belongs. When a [workstream](docs/guide/glossary.md#workstream) is done, keep its useful checklists and notes as [Intermediate Packets](docs/guide/glossary.md#intermediate-packet) for your next project:

  ```text
  0.Inbox/        quick notes waiting to be filed
  1.Projects/     work with a deadline, each split into workstreams
  2.Areas/        areas of your life and work with no end date, where habits start
  3.Resources/    what you know and learn (0.Raw/ for sources, Concepts/ for distilled ideas)
  4.Archive/      finished projects
  Plans/          year, quarter, month, week, and day plans
  Coach/          sparring sessions and graph data, managed by the vault server
  ```

- **Learn what your project needs.** Turn PDFs of books, courses, and papers into chapter notes. Mark what matters as you read, then put it in your own words as [concept notes](docs/guide/glossary.md#concept-note). Each idea then goes through a seven-step [climb](docs/guide/the-climb.md), from _Read_ all the way to _Teach_. A tough offline tutor [spars](docs/guide/glossary.md#spar) with you and never gives the answer away, and an online [judge](docs/guide/glossary.md#judge) points out what your explanations miss.
- **See.** Open your vault in the browser, right on your own machine, with the [vault view](docs/guide/vault-view.md). Browse your plans and goal timelines, explore a graph of your notes, read chapters, and watch each idea climb.

## How it all started

`ai-coach` grew out of reading many books and articles, talking with intelligent people, and listening to talks on learning, knowledge management, and personal effectiveness. I built it at the beginning to help control my own flood of crazy ideas, ambitious goals, and huge appetite for learning new things, turning all of it into an organized sequence of tasks that I can grind through and brute-force myself into completing.

The idea for offline sparring came to me on a 7-hour train ride with zero internet: I needed a workflow to master books with little or no internet access. I wrote a note about it, and now it is a feature in this repo. Once it genuinely worked in daily practice, I decided to open-source it.

- **One gatekeeper.** Only the vault server reads or writes your vault.
- **Preview first.** Every change is shown before writing, and concurrent edits in Obsidian are never overwritten.

## Quick start

You need [Node.js 24+](https://nodejs.org), an [Obsidian](https://obsidian.md) vault, and [Ollama](https://ollama.com) with a [Gemma](https://ai.google.dev/gemma) model (plus an optional [Gemini API key](https://aistudio.google.com/apikey) for the judge and an AI coding agent for planning). Try it on a **copy** of your vault first:

```sh
npm install && npx nx run-many -t build
cp examples/coach.config.example.json coach.config.json   # set vault and ollama.model
npm run coach -- init                            # preview and set up the PARA folders
npm run coach -- due                             # see what to study today
npm run coach -- view                            # open your vault in the browser
```

See [Setup](docs/guide/setup.md) for Ollama model pulls, Gemini `.env` configuration, Obsidian plugins (`Tasks`, `Periodic Notes`), and connecting your AI agent.

## Where to go next

| I want to…                       | Read                                                                                |
| -------------------------------- | ----------------------------------------------------------------------------------- |
| Install and connect everything   | [Setup](docs/guide/setup.md)                                                        |
| Try the loop on a real book      | [Your first session](docs/guide/first-session.md)                                   |
| Go from familiar to mastered     | [The climb](docs/guide/the-climb.md)                                                |
| Plan my week and keep habits     | [Planning and habits](docs/guide/planning.md)                                       |
| Prioritize books, tasks or plans | [Planning skills](skills/README.md#the-skills) · [Commands](docs/guide/commands.md) |
| See my vault in the browser      | [The vault view](docs/guide/vault-view.md)                                          |
| Look up a command or a setting   | [Commands](docs/guide/commands.md) · [Configuration](docs/guide/configuration.md)   |
| Pick how the coach pushes me     | [Coaching styles](docs/guide/coaching-styles.md)                                    |
| Know what leaves my machine      | [Privacy](docs/guide/privacy.md)                                                    |
| Fix an error                     | [Troubleshooting](docs/guide/troubleshooting.md)                                    |
| Understand a term                | [Glossary](docs/guide/glossary.md)                                                  |
| See how it's built, and why      | [Architecture](docs/architecture.md) · [Decisions](reasonry/README.md)              |
| Change the code                  | [Contributing](CONTRIBUTING.md)                                                     |

All of these pages are built from Markdown in this repository and published to the [documentation site](https://push-based.github.io/ai-life-performance-coach/).

### Inside this repository

```text
apps/       Product apps: coach CLI, vault MCP server, vault view, coach MCP server, docs site
libs/       Product libraries: coach domain/adapters, vault domain/adapters, vault view UI
skills/     Product agent skills grouped by domain: planning/, organizing/, deciding/
docs/       User guides, architecture map, and assets
examples/   Starter config files for coach.config.json and .mcp.json
reasonry/   Development: architecture decision records kept with Reasonry (not the product)
.agents/    Development: contributor skills (repo/, nx/) and Antigravity agent definitions
.claude/    Development: Claude Code skill links and generated agent files
```

## Credits, status & license

This project would not be possible without [Reasonry](https://github.com/push-based/reasonry), made by [Kirill](https://github.com/Karnaukhov-kh) from the PushBased team, which also powers this repository's [decision records](reasonry/README.md).

`ai-coach` is used daily and actively evolving. Small local models make mistakes, so treat a sparring verdict as a first opinion. That is what the judge is for.

[MIT](LICENSE) © 2026 push-based.
