# gw-popover

Non-modal content on a button: a small form, a set of filters, or a picker with more than one control. It is built on the native `popover` attribute, and the page beside it stays usable. Contract: `contract/overlay.md` (POP-1 to POP-3, POP-5, POP-6, POP-8 to POP-16, TL-4, TL-7). Code: `src/popover.js`, `src/popover.css`. Conformance on the fixture pages: `docs/components/conformance.md`.

## Is it a popover?
It was designed from what the products put in popovers today: Snowlands' tag editor, batch tagging, price alert form, store filter, and tag-chip filters; Bookshelf's `ui/Popover`. Several of those are other components in disguise. Use this one only when the others don't fit:

| What it holds | Use |
|---|---|
| A list of actions, or one choice that closes on picking (sort order, an Orders/Starred/Owned filter, a bracket) | `gw-menu`, with `menuitemradio` for a pick-one. Arrow keys, not Tab, move through it |
| Text that explains its trigger, on hover or focus | `gw-tooltip` |
| Content that needs the rest of the page blocked, or is too big to sit by its trigger | `gw-dialog` (or a sheet) |
| Several controls the person works through: a search box and checkboxes, a price and Save, a select and a list of stores | `gw-popover` |

## Use

```html
<button type="button" id="alert-btn">Price alert</button>
<gw-popover for="alert-btn" popover="manual" aria-label="Price alert" placement="bottom-start">
  <div data-gw-part="body">
    <label>Alert below <input type="text" inputmode="decimal"></label>
    …
  </div>
  <button type="button" data-gw-part="close">Cancel</button>
  <button type="button" id="save">Save</button>
</gw-popover>
```

```js
import { define } from './vendor/groundwork/core.js';
import { GwPopover } from './vendor/groundwork/popover.js';
define([GwPopover]);                                  // once, before the app mounts
pop.addEventListener('gw-toggle', e => { state.open = e.detail.open; });   // optional: it runs itself
save.addEventListener('click', () => { saveAlert(); pop.open = false; });   // focus goes back to the trigger
```

The content is the product's markup: the element never creates, moves, or removes children. It sets `role="dialog"` on itself (unless the product set a role), `popover="manual"` if it is missing, an `id`, `data-gw-root`, `data-gw-layer`, `data-gw-state`, and `data-gw-side`. If the product gave no name, it sets `aria-labelledby` to a `[data-gw-part=title]` or, failing that, to the trigger. On the trigger it sets `aria-haspopup="dialog"`, `aria-controls`, and `aria-expanded`. Place it right after its trigger in the DOM. Inside a modal `<dialog>`, keep it inside the dialog, with no portal.

