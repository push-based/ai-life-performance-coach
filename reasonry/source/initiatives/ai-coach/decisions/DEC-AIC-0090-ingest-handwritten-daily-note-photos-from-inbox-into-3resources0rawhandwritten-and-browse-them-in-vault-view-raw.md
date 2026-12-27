---
doc_type: decision
id: DEC-AIC-0090
title: "Ingest handwritten daily note photos from inbox into 3.Resources/0.Raw/Handwritten and browse them in vault-view /raw"
summary: "Adds first-class handwritten daily note photo ingestion (.png, .jpg, .jpeg, .webp) from 0.Inbox/ via life-vault MCP tools with a 10 MiB pre-read cap, archives multi-page daily notes into 3.Resources/0.Raw/Handwritten/YYYY-MM-DD/ alongside a companion note.md using standard Markdown image embeds, isolates them from book/article list_raw and find_passages while allowing concept from_notes grounding, and serves them in a dedicated /raw route in vault-view."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-26
links: ["DEC-AIC-0009","DEC-AIC-0030","DEC-AIC-0048","DEC-AIC-0051","DEC-AIC-0052","DEC-AIC-0059","DEC-AIC-0061","DEC-AIC-0062","DEC-AIC-0063","DEC-AIC-0068","DEC-AIC-0074"]
tags: ["kind/decision","topic/vault-mcp","topic/vault-view"]
---

# DEC-AIC-0090: Ingest handwritten daily note photos from inbox into 3.Resources/0.Raw/Handwritten and browse them in vault-view /raw

## Context

Users who write daily notes by hand on paper and photograph them into `0.Inbox/` had no way to process those images through the `life-vault` MCP boundary (`DEC-AIC-0030`, `DEC-AIC-0048`), archive original pages alongside a transcription and links to distilled outputs in `3.Resources/`, or visually inspect their handwritten notes in `apps/vault-view` (`DEC-AIC-0061`, `DEC-AIC-0062`).

## Decision

1. **Per-date handwritten archive layout (`libs/vault/domain`).** Handwritten daily notes archive into `3.Resources/0.Raw/Handwritten/YYYY-MM-DD/` containing ordered page images (`p1.<ext>`, `p2.<ext>`, ...) for whitelisted formats (`.png`, `.jpg`, `.jpeg`, `.webp`) and a companion `note.md` (`type: handwritten-note`, `date`, `pages`, `distilled`, `## Pages`, `## Transcription`, `## Distilled`). Pages are embedded with standard Markdown image syntax (`![Page 1](p1.jpg)`) rather than wikilink embeds so `extractLinks` ignores them and `buildVaultGraph().unresolved` stays clean.
2. **Isolation from book/article raw flows with concept `from_notes` grounding.** `listRaw`, `searchPassages` (`find_passages`), and `chaptersOf` explicitly skip `3.Resources/0.Raw/Handwritten/` so handwritten notes never pollute book/article listings or reading progress, while `planConcept`, `extendConcept`, and `checkReadingIntegrity` permit `isHandwrittenNotePath` in `from_notes`. Keeping `raw: true` excludes archived handwritten notes from `due_for_review` sparring.
3. **MCP multimodal reading and preview-before-write archiving (`apps/vault-mcp-server`).** Widen `ToolResult.content` to support standard MCP `image` blocks and add `list_inbox_images`, `read_inbox_image` (enforcing a `10 MiB` `MAX_HANDWRITTEN_IMAGE_BYTES` cap checked via `NoteStore.fileSize` before `readBytes`), and `archive_handwritten_note` (preview-before-write per `DEC-AIC-0009` with pre-flight collision checks and non-blocking warnings for planned `distilled` paths). Expose these tools plus `capture` in `TOOL_PROFILES.source` and extend `skills/source/process-notes/SKILL.md`.
4. **Loopback `/raw` endpoints and lazy Angular feature (`libs/vault/adapter-view`, `libs/vault-view/feat-raw`).** Serve `GET /raw.json` (including `vaultName`) and `GET /raw-image?path=...` strictly over loopback (`127.0.0.1`, `DEC-AIC-0061`, `DEC-AIC-0074`) restricted to `0.Inbox/` and `3.Resources/0.Raw/Handwritten/`, register `/raw` in `SPA_ROUTES`, and add `@ai-coach/vault-view-feat-raw` following `DEC-AIC-0062` and `DEC-AIC-0063`.

## Consequences

- AI agents read and archive handwritten daily note photos strictly through `life-vault` MCP without direct filesystem access.
- Existing `0.Inbox/` Markdown processing, `3.Resources/0.Raw/` book/article workflows, `/`, `/plans`, `/climb`, and `apps/cli` remain unchanged.
- `vault-view` provides a read-only visual gallery of archived handwritten notes and pending `0.Inbox/` photos; UI image upload and offline Ollama OCR remain deferred to v2.

## Alternatives Considered

- **Flat image files under `3.Resources/0.Raw/Handwritten/`.** Rejected: per-date folders (`YYYY-MM-DD/`) keep multi-page daily notes ordered and self-contained.
- **Wikilink image embeds (`![[p1.jpg]]`).** Rejected: `extractLinks` treats `![[...]]` as a note link and would record every page image as an unresolved graph edge.
- **Bypassing MCP to let agents read local image files directly.** Rejected: violates single-owner vault access (`DEC-AIC-0030`, `DEC-AIC-0048`).
