# Decisions

Why ai-coach is built the way it is. Every important change ships with a decision record, and the records live in this folder, a [Reasonry](https://github.com/push-based/reasonry) knowledge base (`@push-based/reasonry`, DEC-AIC-0065 superseding DEC-AIC-0049). It has two initiatives:

- [`ai-coach`](source/initiatives/ai-coach/decisions): the coach's own decisions, `DEC-AIC-NNNN`. On the documentation site, they're listed in the sidebar under **Decisions**.
- [`vault`](source/initiatives/vault/decisions): the decisions made for the vault server while it was built in kb-template, `DEC-KI-0058` to `DEC-KI-0072`, and the question that started them, `Q-KI-0042`.

## Read a decision

Open the file, or ask your agent. With the `reasonry-keeper` server from [`docs/examples/.mcp.example.json`](../docs/examples/.mcp.example.json) connected, an agent finds decisions with `search`, reads one with `read_document`, and follows what cites it with `find_references`.

Graph questions, such as what a decision affects, need `graph.json`. The file is generated and git-ignored: run `npx reasonry graph build` from the repository root, or have the agent call `rebuild_graph`.

## Record a decision

DEC-AIC-0001 says which changes need a record. Don't copy a file: have your agent write the record with the `upsert_document` tool, or run `npx reasonry upsert --spec=<file> --execute`. The engine gives the record its ID and file name and validates it before the write. A new record is a `draft`; `transition_status` accepts it. An accepted record is never rewritten, only superseded.

## The workspace

This folder is a Reasonry workspace: a knowledge base of decisions, open questions, and evidence,
grouped into initiatives. The `@push-based/reasonry` engine validates it, indexes it, and serves it to agents
over MCP. `reasonry.config.json` holds the workspace's contract: document types, statuses, ID
rules, templates, and search settings.

## Layers

The workspace has three layers:

- `source/`: the documents people decide on. Each folder in `source/initiatives/` that holds an
  `initiative.json` is an initiative. Inside it, each document type has its own folder:
  `decisions/` for decisions, `questions/` for open questions, `evidence/` for evidence, and `context/` and
  `plan/` for the charter and other background. A document's status lives in its frontmatter.
  `source/raw/` holds untrusted raw material (transcripts, logs, threads) kept outside document folders,
  and `source/reports/` holds reports about defects in the corpus.
- `wiki/`: pages synthesized from the source documents, in Open Knowledge Format (v0.3). Each page names
  the documents it rests on.
- `output/`: documents produced from the knowledge base for a specific audience.

`templates/initiative/` is the skeleton the engine copies for a new initiative.

## Rules for agents

`AGENTS.md` holds the rules for agents that work in this workspace. An initiative can add its
own rules in its own `AGENTS.md`.

## Connect a consumer repository

To let an agent in another repository consult this knowledge base, add the reader server to that
repository's MCP configuration. The server runs `npx -y @push-based/reasonry@2 serve --reader` in this folder. Through
it, the agent can search and read the knowledge base, and the only change it can make is to file a
report. Then have that agent call `get_activation` with the initiatives the repository consumes,
and save the stanza it returns in the repository's `AGENTS.md` file.

## Checks

To check the workspace, run `npm run kb:check` (which executes `reasonry check --strict` and fails on warnings as well as errors). CI enforces `npm run kb:check` on every push and pull request. To upgrade a
workspace written for an older version of the engine, run `npx reasonry migrate`.
