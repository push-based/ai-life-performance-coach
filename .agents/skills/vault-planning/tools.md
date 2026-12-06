# The life-vault tools for planning

The tools come from the MCP server `life-vault` (see `.agents/skills/README.md`). This file names them by their bare names; your agent may show them with a prefix. Each tool's own description lists its arguments; this file holds what the descriptions don't: the order of calls, the traps and the fallback.

**When the tools are missing or refused, stop.** Never read or edit vault files directly, not even to help.

- The server refused to start because the vault is private: tell the user this vault opens only from their local agent, and to plan there.
- The tools are not registered: tell the user to register the server as that README shows.
- Some write tools (`add_tasks`, `update_task`, `plan_days`, `set_frontmatter`, `edit_note`, `create_workstream`) are missing: the server runs an old build or a profile without them. Tell the user to rebuild (`npx nx run-many -t build`) and restart the server.

## Every write: preview, versions, execute

1. Call the tool without `execute`. The result says `PREVIEW ONLY: nothing was written`. It lists each changed line (before and after, with `under`, the heading above it, and `above`, the line above it), the notes it creates, warnings, and `versions`.
2. Show the user the preview, with `under` and `above` so they see where a line lands, and wait for their yes.
3. Call again with the **same arguments**, `execute: true` and the preview's `versions` unchanged. **Always pass `versions`.** Only a result with `executed: true` changed the vault: never tell the user something is done before that.
4. If the execute is refused because a note changed since the preview (edited in Obsidian), preview again and ask again.
5. If a write is refused for a malformed line (a date that is not a real day, two priorities, a goal with no owner), fix the arguments and preview again.

A batch of previews shown together may be confirmed once; each call still gets its own `versions`. When two calls change the same note, merge them into one call, or execute the first before previewing the second, or the second's `versions` go stale.

**Line numbers.** A task's `line` is 0-based in the note's body, frontmatter excluded, as `planning_overview` and previews report it. Pass it back exactly; never count lines yourself. `fileLine` is for showing the user only. Run `update_task` calls that address tasks by `line` before any call that adds lines to the same note, and re-read `planning_overview` after such a write.

**Signifier order is assumed, not tested.** New lines get, after text, links and tags: `🆔`, `⛔`, priority, `🔁`, then the dates. The first time in a session a line gets `🆔`, `⛔`, a priority or `🔁`, ask the user to check it shows correctly in a Tasks query in Obsidian.

## Read

