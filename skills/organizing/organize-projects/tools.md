# Organizing tools (`organizing` profile)

These `life-vault` tools extend `skills/planning/vault-planning/tools.md` for creating projects, workstreams, and areas, harvesting finished workstreams, and archiving completed projects.

**`create_workstream`**: a new workstream in an active project, listed in its project note. Add its tasks after with `add_tasks`.

**`capture` + `file_note`**: a new project (`file_note` to `1.Projects/<P>`), area (`2.Areas`), or standalone task note (to the project or folder workstream). `capture` writes into `0.Inbox` exactly the body given; its preview doesn't show the body, so show the user the body and where it goes. Preview and execute `capture`, then `file_note`; one yes covers both when `file_note` has no collision or warning. These two return no `versions`. Most tasks go into their owner's note with `add_tasks`, not a task note.

**`harvest_workstream`**: for a `finished` workstream, call without `packets` to list candidates, agree with the user which to keep, then preview with `packets` and execute. It marks the workstream `migrated`.

**`archive_project`**: when every workstream in a project is finished or migrated, ask which knowledge notes to keep in `3.Resources/` (DEC-AIC-0022), preview, confirm, and execute. Its Intermediate Packets move to `3.Resources/Intermediate Packets/<P>/`.
