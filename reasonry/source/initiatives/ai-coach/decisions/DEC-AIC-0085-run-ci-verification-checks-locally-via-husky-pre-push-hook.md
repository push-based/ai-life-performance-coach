---
doc_type: decision
id: DEC-AIC-0085
title: "Run CI verification checks locally via Husky pre-push hook"
summary: "Install Husky as a devDependency initialized via the npm prepare script and run Nx format:check, Reasonry kb:check, and Nx lint, test, build, and typecheck in a pre-push git hook."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-20
links: ["DEC-AIC-0033"]
tags: ["kind/decision","topic/governance"]
---

# DEC-AIC-0085: Run CI verification checks locally via Husky pre-push hook

## Context

Formatting (`npx nx format:check --base="remotes/origin/main"`), knowledge-base validation (`npm run kb:check`), and workspace checks (`npx nx run-many -t lint test build typecheck`) previously ran only in GitHub Actions (`.github/workflows/ci.yml`). Contributors discovered formatting, KB, lint, test, build, or typecheck failures only after pushing, causing avoidable CI round-trips (issue #148).

## Decision

1. **Install Husky via `npm prepare`.** Add `husky` as a `devDependency` and wire `"prepare": "husky"` in root `package.json` so `npm install` configures `core.hooksPath` automatically for every contributor.
2. **Mirror CI verification in `.husky/pre-push`.** Run the three CI verification commands sequentially in `.husky/pre-push` (executed with `sh -e` by Husky):
   - `npx nx format:check --base="remotes/origin/main"`
   - `npm run kb:check`
   - `npx nx run-many -t lint test build typecheck`
   Any non-zero exit code aborts `git push` locally before commits reach the remote.
3. **Document in `CONTRIBUTING.md`.** Document the pre-push hook and its automatic installation via `npm install` under Build and test in `CONTRIBUTING.md`.

## Consequences

- Contributors catch formatting, knowledge-base, lint, test, build, and typecheck issues locally before pushing, reducing broken CI runs.
- Local `git push` takes longer when Nx cache misses occur, though Nx local caching keeps repeated pushes fast.
- Contributors can still opt out in exceptional cases with `git push --no-verify` or `HUSKY=0`, while CI (`.github/workflows/ci.yml`) remains the authoritative gate.

## Alternatives Considered

- **Run full checks in `pre-commit` instead of `pre-push`.** Rejected: running full workspace lint, test, build, and typecheck on every work-in-progress commit slows down iterative local commits without matching the push boundary where CI runs.
- **Keep checks in CI only.** Rejected: forces contributors to wait for GitHub Actions to discover local formatting, KB, or build regressions.
