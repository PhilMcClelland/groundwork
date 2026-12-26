# Ledger baseline: Snowlands on main

Phase 2, step 1: the Ledger contract (`contract/ledger.md`, LG-1..12) run against Snowlands as it is on `origin/main`, on its stub backend, before any Ledger part exists. This is the same approach as Phase 1 step 1. The checks are product-neutral (`lib/ledger-check.mjs`). Each page passes in a map of where its parts are (`scripts/ledger-baseline.mjs`). Results are in `out/ledger-baseline.json`. Nothing in Snowlands was edited.

Measured with Snowlands' own web fonts loaded. The first two runs (5e847c4b, and c5cdc51a in 205caf2) served the product from a checkout whose `node_modules` was a symlink, so Vite refused the font files and text was measured in a fallback face; widths, edges, and pass/fail were the same, but text-dependent numbers (LG-4's truncations, Orders' auto column edges, Community's table width) differ from those runs.

The pages:
- **Wishlist** (DataTable: virtualised, frozen columns, row keyboard)
- **Orders** (IndexTable with an expansion)
- **Community** (a plain Mantine `Table`)
- **Collection desktop** (DataTable, virtualised, no freeze; the planned first slice)

## What fails on main, and why

- **LG-6 freeze, Wishlist.** When the grid scrolls sideways, the frozen columns jump left by 36 px. At rest their left edges are at 0, 72, and 108 px. Their sticky `left` offsets are 0, 36, and 72. So the moment the box scrolls, the ordered and name columns snap 36 px left, over the alert column, which isn't frozen. That answers the open question in Snowlands' `docs/design-context/surfaces.md:162`. The frozen columns are star, ordered, and name (`column-freeze.ts`), and the alert column sits between star and ordered. The offsets add up only the frozen widths, so they leave the alert column out, and it slides under the frozen ones. The other clauses pass. Frozen fills are opaque: 0 of 57 cells are see-through, and 0 of 72 sample points show a cell from behind. A Tags button that starts 247 px under the frozen edge scrolls into view when focused and ends 8 px clear of it.
- **LG-7 sticky head.**
  - **Wishlist:** the head stays at the top of the box (0 px), but a row reached with ArrowUp stops 1 px under it. The head is 41 px tall (40 px cells plus a 1 px bottom border), and the row's `scroll-margin-top` is 2.5rem (40 px). This is a strict reading of a 1 px overlap, but it is the edge where the row's inset focus ring is drawn.
  - **Community:** the head is not sticky. Its `thead`, `tr` and `th` are all `position: static`. With the viewport shortened to 600 px tall so the page can scroll past the head, a 448 px scroll leaves the head 185 px above the top, behind the rows.
  - **Orders:** n/a. Its head is also `position: static` throughout, but even at a 220 px tall viewport the page can't scroll past it (head at 208 px, max scroll 225 px), so whether it sticks can't be seen.
- **LG-3 expansion joins, Orders.** The prediction is confirmed.
  - The expansion's content edge sits at 48 px. That is a hand-set `padding-left`, 4 px off column 2's content edge (44 px). Widen column 1 by 24 px and column 2 moves 24 px while the expansion moves 0. It does not follow the grid.
  - The items are a nested table with its own columns, at 48, 84, and 1192 px, against the row's 0, 34, 311, 483, 763, 934, and 1072. The quantity "×1" lands at 1192–1232 px, not under "Items" (763–934).
  - The ground is the same colour at rest, with the row hovered, and with the expansion hovered. But a received order's row has opacity 0.5 and its expansion has 1, so the pair don't read as one object.
- **LG-4 no clipping, Wishlist.** No cell clips without being marked to truncate. Of the 15 truncated texts, none has a `title`. Each was scrolled into view and hovered, and 10 could be reached that way. None of those 10 showed a tooltip with its full text. They are sub-lines such as "LTR #246 Showcase, Borderless, Bundle" (31 px over), "Beam Me Up Schematic" (17 px over), and "2X2 #190 Full Art, Borderless, Facet Foil" (27 px over). The other 5 couldn't be found again after the virtual window moved, so they are left out. Separately, 28 texts spill past their own box with `overflow: visible`. None of them is hidden under an opaque neighbouring cell at rest.
- **LG-1 semantics, Orders.** In Chrome's own tree, 2 of the 7 column headers have no name: the chevron column and the actions column. Cells in those columns are not named by a header.
- **LG-8 row keyboard, Orders.** Rows open on click but take no focus: 0 rows are in the Tab order, while 10 inner controls are. Enter, Shift+Enter, Control+Enter, and Space click nothing. Enter on the first row's one non-destructive inner control (the store name's tooltip button) doesn't open the row either. The actions were skipped as destructive. As far as this run shows, only the mouse opens a row.
- **LG-9 states, Wishlist.** A click selects the row (`aria-selected="true"`). But in forced colours, comparing the same row before and after selecting it, with focus and hover taken away, only the fill changes, and forced colours replace fills. So selection can't be seen there (the canonical: "an ice fill, never an edge bar"). Unavailable rows, found by scrolling through the body, dim their content (0.5) and keep the row's ground opaque, which passes.
- **LG-9 states, Orders.** No element in an open row has `aria-expanded`. In forced colours an open row still differs from a closed one, because the chevron rotates. In forced colours the same row closed and open differs, because the chevron's rotation changes. A received order is dimmed as a whole row (opacity 0.5), content included, which meets the contract's "dimmed in content" clause.
- **LG-11 narrow screens, Community.** The prediction is confirmed, by a different route than the one assumed: the page itself doesn't scroll sideways. At 360 px the 4-column table is 578 px wide and scrolls inside a 304 px box, but its first column isn't frozen, there is no list layout, and no columns collapse. Wishlist, Orders, and Collection switch to their phone lists in JavaScript, which counts as the list layout. Whether an open row stacks in those lists isn't measured: the phone lists are outside Ledger's first scope (research §5, decision 4).

## The three predictions

