# Contract: the Ledger (tables and grids of rows)

Phase 2, step 1 (DECISIONS 2026-12-24, "the Ledger"). These are outcomes with ids, and the conformance runner reports against them. They say what must be true, not how. Groundwork's `ledger` parts, a TanStack table on shadcn markup, a Mantine Table, or a native `<table>` can each pass. Research and the proposed anatomy: `docs/ledger/research.md`.

A ledger is rows of the same kind of thing, read across in columns: a wishlist of cards with a price per store, orders with their items, an admin list of users. It has a head that names the columns, a body of rows, and sometimes a row that opens in place to show more (an expansion). It may be virtualised (only the rows near the viewport exist), which the product owns. A plain list with no column heads (a ruled ledger list) is IndexRow, not this.

Outcomes are measured on a page's own data. "A column" means a header cell and the cells under it in each row.

## Ledger (LG)

- **LG-1 Semantics.** The accessibility tree has a table or grid, then rows, then column headers and cells, and each cell's column header names it, in Chrome, Firefox, and WebKit. This holds for `<div>` markup with roles and for `<table>` markup whose display has been changed (changing `display` on table elements can drop their roles).
- **LG-2 Header pairing.** Each header cell's left and right edges equal the edges of its column's cells in every rendered row, within half a CSS pixel, before and after a sideways scroll and with columns frozen. Headers line up with their values because they share one layout, not because two lists of numbers happen to agree.
- **LG-3 Expansion joins.** A row that opens in place puts its content directly under the row, starting at a column of the row's own grid (not a hand-set indent) and running to the table's edge. Values in it that repeat the parent's columns (an order's items' quantity and price) sit under those columns. The open row and its expansion share one ground, at rest and on hover, so they read as one object (Snowlands surfaces.md, "Grammar").
- **LG-4 No clipping.** On the page's data, no cell's text is cut off unless the cell is marked to truncate, and a truncated cell gives its full text another way (a `title` or a tooltip that holds it, or, for an abbreviation, an `<abbr>` whose `title` spells it out).
- **LG-5 Declared height holds.** A closed row's rendered height equals the height the product declares for its density, so a virtualiser's size estimate is exact and rows don't jump as they are measured.
- **LG-6 Freeze.** After a sideways scroll, frozen cells keep their place and stay opaque over the cells passing behind them, and a focused control in a non-frozen cell is fully visible, not under a frozen one.
- **LG-7 Sticky head.** After a vertical scroll the head stays at the top of its scroll box, and a row reached by keyboard is not hidden under it.
- **LG-8 Row keyboard.** Where rows are selectable or open, the rows together are one Tab stop (a control inside a row, like a tags button, keeps its own stop); Up and Down move between rows; Enter and Space do what a click on the row does, with its modifiers. Keys pressed on a control inside a row belong to that control. When the focused row is removed, focus goes to its neighbour, not to the page; when it only scrolls out of a virtualised window, focus is left where it was.
- **LG-9 States, not colour alone.** A selected row has `aria-selected="true"`; an open row's control has `aria-expanded="true"`; an unavailable row is dimmed in its content, not only its ground. Selected and open stay distinguishable in forced colours (a border or a mark, not a fill alone).
- **LG-10 Light DOM.** A script that helps the ledger (focus, frozen offsets) never adds, removes, or reorders rows. After the framework re-renders with rows added, removed, and reordered, the row Tab stop and the frozen offsets are still right.
- **LG-11 Narrow screens.** At 360 CSS pixels wide the ledger needs no sideways scroll of the page: it switches to a list layout, collapses columns it marks as optional, or scrolls inside its own box with its first column frozen. An open row's expansion stacks under it on the same ground.
- **LG-12 Reduced motion.** Under `prefers-reduced-motion: reduce`, the row ground and an expansion's reveal don't animate, and a close is instant either way.

Rows that aren't interactive (a read-only admin list) are exempt from LG-8. A ledger with no frozen columns is exempt from LG-6, one with no expansion from LG-3, and one that isn't virtualised from LG-5's virtualiser clause (its rows still hold their declared height if it declares one).
