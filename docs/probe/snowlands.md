# Probe-theme: Snowlands

Run 2026-12-19 with `node scripts/probe.mjs snowlands` against the bench worktree on :8872, which uses the repo's UI stub backend on :8875.

- **Worktree:** `.gw-bench/snowlands`, `fb2f83d4`.
- **Overlay:** Phil's bench edits to `frontend-react/src/index.css`, which change 5 values. So "normal" here means main plus that overlay.
- **Method:** product-design-context's probe-theme check (`references/verification.md`).
  - All 151 colour tokens get their own loud value, `!important` at `:root`. That covers the `:root` roles in `index.css` and Mantine's ten-shade scales as `--mantine-color-<scale>-<n>`, which are checked against Mantine's generated style tag.
  - The page loads twice normally and once with the probe, at 1200×900 with reduced motion.
  - Colour properties that paint are compared element by element, and pixels are compared too.
- **Not probed:** shadows and durations.

## Screens

| Screen | Result | Unchanged colour properties |
|---|---|---|
| Wishlist (`/`) | **fail** (raw value; plus third-party and content) | 93 |
| Bargains (`/bargains`, the price grid) | **fail** (raw value; plus third-party) | 6 |
| Collection (`/collection`) | **fail** (raw value; plus third-party and content) | 11 |
| Orders (`/orders`) | third-party only | 6 |
| UI elements gallery (`/ui-elements`) | **fail** (raw values; plus third-party and content) | 87 |
| Dashboard (`/dashboard`) | **fail** (raw value; plus third-party) | 10 |
| Decks (`/decks`) | **not checked** | 4 |
| Deck page, league, and community | **not checked** | |

**About the Decks screen:** the stub answers `/api/decks` with `{}`, so the page renders its error boundary, "TypeError: decks.map is not a function". The 4 unchanged values are on that error screen. Stub coverage for decks is still an open TRACKER item.

Most of the unchanged-property counts come from a few sources repeated many times (four borders per badge, for example). The distinct sources are listed below.

![Wishlist, normal and probe](img/snowlands-wishlist-0-pair.webp)
![Wishlist, unchanged pixels: gray filter buttons, tag badges, and the nav count](img/snowlands-wishlist-0-mask.webp)
![Bargains, normal and probe](img/snowlands-bargains-0-pair.webp)
![UI elements, normal and probe](img/snowlands-ui-elements-gallery-0-pair.webp)
![UI elements, tokens section](img/snowlands-ui-elements-gallery-1-pair.webp)

## Findings

### 1. Nav count badge: white text set inline
- **Class:** raw value.
- **Element:** the nav count badge, `span "1"`, on every page with the nav (5 screens).
- **Value and source:** `color: '#fff'` on `background: 'var(--primary)'`, `Layout.tsx:266`. The 18 px badge at `Layout.tsx:578` has the same pattern; it is not rendered on these screens.
- **Should use:** `var(--primary-foreground)` (action.on-primary).

### 2. Gallery copy of the nav pill
- **Class:** raw value.
- **Element:** the "Active (Pink)" and "Admin Active (Yellow)" nav-pill demos on the UI gallery.
- **Value and source:** `backgroundColor: 'rgba(236, 72, 153, 0.12)'` (`UIElementsPage.tsx:753`) and `'rgba(250, 176, 5, 0.12)'` (`:783`). The real pill uses `var(--brand-muted-bg)` (`Layout.tsx`, the nav-pill block) and `var(--warning-muted-bg)` (`index.css:329`), so the gallery shows a stale pink.
- **Should use:** `var(--brand-muted-bg)` and `var(--warning-muted-bg)`.

### 3. Mantine's `white`, not set in the theme
- **Class:** third-party.
- **Elements:**
  - Filled Button and ActionIcon labels and icons (16).
  - Filled and Dot Badge labels (3).
  - Switch thumb background and border (15, Bargains and gallery).
  - Checkbox tick (2).
  - Code text (1).
  - In the dark scheme, `--mantine-color-default-color` resolves to white, so the Default Button and Badge text (11) is white too.
- **Value and source:** `--mantine-color-white: #fff`. This is Mantine's default `theme.white`. `theme.ts` doesn't set `white` (its comment at `:48` says filled controls are "white-on-zinc" on purpose).
- **Should use:** action.on-primary and on-solid (`--primary-foreground`) for filled controls, and ink.strong (`--foreground`) for default.

### 4. Mantine's default `gray` scale
- **Class:** third-party, but Snowlands chooses to use it.
- **Elements:**
  - Filter buttons "Any order status", "Any star", and "Any tag" (17 text and icon).
  - ActionIcon icons (14 strokes).
  - Gray light Badges (4).
  - A gallery dot set inline to `var(--mantine-color-gray-6)`.
- **Value and source:** `--mantine-color-gray-light-color` is `var(--mantine-color-gray-3)`, which is `#dee2e6`; the gray light background is `rgba(134,142,150,.15)`. Gray is not one of `theme.ts`'s scales. It comes from `color="gray"`, which has 96 uses in `frontend-react/src`.
- **Should use:** ink.muted (`--muted-foreground`) and the `neutral` scale.

### 5. Mantine's generated `-light` variants
- **Class:** third-party, generated. Not drift.
- **Elements:** warning, neutral, and negative light Buttons, Badges, and ActionIcons (6).
- **Value and source:** `--mantine-color-warning-light: rgba(236, 146, 8, 0.15)` and the like. Mantine computes these as literals from the `theme.ts` tuple, so a theme.ts edit does reach them; a runtime override can't.

