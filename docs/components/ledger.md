# The Ledger

Tables and grids of rows: a wishlist of cards with a price per store, orders with their items, an admin list of users. Groundwork ships CSS parts and an optional framework-free controller, and no element: a product's virtualiser owns the rows, so a `gw-` host couldn't create, move, or reorder them (the light-DOM rule). The CSS draws the column template, the head and rows paired on it, frozen columns, the sticky head, the row and expansion grounds, density, the list layout, and focus. The controller measures the frozen offsets and the head, and runs the rows' keyboard. Code: `src/ledger.css`, `src/ledger.js`, `types/ledger.d.ts`. Contract: `contract/ledger.md` (LG-1..12). Research and the decisions behind it: `docs/ledger/research.md`, DECISIONS 2026-12-24 "the Ledger". Conformance: `docs/components/conformance.md` (the Ledger section).

## Which one?

| What it is | Use |
|---|---|
| Rows of the same kind of thing, read across in named columns | the Ledger |
| A ruled list with no column heads (an activity feed, a list of tags) | IndexRow (its own part, sharing the Ledger's tokens: `docs/components/indexrow.md`, proposed) |
| Key and value pairs | a `<dl>` |

## Anatomy

Div or `<table>` markup. Roles are explicit either way: changing `display` on table elements can drop their roles in some engines, so `role="table"` or `"grid"`, `rowgroup`, `row`, `columnheader`, and `cell` or `gridcell` go on every element, `<table>` markup included.

```html
<div data-gw-part="ledger" data-gw-density="compact|comfortable" data-gw-mode="content">   <!-- tokens, the template -->
  <div data-gw-part="ledger-scroller">                       <!-- the scroll box: the head and frozen cells stick here -->
    <div role="grid" aria-label="Wishlist" data-gw-part="ledger-grid">          <!-- or <table role="grid"> -->
      <div role="rowgroup" data-gw-part="ledger-head">                          <!-- or <thead role="rowgroup"> -->
        <div role="row" data-gw-part="ledger-row">
          <div role="columnheader" data-gw-part="ledger-cell" data-gw-freeze="1">Card</div>
          <div role="columnheader" data-gw-part="ledger-cell" data-gw-align="end">Best</div>
        </div>
      </div>
      <div role="rowgroup" data-gw-part="ledger-body" data-gw-virtual>          <!-- data-gw-virtual when virtualised -->
        <div role="row" data-gw-part="ledger-row" data-gw-key="sol-ring" data-gw-state="selected open" aria-selected="true">
          <div role="gridcell" data-gw-part="ledger-cell" data-gw-freeze="1"><span>Sol Ring</span></div>
          <div role="gridcell" data-gw-part="ledger-cell" data-gw-align="end"><span>$2.38</span></div>
        </div>
        <div role="row" data-gw-part="ledger-expansion" data-gw-key="sol-ring">  <!-- directly after its row -->
          <div role="gridcell" data-gw-part="ledger-cell" aria-colspan="5">…</div>
        </div>
      </div>
    </div>
  </div>
</div>
```

- **The parts:** `ledger` (the root: tokens, the template, the controller's custom properties), `ledger-scroller`, `ledger-grid` (the element with the role), `ledger-head`, `ledger-body`, `ledger-row`, `ledger-cell`, `ledger-expansion`, and inside an expansion `ledger-group` and `ledger-group-row` (values that repeat the parent's columns), plus `ledger-tile` in the list layout.
- **Cells:** `data-gw-freeze="n"` freezes the column (below). `data-gw-align="end"` right-aligns it with tabular figures. `data-gw-truncate` gives an ellipsis, and that cell must give its full text another way, a `title` or a `gw-tooltip` (LG-4). For an abbreviation, an `<abbr>` whose `title` spells it out counts: the title is the expansion, not a repeat. It can go on the cell or on an element in it.
- **Row state** is one attribute, `data-gw-state`, holding any of `selected`, `open`, `unavailable`, and `highlighted`. Pair it with the ARIA: `aria-selected="true"` on a selected row, and `aria-expanded` on the control that opens a row (LG-9). Snowlands' `data-state`, `data-expanded`, `data-unavailable`, and `data-highlighted` map onto it one to one.
- **Unavailable** rows dim their content, never the cell, so frozen cells stay opaque. CSS can't reach a bare text node, so put each cell's text in an element.
- **Header names:** every column head needs a name, including a column of controls (a chevron, a star). Use visually hidden text ("Details") when the head shows nothing (LG-1).

## Columns: one template, two modes

The product sets `--gw-ledger-columns` on the root: a full `grid-template-columns` value with named lines, such as `[open] 40px [name] 244px [tags] 140px [best] 170px [stores] repeat(6, 108px) [end]`. The widths stay the product's measured numbers. The skeleton can read the same variable, so it can't shift.

- **Template mode** (the default, and the only mode for a virtualised body). Every row and expansion is its own grid on the template. The head and the rows pair because each resolves the same tracks, not because two lists of numbers agree. That holds only if **every track has a definite size: a fixed length, or `minmax(<length>, <flex>)`**. `auto`, `min-content`, `max-content`, `fit-content()`, and a bare `1fr` (which is `minmax(auto, 1fr)`) size to each row's own content, so one long cell moves its row's columns away from the head's. The controller warns once when the template has such a track. The negative fixture `plain.html?fault=bare1fr` (a bare `1fr` and one long cell) fails LG-2.
- **Content mode** (`data-gw-mode="content"`, never virtualised). `ledger-grid` is the grid, and the head, body, rows, and expansions are subgrids of it. `auto` and `fit-content()` tracks then fit the widest content across every row, as native table layout did for Orders and admin lists. With a virtualiser the tracks would change as you scroll, so the controller warns if a content-mode body is `data-gw-virtual`. A row's height is at least `--gw-ledger-row-h` and taller when a value needs it (a sentence over two lines), so LG-5 reads the declared height as a minimum here.
- **One width for head and rows.** `ledger-grid` is at least `--gw-ledger-min-width`, or else the head row's min-content, which in template mode is the sum of the track minimums. Every row is the grid's full width. A row is the containing block of its sticky cells, so a row narrower than its tracks would carry its frozen cells away once the box scrolls past its end; one shared width means that never happens. Set `--gw-ledger-min-width` only if the head can't be laid out first (it always is in the fixtures).

## Frozen columns

- Frozen columns are a **contiguous prefix** of the columns, numbered in order: `data-gw-freeze="1"`, `"2"`, … up to `"8"`, on the header cell and on that column's cell in every row.
- Each frozen cell is `position: sticky` at `--gw-ledger-freeze-<n>` (on the root). A virtual row mounted later needs no script: its cells read the custom property.
- The controller measures the head's frozen cells and writes each offset as the summed widths of the frozen head cells before it, then writes `--gw-ledger-freeze-end` (where the frozen columns end). The scroller's `scroll-padding-inline-start` reads that, so a control scrolled in from the start stops clear of the frozen columns, plus room for its ring (`--gw-ledger-ring-reach`).
- **A column between frozen ones breaks the rule**, and the controller warns: offsets add up only frozen widths, so the unfrozen column slides under the frozen ones as the box scrolls. Snowlands' Wishlist does that today with its alert column, 36 px (`docs/ledger/baseline.md`, LG-6). The negative fixture `plain.html?fault=noncontig` reproduces it: it warns and fails LG-6.
- Frozen cells take the row's own ground (`background-color: inherit`), so they stay opaque and follow hover and selection, transitions included.
- The last frozen column casts `--gw-ledger-freeze-shadow` once the box has scrolled sideways. That uses a scroll-driven animation where the browser has one, and the controller's `data-gw-scrolled` on the root where it doesn't.
- **In content mode a frozen body cell starts 1px below its row's top edge** (a margin; its top padding gives the pixel back, so its content doesn't move). Rows there grow with their content, so a row edge can land on a fraction of a pixel, and the positioned cell's ground rounds to its pixel apart from the row's hairline above it. In Snowlands' deck comparison it rounded up over that hairline on some rows, so the divider stopped at the frozen column. A margin rather than a transparent border, because forced colours would paint the border. The list layout resets it. LG-6 checks the inset; `divider.html?fault=noinset` removes it and fails LG-6. The pixel failure has been reproduced only in the product (a dialog over the page), not on a fixture page.
- Stacking: head 3, focus ring and forced-colours marks 2, frozen cells 1 (`--gw-ledger-head-layer`, `--gw-ledger-ring-layer`, `--gw-ledger-freeze-layer`).

