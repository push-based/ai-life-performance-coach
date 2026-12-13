---
name: organize-projects
description: Shape the structure planning hangs on in the life vault - create a project (with deadline and definition of done), a workstream, or an area; check the structure for gaps; finish a workstream and harvest its Intermediate Packets. Use when the user says "new project", "start a workstream for X", "add an area", "set up Meetups 2027", "this workstream is done", or when a task or goal has no owner to link.
argument-hint: '<project | workstream | area | harvest> <name>'
---

# Organize projects, workstreams and areas

First read `tools.md` beside this file and the `vault-planning` skill (`../../planning/vault-planning/SKILL.md`) with its companion files. Every goal and task must link a project, workstream or area, so this skill comes first whenever planning finds work with no home.

## Decide what it is

| It is a        | when                                           | Example                                  |
| -------------- | ---------------------------------------------- | ---------------------------------------- |
| **Project**    | it has an end and a definition of done         | Conference2026, Meetups 2027             |
| **Workstream** | it is a part of a project, finished on its own | Marketing, Meetup 2026-12-10, Deep clean |
| **Area**       | it is a standard kept up with no end           | Health, Home, Finances                   |

One-off effort is a workstream; repeating upkeep is an area. A project with one workstream is fine. A workstream holds no workstreams. Check `planning_overview` first that nothing with the same or a close name exists.

## Create a project

Settle with the user: the name, `deadline`, and `done_when` (one sentence a stranger could check), the workstreams it starts with, and a one-paragraph purpose.

`capture` title `<P>`, body:

```markdown
---
status: in-progress
deadline: 2027-12-31
done_when: Every meetup of 2027 held
---

# Meetups 2027

<purpose>

## Workstreams
```

then `file_note` to `1.Projects/<P>`. Then create each workstream as below; `create_workstream` fills the `## Workstreams` list.

For a **recurring yearly project** (`rules.md`), also add the hand-off task to start the year after, with `add_tasks` into the project note once it is filed: `{text: "Start the Meetups <year+1> project", scheduled: "<year+1>-01-01"}`.

## Create a workstream

Settle: the project, the name, `status` (`draft`, `ready`, `in-progress`, `finished` or `migrated`, default `draft`), one paragraph on what it delivers and when it is done, a link to its area if it has one, and its first tasks (shaped as in `add-task`, with full Tasks syntax: sizes, dates, `🔁`, `🆔`/`⛔`, subtasks).

A note workstream holds its tasks in one note; a **folder** workstream (`Workstreams/<W>/tasks.md`) can later receive task notes, pictures and files beside its `tasks.md`. Prefer a folder when the workstream will collect files or many batches of tasks (Marketing); a note when it is a single list (Deep clean).

`create_workstream {project, name, folder, status, description, area}` writes the note with its frontmatter and lists it under the project note's `## Workstreams`. Then `add_tasks` into it with its first tasks, under the headings it needs:

```json
{
  "note": "1.Projects/Meetups 2026/Workstreams/Meetup 2026-12-10.md",
  "heading": "Speakers",
  "tasks": [
    {
      "text": "Confirm two speakers",
      "size": "M",
      "scheduled": "2026-11-16",
      "id": "speakers"
    },
    {
      "text": "Speaker graphics",
      "size": "S",
      "scheduled": "2026-11-23",
      "blockedBy": ["speakers"]
    }
  ]
}
```

The `add_tasks` preview can only run once the workstream note exists: execute `create_workstream`, then preview the tasks. One yes covers both when the user saw the tasks with the workstream.

## Create an area

`capture` title `<A>`, body: `# <A>`, one paragraph on the standard it keeps, links to the workstreams that carry its habits this year, and a `## Cycles` section with 🔁 tasks if it has upkeep. Then `file_note` to `2.Areas`.

## Check the structure

On request, or when a planning skill finds trouble, list from `planning_overview`:

- projects without `deadline` or `done_when`, and workstreams and areas without `status`;
- projects with all workstreams `finished` or `migrated`: ready to close;
- workstreams `finished`: ready to harvest;
- open tasks with no size;
- notes the planner warns about.

Fix what the user agrees to: `set_frontmatter` for a missing `status`, `deadline` or `done_when`, `update_task` for a missing size, `edit_note` for a missing description. Show all previews together, one **ask**.

## Finish a workstream

1. Show its open tasks first; each is done (`update_task` `state: "done"`), dropped (`state: "cancelled"`) or moved elsewhere. Then `set_frontmatter {note, set: {status: "finished"}}` (optionally with `kind: "repeatable"` for ongoing activities that can later be automated, or `kind: "milestone"` for periodic milestone deliverables). Setting `status: "finished"` moves the workstream from `1.Projects/<P>/Workstreams/` into `1.Projects/<P>/Completed/` and rewrites links to it across the vault.
2. Call `harvest_workstream {project, workstream}` (without `packet`) to list candidates (notes, checklists, and files) and `existingPackets` already in `1.Projects/<P>/Intermediate Packets/`.
3. Check whether this workstream was created from an existing Intermediate Packet (or matches one in `existingPackets`).
   - **Creating a new Intermediate Packet (`mode: "create"`, default):** run a short five-question interview so the harvested folder makes sense six months later without the original workstream:
     - **Name and purpose**: what should the packet folder be named (e.g. `Meetup`), and in one paragraph what is it for and when should it be reused (plus ordered reuse steps)?
     - **Lessons for next time**: what was missing or would be done differently next time? Add those items to the `tasks.md` checklist (`tasks.lessons`).
     - **How assets were made**: for each kind of asset (banners, graphics, slides, etc.), which tools, URLs, or workflows produced them, and when to use which (`assets`)?
     - **File placement**: which candidate files should be copied into `banners/`, `photos/event/`, `photos/speakers/`, or `assets/` (`files`), and which notes/sections belong in `tasks.md` (`tasks.from`) vs `posts.md` (`posts.from`)?
     - **Timeline**: when does each step happen relative to the event or deadline (e.g. `T-3 weeks`, `T-1 week`, `Day of`, `T+1 day`) (`timeline`)?
   - **Updating an existing Intermediate Packet (`mode: "update"`):** read the existing packet folder first, then ask:
     - **New lessons & findings**: what new checklist items, lessons (`tasks.lessons`), reuse steps (`reuseSteps`), timeline entries (`timeline`), or asset notes (`assets`) came out of this run?
     - **Extensions**: which new notes/sections (`tasks.from`, `posts.from`) or prefixed example files (`files`) should be added?
     - **Removals**: which outdated checklist/post lines (`tasks.remove`, `posts.remove`), obsolete files (`removeFiles`), or unused notes (`removeNotes`) should be deleted?
4. Preview `harvest_workstream` with `packet`, show the whole folder (`1.Projects/<P>/Intermediate Packets/<name>/`, including added/updated notes, copied files, and any deletions), **ask**, then execute. Executing writes or updates the folder, disambiguates any bare links in both the packet and source workstream, and sets the workstream's status to `migrated`.
5. When the whole project is done, archiving it (`archive_project`, DEC-AIC-0022 for which knowledge notes to keep) moves `Intermediate Packets/<name>/` whole to `3.Resources/Intermediate Packets/<P>/<name>/`.
