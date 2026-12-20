# gw-menu

A menu of actions on a button: the WAI-ARIA APG menu button pattern, on the native `popover` attribute. Contract: `contract/overlay.md` (POP-1 to POP-9, TL-4, TL-7). Code: `src/menu.js`, `src/menu.css`. Conformance on the fixture pages: `docs/components/conformance.md`.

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
- **Opens** on a click, Enter, or Space on the trigger, with focus on the first item; ArrowDown opens on the first item, ArrowUp on the last (POP-1, POP-3). Setting `open` from the product opens it without moving focus.
- **Moves** with ArrowDown and ArrowUp (wrapping), Home and End (and PageUp, PageDown), and typeahead: a printable key goes to the next item whose label starts with what was typed in the last half second (POP-4). Hovering an item focuses it, without a focus ring (it isn't `:focus-visible`).
- **Tab** closes it and focus goes on from the trigger, so Tab and Shift+Tab never walk the items.
- **Escape** closes it and puts focus on the trigger (POP-5). It goes through the core's layer stack, so inside a dialog the menu closes alone and the next Escape closes the dialog (TL-7).
- **Outside pointerdown** closes it without taking the click, which lands where it was aimed (POP-6).
- **Choosing an item** closes it and puts focus on the trigger (POP-7). An item with `data-gw-keep-open` leaves it open: for an item that opens an inline confirm in place, or toggles in place. Items are `[role=menuitem]`, `[role=menuitemcheckbox]`, and `[role=menuitemradio]`; disabled and hidden items are skipped.
- **Placement** by script, in the frame it opens (POP-8: no first-frame jump): `placement` is `top-start`, `top-end`, `bottom-start` (default), or `bottom-end`; it flips to the other side when there's more room there, stays in the viewport, and caps its height to the room on its side (`--gw-menu-available-height`; it scrolls past that). It follows the trigger while the page scrolls. `placement="manual"` leaves placing to the product.
- **Top layer.** `popover="manual"`, so no z-index; a menu inside a modal dialog is a descendant of the dialog, which keeps it out of the inert page, above the dialog, and clickable without closing it (TL-4).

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

The items' look is the product's. In forced colours the box keeps a 1px `CanvasText` border and the focused item a `Highlight` outline (POP-9).

## Floor
The `popover` attribute and `showPopover()`: Baseline 2024 (Firefox 125). `@starting-style`, `overlay`, and `transition-behavior: allow-discrete` are enhancements.

Inside a gw-dialog, a press on the backdrop with the menu open closes the menu only; the dialog stays (core's `pressedAbove`). Found by the Bookshelf conformance run (POP-6 in the book dialog).