- `planning_overview`: for a day or a week, use `scope: "period"` with `period` (that period's goals, scheduled and overdue tasks, and `parentGoals`). The full result holds every open task in the vault, about 81,000 characters: ask for it only to plan a month or more or to find a task's owner. For one owner's tasks use `scope: "tasks"` with `project`, `workstream` or `area`.
- Each task carries its address (`note`, `line`), `blockId`, `id` (`🆔`), `blockedBy` (`⛔`), `recurrence`, `owner`, `size`, `scheduled`, `priority`, `slipped` and `state`. `text` drops dates, priority, size, slip tags and signifiers.
- Habits: the full result lists `habits`; for a day, `habitsDue` and `habitChecks`. Habit checks are never in the task lists.
- `review_period`: effort per owner, each goal as met, open, missed or dropped, what slipped (and slipped twice), missed tasks with their reasons, habit streaks.
- `read_note`, `list_notes`, `search`: a note in full, for a description, nested subtasks, a table or "needs:" notes.

## Write

**`plan_period`**: a plan's goals, ad-hoc tasks and scheduling. Creates the plan from its template when missing.

```json
{
  "period": "2026-W45",
  "goals": [
    {
      "text": "Talks announced",
      "link": "Talks",
      "size": "L",
      "parent": "2026-11#^conference-delivered"
    }
  ],
  "schedule": [
    {
      "note": "1.Projects/Conference2026/Workstreams/Talks.md",
      "task": "Graphic for Jane Doe",
      "date": "2026-11-03"
    }
  ]
}
```

- No goals in a day plan. `parent` is a goal exactly one level up, as `<period>#^<id>`, from `parentGoals[].blockId`. Use the result's `goalIds` for child goals.
- Every goal and ad-hoc task names its owner (a project, workstream or area) in `link`, or first in `links`. Never put a link, size, date or signifier in `text`.
- Every `date` lies inside `period`. `schedule.task` must match **exactly one** open task in that note: use a distinctive part. For identical lines (`Gym #M` ×4) use `update_task` by `line` or `blockId`.

**`plan_days`**: several days in one preview, `{ "days": { "2026-11-03": { "schedule": [...], "ad_hoc": [...] }, "2026-11-04": {} } }`. Each day works like `plan_period` for a day; `{}` just creates the day plan. Give an ad-hoc task a `date` or it lands unscheduled. One error refuses every day.

**`add_tasks`**: tasks into an existing project, workstream, area or plan note (not an Intermediate Packet, not an archived project).

- `heading` puts them after that section's own lines, above its subheadings; `parent` indents them under an existing task. Not both; neither means the end of the note.
- A heading several sections share is refused with their paths: give it as a path, such as `"Keynotes/AI keynote: Jane Doe"`. A missing heading is created.
- Repeating work takes `recurrence` and only the next `scheduled` date. A habit is `add_habits`.
- Ids are short kebab-case words; `blockedBy` must name an existing `🆔`.

**`update_task`**: change tasks and goals where they stand.

- Address each by `note` and one of `blockId` (best), `line` (needs `versions` on execute) or `task` (a part of the text matching exactly one open task; add `include_closed: true` to fix a ticked task's text).
- `set` changes only the fields given; `null` removes one. `state`: `done`, `cancelled` (dropped), `missed` (no longer possible in time, with an optional `reason`), `open`.
- **Never tick or cancel a `🔁` task**: Tasks writes the next occurrence only when it is ticked in Obsidian. Tell the user to tick it there.
- Habit checks in a day plan are plain tasks: tick one by its `task` text.
- A goal rolled over before 2026-11-02 may have `⏫` before its `↑` parent link, where Tasks doesn't read it: setting `priority: "high"` rewrites it in the right place.

**`add_habits`**: `- <text> 🔁 <rule>` under `## Habits` of a project, workstream or area note. Rules: `every day`, `every weekday`, `every weekend`, `every week on <days>`. `plan_period` for a day and `plan_days` add the day's checks. Change or end a habit with `edit_note` on its definition line.

**`roll_over`**: `{ "period": "2026-W45" }` at the start of the next period. Show the user what slips; after executing, spread the slipped tasks with `plan_days` (they all land on the new period's first day).

**`set_frontmatter`**: `status` (`todo | in-progress | blocked | done` for projects and areas; `draft | ready | in-progress | finished | migrated` for workstreams), `deadline` (`YYYY-MM-DD`), `done_when`.

**`edit_note`**: prose and tables only, by exact `old`/`new` text or one section by `heading`. It refuses any change to a task line (use `add_tasks` or `update_task`) and to frontmatter (use `set_frontmatter`).

**`create_workstream`**: a new workstream in an active project, listed in its project note. Add its tasks after with `add_tasks`.

**`capture` + `file_note`**: a new project (`file_note` to `1.Projects/<P>`), area (`2.Areas`) or task note (to the project or folder workstream). `capture` writes into `0.Inbox` exactly the body given; its preview doesn't show the body, so show the user the body and where it goes. Preview and execute `capture`, then `file_note`; one yes covers both when `file_note` has no collision or warning. These two return no `versions`. Most tasks go into their owner's note with `add_tasks`, not a task note.

**`harvest_workstream`**: for a `finished` workstream, call without `packets` to list candidates, agree with the user which to keep, then preview with `packets` and execute. It marks the workstream `migrated`.

## What no tool can do: the hand edit

No tool ticks a repeating task, deletes a stray note, or moves a task line between notes (use `add_tasks` in the new note and cancel the old one with `update_task`). When a change has no tool, never edit the file yourself. Give the user one block per note to apply in Obsidian, naming the note, the place and what to do, grouped at the end. After they say they're done, re-read `planning_overview` before planning on top of it.
