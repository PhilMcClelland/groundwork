# gw-toast-region

The home of a product's toasts. It follows the topmost open modal `gw-dialog`, so a toast fired from inside a dialog is readable and its buttons reachable; it pauses timers on hover and focus, and dismisses a toast on Escape or its close control. Contracts: `contract/feedback.md` (FB-1 to FB-8) and the top-layer policy in `contract/overlay.md` (TL-1, TL-2, TL-5, TL-6). Code: `src/toast.js`, `src/toast.css`. Conformance on the fixture pages: `docs/components/conformance.md`.

## Why it moves
A modal `<dialog>` makes everything outside it inert, including a toast raised into the top layer beside it: visible, but it can't be clicked or reached by Tab (`docs/plan.md`, L1, "known not to pass"). So while a modal gw-dialog is open the region lives at the end of that `<dialog>`, inside its focus and outside-click boundaries, and it goes back to `<body>` when the dialog closes, with its toasts still up (TL-2). It moves when a dialog opens or closes, never when a message arrives, so its live region exists before every message (FB-1).

## Use
Only a node no framework rendered may be moved (the light-DOM rule), so the product creates the region with script and renders its toaster **into** it. The framework owns the toasts; the region owns only itself.

```js
import { define } from './vendor/groundwork/core.js';
import { GwToastRegion } from './vendor/groundwork/toast.js';
define([GwToastRegion]);
const region = document.createElement('gw-toast-region');
document.body.append(region);
mount(Toaster, { target: region });                              // Svelte; React: createRoot(region).render(<Toaster />)
region.addEventListener('gw-dismiss', e => dismiss(e.detail.id)); // the product removes the toast
region.addEventListener('gw-hold', e => e.detail.held ? holdTimers() : releaseTimers());
```

The product's markup inside the region:

```html
<div class="toaster">                                   <!-- placed and drawn by the product (fixed to a corner) -->
  <div role="status">                                   <!-- persistent live regions, there before any toast (FB-1) -->
    <div data-gw-toast="7">Sent to eReader <button data-gw-part="close" aria-label="Dismiss message">×</button></div>
  </div>
  <div role="alert"></div>                              <!-- errors -->
</div>
```

## What it does
- **Follows the topmost modal gw-dialog** (the core's layer stack), with `moveBefore` where the browser has it, which keeps focus and state; otherwise it removes and appends, and puts focus back where it was (TL-6). If the dialog's element is removed while the region is inside, the region comes back to `<body>`.
- **Holds.** `gw-hold { held: true }` while the pointer is on a toast or focus is in the region, `{ held: false }` when both have left, so the product pauses its timers (FB-5, WCAG 2.2.1). A toast that carries `data-gw-duration="<ms>"` is timed by the region instead: the timer pauses the same way, gets at least 1 s more after a hold, and ends in `gw-dismiss { reason: 'timeout' }`.
- **Escape** with focus in a toast dismisses that toast and nothing else: the region is the topmost layer exactly while it holds focus, so a dialog behind it stays open (FB-6, TL-7).
- **Close control.** A click on `[data-gw-part=close]` in a toast fires `gw-dismiss { reason: 'close-control' }`.
- **Focus after a dismissal from inside**: the next toast's close control, the previous one's, the element focus came from, or the dialog; never `<body>` (FB-6).
- **Never takes focus** when a toast appears (FB-4). Tab reaches a toast in document order: last in the dialog while one is open, else at the end of the page.

It draws nothing and binds no tokens: `gw-toast-region` is `display: contents`, and the product's toaster places and styles the toasts. A gw-dialog is `overflow: visible`, so a toast fixed to a viewport corner isn't clipped by it. A `<dialog>` with a transform (a sheet sliding up) is the containing block of fixed descendants while it animates; the toast lands in place when the motion ends (TL-5).

## Events
| Event | Detail | When |
|---|---|---|
| `gw-dismiss` | `{ id, reason }`: `close-control`, `escape`, `timeout`, `product` | the person (or a `data-gw-duration` timer) dismissed the toast whose `data-gw-toast` is `id` |
| `gw-hold` | `{ held }` | the pointer entered a toast or focus entered the region, or both left |

Neither bubbles.

## Not covered here
- What a toast says, its tone mark (FB-8: words or an icon, not colour alone), and whether it has an action such as Undo: the product's.
- Non-gw modal dialogs: the region follows gw-dialog layers only.

## Floor
Custom elements and `MutationObserver`: Baseline widely available. `moveBefore` (Chrome 133) is an enhancement.
