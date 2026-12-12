# Brownfield Feature Issue & PRD Reference Schema

Canonical schema and validation rules for New Feature issues and brownfield PRDs produced by `create-issue` (DEC-AIC-0068).

---

## 1. Storage, Reasonry Citations & Required Sections

- **Canonical location**: both Tier 1 and Tier 2 PRDs live at **`reasonry/output/documents/prd/<slug>.md`** (Reasonry's `output/` layer for deliverables built on top of `reasonry/source/`).
- **Reasonry citations (`reasonry/AGENTS.md`)**: trace every non-obvious architectural constraint, existing contract, or preserved-behavior claim to its source document as `_Source: <ID> §<Section>_` (for example, `_Source: DEC-AIC-0061 §Decision_`). If the cited document is not an accepted decision, include its trust level: `(<doc_type>, <status>)`.
- **Lifecycle**: PRDs are planning deliverables in `output/`; empirical spikes, benchmarks, and PoCs belong in `reasonry/source/initiatives/ai-coach/evidence/` (`EVID-AIC-NNNN`), major unresolved architectural unknowns can be promoted to `reasonry/source/initiatives/ai-coach/questions/` (`Q-AIC-NNNN`), and lasting architectural decisions made during implementation are recorded as accepted `DEC-AIC-NNNN` in `reasonry/source/initiatives/ai-coach/decisions/` (`DEC-AIC-0001`, `DEC-AIC-0075`).

### Tier 1 — Standard New Feature (Compact PRD + GitHub Issue)

Stored at `reasonry/output/documents/prd/<slug>.md` and mirrored into the linked GitHub issue so CLI-created issues match `.github/ISSUE_TEMPLATE/new_feature.yml`:

| Section                                      | Required    | Contents                                                                                                                                                  |
| -------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `### Problem & motivation`                   | Yes         | Current system context, who feels the pain, what is missing today, and why now.                                                                           |
| `### Proposed capability / user flow`        | Yes         | Numbered delta user flow, touched surfaces/packages, and one-sentence business logic delta (or explicit infra-only note).                                 |
| `### Scope & preserved behavior`             | Yes         | `FR-NNN` requirements each tagged `Change: new \| modified \| preserved`, backward-compatibility constraints, and explicit preserved-behavior guarantees. |
| `### Non-goals`                              | Yes         | Explicit functional and non-functional scope exclusions.                                                                                                  |
| `### Acceptance criteria / success criteria` | Yes         | Primary / Secondary / Guardrail success criteria plus Given/When/Then `US-NN` checklist items linked to `FR-NNN`.                                         |
| `### Mockups / references`                   | Optional    | Screenshots (attached per `screenshots.md`), related issues, or governing `reasonry/` ADRs.                                                               |
| `## Open Questions`                          | Conditional | Required whenever any decision, gap, or `# TODO` remains unresolved. Omit only when zero open questions exist.                                            |

### Tier 2 — Large / Multi-Package Feature (Full Brownfield PRD + Linked GitHub Issue)

Stored at `reasonry/output/documents/prd/<slug>.md` and linked from the GitHub issue. Includes all Tier 1 content organized into the full 10-section PRD structure:

1. **Header metadata**: Title, Target Issue (`#<n>` or `pending`), Status (`draft | shaped`), Affected Packages, Related ADRs (`DEC-AIC-*` / `DEC-KI-*`).
2. **1. Context & Problem Statement**: current system state (grounded in `docs/architecture.md` / Nx packages), motivation, and why now.
3. **2. Personas & Surface Boundaries**: affected personas, touched surfaces/packages, and explicitly untouched surfaces.
4. **3. User Flow & Business Logic Delta**: step-by-step delta flow and one-sentence domain rule delta (or explicit _"Infrastructure / UX / workflow only — no domain rule change"_).
5. **4. Functional Requirements (`FR-NNN`)**: every requirement tagged `Change: new | modified | preserved` with observable behavior and Socratic challenge outcome.
6. **5. User Stories & Acceptance Criteria (`US-NN`)**: Given / When / Then scenarios mapped to `FR-NNN`.
7. **6. Success Criteria**: Primary, Secondary (optional), and Guardrail metrics/checks.
8. **7. Constraints & Non-Functional Requirements**: backward compatibility, vault/MCP/config contracts, offline/privacy boundaries, outside-observable NFRs.
9. **8. Non-Goals**: explicit functional and non-functional exclusions.
10. **9. Open Questions**: verbatim list of every unresolved gap, `# TODO`, or deferred decision with owner/trigger.

---

## 2. Element Schemas

### Functional Requirement (`FR-NNN`)

```markdown
- **FR-001** (`Change: new`): <Outside-observable behavior>.
- **FR-002** (`Change: modified`): <Current behavior> → <Updated behavior>.
- **FR-003** (`Change: preserved`): <Existing behavior that must remain unchanged>.
```

Rules:

- Sequential IDs: `FR-001`, `FR-002`, …
- Every `FR-NNN` MUST carry exactly one tag: `Change: new`, `Change: modified`, or `Change: preserved`.
- At least one `Change: preserved` requirement (or explicit regression guardrail) is required for any brownfield feature touching an existing package.

### User Story (`US-NN`)

```markdown
- [ ] **US-01** (`FR-001`): **Given** <precondition>, **When** <user or system action>, **Then** <observable outcome>.
```

Rules:

- Sequential IDs: `US-01`, `US-02`, …
- Every `FR-NNN` with `Change: new` or `Change: modified` MUST have at least one `US-NN` acceptance criterion.

### Success Criteria

```markdown
- **Primary**: <Core user outcome proving value>
- **Secondary**: <Supporting usability or quality signal>
- **Guardrail**: <Regression check proving preserved behavior did not break>
```

---

## 3. Quality Guardrails

### Thin-Input Heuristic

Before generating a Tier 1 issue or Tier 2 PRD, verify all five signals are present:

1. At least one `FR-NNN` tagged `Change: new | modified`
2. At least one `Change: preserved` requirement or explicit regression **Guardrail**
3. At least one Given/When/Then `US-NN` acceptance criterion
4. One-sentence **Business logic delta** (or explicit infra-only note)
5. At least one explicit **Non-goal**

If one or more signals are missing:

- **Stop and warn** the user, listing each missing signal by name.
- Offer to complete the missing phase(s) now.
- If the user explicitly overrides to publish early, mark each missing item `# TODO` in place and add a verbatim entry to `## Open Questions`. Never silently invent the missing signal.

### Implementation-Leak Lint

Scan all `FR-NNN`, `US-NN`, and NFR lines before previewing. Flag and reframe if a line specifies:

- Internal helper/service/component class names or file paths not already part of a public contract
- Low-level CSS selectors, private state variable names, or internal refactor steps
- Specific algorithm or library choices when only the external behavior matters

**Allowed**: naming public surfaces (`cli`, `vault-view`, `vault-mcp-server`, `vault-view-server`, `docs`), public CLI commands, MCP tool names, vault Markdown conventions, or governing `reasonry/` ADRs as architectural constraints.

### Never-Invent Contract (`## Open Questions`)

Every unanswered question, unverified assumption, or deferred decision MUST be recorded verbatim under `## Open Questions`:

```markdown
## Open Questions

- [ ] <Exact unresolved question> — _Needed before: <implementation | PR merge | v2>_
```

If an answer was neither provided by the user nor verified in the repository, it belongs in `## Open Questions`, never in the specification body.
