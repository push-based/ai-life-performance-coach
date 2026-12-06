# Planning skills for AI agents

**Plan your year, quarter, month, week and day in your Obsidian vault by talking to an AI coding agent: Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI or OpenCode.**

These skills turn your agent into a planning partner that works on the same vault as the `coach` CLI. You say "plan my week". The agent closes last week, shows what slipped, helps you set this week's goals under the month's, spreads the work over the days by your own scheduling rules, and writes it all into your vault after you've seen a preview and said yes.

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

| Skill               | Say                                                            | It                                                                                                              |
| ------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `plan-day`          | "plan my day", "what's on today", "close the day"              | shows today's tasks, overdue work, habits and fixed times; adds and moves tasks; in the evening, closes the day |
| `plan-week`         | "plan my week", "weekly review"                                | reviews and rolls over last week, sets 3–7 week goals, lays the work out day by day, creates the day plans      |
| `plan-month`        | "plan the month", "monthly review"                             | reviews and rolls over last month, sets 3–6 goals, places deadlines and sketches which week carries what        |
| `plan-quarter`      | "plan the quarter", "plan Q1"                                  | reviews the quarter, sorts projects into move / keep alive / pause, sets 3–5 goals, checks every deadline       |
| `plan-year`         | "plan 2027", "yearly review"                                   | keeps, drops or rewrites each year goal, asks what should change in every area, sets 3–7 year goals             |
| `add-task`          | "remind me to…", "add these to the conference", a list         | shapes each task (text, owner, size, day, dependencies) and writes it into its owner's note                     |
| `set-goal`          | "set a goal", "link my goals", "make gym a goal"               | writes outcome goals, links each to its owner and to the goal it serves, repairs broken chains                  |
| `organize-projects` | "new project", "start a workstream", "this workstream is done" | creates projects, workstreams and areas, checks the structure for gaps, harvests a finished workstream          |
| `review-period`     | "how did my week go", "where did my time go"                   | reads any period back: goals met or missed, effort per project and area, what keeps slipping, habit streaks     |
| `vault-planning`    | "help me plan", "what should I work on"                        | the shared model, tool reference and your rules; every other skill reads it first                               |
| `decide-rank`       | "help me decide", "rank these options", "which book next?"     | brainstorms or takes candidate options and ranks them with Basal via `coach-mcp` (`rank_decisions`)             |

Just ask in plain words. Agents that run skills as commands also take them by name, such as `/plan-week` or `/plan-day tomorrow` in Claude Code.

When a request spans periods, the skills run from the largest down: a year before its quarter, a quarter before its month, a month before its week.

### Repository skills

Alongside the planning skills, `.agents/skills/` also holds shared contributor skills for working in this repository:

| Skill            | Say                                                                       | It                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `package-readme` | "write the README for this package", "update package README"              | authors or reviews `apps/*/README.md` and `libs/*/*/README.md` using the eight-section architectural blueprint ([DEC-AIC-0060](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md))                                                                                                                                                                                                                                                                    |
| `root-readme`    | "update the main README", "review root README"                            | authors or reviews the root `README.md` using the seven-section product front-door blueprint ([DEC-AIC-0066](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0066-standardize-the-root-readme-with-a-seven-section-product-front-door-blueprint-and-agent-skill.md))                                                                                                                                                                                                                                                                                            |
| `create-issue`   | "create an issue", "file a bug", "open an enhancement", "shape a feature" | guides Bug, Enhancement, and facilitated brownfield New Feature shaping & optional PRD generation with screenshot capture, preview-before-publish, and `gh issue create` ([DEC-AIC-0067](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0067-adopt-an-issue-first-planning-workflow-with-the-create-issue-multi-agent-skill-and-zero-bloat-screenshot-attachment.md), [DEC-AIC-0068](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0068-extend-create-issue-with-a-two-stage-brownfield-new-feature-shaping-and-schema-driven-prd-workflow.md)) |

---

## Set it up