## The head

- `ledger-head` is `position: sticky; top: 0`. A row reached by keyboard stops under it: the scroller's `scroll-padding-block-start` is `--gw-ledger-freeze-top`, which the controller measures as the head's full height, borders included. Wishlist's head is 41 px (40 px of cells and a 1 px rule) against a 40 px `scroll-margin`, so a row stops 1 px under it on main.
- `--gw-ledger-top-rule` (Bookshelf's ink rule, none by default) is drawn on the head row, inside its height.
- **`data-gw-head="static"`** on the root says the ledger is short and its head scrolls away with the page by design: a handful of rows with no scroll box of their own, where a sticky head would only cover content (Snowlands' Suggestions, review round 23). Groundwork draws nothing different; the head already stays inside the ledger's scroller, which doesn't scroll when nothing limits its height. The attribute tells LG-7 the head is meant to go with the content: it then checks that the head moves exactly with the content (no partway sticking) and that nothing covers it or a row reached by keyboard. A ledger long enough to scroll a screen needs a sticky head, in its own scroll box (`maxHeight`) as JJ's Singles does.

## Expansion

- **Placement:** an expansion row follows its row in the DOM and uses the row's template. Its cell runs from `--gw-ledger-from` (a line name or number, usually set once on the root) to the table's edge. There is no hand-set indent (LG-3). An expansion's height is its own: it isn't held to the row height.
- **Values under the parent's columns:** put them in a `ledger-group` (a `<ul>` works) of `ledger-group-row`s. The expansion cell, the group, and each group row are subgrids of the expansion row, so they inherit its line names. A value placed at `grid-column: qty` sits under the Qty column, in either mode. Orders' items go under Qty and Total that way, instead of in a nested table with its own columns. A value under a figure column takes `data-gw-align="end"` too, so it ends on the column's edge like the cells above it (the store grid's bucket rows; review round 32).
- **Ground:** an open row and its expansion share `--gw-ledger-row-open-bg`, and hovering the open row brightens both. A selected open row gives its expansion the selected ground too.
- **Motion:** the expansion's content fades and rises in on `--gw-ledger-reveal-duration` (opacity and transform only, never height, because rows are virtualised). It's off under reduced motion. A close is instant: the product removes the row (LG-12).

## Virtualised bodies

- The product's virtualiser (TanStack Virtual, in the fixtures) owns the rows and their positions. Mark the body `data-gw-virtual`, set its height to the virtualiser's total, and give each row `transform: translateY(<start>px)`; the CSS makes the rows absolute and full width.
- **No wrapper around a row and its expansion.** As in Snowlands' DataTable (`data-table.tsx`), the row and its expansion are siblings, each absolutely positioned with its own `translateY` (the expansion's start is the row's start plus the row's height). The virtual slot is the row's declared height plus the expansion's measured height (a ResizeObserver), so nothing sits between the rowgroup and its rows and LG-1 holds (checked in the fixtures).
- The row height is a number the virtualiser needs. The product keeps its constant, and LG-5 checks that it equals `--gw-ledger-row-height-*` for the density.
- Hand the controller the data's keys (`keys(set)` or `hasKey`) so it can tell a deleted row from one that scrolled out of the window.

