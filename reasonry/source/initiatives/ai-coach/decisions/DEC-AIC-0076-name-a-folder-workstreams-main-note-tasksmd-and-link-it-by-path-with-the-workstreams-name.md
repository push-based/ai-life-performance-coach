---
doc_type: decision
id: DEC-AIC-0076
title: "Name a folder workstream's main note tasks.md and link it by path with the workstream's name"
summary: "A folder workstream's main note is Workstreams/<Name>/tasks.md instead of a note named after its folder; the workstream keeps its folder's name, the vault tools write links to it as [[Workstreams/<Name>/tasks|<Name>]] and still accept its bare name as input, and a folder workstream holding only <Name>/<Name>.md gets a warning to rename it. This refines DEC-KI-0062 Decision 3."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-11
links: ["DEC-KI-0062","DEC-AIC-0030","DEC-AIC-0058"]
tags: ["kind/decision","topic/vault-mcp","topic/planning-skills"]
---

# DEC-AIC-0076: Name a folder workstream's main note tasks.md and link it by path with the workstream's name

## Context

DEC-KI-0062 Decision 3 splits a project into workstreams under `Workstreams/`: one note, `Workstreams/<Name>.md`, or a folder whose main note has the folder's name, `Workstreams/<Name>/<Name>.md`. _Source: DEC-KI-0062 §Decision_ The vault server finds a folder workstream's note, status and area through that file (observed: `units()` in `libs/vault/domain/src/lib/planning/build-planning.ts` and `workstreamMainNotePath()` in `plan-paths.ts` @ 2026-12-11).

Folder workstreams now hold posts, banners and event photos beside their tasks, for example a meetup's `meet.js Bielsko-Biała 2026-12-03/` with `posts.md`, `banners/` and `photos/` (observed: maintainer's vault @ 2026-12-11). In such a folder the main note repeats the folder's long name and does not say what it holds. On 2026-12-11 the maintainer asked for the main note to be called `tasks.md` (reported: maintainer, 2026-12-11, issue #102).

Obsidian resolves `[[Name]]` by file name, so once the note is `tasks.md` a bare `[[<Name>]]` link no longer opens it, and `[[tasks]]` is ambiguous between workstreams.

## Decision

1. **A folder workstream's main note is `Workstreams/<Name>/tasks.md`.** Its frontmatter carries the workstream's `status` and `area` as before. The workstream keeps its folder's name in planning, reviews and plan queries. Single-note workstreams, `Workstreams/<Name>.md`, are unchanged. This refines DEC-KI-0062 Decision 3. _Source: DEC-KI-0062 §Decision_

2. **`<Name>/<Name>.md` is no longer a folder workstream's main note.** A folder workstream that has it and no `tasks.md` still counts as the workstream, without a note, and planning warns with the path to rename it to. The maintainer chose this over accepting both names (reported: maintainer, 2026-12-11).

3. **The vault tools write links to a folder workstream as `[[Workstreams/<Name>/tasks|<Name>]]`.** The path resolves in Obsidian and the link reads as the workstream's name. When that path is ambiguous across projects, the link names the note's full vault path with the same alias. `create_workstream` with `folder: true` writes `<Name>/tasks.md` and lists it in the project note this way, and `plan_period`, `plan_days` and `add_tasks` write goal and task links the same way.

4. **The tools still accept a folder workstream's bare name as a link.** A link or input `<Name>` resolves to `<Name>/tasks.md` when no note is called `<Name>`, so the planning skills and existing plans that link `[[<Name>]]` keep their owner.

## Consequences

**Positive**

1. A folder workstream reads as what it holds: `tasks.md`, `posts.md`, `banners/`, `photos/`.
2. Links the tools write open the workstream's tasks in Obsidian and show its name.

**Negative**

1. Every existing folder workstream must be renamed by hand to `tasks.md`, and links to it updated; until then it shows without a note and a warning.
2. A hand-written `[[<Name>]]` link to a folder workstream counts for the tools but shows as unresolved in Obsidian.
3. Every folder workstream has a file called `tasks.md`, so Obsidian's quick switcher and file tabs show many notes of the same name.

## Alternatives Considered

1. **Accept both `tasks.md` and `<Name>/<Name>.md`.** Rejected by the maintainer on 2026-12-11: one layout keeps the vault uniform.
2. **Keep `[[<Name>]]` links and resolve them only in the tools.** Rejected: the links would show as unresolved in Obsidian, where the maintainer reads the plans.
3. **Add `aliases: [<Name>]` to each `tasks.md`.** Rejected: Obsidian resolves an alias only when no file has that name, the frontmatter would repeat the folder name, and every rename would need the alias edited too.

## Links

- DEC-KI-0062: refined; Decision 3's folder workstream main note becomes `tasks.md`.
- DEC-AIC-0030: the planning skills, whose conventions name the main note.
- DEC-AIC-0058: workstream statuses, now read from `tasks.md` for a folder workstream.
