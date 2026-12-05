---
doc_type: decision
id: DEC-AIC-0064
title: "Group the vault domain and application by the MCP tool groups and move pure reading and climb rules into the domain"
summary: "Amends DEC-AIC-0052: libs/vault/domain and libs/vault/application are grouped by the vault server's four tool groups (notes, reading, climb, planning). Pure reading, climb and period rules move from the application into new domain folders reading/ and climb/ (sessions/ becomes climb/) and planning/, and each application group depends only on the application's shared/ and ports/ and on the domain."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-03
tags: ["kind/decision", "topic/vault-mcp", "topic/architecture"]
links: ["DEC-AIC-0001", "DEC-AIC-0011", "DEC-AIC-0051", "DEC-AIC-0052", "DEC-AIC-0061"]
---

# DEC-AIC-0064: Group the vault domain and application by the MCP tool groups and move pure reading and climb rules into the domain

## Context

DEC-AIC-0052 split the vault into hexagonal `domain` and `application` libraries. Since then the same vault features are grouped four different ways (observed: repository @ 2026-12-03):

- `libs/vault/domain`: `note/`, `vault/`, `sessions/`, `planning/`.
- `libs/vault/application`: 13 side-by-side folders (`scan`, `search`, `filing`, `note-edits`, `convert`, `distill`, `concept`, `climb`, `climb-writes`, `record`, `plans`, `harvest`, `vault`).
- The `Vault` facade's slices: `sessions`, `filing`, `planning`, `climb`, where `filing` held most reading operations and `sessions` backed the server's climb tools.
- `apps/vault-mcp-server/src/mcp/`, which users see as tools: `notes`, `reading`, `climb`, `planning`.

Several application modules were pure rules with no I/O and no planning: the climb's evidence, progress and structure rules, quote location and passage checks, mark parsing and reading progress, the concept-note format, and plan periods. They sat in the application only because the domain had no reading or climb folder, and other application folders reached across to them, so `climb`, `search` and `record` depended on `concept` and `distill`, and `convert`, `concept` and `climb-writes` depended on `filing` only for `safeName`.

## Decision

1. **Both libraries use the vault server's four tool groups as their vocabulary**: notes, reading, climb and planning.
2. **`libs/vault/domain` gains `reading/` and `climb/`**:
   - `reading/`: raw-resource paths, mark parsing and editing, reading progress, quote location and passage checks, and the concept-note format, moved from the application.
   - `climb/`: the former `sessions/` (sessions, mastery, the Tier 2 payload) plus the climb's evidence, progress and structure rules, moved from the application.
   - `planning/` gains the period rules (`isoWeekOf`, `periodOf`, `nextPeriod`, …).
   Domain folders depend one way: `note` ← `vault` ← `reading` ← `climb`, and `planning` on `note` and `vault` only.
3. **`libs/vault/application` is grouped into `notes/`, `reading/`, `climb/`, `planning/`, `shared/`, `ports/` and `vault/`.** `shared/` holds what several groups write with: `safeName`, note writes and version checks, generic note-edit plumbing, frontmatter edits and plan templates. Each group depends only on `shared/`, `ports/` and the domain, never on another group. `vault/` is the composition: `createVault`, its runtime and one slice per group (`notes`, `reading`, `climb`, `planning`).
4. **Every folder is re-exported through its own `index.ts`.** The 105 names that moved stay public, now exported by `@ai-coach/vault-domain` instead of `@ai-coach/vault-application`, and their consumers import them from there.

DEC-AIC-0052's architecture otherwise holds: the domain is pure, the application has no npm or Node imports, planners read a `VaultTree` snapshot, and only the execute step writes.

## Consequences

- A change to one tool group touches the same-named folder in the server, the application and, for its rules, the domain.
- The application groups can be read and tested on their own; a cross-group dependency now shows up as an import from another group and fails review.
- Pure rules are tested in the domain without a `NoteStore`.
- Code that imported the moved rules from `@ai-coach/vault-application` (vault-mcp-server and vault-adapter-view) imports them from `@ai-coach/vault-domain`.
- Three placements differ from the server's tool groups: `extend_concept` is served under reading but its planner lives in the application's `climb/`, because it refreshes climbs; `create_workstream` is served under notes but lives in `planning/`, because it edits the planning model; and `set_frontmatter` lives in `shared/`, because planning's harvest uses it too.

## Alternatives Considered

- **Regroup only the application and leave the rules where they are.** Rejected: `climb`, `notes` and `reading` would keep depending on each other through pure rules, so the groups would not be independent.
- **Keep `sessions/` as its own domain folder next to a new `climb/`.** Rejected: sessions, mastery and the Tier 2 payload serve the climb tools (`record_session`, `due_for_review`, `tier2_payload`), and a separate folder would split one group in two.
- **Re-export the moved names from `@ai-coach/vault-application` too.** Rejected: two packages exporting the same rule hides which layer owns it.
