# Probe-theme: portfolio

Run 2026-12-19 with `node scripts/probe.mjs portfolio` against the bench worktree on :8871 (`.gw-bench/portfolio`, `7c9b1bd8`, no overlay edits). The method is product-design-context's probe-theme check (`references/verification.md`). Every colour token, and every channel triple (`--night-i`, `--paper-i`, `--i`), is given its own loud value by an init script, `!important` at `:root`. The page loads twice normally and once with the probe, at 1200×900 with reduced motion. Each colour property that paints is compared element by element, across `::before` and `::after` too, and pixel by pixel. Nothing in the product was edited.

- **Probed:** the 30 colour and channel properties that resolve on these pages.
- **Not probed:** shadows (`--edge`, `--drop`, `--screen`) and alpha numbers (`--a-mut`, `--a-dim`, `--a-line`). Shadows built from `--i` still change, through the channel probe.
- **How to read the images:** in a pair, the left is normal and the right is the probe. In a mask:
  - the original colours are what didn't change;
  - cyan changed;
  - yellow is animation noise (it differed between the two normal loads);
  - grey is `img` or `video` content.

## Screens

| Screen | Result | Unchanged colour properties | Unchanged pixels (by scroll) |
|---|---|---|---|
| Night · landing (`/index.html`) | **fail** (1 raw value) | 2 | 97.6% / 1.3% / 1.3% |
| Paper · case page, Flow (`/flow.html`) | **fail** (1 raw value) | 37 | 0.1% / 2.4% / 1.6% |
| Paper · writing (`/writing/`) | pass | 0 | 0.1% |

The 97.6% at the top of the landing is the pixel-art scene: the body's background art, the sign plates (PNG), the rain canvases, and the walking sprite. That is content, and it's expected. Everything set in type on it follows the probe: the name, the tagline, the icons, and the scroll cue.

![Landing, normal and probe](img/portfolio-night-landing-0-pair.webp)
![Landing, unchanged pixels](img/portfolio-night-landing-0-mask.webp)
![Flow, normal and probe](img/portfolio-paper-case-page-flow-1-pair.webp)
![Flow, unchanged pixels: the light window chrome](img/portfolio-paper-case-page-flow-1-mask.webp)
![Writing, normal and probe](img/portfolio-paper-writing-0-pair.webp)

## Findings

| # | Element | Value and source | Should use | Class |
|---|---|---|---|---|
| 1 | `.hl-stage`: the rounded stage around the Flow rebuild, on the landing and on Flow | `box-shadow: 0 0 0 1px rgb(0 0 0 / .06)`, `site.css:1396` | the line role, as the frame (`--frame` or `--edge`, from `--line`) | raw value |
| 2 | `html::before`, the night cover that fades out on load (landing) | `background:#0f131a`, `sign/sign.css:51`; also `html,body{background:#0f131a}`, `sign/sign.css:2` | `var(--street)` (`tokens.css:41`, the same value) | raw value (source; seen only during the load cover, never at rest) |
| 3 | `figure.win.win-light::before`, the light window bar drawn over screenshots (9 on Flow) | `--win-barc:#e7e7e8; --win-ink:#5c5f63; --win-dot:#c4c6c9` (`site.css:1775`); `box-shadow: 0 0 0 1px rgb(0 0 0 / .16)` (`site.css:1776`, `:1780`); dark fallbacks `#17191c`, `#3a3d42`, `#8b9097` (`site.css:1772-1773`) | none: it depicts another app's chrome | content (ok), already in `contract/unread.json` |
| 4 | `div.pl`, the shade mask over the walking sprite (landing) | inline `background:#000`, `sign/phil-light.js:39` | none: it is the sprite's lighting, masked by `phil-sheet.png` | content (ok) |
| 5 | Scene art: body background, sign plates, rain canvases, and sprite (landing) | PNG and canvas | none | content (ok) |

| 6 | The landing's cards layout paints with ground primitives where a role exists: `.intro` (bg), `.name`, `.blurb`, `.card-bar .contact`, and `body` | `html[data-cards] .intro{background:var(--night)}` (`site.css:1830`); `.name{color:var(--night-ink)}` (`:1888`, `:1893`); `.blurb` `var(--night-ink)` (`:1923`); `.card-bar .contact` `rgb(var(--night-i) / var(--a-mut))` (`:2095`, `:2098`); `body{background:var(--void) url(img/stars.png)}` (`:1940`) | `--bg`, `--ink`, `--i`, and `--mut`, or a named scene-ground role | wrong role (primitive bypasses role); low priority |

Finding 6 is probably deliberate. These elements sit over the night scene, which is always dark, so pinning them to night ink keeps them right whatever scope they're in. For now the values agree, and the bench editor follows `--ink` back to `--night-ink`. The rules only diverge if the landing ever gets a second ground. Light sections that rebind `--ink: var(--paper-ink)` locally (`site.css:963-964`, `.lightbox` at `:848`) are the intended pattern, not findings.

**Counts by class:** raw value 2 (one only in source); wrong role 1 (low); content 3; third-party 0.

### Wrong-role review
Every probe colour that landed was looked up to its token and run through `classify()`. Then the role family was checked against the property. Paints from ground primitives (`pf.ground`) were reviewed by hand, which produced finding 6. Choices within one family (strong vs muted ink, page vs raised) are not judged. The family check flagged three uses, and none of them is wrong:
- `a.go::after` and `b::after` paint `--on-live` as a background. These are arrow glyphs drawn with `mask-image`, so their background is the glyph's colour.
- `a.cue::after` paints `--dim` as a background. This is the scroll cue's arrow mask.
- `li` borders read `--line`, which is the right family.

### Noted from source, not visible to the probe
In the light scope, `--line: rgb(var(--i) / .16)` (`site.css:964`) writes its alpha as a literal rather than `var(--a-line)`. The probe changes colours, not alphas, so this doesn't show in a screenshot.

## Not checked
- The other case pages: App Platform, Dev Dashboard, and side projects.
- The lightbox.
- Hover and focus states.
- Phone widths.
- Pitch pages.
- Rive and canvas internals.
- The vendored Crittable on the portfolio: its submodule is empty in the bench worktree (TRACKER, "Known gaps").
- The cards layout's other grounds. The `html[data-cards]` literals (`#d8d5ce`, `#000`, `#141416`) are an open gap in `contract/unread.json`. None of them painted on the night landing that was checked.

## Suggested entries for `design/surfaces.md`, "Known drift"
For the later portfolio PR (staging first, on Phil's OK). These are not filed yet.
- **`.hl-stage` edge** (`site.css:1396`): `0 0 0 1px rgb(0 0 0 / .06)` is a literal. Use the frame role (`--frame` or `--edge`), so the stage edge follows the ground like every other screen frame. Found by the probe-theme run, 2026-12-19.
- **Night cover** (`sign/sign.css:2`, `:51`): `#0f131a` is written out. It is `--street` (`tokens.css:41`).
- **Cards landing on primitives** (`site.css:1830`, `:1888`, `:1893`, `:1923`, `:1940`, `:2095`, `:2098`): `--night`, `--night-ink`, `--night-i`, and `--void` are used directly where `--bg`, `--ink`, and `--i` exist. Probably deliberate (always over the night scene); say so beside the rules, or move them onto the roles.
