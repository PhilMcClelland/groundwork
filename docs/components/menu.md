# gw-menu

A menu of actions on a button: the WAI-ARIA APG menu button pattern, on the native `popover` attribute. Contract: `contract/overlay.md` (POP-1 to POP-9, POP-16, TL-4, TL-7). Code: `src/menu.js`, `src/menu.css`. Conformance on the fixture pages: `docs/components/conformance.md`.

## Use

```html
<button type="button" id="more" aria-label="More actions">⋮</button>
<gw-menu for="more" popover="manual" placement="top-end" aria-label="More actions">
  <button type="button" role="menuitem">Edit</button>
  <a role="menuitem" href="/books/3/file" download>EPUB</a>
  <button type="button" role="menuitem" data-gw-keep-open>Delete</button>
</gw-menu>
```

```js
import { define } from './vendor/groundwork/core.js';
import { GwMenu } from './vendor/groundwork/menu.js';
define([GwMenu]);                                    // once, before the app mounts
menu.addEventListener('gw-toggle', e => { state.open = e.detail.open; });   // optional: it runs itself
```

The items are the product's markup: the element never creates, moves, or removes children. It sets `role="menu"` on itself (unless the product set a role), `popover="manual"` if missing, an `id`, `data-gw-root`, `data-gw-layer`, `data-gw-state`, `data-gw-side`, and on the trigger `aria-haspopup="menu"`, `aria-controls`, and `aria-expanded`. Place it right after its trigger in the DOM. Inside a modal `<dialog>`, keep it inside the dialog: no portal.

## What it does
- **Opens** on a click, Enter, or Space on the trigger, with focus on the first item; ArrowDown opens on the first item, ArrowUp on the last (POP-1, POP-3). Setting `open` from the product opens it without moving focus. The first item is highlighted only when the menu was opened from the keyboard (see Highlight).
- **Moves** with ArrowDown and ArrowUp (wrapping), Home and End (and PageUp, PageDown), and typeahead: a printable key goes to the next item whose label starts with what was typed in the last half second (POP-4). Hovering an item focuses it, without a focus ring (it isn't `:focus-visible`; it shows through `:focus:hover`).
- **Tab** closes it and focus goes on from the trigger, so Tab and Shift+Tab never walk the items.
- **Escape** closes it and puts focus on the trigger (POP-5). It goes through the core's layer stack, so inside a dialog the menu closes alone and the next Escape closes the dialog (TL-7).
- **Outside pointerdown** closes it without taking the click, which lands where it was aimed (POP-6).
- **Choosing an item** closes it and puts focus on the trigger (POP-7). An item with `data-gw-keep-open` leaves it open: for an item that opens an inline confirm in place, or toggles in place. Items are `[role=menuitem]`, `[role=menuitemcheckbox]`, and `[role=menuitemradio]`; disabled and hidden items are skipped.
- **One at a time, with popovers.** Opening it closes any open gw-popover, and any other open gw-menu, except one it is nested in; opening a gw-popover closes it the same way (POP-16, the gw-popover rule POP-15 across the family: to a person both are a panel off a button). One rule in `core.js`, shared by both. Nested is HTML's popover-ancestor rule: an open popover or menu that contains this one or its trigger, so a menu opened from inside a popover keeps the popover open. Closing it closes what is nested in it, with its own reason; what it closes when it opens gets `gw-toggle` reason `'other'`, and it gets `'other'` itself when a popover or menu opens beside it. A press inside a gw layer opened after it (a popover from one of its items) doesn't count as outside.
- **A popover from an item.** Give the item `data-gw-keep-open` and point the gw-popover's `for` at it. Keep the popover outside the menu, since inside it the menu's arrow keys and typeahead would take the popover's keys; it still counts as nested, by its trigger. The menu stays open beside it, and Escape closes the popover first, then the menu. Without `data-gw-keep-open`, choosing the item closes the menu, and the popover nested in it closes with it.
- **Placement** by script, in the frame it opens (POP-8: no first-frame jump): `placement` is `top-start`, `top-end`, `bottom-start` (default), or `bottom-end`; it flips to the other side when there's more room there, stays in the viewport, and caps its height to the room on its side (`--gw-menu-available-height`; it scrolls past that). It follows the trigger while the page scrolls. `placement="manual"` leaves placing to the product.
- **Top layer.** `popover="manual"`, so no z-index; a menu inside a modal dialog is a descendant of the dialog, which keeps it out of the inert page, above the dialog, and clickable without closing it (TL-4).

## Highlight
Style the highlighted item on `[role=menuitem]:is(:focus-visible, :focus:hover)`, never on bare `:focus`. Opening always moves focus to the first item (the APG pattern, so arrow keys and screen readers start there), but the item shows the highlight only when the menu was opened from the keyboard. Opened with a mouse or a tap, no item is highlighted until the user presses an arrow key or hovers one (Phil, 2026-12-21).

This is the platform's own input-modality signal: a browser gives an element focused by script `:focus-visible` only when the last input was a key. Checked on the fixture markup in Chrome, Firefox, and WebKit (Playwright's builds of the last two):