### 6. Deck tag badges
- **Class:** content (ok).
- **Elements:** "Staples", "Atraxa deck", "Lands", and "Beam Me Up Schematic" (Wishlist), and the gallery's tag swatches.
- **Value and source:** the user's tag colours, which are data (stub `TAGS`, `scripts/ui-stub-backend.py:94`). Mantine Badge writes them inline. The gallery's palette (`UIElementsPage.tsx:500`) demonstrates the same data colours.

### 7. Default text paints from Mantine's scale, not the text roles
- **Class:** wrong role (Mantine's own role bypasses Snowlands' role), with two values for one job.
- **Where it comes from:**
  - `index.css:3` orders the layers `theme, base, mantine, components, utilities`. So Mantine's body rule beats `body { @apply bg-background text-foreground }` (`index.css:212-214`).
  - Every inherited text colour is therefore `--mantine-color-text` = `dark-0` = `#FAFAFA` (`theme.ts:16`), while `--foreground` is `#F4F4F5` (`index.css:90`).
  - Under the probe, 281 text and icon paints landed on `dark-0`. Example: card names in the grid, where `CardNameLink.tsx:24` and `:49` set `style={{ color: 'inherit' }}` and so cancel the `text-foreground` class callers pass.
  - Muted text is the same story. `c="dimmed"`, with 372 uses, paints `--mantine-color-dimmed` = `dark-2` = `#D4D4D8` (186 paints), while `--muted-foreground` is `#B4B4BC`, "brightened zinc-400: readable muted text (WCAG AA)" (`index.css:101`).
- **Should use:** `--foreground` and `--muted-foreground`. Either point Mantine's text and dimmed at them, or make `dark-0` and `dark-2` equal them and add the pairs to `contract/invariants.json`, as shade 4 already is.
- **Ground:** the page background is fine. `body` paints `dark-7` through Mantine, but `--background` is `var(--mantine-color-dark-7)` (`index.css:89`), so both name one value.

### 8. Mantine's default border is a third line value
- **Class:** third-party.
- **Elements:** Tabs list rule, default and outline Buttons, ActionIcons, Badges, and the Switch track (47 border paints, on Collection, the gallery, and Dashboard).
- **Value and source:** `--mantine-color-default-border` = `dark-4` = `#71717A`. No Snowlands line role has this value: `--border` is `rgba(255,255,255,.08)`, and `--table-border-strong` is `.12`.
- **Should use:** a line role, after deciding which strength a control's edge should be.

**Counts by class (distinct findings):** raw value 2; wrong role 1 (finding 7, text and muted); content 1; third-party 4.

Two notes on what the probe couldn't see:
- **Mantine's `-light` variants** are written as literals by Mantine itself, so a runtime override can't reach them. They do follow a `theme.ts` edit, which makes them a limit of the probe rather than drift.
- **The price grid follows the probe.** Every row, cell, and price colour changed, and its only unchanged values are the two Mantine switch thumbs. It passes on main too: the probe sets each `--table-row-*` token directly, so it doesn't matter whether that token is a literal (main) or `var(--card)` (the bench overlay, which is #1206). What #1206 changes, rows following `--card`, is a role-to-role link this check doesn't measure.

### Wrong-role review
Each landed probe colour was mapped back to its role, or to its namespace for Mantine shades and the `sl.*` groups. Then the role family was checked against the property.
- **The family check:** one rule was flagged, a "line" token on a border, which is correct. The other candidates are the gallery's swatches (status inks shown as 48 px fills, by design) and 8 px status dots that use the ink as a fill.
- **Namespaced paints:** reviewed by hand. They produced findings 7 and 8. The `--price-*`, `--table-*`, and `--sparkline-*` groups paint what their names say.
- **Not judged:** choices within one family, such as strong vs muted ink, or card vs page.

## Not checked
- Decks, the deck page, league, community, and the proxy and Netrunner pages. The stub doesn't serve these.
- Modals, popovers, menus, and tooltips (closed on load).
- Hover and focus states.
- Phone widths.
- The light scheme. `App.tsx` forces dark, so there is no second mode.
- Raw `'white'` / `'#fff'` literals in screens the stub doesn't reach (source only, not probed): `TrackerSpoilerGrid.tsx:328`, `SearchResultCard.tsx:97` and `:116`, `DeckCard.tsx:277`, `FlippableCardImage.tsx:112`, `Layout.tsx:578`. Some sit on card art, where white may be right.

## Suggested entries for `docs/design-context/surfaces.md`, "Known drift"
For the later Snowlands PR. These are not filed yet.

Under "Looks like a bug":
- `Layout.tsx:266` (and `:578`): the nav count badge text is `'#fff'` on `var(--primary)`; use `var(--primary-foreground)`.
- `UIElementsPage.tsx:753` and `:783`: the gallery's nav-pill demo has its own fills, a stale pink and an amber. The real pill uses `--brand-muted-bg` and `--warning-muted-bg`, so the gallery shows a pill that doesn't exist.

New, "Two sources for one colour" (probe-theme run 2026-12-19, groundwork `docs/probe/snowlands.md`):
- **Text.** Mantine's `--mantine-color-text` (dark-0, `#FAFAFA`) paints all inherited text, because the `mantine` layer follows `base` (`index.css:3`, `:212-214`). `--foreground` is `#F4F4F5`. `CardNameLink.tsx:24,49` `color: inherit` cancels `text-foreground`.
- **Muted text.** `c="dimmed"` (372 uses) is dark-2, `#D4D4D8`, while `--muted-foreground` is `#B4B4BC` (chosen for AA).
- **Lines.** Mantine's default border is dark-4, `#71717A`, a third line value beside `--border` and the table borders.
- **Mantine `white` and `gray`.** `theme.white` is unset, so filled controls and the Switch thumb use `#fff`. `color="gray"` (96 uses) uses Mantine's default gray scale, which isn't in `theme.ts`.
