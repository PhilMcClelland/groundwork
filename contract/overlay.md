# Contract: overlay family (Dialog, Sheet, Popover, Menu) and the top-layer policy

Phase 1, component 2 (`docs/plan.md`, L2 and "L1: the top-layer policy"). Outcomes with ids; the conformance runner (`scripts/conformance.mjs`) reports against them. They say what must be true, not how: a native `<dialog>`, a gw element, Bits UI, or Mantine can each pass. Whether a product uses a dialog, a sheet, or a page for a job is the product's call.

A Sheet is a Dialog anchored to an edge, so the Dialog outcomes apply to it unchanged.

Modal and non-modal: DLG-2, DLG-4, DLG-8, and DLG-13 apply to modal dialogs only. A non-modal dialog (one that deliberately leaves the page usable beside it, such as a note card next to the text it is about) is measured on DLG-1, DLG-3, DLG-5, DLG-6, DLG-7, and DLG-9, and is n/a for the others.

## Dialog and Sheet (DLG)

- **DLG-1 Role and name.** The dialog is exposed as `dialog` (or `alertdialog`) with a non-empty accessible name, usually its heading through `aria-labelledby`.
- **DLG-2 Modal to everything.** While a modal dialog is open, content outside it can't be reached by pointer, Tab, or assistive tech (`aria-modal="true"` with the rest inert or hidden, or a native modal `<dialog>`).
- **DLG-3 Focus moves in.** Opening the dialog moves focus inside it (to the first control, the close control, or the dialog itself).
- **DLG-4 Focus is held.** Tab and Shift+Tab cycle inside the dialog; focus never lands on the page behind it.
- **DLG-5 Escape closes.** Escape closes the dialog (when it is the topmost layer; see TL-7).
- **DLG-6 Outside click closes.** A click on the scrim or outside the dialog's box closes it, unless the dialog holds unsaved input and says so.
- **DLG-7 Focus returns.** On close by Escape, the close control, a click on a modal's scrim, or the dialog unmounting, focus returns to the element that opened it, or, if that element is gone, to a sensible place in the page, never to `<body>`. A click past a non-modal dialog leaves focus where the click put it.
- **DLG-8 Scroll lock.** The page behind a modal dialog doesn't scroll while it is open, and its scroll position is unchanged after close.
- **DLG-9 Close control.** The dialog has a visible close control with an accessible name, so a person who can't press Escape or click outside can still leave.
- **DLG-10 Reduced motion.** With `prefers-reduced-motion: reduce`, opening and closing the dialog doesn't slide, scale, or spin it (a fade is fine).
- **DLG-11 Visible in forced colours.** In forced-colours mode, the dialog's edge is visible against the page (a border or an outline, since shadows and scrim tints are dropped; a dialog that fills the viewport needs none), and its close control is visible.
- **DLG-12 Reflows at 320 CSS px.** At 320×256 CSS px (1280×1024 at 400% zoom), the dialog fits the viewport's width, its close control is in view, and all of its content can be reached by scrolling inside it, so nothing is clipped out of reach (WCAG 1.4.10).
- **DLG-13 Nothing paints over it.** While a modal dialog is open, nothing outside it paints over its box, except the layers this contract puts above it: a later top-layer entry (a dialog, menu, popover, or tooltip shown after it), a toast (TL-1, TL-5), and a flight the case names (TL-3; a flight in the top layer is already a later entry). A page element with a high `z-index` can't paint over a native modal `<dialog>`, since the top layer beats every `z-index`; it can paint over a dialog built from a positioned `<div>`, and a stray one there (a sticky bar, a chat bubble, a pin layer) fails this. Judged by paint, not by hit testing (see "How on top is measured").

## Popover and Menu (POP)

A popover that isn't a menu (a small form, filters, a picker with more than one control) is non-modal: the page beside it stays usable, so POP-4 and POP-7 (menu keys and items) are n/a for it, and POP-11 and POP-12 say where focus goes instead. A pick-one list that closes on choosing is a menu (`menuitemradio`), not a popover.

