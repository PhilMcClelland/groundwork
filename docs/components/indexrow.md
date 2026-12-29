# IndexRow

A ruled list of records with no column heads: an activity feed, a reading log, a list of tags, the books missing a file. One rule opens the list and a hairline closes each row, the identifying field sits in a fixed column at the start, and when a row leads somewhere the whole row is the target. CSS only: no element and no controller, because a list needs nothing the browser doesn't already do. Code: `src/indexrow.css`. Contract: `contract/indexrow.md` (IR-1..9). Conformance: `docs/components/conformance.md` (the IndexRow section).

**Status: approved** (2026-12-26, review round 22: the contract IR-1 to IR-9 by name, and decision 2 in `docs/ledger/research.md` section 5, option (a): IndexRow as its own part sharing the Ledger's tokens, rather than the Ledger's list layout with no head). These lists have no columns to pair, so a Ledger would carry a head, a template, freeze offsets, and a controller they never use. First consumer: Bookshelf's Activity page (books #111).

## Which one?

| What it is | Use |
|---|---|
| Rows of the same kind of thing, read across in named columns | the Ledger (`docs/components/ledger.md`) |
| Records you recognise by a date or a name, one per row, no column heads | IndexRow |
| Key and value pairs | a `<dl>` |

## Anatomy

```html
<ul data-gw-part="index-list" role="list" data-gw-wrap>               <!-- role="list": see below -->
  <li data-gw-part="index-row">
    <span data-gw-part="index-cell" data-gw-fixed>2026-12-24</span>   <!-- the identifying column -->
    <span data-gw-part="index-cell" data-gw-grow data-gw-truncate title="Pride and Prejudice · manual upload">
      <button type="button" data-gw-part="index-target">Pride and Prejudice</button> · manual upload
    </span>
    <button type="button">Retry</button>                                <!-- another control keeps its own press -->
    <span data-gw-part="index-cell" data-gw-align="end">3m ago</span>
  </li>
</ul>
```