**1. Have the vault server ready.** Build the workspace as in the [setup guide](../../docs/guide/setup.md#1-install-and-build-ai-coach). The planning tools need a recent build. If a skill reports that `add_tasks`, `plan_days` or `add_habits` is missing, pull and rebuild (`npx nx run-many -t build`).

**2. Register the server in your agent.** Your agent reaches the vault through the vault server, registered as an MCP server named **`life-vault`**. [Connect your AI agent](../../docs/guide/setup.md#5-connect-your-ai-agent-optional) shows how for Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI and OpenCode.

- Keep the name **`life-vault`**. The skills name its tools by their bare names (`planning_overview`), and each agent prefixes them its own way.
- For **`decide-rank`**, also register **`coach-mcp`** (`apps/coach-mcp-server/dist/main.js serve --vault <vault>`, shown in `.mcp.example.json`). It exposes `rank_decisions` over MCP and obeys the same loopback-only vault-context privacy policy as `coach decide rank`.
- Use **absolute paths**. `~` is not expanded.
- Use the same vault as `vault` in your `coach.config.json`.
- Keep `--vault` explicit. Without it the server falls back to `DOCS_MCP_VAULT` or `~/.config/docs-mcp/config.json`, which may name another vault.

**3. Check it.** Start your agent in the ai-coach folder and approve the `life-vault` server if it asks. Check that the server is connected (in Claude Code, `/mcp`), then ask "what's on today?" to try it.

**4. Set up `Plans/`.** `coach init` (or the server's `init_vault` tool) creates `Plans/` with its templates. Your first `plan-year`, `plan-month` or `plan-week` creates the plans themselves.

**5. Write down your rules.** Edit [`vault-planning/rules.md`](vault-planning/rules.md): see [Make the rules yours](#make-the-rules-yours).

To view your plans in a browser, run `npm run coach -- view` and open http://127.0.0.1:4747/plans.

---

## The planning model

The model was decided while the vault server lived in a branch of kb-template, in DEC-KI-0062, 0064 and 0065, kept in `reasonry/` (see DEC-AIC-0049). In short:

| Thing          | Where in the vault                                                                                | Is                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **Project**    | `1.Projects/<P>/<P>.md`                                                                           | something with an end: `status`, `deadline` and `done_when` in frontmatter |
| **Workstream** | `1.Projects/<P>/Workstreams/<W>.md`, or a folder `<W>/<W>.md`                                     | a part of a project that is finished on its own                            |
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

The full model, with every task signifier, is in [`vault-planning/conventions.md`](vault-planning/conventions.md).

---

## Make the rules yours

[`vault-planning/rules.md`](vault-planning/rules.md) holds your own planning rules. Every skill reads it, and its rules win over general planning advice. It ships with sensible defaults and clearly marked examples:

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

To keep your own rules out of a public fork, add `.agents/skills/vault-planning/rules.md` to your local `.git/info/exclude` after editing it, or keep the shipped file generic and tell the agent your specifics in the session.

---

## Safety

- **Preview, show, confirm, execute.** Every write tool runs once as a preview. The agent shows you which lines change in which notes, and executes only after your yes.
- **Your edits in Obsidian are never overwritten.** Each preview returns a version hash of every note it would change. The skills pass them back on execute, and the server refuses the write if a note changed in between. The agent then previews again and shows you what's different.
- **Vault files are never touched directly.** The skills reach the vault only through the `life-vault` tools, never through files or the shell. The skills name tools by their bare names, so no agent's tool prefix is baked into them. In Claude Code, every vault tool asks for its permission unless you allow it in your settings; allow only the read tools (`planning_overview`, `review_period`, `read_note`, `list_notes`, `search`) so every write still asks.
- **What no tool can do becomes a hand edit.** For example, ticking a repeating `🔁` task so that Obsidian Tasks writes its next occurrence. The agent gives you the exact note, place and line, and you make the change in Obsidian.
- **What the agent reads, its model sees.** Planning runs on whatever model your agent uses, so the notes the skills read are sent to it. In private mode only a local agent can open the vault, and the skills tell any other agent to stop rather than read files. See [Privacy](../../docs/guide/privacy.md#two-privacy-modes).

---

## How the skills are built

```text
.agents/skills/
├── vault-planning/
│   ├── SKILL.md         shared rules and which skill does what
│   ├── conventions.md   the planning model: structure, task and goal lines, the chain
│   ├── tools.md         the planning tools' order, traps and the hand edit
│   └── rules.md         your scheduling rules
├── plan-day/  plan-week/  plan-month/  plan-quarter/  plan-year/
├── add-task/  set-goal/  organize-projects/
├── review-period/
├── package-readme/      eight-section blueprint for apps/*/README.md and libs/*/*/README.md
├── root-readme/         seven-section product front-door blueprint for root README.md
└── create-issue/        issue-first workflow for Bug, Enhancement, and New Feature shaping & PRDs

.claude/skills/<skill>  →  ../../.agents/skills/<skill>   links for Claude Code (and .cursor/, .opencode/, .gemini/, .codex/ for repo skills)
```

The skills follow the open [Agent Skills](https://agentskills.io) format, so one copy serves every agent. `.agents/skills/` is the shared folder most agents read. Claude Code reads only `.claude/skills/`, so each skill has a relative link there. Add a new skill to `.agents/skills/` and link it the same way:

```sh
ln -s ../../.agents/skills/<skill> .claude/skills/<skill>
```

The `nx-*`, `monitor-ci` and `link-workspace-packages` skills beside them come from Nx and are kept up to date by `nx configure-ai-agents`.

Each `SKILL.md` has a frontmatter `name` and `description` (when the agent should use it). Claude Code also reads `argument-hint`; other agents ignore it. No skill carries `allowed-tools`, because its tool names would need Claude Code's prefix, and other agents feed that text to their model. Each one starts by reading `vault-planning`, then walks through numbered steps with explicit **Ask** points where it stops for you.

The decisions behind them are [DEC-AIC-0029](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0029-plan-the-vault-with-agent-skills-through-the-vault-tools-only.md) (skills, not CLI commands, and the vault only through the server), [DEC-AIC-0050](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0050-keep-the-planning-skills-in-agentsskills-for-every-agent.md) (one copy for every agent), [DEC-AIC-0030](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0030-plan-the-vault-with-the-full-set-of-vault-planning-tools.md) (the full tool set and passing versions back) and [DEC-AIC-0031](../../reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0031-plan-habits-as-definitions-checked-off-per-day-never-carried-over.md) (habits checked off per day).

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
