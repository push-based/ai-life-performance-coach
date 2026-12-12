# Screenshot Capture & GitHub Attachment Workflow

Standardized, zero-bloat workflow for capturing visual evidence and attaching it to GitHub issues (DEC-AIC-0067).

## Rules

- **Never commit issue screenshots to git** (no `docs/assets/`, no orphan `assets` branch, no base64 data URIs in Markdown).
- **Never upload screenshots to third-party image hosts** (Imgur, Cloudinary, etc.).
- **Always stage local captures in `/tmp/issue-screenshots/`** using descriptive names like `/tmp/issue-screenshots/<slug>-current.png` or `/tmp/issue-screenshots/<slug>-bug-1.png`.
- **Clean up temporary files** after the user confirms they are attached on GitHub.

---

## Capturing Screenshots

Pick the path that matches the user's current environment:

### Path A: Chrome DevTools MCP (Web Surfaces)

Use when `vault-view` (for example, `http://127.0.0.1:4747`), `docs` (`npx nx serve docs`), or another web surface is running and the Chrome DevTools MCP server is connected:

1. Ensure `/tmp/issue-screenshots/` exists.
2. Open or select the target page (`list_pages` / `new_page` / `navigate_page`).
3. Resize the viewport if a specific breakpoint matters (`resize_page`).
4. Capture the screenshot with `take_screenshot` saved to `/tmp/issue-screenshots/<slug>-<n>.png`.
5. For **Bug Reports**, also check:
   - `list_console_messages` for uncaught errors or warnings
   - `list_network_requests` for failed (`4xx`/`5xx`) requests
     Summarize relevant error text in the `### Screenshots / terminal output` section.

### Path B: `claude --chrome` / Browser-Attached Agent Harnesses

Use when running Claude Code with `claude --chrome` or another agent harness that controls the user's live Chrome browser:

1. Navigate to the target URL and reproduce the bug or current UI state.
2. Capture the viewport or target element using the harness's browser screenshot tool and save it to `/tmp/issue-screenshots/<slug>-<n>.png` (or keep it ready in the browser tab).
3. If the user's Chrome profile is already signed in to GitHub, you can attach the screenshot directly on the created issue page in the next step.

### Path C: Manual Capture

Use when no browser automation is connected, or when the issue is in a native desktop app (Obsidian, terminal emulator, OS window):

1. Ask the user either to provide an existing local image path or to drag-and-drop their screenshot after the issue is created.
2. If they provide a local path, note it in the preview so it is easy to find when attaching.

---

## Attaching Screenshots to GitHub

GitHub does not expose a public REST or GraphQL API for uploading `user-attachments/assets` images from the CLI — those assets are created through GitHub's web editor.

1. **Create the issue first** with `gh issue create` (Step 4 in `SKILL.md`). For each staged screenshot, include a clear placeholder line in the `### Screenshots / ...` section:

   ```markdown
   <!-- Attach: /tmp/issue-screenshots/<slug>-current.png -->
   ```

2. **Attach using the cleanest available path**:
   - **Authenticated browser session available (Path A or Path B signed in to GitHub)**:
     1. Open the created issue URL in the browser.
     2. Edit the issue description (or add a comment) and upload the staged file(s) from `/tmp/issue-screenshots/` via GitHub's attachment input (`upload_file`), which uploads them to `https://github.com/user-attachments/assets/...`.
     3. Replace the placeholder comment with the generated GitHub image Markdown and save.
   - **CLI-only or browser not signed in to GitHub**:
     1. Print the exact local file path(s) in `/tmp/issue-screenshots/`.
     2. Open the created issue in the user's default browser (`gh issue view <number> --web`) or print the issue URL so the user can drag-and-drop the file(s) directly into the issue body or first comment in one step.

3. **Clean up** `/tmp/issue-screenshots/` once the screenshots are visibly attached on GitHub.