- **The parts:** `index-list` (the `<ul>` or `<ol>`), `index-row` (each `<li>`), `index-cell`, and `index-target` (the row's one primary control).
- **`role="list"`** goes on the list. Products remove list markers (`list-style: none`, Tailwind's preflight does it to every list), and WebKit then drops the list's role, so VoiceOver stops saying "list, 12 items" (IR-1).
- **Cells:** content-sized by default.
  - `data-gw-fixed`: the identifying column, `--gw-index-fixed-width` wide in every row (IR-3). A list with two fixed columns (a date, then a kind) gives the second its own width with a utility class or the token on that column's cells.
  - `data-gw-grow`: takes the rest of the row, from a basis of `--gw-index-grow-basis` (0 by default; set it when the list wraps, below).
  - `data-gw-align="end"`: pushed to the row's end, end-aligned, tabular figures.
  - `data-gw-truncate`: one line with an ellipsis, and the cell must give its full text another way, a `title` or a tooltip (IR-5). A `title` does nothing on touch screens; where the cut-off text matters on a phone, wrap instead. The title needs the same words in the same order as the cell, and may add symbols between them ("Author: Old → New" for a cell that shows the old and new values side by side).
  - A line clamp (`-webkit-line-clamp`) on an element in a cell is a truncation too: IR-5 compares its `scrollHeight` with its `clientHeight` (cut when more than half a line is hidden, since `scrollWidth` never shows a clamp) and asks the same title of the clamped element or its cell.
- **`data-gw-release`** on the list says the product lets the identifying column take its natural width on narrow screens, at a breakpoint it picks (Bookshelf: below `sm`, so a job's outcome stays readable on a phone). Groundwork doesn't set the breakpoint; the attribute tells IR-9 the narrower column is intended.
  - **`data-gw-release="narrow"`** is for a column that stays fixed but is narrower on narrow screens (Bookshelf's issue covers: `w-16 sm:w-20`). The product sets the narrower width at its breakpoint; IR-9 then checks the column is still one width in every row there, so the rows stay aligned. Use it rather than the bare attribute whenever the narrow column is still a fixed width: the bare one lets each row's cell be its own width.
- **`data-gw-wrap`** on the list lets a row's cells wrap under each other on a narrow box instead of truncating (IR-9). Give the growing cell a basis (`--gw-index-grow-basis: 12rem`) so it drops below the fixed columns when it would be narrower than that.

## The whole row as one target

When a row stands for something you can open, the whole row is the target (IR-4), the same thing Bookshelf's canonical "Ruled ledger" asks for.

- Mark the row's one primary control, a real `<button>` or `<a href>`, as `index-target`. Its `::after` stretches over the row, so a press anywhere on the row, its date, its text, its padding, is a press on that control. The row is one Tab stop, and a screen reader hears one control with its own name, not a row of text with a button somewhere in it.
- **Other controls keep their own press and Tab stop:** every other `a[href]`, `button`, `input`, `select`, `textarea`, `summary`, `label`, or `[tabindex]` in the row is raised above the stretched layer.
- **Hover** shows on the whole row (`--gw-index-row-hover-bg`), and only on rows that have a target. Read-only rows don't change on hover, so a row that does nothing never looks pressable.
- **Nothing between the target and the row may be positioned**, transformed, or contained: that box would become the `::after`'s containing block and trap it. A truncating cell is fine: its overflow doesn't clip an absolutely positioned box whose containing block is outside it. A target in a truncating cell truncates itself (a button is one atomic box, so it would otherwise be cut with no ellipsis).
- **Text inside a row with a target can't be selected by dragging**, since the stretched layer is on top. That's the usual cost of a whole-row target; a list whose text people copy (an error message, an id) should give it a control of its own, or no target.

## Focus

The target's focus ring is drawn as an inset border on its `::after`, over the whole row (`--gw-index-ring`), never as the target's own outline (IR-6). Inside the row's box, so neither a truncating cell around the target nor the list's own scroll box (a `max-height` list) clips any side of it, and a border, so forced colours keep it (IR-7). Moving focus changes nothing else: nothing animates in.

## Forced colours and reduced motion

- The top rule and hairlines are borders, and the focus ring is a 2 px `Highlight` frame, so all three survive forced colours (IR-7). The hover ground is a fill and goes, which is fine: it is a hint, not a state.
- The row's ground changes on `--gw-index-row-duration` (0s by default) and never animates under `prefers-reduced-motion: reduce` (IR-8).

## Tokens

All optional. Each falls back to the Ledger's matching token, then to a plain default (system colours), so a product that themes its ledgers gets matching lists without another binding, and an unthemed list is readable and looks like no product.

| Token | Falls back to | Default |
|---|---|---|
| `--gw-index-top-rule` | `--gw-ledger-top-rule` | `2px solid CanvasText` |
| `--gw-index-divider` | `--gw-ledger-divider` | `1px solid GrayText` |
| `--gw-index-row-padding-y` | `--gw-ledger-cell-padding-y` | `0.5rem` |
| `--gw-index-row-padding-x` | `--gw-ledger-cell-padding-x` | `0.25rem` |
| `--gw-index-row-hover-bg` | `--gw-ledger-row-hover-bg` | 5% `CanvasText` |
| `--gw-index-ring` | `--gw-ledger-ring` | `2px solid Highlight` |
| `--gw-index-row-duration` | `--gw-ledger-row-duration` | `0s` |
| `--gw-index-fg` | `--gw-ledger-fg` | `inherit` |
| `--gw-index-row-bg` | none | `transparent` |
| `--gw-index-fixed-width` | none | `8rem` |
| `--gw-index-grow-basis` | none | `0%` |
| `--gw-index-gap` (between cells) | none | `0.75rem` |
| `--gw-index-wrap-gap` (between wrapped lines) | none | `0.125rem` |
| `--gw-index-align` | none | `center` (use `baseline` for cells of mixed type sizes that wrap) |
| `--gw-index-row-min-height` | none | `auto` |

## What it doesn't do

- **No column heads, sorting, or pairing.** A list that needs them is a Ledger.
- **No selection, no checkbox rows, no swipe.** Bookshelf's Admin and Missing EPUBs lists will need checkbox rows (a `<label>` row holding `ui/Checkbox`); a candidate for a later version, measured on those pages first. Swipe rows are not an IndexRow feature: they have their own contract, `contract/swiperow.md` (SW-1..4), which wraps any row and is measured on the products' pages.
- **No arrow-key movement between rows.** Each row's target is a normal Tab stop, as in any list of links.
- **No virtualisation.** These lists are short or capped by their product.
- **No row content.** Badges, stamps, covers, and dates are the product's. A framed cover may be a cell itself (an `<img>` cell with a border: IR-2 skips images and controls) or sit inside a plain cell; a border on any other cell is a cell border, and IR-2 fails it.
- **No product selectors in the checks.** `lib/indexrow-check.mjs` reads Groundwork's parts by default (`IR_MAP`). A product measured on its own markup passes its own map: a cell that truncates with a utility class (Bookshelf's `.truncate`) goes in the map's `truncate`, for example `'[data-gw-truncate], .truncate'`, and Groundwork's default stays product-agnostic.

## Floor

- `:has()` (Baseline 2023) gives rows with a target their hover ground and pointer cursor. Without it a row doesn't change on hover, and the target still works.
- `color-mix()` (Baseline 2023) makes the default hover ground.
- Nothing else is newer than flexbox and absolute positioning.
