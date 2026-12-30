---
name: write-blog-post
description: Draft Docusaurus blog posts (`docs/blog/YYYY-MM-DD-<slug>.md`) grounded in your Obsidian life vault (raw notes, concept notes, distilled books and articles), codebase examples, and interactive conversation, styled with your writing persona from `2.Areas/Writing/Personas/` and compliant with the series catalog (`docs/blog/series.json`) and single-home documentation rules. Use when the user says "write a blog post", "draft a blog post", "turn these notes into a blog post", "create a Docusaurus post", or "write the next post in the series".
argument-hint: '[topic-or-series]'
---

# Write a Docusaurus blog post

Turn vault knowledge, code examples, and interactive discussion into a publishable Docusaurus blog post under `docs/blog/` — matching the author's voice, respecting series metadata, and keeping private vault content out of the repository.

## 1. Load the writing persona

1. Discover available personas in the private vault with `list_notes` on `2.Areas/Writing/Personas` (falling back to `search` for `type: writing-persona`).
2. If one persona exists (or one is marked `default: true` and the user did not name another), call `read_note` on it and apply its **Identity & Audience**, **Voice & Tone**, **Structure & Pacing**, **Vocabulary & Phrasing**, **Anti-Patterns**, and **Reference Examples** throughout drafting and revision.
3. If multiple personas exist and none is named, list them (noting which has `default: true`) and **ask** which persona to use.
4. If no persona exists yet, proceed with clear, direct, newcomer-friendly technical prose and mention that the user can create one later with `writing-persona`.

## 2. Inspect blog and series context

Before proposing metadata or filenames, inspect the current blog state in the repository with `read_file`:

- `docs/blog/series.json` — valid series IDs (`id`, `title`, `category` of `feature-series` or `beginner-guides`, `description`). Every post with a `series:` frontmatter field **must** reference an ID listed here; unknown IDs fail `npx nx build docs`.
- `docs/blog/authors.yml` — valid author keys (for example `adrian`).
- Existing posts in `docs/blog/` — to determine the next `series_order` for a series and avoid slug collisions.

## 3. Gather source material

**Ask** the user what source material to ground the post in (one or more inputs, skip what they already provided):

1. **Raw notes from the vault**: use `list_notes`, `search`, and `read_note` to pull raw personal notes, drafts, or clippings.
2. **Concept notes**: use `list_notes` (under `3.Resources/Concepts` or matching topic folders), `search`, and `read_note` to pull distilled concepts, core assertions, and verified passages.
3. **Distilled books, articles, and online courses**: use `list_notes`, `search`, and `read_note` on converted chapters, course indexes (`3.Resources/0.Raw/Courses/`), lesson notes, and summaries under `3.Resources/0.Raw/`. When creating a linked vault expression with `create_expression`, include `from_concepts` (and optional `from_notes`) so `Course -> Concept -> Expression` lineage is preserved.
4. **Code examples**: read relevant repository files with `read_file` or use snippets pasted by the user.
5. **Interactive conversation**: ask 2–4 focused questions to sharpen the thesis, concrete story, trade-offs, or lessons learned that are not yet written down.

Summarize the gathered material in a few bullets so the user can confirm what should be included and what should stay private.

## 4. Align on angle, metadata, and outline

Propose and **ask** the user to confirm before writing the full draft:

- **Title & slug**: proposed `title` and `slug` (filename `docs/blog/YYYY-MM-DD-<slug>.md`).
- **Series placement**: existing `series` ID and next `series_order`, a new entry to add to `docs/blog/series.json`, or standalone (no `series` field).
- **Audience & thesis**: who the post is for and the single core takeaway.
- **Outline**: ordered `##` sections, noting where code snippets, diagrams, callouts, or `/guide/*` links belong.
- **Destination**: write directly to `docs/blog/YYYY-MM-DD-<slug>.md` after preview (default for publish-ready posts), or incubate as a private WIP draft in `2.Areas/Writing/Drafts/<Title>.md` via `capture` / `edit_note` first.

## 5. Draft the post

Write the full Docusaurus Markdown post following the confirmed outline and loaded persona:

### Required frontmatter schema

```yaml
---
slug: <kebab-case-slug>
title: <Post Title>
authors: [<author-key-from-authors-yml>]
tags: [<tag-1>, <tag-2>]
series: <series-id-from-series-json>
series_order: <integer>
description: <One-sentence summary for the blog list, Series Hub, and SEO.>
---
```

