# Issue Templates & Label Reference

Canonical Markdown bodies for `create-issue`, mirroring `.github/ISSUE_TEMPLATE/*.yml`.

## Scope & Label Mapping

| Affected area       | Conventional Commit scope | Primary label by route                                    |
| ------------------- | ------------------------- | --------------------------------------------------------- |
| `cli`               | `cli`                     | `bug` (Bug), `enhancement` (Enhancement), `feature` (New) |
| `vault-view`        | `vault-view`              | `bug` / `enhancement` / `feature`                         |
| `vault-mcp-server`  | `vault-mcp-server`        | `bug` / `enhancement` / `feature`                         |
| `vault-view-server` | `vault-view-server`       | `bug` / `enhancement` / `feature`                         |
| `docs`              | `docs`                    | `bug` / `enhancement` / `feature` (+ `documentation`)     |
| `agent-skills`      | `skills`                  | `bug` / `enhancement` / `feature`                         |
| `other`             | `<nx-project-or-area>`    | `bug` / `enhancement` / `feature`                         |

Optional secondary labels (add only when clearly applicable):

- `documentation` — guide, README, or Docusaurus changes
- `architecture` — layer boundaries, ADRs, or structural standards
- `refactor` — internal restructuring without user-facing behavior change
- `good first issue` — self-contained issue suited for newcomers

---

## 1. Bug Report

Mirrors `.github/ISSUE_TEMPLATE/bug_report.yml`. Auto-label: `bug`.

```markdown
### Affected area / package

<cli | vault-view | vault-mcp-server | vault-view-server | docs | agent-skills | other>

### What is not working

<Clear description of the broken behavior>

### Steps to reproduce

1. <Step 1>
2. <Step 2>
3. <Observed broken result>

### Screenshots / terminal output

<Terminal output / stack trace, or <!-- Attach: /tmp/issue-screenshots/<file>.png --> placeholder>

### How it should work

- **Expected behavior**: <What should happen instead>
- **Acceptance criteria**:
  - [ ] <Verifiable criterion 1>
  - [ ] <Verifiable criterion 2>

### Environment

- OS: <OS>
- Node.js: <Node version>
- Browser / agent harness: <Browser or harness, if relevant>
```

---

## 2. Enhancement

Mirrors `.github/ISSUE_TEMPLATE/enhancement.yml`. Auto-label: `enhancement`.

```markdown
### Enhancement type

<Functional | Visual / UI | Both (Functional & Visual) | DX / Workflow>

### Affected area / package

<cli | vault-view | vault-mcp-server | vault-view-server | docs | agent-skills | other>

### Current behavior

<What works today and where it falls short>

### Screenshots / visuals

<Current state screenshot placeholder <!-- Attach: /tmp/issue-screenshots/<file>.png --> and optional reference/mockup>

### Desired behavior

<How it should work or look better>

### Acceptance criteria

- [ ] <Verifiable criterion 1>
- [ ] <Verifiable criterion 2>
```

---

## 3. New Feature

Mirrors `.github/ISSUE_TEMPLATE/new_feature.yml` and [references/feature-prd-schema.md](references/feature-prd-schema.md). Auto-label: `feature`.

```markdown
### Problem & motivation

<Current system state, who has the pain, what is missing today, why now>

### Proposed capability / user flow

- **Affected surfaces / packages**: <cli | vault-view | vault-mcp-server | vault-view-server | agent-skills | docs | libs/*>
- **Business logic delta**: <One-sentence domain rule delta, or "Infrastructure / UX / workflow only — no domain rule change">

1. <User action>
2. <System response>

### Scope & preserved behavior

- **FR-001** (`Change: new`): <Observable new capability>
- **FR-002** (`Change: modified`): <Current behavior> → <Updated behavior>
- **FR-003** (`Change: preserved`): <Existing behavior that must not break>
- **Constraints & NFRs**: <Backward-compatibility, vault/MCP contracts, offline/privacy or observable NFRs>

### Non-goals

- <Explicitly excluded functional or non-functional item>

### Acceptance criteria / success criteria

- **Primary**: <Core user outcome>
- **Secondary**: <Supporting usability or quality signal>
- **Guardrail**: <Regression check proving preserved behavior stays intact>

- [ ] **US-01** (`FR-001`): **Given** <precondition>, **When** <action>, **Then** <observable outcome>
- [ ] **US-02** (`FR-002`): **Given** <precondition>, **When** <action>, **Then** <observable outcome>

### Mockups / references

- Starting branch: `[feat/<number>-<slug>](https://github.com/<owner>/<repo>/tree/feat/<number>-<slug>)`
- PRD: `[reasonry/output/documents/prd/<slug>.md](https://github.com/<owner>/<repo>/blob/feat/<number>-<slug>/reasonry/output/documents/prd/<slug>.md)`
- <Optional screenshots, sketches, related issues, or ADRs>

## Open Questions

<!-- Omit this section if zero open questions remain -->

- [ ] <Verbatim unresolved question> — _Needed before: <implementation | PR merge | v2>_
```
