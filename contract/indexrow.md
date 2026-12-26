# Contract: IndexRow (a ruled list of records)

Phase 2, after the Ledger. **Approved by Phil by name on 2026-12-26** (review round 22: "Its own part; approve IR-1 to IR-9"), with `docs/ledger/research.md` section 5 decision 2, which it follows: option (a), IndexRow as its own part sharing the Ledger's tokens. These are outcomes with ids, and the conformance runner reports against them. They say what must be true, not how. Groundwork's `index-list` parts, a hand-made `<ul>` of flex rows, or a framework's list can each pass.

An index list is records you recognise by a date or a name, one per row, with no column heads: an activity feed, a reading log, a list of tags, the books missing a file. One rule opens the list and a hairline closes each row, so the structure comes from line, not boxes. The identifying field sits in a fixed column at the start. When a row leads somewhere, the whole row is the target. Rows of the same kind read across in named columns are a Ledger (`contract/ledger.md`), not this.

Outcomes are measured on a page's own data. "A row's target" is the one control in the row that the row stands for (open the book, open the issue); a row with no target is read-only and is exempt from IR-4 and IR-6.

## IndexRow (IR)

- **IR-1 Semantics.** The list is exposed as a list of list items, one per row, in Chrome, Firefox, and WebKit. A `<ul>` whose markers are removed (`list-style: none`) carries `role="list"`, because WebKit drops the list role then. It is never a table or grid: it has no column heads to name its cells.
- **IR-2 Rules.** A rule runs above the first row, at least as heavy as the hairlines, and a hairline runs under every row, the last included, each across the list's full width. Nothing else draws lines or boxes between cells: no column rules, no cell borders, no row boxes.
- **IR-3 Fixed identifying column.** The identifying cell starts and ends at the same x in every row, within half a CSS pixel, whatever the length of its own text or of the other cells, so the column reads as one edge.
- **IR-4 The whole row is one target.** On a row with a target, a press anywhere on the row that isn't on another control (its identifying cell, its text, its end figure, its padding) reaches the target. The row is one Tab stop for it. Any other control in the row keeps its own press and its own Tab stop. Hovering anywhere on the row shows on the whole row, not only on the target's text.
- **IR-5 No clipping.** On the page's data, no cell's text is cut off unless the cell is marked to truncate, and a truncated cell gives its full text another way (a `title` or a tooltip that holds it, or, for an abbreviation, an `<abbr>` whose `title` spells it out).
- **IR-6 Focus ring never clipped.** A row's target, focused from the keyboard, shows a ring around the row, inside the row's box, and nothing clips any side of it: not a truncating cell around the target, not the list's own scroll box, not a container (IE-10).
- **IR-7 Forced colours.** In forced colours (Windows contrast themes) the top rule, the hairlines, and the focus ring are still drawn: borders or outlines, not fills or shadows.
- **IR-8 Reduced motion.** Under `prefers-reduced-motion: reduce`, a row's ground doesn't animate on hover.
- **IR-9 Narrow screens.** At 360 CSS pixels wide the list needs no sideways scroll of the page. Each row's cells either truncate (IR-5) or wrap under each other, and the identifying column keeps its width, unless the list says it lets that column go (`data-gw-release`): then below a breakpoint the product picks, the column takes its natural width, so what follows it stays readable (decided in review round 22, for Bookshelf's activity feed).

## How it is measured

`scripts/indexrow-components.mjs`, run by `scripts/conformance-components.mjs` (or alone with `--only indexrow`), on the fixture pages in `fixtures/indexrow/`: the accessibility tree from Chrome (IR-1; in Firefox and WebKit the explicit role is checked, since Playwright can't read their own trees), computed borders (IR-2, IR-7 under emulated forced colours), rects per row (IR-3, IR-9 at 360 px), `elementFromPoint` at the start, middle, and end of each row with a target, in Chrome, Firefox, and WebKit (IR-4), `scrollWidth` against `clientWidth` (IR-5), the target, focused from the keyboard, and its ring's rect against every clipping ancestor (IR-6), and the row's transition on hover with and without reduced motion (IR-8). Negative controls each break one outcome and must fail only that one.