- Omit `series` and `series_order` only for standalone posts.
- Add `draft: true` only when the user explicitly asks for an unpublished draft in `docs/blog/`.
- Place `<!-- truncate -->` after the opening hook (1–2 short paragraphs) so the blog list preview stays crisp.
- Use Obsidian callouts (`> [!TIP]`, `> [!NOTE]`, `> [!WARNING]`) where helpful — `apps/docs` renders them natively.

### Single-home documentation rule (`DEC-AIC-0060`)

- Blog posts cover the **why** — mental models, narrative walkthroughs, design reasoning, and lessons learned.
- Link operational details (CLI flags, setup steps, configuration keys, command references, glossary terms) to their canonical pages under `/guide/` (for example `[Setup](/guide/setup)`, `[Planning](/guide/planning)`, `[Commands](/guide/commands)`, `[Configuration](/guide/configuration)`, `[Glossary](/guide/glossary)`) instead of duplicating reference tables in the post.

## 6. Privacy and publication review

Before showing the final preview, check the draft carefully:

- **No private vault leaks**: Remove personal names, private project details, local paths, unpublished personal notes, and writing persona rules/excerpts unless the user explicitly asked to include them.
- **No verbatim dumps**: Synthesize vault notes into original prose rather than pasting private raw notes verbatim.
- **Link hygiene**: Check that every internal link uses a valid site route (`/guide/...`, `/blog/...`, `/architecture`, `/decisions/...`) and every referenced `series` ID and `authors` key exists (or is included in the previewed config update).

## 7. Preview, confirm, write, and verify

1. Show the complete Markdown file (frontmatter + body) and exact target path (`docs/blog/YYYY-MM-DD-<slug>.md`, or `2.Areas/Writing/Drafts/<Title>.md` if saving a private WIP draft).
2. If a new series or author is needed, also show the exact diff for `docs/blog/series.json` or `docs/blog/authors.yml`.
3. **Ask** for explicit confirmation before writing any file.
4. On confirmation:
   - **Repository post**: write the post (and any approved `series.json` / `authors.yml` update) using local file tools.
   - **Private vault WIP draft**: preview with `capture` (or `edit_note` / `set_frontmatter` with `versions` for an existing draft) using `execute: false`, confirm, then run `execute: true`.
5. After writing to `docs/blog/`, verify with `npx nx build docs` (or ask the user to run it if shell execution is not available) so broken links, anchors, or unknown series IDs are caught immediately.
6. **Record a companion `type: expression` vault note**: Offer to record the post in the vault via `create_expression` so its `Raw → Concept → Expression` lineage appears in `vault-view`:
   - Pass `expression_kind: "blog"`, `status: "draft"` or `"published"`, `repo_path` (`docs/blog/YYYY-MM-DD-<slug>.md`), optional `url` and `published_on` (`YYYY-MM-DD`), and the vault-relative paths of source concepts (`from_concepts`) and raw notes (`from_notes`) gathered in Step 3.
   - Always preview first with `execute: false`, show the target path and resolved links to the user, and call `execute: true` only after explicit confirmation.
   - Use `list_expressions` (filterable by `expression_kind`, `status`, or `source`) whenever the user wants to inspect past blog, LinkedIn, X, or article outputs or check which expressions already used a given concept or raw note.

## 8. Lightweight LinkedIn and X expression capture

When the user asks to draft or log a LinkedIn post (`expression_kind: "linkedin"`) or X post (`expression_kind: "x"`):

1. Load the active writing persona (Step 1) and pull source Concepts or Raw notes with `list_notes`, `search`, and `read_note` (Step 3).
2. Draft the post in the user's voice and check for private vault leaks (Step 6).
3. Offer to record the piece in the vault with `create_expression` (`expression_kind: "linkedin"` or `"x"`, `status: "draft"` or `"published"`, optional `url` / `published_on`, and `from_concepts` / `from_notes`), always previewing with `execute: false` before confirming with `execute: true`.

## 9. Optional persona evolution

If the user edits the draft afterward, offer to run `writing-persona` on the AI draft vs. their final edited text to extract reusable style rules into `2.Areas/Writing/Personas/`.

## Rules

- **Vault tools only for the vault**: Reach the Obsidian vault exclusively through `life-vault` MCP tools (`list_notes`, `list_expressions`, `create_expression`, `read_note`, `search`, `capture`, `edit_note`, `set_frontmatter`) — never read or edit vault files directly on disk.
- **No automatic sync**: Never copy or commit private vault notes or personal personas into the repository without explicit review and confirmation.
- **Always preview before writing**: Never write to `docs/blog/` or the vault until the user has seen the preview and confirmed.
- **Stay within writing scope**: For creating or evolving writing personas, use `writing-persona`. For raw-note filing or book distillation, direct the user to the `source` agent.
