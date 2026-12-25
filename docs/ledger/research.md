# Ledger: research for Groundwork Phase 2, step 1

2026-12-24. Read-only. Snowlands evidence is from `.gw-bench/snowlands-ctl-main`, which matches `origin/main` 5e847c4b (#1222). Bookshelf evidence is from main 09aa6ed, plus `.gw-bench/bookshelf-fields` e671c9e for the wrappers. Paths are under `frontend-react/src/components/` (Snowlands) and `bookshelf/frontend/src/` (Bookshelf) unless they say otherwise. Nothing here was run in a browser: every statement is read from code.

## 0. The short version

- **Snowlands' four table systems** are: (1) `DataTable`, which is TanStack Table plus react-virtual on shadcn `<table>` primitives with flex rows; (2) `IndexTable`, which is Mantine `Table` plus one `.index-table` recipe; (3) plain Mantine `Table`, styled per call, with 16 roots in 12 files; and (4) the shadcn `ui/table.tsx` primitives, now used only inside DataTable. A fifth family duplicates the price-grid row: the phone lists. There are five of them (about 2,250 lines), each with its own window virtualiser and its own expansion.
- **"Measured columns" means widths a person measured.** In Snowlands it means fixed px widths that someone measured by hand against clipping on a real wishlist and keeps in one constants file (`shopping/column-widths.ts`). Nothing measures them at runtime. Headers line up with rows only because both read the same numbers.
- **The expansion props on DataTable have no production caller.** They are `isRowExpanded`, `renderExpanded` and `expandedAlignTo`, the canonical "Expand in place" points to them, and `git grep` on origin/main finds them only in `data-table-expand.test.tsx:27`. Desktop Orders is the only desktop expansion that ships, and it hard-codes its indent and nests a table with its own column grid.
- **Bookshelf has no tables at all.** It has 14 ruled-ledger `<ul>` lists with no column headers, no keyboard handling, no virtualisation and no sort. They fit **IndexRow**, not Ledger, so Ledger has one consumer today.
- **The framework question, measured on the text field.** Bookshelf's `ui/Input.svelte` is **27 lines** and Snowlands' `ui/TextField.tsx` is **238**, wrapping the same parts. About 10 to 15 lines of markup are duplicated. The rest of the gap is Mantine API compatibility and React-only plumbing, not the cost of sharing. For a Ledger composition I estimate about 60 to 90 lines in Svelte and about 150 to 250 in React. Sharing compositions through CSS parts plus a framework-free controller costs a few hundred lines per product. On that evidence, sharing is not painful, so it doesn't justify moving Bookshelf to React.

## 1. Inventory

### 1a. Snowlands: the four table systems

| # | System | Files | Surfaces / call sites | Column sizing | Header pairing | Virtualised | Expansion | Phone | Keyboard | Sticky |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **DataTable** (TanStack Table + react-virtual) | `shopping/data-table.tsx` (543), `use-table-virtualization.ts` (113), `column-widths.ts` (17), `column-freeze.ts` (113), `use-row-keyboard.ts` (106) | 4 callers, 7 roots: Wishlist `shopping/ShoppingTable.tsx:570`, Bargains `BargainHunterPage.tsx:424`, Collection `collection/CollectionTable.tsx:49`, JJ's Singles `JJInventoryPage.tsx:312` | fixed px from `GRID_WIDTHS` (`column-widths.ts:7-17`: toggle 36, name 244, tags 140, best 170, own 44, market 76, store 108), applied inline per cell as `width`/`minWidth` (`data-table.tsx:363-369`); `flexColumns` grow at `flex:1 1 0%` (`:348,368`) | same numbers on `<th>` (`:467-473`); every `<tr>` is `display:flex` (`:331,448`), so the table layout algorithm is off | opt-in; Wishlist and Collection only (`ShoppingTable.tsx:582`, `CollectionTable.tsx:57`); rows are `position:absolute` + `translateY` (`:507-514`); heights fixed at 48/66 (`use-table-virtualization.ts:5-7`), "no DOM measurement" | props exist (`:94-102`); it measures with a ResizeObserver (`:118-127`) and computes the indent in JS (`:254-261`); **0 production callers** | none: each page swaps to a separate phone list at 992px (`CollectionTable.tsx:43`) | rows are one Tab stop; ↑/↓ move, Enter/Space click (`use-row-keyboard.ts`); a focused control scrolls into view clear of the frozen columns (`data-table.tsx:291-302`) | header `sticky top-0 z-20` (`:439`); frozen cells sticky with JS `left` offsets (`column-freeze.ts:45-60`, `data-table.tsx:357,366`); a shadow on the last frozen column after scrolling (`:360`) |
| 2 | **IndexTable** (Mantine Table + recipe) | `ui/index-table.tsx` (9), `.index-table` in `index.css:1612-1636` | 3 roots in 2 files: Orders `orders/OrdersPage.tsx:92,558`, Proxies sets `proxies/ProxiesSetsPage.tsx` | native table auto layout plus inline `style={{width}}` on `Th`/`Td` (6 in Orders) | native `<table>` | no | Orders: `data-expanded` row (`:187`) and a `data-row-expansion` row with `colSpan={7}` and a **hard-coded 48px indent** (`:321-322`); the revealed items are a **nested IndexTable with its own column widths** (`:92-125`) | Orders has a separate `isMobile` branch (`:525`) | none | none |
| 3 | **Plain Mantine `Table`** | 16 roots in 12 files: Community, SuggestionBox, ComparisonModal (3), SimSwapsModal, SimAnalysis (2), StoreGrid/StoreGridRow, TrackedCards, PerfMetrics (3), Users, AdminEmailLog, ProxiesList, UIElementsPage | admin, decks and community | auto layout; 22 inline `width` styles across the app (e.g. `StoreGrid.tsx:343-346`) | native | no | none | none in Dashboard, Community, Suggestions or Proxies list (`surfaces.md:205`) | none | none (0 `stickyHeader`) |
| 4 | **shadcn `ui/table.tsx`** | 127 lines | 1 importer: `data-table.tsx:26-33` | n/a | n/a | n/a | n/a | n/a | n/a | n/a |

Per-call styling drift in system 3 (Mantine `Table` props): `striped highlightOnHover` (Community, Suggestions), `withTableBorder` (SimSwaps, SimAnalysis, ProxiesList), `fz="xs"` against `fz="sm"`, and `mt`/`mb`. These break brand rule 3 ("no column rules, no cell borders, no boxed header strip", `docs/design-context/brand.md:30`) wherever there's a border or striping. The survey counted rule-3 adoption at about 15% (`groundwork/docs/surveys.md:55`).

**The phone family**, which the plan's "phone expansion" refers to:

| List | Lines | Virtualiser | Expansion size estimate |
|---|---|---|---|
| `shopping/mobile/MobileCardList.tsx` (plus Item, Expanded, Swipeable…) | ~1,430 for the folder | `hooks/useWindowList.ts` (window virtualiser, `measureElement`) | 80 closed, 380 open (`MobileCardList.tsx:~67`) |
| `MobileStoreList` | 119 | the same | |
| `collection/mobile/MobileCollectionList` | 157 with its item | the same | |
| `bargain/BargainMobileCardList` | 365 with item and expanded | the same | |
| `jj/JJMobileList.tsx` | 201 | the same | 56 / 220 (`:180`) |

Each one draws its own row ground, chevron and revealed block.

**Skeletons.** There are two: `shopping/SkeletonTable.tsx` (259 lines, which reads `GRID_WIDTHS` so nothing shifts when data arrives, `:3,14`) and `common/TableSkeleton.tsx` (44 lines, an `fr` grid, `:15-23`).

**Row CSS that already works like a component API** (`index.css:267-340`):
- `[data-table-row]` carries `--row-bg`, a registered `@property` so the colour can transition. Frozen cells read it so they stay opaque.
- States are `data-state="selected"`, `data-highlighted`, `data-expanded` and `data-unavailable`.
- `[data-row-expansion]` shares the open ground (`--table-row-open`, `--table-row-open-hover`), and a sibling rule makes the pair brighten together on hover (`:330`).
- Focus is drawn as an inset `::after` border at z-15: above the frozen cells (z-10) and below the header (z-20), so it survives forced colours (`:290-300`).
- `scroll-margin-top: 2.5rem` keeps the next row clear of the sticky header.

### 1b. Snowlands rules Ledger must keep (design context)

- **Widths:** change one "only after measuring again"; the column definitions, frozen offsets and `SkeletonTable` all read one file (`surfaces.md:21`).
- **The name column:** it is the frozen column every row is read by and is never the one that gets narrowed (`product-model.md:17`).
- **Prices:** right-aligned with tabular figures, and every price cell in a row keeps the second line so prices stay level (`surfaces.md:28`, `canonical.md` Store price cell). That's product cell content, not Ledger's job.
- **Keyboard highlight:** colour only, with no entrance animation (#1029, `surfaces.md:143`). Selection is an ice fill, never an edge bar (`surfaces.md:24`).
- **Expand in place:** "continues the table's grid: one full-width cell, content indented to the row's content edge, values on the row's right edge, dividers running to the table's edges … share one raised ground" (`canonical.md:111`). The grammar is "A nested group … puts its values under the parent's columns where they map" (`surfaces.md:103`). And: "expand the row, don't open a dialog or sheet" (`canonical.md:109`).
- **Height:** it snaps; closing is instant; motion is opacity and transform only, because the lists are virtualised (`canonical.md` Expand in place).
- **Phones and tablets:** below 992px the grid becomes card rows that expand into store tiles. Tablets keep the list because the fixed columns alone take 782px (`surfaces.md:34`, `decisions.md:230`).

### 1c. Bookshelf (from the delegated survey, main 09aa6ed)

- **No `<table>` anywhere** (`grep -rln "<table" src` finds nothing).
- **14 list-like surfaces on operations screens**, all one copy-pasted "ruled ledger": `<ul class="border-t-[1.5px] border-frame">` with `<li class="border-b border-line py-2.5 px-1 flex …">`. The class string `border-t-[1.5px] border-frame` appears 19 times in 10 files.
- **Sizing:** fixed columns are Tailwind `w-*` with `shrink-0`, and the middle column is `min-w-0 flex-1 truncate`.
- **Structure:** no column headers, no sticky parts, no row keyboard handling, no virtualisation (lists cap at `max-h-* overflow-y-auto`) and no click-to-sort.
- **Phones:** `flex-col sm:flex-row` moves the actions under the text.
- **Examples:**
  - Normalise preview: `Admin.svelte:524-564`. Each row is a `<label>` with a checkbox.
  - Missing EPUBs main list: `MissingEpubs.svelte:833-896`. It holds hundreds of rows with no virtualisation; the preview opens in a Dialog (`:934-978`).
  - Activity feed: `Activity.svelte:180-205`. The server keeps up to 2,000 events.
  - User activity: `Activity.svelte:221-236`, `w-28` date, `w-16` label, `flex-1 basis-48 flex-wrap`. This is the closest thing to a table.
  - TagManager: `TagManager.svelte:89-123`. Rename happens in the row, delete goes through ConfirmButton.
- **Shared row components:** none on admin pages. `CheckRow`, `FacetRow` and `SwipeRow` have 2, 2 and 1 call sites.
- **Rules:**
  - canonical "Ruled ledger" (`docs/design-context/canonical.md:14-19`): "one ink rule opens the list and hairlines separate rows … The identifying field sits in a fixed left column. The whole row is the hit target."
  - Operations previews and confirms go in a `Dialog` (`surfaces.md:81`).
  - Admin rows rely on the label standing out (`decisions.md:250`).

### 1d. Portfolio and Crittable

- **Portfolio:** no shipped page has a `<table>`. It has `<dl class="spec">` (`app-platform.html:44`, `flow.html:45`) and a mock log illustration (`app-platform.html:193-204`). Tables exist only in unshipped `sys/`, `lab/` and `pitch/`.
- **Crittable:** none. Its `display:grid` uses in `pinwall.js` only centre icons.
- **Not consumers** of Ledger. The portfolio's `dl` pairs might later use IndexRow's key-value form.

## 2. Shared vs product-specific, and drift

| Layer | Shared (Ledger) | Product |
|---|---|---|
| Layout | the column template, header pairing, frozen columns and their offsets, sticky header, row and expansion grounds, hairlines, density, the scroll-edge fade, list (phone) layout, focus drawing | which columns, their widths (measured by the product), the breakpoint |
| Data | nothing | TanStack (row model, sort state, column order via dnd-kit), virtualisation, selection logic, the unavailable-rows partition (`data-table.tsx:227-233`) |
| Cells | the cell box (padding, alignment, truncation, `data-gw-align="end"` for numbers) | store price cell, best price, sparkline, card name, own pill, tags, low-line, chevron placement |
| Behaviour | the row Tab stop and ↑/↓, Enter/Space (from `use-row-keyboard.ts`), focus-into-view clear of frozen columns | what a click does (select, expand or navigate) |

**Drift today:**

1. **Widths are declared five ways:**
   - `GRID_WIDTHS` constants;
   - `BARGAIN_FROZEN_SPEC` `cardName: 200` against the Wishlist's 244 (`column-freeze.ts:26`);
   - inline `Th`/`Td` widths in Orders and StoreGrid;
   - Mantine auto layout;
   - Bookshelf `w-*` classes.
2. **Expansion is three different builds:**
   - DataTable: measured, with a JS indent. Unused.
   - Orders: `colSpan=7` and a 48px indent, with a nested IndexTable on its own grid, which breaks "values under the parent's columns".
   - Five phone lists, each with its own height guess (80/380, 56/220).
3. **The ground is two vocabularies.** Price-grid rows use `data-table-row` + `--row-bg`; IndexTable uses `.index-table tbody tr` + `--detail-ground`. Plain Mantine tables use neither, so they get stripes and borders.
4. **Header look:** the DataTable header is `text-xs font-bold text-muted-foreground` plus `ROW_COLORS.HEADER`, inline (`:463,472`). IndexTable uses `--table-row-header`. Mantine tables use Mantine's default.
5. **Skeletons:** two systems, one fixed-px and one `fr`.
6. **Phone handling:** missing on 5 table surfaces (`surfaces.md:205`).
7. **Bookshelf:** two checkbox looks on main (`rounded-sm border-line-strong` against `accent-accent size-4`). gw/fields fixes this with `ui/Checkbox`.

## 3. Proposed Ledger spec (Groundwork style)

### Form

**CSS-only part + an optional controller (`ledger.js`). No custom element.**

- **Why no element:** a virtualiser owns the rows, so a `gw-` host can't create, move or reorder them. That is the light-DOM rule, and the plan already says so (`plan.md:75`).
- **Mirrors `choice.css`/`textfield.css`:** CSS draws everything that needs no script.
- **The controller is a plain factory,** `ledger(root, opts) → { update(), destroy() }`. It is import-free so Crittable-style pasting works, though no one needs that yet.
- **What the controller owns:** the `tabindex` on rows, and `--gw-ledger-freeze-*` custom properties on the root, written through `style.setProperty`. React and Svelte set style per key, so the two don't collide. That has to be declared as owned, and a conformance re-render checks it.

### Anatomy

Roles are explicit, because changing `display` on table elements can drop their semantics in some engines. Today's DataTable already puts `display:flex` on `<tr>`. LG-1 checks the accessibility tree in all three engines.

```html
<div data-gw-root data-gw-part="ledger" role="table|grid" aria-label="Wishlist"
     data-gw-density="default" style="--gw-ledger-columns: [star] 36px [name] 244px [tags] 140px [best] 170px [stores] repeat(6, 108px) [end]">
  <div data-gw-part="ledger-scroller">                <!-- the scroll box; sticky header and frozen columns stick here -->
    <div role="rowgroup" data-gw-part="ledger-head">
      <div role="row" data-gw-part="ledger-row">
        <div role="columnheader" data-gw-part="ledger-cell" data-gw-freeze aria-sort="none">Card</div> …
      </div>
    </div>
    <div role="rowgroup" data-gw-part="ledger-body">   <!-- the product's virtualiser sets its height -->
      <div role="row" data-gw-part="ledger-row" data-gw-key="k1" data-gw-state="open selected" aria-selected="true">
        <div role="gridcell" data-gw-part="ledger-cell" data-gw-freeze>…</div>
        <div role="gridcell" data-gw-part="ledger-cell" data-gw-align="end">$4.50</div> …
      </div>
      <div role="row" data-gw-part="ledger-expansion" data-gw-from="name">   <!-- directly after its row -->
        <div role="gridcell" data-gw-part="ledger-cell">…product content…</div>
      </div>
    </div>
  </div>
</div>
```

- **The parts:** `ledger`, `ledger-scroller`, `ledger-head`, `ledger-body`, `ledger-row`, `ledger-cell`, `ledger-expansion`, and an optional `ledger-empty`.
- **Cell attributes:**
  - `data-gw-freeze` makes the cell sticky.
  - `data-gw-align="end"` right-aligns it with tabular figures.
  - `data-gw-truncate` gives an ellipsis, and that cell must carry a `title` or a gw-tooltip.
  - `data-gw-grow` replaces `flexColumns`.
- **Row state** is one attribute, `data-gw-state`, with the values `selected`, `open`, `unavailable` and `highlighted`. Snowlands' `data-state`, `data-expanded`, `data-unavailable` and `data-highlighted` map onto these one to one.
- **Native `<table>` markup is also allowed** with the same parts, when it isn't virtualised (Orders, admin). Each `tr` then becomes a grid row.

### Column sizing

There's one template, in two modes.

- **Template mode (required when virtualised).** The product sets `--gw-ledger-columns`, a full `grid-template-columns` value with named lines.
  - Every `ledger-row` and `ledger-expansion` is `display:grid; grid-template-columns: var(--gw-ledger-columns)`.
  - The header and rows pair because they resolve one value, not because two files agree. That replaces `getWidth()` on every cell (`data-table.tsx:345,453`).
  - The widths stay the product's measured numbers (`column-widths.ts` becomes a template string). The skeleton uses the same variable, so it can't shift.
  - This works with absolutely positioned virtual rows, because each row is its own grid.
- **Content mode (subgrid; only when not virtualised).**
  - The body is `display:grid` with the template (`auto`/`fit-content` tracks allowed). Rows and expansions are `grid-template-columns: subgrid; grid-column: 1 / -1`.
  - Columns then fit the widest content across all rows, which is what native table layout gave Orders and admin lists. With divs and a virtualiser, the tracks would resize as you scroll, so this mode is disallowed when virtualised. A test asserts that.
  - Subgrid on an absolutely positioned row is not expected to work (an abspos box is not a grid item). **Unverified:** a fixture case will measure it.
- **Floor.** Groundwork records a floor per component (`docs/components/*.md` "## Floor"; plan L0).
  - Subgrid is Baseline 2023: Chrome 117, Firefox 71, Safari 16. That puts it inside Snowlands' and Bookshelf's evergreen floor and, by now, the portfolio's widely-available floor.
  - Crittable's "2023 or later" floor isn't guaranteed, but Crittable doesn't adopt Ledger.
  - Ledger's floor: template mode needs nothing newer than grid. Content mode needs subgrid. The frozen-column shadow uses scroll-driven animation where it exists and the controller's `data-gw-scrolled` where it doesn't.
- **"Measured" made testable.** Clipping becomes a contract (LG-4), not a hand check. Ledger ships `scripts/ledger-clip.mjs`, which loads a page and reports any cell whose `scrollWidth > clientWidth` that isn't marked truncate. Snowlands' "measure again before changing a width" rule becomes a headless run on the stub wishlist.

### Header pairing and freezing

- **Header:** `ledger-head` is `position:sticky; top:0`. Header cells use the same template, so pairing is structural.
- **Frozen columns:** `data-gw-freeze` cells are `position:sticky; inset-inline-start: var(--gw-ledger-freeze-start)`.
  - The controller measures the header's frozen cells once per resize and writes `--gw-ledger-freeze-start` per cell index, plus `--gw-ledger-freeze-end` on the root, which `scroll-padding-inline-start` uses.
  - That replaces `createFrozenHelpers` and its fixed-width arithmetic, and it removes the open question about the alert column sliding under frozen ones (`surfaces.md:162`), since the offsets come from the rendered cells.
- **Layers:** frozen cells take `background: var(--gw-ledger-row-bg)`, so they stay opaque and follow the hover and selection fill. Stacking is head 3, freeze 1, focus ring 2 (the Snowlands values, as tokens).

### Row expansion joins the grid

- **Placement:** `ledger-expansion` follows its row in the DOM and uses the row's template. `data-gw-from="<line>"` places its content at `grid-column: <line> / -1`. That replaces the JS indent (`data-table.tsx:254-261`) and Orders' 48px.
- **Values under the parent's columns:** the product's content can be a nested `display:grid; grid-template-columns: subgrid` (content mode) or reuse `var(--gw-ledger-columns)` (template mode). Orders' items can then sit under Qty and Price instead of their own table. That's the grammar rule in `surfaces.md:103`, made the default.
- **Ground:** `[data-gw-state~=open]` and the expansion right after it share `--gw-ledger-row-open-bg`. Hovering the open row brightens both (Snowlands' `+ [data-row-expansion]` rule, `index.css:330`).
- **Motion:** opacity and transform only, on `--gw-ledger-reveal-duration`, with no height animation and an instant close (the canonical). It's off under reduced motion.
- **Height measurement stays the product's.** The virtualiser measures the slot: TanStack's `measureElement`, or DataTable's ResizeObserver. Ledger draws; it doesn't size virtual slots.

### Phone expansion

- **The list layout.** `data-gw-layout="list"` on the root drops the template. Each `ledger-row` becomes a one-column card row (name line, sub-line, end figure). `ledger-expansion` stacks under it on the open ground, with hairline-separated tiles (`data-gw-part="ledger-tile"` rows, the `MobileTileGroup` look).
- **Who switches:** the product, by breakpoint, as today (Snowlands renders different row content and uses a window virtualiser on phones). Ledger doesn't try to restyle one DOM into both, because row heights and content differ: 48 against 80, store cells against tiles.
- **For small, unvirtualised tables** (Community, Suggestions, Dashboard, which have no phone handling today), `data-gw-collapse` adds a container query. Below `--gw-ledger-collapse-at`, cells marked `data-gw-collapse="hide"` drop and the rest stack in the list layout. That gives those five pages phone handling for free.

### Density tokens

Following the per-component token API pattern:

| Group | Tokens |
|---|---|
| Size | `--gw-ledger-row-height-{compact,default,comfortable}` (Snowlands 48 / 66; Bookshelf `min-h-12`), `--gw-ledger-cell-padding-{x,y}`, `--gw-ledger-head-padding-y`, `--gw-ledger-font-size`, `--gw-ledger-head-font-{size,weight}`, `--gw-ledger-head-fg` |
| Grounds | `--gw-ledger-bg`, `--gw-ledger-row-bg`, `--gw-ledger-row-hover-bg`, `--gw-ledger-row-selected-bg`, `--gw-ledger-row-selected-hover-bg`, `--gw-ledger-row-open-bg`, `--gw-ledger-row-open-hover-bg`, `--gw-ledger-head-bg`, `--gw-ledger-unavailable-opacity` |
| Lines | `--gw-ledger-divider` (hairline), `--gw-ledger-head-divider` (strong), `--gw-ledger-top-rule` (Bookshelf's 1.5px ink rule; Snowlands none) |
| Freeze and edges | `--gw-ledger-freeze-shadow`, `--gw-ledger-edge-fade` (DataTable's 32px right fade) |
| Focus and motion | `--gw-ledger-ring`, `--gw-ledger-ring-width`, `--gw-ledger-row-duration` (`--row-bg`'s transition), `--gw-ledger-reveal-duration` |

The virtualiser needs the row height as a number. The product keeps its constant, and LG-5 checks it matches the CSS.

### Focus and keyboard: what moves in from use-row-keyboard

**`use-row-keyboard.ts` is already framework-free.** About 75 lines of DOM logic sit inside one `useEffect`: a MutationObserver, `tabindex` set directly, and focus handed on when a row leaves the data. So it moves almost verbatim into `ledger.js` as `rowKeyboard: true`. Once Ledger ships, adoption.json's `row-keyboard` entry changes to adopted.

- **Rows are one Tab stop.** ↑/↓ move between rows. Enter and Space dispatch a click with the modifiers, so selection stays in the product's click handler. Keys on a control inside a row belong to that control.
- **Focus handover.** The product passes `hasKey(key)`, or calls `controller.keys(set)`, so the controller can tell a row that was deleted (hand focus to its heir) from one that scrolled out of the virtual window (leave focus alone).
- **Focus into view.** A focused control scrolls into view with `block/inline: 'nearest'` and is skipped for frozen cells (`data-table.tsx:291-297`). `scroll-padding` comes from `--gw-ledger-freeze-end` plus the ring reach.
- **Drawing.** The focus ring is the inset `::after` border at the freeze/head layer (`index.css:290-300`), so it shows in forced colours. Moving focus changes colour only, with no animation (#1029).
- **Out of scope:** Home/End, PageUp/PageDown and cell-level (2D) grid navigation. They're candidates; no product asks for them.

### What it doesn't do

- **No virtualisation.** The product's virtualiser (TanStack Virtual) owns the rows and their positions.
- **No data:** no sorting, filtering, row models, column reorder or selection state. It only draws `aria-sort` and `data-gw-state`.
- **No TanStack binding** and no `useLedger` hook in Groundwork. The product's thin wrapper maps TanStack's headers and cells onto the parts.
- **No cell content.** The store price cell, sparkline and chevron are product cells. The chevron goes in its own cell or at the row end (canonical).
- **No runtime auto-measuring of widths** in template mode. Widths are measured once, against data, by the clip script.
- **No breakpoint choice** between the grid and list layouts, except `data-gw-collapse` for small tables.

### Contract outcomes (headless, Chrome / Firefox / WebKit)

| ID | Outcome | How to test |
|---|---|---|
| LG-1 | **Semantics.** The accessibility tree has table or grid → row → columnheader/cell, and the header names each cell's column, in all three engines, for div markup and for `<table>` with grid display. | Playwright `accessibility.snapshot`, plus `getByRole('cell', {name})` with the header |
| LG-2 | **Header pairing.** Each header cell's left and right edges equal its column's cells' edges (±0.5px), in every row, after a horizontal scroll and in the frozen state. | `getBoundingClientRect` per column |
| LG-3 | **Expansion joins.** The expansion starts at its `data-gw-from` column's left edge, ends at the table's edge, and its dividers run edge to edge. The open row and the expansion have the same computed background, closed and hovered. | rects + computed `background-color` |
| LG-4 | **No clipping.** On the fixture data, no cell clips unless it is marked truncate, and truncated cells expose the full text (`title` or a tooltip). | `scrollWidth > clientWidth` scan (`ledger-clip.mjs`) |
| LG-5 | **Declared height holds.** A closed row's rendered height equals `--gw-ledger-row-height-*` for its density, so the virtualiser's estimate is exact. | rect against the computed token |
| LG-6 | **Freeze.** After scrolling sideways, frozen cells keep their x position, stay opaque over the cells behind them, and a focused non-frozen control is fully visible and not under a frozen cell. | scroll, then rects and `elementFromPoint` |
| LG-7 | **Sticky head.** After a vertical scroll the head stays at the top of the scroller, and a row reached with ↓ isn't under it. | rects |
| LG-8 | **Row keyboard.** One Tab stop. ↑/↓ move it. Enter and Space fire the row's click with modifiers. Keys on an inner control are not taken. Deleting the focused row hands focus to its heir. A row scrolled out of a virtualised window keeps focus where it was. | ports `data-table-keyboard.test.tsx` |
| LG-9 | **States, not colour alone.** Selected has `aria-selected`; open has `aria-expanded` on its control; unavailable is dimmed in content, not ground. Selected and open stay distinguishable in forced colours (a border, not a fill). | computed styles in `forced-colors: active` |
| LG-10 | **Light DOM.** The controller never adds, removes or reorders rows. A host re-render (React, Svelte) with rows added, removed and reordered keeps the tabindex and freeze offsets correct. | the Phase 1 re-render harness |
| LG-11 | **List layout.** In `data-gw-layout="list"` and under `data-gw-collapse`, there's no horizontal scroll at 360px, and the expansion stacks under its row on the open ground. | rects at 360px |
| LG-12 | **Reduced motion.** No transition on the row ground or reveal under `prefers-reduced-motion`. Closing is instant either way. | `getAnimations()` |

### Fixtures

- `fixtures/ledger/plain.html`: 6 columns, 40 rows, template mode, one open expansion, two frozen columns.
- `ledger-virtual-react.html` and `ledger-virtual-svelte.html`: 10,000 rows through TanStack Virtual, absolutely positioned rows, an open row with measured height, row keyboard on.
- `ledger-subgrid.html`: content mode on `<table>` markup (the Orders shape) with a nested group under its parent's columns, plus a negative case where the abspos subgrid is expected to fall back.
- `ledger-collapse.html`: a small admin table at 1280 and 360px.
- `ledger-themes.html`: Snowlands' zinc binding next to Bookshelf's paper, top-rule binding, to show the defaults look like neither product.

## 4. The framework question: what sharing compositions costs

**Measured on the field wrappers.** Both wrap Groundwork's text field parts.

| | Snowlands `ui/TextField.tsx` | Bookshelf `ui/Input.svelte` (gw/fields) |
|---|---|---|
| Lines | **238** (TextInput, Textarea, NumberInput) | **27** (one field) |
| Call sites | 66 elements in 35 files | 18 elements in 13 files |
| The parts' markup (what both duplicate) | ~20 lines (`Frame`, `:72-92`) | ~7 lines (`:21-27`) |
| Size mapping | `sizeAttr` (1 line) | `GW_SIZES` (1 line) |
| Label, description and error wiring | in the wrapper (`useField`, `:62-70`: `useId`, `aria-describedby`, `aria-invalid`) | at each call site (`<label for>`); the wrapper doesn't render label or error |
| Slot `aria-hidden` decided from the DOM | MutationObserver (`:94-113`, 20 lines) | static `aria-hidden` on start (`:23`) |
| Mantine API compatibility | `w`/`mt`/`mb`, `leftSection`, the `Named` type, `inputStyle`, `autosize` (~40 lines) | none |
| Behaviour beyond the parts | NumberInput parse, clamp and step (~65 lines, `:175-238`) | none |
| CSP-safe row sizing | CSSOM custom properties (`:157-158`) | n/a |

**The same pattern in the overlays.** Dialog is `Dialog.tsx` at 177 lines against `Dialog.svelte` at 35. Popover is 215 against 56. Snowlands' wrappers as a whole come to 1,719 lines across 8 files (Tip, Dialog, Menu, Popover, Select, Combobox, Choice, TextField).

**So what's actually duplicated across frameworks is small.**
- The parts' markup, about 7 to 20 lines per component.
- The prop-to-attribute mapping.
- ID wiring.

**Most of React's extra size is not a cost of sharing:**
- keeping Mantine's API so call sites "change the import and little else" (a migration cost that ends with Mantine);
- behaviour the Svelte side never had (NumberInput);
- React's own plumbing for ARIA IDs and DOM effects.

### Options for a Ledger composition

1. **CSS parts + a framework-free controller + a thin wrapper per framework.** (Recommended.)
   - **Svelte:** about **60 to 90 lines**. A `Ledger.svelte` that takes columns as a template string and rows as a snippet, and runs `use:ledger` (a Svelte action that wraps the controller in about 10 lines). Bookshelf doesn't need TanStack: its lists are short.
   - **React:** about **150 to 250 lines**. DataTable keeps TanStack, dnd-kit and virtualisation, and renders the parts. A `useEffect` calls `ledger()`, which replaces `useRowKeyboard`, `createFrozenHelpers` and the scroll-shadow effect.
   - **Net in Snowlands:** DataTable shrinks from 543 lines to roughly 300 to 350, `column-freeze.ts` (113) and `use-row-keyboard.ts` (106) go, and IndexTable and the 16 Mantine roots move onto the same parts.
   - The behaviour that really matters (keyboard, freeze offsets, pairing) is written once, in Groundwork, and tested in both fixture pages.
2. **A web component (`gw-ledger`).**
   - Fine for Bookshelf and static pages.
   - Not for Snowlands' virtualised grids, because the element would have to own rows React's virtualiser renders. That breaks the light-DOM rule (`plan.md:75`).
   - It would only cover the unvirtualised case, so React would need option 1 anyway. Two paths, no saving.
3. **One framework for both** (Bookshelf to React, per DECISIONS 2026-12-19).
   - Saves the about 60 to 90 Svelte wrapper lines per shared composition. Ledger, IndexRow, Image and MediaPlayer come to perhaps 300 to 400 lines in all.
   - Costs a rewrite of Bookshelf's app: about 760 lines in `src/ui` alone, plus every page, the reader, cover flight, and Bits-UI-era fixes already migrated to gw.
   - Bookshelf deploys on merge to main on the NAS.
   - And Bookshelf doesn't consume Ledger proper: it consumes IndexRow, which is CSS-only. That makes its wrapper nearly zero, like `Input.svelte`.

**Evidence-based reading.** Sharing compositions across React and Svelte costs roughly 1× to 3× a thin wrapper per component per framework. React's side is bigger mostly for reasons that disappear with Mantine. Nothing measured here is "painful", and the decision record says Bookshelf moves to React only if it is.

**A caveat for the evidence.** The real Ledger test is the React side. A small `IndexRow.svelte` on Bookshelf's Activity list would give a measured Svelte number for Phil instead of my estimate.

## 5. Decisions only Phil can make

1. **Is Ledger a component with one consumer?** Bookshelf has no tabular grid; only Snowlands uses Ledger. Groundwork's entry rule allows a component one product needs if it passes the product-object rule (`plan.md` L2 rules).
   - Options: (a) build Ledger in Groundwork now; (b) build it in Snowlands as a canonical, then promote it.
   - **Recommend (a).** The keyboard controller and freeze math are already framework-free and tested, and the list layout plus `data-gw-collapse` serve IndexRow and Bookshelf's lists.
2. **IndexRow: separate, or Ledger's list layout?**
   - Options: (a) IndexRow as its own CSS part (the ruled ledger: top rule, hairlines, fixed identifying column, whole row as target); (b) IndexRow = `ledger` with `data-gw-layout="list"` and no head.
   - **Recommend (a), sharing Ledger's tokens.** Bookshelf's 14 lists and Snowlands' Index lists have no columns to pair, and one part with header machinery they don't use adds weight and API surface.
3. **Subgrid content mode in v1?**
   - Options: (a) template mode only; (b) both.
   - **Recommend (b).** Orders' nested items under the parent's columns is an approved grammar rule (`surfaces.md:103`) that today's code breaks, and subgrid is on every adopting floor.
4. **Phone family: in Ledger's scope?**
   - Options: (a) the five phone lists move to Ledger's list layout in Phase 2; (b) desktop only first.
   - **Recommend (b), then (a) per list.** The phone lists carry swipe gestures and the store-tile canonical, and the desktop grid is what the plan's exit criterion counts.
5. **Make DataTable's expansion real, or retire it?** The canonical points builds at props no production screen uses.
   - Options: (a) keep them, reimplemented on `ledger-expansion`; (b) drop them and point the canonical at Orders.
   - **Recommend (a).** The 2026-12-09 eval showed builds fail when they size virtualised rows themselves; it needs a production consumer, though (Collection's "what does this sell for" is the decided use case).
6. **The framework question.**
   - Options: (a) keep Svelte and share through parts + controller + thin wrappers; (b) Bookshelf to React.
   - **Recommend (a).** Measured duplication is about 7 to 20 lines per component, and most of React's wrapper weight is Mantine compatibility that ends when Mantine does. Revisit if the Svelte IndexRow wrapper comes in over about 100 lines.
7. **Guard-adjacent:** the vendored `ledger.css` must pass `motion.test.ts`, which has no raw durations outside `var()`, as Phase 1. Any guard change is Phil's call. That's noted, not a decision yet.

### Order of work

1. **Contracts first.** Write LG-1..12 and run them against main as it is, on the stub: Wishlist (DataTable, virtualised, frozen), Orders (IndexTable with expansion), Community (plain Mantine). That is the baseline, as in Phase 1 step 1. I expect LG-3 to fail on Orders, LG-1 to need checking on DataTable's flex `<tr>`, and LG-11 to fail on Community.
2. **Build** `ledger.css` + `ledger.js` (the keyboard ported from `use-row-keyboard.ts` plus freeze offsets) with the four fixture pages and the clip script.
3. **First Snowlands slice: Collection desktop** (`collection/CollectionTable.tsx`). The reason it beats Wishlist as the first slice:
   - It's virtualised (14k rows), so it proves the hard case.
   - It has no frozen columns, no dnd reorder and no selection, so it's smaller.
   - It has a decided but unbuilt use for expand in place.
   - It isn't the signature screen, so a regression costs less.
   - Measure it against main with LG-2/4/5 plus blind picks.
4. **Wishlist + Bargains:** freeze, row keyboard, store column reorder. The store price cell stays the product's cell. Then retire `column-freeze.ts`, `use-row-keyboard.ts` and the shadcn `ui/table.tsx`.
5. **Index screens:** Orders (content mode, items under the parent's columns), then the 16 plain Mantine roots, Dashboard and Community gaining `data-gw-collapse`. `IndexTable` is deleted. The exit is one table system.
6. **Bookshelf on IndexRow:** Activity first (the user activity list is the most column-like), then Missing EPUBs and Admin. Measure the Svelte wrapper's lines and take them to Phil with decision 6.
7. **Phone lists** onto the list layout, one per branch, after the desktop cutover.
