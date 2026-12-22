# Contract: interactive element and hover target

Phase 1, component 1 (`docs/plan.md`, L2). Each outcome is a statement that is true or false on a rendered page, with an id the conformance runner (`scripts/conformance.mjs`) reports against. The outcomes say what must be true for a person using the product, not how a product gets there: a native `<button>`, a gw element, or a product's own component can each pass.

Scope: any element a person can activate (button, link, row, tile, tab, chip, icon button), and any content that appears on hover (tooltip, toggletip, hover preview, hover-revealed control).

## Interactive element (IE)

- **IE-1 Reachable.** Every element that does something when clicked can be reached from the keyboard: it is in the Tab order (a native control such as `button`, `a[href]`, `input`, `select`, `textarea`, or `summary`, or an element with an interactive role and `tabindex="0"`), or it is an item of a composite widget (grid, listbox, menu, tablist) whose own keyboard model reaches it. Nothing clickable is reachable only by pointer. Exempt: a pointer-only shortcut hidden from assistive tech (`aria-hidden`) that repeats a control the keyboard can already reach.
- **IE-2 Activates from the keyboard.** A button-like element activates on Enter and on Space; a link activates on Enter. The keyboard does what the click does.
- **IE-3 Named.** Every interactive element has a non-empty accessible name (its text, `aria-label`, `aria-labelledby`, or a labelled image). An icon-only control is not named by its icon file.
- **IE-4 Focus is visible.** When an element takes focus from the keyboard, its rendering changes (outline, ring, background, border, or underline), so a person can see where focus is. Removing the browser ring without a replacement fails.
- **IE-5 Role matches behaviour.** Something that navigates is a link; something that acts in place is a button. A clickable element exposes one of those roles (or a more specific one: tab, menuitem, option, switch, checkbox), not a generic `div`/`span`.
- **IE-6 Target size.** A pointer target is at least 24×24 CSS px, or has enough space around it (WCAG 2.5.8). Inline links in running text are exempt.
- **IE-7 Focus visible in forced colours.** In forced-colours mode (Windows High Contrast), keyboard focus still changes the rendering. Forced colours drop box-shadows and flatten backgrounds to the system palette, so a ring drawn only with `box-shadow` or a background tint disappears; an outline (a transparent one becomes visible there) or a border survives (WCAG 2.4.7, 1.4.11).
- **IE-8 Reflows at 320 CSS px.** At 320 CSS px wide (1280 px at 400% zoom), the page doesn't need sideways scrolling and every control is inside the viewport, not cut off at an edge (WCAG 1.4.10). Exempt: content that needs two dimensions (a canvas, a data table, a wide screenshot) may scroll inside its own box.
- **IE-9 Not colour alone.** A link in running text is told from the text around it by more than its colour (an underline, a weight, an icon, a border), at rest and not only on hover (WCAG 1.4.1). States (selected, current, error) are covered by the same rule; the runner measures links in running text, and states are checked by hand.
- **IE-10 Focus ring not clipped.** When a control takes focus from the keyboard, its whole focus ring is drawn: no part of it falls outside an ancestor that clips (`overflow` other than `visible`, `contain: paint`, `clip-path`) or outside the page. Why: a ring cut to one edge, like the top line under a popover footer's "Manage all tags…", doesn't read as focus; the ring has to fit the control's presentation, so a control flush with a clipping edge draws it inset (a negative `outline-offset`) or gets room around it. A scroller counts by its scroll range, since a ring past it is cut at every scroll position. Measured on rings drawn with `outline` or `box-shadow`, on the control or a wrapper lit by `:focus-within`; a ring drawn another way is IE-4's alone (WCAG 2.4.7, 2.4.11).

## Hover target (HT)

- **HT-1 Keyboard path.** Content shown on hover is also shown when its trigger takes keyboard focus, and the trigger is focusable.
- **HT-2 Touch path.** On a touch screen with no hover (`(hover: none)`), the same content or control is reachable: a tap shows it, or it is always visible there, or the same information is available another way on that screen. A native `title=` tooltip fails: touch browsers never show it, and keyboard focus doesn't either.
- **HT-3 Dismissible.** Escape hides hover or focus content without moving focus and without closing anything else (WCAG 1.4.13).
- **HT-4 Hoverable.** The pointer can move from the trigger onto the shown content without it disappearing (WCAG 1.4.13), unless the content is a plain-text label that repeats the trigger's name.
- **HT-5 Exposed to assistive tech.** A tooltip is referenced from its trigger (`aria-describedby` or `aria-labelledby` to an element with `role="tooltip"`, or the trigger's name carries the same text). Content that only exists as pixels on hover is not exposed.
- **HT-6 Persistent.** Hover content stays while the pointer is on the trigger or the content, or focus is on the trigger; it doesn't time out on its own.
- **HT-7 Reduced motion.** With `prefers-reduced-motion: reduce`, hover and focus content appears and leaves in place: no slide, scale, or spin (a fade is fine). If a product turns the content off under reduced motion instead, the runner reports it as n/a with that note, and whether the content was essential is the product's call.
- **HT-8 Visible in forced colours.** In forced-colours mode, shown content is still visible: its text keeps a colour distinct from its ground, and a box drawn over the page has a visible edge (a border or an outline, since shadows are dropped). Pixels drawn in a canvas or image aren't adjusted by forced colours and carry their own contrast.
- **HT-9 Fits at 320 CSS px.** At 320 CSS px wide, shown content fits inside the viewport: it isn't cut off at an edge and doesn't push the page sideways.

## What is out of scope here
- Which element a product uses for which job, its look, and its copy. Those are the product's.
- Hover effects that only restyle the hovered element (a colour shift, a lift) and reveal nothing new. They need no touch path.
