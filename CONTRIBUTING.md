# Contributing

How to build, test and change ai-coach. For how it's put together, read [docs/architecture.md](docs/architecture.md) first; for why, the [decision records](reasonry/README.md).

## Issues

Start every change from a [GitHub issue](https://github.com/push-based/ai-life-performance-coach/issues/new/choose). Issues are the planning entry point for both contributors and maintainers, so work stays scoped and verifiable before code is written.

Blank issues are disabled (`.github/ISSUE_TEMPLATE/config.yml`). Pick the form that matches what you want to change:

| Issue form      | Template file                            | Auto-label    | When to use it                                                                                                                                                        |
| --------------- | ---------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bug Report**  | `.github/ISSUE_TEMPLATE/bug_report.yml`  | `bug`         | Something is broken, crashes, or regressed. Include reproduction steps, expected behavior, and screenshots or terminal output when helpful.                           |
| **Enhancement** | `.github/ISSUE_TEMPLATE/enhancement.yml` | `enhancement` | Something already works, but can be improved functionally, visually, or in DX/workflow. Include current behavior, visuals of the current state, and desired behavior. |
| **New Feature** | `.github/ISSUE_TEMPLATE/new_feature.yml` | `feature`     | You are proposing a new capability or user flow. Spell out the problem, proposed flow, scope and preserved behavior, non-goals, and acceptance criteria.              |

Issues can also carry secondary labels such as `documentation`, `refactor`, `architecture`, or `good first issue`. Reference the issue number in your pull request (for example, `Closes #123`).

When working from an AI coding agent, use the `create-issue` skill (`.agents/skills/repo/create-issue/SKILL.md`, [DEC-AIC-0067](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0067-adopt-an-issue-first-planning-workflow-with-the-create-issue-multi-agent-skill-and-zero-bloat-screenshot-attachment.md), [DEC-AIC-0068](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0068-extend-create-issue-with-a-two-stage-brownfield-new-feature-shaping-and-schema-driven-prd-workflow.md)). It routes between Bug, Enhancement, and New Feature, captures browser screenshots to `/tmp/issue-screenshots/` (never committed to git), previews everything, and publishes via `gh issue create` only after you confirm.

### Feature shaping, PRDs and Reasonry

Bugs and enhancements are quick to scope directly in a GitHub issue. New features go through a two-stage brownfield workflow before code is written:

1. **Shape the feature**: `create-issue` inspects the existing packages, `docs/architecture.md`, and `reasonry/` decisions, then walks you through motivation, surface boundaries, `FR-NNN` requirements (`new` / `modified` / `preserved`), Given/When/Then acceptance criteria, a Socratic challenge on each requirement, domain rule deltas, and non-goals. Multi-session drafts stay in `/tmp/issue-shaping/<slug>.md` (never committed).
2. **Write the PRD in Reasonry's `output/` layer**: both focused (Tier 1) and large multi-package (Tier 2) features save their PRD to `reasonry/output/documents/prd/<slug>.md` and link it to the GitHub issue created with `gh issue create --label feature`. Every non-obvious architectural constraint cites its source in `reasonry/source/` as `_Source: <ID> §<Section>_` (see `reasonry/AGENTS.md`).
3. **Keep gaps and evidence in their right homes**: unresolved questions stay verbatim in `## Open Questions` rather than being guessed; major cross-cutting architectural unknowns can be promoted into `reasonry/source/initiatives/ai-coach/questions/` (`Q-AIC-*`). Spikes, benchmarks, model evaluations, and PoCs belong in `reasonry/source/initiatives/ai-coach/evidence/` (`EVID-AIC-*`) and are cited from the PRD (`_Source: EVID-AIC-NNNN §Result (evidence, active)_`) rather than embedded inline.
4. **Record durable decisions when you build**: the PRD captures what to build; once you implement the feature, the lasting architectural choices ship as an accepted `DEC-AIC-*` record in `reasonry/source/initiatives/ai-coach/decisions/` that settles any promoted `Q-AIC-*` via `resolves:` (plus transitioning the question to `resolved` with `succeeded_by:`) and cites supporting `EVID-AIC-*` via `links:` (see [Decision records](#decision-records)).

### Contributor agents and delivery skills

For the post-issue engineering loop, the repository provides four dedicated contributor agents defined in `.agents/definitions/*.json` and synchronized into `.agents/agents/` (Antigravity) and `.claude/agents/` (Claude Code) via `npm run agents:sync` (`npm run agents:check` verifies zero drift):

| Agent              | Skills                                                                                                 | Scope                                                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `planner`          | `create-issue`, `frame`, `research`, `plan`, `nx-workspace`                                            | Shape issues/PRDs, challenge framing, run source-backed codebase/`reasonry/` research, and draft phased plans.                          |
| `product-designer` | `ui-design-research`, `ui-audit`                                                                       | Proactive UX/visual research (`EVID-AIC-*` + specs in `reasonry/output/documents/`) and contract-first UI audits; never edits app code. |
| `reviewer`         | `plan-review`, `impl-review`, `rule-review`                                                            | Read-only pre-coding plan critiques, post-implementation diff audits, and agent-rule health scoring.                                    |
| `builder`          | `implement`, `nx-generate`, `nx-run-tasks`, `link-workspace-packages`, `package-readme`, `root-readme` | Execute approved plans phase by phase with Nx verification gates and implementing `DEC-AIC-*` records.                                  |

Contributor agents never bind `life-vault` MCP tools and are rejected by the local `coach <agent>` CLI runner. All contributor skills live under `.agents/skills/repo/` and `.agents/skills/nx/`, registered in `.agents/skills.json` and symlinked in `.claude/skills/`.

## Build and test

The workspace is an [Nx](https://nx.dev) monorepo. After `npm install`:

```sh
npx nx run-many -t build          # build everything
npx nx run-many -t test           # run every test
npx nx run-many -t lint typecheck # check style, types and package boundaries
npx nx format:check               # check formatting
npx nx test @ai-coach/domain      # test one package
npx nx graph                      # see how the packages depend on each other
npm run build:board -w @ai-coach/climb-board   # rebuild the climb page's drawing board, then commit its output
```

Tests don't need Ollama, Gemini or a real vault: each layer is tested with fakes, a local stub server or a temporary vault. The vault adapter has no automated tests yet ([DEC-AIC-0010](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0010-test-each-layer-and-drop-server-dependent-tests-for-now.md)), so try changes to it against a copy of a vault.

CI runs format, knowledge-base, lint, test, build and typecheck checks on every push to `main` and every pull request.

### Pre-push hook

Running `npm install` installs the [Husky](https://typicode.github.io/husky/) git hooks automatically via the `prepare` script ([DEC-AIC-0085](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0085-run-ci-verification-checks-locally-via-husky-pre-push-hook.md)). Before every `git push`, `.husky/pre-push` runs the same verification checks as CI:

1. `npx nx format:check --base="remotes/origin/main"`
2. `npm run kb:check`
3. `npx nx run-many -t lint test build typecheck`

If any check fails, the push is blocked locally so you can fix the issue before it reaches remote.

## Documentation

The [documentation site](https://push-based.github.io/ai-life-performance-coach/) is built from the Markdown in this repository and deploys from `main` ([DEC-AIC-0032](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0032-publish-the-docs-with-docusaurus-from-the-markdown-where-it-lives.md)). Edit the files where they are; `apps/docs` only arranges them.

```sh
npx nx serve docs                 # preview the site while you edit
npx nx build docs                 # build it and check every link
```

| What you're writing            | Where it goes                                                            |
| ------------------------------ | ------------------------------------------------------------------------ |
| What ai-coach is, how to start | [`README.md`](README.md): keep it to one screen                          |
| How to use it                  | [`docs/guide/`](docs/guide/setup.md)                                     |
| How to work on it              | this file                                                                |
| How it's built                 | [`docs/architecture.md`](docs/architecture.md) and each package's README |
| Why it's built that way        | [`reasonry/`](reasonry/README.md)                                        |
| Planning with an AI agent      | [`skills/README.md`](skills/README.md)                                   |

Write for someone new: say who a page is for and what they'll be able to do, use short sentences and "you", and link a term to the [glossary](docs/guide/glossary.md) instead of explaining it twice ([DEC-AIC-0060](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0060-standardize-documentation-roles-and-package-readmes-with-an-eight-section-blueprint-and-agent-skill.md)). For the root `README.md`, follow the seven-section product front-door blueprint in the `root-readme` skill (`.agents/skills/repo/root-readme/SKILL.md`, [DEC-AIC-0066](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0066-standardize-the-root-readme-with-a-seven-section-product-front-door-blueprint-and-agent-skill.md)). For package READMEs (`apps/*/README.md`, `libs/*/*/README.md`), follow the eight-section blueprint in the `package-readme` skill (`.agents/skills/repo/package-readme/SKILL.md`).

## Decision records

Every important change ships with a decision record in the same commit. [DEC-AIC-0001](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0001-record-important-changes-in-adrs.md) lists what counts. The records live in [`reasonry/`](reasonry/README.md), a [Reasonry](https://github.com/push-based/reasonry) knowledge base (`@push-based/reasonry`, installed as a devDependency; see [DEC-AIC-0065](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0065-migrate-the-knowledge-base-to-the-reasonry-npm-package.md), superseding [DEC-AIC-0049](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0049-keep-the-decision-records-in-a-kb-kit-knowledge-base.md), and [DEC-AIC-0075](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0075-adopt-reasonry-v2-preset-layout-and-decision-question-evidence-workflow.md)):

| Folder                                  | Holds                                                                                                      |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `reasonry/source/initiatives/ai-coach/` | `decisions/` (`DEC-AIC-*`), `questions/` (`Q-AIC-*`), and `evidence/` (`EVID-AIC-*`). New records go here. |
| `reasonry/source/initiatives/vault/`    | the vault server's historical baseline: `DEC-KI-0058` to `DEC-KI-0072`, and `Q-KI-0042`                    |
| `reasonry/source/raw/`                  | untrusted raw inputs (transcripts, benchmark logs, pasted threads) kept outside document folders           |
| `reasonry/source/reports/`              | corpus defect or contradiction reports (`RPT-*`)                                                           |

The `ai-coach` initiative follows Reasonry v2's **Decision – Question – Evidence** lifecycle:

- **Decisions (`DEC-AIC-*`, `kind/decision`)**: durable architectural, domain, privacy, or workflow choices. Include `## Alternatives Considered` on new decisions.
- **Questions (`Q-AIC-*`, `kind/question`)**: cross-cutting architectural unknowns framed with the lean template (`## Summary`, `## Problem Statement`, `## Open Questions`) before committing to a decision.
- **Evidence (`EVID-AIC-*`, `kind/evidence` or `kind/reference`)**: spikes, benchmarks, model evaluations, PoCs, or technical references kept separate from PRDs and decisions.
- **Linking the three**: a `DEC-AIC-*` settles a `Q-AIC-*` by listing it in `resolves: ["Q-AIC-NNNN"]` and transitioning the question to `resolved` (`succeeded_by: ["DEC-AIC-NNNN"]`), and cites empirical `EVID-AIC-*` in flat `links: ["EVID-AIC-NNNN"]`.

**Reading** needs nothing: open the file, or the Decisions pages on the documentation site.

**Writing** uses `@push-based/reasonry` (installed by `npm install`):

1. Connect the `reasonry-keeper` server from [`docs/examples/.mcp.example.json`](docs/examples/.mcp.example.json) in your `.mcp.json` (or install the Reasonry plugin / `npx -y @push-based/reasonry-skills install`).
2. Have your agent write the record with the `upsert_document` tool, or run `npx reasonry upsert --spec=<file> --execute`. The engine gives the record its ID and file name. Don't copy an existing file.
3. Run `npm run kb:check` (`npx reasonry check --strict`). CI runs it on every push and pull request and fails on warnings as well as errors — checking fields, owners, tags, IDs, cross-references, and wiki pages.
4. A new record is a `draft`. When the change is committed, accept it with the `transition_status` tool.

Never rewrite an accepted record: write a new one that supersedes it. `reasonry/` isn't formatted by Prettier, because the engine writes it.

### Contributor terminology

#### Knowledge base

The `reasonry/` folder, where the [decision records](#decision-records) live. It is a [Reasonry](https://github.com/push-based/reasonry) workspace (`@push-based/reasonry`), evolved from [kb-template](#kb-template). The engine checks the records and serves them to agents over MCP as the `reasonry-keeper` server. See [`reasonry/README.md`](reasonry/README.md).

#### Decision record

A short document that records one decision about how ai-coach is built, and why (an ADR). The coach's records are numbered `DEC-AIC-0001` onwards; the vault server's earlier ones are `DEC-KI-0058` to `DEC-KI-0072`. They live in `reasonry/` and on the documentation site under **Decisions**.

#### kb-template

A separate, private documentation project by [Kirill](https://github.com/Karnaukhov-kh), now publicly released as [Reasonry](https://github.com/push-based/reasonry). The vault server was written for ai-coach in a branch of it, then moved into ai-coach in November 2026 (DEC-AIC-0048). Only three small files come from kb-template itself: see [Code from kb-template](docs/architecture.md#code-from-kb-template). Decision records numbered KI, such as DEC-KI-0058, were written there and moved here too (DEC-AIC-0049).

## House rules

- **Important changes come with a decision record** in the [knowledge base](reasonry/README.md), in the same commit. DEC-AIC-0001 says what counts, and DEC-AIC-0065 / DEC-AIC-0075 say how records, questions, and evidence are written. Accepted records are never rewritten, only superseded.
- **No comments in source code.** Names and tests carry the meaning (DEC-AIC-0011).
- **Commit messages follow [Conventional Commits](https://www.conventionalcommits.org)**: `feat(cli): add the review command`, `fix(domain): …`, `docs: …`, `build: …`. CI checks every commit in a pull request (DEC-AIC-0033); `npx commitlint --from origin/main` checks yours before you push.
- **Rules go in the domain, not in prompts.** If a model could talk its way past it, it belongs in code.
- **New vault abilities belong in the vault server**: the `libs/vault/*` libraries and `apps/vault-mcp-server` (and `apps/vault-view-server` for UI endpoints). `adapter-vault-mcp` only wraps the tools the server offers, and nothing else in the coach may import the vault ([DEC-AIC-0048](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0048-keep-the-vault-server-in-this-repository-behind-the-same-mcp-boundary.md), [DEC-AIC-0061](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0061-split-vault-server-into-pure-vault-mcp-server-and-dedicated-vault-view-server.md)).
- **Frontend changes in `vault-view` follow [DEC-AIC-0062](reasonry/source/initiatives/ai-coach/decisions/DEC-AIC-0062-establish-angular-frontend-architecture-standards-ui-component-types-and-nx-guardrails-for-vault-view.md)**: `ChangeDetectionStrategy.OnPush`, explicit `public`/`private` access modifiers, no inline CSS (separate `.css` files via `styleUrl`), external `.html` templates over ~40 lines, ~250 LOC soft cap, lazy feature routes, and pure `ui` components (primitives, composite wrappers, and layout shells) with zero `data-access` injected.
- **Never point tests or experiments at your real vault.** Use a copy.