| Prediction (research §5, "Order of work") | Measured |
|---|---|
| LG-3 fails on Orders (48 px indent, nested table) | **Confirmed.** It is a set indent that doesn't follow the columns. The nested table's quantity is not under Items. A received order's row and its expansion have different opacity. |
| LG-1 needs checking on DataTable's flex `<tr>` | **Checked in Chrome: roles hold.** Wishlist and Collection expose grid/table → row → columnheader/cell in Chrome's own tree, with every DOM row and cell present and all headers named. **Not checked in Firefox or WebKit**: see the limits below. |
| LG-11 fails on Community | **Confirmed.** It scrolls in its own box without a frozen first column (above). |

## What passes, and what is n/a

- **Passes:**
  - **LG-2 on all four pages:** 0 px edge delta in every row, scrolled down through the virtualised rows, and on Wishlist after a 291 px sideways scroll. On DataTable the pairing comes from 18 of 18 cells carrying the same inline widths as their headers on `display:flex` rows, not from a shared layout. The contract's "because they share one layout" names a mechanism, and a measurement can't grade intent, so the note reports it and the result doesn't depend on it. Orders, Community, and Collection have no sideways scroll at 1280 px, so the after-scroll clause is untested there.
  - **LG-5** on Wishlist (22 rows at 48 px, 6 at 66, no content past a row's box, no slot gaps) and on Collection (14 at 48). The virtualiser also sets row heights inline, so the height check alone is circular. The content-fit and slot-gap checks are the part that tells us something.
  - **LG-12 on all four:** under reduced motion every transition is 1 ms (Snowlands' global rule), counted as instant. With normal motion the row ground runs for 120 ms and Orders' reveal for 200 ms, so a zero under reduced motion means something.
  - **LG-8 on Wishlist:** one row in the Tab order; ArrowDown and ArrowUp move between rows; Enter, Shift+Enter, Control+Enter, and Space each click the row with their modifiers; ArrowDown on an inner button stays on the button; scrolling a focused row out of the virtual window leaves focus alone with no snap-back. **But** 342 inner controls are Tab stops too, and a Tab walk makes 39 stops inside the rows. Settled since (2026-12-24, the Ledger build): LG-8 reads "the rows together are one Tab stop; controls inside a row keep their own", so the pass stands and inner Tab stops are allowed. The generated notes below use that wording since the re-run on Snowlands c5cdc51a; results on every page are unchanged from the first run (5e847c4b).
- **n/a:**
  - **LG-1 in Firefox and WebKit, everywhere.** Playwright no longer exposes those engines' accessibility trees. Its `getByRole` and `ariaSnapshot` compute roles from tag names in its own script and ignore CSS `display`, so they can't see a dropped role. They would report a false pass. Their DOM-mapped counts are in the notes.
  - **LG-3** where no row opens in place. DataTable's expansion props have no production caller.
  - **LG-5** where no height is declared (Orders, Community).
  - **LG-6** where nothing is frozen.
  - **LG-7 on Orders** (above).
  - **LG-8 and LG-9** on read-only rows (Community, Collection).
  - **LG-10 everywhere:** there is no Ledger controller on main yet. LG-10 measures that controller under a framework re-render.

## Limits of this run

- **Unexercised subclauses:**
  - LG-1 in Firefox and WebKit (above). In Chrome, LG-1 checks that every row and cell keeps its role and that every column header has a name. It doesn't read each cell's header association, which assistive tech derives from position.
  - LG-8's "when the focused row is removed, focus goes to its neighbour", which needs a product action.
  - LG-3's "dividers running to the table's edges" beyond the expansion's own right edge (0 px from the table's right on Orders).
  - LG-11's expansion stacking in the phone lists.
- **One map entry is my judgement:** mapping Orders' nested item quantity to the "Items" column.
- **Engines:** Chrome is the Chrome channel, headless, with `--disable-gpu`. Firefox and WebKit are Playwright's builds.

## Negative controls

The checks were first run on a small scratch fixture (not committed): a native `<table>` and a `<div>`-with-roles version, each with a sticky head, a frozen first column, an expansion, a row keyboard, and a forced-colours outline. Both versions passed every outcome they cover. Then one fault at a time was introduced. Each was caught, and nothing else failed:
- a header shifted 3 px: LG-2 fail, "max edge delta 3 px (col 3 left −3, right −3)";
- a price clipped in a 60 px box: LG-4 fail, "1 clipped and not marked (65 px over)";
- transparent frozen cells: LG-6 fail, "30 with a see-through fill";
- `<div>` markup with no roles: LG-1 fail, "root role LayoutTable; 0/31 DOM rows exposed as rows";
- a 48 px expansion indent: LG-3 fail, "nearest parent column edge delta 40 px";
- a selected row with its forced-colours outline removed: LG-9 fail, "nothing but the fill changes";
- with no `scroll-padding-top`, ArrowUp left the row 40 px under the sticky head: LG-7 fail.

To rerun: start the stub and Vite as in the script's header, then run `PLAYWRIGHT_CORE=… GW_SNOWLANDS_REV=<sha> node scripts/ledger-baseline.mjs`. A run takes about 5 minutes.

## Bargains and JJ's Singles: before and after the Ledger

The last two DataTable pages. "Before" is Snowlands main at c84bec39 (entries `bargains` and `jj`, DataTable markup). "After" is the draft branch `gw/ledger-bargains` (entries `bargains-ledger` and `jj-ledger`, run with `--only`), where both are drawn by `LedgerTable` with every row in flow (`virtualized={false}`, as DataTable drew them) at a declared 47 px, their height on main. Both on the stub; JJ's Singles has stub data since that branch (64 made-up listings).

| Outcome | Bargains before | Bargains after | JJ's Singles before | JJ's Singles after |
|---|---|---|---|---|
| LG-1 | pass (Chrome) | pass (Chrome) | pass (Chrome) | pass (Chrome) |
| LG-2 | pass (0 px, also after 215 px sideways) | pass (0 px, also after 215 px) | pass (0 px) | pass (0 px) |
| LG-3 | n/a | n/a | n/a | n/a |
| LG-4 | **fail**: "Nyota Uhura, Communications" cut 38 px, its full text not given another way | pass: the same name shows a tooltip with it | pass (nothing cut at 1280) | pass |
| LG-5 | n/a (no declared height) | pass (11 rows at 47) | n/a | pass (49 rows at 47) |
| LG-6 | pass | pass | n/a | n/a |
| LG-7 | **fail**: a row reached by ArrowUp stops 1 px under the head | pass: 4 px below it | **fail**: the head isn't sticky; the page scrolls, not the table's box | **fail**: unchanged (a product question) |
| LG-8 | pass | pass | n/a (read-only rows) | n/a |
| LG-9 | **fail**: in forced colours a selected row changes only its fill | pass: double rules | n/a | n/a |
| LG-10 | n/a | n/a | n/a | n/a |
| LG-11 | pass (phone list) | pass | pass (phone list) | pass |
| LG-12 | pass | pass | pass | pass |

The draft entries leave `scroller` out of their maps on purpose: with it, LG-7 would look only at the table's own box, which on JJ's Singles never scrolls, and report n/a for a head that scrolls away with the page.

<!-- generated -->

Generated by `node scripts/ledger-baseline.mjs` (checks in `lib/ledger-check.mjs`) on 2026-12-26 00:42 UTC, Snowlands c84bec39 (main); the Bargains and JJ's Singles drafts from gw/ledger-bargains a46ca3ab, scripts/ui-stub-backend.py (stub data). Chrome at 1280×800 unless a note says otherwise.

| Outcome | Wishlist | Orders | Community | Collection (desktop) | Bargains | JJ's Singles | Bargains (Ledger draft) | JJ's Singles (Ledger draft) |
|---|---|---|---|---|---|---|---|---|
| LG-1 Semantics | pass (Chrome; Firefox, WebKit n/a) | **fail** | pass (Chrome; Firefox, WebKit n/a) | pass (Chrome; Firefox, WebKit n/a) | pass (Chrome; Firefox, WebKit n/a) | pass (Chrome; Firefox, WebKit n/a) | pass (Chrome; Firefox, WebKit n/a) | pass (Chrome; Firefox, WebKit n/a) |
| LG-2 Header pairing | pass | pass | pass | pass | pass | pass | pass | pass |
| LG-3 Expansion joins | n/a | **fail** | n/a | pass | n/a | n/a | n/a | n/a |
| LG-4 No clipping | pass | pass | pass | pass | **fail** | pass | pass | pass |
| LG-5 Declared height holds | pass | n/a | n/a | pass | n/a | n/a | pass | pass |
| LG-6 Freeze | pass | n/a | n/a | n/a | pass | n/a | pass | n/a |
| LG-7 Sticky head | pass | n/a | **fail** | pass | **fail** | **fail** | pass | **fail** |
| LG-8 Row keyboard | pass | **fail** | n/a | pass | pass | n/a | pass | n/a |
| LG-9 States, not colour alone | pass | **fail** | n/a | pass | **fail** | n/a | pass | n/a |
| LG-10 Light DOM | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| LG-11 Narrow screens | pass | pass | **fail** | pass | pass | pass | pass | pass |
| LG-12 Reduced motion | pass | pass | pass | pass | pass | pass | pass | pass |

### Wishlist (`/`): Groundwork Ledger (LedgerTable, TanStack + react-virtual)

Source: `shopping/ShoppingTable.tsx, ui/Ledger.tsx`.

| Outcome | Instance | Result | Measured |
|---|---|---|---|
| LG-1 | Wishlist, chromium | pass | Wishlist, Chrome (engine tree): root role grid "Price comparison table"; 20/20 DOM rows exposed as rows; head: 18/18 column headers, all named; body rows whose cell count differs from the DOM: 0 |
| LG-1 | Wishlist, firefox | n/a | Wishlist, firefox: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - grid "Price comparison table":, 20 rows, 18 column headers, 342 cells |
| LG-1 | Wishlist, webkit | n/a | Wishlist, webkit: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - grid "Price comparison table":, 20 rows, 18 column headers, 342 cells |
| LG-2 | Wishlist | pass | 18 columns; at rest: 19 rows, max edge delta 0 px; scrolled down (half): 25 rows, max edge delta 0 px; scrolled down (max): 18 rows, max edge delta 0 px; after scrollLeft 0→291: 19 rows, max edge delta 0 px; how: body rows display:grid (columns [isStarred] 36px [hasAlert] 36px [isPurc), 0/18 cells with an inline width |
| LG-3 | Wishlist | n/a | no row opens in place on this page |
| LG-4 | Wishlist | pass | 10339 cell boxes scanned (every row, scrolled through, and scrolled sideways); clipped and not marked to truncate: 0; marked to truncate and clipped: 15 (0 with a title, 7 an <abbr> spelling it out, 0 described); the rest hovered one by one (8 reached): 8 showed a tooltip with the text, 0 gave the full text no other way; text spilling past its box with overflow visible (at scrollLeft 0, so frozen columns don't count): 28, of which hidden under an opaque neighbour: 0 |
| LG-5 | Wishlist | pass | 28 closed rows measured; declared 48/66 (use-table-virtualization.ts:5-7, set per row by getRowSize); rendered heights 48: 22, 66: 6 (heights are also set inline by the virtualiser, so the rect check alone is circular); content past the row's box: 0; slot gaps that differ from the row above's height: 0 of 27 neighbouring pairs (by aria-rowindex) |
| LG-6 | Wishlist | pass | scrollLeft 0→291: 80 frozen cells drifted at most 0 px; 60 frozen body cells, 0 with a see-through fill, 0/96 sample points showing a cell from behind; focusing button#popover-_r_2ml_ "Staples" (-283 px from the frozen edge, under it) left it 8 px from the frozen edge, inside the box, topmost |
| LG-7 | Wishlist | pass | scroll box: div "Card nameTagsPr; computed position: div sticky, div relative, div sticky; head started 0 px down the scroll box's content; scrolled 240 px: head top 0 px from the box's top; keyboard: ArrowUp onto a row that started -78 px under the head's bottom: now 4 px below it |
| LG-8 | Wishlist | pass | 19 rendered rows, 1 in the Tab order (tabindex ≥ 0); 342 inner controls keep their own Tab stops (allowed: the rows together are one stop); Tab walk: 39 stops inside the rows (first: row div "Sol RingStaples$2.38−17%"); row focus taken; ArrowDown → Smothering Tithe (the next row), ArrowUp → Rhystic Studywot:34:nf (back) (from Rhystic Studywot:34:nf); Enter, Shift+Enter, Control+Enter, Space on the row → clicks: plain, shift, ctrl, plain; ArrowDown on an inner control (button) stayed on it; scrolled 803 px: focus left with the unmounted row (on body), not moved, scrollTop 803 (no snap back); focused-row removal: not exercised (needs a product action) |
| LG-9 | Wishlist | pass | selected: a click on row 2 → aria-selected="true"; in forced colours, the same row before and after selecting (focus and hover removed): changes beyond fill (first change: "nothing" before, "::before "" border 3px" after); open: no expansion here; unavailable: content opacity 0.5 (row's own 1), dimmed in content |
| LG-10 | Wishlist | n/a | Wishlist: no Ledger controller on main yet; LG-10 measures that controller under a re-render (the Phase 1 harness) once it exists |
| LG-11 | Wishlist | pass | at 360 px the ledger is not rendered; the page shows a list layout instead (row "Arcane Signet" found, right edge 194 px); page scrollWidth 360 against 360; an open row's stacking in that list is not measured here (the phone lists are out of Ledger's first scope) |
| LG-12 | Wishlist | pass | (transitions of 10 ms or less count as instant) normal motion: row hover → Transition:background-color:120ms, Transition:background-color:120ms, Transition:box-shadow:120ms, Transition:text-decoration-color:150ms, Transition:opacity:150ms (row transition: background-color 0.12s); reduced: row hover → none (row transition: none 0.001s) |

### Orders (`/orders`): IndexTable (Mantine Table + `.index-table`)

Source: `orders/OrdersPage.tsx:187,321,558`.

| Outcome | Instance | Result | Measured |
|---|---|---|---|
| LG-1 | Orders, chromium | **fail** | Orders, Chrome (engine tree): root role table; 4/4 DOM rows exposed as rows; head: 7/7 column headers, 2 with no name (columns 1, 7); body rows whose cell count differs from the DOM: 0 |
| LG-1 | Orders, firefox | n/a | Orders, firefox: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - table:, 4 rows, 7 column headers, 21 cells |
| LG-1 | Orders, webkit | n/a | Orders, webkit: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - table:, 4 rows, 7 column headers, 21 cells |
| LG-2 | Orders | pass | 7 columns; at rest: 3 rows, max edge delta 0 px; no sideways scroll available (scrollWidth = clientWidth), so the after-scroll clause is untested; how: body rows display:table-row, 1/7 cells with an inline width |
| LG-3 | Orders | **fail** | content edge 48 px from the table's left (cell padding-left 48); nearest parent column edge: col 2 content edge, delta 4 px; first content at 56 px (nearest col 2 content edge, delta 12); widening col 1 by 24 px moved col 2 by 24 px and the expansion's content edge by 0 px (does not follow: a set indent); right edge 0 px from the table's right; content is a nested table with its own columns at 48/84/1192 px against the row's 0/34/311/483/763/934/1072; "×1" at 1192–1232 px, not under "Items" (763–934); ground rest: row 39,39,42,1 op 1 / expansion 39,39,42,1 op 1 (same); row hovered: row 47,47,53,1 op 1 / expansion 47,47,53,1 op 1 (same); expansion hovered: row 39,39,42,1 op 1 / expansion 39,39,42,1 op 1 (same) |
| LG-3 | Orders, received order opened (row 3) | **fail** | content edge 48 px from the table's left (cell padding-left 48); nearest parent column edge: col 2 content edge, delta 4 px; first content at 56 px (nearest col 2 content edge, delta 12); widening col 1 by 24 px moved col 2 by 24 px and the expansion's content edge by 0 px (does not follow: a set indent); right edge 0 px from the table's right; content is a nested table with its own columns at 48/84/1192 px against the row's 0/34/311/483/763/934/1072; "×1" at 1192–1232 px, not under "Items" (763–934); ground rest: row 39,39,42,1 op 0.5 / expansion 39,39,42,1 op 1 (DIFFER); row hovered: row 47,47,53,1 op 0.5 / expansion 47,47,53,1 op 1 (DIFFER); expansion hovered: row 39,39,42,1 op 0.5 / expansion 39,39,42,1 op 1 (DIFFER) |
| LG-4 | Orders | pass | 75 cell boxes scanned (all rows); clipped and not marked to truncate: 0; marked to truncate and clipped: 0 (0 with a title, 0 described); the rest hovered one by one (0 reached): 0 showed a tooltip with the text, 0 gave the full text no other way; text spilling past its box with overflow visible (at scrollLeft 0, so frozen columns don't count): 0, of which hidden under an opaque neighbour: 0 |
| LG-5 | Orders | n/a | the product declares no row height for this ledger (rows size to content); not virtualised |
| LG-6 | Orders | n/a | no frozen columns on this ledger |
| LG-7 | Orders | n/a | the scroll box can't scroll past the head (head 209.2 px down, max scroll 226 at a 220 px tall viewport), so sticking can't be seen; computed position: thead static, tr static, th static |
| LG-8 | Orders | **fail** | 3 rendered rows, 0 in the Tab order (tabindex ≥ 0); 10 inner controls keep their own Tab stops (allowed: the rows together are one stop); Tab walk: 10 stops inside the rows (first: button#tip-_r_65_); row focus not taken (rows are not focusable); Enter, Shift+Enter, Control+Enter, Space on the row → clicks: none, none, none, none; Enter on the first row's 1 non-destructive inner controls (button#tip-_r_68_) → none opened the row; ArrowDown on an inner control (button#tip-_r_65_) stayed on it; scroll-out: not virtualised; focused-row removal: not exercised (needs a product action) |
| LG-9 | Orders | **fail** | selected: rows do not select here; open: no element in the open row has aria-expanded; in forced colours, the same row closed and open: changes beyond fill (first change: "0px solid, 0px solid, transform matrix(0, -1, 1, 0, 0, 0)" before, "0px solid, 0px solid" after); unavailable: content opacity 0.5 (row's own 0.5), dimmed in content |
| LG-10 | Orders | n/a | Orders: no Ledger controller on main yet; LG-10 measures that controller under a re-render (the Phase 1 harness) once it exists |
| LG-11 | Orders | pass | at 360 px the ledger is not rendered; the page shows a list layout instead (row "401games" found, right edge 320 px); page scrollWidth 360 against 360; an open row's stacking in that list is not measured here (the phone lists are out of Ledger's first scope) |
| LG-12 | Orders | pass | (transitions of 10 ms or less count as instant) normal motion: row hover → none; open → Transition:transform:200ms, Animation:expand-reveal:200ms; 40 ms after close: 0 expansion rows left, 0 animating (row transition: opacity 0.2s); reduced: row hover → none; open → Transition:opacity:1ms, Transition:opacity:1ms; 40 ms after close: 0 expansion rows left, 0 animating (row transition: opacity 0.001s) |

### Community (`/community`): plain Mantine `Table` (striped, highlightOnHover)

Source: `CommunityWishlistPage.tsx:365`.

| Outcome | Instance | Result | Measured |
|---|---|---|---|
| LG-1 | Community, chromium | pass | Community, Chrome (engine tree): root role table; 22/22 DOM rows exposed as rows; head: 4/4 column headers, all named; body rows whose cell count differs from the DOM: 0 |
| LG-1 | Community, firefox | n/a | Community, firefox: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - table:, 22 rows, 4 column headers, 84 cells |
| LG-1 | Community, webkit | n/a | Community, webkit: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - table:, 22 rows, 4 column headers, 84 cells |
| LG-2 | Community | pass | 4 columns; at rest: 21 rows, max edge delta 0 px; no sideways scroll available (scrollWidth = clientWidth), so the after-scroll clause is untested; how: body rows display:table-row, 0/4 cells with an inline width |
| LG-3 | Community | n/a | no row opens in place on this page |
| LG-4 | Community | pass | 168 cell boxes scanned (all rows); clipped and not marked to truncate: 0; marked to truncate and clipped: 0 (0 with a title, 0 described); the rest hovered one by one (0 reached): 0 showed a tooltip with the text, 0 gave the full text no other way; text spilling past its box with overflow visible (at scrollLeft 0, so frozen columns don't count): 0, of which hidden under an opaque neighbour: 0 |
| LG-5 | Community | n/a | the product declares no row height for this ledger (rows size to content); not virtualised |
| LG-6 | Community | n/a | no frozen columns on this ledger |
| LG-7 | Community | **fail** | scroll box: the page (viewport shortened to 600 px tall so the page scrolls past the head); computed position: thead static, tr static, th static; head started 262.6 px down the scroll box's content; scrolled 448 px: head top -185.4 px from the box's top (it moved with the content: not sticky), covered by td "a.very.long.address.for."; keyboard: not tried |
| LG-8 | Community | n/a | rows are read-only here (no click on a row does anything); exempt |
| LG-9 | Community | n/a | selected: rows do not select here; open: no expansion here; unavailable: no unavailable rows here |
| LG-10 | Community | n/a | Community: no Ledger controller on main yet; LG-10 measures that controller under a re-render (the Phase 1 harness) once it exists |
| LG-11 | Community | **fail** | at 360 px: page scrollWidth 360 against 360 (no page sideways scroll); ledger 4 columns, 578 px wide, right edge 606; clipped by div "UserCard nameOwnMar (scrolls inside its own box, 578 in 304); first column not frozen; narrowest cell 68 px; no list layout or optional-column collapse |
| LG-12 | Community | pass | (transitions of 10 ms or less count as instant) normal motion: row hover → none (row transition: background-color 0.12s); reduced: row hover → none (row transition: background-color 0.001s) |

### Collection (desktop) (`/collection`): DataTable, virtualised, no freeze or selection

Source: `collection/CollectionTable.tsx:49`.

| Outcome | Instance | Result | Measured |
|---|---|---|---|
| LG-1 | Collection (desktop), chromium | pass | Collection (desktop), Chrome (engine tree): root role grid "Collection table"; 15/15 DOM rows exposed as rows; head: 9/9 column headers, all named; body rows whose cell count differs from the DOM: 0 |
| LG-1 | Collection (desktop), firefox | n/a | Collection (desktop), firefox: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - grid "Collection table":, 15 rows, 9 column headers, 126 cells |
| LG-1 | Collection (desktop), webkit | n/a | Collection (desktop), webkit: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - grid "Collection table":, 15 rows, 9 column headers, 126 cells |
| LG-2 | Collection (desktop) | pass | 9 columns; at rest: 14 rows, max edge delta 0 px; scrolled down (half): 14 rows, max edge delta 0 px; scrolled down (max): 14 rows, max edge delta 0 px; no sideways scroll available (scrollWidth = clientWidth), so the after-scroll clause is untested; how: body rows display:grid (columns [open] 32px [count] 80px [name] 458px [e), 0/9 cells with an inline width |
| LG-3 | Collection (desktop) | pass | content edge 120 px from the table's left (cell padding-left 8); nearest parent column edge: col 3 content edge, delta 0 px; first content at 120 px (nearest col 3 content edge, delta 0); widening col 2 by 24 px (its template track) moved col 3 by 24 px and the expansion's content edge by 24 px (follows the grid); right edge 0 px from the table's right; no nested table; ground rest: row 39,39,42,1 op 1 / expansion 39,39,42,1 op 1 (same); row hovered: row 47,47,53,1 op 1 / expansion 47,47,53,1 op 1 (same); expansion hovered: row 39,39,42,1 op 1 / expansion 39,39,42,1 op 1 (same) |
| LG-4 | Collection (desktop) | pass | 500 cell boxes scanned (every row, scrolled through); clipped and not marked to truncate: 0; marked to truncate and clipped: 0 (0 with a title, 0 described); the rest hovered one by one (0 reached): 0 showed a tooltip with the text, 0 gave the full text no other way; text spilling past its box with overflow visible (at scrollLeft 0, so frozen columns don't count): 0, of which hidden under an opaque neighbour: 0 |
| LG-5 | Collection (desktop) | pass | 14 closed rows measured; declared 48 (--gw-ledger-row-height-default, set from ROW_HEIGHT (use-table-virtualization.ts:5, 48)); rendered heights 48: 14; content past the row's box: 0; slot gaps that differ from the row above's height: 0 of 13 neighbouring pairs (by aria-rowindex) |
| LG-6 | Collection (desktop) | n/a | no frozen columns on this ledger |
| LG-7 | Collection (desktop) | pass | scroll box: div "Store pricesCou; computed position: div sticky, div relative, div static; head started 0 px down the scroll box's content; scrolled 103 px: head top 0 px from the box's top; keyboard: ArrowUp onto a row that started -55 px under the head's bottom: now 4 px below it |
| LG-8 | Collection (desktop) | pass | 14 rendered rows, 1 in the Tab order (tabindex ≥ 0); 14 inner controls keep their own Tab stops (allowed: the rows together are one stop); Tab walk: 15 stops inside the rows (first: row div "1Sol RingCMM setNear Min"); row focus taken; ArrowDown → Arcane Signet\|CMM set\|367\|Near Mint\|\|English (the next row), ArrowUp → Sol Ring\|CMM set\|410\|Near Mint\|foil\|English (back) (from Sol Ring\|CMM set\|410\|Near Mint\|foil\|English); Enter, Shift+Enter, Control+Enter, Space on the row → clicks: plain, shift, ctrl, plain; ArrowDown on an inner control (button "Sol Ring") stayed on it; scrolled 103 px: focus still on its row (still mounted), scrollTop 103 (no snap back); focused-row removal: not exercised (needs a product action) |
| LG-9 | Collection (desktop) | pass | selected: rows do not select here; open: button aria-expanded="true"; in forced colours, the same row closed and open: changes beyond fill (first change: "0px solid, 0px solid" before, "1px solid, 0px solid" after); unavailable: no unavailable rows here |
| LG-10 | Collection (desktop) | n/a | Collection (desktop): no Ledger controller on main yet; LG-10 measures that controller under a re-render (the Phase 1 harness) once it exists |
| LG-11 | Collection (desktop) | pass | at 360 px the ledger is not rendered; the page shows a list layout instead (row "Arcane Signet" found, right edge 265 px); page scrollWidth 360 against 360; an open row's stacking in that list is not measured here (the phone lists are out of Ledger's first scope) |
| LG-12 | Collection (desktop) | pass | (transitions of 10 ms or less count as instant) normal motion: row hover → Transition:background-color:120ms, Transition:background-color:120ms, Transition:box-shadow:120ms, Transition:text-decoration-color:150ms; open → Transition:background-color:120ms, Transition:transform:200ms, Animation:gw-ledger-reveal:200ms, Animation:m_299c329c:1500ms, Animation:m_299c329c:1500ms, Animation:m_299c329c:1500ms, Animation:m_299c329c:1500ms, Animation:m_299c329c:1500ms, Animation:m_299c329c:1500ms, Animation:m_299c329c:1500ms, Animation:m_299c329c:1500ms, Animation:m_299c329c:1500ms; 40 ms after close: 0 expansion rows left, 0 animating (row transition: background-color 0.12s); reduced: row hover → none; open → Transition:height:1ms, Transition:transform:1ms, Animation:m_299c329c:1ms, Animation:m_299c329c:1ms, Animation:m_299c329c:1ms, Animation:m_299c329c:1ms, Animation:m_299c329c:1ms, Animation:m_299c329c:1ms, Animation:m_299c329c:1ms, Animation:m_299c329c:1ms, Animation:m_299c329c:1ms; 40 ms after close: 0 expansion rows left, 0 animating (row transition: none 0.001s) |

### Bargains (`/bargains`): DataTable (TanStack, flex `<tr>`, not virtualised)

Source: `BargainHunterPage.tsx, shopping/data-table.tsx`.

| Outcome | Instance | Result | Measured |
|---|---|---|---|
| LG-1 | Bargains, chromium | pass | Bargains, Chrome (engine tree): root role grid "Price comparison table"; 12/12 DOM rows exposed as rows; head: 15/15 column headers, all named; body rows whose cell count differs from the DOM: 0 |
| LG-1 | Bargains, firefox | n/a | Bargains, firefox: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - grid "Price comparison table":, 12 rows, 15 column headers, 165 cells |
| LG-1 | Bargains, webkit | n/a | Bargains, webkit: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - grid "Price comparison table":, 12 rows, 15 column headers, 165 cells |
| LG-2 | Bargains | pass | 15 columns; at rest: 11 rows, max edge delta 0 px; after scrollLeft 0→215: 11 rows, max edge delta 0 px; how: body rows display:flex, 15/15 cells with an inline width |
| LG-3 | Bargains | n/a | no row opens in place on this page |
| LG-4 | Bargains | **fail** | 1486 cell boxes scanned (all rows, and scrolled sideways); clipped and not marked to truncate: 0; marked to truncate and clipped: 1 (0 with a title, 0 an <abbr> spelling it out, 0 described); the rest hovered one by one (1 reached): 0 showed a tooltip with the text, 1 gave the full text no other way ("Nyota Uhura, Communications" in button "Nyota Uhura, Communica (38 px over)); text spilling past its box with overflow visible (at scrollLeft 0, so frozen columns don't count): 0, of which hidden under an opaque neighbour: 0 |
| LG-5 | Bargains | n/a | the product declares no row height for this ledger (rows size to content); not virtualised |
| LG-6 | Bargains | pass | scrollLeft 0→215: 12 frozen cells drifted at most 0 px; 11 frozen body cells, 0 with a see-through fill, 0/22 sample points showing a cell from behind; focusing a "$14.39[PZA]" (-147 px from the frozen edge, under it) left it 68 px from the frozen edge, inside the box, topmost |
| LG-7 | Bargains | **fail** | scroll box: div "CardOwnReprint  (viewport shortened to 480 px tall so the page scrolls past the head); computed position: thead sticky, tr static, th sticky; head started 0 px down the scroll box's content; scrolled 222 px: head top 0 px from the box's top; keyboard: ArrowUp onto a row that started -81 px under the head's bottom: now -1 px below it |
| LG-8 | Bargains | pass | 11 rendered rows, 1 in the Tab order (tabindex ≥ 0); 84 inner controls keep their own Tab stops (allowed: the rows together are one stop); Tab walk: 55 stops inside the rows (first: row tr "Fierce Guardianship0$14."); row focus taken; ArrowDown → Kogla and Yidaro (the next row), ArrowUp → Otawara, Soaring City (back) (from Otawara, Soaring City); Enter, Shift+Enter, Control+Enter, Space on the row → clicks: plain, shift, ctrl, plain; ArrowDown on an inner control (button "Fierce Guardianship") stayed on it; scroll-out: not virtualised; focused-row removal: not exercised (needs a product action) |
| LG-9 | Bargains | **fail** | selected: a click on row 2 → aria-selected="true"; in forced colours, the same row before and after selecting (focus and hover removed): nothing but the fill changes (forced colours replace fills, so selected is not distinguishable); open: no expansion here; unavailable: no unavailable rows here |
| LG-10 | Bargains | n/a | Bargains: no Ledger controller on main yet; LG-10 measures that controller under a re-render (the Phase 1 harness) once it exists |
| LG-11 | Bargains | pass | at 360 px the ledger is not rendered; the page shows a list layout instead (row "Fierce Guardianship" found, right edge 150 px); page scrollWidth 360 against 360; an open row's stacking in that list is not measured here (the phone lists are out of Ledger's first scope) |
| LG-12 | Bargains | pass | (transitions of 10 ms or less count as instant) normal motion: row hover → Transition:--row-bg:120ms, Transition:opacity:150ms (row transition: --row-bg 0.12s); reduced: row hover → none (row transition: --row-bg 0.001s) |

### JJ's Singles (`/jj-inventory`): DataTable (TanStack, flex `<tr>`, not virtualised, sorted by the server)

Source: `JJInventoryPage.tsx, shopping/data-table.tsx`.

| Outcome | Instance | Result | Measured |
|---|---|---|---|
| LG-1 | JJ's Singles, chromium | pass | JJ's Singles, Chrome (engine tree): root role table "JJ inventory table"; 50/50 DOM rows exposed as rows; head: 7/7 column headers, all named; body rows whose cell count differs from the DOM: 0 |
| LG-1 | JJ's Singles, firefox | n/a | JJ's Singles, firefox: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - table "JJ inventory table":, 50 rows, 7 column headers, 343 cells |
| LG-1 | JJ's Singles, webkit | n/a | JJ's Singles, webkit: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - table "JJ inventory table":, 50 rows, 7 column headers, 343 cells |
| LG-2 | JJ's Singles | pass | 7 columns; at rest: 49 rows, max edge delta 0 px; no sideways scroll available (scrollWidth = clientWidth), so the after-scroll clause is untested; how: body rows display:flex, 7/7 cells with an inline width |
| LG-3 | JJ's Singles | n/a | no row opens in place on this page |
| LG-4 | JJ's Singles | pass | 1261 cell boxes scanned (all rows); clipped and not marked to truncate: 0; marked to truncate and clipped: 0 (0 with a title, 0 an <abbr> spelling it out, 0 described); the rest hovered one by one (0 reached): 0 showed a tooltip with the text, 0 gave the full text no other way; text spilling past its box with overflow visible (at scrollLeft 0, so frozen columns don't count): 0, of which hidden under an opaque neighbour: 0 |
| LG-5 | JJ's Singles | n/a | the product declares no row height for this ledger (rows size to content); not virtualised |
| LG-6 | JJ's Singles | n/a | no frozen columns on this ledger |
| LG-7 | JJ's Singles | **fail** | scroll box: the page; computed position: thead sticky, tr static, th static; head started 188.3 px down the scroll box's content; scrolled 428 px: head top -239.7 px from the box's top (it moved with the content: not sticky), covered by button "Jeska's Will"; keyboard: not tried |
| LG-8 | JJ's Singles | n/a | rows are read-only here (no click on a row does anything); exempt |
| LG-9 | JJ's Singles | n/a | selected: rows do not select here; open: no expansion here; unavailable: no unavailable rows here |
| LG-10 | JJ's Singles | n/a | JJ's Singles: no Ledger controller on main yet; LG-10 measures that controller under a re-render (the Phase 1 harness) once it exists |
| LG-11 | JJ's Singles | pass | at 360 px the ledger is not rendered; the page shows a list layout instead (row "Fierce Guardianship" found, right edge 156 px); page scrollWidth 360 against 360; an open row's stacking in that list is not measured here (the phone lists are out of Ledger's first scope) |
| LG-12 | JJ's Singles | pass | (transitions of 10 ms or less count as instant) normal motion: row hover → Transition:--row-bg:120ms (row transition: --row-bg 0.12s); reduced: row hover → none (row transition: --row-bg 0.001s) |

### Bargains (Ledger draft) (`/bargains`): Groundwork Ledger (LedgerTable, TanStack, not virtualised)

Source: `BargainHunterPage.tsx, ui/Ledger.tsx`.

| Outcome | Instance | Result | Measured |
|---|---|---|---|
| LG-1 | Bargains (Ledger draft), chromium | pass | Bargains (Ledger draft), Chrome (engine tree): root role grid "Price comparison table"; 12/12 DOM rows exposed as rows; head: 15/15 column headers, all named; body rows whose cell count differs from the DOM: 0 |
| LG-1 | Bargains (Ledger draft), firefox | n/a | Bargains (Ledger draft), firefox: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - grid "Price comparison table":, 12 rows, 15 column headers, 165 cells |
| LG-1 | Bargains (Ledger draft), webkit | n/a | Bargains (Ledger draft), webkit: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - grid "Price comparison table":, 12 rows, 15 column headers, 165 cells |
| LG-2 | Bargains (Ledger draft) | pass | 15 columns; at rest: 11 rows, max edge delta 0 px; after scrollLeft 0→215: 11 rows, max edge delta 0 px; how: body rows display:grid (columns [cardName] 200px [collectionCount] 60px ), 0/15 cells with an inline width |
| LG-3 | Bargains (Ledger draft) | n/a | no row opens in place on this page |
| LG-4 | Bargains (Ledger draft) | pass | 1486 cell boxes scanned (all rows, and scrolled sideways); clipped and not marked to truncate: 0; marked to truncate and clipped: 1 (0 with a title, 0 an <abbr> spelling it out, 0 described); the rest hovered one by one (1 reached): 1 showed a tooltip with the text, 0 gave the full text no other way; text spilling past its box with overflow visible (at scrollLeft 0, so frozen columns don't count): 0, of which hidden under an opaque neighbour: 0 |
| LG-5 | Bargains (Ledger draft) | pass | 11 closed rows measured; declared 47 (--gw-ledger-row-height-default, set from rowHeight (BargainHunterPage.tsx BARGAIN_ROW_HEIGHT, 47)); rendered heights 47: 11; content past the row's box: 0 |
| LG-6 | Bargains (Ledger draft) | pass | scrollLeft 0→215: 12 frozen cells drifted at most 0 px; 11 frozen body cells, 0 with a see-through fill, 0/22 sample points showing a cell from behind; focusing a "$14.39[PZA]" (-147 px from the frozen edge, under it) left it 68 px from the frozen edge, inside the box, topmost |
| LG-7 | Bargains (Ledger draft) | pass | scroll box: div "CardOwnReprint  (viewport shortened to 480 px tall so the page scrolls past the head); computed position: div sticky, div relative, div sticky; head started 0 px down the scroll box's content; scrolled 223 px: head top 0 px from the box's top; keyboard: ArrowUp onto a row that started -82 px under the head's bottom: now 4 px below it |
| LG-8 | Bargains (Ledger draft) | pass | 11 rendered rows, 1 in the Tab order (tabindex ≥ 0); 84 inner controls keep their own Tab stops (allowed: the rows together are one stop); Tab walk: 55 stops inside the rows (first: row div "Fierce Guardianship0$14."); row focus taken; ArrowDown → Kogla and Yidaro (the next row), ArrowUp → Otawara, Soaring City (back) (from Otawara, Soaring City); Enter, Shift+Enter, Control+Enter, Space on the row → clicks: plain, shift, ctrl, plain; ArrowDown on an inner control (button#clip-_r_ct_ "Fierce Gua) stayed on it; scroll-out: not virtualised; focused-row removal: not exercised (needs a product action) |
| LG-9 | Bargains (Ledger draft) | pass | selected: a click on row 2 → aria-selected="true"; in forced colours, the same row before and after selecting (focus and hover removed): changes beyond fill (first change: "nothing" before, "::before "" border 3px" after); open: no expansion here; unavailable: no unavailable rows here |
| LG-10 | Bargains (Ledger draft) | n/a | Bargains (Ledger draft): no Ledger controller on main yet; LG-10 measures that controller under a re-render (the Phase 1 harness) once it exists |
| LG-11 | Bargains (Ledger draft) | pass | at 360 px the ledger is not rendered; the page shows a list layout instead (row "Fierce Guardianship" found, right edge 150 px); page scrollWidth 360 against 360; an open row's stacking in that list is not measured here (the phone lists are out of Ledger's first scope) |
| LG-12 | Bargains (Ledger draft) | pass | (transitions of 10 ms or less count as instant) normal motion: row hover → Transition:background-color:120ms, Transition:opacity:150ms (row transition: background-color 0.12s); reduced: row hover → none (row transition: none 0.001s) |

### JJ's Singles (Ledger draft) (`/jj-inventory`): Groundwork Ledger (LedgerTable, TanStack, not virtualised, sorted by the server)

Source: `JJInventoryPage.tsx, ui/Ledger.tsx`.

| Outcome | Instance | Result | Measured |
|---|---|---|---|
| LG-1 | JJ's Singles (Ledger draft), chromium | pass | JJ's Singles (Ledger draft), Chrome (engine tree): root role table "JJ inventory table"; 50/50 DOM rows exposed as rows; head: 7/7 column headers, all named; body rows whose cell count differs from the DOM: 0 |
| LG-1 | JJ's Singles (Ledger draft), firefox | n/a | JJ's Singles (Ledger draft), firefox: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - table "JJ inventory table":, 50 rows, 7 column headers, 343 cells |
| LG-1 | JJ's Singles (Ledger draft), webkit | n/a | JJ's Singles (Ledger draft), webkit: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): - table "JJ inventory table":, 50 rows, 7 column headers, 343 cells |
| LG-2 | JJ's Singles (Ledger draft) | pass | 7 columns; at rest: 49 rows, max edge delta 0 px; no sideways scroll available (scrollWidth = clientWidth), so the after-scroll clause is untested; how: body rows display:grid (columns [cardName] 698px [jjPrice] 130px [market), 0/7 cells with an inline width |
| LG-3 | JJ's Singles (Ledger draft) | n/a | no row opens in place on this page |
| LG-4 | JJ's Singles (Ledger draft) | pass | 1261 cell boxes scanned (all rows); clipped and not marked to truncate: 0; marked to truncate and clipped: 0 (0 with a title, 0 an <abbr> spelling it out, 0 described); the rest hovered one by one (0 reached): 0 showed a tooltip with the text, 0 gave the full text no other way; text spilling past its box with overflow visible (at scrollLeft 0, so frozen columns don't count): 0, of which hidden under an opaque neighbour: 0 |
| LG-5 | JJ's Singles (Ledger draft) | pass | 49 closed rows measured; declared 47 (--gw-ledger-row-height-default, set from rowHeight (JJInventoryPage.tsx JJ_ROW_HEIGHT, 47)); rendered heights 47: 49; content past the row's box: 0 |
| LG-6 | JJ's Singles (Ledger draft) | n/a | no frozen columns on this ledger |
| LG-7 | JJ's Singles (Ledger draft) | **fail** | scroll box: the page; computed position: div sticky, div relative, div static; head started 188.3 px down the scroll box's content; scrolled 428 px: head top -239.7 px from the box's top (it moved with the content: not sticky), covered by button#clip-_r_49_ "Jeska's Will"; keyboard: not tried |
| LG-8 | JJ's Singles (Ledger draft) | n/a | rows are read-only here (no click on a row does anything); exempt |
| LG-9 | JJ's Singles (Ledger draft) | n/a | selected: rows do not select here; open: no expansion here; unavailable: no unavailable rows here |
| LG-10 | JJ's Singles (Ledger draft) | n/a | JJ's Singles (Ledger draft): no Ledger controller on main yet; LG-10 measures that controller under a re-render (the Phase 1 harness) once it exists |
| LG-11 | JJ's Singles (Ledger draft) | pass | at 360 px the ledger is not rendered; the page shows a list layout instead (row "Fierce Guardianship" found, right edge 156 px); page scrollWidth 360 against 360; an open row's stacking in that list is not measured here (the phone lists are out of Ledger's first scope) |
| LG-12 | JJ's Singles (Ledger draft) | pass | (transitions of 10 ms or less count as instant) normal motion: row hover → Transition:background-color:120ms (row transition: background-color 0.12s); reduced: row hover → none (row transition: none 0.001s) |
