<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->

# Issues

All work starts from a GitHub issue shaped against `.github/ISSUE_TEMPLATE/*.yml` (`bug_report.yml`, `enhancement.yml`, `new_feature.yml`) using Conventional Commits titles and aligned labels (`bug`, `enhancement`, `feature`) (DEC-AIC-0067, DEC-AIC-0068). Use the `create-issue` skill (`.agents/skills/repo/create-issue/SKILL.md`) to facilitate Bug, Enhancement, or two-stage brownfield New Feature reports, capture browser screenshots to `/tmp/issue-screenshots/` without committing images to git, write New Feature PRDs to `reasonry/output/documents/prd/<slug>.md` (citing `reasonry/source/` via `_Source: <ID> §<Section>_`), preview the full output, and publish via `gh issue create` only after explicit confirmation.

# Architecture decisions

Every important or major change ships with a decision record in the knowledge base in `reasonry/`, in the same commit; DEC-AIC-0001 lists what counts, DEC-AIC-0065 (superseding DEC-AIC-0049) sets up the `@push-based/reasonry` workspace, and DEC-AIC-0075 defines the Reasonry v2 Decision – Question – Evidence workflow. `reasonry/` is a [Reasonry](https://github.com/push-based/reasonry) workspace (`@push-based/reasonry`): read `reasonry/AGENTS.md` and `reasonry/source/initiatives/ai-coach/AGENTS.md` before working in it. Under `reasonry/source/initiatives/ai-coach/`, record durable choices in `decisions/` (`DEC-AIC-*`), open cross-cutting unknowns in `questions/` (`Q-AIC-*`), and spikes, benchmarks, PoCs, or technical references in `evidence/` (`EVID-AIC-*`, rather than inline inside PRDs); untrusted raw inputs go in `reasonry/source/raw/` and corpus defect reports in `reasonry/source/reports/`. When a `DEC-AIC-*` settles a `Q-AIC-*`, list it in `resolves:` and transition the question to `resolved` (`succeeded_by:`); cite supporting `EVID-AIC-*` via flat `links:`. Find and read documents with the `reasonry-keeper` MCP server (`search`, `read_document`), write with `upsert_document` or `npx reasonry upsert` (never by copying a file), and never rewrite an accepted decision: supersede it with a new one. Run `npm run kb:check` (`npx reasonry check --strict`) after changing it. Source code carries no comments (DEC-AIC-0011).

# Commits

Commit messages follow Conventional Commits (DEC-AIC-0033): `type(scope): subject`, with type one of `feat`, `fix`, `docs`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `style` or `revert`, an optional scope naming the Nx project (`domain`, `cli`, `docs`, …), and a lower-case imperative subject without a full stop. A breaking change adds `!` after the type and a `BREAKING CHANGE:` footer. CI checks every commit in a pull request with commitlint; run `npx commitlint --from origin/main` to check locally.

# Documentation

Each kind of doc has one home (DEC-AIC-0060, extended by DEC-AIC-0066): `README.md` (governed by the `root-readme` skill) is the user-facing product front door, `docs/guide/` is how to use ai-coach (commands, configuration, privacy, troubleshooting, glossary), `CONTRIBUTING.md` is how to work on it, `docs/architecture.md` and package READMEs (`apps/*/README.md`, `libs/*/*/README.md`, governed by the `package-readme` skill) are how it is built, `skills/` holds product agent skills grouped by domain (`planning/`, `organizing/`, `deciding/`) while `.agents/skills/` holds contributor skills (`repo/`, `nx/`), with `.agents/skills.json` and `.claude/skills/` wiring discovery, `reasonry/` is why. Change a command or setting in its guide page, not the README. Write for a newcomer: say who the page is for, use "you" and short sentences, and link terms to `docs/guide/glossary.md`. Run `npx nx build docs` after editing docs; it fails on broken links.
