# ai-coach Initiative Rules

Local rules for `reasonry/source/initiatives/ai-coach/`. These extend (and take precedence over) `reasonry/AGENTS.md` for this initiative.

## Ownership & Review Defaults

- Use team names, never individual names:
  - `owners: ["PushBased"]`
  - `reviewers: ["Maintainers"]`

## Controlled Tags & Summaries

- Every decision must carry `kind/decision` plus one or more controlled topic tags from `initiative.json`:
  - `topic/architecture`, `topic/coach-sparring`, `topic/cli`, `topic/vault-mcp`, `topic/planning-skills`, `topic/vault-view`, `topic/docs`, `topic/governance`.
- Always provide a concise 1–2 sentence `summary` in frontmatter (`summary` carries search resolution weight `7`).

## Cross-References & Supersession

- Never link to a `superseded` decision in `links:` — link its active replacement instead.
- Do not repeat a superseded ID inside `links:` when the supersession metadata already captures the relationship.
- Never rewrite an accepted decision; supersede it with a new `DEC-AIC-*` via `npx reasonry upsert` and `transition_status`.

## Brownfield PRDs (`reasonry/output/documents/prd/`)

- Both Tier 1 and Tier 2 New Feature PRDs created by the `create-issue` skill (`DEC-AIC-0068`) live in `reasonry/output/documents/prd/<slug>.md`.
- Trace every non-obvious architectural constraint or preserved-behavior claim to its governing source document as `_Source: <ID> §<Section>_`.
- Promote major cross-cutting architectural unknowns from a PRD's `## Open Questions` into `questions/` (`Q-AIC-*`) when formal resolution is needed before implementation.
