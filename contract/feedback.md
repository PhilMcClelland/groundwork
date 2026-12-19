# Contract: feedback (toast region and inline confirm)

Phase 1, component 3 (`docs/plan.md`, L2). Outcomes with ids; the conformance runner (`scripts/conformance.mjs`) reports against them. Product-neutral: an action on a toast (such as Undo) is opt-in per product, and whether a product uses a toast or an inline message for a result is the product's call. The outcomes where a toast meets a dialog are in `overlay.md` (TL-1, TL-2, TL-5, TL-6).

## Toast region (FB)

- **FB-1 Announced.** A toast's text lands inside a live region that existed before the toast appeared (`role="status"` or `aria-live="polite"`; `role="alert"` or `aria-live="assertive"` for an error that needs attention now). A region inserted together with its message is often not read.
- **FB-2 Visible and on top.** A shown toast is painted above everything on the page (the topmost element at its centre is the toast), inside the viewport, and not under a scrim.
- **FB-3 Action reachable.** If a toast has an action (Undo, Retry, View), the action is a named button that can be reached and activated by pointer and by keyboard while the toast is shown.
- **FB-4 Doesn't steal focus.** Showing a toast leaves focus where it was.
- **FB-5 Time to act.** A toast with an action stays at least 5 s, and its dismissal timer pauses while the pointer is on it or focus is inside it (WCAG 2.2.1). A toast with no action may time out.
- **FB-6 Dismissible.** A person can dismiss a toast before it times out (a close control, or Escape while focus is in it), and dismissing it moves focus nowhere surprising.
- **FB-7 Reduced motion.** With `prefers-reduced-motion: reduce`, a toast or status message appears and leaves without sliding, scaling, or spinning (a fade is fine).
- **FB-8 Not colour alone.** Success, error, and warning are told apart by words or an icon, not only by colour (WCAG 1.4.1). Checked by hand: the runner sees one state at a time.

## Inline confirm (IC)

- **IC-1 No browser dialogs.** A destructive action confirms in place, never with `window.confirm`, `window.alert`, or `window.prompt`.
- **IC-2 Asks in place.** The first activation turns the control (or its row) into a confirm state that names what will happen ("Delete note?"), without moving the layout under the pointer.
- **IC-3 Keyboard path.** After the first activation, focus stays on or moves to the confirm control, so Enter or Space confirms; a person can back out (Escape or a Cancel control), and backing out restores the original control with focus on it.
- **IC-4 Announced.** The confirm state is exposed to assistive tech (the control's name changes, or the change is in a live region).
- **IC-5 Doesn't commit early.** Nothing destructive happens until the second, explicit activation; focus leaving the control cancels or keeps the confirm, but never commits.