- **POP-1 Trigger states.** The trigger is a button with `aria-expanded` that matches the open state, and `aria-controls` (or `aria-haspopup` for a menu) that points at the content.
- **POP-2 Content role.** A menu of actions is `role="menu"` with `menuitem` (or `menuitemcheckbox`/`menuitemradio`) children; a popover that isn't a menu is a `dialog` or a labelled group, not a bare `div`.
- **POP-3 Keyboard open.** Opening the trigger with Enter or Space opens the content and moves focus into it (the first item, for a menu; the first control, for a popover; content with no control in it may leave focus on the trigger, since it is the next thing in reading order).
- **POP-4 Arrow keys.** In a menu, Up and Down move between items (wrapping or stopping at the ends), and Home and End go to the first and last. Tab leaves the menu and closes it.
- **POP-5 Escape closes and returns.** Escape closes the content and returns focus to the trigger.
- **POP-6 Outside click closes.** A click outside the content and trigger closes it, and the click isn't swallowed by an invisible layer.
- **POP-7 Activation closes.** Choosing a menu item runs it and closes the menu; focus goes back to the trigger unless the item opens something else.
- **POP-8 Reduced motion.** With `prefers-reduced-motion: reduce`, the content opens and closes without sliding, scaling, or spinning (a fade is fine).
- **POP-9 Visible in forced colours.** In forced-colours mode, the content has a visible edge against the page, and the focused item is visibly marked (a background tint alone is flattened away).
- **POP-10 Reflows at 320 CSS px.** At 320×256 CSS px (1280×1024 at 400% zoom), open content fits inside the viewport, doesn't push the page sideways, and every control in it can be reached by scrolling inside it (WCAG 1.4.10). A popover is often wider or taller than that viewport, so it has to cap itself to the room there instead of running off an edge where nothing can scroll to it.
- **POP-11 Tab goes on from the trigger, and it stays open until dismissed.** In a popover that isn't a menu, Tab and Shift+Tab move through its controls as if they sat right after the trigger: Tab from its last control goes to the control after the trigger, and Shift+Tab from its first goes back to the trigger. It is not a trap: a non-modal popover never wraps Tab inside itself (that is a modal dialog's job, DLG-4), and focus never jumps to the end of the page because the content lives in the top layer or at the end of `<body>`. Focus leaving doesn't close it: it stays open until the person dismisses it (Escape, a press outside, its close control, or the trigger), and Shift+Tab from the control after the trigger comes back into it. Escape closes it from wherever focus is: from the page beside it, focus stays where it is, so a control it covers can be uncovered without moving focus; from inside it, focus goes to the trigger (POP-5) (WCAG 2.4.3; 2.4.11, whose understanding doc allows content the user opened when it can be dismissed without moving focus).
- **POP-12 Focus after a close.** When something inside a popover closes it (a close control, Save, a choice), focus goes to the trigger, not to `<body>`, so a keyboard user carries on from where they opened it. A click outside a popover closes it and leaves focus where the click put it, not pulled back to the trigger: the page beside a non-modal popover was usable all along (the non-modal half of DLG-7).
- **POP-13 Layers inside a popover.** A dropdown, tooltip, menu, or popover opened from inside a popover is visible in full above it and usable (a popover that scrolls must not clip it), and a press inside that inner layer doesn't close the popover, even when another library renders the inner layer elsewhere in the page. One Escape closes the inner layer only (TL-7).
- **POP-14 Handing off to a dialog.** When a control in a popover or menu opens a dialog ("Manage tags…") and the popover closes, closing that dialog returns focus to the popover's trigger, since the control that opened it is hidden now, and never to `<body>`.
- **POP-15 One at a time.** Opening a popover closes any other open popover, except one it is nested in: an open popover that contains it or its trigger. A popover opened from inside another keeps its parent open, and closing the parent closes it too. Why: Tab from an open popover reaches the next toolbar button (POP-11), so without this a keyboard user stacks a second panel over the first; it is what the native `popover="auto"` does, and menus already get it by closing on Tab (POP-4). Menus and popovers together: POP-16.
- **POP-16 One at a time across menus and popovers.** Opening a menu closes any open popover, and opening a popover closes any open menu, except one it is nested in, by the same rule as POP-15: a menu opened from inside a popover keeps the popover open, and a popover opened from a menu item that leaves the menu open keeps the menu open; closing the parent closes it too. Why: to a person both are the same thing, a panel off a button, so one rule holds across them. Without it, with a popover open, Tab on to a menu button and Enter stacks the menu over the popover.

