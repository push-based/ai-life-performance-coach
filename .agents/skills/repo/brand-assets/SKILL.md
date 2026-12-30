---
name: brand-assets
description: Create, update, and verify visual brand assets for Askesis (logos, favicons, README hero banners, 1280x640 social previews, vault-view showcases, docs diagrams, and docs/blog/ editorial covers) using the locked PushBased + DEC-AIC-0088 palette, Two-Lane (deterministic SVG/HTML vs. editorial AI) system, and visual verification gate. Use when creating or refreshing any image, SVG, diagram, or blog header in docs/assets/, apps/docs/static/img/, or docs/blog/.
---

# Askesis Brand Assets System

Keep every public visual in Askesis (GitHub README, Docusaurus site, OG social cards, diagrams, and `docs/blog/` covers) cohesive, sharp, and grounded in the PushBased dark aesthetic and `DEC-AIC-0088` semantic palette.

## 1. Locked Palette & Brand Tokens

Never invent ad-hoc brand colors. Use these locked tokens:

| Token                    | Hex                         | Meaning / Usage                                                    |
| ------------------------ | --------------------------- | ------------------------------------------------------------------ |
| Canvas Start             | `#132226`                   | Top-left PushBased dark gradient stop                              |
| Canvas Mid               | `#121629`                   | Center PushBased dark gradient stop                                |
| Canvas End               | `#221036`                   | Bottom-right PushBased dark gradient stop                          |
| Surface Card             | `rgba(10, 14, 26, 0.88)`    | Terminal windows, UI cards, pill surfaces                          |
| Surface Border           | `rgba(255, 255, 255, 0.14)` | Crisp 1px card and icon framing                                    |
| Foreground Primary       | `#f8fafc`                   | Wordmark, Askesis `A` mark, primary headings                       |
| Foreground Secondary     | `#cbd5e1`                   | Taglines and secondary labels                                      |
| Final Goal (Crimson)     | `#ff003c`                   | PushBased crimson, S6 Goal sun, Master & Spar accent               |
| Projects (Amber)         | `#fb923c`                   | S6 left branch/node, Projects & Plan accent (`DEC-AIC-0088`)       |
| Habits (Teal)            | `#2dd4bf`                   | S6 right branch/node, Habits & Vault Graph accent (`DEC-AIC-0088`) |
| Express / Areas (Violet) | `#a78bfa`                   | Express pillar and Areas (`DEC-AIC-0088`)                          |
| Mastery (Emerald)        | `#34d399`                   | Tier 2 passed mastery accents (`DEC-AIC-0088`)                     |

## 2. The S6 Logo Mark

Canonical files: `docs/assets/icon.svg` and `apps/docs/static/img/favicon.svg` (must stay identical).

- **Geometry**: Solid crimson (`#ff003c`) Final Goal sun at top-center, pierced by the bold white (`#f8fafc`) Askesis `A`, flanked by twin gathering branches with amber (`#fb923c`) Projects on the left and teal (`#2dd4bf`) Habits on the right.
- **Framing**: Rounded dark card (`rx="14"` on `64x64` viewBox) with PushBased gradient and clipped radial glow (`clip-path`) so zero glow bleeds onto light backgrounds.
- **Legibility rule**: Must remain unmistakably recognizable at `16x16`, `32x32`, and `512x512` on both dark (`#0d1117`) and light (`#ffffff`) backgrounds. Never pack fine micro-details or text into the icon.

## 3. The Two-Lane Asset System

Choose the lane by asset type. Never mix lanes.

### Lane A: Deterministic SVG / HTML-to-PNG (Default)

Use Lane A for:

- Logos and favicons (pure SVG)
- README Hero Banner (`docs/assets/banner.png`, `1280x380` @ 2x)
- Social Preview / OG cards (`docs/assets/social-preview.png` & `apps/docs/static/img/social-preview.png`, exact `1280x640`)
- Architecture and workflow diagrams (pure SVG or Mermaid)
- UI showcases (`docs/assets/vault-view-showcase.png`, captured from a live `askesis-vault-view` instance running against a synthetic demo vault with zero personal data)

**Lane A rules**:

- **Zero baked paragraphs**: Never bake multi-sentence prose paragraphs into raster images. Keep banner copy to a short wordmark, one-line hook, and compact pillar pills.
- **Deterministic rendering**: Render HTML/SVG templates via headless Chrome (`google-chrome --headless=new --disable-gpu --no-sandbox --window-size=W,H --force-device-scale-factor=2 --screenshot=<out> <html-file>`).
- **Synthetic vaults only**: When capturing `vault-view` screenshots, always use a temporary synthetic demo vault with clean public sample notes (never a personal vault).

### Lane B: Editorial AI Illustrations (`docs/blog/` Covers Only)

Use Lane B ONLY for editorial blog post headers and conceptual illustrations where photographic or painterly metaphor adds value. Never use AI image generation for logos, UI mockups, or text-bearing banners.

**Locked Prompt DNA**:

> Minimalist editorial geometric illustration on a deep dark slate-indigo background (`#121629` fading from `#132226` to `#221036`), subtle architectural grid lines, crisp matte vector-like forms with luminous accents in crimson (`#ff003c`), warm amber (`#fb923c`), and teal (`#2dd4bf`), quiet disciplined studio lighting, modern technical craft aesthetic, ample negative space.

**Strict Negative Prompt (always enforce)**:

> No text, no letters, no numbers, no logos, no watermarks, no glowing neon brains, no generic sci-fi robots, no floating holograms, no cluttered stock-photo collages, no white/light backgrounds.

**Aspect Ratio Contracts**:

- `docs/blog/` post cover: `16:9` (`1280x720`)
- OG / social share card: `2:1` (`1280x640`) with `64px` safe margins

## 4. Visual Verification Gate & Git Hygiene

Before finishing any asset change, verify every item:

1. **Inspect every rendered image visually** (using `read_file` on the PNG/SVG render) to catch clipping, text wrapping glitches, glow bleed on light backgrounds, or unreadable contrast.
2. **Test favicon/logo at `16px`, `32px`, and `200px+`** on both dark and light backgrounds.
3. **Zero git bloat**: Keep all scratch HTML generators, contact sheets, and intermediate captures in `/tmp` or your scratch directory. Never commit temporary exploration files.
4. **Keep Docusaurus green**: Run `npx nx build docs` after updating any asset in `docs/assets/` or `apps/docs/static/img/` to confirm zero broken asset links or anchors.
