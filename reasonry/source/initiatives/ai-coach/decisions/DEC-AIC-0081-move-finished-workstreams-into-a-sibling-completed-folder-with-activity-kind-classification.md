---
doc_type: decision
id: DEC-AIC-0081
title: "Move finished workstreams into a sibling Completed folder with activity kind classification"
summary: "When a workstream's status is set to finished, set_frontmatter moves it from 1.Projects/<P>/Workstreams/ into a sibling 1.Projects/<P>/Completed/ folder and rewrites vault links to its new path. Completed workstreams stay flat inside Completed/ with an optional kind frontmatter field (repeatable or milestone), keep their project ownership for overview, reviews and harvesting, and refine DEC-AIC-0076 and DEC-KI-0062 Decision 3."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-13
links: ["DEC-KI-0062","DEC-AIC-0030","DEC-AIC-0058","DEC-AIC-0076"]
tags: ["kind/decision","topic/vault-mcp","topic/planning-skills"]
---

# DEC-AIC-0081: Move finished workstreams into a sibling Completed folder with activity kind classification

## Context

Under DEC-KI-0062 Decision 3 and DEC-AIC-0076, every workstream lives in `1.Projects/<P>/Workstreams/` regardless of status. _Source: DEC-KI-0062 §Decision_; _Source: DEC-AIC-0076 §Decision_ Once a workstream reaches `finished` or `migrated`, it remains beside active workstreams, so `Workstreams/` no longer shows at a glance what is still in progress (observed: `meet.js Summit 2027/Workstreams/` @ 2026-12-12, issue #112).

On 2026-12-13, the maintainer requested placing completed workstreams in a sibling `1.Projects/<P>/Completed/` directory at the same level as `Workstreams/` and `Intermediate Packets/`, and distinguishing two kinds of completed activities inside it: repeatable activities performed throughout a project that can later be automated, and periodic activities that serve as project milestones (reported: maintainer, 2026-12-13, issue #112).

## Decision

1. **Finished workstreams move to a sibling `1.Projects/<P>/Completed/` folder.** When `set_frontmatter` sets an active workstream's `status` to `finished`, it previews and executes moving the workstream out of `1.Projects/<P>/Workstreams/` into `1.Projects/<P>/Completed/`: a folder workstream moves as `Completed/<Name>/` (keeping `tasks.md` as its main note) and a single-note workstream moves as `Completed/<Name>.md`. This refines DEC-AIC-0076 and DEC-KI-0062 Decision 3. _Source: DEC-AIC-0076 §Decision_

2. **Links across the vault are rewritten in the same write.** Moving a workstream updates wikilinks and markdown links across editable vault notes that would otherwise break. Folder workstreams in `Completed/` link as `[[Completed/<Name>/tasks|<Name>]]` (or full vault path when ambiguous); single-note workstreams keep `[[<Name>]]` when unambiguous.

3. **Completed workstreams stay flat in `Completed/` and carry an optional `kind` frontmatter field.** Valid values are `repeatable` (ongoing activities performed throughout the project that are candidates for later automation) and `milestone` (bounded, periodic activities used as project milestones). Keeping `Completed/` flat avoids extra path depth and keeps link rewriting uniform.

4. **Completed workstreams remain owned by their project.** `planning`, `planning_overview`, `review_period` and `harvest_workstream` read workstreams from both `Workstreams/` and `Completed/`. Tasks keep their project and workstream owner, reviews still count effort, and `harvest_workstream` harvests directly from `Completed/`.

## Consequences

**Positive**

1. `Workstreams/` shows only active workstreams at a glance, and `Completed/` can never be mistaken for a workstream folder.
2. Links across plans, project notes and Intermediate Packets stay valid when a workstream finishes, without manual repair.
3. Completed workstreams can be filtered or analyzed later by `kind` (`repeatable` vs `milestone`) without changing directory depth.

**Negative**

1. `set_frontmatter` now performs directory/file moves and cross-vault link rewrites when setting a workstream's status to `finished`, widening its write blast radius (mitigated by mandatory preview and version checks).
2. A project can no longer hold two different workstreams of the same name across `Workstreams/` and `Completed/`.

## Alternatives Considered

1. **Nest `Completed/` inside `Workstreams/` (`Workstreams/Completed/`).** Rejected by the maintainer on 2026-12-13: a sibling `Completed/` folder matches `Intermediate Packets/` and avoids special-casing `Completed` as a non-workstream directory inside `Workstreams/`.
2. **Split `Completed/` into two subfolders (`Completed/Repeatable/` and `Completed/Milestones/`).** Rejected in favor of a flat `Completed/` directory with a `kind` frontmatter field so moves, link paths and harvesting stay uniform.
3. **Leave finished workstreams in `Workstreams/` and filter only in tools.** Rejected because the vault is navigated directly in Obsidian's file explorer.

## Links

- DEC-KI-0062: refined; Decision 3 now splits active workstreams (`Workstreams/`) from finished/migrated ones (`Completed/`).
- DEC-AIC-0076: refined; folder workstream links generalize to `[[Completed/<Name>/tasks|<Name>]]` once moved.
- DEC-AIC-0030: planning skills updated to describe `Completed/` and `kind`.
- DEC-AIC-0058: workstream statuses (`finished` triggers the move to `Completed/`).
