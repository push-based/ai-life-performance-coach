---
doc_type: decision
id: DEC-AIC-0091
title: "Allow loopback-only handwritten photo uploads into 0.Inbox from vault-view /raw"
summary: "Extends DEC-AIC-0061 and DEC-AIC-0090 to add a loopback-only, token-authenticated POST /api/raw-upload endpoint in vault-view-server that writes validated .png, .jpg, .jpeg, and .webp images up to 10 MiB strictly into 0.Inbox/ with non-overwriting collision suffixes, paired with drag-and-drop and file-picker upload controls in @ai-coach/vault-view-feat-raw."
status: draft
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-12-27
links: ["DEC-AIC-0061","DEC-AIC-0062","DEC-AIC-0063","DEC-AIC-0074","DEC-AIC-0090"]
tags: ["kind/decision","topic/vault-view","topic/architecture"]
---

# DEC-AIC-0091: Allow loopback-only handwritten photo uploads into 0.Inbox from vault-view /raw

## Context

`DEC-AIC-0090` introduced the `/raw` tab in `apps/vault-view` as a read-only gallery backed by `GET /raw.json` and `GET /raw-image`, requiring users to copy or sync handwritten daily note photos into `0.Inbox/` outside the browser. Users reviewing `/raw` need a direct way to drop new handwritten photos into `0.Inbox/` without weakening the loopback-only, single-owner write boundaries established in `DEC-AIC-0061` and `DEC-AIC-0074`.

## Decision

1. **Scoped loopback write endpoint (`POST /api/raw-upload`).** Register `/api/raw-upload` in `libs/vault/adapter-view` alongside existing `WRITES`, requiring `Host` loopback verification (`127.0.0.1` / `localhost`), same-origin `Origin` checks, `x-vault-token` authentication, and `application/json` payloads carrying `{ filename, dataBase64 }`.
2. **Strict domain validation and non-overwriting writes (`libs/vault/domain`, `libs/vault/application`).** Enforce the `.png`, `.jpg`, `.jpeg`, and `.webp` extension whitelist (`HANDWRITTEN_IMAGE_MIME`), reject empty files, path separators, hidden filenames, and traversal segments (`validateInboxUploadFilename`), enforce the `10 MiB` (`MAX_HANDWRITTEN_IMAGE_BYTES`) per-file cap with `413` responses on overflow, and write strictly into `0.Inbox/` using exclusive create (`{ create: true }`) with deterministic numeric collision suffixes (`name-2.ext`, `name-3.ext`, …) so existing inbox files are never overwritten.
3. **Direct upload UI in `/raw` (`libs/vault-view/data-access`, `libs/vault-view/feat-raw`).** Expose `RawApi.uploadInboxImage` and `RawStore.uploadFiles` with client-side pre-validation, sequential batch uploads, inline progress/error/success feedback, drag-and-drop plus file-picker controls in both empty and populated states, and automatic refresh of the Pending in Inbox strip.

## Consequences

- Users can drop or pick handwritten daily note photos directly inside `/raw` and immediately see them in **Pending in Inbox** ready for `process-notes`.
- Writes from `/raw` remain strictly confined to new files inside `0.Inbox/`; archived handwritten notes under `3.Resources/0.Raw/Handwritten/` remain read-only in `vault-view`.
- Existing `DEC-AIC-0061` loopback authentication, `DEC-AIC-0074` privacy boundaries, and `DEC-AIC-0090` MCP archiving semantics remain intact.

## Alternatives Considered

- **Multipart/form-data upload endpoint.** Rejected: adds a new multipart parser dependency or custom boundary parser in `libs/vault/adapter-view`, whereas `POST /api/sketch` already uses JSON base64 payloads over loopback with `x-vault-token` and `Content-Type: application/json` enforcement.
- **Overwriting existing `0.Inbox/` files on filename collision.** Rejected: phone cameras frequently reuse names like `IMG_0001.jpg`, and overwriting could silently destroy an unprocessed handwritten note.
- **Keeping `/raw` permanently read-only.** Rejected: forces manual OS file copying before `process-notes` can run, adding friction to the daily handwritten capture workflow.
