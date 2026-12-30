# Planning skills for AI agents

**Plan your year, quarter, month, week and day in your Obsidian vault by talking to an AI coding agent: Antigravity or Claude Code (or any agent supporting the open Agent Skills format).**

These skills turn your agent into a planning partner that works on the same vault as the `askesis` CLI. You say "plan my week". The agent closes last week, shows what slipped, helps you set this week's goals under the month's, spreads the work over the days by your own scheduling rules, and writes it all into your vault after you've seen a preview and said yes.

They are instructions, not code. All the bookkeeping (plans, goal links, roll-overs, effort counts, habit streaks) is done by the planning tools of the vault MCP server (`apps/vault-mcp-server`). The skills teach the agent when to call which tool, how to read the results, and how to talk you through a plan.

---

## Contents

- [The skills](#the-skills)
- [Set it up](#set-it-up)
- [The planning model](#the-planning-model)
- [Make the rules yours](#make-the-rules-yours)
- [Safety](#safety)
- [How the skills are built](#how-the-skills-are-built)
- [Troubleshooting](#troubleshooting)

---

## The skills

| Skill               | Say                                                                                 | It                                                                                                                          |
| ------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `plan-day`          | "plan my day", "what's on today", "close the day"                                   | shows today's tasks, overdue work, habits and fixed times; adds and moves tasks; in the evening, closes the day             |
| `plan-week`         | "plan my week", "weekly review"                                                     | reviews and rolls over last week, sets 3–7 week goals, lays the work out day by day, creates the day plans                  |
| `plan-month`        | "plan the month", "monthly review"                                                  | reviews and rolls over last month, sets 3–6 goals, places deadlines and sketches which week carries what                    |
| `plan-quarter`      | "plan the quarter", "plan Q1"                                                       | reviews the quarter, sorts projects into move / keep alive / pause, sets 3–5 goals, checks every deadline                   |
| `plan-year`         | "plan 2027", "yearly review"                                                        | keeps, drops or rewrites each year goal, asks what should change in every area, sets 3–7 year goals                         |
| `add-task`          | "remind me to…", "add these to the conference", a list                              | shapes each task (text, owner, size, day, dependencies) and writes it into its owner's note                                 |
| `set-goal`          | "set a goal", "link my goals", "make gym a goal"                                    | writes outcome goals, links each to its owner and to the goal it serves, repairs broken chains                              |
| `organize-projects` | "new project", "start a workstream", "this workstream is done"                      | creates projects, workstreams and areas, checks the structure for gaps, harvests a finished workstream                      |
| `ingest`            | "ingest a book", "convert this ebook", "what raw books do I have?"                  | lists raw files, converts PDF/EPUB sources into chapter markdown, and checks reading progress                               |
| `synthesize`        | "synthesize this book", "turn my highlights into concept notes"                     | turns marked passages and reading notes into new or extended concept notes                                                  |
| `group`             | "group concepts for this book", "build a structure note"                            | sorts a book's concept notes into 2–7 named groups with `builds_on` links and writes its structure note                     |
| `process-notes`     | "process my notes", "process my inbox", "categorize raw notes"                      | files raw personal notes into projects, workstreams, areas, or resources and distills ideas into new or extended concepts   |
| `progress`          | "check my learning progress", "show my climb", "rebuild climb"                      | inspects concept notes on the seven-step climb, due reviews, and topics; rebuilds drifted `climb:` summaries                |
| `generate`          | "generate on this concept", "test my guess before reading"                          | runs a pre-reveal generation attempt, marks each core assertion, and records a `generate` session                           |
| `elaborate`         | "elaborate on this concept", "why does this concept matter"                         | asks own-words why, connect, and apply questions and records an `elaborate` session                                         |
| `study`             | "study this concept", "walk me through my gaps"                                     | runs a read-only local study conversation to close mental-model gaps before sparring                                        |
| `spar`              | "spar with me", "what is due for review", "check my tier 2 payload"                 | runs offline Tier 1 retrieval sparring, records the session, and hands off to `askesis exam judge` for Tier 2               |
| `teach`             | "let me teach this concept", "save this teach session as guideline"                 | role-plays a student with one misconception, records the `teach` session, and optionally saves a guideline note             |
| `review-period`     | "how did my week go", "where did my time go"                                        | reads any period back: goals met or missed, effort per project and area, what keeps slipping, habit streaks                 |
| `vault-planning`    | "help me plan", "what should I work on"                                             | the shared model, tool reference and your rules; every other skill reads it first                                           |
| `decide-rank`       | "prioritize these tasks", "rank these options", "which book next?"                  | brainstorms or takes candidate options and prioritizes them with Basal via `askesis-mcp` (`rank_decisions`)                 |
| `writing-persona`   | "create a writing persona", "update my writing persona", "audit my writing persona" | creates, evolves (including from draft-vs-edited diffs), and maintains writing persona notes in `2.Areas/Writing/Personas/` |
| `write-blog-post`   | "write a blog post", "draft a blog post", "turn these notes into a blog post"       | drafts Docusaurus blog posts (`docs/blog/`) from vault notes, concepts, distilled sources, and code using your persona      |

Just ask in plain words. Agents that run skills as commands also take them by name, such as `/plan-week` or `/plan-day tomorrow` in Claude Code.

When a request spans periods, the skills run from the largest down: a year before its quarter, a quarter before its month, a month before its week.

## Dedicated agents

Instead of running vault skills inside a general coding agent with all 38 vault tools, use the dedicated agents shipped for **Antigravity** (`.agents/agents/`) and **Claude Code** (`.claude/agents/`), generated from canonical definitions in `.agents/definitions/` (`npm run agents:sync` / `npm run agents:check`):

- **`planning`** (`--profile planning`, plus `askesis-mcp` `rank_decisions`): runs `vault-planning`, `plan-*`, `add-task`, `set-goal`, `review-period`, and `decide-rank` without filing/project-structuring tools (`capture`, `file_note`, `create_workstream`, `harvest_workstream`, `archive_project`).
- **`organize-projects`** (`--profile organizing`): runs `organize-projects` to create projects, workstreams, and areas, audit vault structure, harvest finished workstreams into Intermediate Packets, and archive completed projects.
- **`source`** (`--profile source`): runs `ingest`, `synthesize`, `group`, and `process-notes` to convert raw ebooks, turn marked passages into concept notes, group concepts into book structure notes, and process raw personal notes into projects, workstreams, areas, resources, or concept notes.
- **`progress`** (`--profile progress`): runs `progress` to inspect concept notes across the seven-step learning climb, check due reviews and topics, and rebuild drifted `climb:` summaries.
- **`learn`** (`--profile learn`): runs `generate`, `elaborate`, and `study` to actively encode concepts and close gaps.
- **`exam`** (`--profile exam`): runs `spar` for local Tier 1 retrieval sparring, inspecting sanitized Tier 2 payloads, and handing off to `askesis exam judge` for online Tier 2 grading.
- **`teach`** (`--profile teach`): runs `teach` to prove mastery by teaching a simulated student and optionally save a passed lesson as a guideline note.
- **`writing`** (`--profile writing`, plus local file write/edit tools for workspace outputs such as `docs/blog/`): runs `write-blog-post` and `writing-persona` to draft Docusaurus blog posts from vault knowledge and create, evolve, or maintain writing persona notes in `2.Areas/Writing/Personas/`.

| Harness         | Agent files                                                                               | Toolbox enforcement                                                                                                                           | How it connects                                                                                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Antigravity** | `.agents/agents/{planning,organize-projects,source,progress,learn,exam,teach,writing}.md` | Scoped `tools` list (`read_file` + profile tools; `writing` also adds `write_file` and `edit_file` for workspace outputs)                     | Uses your registered `life-vault` MCP server; pass `--profile <name>` (`planning`, `organizing`, `source`, `progress`, `learn`, `exam`, `teach`, `writing`) for server-side enforcement |
| **Claude Code** | `.claude/agents/{planning,organize-projects,source,progress,learn,exam,teach,writing}.md` | Enforced via `tools` allowlist (`Read` + `mcp__life-vault__<tool>` for each profile; `writing` also adds `Write` and `Edit`) and `mcpServers` | Uses your git-ignored `.mcp.json` registration (`life-vault`); no personal paths in git                                                                                                 |

Where your harness supports hand-off, period planning requests ("plan my week", "what's on today") route to `planning`, project/workstream structuring requests ("new project", "start a workstream") route to `organize-projects`, and coding requests ("plan the refactor", "create a new Nx library") stay with the main agent. All skills in `skills/` still work directly without the agents.

Contributor skills for developing this repository live separately in `.agents/skills/` — grouped into `.agents/skills/repo/` (`create-issue`, `package-readme`, `root-readme`) and `.agents/skills/nx/` (Nx workspace and CI skills; see [Contributing](../CONTRIBUTING.md)).

---

## Set it up

**1. Have the vault server ready.** Build the workspace as in the [setup guide](../docs/guide/setup.md#1-install-and-build-askesis). The planning tools need a recent build. If a skill reports that `add_tasks`, `plan_days` or `add_habits` is missing, pull and rebuild (`npx nx run-many -t build`).

**2. Register the server in your agent.** Your agent reaches the vault through the vault server, registered as an MCP server named **`life-vault`**. [Connect your AI agent](../docs/guide/setup.md#5-connect-your-ai-agent-optional) shows how.

- Keep the name **`life-vault`**. The skills name its tools by their bare names (`planning_overview`), and each agent prefixes them its own way.
- For **`decide-rank`**, also register **`askesis-mcp`** (`apps/askesis-mcp-server/dist/main.js serve --vault <vault>`, shown in `docs/examples/.mcp.example.json`). It exposes `rank_decisions` over MCP to prioritize options and obeys the same loopback-only vault-context privacy policy as `askesis decide rank`.
- Use **absolute paths**. `~` is not expanded.
- Use the same vault as `vault` in your `askesis.config.json`.
- Keep `--vault` explicit. Without it the server falls back to `DOCS_MCP_VAULT` or `~/.config/docs-mcp/config.json`, which may name another vault.

**3. Check it.** Start your agent in the Askesis folder and approve the `life-vault` server if it asks. Check that the server is connected (in Claude Code, `/mcp`), then ask "what's on today?" to try it.

**4. Set up `Plans/`.** `askesis init` (or the server's `init_vault` tool) creates `Plans/` with its templates. Your first `plan-year`, `plan-month` or `plan-week` creates the plans themselves.

**5. Write down your rules.** Edit [`planning/vault-planning/rules.md`](planning/vault-planning/rules.md): see [Make the rules yours](#make-the-rules-yours).

To view your plans in a browser, run `npm run askesis -- view` and open http://127.0.0.1:4747/plans.

---

## The planning model

The model was decided while the vault server lived in a branch of kb-template, in DEC-KI-0062, 0064 and 0065, kept in `reasonry/` (see DEC-AIC-0049). In short:

| Thing          | Where in the vault                                                                                | Is                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Project**    | `1.Projects/<P>/<P>.md`                                                                           | something with an end: `status`, `deadline` and `done_when` in frontmatter |
| **Workstream** | `1.Projects/<P>/Workstreams/<W>.md`, or a folder `<W>/tasks.md`                                   | a part of a project that is finished on its own                            |
| **Area**       | `2.Areas/<A>.md`                                                                                  | a standard you keep up, with no end date                                   |
| **Plan**       | `Plans/Yearly/2027.md` … `Plans/Weekly/2026-W45.md`, `Plans/Daily/2026/11-November/2026-11-03.md` | the goals and reviews of one period                                        |
| **Task**       | a line in its owner's note, in [Obsidian Tasks](https://publish.obsidian.md/tasks/) syntax        | `- [ ] Order stickers #S ⏳ 2026-11-03`                                    |
| **Habit**      | a line under `## Habits` in its owner's note                                                      | `- Up at 6:00 🔁 every day`, checked off in each day plan                  |

**Goals chain upward.** Each goal is an outcome you can check at the end of its period. Its first link is the owner it counts for, and `↑` links the goal it serves one level up:

```markdown
- [ ] Talks announced [[Talks]] ↑ [[2026-11#^conference-delivered]] ^talks-announced
```

**Tasks never link goals.** A task serves a goal through their shared owner: a week goal on `[[Talks]]` is served by the tasks in `Talks.md` scheduled that week.

**Closing a period.** Rolling over a week, month or quarter moves its open tasks to the next period's first day, marked `⏫ #slipped/<period>`, and copies its open goals forward. Two slip tags mean a task slipped twice and needs a decision. A day never slips, a year never rolls over (each goal is kept, dropped or rewritten by hand), and a habit not ticked is a missed day, never carried over.

**Effort is size-weighted.** `#S` counts 1, `#M` 3, `#L` 8. Reviews report effort per project, workstream and area as points, not hours.

The full model, with every task signifier, is in [`planning/vault-planning/conventions.md`](planning/vault-planning/conventions.md).

---

## Make the rules yours

[`planning/vault-planning/rules.md`](planning/vault-planning/rules.md) holds your own planning rules. Every skill reads it, and its rules win over general planning advice. It ships with sensible defaults and clearly marked examples:

| Rule                         | Default                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------ |
| **Load**                     | Day load is shown as information and never used to argue you out of a full day.                  |
| **Lead times first**         | Orders, prints and anything waiting on another person go early in the week.                      |
| **Chase blockers first**     | The chase goes on day one, the work that depends on it last.                                     |
| **Graphic before post**      | A graphic is scheduled on an earlier day than its post.                                          |
| **Posting cap** (example)    | At most 4 social posts a day in fixed slots. Delete it if you don't post.                        |
| **Where work belongs**       | One-off effort in a workstream, repeating upkeep in an area, personal habits in a habit project. |
| **Known projects** (example) | A snapshot of your projects, so the agent uses their exact names.                                |

Change them freely. When you tell the agent a new rule during a session, it follows it straight away and offers to add it to the file.

To keep your own rules out of a public fork, add `skills/planning/vault-planning/rules.md` to your local `.git/info/exclude` after editing it, or keep the shipped file generic and tell the agent your specifics in the session.

---

## Safety

- **Preview, show, confirm, execute.** Every write tool runs once as a preview. The agent shows you which lines change in which notes, and executes only after your yes.
- **Your edits in Obsidian are never overwritten.** Each preview returns a version hash of every note it would change. The skills pass them back on execute, and the server refuses the write if a note changed in between. The agent then previews again and shows you what's different.
- **Vault files are never touched directly.** The skills reach the vault only through the `life-vault` tools, never through files or the shell. The skills name tools by their bare names, so no agent's tool prefix is baked into them. In Claude Code, every vault tool asks for its permission unless you allow it in your settings; allow only the read tools (`planning_overview`, `review_period`, `read_note`, `list_notes`, `search`) so every write still asks.
- **What no tool can do becomes a hand edit.** For example, ticking a repeating `🔁` task so that Obsidian Tasks writes its next occurrence. The agent gives you the exact note, place and line, and you make the change in Obsidian.
- **What the agent reads, its model sees.** Planning runs on whatever model your agent uses, so the notes the skills read are sent to it. In private mode only a local agent can open the vault, and the skills tell any other agent to stop rather than read files. See [Privacy](../docs/guide/privacy.md#two-privacy-modes).

---

## How the skills are built

```text
skills/
├── planning/                  # `planning` agent (--profile planning)
│   ├── vault-planning/
│   │   ├── SKILL.md           shared rules and which skill does what
│   │   ├── conventions.md     the planning model: structure, task and goal lines, the chain
│   │   ├── tools.md           the planning tools' order, traps and the hand edit
│   │   └── rules.md           your scheduling rules
│   ├── plan-day/  plan-week/  plan-month/  plan-quarter/  plan-year/
│   ├── add-task/  set-goal/   review-period/
├── organizing/                # `organize-projects` agent (--profile organizing)
│   └── organize-projects/
├── source/                    # `source` agent (--profile source)
│   ├── ingest/
│   ├── synthesize/
│   └── group/
├── deciding/                  # `askesis-mcp` (rank_decisions)
│   └── decide-rank/
└── writing/                   # `writing` agent (--profile writing)
    ├── write-blog-post/
    └── writing-persona/

.agents/skills.json            registers skills/{planning,organizing,source,progress,learn,exam,teach,deciding,writing} and .agents/skills/{repo,nx} for Antigravity
.claude/skills/<skill>      →  ../../skills/<category>/<skill>   links for Claude Code
```

The skills follow the open [Agent Skills](https://agentskills.io) format, so one copy serves every agent. Product skills live in `skills/`, grouped by agent/domain (`planning/`, `organizing/`, `deciding/`) and registered for Antigravity via `.agents/skills.json`. Claude Code reads `.claude/skills/`, so each skill has a relative link there. Add a new product skill under `skills/<category>/<skill>` and link it for Claude Code:

```sh
ln -s ../../skills/<category>/<skill> .claude/skills/<skill>
```

Contributor skills live separately in `.agents/skills/`, grouped into `.agents/skills/repo/` (`create-issue`, `package-readme`, `root-readme`) and `.agents/skills/nx/` (the `nx-*`, `link-workspace-packages`, and `monitor-ci` skills).

Each `SKILL.md` has a frontmatter `name` and `description` (when the agent should use it). Claude Code also reads `argument-hint`; other agents ignore it. No skill carries `allowed-tools`, because its tool names would need Claude Code's prefix, and other agents feed that text to their model. Each one starts by reading `vault-planning`, then walks through numbered steps with explicit **Ask** points where it stops for you.

The decisions behind them are [DEC-AIC-0029](../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0029-plan-the-vault-with-agent-skills-through-the-vault-tools-only.md) (skills, not CLI commands, and the vault only through the server), [DEC-AIC-0050](../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0050-keep-the-planning-skills-in-agentsskills-for-every-agent.md) (one agent-neutral copy), [DEC-AIC-0030](../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0030-plan-the-vault-with-the-full-set-of-vault-planning-tools.md) (the full tool set and passing versions back) and [DEC-AIC-0031](../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0031-plan-habits-as-definitions-checked-off-per-day-never-carried-over.md) (habits checked off per day).

To change a skill, edit its `SKILL.md`. If a change to the vault server changes how a tool behaves or adds a trap, update `vault-planning/tools.md` in the same commit: every skill relies on it. Arguments belong in the tool's own description, not there.

---

## Troubleshooting

| You see                                              | Try                                                                                                   |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| The agent says the `life-vault` tools are missing    | Register the server as above, then reconnect it (`/mcp` in Claude Code) or restart your agent.        |
| `add_tasks`, `plan_days` or `add_habits` is missing  | Your build is older than the skills. Pull, `npx nx run-many -t build`, reconnect the server.          |
| A write is refused because a note changed            | You edited it in Obsidian after the preview. Let the agent preview again.                             |
| All slipped tasks land on Monday                     | That's what a roll-over does. `plan-week` spreads them out right after; ask it to if it didn't.       |
| A goal reports "links no parent goal"                | There's no plan one level up, or no goal there to link. Run `set-goal` to build the chain.            |
| A task's priority or repeat doesn't show in Obsidian | The signifier order the server writes is untested against your Tasks plugin version. Report the line. |
