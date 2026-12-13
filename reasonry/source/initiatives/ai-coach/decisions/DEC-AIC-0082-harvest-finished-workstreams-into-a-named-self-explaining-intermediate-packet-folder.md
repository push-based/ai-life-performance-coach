---
doc_type: decision
id: DEC-AIC-0082
title: "Harvest finished workstreams into a named, self-explaining Intermediate Packet folder"
summary: "harvest_workstream creates or updates (mode: create | update) one named folder 1.Projects/<P>/Intermediate Packets/<Name>/ structured like a workstream (<Name>.md front note, tasks.md, posts.md, banners/, photos/event/, photos/speakers/), prefixes copied files with the workstream name, disambiguates bare links in both packet and source notes, strips duplicate H1 headings, and supports extending with new lessons/files or removing obsolete items/files when closing a workstream created from an existing packet. Refines DEC-KI-0062 Decision 13."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-13
links: ["DEC-KI-0062","DEC-AIC-0030","DEC-AIC-0076","DEC-AIC-0081"]
tags: ["kind/decision","topic/vault-mcp","topic/planning-skills"]
---

# DEC-AIC-0082: Harvest finished workstreams into a named, self-explaining Intermediate Packet folder

## Context

Under DEC-KI-0062 Decision 13, `harvest_workstream` wrote each packet note and every copied file directly into `1.Projects/<P>/Intermediate Packets/`. _Source: DEC-KI-0062 §Decision_ During the first real harvest of a folder meetup workstream (`Bielsko-Biała 2026-12-03` @ 2026-12-11, issue #113), that flat layout produced three disconnected packet notes and five unprefixed images (`event.png`, `all-speakers.png`, `speaker-*.png`) with no reuse guide, timeline, or asset-making instructions.

Making the result usable months later required ten manual edits: grouping everything into `Intermediate Packets/Meetup/`, mirroring a workstream layout (`Meetup.md`, `tasks.md`, `posts.md`, `banners/`, `photos/event/`, `photos/speakers/`), adding reuse steps, timeline, lessons and asset-generator docs, prefixing copied files with the workstream name to prevent Obsidian filename collisions, disambiguating bare links like `[[posts#Event announcement|posts]]` in both packet and source notes, and stripping duplicated H1 headings (reported: maintainer, 2026-12-11, issue #113).

## Decision

1. **One named folder per harvest.** `harvest_workstream` takes a single `packet` input with `name` and writes into `1.Projects/<P>/Intermediate Packets/<name>/` instead of flat loose notes. The folder contains a self-explaining front note `<name>.md` (description, source workstream link, reuse steps, timeline table, how assets were made, table of contents, and embedded banners), `tasks.md` (reset checklist and lessons for next time), `posts.md` (reusable texts), and subfolders `banners/`, `photos/event/`, `photos/speakers/` (plus `assets/` for other files). This refines DEC-KI-0062 Decision 13. _Source: DEC-KI-0062 §Decision_

2. **Create and update modes (`mode: 'create' | 'update'`).** `create` (default) writes a new folder and refuses collisions when `Intermediate Packets/<name>/` already exists. When closing a workstream that was created from an existing Intermediate Packet, `mode: 'update'` extends that packet folder instead of creating a duplicate: it appends new lessons (`tasks.lessons`), checklists/texts (`tasks.from`, `posts.from`), reuse steps, timeline rows, asset docs, and prefixed files, records `updated: <today>` and provenance on the front note, refreshes the `## Contents` table, and supports removing outdated lines (`tasks.remove`, `posts.remove`), obsolete files (`removeFiles`, cleaning up matching embeds and empty subfolders), or unused notes (`removeNotes`, excluding the front note).

3. **Workstream-prefixed file copies and rewritten embeds.** Copied files are prefixed with a normalized slug of the workstream name (dropping a trailing `YYYY-MM-DD`, e.g. `bielsko-biala-event.png`) so they never collide with source filenames in Obsidian. Embeds in copied packet notes are rewritten to point to the prefixed copies.

4. **Path-disambiguated links and clean headings.** When creating `tasks.md` or `posts.md` makes a bare wikilink (such as `[[posts#Event announcement|posts]]`) ambiguous across the vault, `harvest_workstream` rewrites that link to the shortest unique path link in both the packet notes and the source workstream notes. Leading H1 headings of copied whole notes are stripped so packet headings are not duplicated.

5. **Whole-folder archival.** `archive_project` moves `1.Projects/<P>/Intermediate Packets/` recursively to `3.Resources/Intermediate Packets/<P>/`, preserving `<name>/` and all its subfolders intact.

6. **Harvest interview in `organize-projects`.** Before previewing a harvest, `organize-projects` (`Finish a workstream`) checks `existingPackets`. For a new packet it runs a five-question interview (name/purpose/reuse steps, lessons, how assets were made, file placement, timeline); when updating an existing packet it asks what new lessons/findings to add, what to extend, and what outdated items or files to remove.

## Consequences

**Positive**

1. A harvested Intermediate Packet folder is self-explaining months later without opening the original workstream.
2. Prefixing copied files eliminates Obsidian filename collisions and accidental relinking against the source workstream.
3. Disambiguating bare links in both packet and source notes keeps the vault link graph clean.

**Negative**

1. `harvest_workstream` replaces its previous flat `packets[]` array parameter with a structured `packet` object, requiring callers and tests to pass the new shape.
2. Harvesting takes a brief five-question interview rather than a single one-line prompt.

## Alternatives Considered

1. **Keep flat `packets[]` and add an optional `folder` field.** Rejected: one packet per file type still splits banners, posts and checklists into separate unlinked notes without a unifying front note.
2. **Keep original filenames inside subfolders without prefixing.** Rejected: Obsidian resolves `![[event.png]]` vault-wide by filename, so identical names in `Workstreams/` and `Intermediate Packets/` collide and get auto-renamed on move.

## Links

- DEC-KI-0062: refined; Decision 13's flat Intermediate Packets become named, workstream-structured folders.
- DEC-AIC-0030: `organize-projects` and `vault-planning` skills updated with the five-question interview and folder layout.
- DEC-AIC-0076: folder workstream conventions (`tasks.md`) mirrored by the packet folder.
- DEC-AIC-0081: finished workstreams harvested from `1.Projects/<P>/Completed/` link back via `[[Completed/<Name>/tasks|<Name>]]`.
