---
name: decide-rank
description: Generate candidate options (books, tasks, plans, learning topics, or any choices) and rank them with Basal through the coach-mcp server. Obeys the loopback-only vault-context privacy policy and returns Basal's structured ranked list and calibrated scores. Use when the user asks "help me decide", "rank these options", "which book should I read next", "prioritize these tasks", "compare these plans", or wants Basal to score candidates.
argument-hint: '[decision question or candidate list]'
allowed-tools: mcp__coach-mcp__rank_decisions
---

# Rank decisions with Basal

Use this skill when the user wants to compare or prioritize options — whether they already have a list of candidates or want you to brainstorm candidates first — and have Basal (`basal-3.0`) score and rank them.

## 1. Frame the decision

- Identify the **decision question** and any **criteria** (for example: "highest leverage this week", "best next book for distributed systems", "lowest effort with biggest impact").
- Match the user's language (for example `Polish` or `English`) when passing `language` to the tool.

## 2. Assemble candidates

- **If the user supplied options:** clean them into at least two distinct candidates.
- **If the user asked you to brainstorm:** generate 3–7 concrete, distinct options that directly answer their question.
- Format each candidate either as a plain string or as `{ label, details }` when a one-line explanation helps Basal distinguish similar options.

## 3. Call `rank_decisions`

Invoke `rank_decisions` on the `coach-mcp` MCP server:

- `candidates`: array of 2+ strings or `{ id?, label, details? }` objects.
- `criteria`: optional decision goal or ranking criteria.
- `include_vault_context`:
  - Leave unset by default. On a local **loopback** endpoint (`127.0.0.1`, `localhost`, `::1`), `coach-mcp` automatically includes live vault context (active projects, areas, due reviews, reading progress). On a **remote** endpoint, vault context is strictly omitted.
  - Pass `include_vault_context: false` if the user explicitly asks to rank without vault context.
  - Never pass `include_vault_context: true` against a remote endpoint; the server refuses it to keep private vault notes on the user's machine.
- `language`: optional prompt language (e.g. `"English"`, `"Polish"`, `"en"`, `"pl"`).

If the tool returns an error (for example, Basal is not running or a remote endpoint refused vault context), report the exact error plainly and tell the user how to fix it (check `decision.host` / `DECISION_HOST`, or omit vault context on remote hosts).

## 4. Present Basal's ranking

Present the structured result faithfully without reordering Basal's ranks:

1. One header line showing the provider, model, locality (`loopback` or `remote`), whether vault context was used, and the criteria (if any).
2. An ordered list from rank 1 downward: **rank**, **label**, **score** (calibrated probability), and **rationale** when present (Basal 3.0.3 is a typed-decision model and returns calibrated probabilities without free-text rationales).
3. If the user wants to act on the top choice (for example, schedule it or add it as a task), offer to hand off to the existing planning skills (`add-task`, `plan-day`, `plan-week`).
