![Askesis by PushBased: Plan your goals, master what you learn, and ship real work. Your local-first Obsidian system for projects, daily habits, books & courses, offline sparring, and writing.](docs/assets/banner.png)

# Askesis

[![CI](https://github.com/push-based/askesis/actions/workflows/ci.yml/badge.svg)](https://github.com/push-based/askesis/actions/workflows/ci.yml)
[![Docs](https://img.shields.io/badge/docs-site-2f6f5e)](https://push-based.github.io/askesis/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Plan your goals, master what you learn, and ship real work. Your local-first Obsidian system for projects, daily habits, books & courses, offline sparring, and writing.**

**📖 Full documentation & search: [push-based.github.io/askesis](https://push-based.github.io/askesis/)**

## The problem and how Askesis solves it

Ideas, reading, and daily execution drift apart easily. Notes pile up in folders, books and courses fade a month after you finish them, and passive AI summaries create the **Fluency Illusion**: everything reads smoothly, yet you cannot recall the idea, apply it to a project, or explain it in your own words. Meanwhile, daily task lists disconnect from the projects and habits that actually matter.

**Askesis** (Ancient Greek _askēsis_, deliberate mental and craft training) closes the whole loop inside your own [Obsidian](https://obsidian.md) vault (plain Markdown files). It is **push-based** and never outsources your thinking, carrying an idea from a single note to year-to-day plans, mastered knowledge, and shipped work:

- **Plan & Habits (from year to day).** Turn a raw idea into a [project](docs/guide/glossary.md#project) with workstreams, tasks, and year -> quarter -> month -> week -> day goals, or into a daily [habit](docs/guide/glossary.md#habit) in an [area](docs/guide/glossary.md#area) of your life. Plan with your AI coding agent via the [planning skills](skills/README.md), or switch your vault to [private mode](docs/guide/privacy.md#two-privacy-modes) and run a [local agent](docs/guide/glossary.md#local-agent) on your own machine.
- **Organize.** Keep every note, task, and goal linked inside [PARA](docs/guide/glossary.md#para) (`0.Inbox/` through `4.Archive/`, plus `Plans/` and `Askesis/`). When a [workstream](docs/guide/glossary.md#workstream) finishes, harvest its reusable checklists and insights into [Intermediate Packets](docs/guide/glossary.md#intermediate-packet) for your next project.
- **Learn & Spar.** Convert PDFs, EPUBs, and handwritten notes into chapters and [concept notes](docs/guide/glossary.md#concept-note) in your own words. Climb the seven-step [learning climb](docs/guide/the-climb.md) from _Read_ to _Teach_: an offline local Gemma tutor [spars](docs/guide/glossary.md#spar) with you without giving the answer away, and an online blind [judge](docs/guide/glossary.md#judge) flags what your explanations miss.
- **Express.** Turn grounded concept notes and distilled sources into blog posts, articles, and talks in your own voice, with full lineage back to the notes that built them.
- **See.** Open your vault in the local browser [vault view](docs/guide/vault-view.md) to explore your semantic note graph, plans and timelines, chapter reader, raw inbox, and learning climb.

## See it in action

Offline Tier 1 sparring pushes back when you reach for buzzwords or skip the hard part:

```text
$ askesis spar "Progressive Summarization"
askesis > Explain why bolding comes before highlighting. No jargon.
you     > You compress passages first so only the sharpest lines get highlighted.
askesis > Good. Now what breaks if you highlight on your first pass?
```

![Askesis Vault View showing the semantic note graph, projects, areas, concept mastery, and reading progress](docs/assets/vault-view-showcase.png)

Walk through the full loop in [Your first session](docs/guide/first-session.md), [The climb](docs/guide/the-climb.md), [The vault view](docs/guide/vault-view.md), and [Planning and habits](docs/guide/planning.md).

## How it all started

Askesis grew out of reading many books and articles, talking with intelligent people, and listening to talks on learning, knowledge management, and personal effectiveness. It started as a way to channel a flood of ambitious ideas, goals, and a huge appetite for learning into an organized sequence of tasks to grind through and complete.

The idea for offline sparring came on a 7-hour train ride with zero internet: a way to master books without cloud access. That single note became a core feature of this repository, and once the system worked in daily practice, we open-sourced it.

- **One gatekeeper.** Only the [vault server](docs/guide/glossary.md#vault-server) reads or writes your vault.
- **Preview first.** Every change is previewed before writing, and concurrent edits in Obsidian are never silently overwritten.

## Quick start

You need [Node.js 24+](https://nodejs.org), an [Obsidian](https://obsidian.md) vault, and [Ollama](https://ollama.com) with a [Gemma](https://ai.google.dev/gemma) model (plus an optional [Gemini API key](https://aistudio.google.com/apikey) for the judge and an AI coding agent for planning). Try it on a **copy** of your vault first:

```sh
npm install && npx nx run-many -t build
cp docs/examples/coach.config.example.json askesis.config.json   # set vault and ollama.model
npm run askesis -- init                            # preview and set up the PARA folders
npm run askesis -- due                             # see what to study today
npm run askesis -- view                            # open your vault in the browser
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
| Pick how Askesis pushes me       | [Coaching styles](docs/guide/coaching-styles.md)                                    |
| Know what leaves my machine      | [Privacy](docs/guide/privacy.md)                                                    |
| Fix an error                     | [Troubleshooting](docs/guide/troubleshooting.md)                                    |
| Understand a term                | [Glossary](docs/guide/glossary.md)                                                  |
| See how it's built, and why      | [Architecture](docs/architecture.md) · [Decisions](reasonry/README.md)              |
| Change the code                  | [Contributing](CONTRIBUTING.md)                                                     |

All of these pages are built from Markdown in this repository and published to the [documentation site](https://push-based.github.io/askesis/).

## Credits, status & license

This project would not be possible without [Reasonry](https://github.com/push-based/reasonry), made by [Kirill](https://github.com/Karnaukhov-kh) from the PushBased team, which also powers this repository's [decision records](reasonry/README.md).

Askesis is used daily and actively evolving under the PushBased organization. Small local models make mistakes, so treat a sparring verdict as a first opinion. That is what the judge is for.

[MIT](LICENSE) © 2026 push-based.