## The controller

```js
import { ledger } from './vendor/groundwork/ledger.js';
const ctl = ledger(rootEl, { rowKeyboard: true });   // rootEl is [data-gw-part=ledger]
ctl.keys(new Set(rows.map(r => r.id)));            // in the same commit as the render (useLayoutEffect / $effect.pre)
ctl.update();                                      // rarely needed: observers call it
ctl.destroy();
```

- **What it owns, and nothing else (LG-10):** the body rows' `tabindex` (with `rowKeyboard`); `--gw-ledger-freeze-1` … `-8`, `--gw-ledger-freeze-end`, and `--gw-ledger-freeze-top` on the root, through `style.setProperty`; and `data-gw-scrolled` on the root, only where scroll-driven animations are missing. It never adds, removes, moves, or reorders a row or a cell. React and Svelte set style one property at a time, so these don't collide with the product's. If a framework rewrites the whole `style` attribute, the controller sees it and writes its properties again.
- **Row keyboard** (`rowKeyboard: true`, for rows that select or open on click; ported from Snowlands' `use-row-keyboard.ts`):
  - The body rows together are one Tab stop. A control inside a row keeps its own stop. The row that last had focus, or held the focused control, keeps the stop.
  - ArrowDown and ArrowUp move to the next or previous rendered row, scrolled clear of the head.
  - Enter and Space dispatch a click on the row with the key's modifiers, so selection stays in the product's click handler.
  - Keys pressed on a control inside a row belong to that control.
  - When the framework moves the focused row (a reorder), focus stays on it. When the focused row leaves the data, focus goes to the row now in its place. When it only scrolls out of a virtualised window, focus is left where it was.
- **Focus into view:** a control in a cell reached by keyboard scrolls fully into view (`nearest`), clear of the frozen columns. Frozen cells and rows are skipped.
- **Drawing focus:** the row's ring is an inset frame (`::after`, a border, so forced colours keep it) above the frozen cells and below the head. Moving focus changes colour only: nothing animates in.
- **Warnings** (once each, `console.warn`): frozen columns that aren't a contiguous prefix; more than 8 frozen columns; a template-mode track with no definite size; a content-mode body marked virtual; a virtualised ledger whose focused row left the window without the data's keys.

## Narrow screens

- **`data-gw-layout="list"`:** the product switches by its own breakpoint, as Snowlands does at 992 px. The head isn't drawn (it's still read), each row wraps into a card row, and an expansion stacks under its row on the open ground, holding `ledger-tile`s.
- **`data-gw-collapse="sm"` or `"md"`,** for small unvirtualised tables with no phone layout: a container query on the ledger's own width (below 30rem or 48rem) gives the list layout, and cells marked `data-gw-collapse="hide"` (and their head) aren't drawn but are still read, and take no room (since 0.13.3; before, a hidden cell's padding left a 16px gap, in `data-gw-layout="list"` too). A container query can't read a custom property, so the two widths are fixed; a product that needs another writes its own `@container gw-ledger` rule. It works in content mode too (since 0.13.1): the list layout outranks content mode's subgrid, and the grid drops its column tracks.
- Otherwise the ledger scrolls inside its own box with its first column frozen (LG-11).

## Forced colours

Forced colours replace fills, so the states get marks that aren't fills:
- **Selected** (and highlighted): double rules along the row's top and bottom (`--gw-ledger-selected-mark`). They run the row's full width, so they survive a sideways scroll and sit above the frozen cells.
- **Open:** a single rule along the row's top (`--gw-ledger-open-mark`). With the expansion's bottom divider, the pair is framed as one object.
- **Focus:** a 2 px frame on all four sides, in `Highlight`.

The negative fixture `plain.html?fault=forcedfill` removes the selected mark and fails LG-9, which is how Snowlands' Wishlist fails it on main.

## Tokens

All optional. The defaults are system colours and plain values (state grounds are `color-mix()`es of them), so an unthemed ledger is readable and looks like no product. Bind them on the root or an ancestor.

| Group | Tokens |
|---|---|
| Size | `--gw-ledger-row-height-{compact,default,comfortable}` (2rem, 2.5rem, 3rem), `--gw-ledger-head-height`, `--gw-ledger-cell-padding-{x,y}`, `--gw-ledger-expansion-padding-y`, `--gw-ledger-group-row-height`, `--gw-ledger-font-size`, `--gw-ledger-min-width` |
| Head | `--gw-ledger-head-bg`, `--gw-ledger-head-fg`, `--gw-ledger-head-font-size`, `--gw-ledger-head-font-weight` |
| Grounds | `--gw-ledger-bg`, `--gw-ledger-fg`, `--gw-ledger-row-bg`, `--gw-ledger-row-hover-bg`, `--gw-ledger-row-selected-bg`, `--gw-ledger-row-selected-hover-bg`, `--gw-ledger-row-open-bg`, `--gw-ledger-row-open-hover-bg`, `--gw-ledger-unavailable-opacity` |
| Lines | `--gw-ledger-divider` (hairline), `--gw-ledger-head-divider`, `--gw-ledger-top-rule` |
| Freeze and layers | `--gw-ledger-freeze-shadow`, `--gw-ledger-head-layer`, `--gw-ledger-ring-layer`, `--gw-ledger-freeze-layer` |
| Focus and marks | `--gw-ledger-ring` (a border), `--gw-ledger-ring-reach`, `--gw-ledger-selected-mark`, `--gw-ledger-open-mark` |
| Motion | `--gw-ledger-row-duration` (the ground's colour change, 0s by default), `--gw-ledger-reveal-duration` (0s by default) |
| List layout | `--gw-ledger-list-title-weight` |
| Placement | `--gw-ledger-columns` (required), `--gw-ledger-from` |
| Written by the controller | `--gw-ledger-freeze-1` … `-8`, `--gw-ledger-freeze-end`, `--gw-ledger-freeze-top` (don't set these) |

## What it doesn't do

- **No virtualisation**, and no data: no sorting, filtering, row models, column reordering, or selection state. It draws `aria-sort`, `data-gw-state`, and what the product renders.
- **No cell content.** The store price cell, the sparkline, the chevron, and the card name are product cells.
- **No measuring of widths at runtime** in template mode. Widths are measured once, against real data, and the clip check (LG-4) keeps them honest.
- **No edge fade** for "more to the right" yet (Snowlands' 32 px right fade); a product draws its own.
- **No Home/End, PageUp/PageDown, or cell-by-cell (2D) grid navigation.** They're candidates; no product asks for them.
- **No IndexRow.** The ruled list with no column heads is its own part, `src/indexrow.css` (`docs/components/indexrow.md`).

## Floor

- **Template mode** needs nothing newer than CSS grid and `position: sticky`.
- **Content mode** needs subgrid: Baseline 2023 (Chrome 117, Firefox 71, Safari 16). That covers Snowlands' and Bookshelf's evergreen floor.
- **Expansion groups** (`ledger-group`) are subgrids in both modes, so they need subgrid too. Without it, a group's values stack at the start of the expansion instead of under their columns.
- **The frozen edge's shadow** uses a scroll-driven animation (`animation-timeline: scroll()`; Chrome 115, Safari 26) and the controller's `data-gw-scrolled` where that's missing (Firefox today).
- `:has()` (Baseline 2023) picks the last frozen column and the subgrid expansion cell. `color-mix()` (Baseline 2023) makes the default state grounds. A truncated cell centres its text with `align-content` on a block (Chrome 123, Firefox 125, Safari 17.4); older engines draw it at the top of the row.
- An absolutely positioned row can't be a subgrid: an abspos box isn't a grid item, so it falls back to no columns. Measured in `subgrid.html` (not graded): 0 px off for an in-flow subgrid row, up to 335 px for an abspos one. That's why virtualised bodies use template mode.
- LG-1 in Firefox and WebKit is **not checked**. Playwright can't read those engines' own accessibility trees, so roles that a `display` change drops there wouldn't show. The explicit roles are the mitigation.
