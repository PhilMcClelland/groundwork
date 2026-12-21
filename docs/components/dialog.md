# gw-dialog

A modal dialog on the native `<dialog>` and `showModal()`, or, with `sheet`, a sheet (a drawer). Contract: `contract/overlay.md` (DLG-1 to DLG-13, TL-4, TL-7). Code: `src/dialog.js`, `src/dialog.css`. Conformance on the fixture pages: `docs/components/conformance.md`.

## Use

```html
<gw-dialog>
  <dialog data-gw-part="surface">
    <button type="button" data-gw-part="close" aria-label="Close">×</button>
    <h2 data-gw-part="title">Edit book</h2>
    <div data-gw-part="body">…</div>
  </dialog>
</gw-dialog>
```

```js
import { define } from './vendor/groundwork/core.js';
import { GwDialog } from './vendor/groundwork/dialog.js';
define([GwDialog]);                       // once, before the app mounts
dlg.open = true;                          // the product owns open
dlg.addEventListener('gw-toggle', e => { state.open = e.detail.open; });   // and follows the person's closes
```

The markup is the product's: the element never creates, moves, or removes children, so React and Svelte can own all of it. It sets only `data-gw-root`, `data-gw-state`, `aria-labelledby` (from `[data-gw-part=title]`, when the dialog has no name), and `tabindex="-1"` on the `<dialog>` (so the dialog itself can take focus).

## What it does
- **Platform first.** `showModal()` gives the top layer and makes the page inert to pointer, Tab, and assistive tech (DLG-2). No portal, no z-index.
- **Before a person's close**, `gw-beforetoggle` fires with `{ open: false, reason }` while the dialog still shows, so the product can measure or save from it (Bookshelf flies the cover back from the dialog's cover). `preventDefault()` keeps it open (unsaved input, DLG-6); a native close that already happened can't be cancelled.
- **Open is the product's state.** Set `open` (property, or the attribute) to open or close. When the person closes it, the element closes and then fires `gw-toggle` with `{ open: false, reason }`: `escape`, `close-control`, `backdrop`, `native` (a close request the platform made, or `<form method="dialog">`), or `disconnect`. `gw-toggle` doesn't bubble, so a tooltip's toggle inside a dialog never reaches the dialog's handler. `open` may be set before the element is connected or defined; it acts on connect.
- **Focus.** In: the product's `[autofocus]` control, otherwise the dialog itself, so a pointer open draws no ring on the first button (DLG-3). Held: Tab and Shift+Tab wrap inside; Chrome otherwise lets Tab fall out of a modal dialog to the document (DLG-4). Back: to whatever had focus when it opened, or `returnFocus` if that element is gone; never `<body>` (DLG-7). If the dialog was opened from inside a gw-popover or gw-menu that has since closed, the element that opened it is hidden, so focus goes to that popover's or menu's trigger instead (POP-14).
- **Escape** goes through the core's layer stack (one window-capture listener): the topmost gw layer takes it. The dialog cancels the platform's own close request for that key (`preventDefault` on the keydown, which holds without a user activation in between, unlike cancelling `cancel`), then closes, unless an inner layer is open (below).
- **Scroll lock.** The page behind doesn't scroll and keeps its position (DLG-8). Set on `<html>` through CSSOM (`overflow: hidden`, plus `scrollbar-gutter: stable` when the page has a classic scrollbar), so it works under a strict `style-src` and beats a product's unlayered `html {}` rules; put back on close.
- **Close control.** A `[data-gw-part=close]` (or `[data-gw-close]`) button closes it, if its nearest `[data-gw-root]` is this dialog: a toast's Dismiss inside a moved `gw-toast-region` belongs to the region, not the dialog (found by the React fixture, where React removes the toast after the click has reached the dialog). It's required (DLG-9): the element warns in the console when there is none.
- **Backdrop click** closes it (`light-dismiss="off"` to turn off), unless the press began with a gw-menu open above it: that press was the menu's outside click, and one press closes one layer. A dialog that fills the viewport has no backdrop to click; its product decides what a click inside does.

## Sheets (drawers)
A sheet is the same dialog against an edge: `<gw-dialog sheet="end">` (or `start`, `top`, `bottom`; `start` and `end` follow the writing direction). Everything above applies unchanged (the contract says a Sheet is a Dialog). What differs is anatomy CSS only:
- It sits against its edge, full length along it: `start`/`end` are full height and `--gw-sheet-size` wide (default `min(24rem, 100%)`); `top`/`bottom` are full width and as tall as their content, up to `--gw-sheet-size` (default `85%`). `--gw-sheet-radius` rounds it (default `0`; a product rounds only the inner corners itself).
- With `--gw-dialog-duration` set, it slides in from its edge and back out, opaque all the way, and takes no taps while it leaves. The backdrop fades.
- Under reduced motion it neither slides nor fades: it is there, then gone (DLG-10).
- A sheet with no title bar still needs a visible close control (DLG-9).

