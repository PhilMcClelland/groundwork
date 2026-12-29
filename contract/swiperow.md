# Contract: SwipeRow (a row you swipe to act)

**Approved by Phil by name on 2026-12-29** (review round 33b: "Approve SW-1 to SW-4"), after round 33 chose a contract and a checker over a shared part ("Contract and checker"). There is no Groundwork part: each product keeps its own swipe code, colours, labels, distances, and what each swipe means. These outcomes say what must be true of any of them, and the checker measures them on the products' own pages.

A swipe row is a row in a phone list that slides sideways under the finger to act on its item. Products use two models, and both are covered:

- **Opens to actions.** A short swipe slides the row open to buttons behind it; a long swipe may run one of them on release. (Bookshelf's Continue reading.)
- **Acts on release.** Nothing sits behind the row; released past its commit distance, the swipe runs its action. (Snowlands' wishlist, Bargains, and store rows.)

"The commit distance" is how far the row must travel for a release to act, whatever the product sets. "The row's tap" is what a plain tap on the row does (open the item, expand the row).

## SwipeRow (SW)

- **SW-1 Direction first.** The row decides whether a gesture is sideways before it moves. A drag that starts vertical scrolls the page and leaves the row where it is, and the row doesn't act on it, even if the finger then goes sideways past the commit distance.
- **SW-2 A cancelled swipe never acts.** When the browser or the OS cancels the gesture (a `pointercancel` or `touchcancel`: an edge swipe, the system taking the touch), the row goes home and no action runs, however far it had moved.
- **SW-3 A swipe is not a tap.** A swipe, short of the commit distance or past it, never also does the row's tap or presses a control under the finger.
- **SW-4 Another way to every action.** Each action a swipe runs or reveals can also be reached at the same screen width without a gesture: a named control that Tab reaches, in the row, behind it, or elsewhere on the screen. A long press is a gesture. An action behind the row is never focused while covered: focusing it opens the row.

## How it is measured

`lib/swiperow-check.mjs`, run by `scripts/swiperow-check.mjs` on Groundwork's fixture page (`fixtures/swiperow/`, both models, with negative controls that each break one outcome and must fail only that one) and on the products' phone lists on their stubs. Chrome at 390 CSS pixels with touch input sent through the DevTools protocol (touch start, moves, then end or cancel), which the browser turns into the pointer and touch events a phone sends. A fresh page for every gesture, since actions change state.

- Every gesture check carries a positive control: the same row, swiped past its commit distance and released, must act (and a plain tap must do the row's tap). Without it the check is n/a, never a pass, since a check that can't see the action can't see it not happen.
- SW-1: a drag 140px up (so the page scrolls on), then sideways past the commit distance, then released; the page must scroll (unless it has no room left to) and the row must not move during the vertical part or act after it.
- SW-2: a swipe past the commit distance, then a touch cancel; after 600ms the row is home and no action ran.
- SW-3: a swipe at 40% of the commit distance and a swipe past it, each released, with touch and with a mouse; the row's tap must not happen.
- SW-4: each action's route, named in the page's map, is taken without dragging: the control must be named, reachable by Tab (not inert, not hidden), and, when it sits behind the row, uncovered at its centre once focused. An action whose map names no route fails.

Firefox and WebKit aren't measured: Playwright can't send them a touch drag or a touch cancel.
