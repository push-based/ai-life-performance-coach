---
doc_type: decision
id: DEC-AIC-0011
title: "Source code carries no comments"
summary: "Forbids explanatory comments in source code, relying on clear naming, types, and tests to carry intent."
status: accepted
initiative: "ai-coach"
owners: ["PushBased"]
reviewers: ["Maintainers"]
date: 2026-10-24
aliases: ["ADR-0011"]
tags: ["kind/decision", "topic/governance"]
links: ["DEC-AIC-0001"]
---

# DEC-AIC-0011: Source code carries no comments

## Context

The owner asked for comment-free code. Reasons belong in ADRs (DEC-AIC-0001) and in commit messages, where they are dated and reviewed; comments drift from the code they describe.

## Decision

1. No comments in source code: no `//`, no `/** */`, no explanatory notes in tests or config.
2. A comment is added only when the owner asks for that specific comment.
3. Names, types and small functions carry the meaning instead.

## Consequences

- Generated files from Nx and other tools may carry their own comments; code we write does not.