## Motion tokens
Motion is opt-in: nothing moves until a product sets `--gw-dialog-duration`. Then a dialog fades in and out, and, if the product sets `--gw-dialog-scale` (say `0.9`), grows from and shrinks back to that size (a "pop"). `--gw-dialog-exit-duration` and `--gw-dialog-exit-easing` let it leave faster than it came (a transition takes the timing of the state it is going to, so the closed state carries the exit timing). `--gw-dialog-scrim-filter` (say `blur(3px)`) filters the page behind the backdrop, and fades with it. Under reduced motion there is no transition at all.

## Gate B fixes (from the baseline, `docs/baseline/matrix.md`)
1. **Content can overflow instead of clipping.** The `<dialog>` is `overflow: visible`; `[data-gw-part=body]` scrolls. A dropdown another library renders inside the dialog (Mantine's `Portal target`, Bits UI) can reach past the box and stay clickable (TL-4).
2. **Escape closes an open inner dropdown or menu first.** If the dialog holds a popup trigger (`aria-haspopup`, or a combobox) whose popup is showing, said with `aria-expanded="true"` (Bits UI) or only by `aria-controls` pointing at a showing popup (Mantine's Select family sets no `aria-expanded`), or a showing popover that isn't a gw layer, the dialog cancels the close request and leaves the key to that layer's own handler (TL-7). The next Escape closes the dialog. gw layers inside (a tooltip) are above the dialog in the stack and close first by construction.
   Its `escape()` then returns `HELD` (from `core.js`), not `true`: the dialog kept the key from its own close, but it didn't close anything. A product adapter that stops propagation for a gw layer (Snowlands registers one for Mantine, `docs/plan.md` L1) must stop it only when `took(result)` is true, or the inner layer's own handler never hears the key and Escape goes dead. The fixture pages register such an adapter (`fixtures/components/adapter.js`), so TL-7 is measured through it.

## Toasts and dialogs (the top-layer policy, `docs/plan.md` L1)
A modal dialog makes everything outside it inert, including a toast raised into the top layer beside it: it is visible but can't be clicked or reached by Tab (measured: "a `popover="manual"` toast shown over an open modal is visible but inert"). So:
- **`gw-toast-region`** (`docs/components/toast.md`) does this: it moves into the topmost open gw-dialog and back. In general, **render the toast region inside the open dialog** while one is open: it then sits inside the dialog's focus and outside-click boundaries, and its action is reachable by pointer and keyboard without dismissing the dialog (TL-1).
- Only a gw-owned toast region may be moved between `<body>` and a dialog (it's a shadow-DOM leaf); never move nodes React or Svelte rendered (the light-DOM rule). Move with `moveBefore` where available; the fallback (remove and append) must put focus back on a focused Undo (TL-6).
- Where a product has Undo, Undo outlives the dialog that fired it: after close, the region moves back to `<body>` with the toast still showing (TL-2).
- A toast fired while the dialog is still animating open is placed once it has opened (TL-5).

## Tokens (`--gw-dialog-*`)
Bind them from the product's own semantic tokens under `:where([data-gw-root])` (`docs/plan.md`, L3). Defaults are system colours and plain values, so an unbound dialog is readable and looks like no product.

| Token | Default |
|---|---|
| `--gw-dialog-bg` / `--gw-dialog-fg` | `Canvas` / `CanvasText` |
| `--gw-dialog-border` | `1px solid CanvasText` |
| `--gw-dialog-radius` | `0` |
| `--gw-dialog-shadow` | `none` |
| `--gw-dialog-padding` | `1rem` |
| `--gw-dialog-width` | `min(40rem, 100% - 2rem)` |
| `--gw-dialog-max-height` | `calc(100% - 2rem)` |
| `--gw-dialog-scrim` | `rgb(0 0 0 / 0.5)` |
| `--gw-dialog-scrim-filter` | `none` (a filter on the page behind the backdrop, such as `blur(3px)`) |
| `--gw-dialog-duration` / `--gw-dialog-exit-duration` | `0s` / the duration (motion is opt-in; none under reduced motion) |
| `--gw-dialog-easing` / `--gw-dialog-exit-easing` | `ease` / the easing |
| `--gw-dialog-scale` | `1` (the size it grows from and shrinks to; a sheet slides instead) |
| `--gw-sheet-size` | `min(24rem, 100%)` across for `start`/`end`; `85%` tall at most for `top`/`bottom` |
| `--gw-sheet-radius` | `0` |
| `--gw-dialog-close-size` | `2.75rem` (the close control's minimum box) |

In forced colours the box keeps a 1px `CanvasText` border, since shadows and the scrim's tint are dropped (DLG-11).

## Layer order
Anatomy is in `@layer gw`. A product's unlayered rules beat it (the portfolio has no layers, so its `.lightbox` rules win wherever it writes them); a product with layers places `gw` in its own `@layer` statement (`docs/plan.md`, "Layer order").

## Floor
`<dialog>` and `showModal()`: Baseline widely available. `:modal`, `@starting-style`, `transition-behavior: allow-discrete`, `overlay`, and the `scale` and `translate` properties are enhancements; without them the dialog (or sheet) opens and closes without motion. With `--gw-dialog-duration` set, it fades (or slides) in and out, backdrop included.