## Top layer (TL): the seven outcomes

From the plan's top-layer policy. Each is measured where the product has the situation; otherwise it is n/a with the reason.

- **TL-1 Toast over a dialog.** A toast fired from inside an open modal dialog is readable (visible and on top, FB-2). If it has an action, the action is reachable by pointer and by keyboard, and using it doesn't dismiss the dialog.
- **TL-2 Undo outlives its dialog.** Where a product has Undo, Undo stays clickable after the dialog that fired it closes.
- **TL-3 Flight lands on top.** An element animated across the page (a cover flight) is painted above any open dialog for its whole path. Over a native modal `<dialog>` only a later top-layer entry can do that (a manual popover shown after the dialog, or a view transition); a fixed element with any `z-index` stays under it. Judged by paint: the flight is outside the modal, so it is inert and the hit test skips it.
- **TL-4 Menu inside a modal.** A menu, popover, tooltip, or input dropdown opened inside a modal dialog is visible in full and clickable, and choosing from it doesn't close the dialog.
- **TL-5 Toast while opening.** A toast fired while a dialog is still animating open lands correctly: on top, readable, and (if it has an action) clickable, once the dialog has finished opening.
- **TL-6 Focus survives a move.** If a toast region (or an embed) moves between `<body>` and an open dialog, a focused control inside it keeps focus across the move.
- **TL-7 Escape closes only the topmost.** With layers nested (a menu or tooltip inside a dialog, a dialog over a dialog), one Escape closes only the innermost layer, whichever library owns each; the next Escape closes the next one out.

## How on top is measured

Two questions that the runner keeps apart:
- **Painted on top** (DLG-13, TL-3, and the "readable, on top" part of TL-1, TL-5, and FB-2) is read from Chrome's own paint order: `DOMSnapshot.captureSnapshot` with `includePaintOrder`, plus the top layer's order from `DOM.getTopLayerElements` (`paintOver` in `lib/conform.mjs`). Something paints over an element when its paint order is later, its box overlaps the element's box, and it draws something: text, an image or other replaced element, a background colour or image, a border, or a shadow, at an effective opacity above 0.02. An empty, transparent wrapper (a full-viewport toast container, a popover's `::backdrop`) does not count. A canvas, image, or svg with no background or border of its own may be clear where it overlaps (a full-page effect layer), and styles can't say, so for those pixels decide: the overlap is screenshotted with it shown and hidden, and it counts if hiding it changes at least 5% of the overlap's pixels.
- **Takes the click** (TL-1 and TL-4 "clickable", POP-6 "not swallowed", DLG-2 "can't be reached by pointer") is hit testing (`elementFromPoint`, or a real click), because that is the question there.

Hit testing can't answer the first: it skips `pointer-events: none` and inert content, and everything outside an open modal `<dialog>` is inert, including a popover shown above it. So a flight in the top layer reads as "not on top" to a hit test even though it is drawn there, and anything drawn over a modal from outside it is invisible to one.

Known limits: the snapshot doesn't list `::view-transition` pseudo-elements, which paint above everything while a view transition runs, so a note says when one was running; a later top-layer entry's `::backdrop` isn't listed either (it is allowed anyway); `clip-path` and overflow clipping aren't subtracted from a box. Chrome only, like the rest of the runner.