| How it opened | First item `:focus-visible` |
|---|---|
| Click or tap on the trigger | no |
| Enter, Space, ArrowDown, or ArrowUp on the trigger | yes |
| Click, then ArrowDown | yes, on the item it moved to |
| Click, then hover an item | no (it shows through `:focus:hover`) |

Use `:focus:hover`, not `:hover`. Hovering an item focuses it, so the two always meet on one element; a bare `:hover` would leave a second item lit when the pointer rests on one item and an arrow key moves focus to another. Keep `outline: none` on `:focus` if the product draws the highlight as a fill.

```css
.menu-item:focus { outline: none; }
.menu-item:is(:focus-visible, :focus:hover) { background: var(--menu-item-hover); }
```

A product that draws a focus ring on items, not a fill, draws it inset (`outline-offset` at minus its width): items run edge to edge in a box that scrolls, so a ring outside the item is cut at its sides (IE-10; Phil, 2026-12-21: "inset or similar").

```css
.menu-item:focus-visible { outline: 2px solid var(--ring); outline-offset: -2px; }
```

## Inline confirms inside a menu
Children of `role=menu` are items, groups, and separators. An inline confirm is a `role="group"` of items, labelled by its question; the item that opens it carries `data-gw-keep-open`. When the product swaps the item for the group, the focused element is gone, so the product moves focus to the confirm item (IC-3), and the question is announced from a live region or the confirm item's description (IC-4). Escape closes the whole menu (backing out).

## Tokens (`--gw-menu-*`)
Bind them from the product's own semantic tokens under `:where([data-gw-root])` (`docs/plan.md`, L3).

| Token | Default |
|---|---|
| `--gw-menu-bg` / `--gw-menu-fg` | `Canvas` / `CanvasText` |
| `--gw-menu-border` | `1px solid CanvasText` |
| `--gw-menu-radius` | `0` |
| `--gw-menu-shadow` | `none` |
| `--gw-menu-padding` | `0.25rem 0` |
| `--gw-menu-offset` | `4px` (gap to the trigger) |
| `--gw-menu-min-width` / `--gw-menu-max-width` | `10rem` / `min(20rem, 100vw - 16px)` |
| `--gw-menu-viewport-margin` | `8px` (kept clear at the viewport's edges) |
| `--gw-menu-duration` | `0s` (motion is opt-in, and only a fade; none under reduced motion) |

The items' look is the product's. In forced colours the box keeps a 1px `CanvasText` border and the highlighted item (the same `:is(:focus-visible, :focus:hover)`) a `Highlight` outline (POP-9).

## Floor
The `popover` attribute and `showPopover()`: Baseline 2024 (Firefox 125). `@starting-style`, `overlay`, and `transition-behavior: allow-discrete` are enhancements.

Inside a gw-dialog, a press on the backdrop with the menu open closes the menu only; the dialog stays (core's `pressedAbove`). Found by the Bookshelf conformance run (POP-6 in the book dialog).