## What it does
- **Opens** on a click, Enter, or Space on the trigger, and a second click closes it. Focus moves to an `[autofocus]` control, or else to the first control. Content with no control leaves focus on the trigger, since the content is the next thing in reading order (POP-1 to POP-3). Setting `open = true` from the product moves focus in the same way, so a keyboard shortcut that opens it (Snowlands' `t` for batch tagging) needs nothing more; `show('none')` opens it without moving focus.
- **Tab order.** It is shown with `showPopover({ source: trigger })`, so the browser treats its content as coming right after the trigger, wherever it sits in the DOM. Tab from its last control goes to the control after the trigger, and Shift+Tab from its first control goes back to the trigger. It is not a trap, and focus leaving doesn't close it: it stays open until it is dismissed by Escape, an outside press, its close control, or the trigger. Shift+Tab from the control after the trigger comes back into it (POP-11). If it covers the control that now has focus, Escape uncovers it without moving focus (WCAG 2.4.11's understanding doc allows exactly that).
- **Escape** closes it (POP-5). Focus goes to the trigger if it was inside; if Tab had already gone on past it, focus stays where it is. It goes through the core's layer stack, so inside a dialog the popover closes alone and the next Escape closes the dialog (TL-7). If another library's dropdown is open inside it (a Select), it holds the key for that dropdown (`HELD`, as gw-dialog does): the first Escape closes the dropdown and the next one closes the popover.
- **An outside press** closes it and leaves focus where the press put it (POP-6, POP-12). A press in something opened from inside it doesn't close it: a later gw layer, or a popup that a control inside it points at with `aria-controls`, even when another library renders that popup elsewhere in the page (POP-13). Inside a gw-dialog, a press on the backdrop with the popover open closes only the popover.
- **Closing from inside.** A close control (`[data-gw-part=close]` or `[data-gw-close]`), or the product setting `open = false` while focus is inside, closes it with focus on the trigger (POP-12).
- **gw-beforetoggle** comes before any close the person asked for (Escape, an outside press, the trigger, a close control), and `preventDefault()` keeps it open. Use it for unsaved input, or while a request is still running.
- **One at a time, with menus too.** Opening it closes any other open gw-popover or gw-menu, except one it is nested in, so Tab on to the next toolbar button and Enter swaps panels instead of stacking a second over the first (POP-15), and opening a gw-menu closes it the same way (POP-16): to a person both are a panel off a button, so one rule holds across them, and it lives once in `core.js`. Nested follows HTML's popover-ancestor rule, the one `popover="auto"` uses: an open popover or menu that contains this one, or contains its trigger (through shadow roots). A popover or menu opened from inside another keeps its parent open, and closing the parent closes it, with the parent's `gw-toggle` reason and no `gw-beforetoggle` of its own (only the parent's close can be refused). The other closes with `gw-toggle` reason `'other'`, without `gw-beforetoggle` (it can't be refused, as the native light dismiss can't). Keep a child popover inside its parent, or its trigger inside the parent; one rendered elsewhere with its trigger elsewhere is a sibling, and opening it closes the parent.
- **Handing off to a dialog.** If a control inside it opens a gw-dialog ("Manage tags…"), the product closes the popover in the same handler (`open = false`), as a menu closes on choosing; focus leaving alone no longer closes it. When the dialog closes, focus goes to the popover's trigger, because the control that opened the dialog is hidden by then (POP-14; gw-dialog does this for gw-menu too).

## Inner dropdowns and scrolling
A popover in the top layer paints above everything outside it, so a dropdown that another library portals to `<body>`, or to a dialog, is drawn under it. Render inner dropdowns inside the popover: for example, Mantine's `comboboxProps={{ withinPortal: false }}`, which Snowlands' store filter already uses. Wrap the part that should scroll in `data-gw-part="body"`. The box then lets an inner dropdown reach past its edge, as gw-dialog does, and the body scrolls when the popover is capped. Without a body part, the whole box scrolls. A part that scrolls clips, focus rings included (IE-10), so the body gets `--gw-popover-ring-room` (4px) of padding inside, taken back from the box's padding by an equal negative margin: a control flush with the body's edge keeps its whole ring and nothing moves. Without a body part, the box's own padding is the room. A product control that sits flush against some other clipping edge of its own draws its ring inset (a negative `outline-offset`).

## Placement
Placement is done by script, as gw-menu's is (core's `placeAgainst`), in the same frame it opens, so nothing jumps in its first frame (POP-8). `placement` takes `top` or `bottom`, with `-start` or `-end` for alignment, or neither to centre it on the trigger. The default is `bottom-start`. It flips to the other side when its own side is short and the other has more room, and caps its height to the room on that side (`--gw-popover-available-height`), scrolling past that. It stays inside the viewport and follows the trigger while the page scrolls. At 320×256 it fits and every control can be reached (POP-10). `placement="manual"` leaves placing to the product.

Why not CSS anchor positioning: the popover already gets an implicit anchor from `source`, so `position-area` would have worked. But in Chrome 159, a popover taller than the room on both sides at 320×256 was shifted over its own trigger by the default overflow alignment, instead of taking a height-capped `@position-try` fallback (a prototype on 2026-12-21; the result is in TRACKER's log). That hides the trigger and fails reflow. The script is the one gw-menu already uses, and it is tested on every fixture page.

## Tokens (`--gw-popover-*`)
Bind them from the product's own semantic tokens under `:where([data-gw-root])` (`docs/plan.md`, L3).

| Token | Default |
|---|---|
| `--gw-popover-bg` / `--gw-popover-fg` | `Canvas` / `CanvasText` |
| `--gw-popover-border` | `1px solid CanvasText` |
| `--gw-popover-radius` | `0` |
| `--gw-popover-shadow` | `none` |
| `--gw-popover-padding` | `0.75rem` |
| `--gw-popover-width` | `auto` (a product's fixed width, such as Snowlands' 280 px tag editor) |
| `--gw-popover-min-width` / `--gw-popover-max-width` | `10rem` / `min(24rem, 100vw - 16px)` |
| `--gw-popover-offset` | `4px` (gap to the trigger) |
| `--gw-popover-viewport-margin` | `8px` (kept clear at the viewport's edges) |
| `--gw-popover-duration` | `0s` (motion is opt-in, and only a fade; none under reduced motion) |
| `--gw-popover-ring-room` | `4px` (room inside the body part for its controls' focus rings, taken from the box's padding, so keep `--gw-popover-padding` at least this; set it to your ring's width plus offset) |

In forced colours the box keeps a 1px `CanvasText` border (POP-9). The controls' look is the product's.

## Floor
The `popover` attribute and `showPopover()`: Baseline 2024 (Firefox 125). The `source` option of `showPopover()` is newer. A browser that doesn't know it shows the popover anyway, and the only difference is Tab order: Tab from the trigger goes on in DOM order. `@starting-style`, `overlay`, and `transition-behavior: allow-discrete` are enhancements.
