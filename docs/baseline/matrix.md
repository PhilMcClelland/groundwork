# Phase 1 baseline: conformance matrix

Phase 1 step 1 (`docs/plan.md`). The contracts are in `contract/interactive.md`, `contract/overlay.md`, and `contract/feedback.md`. `scripts/conformance.mjs` measured each outcome on real surfaces of all four products as they are today (bench worktrees on 2026-12-19, headless Chrome, 1280×800 desktop plus a 390×844 touch phone). This matrix replaces the survey matrix in the plan, which was read from code only.

## Summary

**Paint (added 2026-12-21: DLG-13, and TL-3 and "on top" judged by paint).** Re-run on all four mains (Crittable on the runner just before its pixel step, which only drops covers it had none of). The only change is the new DLG-13 rows, all passing: portfolio 2, Snowlands 3, Bookshelf 4, and Crittable 1 (its two non-modal thread cards are n/a). No existing result changed on main. Totals now: portfolio 42 pass / 20 fail / 33 n/a, Snowlands 78 / 46 / 20, Bookshelf 87 / 22 / 17, Crittable 68 / 12 / 17. One instance name changed since 12-19 (Snowlands "CardNameLink (/bargains)", from the 12-20 runner work), with the same results. On books#104 (gw/adopt-dialog), TL-3 now passes: the cover flight is a top-layer popover and is drawn above the modal, and the old hit test missed it because it is inert.

**Modes (added 2026-12-19, step 1b: reduced motion, forced colours, 320 px reflow, not colour alone).** Re-run on all four. Totals now: portfolio 40 pass / 20 fail / 33 n/a, Snowlands 75 / 46 / 20, Bookshelf 83 / 22 / 17, Crittable 67 / 12 / 15. Failing on the new ids:
- Portfolio: one citation ("WIP evals") cut off at 320 px (IE-8); all four citation links told by colour alone (IE-9). Phil's lines are off under reduced motion, so HT-7 is n/a.
- Snowlands: Mantine Modals still move on close under reduced motion (DLG-10: CardInfoPopup, KeyboardHelpModal, CommandPalette; Mantine's `reduceMotion` is off by default). The store-header Tooltip has no edge in forced colours (HT-8).
- Bookshelf: the three Sheets slide under reduced motion (DLG-10, transform). The two Popovers report a large move under reduced motion (POP-8), which may be the first placement (floating position from 0,0) rather than motion: check by hand before fixing.
- Crittable: the thread card and the pin preview have no edge in forced colours, since their shadows are dropped (DLG-11, HT-8).
- FB-7 and FB-8 are measured on the portfolio's email status only; the other products declare them unmeasured.

**Portfolio.** The lightbox has `aria-modal`, but it isn't modal in fact:
- Tab leaves it, so DLG-2 and DLG-4 fail.
- The page scrolls behind it (DLG-8).
- It has no close control (DLG-9).
- Escape, outside click, and focus return all pass.

Other gaps:
- Phil's speech lines have no keyboard path and no touch path (HT-1, HT-2). They time out under a resting pointer (HT-6) and ignore Escape (HT-3). They are hoverable (HT-4).
- Citation and email `title=` text shows only on hover (HT-2).
- The social links are 20×20 (IE-6).
- The sign's two `.sg-edge` click zones are exempt from IE-1: they are `aria-hidden` pointer shortcuts for the scroll cue, which the keyboard reaches (`sign/phil-walk.js:200-215`).

**Snowlands** has the most gaps.

*Keyboard:*
- `CardNameLink` does nothing on Enter or Space (IE-2).
- Clickable elements the keyboard can't reach (IE-1, IE-2). Counts are per page:
  - command-palette result rows: 19 divs;
  - league standings and avatars: 30 divs, 4 spans, and 4 images;
  - price-table rows: 19 `tr` on the wishlist and 11 on bargains, plus 38 Mantine popover-target divs (the tag cells).
- Table rows select only by pointer. `use-keyboard-shortcuts.tsx` has Ctrl+A for all rows and no row-level keyboard model, so this isn't a composite widget the IE-1 exemption covers.
- The store-filter Popover doesn't take focus and doesn't close on Escape (POP-3, POP-5).
- Mantine `Tooltip` doesn't open on focus or on a tap (HT-1, HT-2). On the wishlist, 204 elements carry `title=` text they don't show: 120 distinct titles once digits are folded, mostly per-row price and store labels (HT-2).

*The Undo toast:*
- It is a `role=alert` inserted together with its message (FB-1).
- Undo is a tabbable button (`tabIndex` 0). Even so, Tab from the top of the wishlist didn't reach it in 400 presses before the toast's 5 s ran out (FB-3), and inside a modal the focus trap keeps it out of reach (TL-1).
- Its own 5 s timer ignores hover (FB-5).
- It has no dismiss control (FB-6).

*Toasts and dialogs:*
- Toasts paint under `CardInfoPopup` (z 400 against z 1000, TL-1).
- `CardInfoPopup` and the command palette are unnamed dialogs (DLG-1). Two of the three DLG-7 passes say little: those dialogs open from a shortcut with focus on `<body>`.
- Mantine's close buttons have no name (DLG-9).

**Bookshelf** is the strongest on overlays: its dialogs and sheets pass nearly everything. Its gaps:
- The book dialog drops focus to `<body>` after Escape (DLG-7).
- Its Popovers are lists of buttons, not menus: no `role=menu` and no arrow keys (POP-2, POP-4).
- Toasts are inserted together with their live region (FB-1), and a toast's Dismiss can't be reached by Tab while the dialog traps focus (FB-6).
- Both inline confirms (`ConfirmButton`, and Delete in `BookAdminMenu`) leave focus on `<body>` or on the first menu item, and don't announce the question (IC-3, IC-4).
- The camera cue on the edit-form cover is hover-only (HT-1, HT-2).
- Space doesn't open a wishlist tile (IE-2).

The plan's "unverified" toast-from-dialog case now has a measurement. A toast over the Bits dialog is readable and clickable without closing the dialog, including while the dialog is opening (TL-1, TL-5). It passes because Bits UI keeps the dialog out of the top layer. Under a native modal gw Dialog it would be inert, so the toaster has to move inside the dialog (the plan's first mechanism).

**Crittable** is the closest to the contract. Its gaps:
- The note-options menu in the thread card doesn't move focus in, has no arrow keys, and stays open on an outside click (POP-3, POP-4, POP-6). The list's menu passes all three.
- The pin preview (`role=tooltip`) isn't referenced from the pin (HT-5).
- The Undo toast can't be dismissed early (FB-6).
- After Escape on the delete confirm, focus goes to the reply box, not back to the control (IC-3).
- The adrift (modal) card leaves the page clickable (DLG-2) and sends focus to `<body>` after an outside click (DLG-7).
- When a host page closes its modal `<dialog>`, focus on Undo is lost (TL-6). Undo itself still works (TL-2).

**Shared gaps, which are the Phase 1 build targets:**
- Toast live regions that exist before the message, and toasts that can be dismissed (FB-1, FB-6), in every product with toasts.
- Menu keyboard models (POP-3, POP-4).
- Tooltips with focus and touch paths in place of `title=` (HT-1, HT-2), in every product.
- Inline-confirm focus (IC-3), in both products that have one.

## Gate B, option 3 (Mantine `Portal` `target`)

**How it was measured.** The fixture was injected into the running Snowlands page:
- A native `<dialog>`, shown with `showModal()`, stands in for a gw Dialog.
- Mantine `Select` and `Menu` were rendered into it with the app's own React, Mantine, and theme. They load from the same module URLs, under a provider that writes no CSS variables.

**Results, arm by arm:**
- **Default portal to `<body>`.** The options are inert (0 of 6 hit) and the Menu doesn't open by pointer. This confirms the plan's "known not to pass".
- **`portalProps.target` set to the dialog.** The dropdowns render inside the dialog, and the Menu works by pointer. Three things fail:
  - The dialog's UA style (`dialog:modal { overflow: auto }`) clips the Select dropdown: 5 of 6 options were reachable, and the dialog scrolls instead.
  - One Escape closes both the dropdown and the dialog (TL-7, POP-5). Mantine closes its dropdown but doesn't cancel the key, so the dialog's close request still runs.
  - A click elsewhere in the dialog left the dropdown open (POP-6). That held on a fresh fixture and is unexplained; the `overflow: visible` arm passes it.
- **Target, plus `overflow: visible` on the dialog, plus an Escape guard.** The guard is a capture `keydown` on the dialog that calls `preventDefault()` while a `listbox` or `menu` inside it is open. In this arm every measured outcome passes: TL-4, TL-7, POP-3, POP-5, POP-6, and DLG-4.
  - After the guarded Escape, a second Escape closes the dialog.
  - Two guarded Escapes in a row, with only programmatic focus and click between them (no user activation), each closed only the dropdown.

**Recommendation.** Option 3 measured well enough to bring back to Phil as a cheaper path for Snowlands' input dropdowns and menus inside gw dialogs. Gate B is already decided as family per surface (DECISIONS, 2026-12-18), so this is a question for him, not a change. Option 3 works only if Groundwork's Dialog owns two things:
- Its overflow: scrolling moves into an inner body.
- An Escape guard for nested layers. It acts on keydown, not on the dialog's `cancel` event. In Chrome it held for two Escapes in a row without user activation; Firefox and Safari are untested.

Snowlands would then point Mantine's `portalProps.target` at the nearest gw dialog.

Not measured yet:
- `Tooltip`, `Popover`, `MultiSelect`, and `Autocomplete`
- positioning while the dialog body scrolls
- Firefox and Safari

## What couldn't be measured, and why
- **Stub gaps.**
  - Bookshelf's stub answers `/api/books/:id/formats` with `[]` and `/api/wishlist` with `{}`, so the Download menu and the wishlist were measured with those two responses routed in the test.
  - "Send failed" was forced with a routed 500.
  - The product source was never touched.
- **Fired through the product's own module.** These toasts came from the product's own toast module in the page, because no user action raises them at the needed moment:
  - Bookshelf: TL-5 and FB-4, through `/src/lib/toast.js`.
  - Snowlands: the toast over `CardInfoPopup` and TL-5, through the app's `@mantine/notifications`.
  - Crittable: the host modal is an injected `<dialog>`.
- **Not reachable here.**
  - The portfolio's gutter index (the cards layout is off as served) and its case lock (needs the build's `data-gated`).
  - Bookshelf's AudioPlayer and PdfReader click divs (they need media).
- **Limits of the checks.**
  - IE-6 checks size only; the WCAG spacing exception is not computed.
  - Tab walks stop at 45 stops.
  - IE-1, IE-2, and IE-5 count elements with handler evidence (React props, Svelte 5 handlers, or listeners); delegated vanilla handlers show only as `cursor:pointer` and aren't counted.
  - Chrome only.
- **Not applicable.** Each n/a cell carries its reason in the per-instance tables. For example, the portfolio has no menus or toasts, Bookshelf has no Undo, and only Bookshelf has a flight.

<!-- GENERATED: node scripts/conformance.mjs --matrix; edit above this line only -->

## Matrix

Generated 2026-12-21 15:55 UTC from runs at portfolio 15:46, snowlands 15:42, bookshelf 15:49, crittable 15:31. A cell is the worst result over every instance measured (any fail is a fail); the counts are fail/pass/n/a instances. Per-instance rows, with notes and source locations, are below and in `matrix.json`.

| Outcome | portfolio | snowlands | bookshelf | crittable |
|---|---|---|---|---|
| **Interactive element** |  |  |  |  |
| IE-1 Reachable | pass 0/2/0 | **fail** 4/1/0 | pass 0/2/0 | pass 0/1/0 |
| IE-2 Activates from the keyboard | pass 0/3/0 | **fail** 5/0/0 | **fail** 1/2/0 | pass 0/1/0 |
| IE-3 Named | pass 0/2/0 | **fail** 1/0/0 | pass 0/2/0 | pass 0/1/0 |
| IE-4 Focus is visible | pass 0/2/0 | pass 0/1/0 | pass 0/2/0 | pass 0/1/0 |
| IE-5 Role matches behaviour | pass 0/2/0 | **fail** 4/1/0 | pass 0/2/0 | pass 0/1/0 |
| IE-6 Target size | **fail** 2/0/0 | **fail** 1/0/0 | **fail** 2/0/0 | pass 0/1/0 |
| IE-7 Focus visible in forced colours | pass 0/2/0 | pass 0/1/0 | pass 0/2/0 | pass 0/1/0 |
| IE-8 Reflows at 320 CSS px | **fail** 1/1/0 | pass 0/1/0 | pass 0/2/0 | pass 0/1/0 |
| IE-9 Not colour alone | **fail** 1/1/0 | n/a | n/a | n/a |
| **Hover target** |  |  |  |  |
| HT-1 Keyboard path | **fail** 2/0/1 | **fail** 1/1/0 | **fail** 1/1/0 | pass 0/1/0 |
| HT-2 Touch path | **fail** 4/0/0 | **fail** 2/1/0 | **fail** 2/2/0 | pass 0/2/0 |
| HT-3 Dismissible | **fail** 1/0/1 | pass 0/1/0 | n/a | pass 0/1/0 |
| HT-4 Hoverable | pass 0/1/1 | **fail** 1/0/0 | n/a | pass 0/1/0 |
| HT-5 Exposed to assistive tech | pass 0/2/0 | pass 0/1/0 | n/a | **fail** 1/0/0 |
| HT-6 Persistent | **fail** 1/0/1 | pass 0/1/0 | n/a | pass 0/1/0 |
| HT-7 Reduced motion | n/a | pass 0/1/0 | n/a | pass 0/1/0 |
| HT-8 Visible in forced colours | pass 0/1/1 | **fail** 1/0/0 | n/a | **fail** 1/0/0 |
| HT-9 Fits at 320 CSS px | n/a | n/a | n/a | n/a |
| **Dialog and Sheet** |  |  |  |  |
| DLG-1 Role and name | pass 0/2/0 | **fail** 2/1/0 | pass 0/4/0 | pass 0/3/0 |
| DLG-2 Modal to everything | **fail** 2/0/0 | pass 0/3/0 | pass 0/4/0 | **fail** 1/0/2 |
| DLG-3 Focus moves in | pass 0/2/0 | pass 0/3/0 | pass 0/4/0 | pass 0/3/0 |
| DLG-4 Focus is held | **fail** 2/0/0 | pass 0/3/0 | pass 0/4/0 | pass 0/1/2 |
| DLG-5 Escape closes | pass 0/2/0 | pass 0/3/0 | pass 0/4/0 | pass 0/3/0 |
| DLG-6 Outside click closes | pass 0/2/0 | pass 0/3/0 | pass 0/4/0 | pass 0/3/0 |
| DLG-7 Focus returns | pass 0/2/0 | pass 0/3/0 | **fail** 1/3/0 | **fail** 1/2/0 |
| DLG-8 Scroll lock | **fail** 2/0/0 | n/a | pass 0/3/1 | n/a |
| DLG-9 Close control | **fail** 2/0/0 | **fail** 3/0/0 | pass 0/4/0 | pass 0/3/0 |
| DLG-10 Reduced motion | pass 0/2/0 | **fail** 3/0/0 | **fail** 3/1/0 | pass 0/3/0 |
| DLG-11 Visible in forced colours | pass 0/2/0 | pass 0/3/0 | pass 0/4/0 | **fail** 2/1/0 |
| DLG-12 Reflows at 320 CSS px | pass 0/2/0 | pass 0/1/2 | pass 0/4/0 | pass 0/2/1 |
| DLG-13 Nothing paints over it | pass 0/2/0 | pass 0/3/0 | pass 0/4/0 | pass 0/1/2 |
| **Popover and Menu** |  |  |  |  |
| POP-1 Trigger states | n/a | pass 0/3/0 | pass 0/2/0 | pass 0/2/0 |
| POP-2 Content role | n/a | pass 0/3/0 | **fail** 2/0/0 | pass 0/2/0 |
| POP-3 Keyboard open | n/a | **fail** 1/2/0 | pass 0/2/0 | **fail** 1/1/0 |
| POP-4 Arrow keys | n/a | pass 0/2/1 | **fail** 2/0/0 | **fail** 1/1/0 |
| POP-5 Escape closes and returns | n/a | **fail** 1/2/0 | pass 0/2/0 | pass 0/2/0 |
| POP-6 Outside click closes | n/a | pass 0/3/0 | pass 0/2/0 | **fail** 1/1/0 |
| POP-7 Activation closes | n/a | n/a | pass 0/1/1 | pass 0/1/1 |
| POP-8 Reduced motion | n/a | pass 0/3/0 | **fail** 2/0/0 | pass 0/2/0 |
| POP-9 Visible in forced colours | n/a | pass 0/3/0 | pass 0/2/0 | pass 0/2/0 |
| **Top layer** |  |  |  |  |
| TL-1 Toast over a dialog | n/a | **fail** 2/0/0 | pass 0/1/0 | pass 0/1/0 |
| TL-2 Undo outlives its dialog | n/a | pass 0/1/0 | n/a | pass 0/1/0 |
| TL-3 Flight lands on top | n/a | n/a | pass 0/1/0 | n/a |
| TL-4 Menu inside a modal | n/a | pass 0/1/0 | pass 0/1/0 | n/a |
| TL-5 Toast while opening | n/a | pass 0/1/0 | pass 0/1/0 | pass 0/1/0 |
| TL-6 Focus survives a move | n/a | n/a | n/a | **fail** 1/0/0 |
| TL-7 Escape closes only the topmost | n/a | pass 0/1/0 | pass 0/1/0 | pass 0/2/0 |
| **Toast region** |  |  |  |  |
| FB-1 Announced | pass 0/1/0 | **fail** 1/0/0 | **fail** 1/0/0 | pass 0/1/0 |
| FB-2 Visible and on top | pass 0/1/0 | pass 0/1/0 | pass 0/1/0 | pass 0/1/0 |
| FB-3 Action reachable | n/a | **fail** 1/0/0 | n/a | pass 0/1/0 |
| FB-4 Doesn't steal focus | pass 0/1/0 | pass 0/1/0 | pass 0/1/0 | pass 0/1/0 |
| FB-5 Time to act | n/a | **fail** 1/0/0 | n/a | pass 0/1/0 |
| FB-6 Dismissible | n/a | **fail** 1/0/0 | **fail** 1/0/0 | **fail** 1/0/0 |
| FB-7 Reduced motion | pass 0/1/0 | n/a | n/a | n/a |
| FB-8 Not colour alone | pass 0/1/0 | n/a | n/a | n/a |
| **Inline confirm** |  |  |  |  |
| IC-1 No browser dialogs | n/a | n/a | pass 0/1/0 | pass 0/1/0 |
| IC-2 Asks in place | n/a | n/a | pass 0/2/0 | pass 0/1/0 |
| IC-3 Keyboard path | n/a | n/a | **fail** 2/0/0 | **fail** 1/0/0 |
| IC-4 Announced | n/a | n/a | **fail** 2/0/0 | pass 0/1/0 |
| IC-5 Doesn't commit early | n/a | n/a | pass 0/2/0 | pass 0/1/0 |

Instance results: portfolio 20 fail, 42 pass, 33 n/a; snowlands 36 fail, 64 pass, 20 n/a; bookshelf 22 fail, 87 pass, 17 n/a; crittable 12 fail, 68 pass, 17 n/a.

## Gate B fixture (Snowlands page, injected)

| Arm | Outcome | Result | Observed |
|---|---|---|---|
| arm "body" (default portal to <body>) | TL-4 | **fail** | selectPointer: 0/6 options topmost at their centre; dropdown outside the dialog; 13px from its input, dx 5; clicked "Any condition" → ""; dialog open \| menuPointer: 0/3 items topmost; menu outside the dialog, 8px from its trigger; clicked "Choose printing" → handler ran false; dialog open |
| arm "body" (default portal to <body>) | TL-7 | **fail** | selectEscape: dropdown open true; one Escape → dropdown closed, dialog closed \| menuKeyboard: Enter opened true, focus in menu false, ArrowDown → button#mantine-xwcgbzpd6-target.mantine-focus-auto.mantine-active.m_77c9d27d "Card actions"; Escape → menu open, dialog closed, focus on body |
| arm "body" (default portal to <body>) | POP-3 | **fail** | menuOpen: Enter opened true, focus in menu false, ArrowDown → button#mantine-xwcgbzpd6-target.mantine-focus-auto.mantine-active.m_77c9d27d "Card actions" |
| arm "body" (default portal to <body>) | POP-5 | **fail** | menuKeyboard: Enter opened true, focus in menu false, ArrowDown → button#mantine-xwcgbzpd6-target.mantine-focus-auto.mantine-active.m_77c9d27d "Card actions"; Escape → menu open, dialog closed, focus on body |
| arm "body" (default portal to <body>) | POP-6 | pass | selectOutside: click elsewhere in the dialog → dropdown closed, dialog open |
| arm "body" (default portal to <body>) | DLG-4 | pass | tab: Tab stayed inside the dialog \| selectKeyboard: ArrowDown, ArrowDown, Enter → "Lightly Played"; dialog open |
| arm "target" (portalProps.target = dialog, UA dialog style) | TL-4 | **fail** | selectPointer: 5/6 options topmost at their centre; dropdown inside the dialog, clipped: the dialog (UA overflow:auto) scrolls to hold it; 13px from its input, dx 5; clicked "Any condition" → "Any condition"; dialog open \| menuPointer: 3/3 items topmost; menu inside the dialog, 8px from its trigger; clicked "Choose printing" → handler ran true; dialog open |
| arm "target" (portalProps.target = dialog, UA dialog style) | TL-7 | **fail** | selectEscape: dropdown open true; one Escape → dropdown closed, dialog closed \| menuKeyboard: Enter opened true, focus in menu true, ArrowDown → button#gw-item-1.mantine-focus-auto.m_99ac2aa1.mantine-Menu-item[role=menuitem] "Refresh prices"; Escape → menu closed, dialog closed, focus on body |
| arm "target" (portalProps.target = dialog, UA dialog style) | POP-3 | pass | menuOpen: Enter opened true, focus in menu true, ArrowDown → button#gw-item-1.mantine-focus-auto.m_99ac2aa1.mantine-Menu-item[role=menuitem] "Refresh prices" |
| arm "target" (portalProps.target = dialog, UA dialog style) | POP-5 | **fail** | menuKeyboard: Enter opened true, focus in menu true, ArrowDown → button#gw-item-1.mantine-focus-auto.m_99ac2aa1.mantine-Menu-item[role=menuitem] "Refresh prices"; Escape → menu closed, dialog closed, focus on body |
| arm "target" (portalProps.target = dialog, UA dialog style) | POP-6 | **fail** | selectOutside: click elsewhere in the dialog → dropdown open, dialog open |
| arm "target" (portalProps.target = dialog, UA dialog style) | DLG-4 | pass | tab: Tab stayed inside the dialog \| selectKeyboard: ArrowDown, ArrowDown, Enter → "Near Mint"; dialog open |
| arm "target+visible" (target = dialog, dialog overflow:visible) | TL-4 | pass | selectPointer: 6/6 options topmost at their centre; dropdown inside the dialog; 13px from its input, dx 5; clicked "Any condition" → "Any condition"; dialog open \| menuPointer: 3/3 items topmost; menu inside the dialog, 8px from its trigger; clicked "Choose printing" → handler ran true; dialog open |
| arm "target+visible" (target = dialog, dialog overflow:visible) | TL-7 | **fail** | selectEscape: dropdown open true; one Escape → dropdown closed, dialog closed \| menuKeyboard: Enter opened true, focus in menu true, ArrowDown → button#gw-item-1.mantine-focus-auto.m_99ac2aa1.mantine-Menu-item[role=menuitem] "Refresh prices"; Escape → menu closed, dialog closed, focus on body |
| arm "target+visible" (target = dialog, dialog overflow:visible) | POP-3 | pass | menuOpen: Enter opened true, focus in menu true, ArrowDown → button#gw-item-1.mantine-focus-auto.m_99ac2aa1.mantine-Menu-item[role=menuitem] "Refresh prices" |
| arm "target+visible" (target = dialog, dialog overflow:visible) | POP-5 | **fail** | menuKeyboard: Enter opened true, focus in menu true, ArrowDown → button#gw-item-1.mantine-focus-auto.m_99ac2aa1.mantine-Menu-item[role=menuitem] "Refresh prices"; Escape → menu closed, dialog closed, focus on body |
| arm "target+visible" (target = dialog, dialog overflow:visible) | POP-6 | pass | selectOutside: click elsewhere in the dialog → dropdown closed, dialog open |
| arm "target+visible" (target = dialog, dialog overflow:visible) | DLG-4 | pass | tab: Tab stayed inside the dialog \| selectKeyboard: ArrowDown, ArrowDown, Enter → "Near Mint"; dialog open |
| arm "target+visible+guard" (as before, plus an Escape guard on the dialog) | TL-4 | pass | selectPointer: 6/6 options topmost at their centre; dropdown inside the dialog; 13px from its input, dx 5; clicked "Any condition" → "Any condition"; dialog open \| menuPointer: 3/3 items topmost; menu inside the dialog, 8px from its trigger; clicked "Choose printing" → handler ran true; dialog open |
| arm "target+visible+guard" (as before, plus an Escape guard on the dialog) | TL-7 | pass | selectEscape: dropdown open true; one Escape → dropdown closed, dialog open; second Escape → dialog closed \| menuKeyboard: Enter opened true, focus in menu true, ArrowDown → button#gw-item-1.mantine-focus-auto.m_99ac2aa1.mantine-Menu-item[role=menuitem] "Refresh prices"; Escape → menu closed, dialog open, focus on button#mantine-qdgwg2zun-target.mantine-focus-auto.mantine-active.m_77c9d27d "Card actions" \| two guarded Escapes, no user activation between: open true → Escape → dropdown closed, dialog open; open true → Escape → dropdown closed, dialog open |
| arm "target+visible+guard" (as before, plus an Escape guard on the dialog) | POP-3 | pass | menuOpen: Enter opened true, focus in menu true, ArrowDown → button#gw-item-1.mantine-focus-auto.m_99ac2aa1.mantine-Menu-item[role=menuitem] "Refresh prices" |
| arm "target+visible+guard" (as before, plus an Escape guard on the dialog) | POP-5 | pass | menuKeyboard: Enter opened true, focus in menu true, ArrowDown → button#gw-item-1.mantine-focus-auto.m_99ac2aa1.mantine-Menu-item[role=menuitem] "Refresh prices"; Escape → menu closed, dialog open, focus on button#mantine-qdgwg2zun-target.mantine-focus-auto.mantine-active.m_77c9d27d "Card actions" |
| arm "target+visible+guard" (as before, plus an Escape guard on the dialog) | POP-6 | pass | selectOutside: click elsewhere in the dialog → dropdown closed, dialog open |
| arm "target+visible+guard" (as before, plus an Escape guard on the dialog) | DLG-4 | pass | tab: Tab stayed inside the dialog \| selectKeyboard: ArrowDown, ArrowDown, Enter → "Near Mint"; dialog open |

## portfolio: per instance

| Component | Instance | Outcome | Result | Observed | Source |
|---|---|---|---|---|---|
| interactive | Landing (/index.html) | IE-1 | pass | landing: 1 non-native clickables (1 a[role=button]), 0 not in Tab order; 2 aria-hidden pointer-only shortcut(s) exempt (div.sg-edge.sg-edge-l; div.sg-edge.sg-edge-r) | index.html; site.js; lightbox.js; sign/* |
| interactive | Landing (/index.html) | IE-2 | pass | landing: 0/1 have no key handler | index.html; site.js; lightbox.js; sign/* |
| interactive | Landing (/index.html) | IE-5 | pass | landing: 0/1 have no role | index.html; site.js; lightbox.js; sign/* |
| interactive | Landing (/index.html) | IE-7 | pass | landing, forced colours: 0/20 Tab stops with no visible focus change | index.html; site.css:95 (focus ring) |
| interactive | Landing (/index.html) | IE-8 | **fail** | landing at 320×256: page has no sideways scroll; 1/23 controls cut off at an edge (a.cite "WIP evals" @278..346) | index.html; site.css:95 (focus ring) |
| interactive | Landing (/index.html) | IE-9 | **fail** | landing: 4 links in running text, 4 told by colour alone at rest (a.cite "product-design-context"; a.cite "WIP evals"; a.cite "Crittable.js") | index.html; site.css:95 (focus ring) |
| interactive | Landing (/index.html) | IE-3 | pass | landing: 21 Tab stops, 0 unnamed | index.html; site.css:95 (focus ring) |
| interactive | Landing (/index.html) | IE-4 | pass | landing: 0/21 stops with no visible focus change | index.html; site.css:95 (focus ring) |
| interactive | Landing (/index.html) | IE-6 | **fail** | landing: 3 targets under 24×24 (size only; the spacing exception is not measured) (a.li "LinkedIn" 20×20; a.gh "GitHub" 20×20; a.mail-a[role=button] "Copy email addres 20×20) | index.html; site.css:95 (focus ring) |
| hover | title= tooltips (landing) | HT-2 | **fail** | 5 visible elements carry native title= text they don't show (5 distinct titles, digits folded): "hello@philmcclelland.com", "product-design-context on GitHub", "product-design-context evals on GitHub", "Crittable.js site", "Persistable.js site" | index.html:209,239-241 (a.cite); site.js:194 (.mail-a) |
| interactive | Case page (/flow.html) | IE-1 | pass | flow: no non-native element with a click handler | flow.html; lightbox.js:188-200 |
| interactive | Case page (/flow.html) | IE-2 | pass | flow: no non-native element with a click handler | flow.html; lightbox.js:188-200 |
| interactive | Case page (/flow.html) | IE-5 | pass | flow: no non-native element with a click handler | flow.html; lightbox.js:188-200 |
| interactive | Case page (/flow.html) | IE-7 | pass | flow, forced colours: 0/20 Tab stops with no visible focus change | flow.html; site.css |
| interactive | Case page (/flow.html) | IE-8 | pass | flow at 320×256: page has no sideways scroll; 0/31 controls cut off at an edge | flow.html; site.css |
| interactive | Case page (/flow.html) | IE-9 | pass | flow: 4 links in running text, 0 told by colour alone at rest | flow.html; site.css |
| interactive | Case page (/flow.html) | IE-3 | pass | flow: 37 Tab stops, 0 unnamed | flow.html; site.css |
| interactive | Case page (/flow.html) | IE-4 | pass | flow: 0/37 stops with no visible focus change | flow.html; site.css |
| interactive | Case page (/flow.html) | IE-6 | **fail** | flow: 1 targets under 24×24 (size only; the spacing exception is not measured) (a.cite "Saturn Press Wholesale, App St" 311×17) | flow.html; site.css |
| hover | title= tooltips (Flow) | HT-2 | **fail** | 5 visible elements carry native title= text they don't show (4 distinct titles, digits folded): "Shopify Q# # earnings call", "Shopify Flow", "Shopify changelog, December #, #", "Shopify Flow reviews on the Shopify App " | flow.html:73,218,226,239 (a.cite) |
| overlay | Lightbox (lightbox.js) | DLG-1 | pass | lightbox: role "dialog", name "Before: Flow circa Spring 2025: The work" | lightbox.js:17-71; site.css:848-860 |
| overlay | Lightbox (lightbox.js) | DLG-2 | **fail** | lightbox: modal=true; 0/1 outside nodes inert/aria-hidden; behind-point hits: none outside; but the page behind is reachable by Tab (Tab reached body) | lightbox.js:17-71; site.css:848-860 |
| overlay | Lightbox (lightbox.js) | DLG-3 | pass | lightbox: focus after open on div.lightbox[role=dialog] "Before: Flow circa Spring 2025" | lightbox.js:17-71; site.css:848-860 |
| overlay | Lightbox (lightbox.js) | DLG-13 | pass | lightbox: nothing outside it paints over its box (dialog outside the top layer: paint order by z-index) | lightbox.js:17-71; site.css:848-860 |
| overlay | Lightbox (lightbox.js) | DLG-4 | **fail** | lightbox: Tab reached body | lightbox.js:17-71; site.css:848-860 |
| overlay | Lightbox (lightbox.js) | DLG-8 | **fail** | lightbox: page scrollY 1255 → 1855 on wheel behind the dialog (html/body overflow clip visible/clip visible) | lightbox.js:17-71; site.css:848-860 |
| overlay | Lightbox (lightbox.js) | DLG-9 | **fail** | lightbox: no named close control found | lightbox.js:17-71; site.css:848-860 |
| overlay | Lightbox (lightbox.js) | DLG-5 | pass | lightbox: closed after Escape | lightbox.js:17-71; site.css:848-860 |
| overlay | Lightbox (lightbox.js) | DLG-7 | pass | lightbox: focus after Escape on figure.shot.win.win-light[role=button] "Open The workflow editor befor" (opened from figure.shot.win.win-light[role=button] "Open The workflow editor befor") | lightbox.js:17-71; site.css:848-860 |
| overlay | Lightbox (lightbox.js) | DLG-6 | pass | lightbox: full-viewport layer; a click on its backdrop corner closed it | lightbox.js:17-71; site.css:848-860 |
| overlay | Lightbox (lightbox.js) | DLG-10 | pass | lightbox, reduced motion: opening 60 frames: box moved 0 px, resized 0 px; opacity 1 → 1; closing never shown | lightbox.js:17-71; site.css:848-860 |
| overlay | Lightbox (lightbox.js) | DLG-11 | pass | lightbox, forced colours: edge fills the viewport; close control none (DLG-9) | lightbox.js:17-71; site.css:848-860 |
| overlay | Lightbox (lightbox.js) | DLG-12 | pass | lightbox at 320×256: box 0,0,320,256; 0 text elements out of reach; close control none | lightbox.js:17-71; site.css:848-860 |
| interactive | Lightbox trigger (figure role=button) | IE-2 | pass | Enter opens true; Space opens true | lightbox.js:82,118 |
| overlay | Toasts and menus | POP-1 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | POP-2 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | POP-3 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | POP-4 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | POP-5 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | POP-6 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | POP-7 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | POP-8 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | POP-9 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | TL-1 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | TL-2 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | TL-3 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | TL-4 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | TL-5 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | TL-6 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Toasts and menus | TL-7 | n/a | the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable |  |
| overlay | Lightbox on the landing (side projects) | DLG-1 | pass | landing lightbox: role "dialog", name "product-design-context · AI design skill" | lightbox.js; site.css (LIGHTBOX) |
| overlay | Lightbox on the landing (side projects) | DLG-2 | **fail** | landing lightbox: modal=true; 1/3 outside nodes inert/aria-hidden; behind-point hits: none outside; but the page behind is reachable by Tab (Tab reached body) | lightbox.js; site.css (LIGHTBOX) |
| overlay | Lightbox on the landing (side projects) | DLG-3 | pass | landing lightbox: focus after open on div.lightbox[role=dialog] "product-design-context · AI de" | lightbox.js; site.css (LIGHTBOX) |
| overlay | Lightbox on the landing (side projects) | DLG-13 | pass | landing lightbox: nothing outside it paints over its box (dialog outside the top layer: paint order by z-index) | lightbox.js; site.css (LIGHTBOX) |
| overlay | Lightbox on the landing (side projects) | DLG-4 | **fail** | landing lightbox: Tab reached body | lightbox.js; site.css (LIGHTBOX) |
| overlay | Lightbox on the landing (side projects) | DLG-8 | **fail** | landing lightbox: page scrollY 1716 → 2316 on wheel behind the dialog (html/body overflow clip visible/clip visible) | lightbox.js; site.css (LIGHTBOX) |
| overlay | Lightbox on the landing (side projects) | DLG-9 | **fail** | landing lightbox: no named close control found | lightbox.js; site.css (LIGHTBOX) |
| overlay | Lightbox on the landing (side projects) | DLG-5 | pass | landing lightbox: closed after Escape | lightbox.js; site.css (LIGHTBOX) |
| overlay | Lightbox on the landing (side projects) | DLG-7 | pass | landing lightbox: focus after Escape on figure.sg-pdc.zoomable[role=button] "Open product-design-context on" (opened from figure.sg-pdc.zoomable[role=button] "Open product-design-context on") | lightbox.js; site.css (LIGHTBOX) |
| overlay | Lightbox on the landing (side projects) | DLG-6 | pass | landing lightbox: full-viewport layer; a click on its backdrop corner closed it | lightbox.js; site.css (LIGHTBOX) |
| overlay | Lightbox on the landing (side projects) | DLG-10 | pass | landing lightbox, reduced motion: opening 60 frames: box moved 0 px, resized 0 px; opacity 1 → 1; closing never shown | lightbox.js; site.css (LIGHTBOX) |
| overlay | Lightbox on the landing (side projects) | DLG-11 | pass | landing lightbox, forced colours: edge fills the viewport; close control none (DLG-9) | lightbox.js; site.css (LIGHTBOX) |
| overlay | Lightbox on the landing (side projects) | DLG-12 | pass | landing lightbox at 320×256: box 0,0,320,256; 0 text elements out of reach; close control none | lightbox.js; site.css (LIGHTBOX) |
| hover | Phil's speech lines ([data-say]) | HT-1 | **fail** | [data-say=linkedin]: pointer rest said "Maybe I should put on a tie."; keyboard focus said nothing (no focus path) | phil-look.js:188-273; phil-lines.js |
| hover | Phil's speech lines ([data-say]) | HT-2 | **fail** | touch tap on [data-say=me]: nothing (phil-look.js skips touch) | phil-look.js:188-273; phil-lines.js |
| hover | Phil's speech lines ([data-say]) | HT-5 | pass | the line is mirrored into a polite live region; the canvas bubble is aria-hidden | phil-look.js:188-273; phil-lines.js |
| hover | Phil's speech lines ([data-say]) | HT-3 | **fail** | Escape left the bubble up | phil-look.js:188-273; phil-lines.js |
| hover | Phil's speech lines ([data-say]) | HT-4 | pass | pointer moved onto the bubble: stayed | phil-look.js:188-273; phil-lines.js |
| hover | Phil's speech lines ([data-say]) | HT-6 | **fail** | bubble with the pointer resting on the link: gone after 3 s | phil-look.js:188-273; phil-lines.js |
| hover | Phil's speech lines ([data-say]) | HT-7 | n/a | [data-say=linkedin], page loaded under reduced motion: no line shown; phil-look.js returns before drawing anything there (no lines, no eye tracking), so there is no motion to measure and no content either | phil-look.js:188-273; phil-lines.js |
| hover | Phil's speech lines ([data-say]) | HT-8 | pass | [data-say=linkedin], forced colours: drawn pixels (not adjusted by forced colours) | phil-look.js:188-273; phil-lines.js |
| hover | Phil's speech lines ([data-say]) | HT-9 | n/a | [data-say=linkedin]: nothing shown at 320 px | phil-look.js:188-273; phil-lines.js |
| hover | Gutter section index (.gut-ix) | HT-1 | n/a | no section index on the landing as served (cards layout off) | sign/cards.js:133 |
| hover | Citation hover text (a.cite) | HT-1 | **fail** | a.cite: keyboard focus shows nothing (native title="product-design-context on GitH": drawn by the browser on a mouse rest only, outside the page) | index.html:209,239-241 |
| hover | Citation hover text (a.cite) | HT-2 | **fail** | a.cite: a tap on a touch phone shows nothing (native title="product-design-context on GitH": drawn by the browser on a mouse rest only, outside the page) | index.html:209,239-241 |
| hover | Citation hover text (a.cite) | HT-3 | n/a | a.cite: no focus path to dismiss from (HT-1) | index.html:209,239-241 |
| hover | Citation hover text (a.cite) | HT-4 | n/a | a.cite: nothing shown in the page on hover (native title="product-design-context on GitH": drawn by the browser on a mouse rest only, outside the page) | index.html:209,239-241 |
| hover | Citation hover text (a.cite) | HT-5 | pass | a.cite: the title text is the accessible description | index.html:209,239-241 |
| hover | Citation hover text (a.cite) | HT-6 | n/a | a.cite: nothing shown in the page on hover (native title="product-design-context on GitH": drawn by the browser on a mouse rest only, outside the page) | index.html:209,239-241 |
| hover | Citation hover text (a.cite) | HT-7 | n/a | native title= text: drawn by the browser outside the page, never in it | index.html:209,239-241 |
| hover | Citation hover text (a.cite) | HT-8 | n/a | native title= text: drawn by the browser outside the page, never in it | index.html:209,239-241 |
| hover | Citation hover text (a.cite) | HT-9 | n/a | native title= text: drawn by the browser outside the page, never in it | index.html:209,239-241 |
| feedback | Email copy status (role=status) | FB-1 | pass | "hello@philmcclelland.com copied" in span.mail-ok.is-on[role=status] "hello@philmcclelland.com copie" (present before) | index.html:167,277; site.js:199-215; site.css:361-364 |
| feedback | Email copy status (role=status) | FB-2 | pass | visible on top true; in view true | index.html:167,277; site.js:199-215; site.css:361-364 |
| feedback | Email copy status (role=status) | FB-4 | pass | focus a.mail-a[role=button] "Copy email address" → a.mail-a[role=button] "Copy email address" | index.html:167,277; site.js:199-215; site.css:361-364 |
| feedback | Email copy status (role=status) | FB-7 | pass | reduced motion: 51 frames: box moved 0 px, resized 0 px; opacity 0.11104 → 1 | index.html:167,277; site.js:199-215; site.css:361-364 |
| feedback | Email copy status (role=status) | FB-8 | pass | the result is in words ("hello@philmcclelland.com copied"; the failure reads "Couldn't copy"), not a colour | index.html:167,277; site.js:199-215; site.css:361-364 |
| feedback | Toasts and inline confirms | FB-3 | n/a | no toasts with actions and no destructive actions on the portfolio |  |
| feedback | Toasts and inline confirms | FB-5 | n/a | no toasts with actions and no destructive actions on the portfolio |  |
| feedback | Toasts and inline confirms | FB-6 | n/a | no toasts with actions and no destructive actions on the portfolio |  |
| feedback | Toasts and inline confirms | IC-1 | n/a | no toasts with actions and no destructive actions on the portfolio |  |
| feedback | Toasts and inline confirms | IC-2 | n/a | no toasts with actions and no destructive actions on the portfolio |  |
| feedback | Toasts and inline confirms | IC-3 | n/a | no toasts with actions and no destructive actions on the portfolio |  |
| feedback | Toasts and inline confirms | IC-4 | n/a | no toasts with actions and no destructive actions on the portfolio |  |
| feedback | Toasts and inline confirms | IC-5 | n/a | no toasts with actions and no destructive actions on the portfolio |  |

## snowlands: per instance

| Component | Instance | Outcome | Result | Observed | Source |
|---|---|---|---|---|---|
| feedback | Inline confirm | IC-1 | n/a | Snowlands confirms removals with Undo toasts and asks with modal confirms (modals.openConfirmModal: Replace wishlist, Delete tag); it has no inline confirm |  |
| feedback | Inline confirm | IC-2 | n/a | Snowlands confirms removals with Undo toasts and asks with modal confirms (modals.openConfirmModal: Replace wishlist, Delete tag); it has no inline confirm |  |
| feedback | Inline confirm | IC-3 | n/a | Snowlands confirms removals with Undo toasts and asks with modal confirms (modals.openConfirmModal: Replace wishlist, Delete tag); it has no inline confirm |  |
| feedback | Inline confirm | IC-4 | n/a | Snowlands confirms removals with Undo toasts and asks with modal confirms (modals.openConfirmModal: Replace wishlist, Delete tag); it has no inline confirm |  |
| feedback | Inline confirm | IC-5 | n/a | Snowlands confirms removals with Undo toasts and asks with modal confirms (modals.openConfirmModal: Replace wishlist, Delete tag); it has no inline confirm |  |
| feedback | Toast motion and colour | FB-7 | n/a | not measured yet: FB-7 needs each toast fired again under reduced motion (a runner gap); FB-8 is checked by hand (the runner sees one state at a time) |  |
| feedback | Toast motion and colour | FB-8 | n/a | not measured yet: FB-7 needs each toast fired again under reduced motion (a runner gap); FB-8 is checked by hand (the runner sees one state at a time) |  |
| interactive | Wishlist page (/) | IE-1 | **fail** | wishlist: 57 non-native clickables (19 tr, 19 span[role=button], 19 div), 38 not in Tab order (19 tr, 19 div): tr.hover:bg-muted/50.data-[state=selected]:bg-muted.border-b (react onClick); div#mantine-s6p9y6gd7-target "Staples" (react onClick); tr.hover:bg-muted/50.data-[state=selected]:bg-muted.border-b (react onClick); composite widget by keyboard: no row of a grid is in the Tab order | pages/ShoppingPage.tsx, components/shopping/* |
| interactive | Wishlist page (/) | IE-2 | **fail** | wishlist: 38/57 have no key handler (19 tr, 19 div): tr.hover:bg-muted/50.data-[state=selected]:bg-muted.border-b (react onClick); div#mantine-s6p9y6gd7-target "Staples" (react onClick); tr.hover:bg-muted/50.data-[state=selected]:bg-muted.border-b (react onClick) | pages/ShoppingPage.tsx, components/shopping/* |
| interactive | Wishlist page (/) | IE-5 | **fail** | wishlist: 38/57 have no role (19 tr, 19 div): tr.hover:bg-muted/50.data-[state=selected]:bg-muted.border-b (react onClick); div#mantine-s6p9y6gd7-target "Staples" (react onClick); tr.hover:bg-muted/50.data-[state=selected]:bg-muted.border-b (react onClick) | pages/ShoppingPage.tsx, components/shopping/* |
| interactive | Wishlist page (/) | IE-7 | pass | wishlist, forced colours: 0/20 Tab stops with no visible focus change | components/Layout.tsx, shopping/* |
| interactive | Wishlist page (/) | IE-8 | pass | wishlist at 320×256: page has no sideways scroll; 0/13 controls cut off at an edge | components/Layout.tsx, shopping/* |
| interactive | Wishlist page (/) | IE-9 | n/a | wishlist: no links in running text | components/Layout.tsx, shopping/* |
| interactive | Wishlist page (/) | IE-3 | **fail** | wishlist: 45 Tab stops, 1 unnamed (a.mantine-focus-auto.m_849cf0da.m_b6d8b162) | components/Layout.tsx, shopping/* |
| interactive | Wishlist page (/) | IE-4 | pass | wishlist: 0/45 stops with no visible focus change | components/Layout.tsx, shopping/* |
| interactive | Wishlist page (/) | IE-6 | **fail** | wishlist: 23 targets under 24×24 (size only; the spacing exception is not measured) (button.icon-col-header 20×16; button.icon-col-header 20×16; button.icon-col-header 20×16) | components/Layout.tsx, shopping/* |
| hover | title= tooltips (wishlist) | HT-2 | **fail** | 188 visible elements carry native title= text they don't show (104 distinct titles, digits folded): "Sort by starred", "Sort by alerts", "Sort by ordered", "Sort by owned count", "Owned" | shopping/column-headers.tsx:19,40; cells/star-cell.tsx:49; cells/alert-cell.tsx:79 |
| hover | Row "Card actions" (shown on row hover) | HT-1 | pass | opacity at rest 0, on row hover 1, on keyboard focus 1 (index.css:663-670 has :focus-within) | shopping/cells/card-name-cell.tsx:236; index.css:663-670 |
| hover | Row "Card actions" (shown on row hover) | HT-2 | pass | phone layout (390 px, touch): More actions visible true | shopping/cells/card-name-cell.tsx:236; index.css:663-670 |
| overlay | Row actions menu (Mantine Menu) | POP-1 | pass | Card actions: trigger <button> aria-expanded false → true, aria-haspopup menu, aria-controls resolves | shopping/cells/card-name-cell.tsx:236 |
| overlay | Row actions menu (Mantine Menu) | POP-2 | pass | Card actions: content role "menu" name "Card actions", 5 menuitems, 5 buttons/links | shopping/cells/card-name-cell.tsx:236 |
| overlay | Row actions menu (Mantine Menu) | POP-3 | pass | Card actions: opened by Enter/Space; focus on div | shopping/cells/card-name-cell.tsx:236 |
| overlay | Row actions menu (Mantine Menu) | POP-4 | pass | Card actions: arrows/Home/End visited 3 distinct items; last focus button.mantine-focus-auto.m_99ac2aa1.mantine-Menu-item[role=menuitem] "Refresh prices" | shopping/cells/card-name-cell.tsx:236 |
| overlay | Row actions menu (Mantine Menu) | POP-5 | pass | Card actions: closed after Escape; focus on button#mantine-p74q4ray9-target.mantine-focus-auto.mantine-active.row-action-idle "Card actions" | shopping/cells/card-name-cell.tsx:236 |
| overlay | Row actions menu (Mantine Menu) | POP-6 | pass | Card actions: closed on an outside click | shopping/cells/card-name-cell.tsx:236 |
| overlay | Row actions menu (Mantine Menu) | POP-8 | pass | Card actions, reduced motion: 37 frames: box moved 0 px, resized 0 px; opacity 1 → 1 | shopping/cells/card-name-cell.tsx:236 |
| overlay | Row actions menu (Mantine Menu) | POP-9 | pass | Card actions, forced colours: edge border; focused item button.mantine-focus-auto.m_99ac2aa1.man marked | shopping/cells/card-name-cell.tsx:236 |
| overlay | Row actions menu (Mantine Menu) | POP-7 | n/a | Card actions: no harmless item to activate with stub data | shopping/cells/card-name-cell.tsx:236 |
| overlay | Account menu (Mantine Menu) | POP-1 | pass | Account menu: trigger <button> aria-expanded false → true, aria-haspopup menu, aria-controls resolves | components/UserMenu.tsx:38 |
| overlay | Account menu (Mantine Menu) | POP-2 | pass | Account menu: content role "menu" name "Account menu", 4 menuitems, 4 buttons/links | components/UserMenu.tsx:38 |
| overlay | Account menu (Mantine Menu) | POP-3 | pass | Account menu: opened by Enter/Space; focus on div | components/UserMenu.tsx:38 |
| overlay | Account menu (Mantine Menu) | POP-4 | pass | Account menu: arrows/Home/End visited 3 distinct items; last focus a.mantine-focus-auto.m_99ac2aa1.mantine-Menu-item[role=menuitem] "Settings" | components/UserMenu.tsx:38 |
| overlay | Account menu (Mantine Menu) | POP-5 | pass | Account menu: closed after Escape; focus on button#mantine-s2f9xm2rx-target.mantine-focus-auto.m_87cf2631.mantine-UnstyledButton-root "Account menu" | components/UserMenu.tsx:38 |
| overlay | Account menu (Mantine Menu) | POP-6 | pass | Account menu: closed on an outside click | components/UserMenu.tsx:38 |
| overlay | Account menu (Mantine Menu) | POP-8 | pass | Account menu, reduced motion: 40 frames: box moved 0 px, resized 0 px; opacity 1 → 1 | components/UserMenu.tsx:38 |
| overlay | Account menu (Mantine Menu) | POP-9 | pass | Account menu, forced colours: edge border; focused item a.mantine-focus-auto.m_99ac2aa1.mantine- marked | components/UserMenu.tsx:38 |
| overlay | Account menu (Mantine Menu) | POP-7 | n/a | Account menu: no harmless item to activate with stub data | components/UserMenu.tsx:38 |
| overlay | Store filter (Mantine Popover) | POP-1 | pass | Store filter: trigger <button> aria-expanded false → true, aria-haspopup dialog, aria-controls resolves | shopping/filters/StoreFilterPopover.tsx:115 |
| overlay | Store filter (Mantine Popover) | POP-2 | pass | Store filter: content role "dialog" name "All stores", 0 menuitems, 0 buttons/links | shopping/filters/StoreFilterPopover.tsx:115 |
| overlay | Store filter (Mantine Popover) | POP-3 | **fail** | Store filter: opened by Enter/Space; focus on button#mantine-gkbx4sfgq-target.mantine-focus-auto.mantine-active.m_77c9d27d "All stores" | shopping/filters/StoreFilterPopover.tsx:115 |
| overlay | Store filter (Mantine Popover) | POP-4 | n/a | Store filter: not a menu | shopping/filters/StoreFilterPopover.tsx:115 |
| overlay | Store filter (Mantine Popover) | POP-5 | **fail** | Store filter: still open after Escape; focus on button#mantine-gkbx4sfgq-target.mantine-focus-auto.mantine-active.m_77c9d27d "All stores" | shopping/filters/StoreFilterPopover.tsx:115 |
| overlay | Store filter (Mantine Popover) | POP-6 | pass | Store filter: closed on an outside click | shopping/filters/StoreFilterPopover.tsx:115 |
| overlay | Store filter (Mantine Popover) | POP-8 | pass | Store filter, reduced motion: 34 frames: box moved 0 px, resized 0 px; opacity 1 → 1 | shopping/filters/StoreFilterPopover.tsx:115 |
| overlay | Store filter (Mantine Popover) | POP-9 | pass | Store filter, forced colours: edge border | shopping/filters/StoreFilterPopover.tsx:115 |
| overlay | Store filter (Mantine Popover) | POP-7 | n/a | Store filter: no harmless item to activate with stub data | shopping/filters/StoreFilterPopover.tsx:115 |
| hover | Store header Tooltip (Mantine) | HT-1 | **fail** | "Tabletop Giant" shows on hover; on keyboard focus: not shown (Mantine Tooltip events default focus:false) | shopping/headers/store-header.tsx:78 |
| hover | Store header Tooltip (Mantine) | HT-2 | **fail** | on a touch tap (1280 px, coarse pointer): not shown | shopping/headers/store-header.tsx:78 |
| hover | Store header Tooltip (Mantine) | HT-3 | pass | Escape hid it | shopping/headers/store-header.tsx:78 |
| hover | Store header Tooltip (Mantine) | HT-4 | **fail** | pointer moved onto the tooltip: disappeared (plain label repeating a truncated name) | shopping/headers/store-header.tsx:78 |
| hover | Store header Tooltip (Mantine) | HT-5 | pass | trigger aria-describedby while open → "Tabletop Giant" | shopping/headers/store-header.tsx:78 |
| hover | Store header Tooltip (Mantine) | HT-6 | pass | still shown after 3 s of hover: true | shopping/headers/store-header.tsx:78 |
| hover | Store header Tooltip (Mantine) | HT-7 | pass | store header Tooltip, reduced motion: 39 frames: box moved 0 px, resized 0 px; opacity 1 → 1 | shopping/headers/store-header.tsx:78 |
| hover | Store header Tooltip (Mantine) | HT-8 | **fail** | store header Tooltip, forced colours: edge none; text rgb(0, 0, 0) on rgb(255, 255, 255) | shopping/headers/store-header.tsx:78 |
| hover | Store header Tooltip (Mantine) | HT-9 | n/a | store header Tooltip: nothing shown at 320 px | shopping/headers/store-header.tsx:78 |
| interactive | CardNameLink (/bargains) | IE-1 | pass | "Fierce Guardianship": role=button, tabIndex 0 | common/CardNameLink.tsx:43-53; shopping/cells/card-info-sheet.tsx:21 |
| interactive | CardNameLink (/bargains) | IE-2 | **fail** | click opens CardInfoPopup: true; Enter: false; Space: false | common/CardNameLink.tsx:43-53; shopping/cells/card-info-sheet.tsx:21 |
| interactive | CardNameLink (/bargains) | IE-5 | pass | role button; it opens a dialog in place, so button is right | common/CardNameLink.tsx:43-53; shopping/cells/card-info-sheet.tsx:21 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-1 | **fail** | CardInfoPopup: role "dialog", name "" | common/CardInfoPopup.tsx:238 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-2 | pass | CardInfoPopup: modal=true; 0/41 outside nodes inert/aria-hidden; behind-point hits: scrim div.mantine-Modal-overlay.m_9814e45f.mantine-Overlay-root, scrim div.mantine-Modal-overlay.m_9814e45f.mantine-Overlay-root, scrim div.mantine-Modal-overlay.m_9814e45f.mantine-Overlay-root | common/CardInfoPopup.tsx:238 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-3 | pass | CardInfoPopup: focus after open on button.mantine-focus-auto.mantine-active.m_220c80f2 | common/CardInfoPopup.tsx:238 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-13 | pass | CardInfoPopup: nothing outside it paints over its box (dialog outside the top layer: paint order by z-index) | common/CardInfoPopup.tsx:238 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-4 | pass | CardInfoPopup: 25 Tab + 25 Shift+Tab stayed inside | common/CardInfoPopup.tsx:238 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-8 | n/a | CardInfoPopup: page doesn't scroll at this size | common/CardInfoPopup.tsx:238 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-9 | **fail** | CardInfoPopup: no named close control found | common/CardInfoPopup.tsx:238 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-5 | pass | CardInfoPopup: closed after Escape | common/CardInfoPopup.tsx:238 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-7 | pass | CardInfoPopup: focus after Escape on span.font-medium.text-sm.text-foreground[role=button] "Fierce Guardianship" (opened from span.font-medium.text-sm.text-foreground[role=button] "Fierce Guardianship") | common/CardInfoPopup.tsx:238 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-6 | pass | CardInfoPopup: closed on a click at 6,6 | common/CardInfoPopup.tsx:238 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-10 | **fail** | CardInfoPopup, reduced motion: opening 53 frames: box moved 0 px, resized 0 px; opacity 1 → 1; closing 9 frames: box moved 36 px, resized 72 px; opacity 1 → 0; animates transform | common/CardInfoPopup.tsx:238 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-11 | pass | CardInfoPopup, forced colours: edge border; close control none (DLG-9) | common/CardInfoPopup.tsx:238 |
| overlay | CardInfoPopup (Mantine Modal) | DLG-12 | n/a | CardInfoPopup: did not open at 320×256 | common/CardInfoPopup.tsx:238 |
| interactive | Bargains page (/bargains) | IE-1 | **fail** | bargains: 22 non-native clickables (11 tr, 11 span), 22 not in Tab order (11 tr, 11 span): tr.hover:bg-muted/50.data-[state=selected]:bg-muted.border-b (react onClick); span "Fierce Guardianship" (react onClick); tr.hover:bg-muted/50.data-[state=selected]:bg-muted.border-b (react onClick); composite widget by keyboard: no row of a grid is in the Tab order | pages/BargainHunterPage.tsx |
| interactive | Bargains page (/bargains) | IE-2 | **fail** | bargains: 22/22 have no key handler (11 tr, 11 span): tr.hover:bg-muted/50.data-[state=selected]:bg-muted.border-b (react onClick); span "Fierce Guardianship" (react onClick); tr.hover:bg-muted/50.data-[state=selected]:bg-muted.border-b (react onClick) | pages/BargainHunterPage.tsx |
| interactive | Bargains page (/bargains) | IE-5 | **fail** | bargains: 22/22 have no role (11 tr, 11 span): tr.hover:bg-muted/50.data-[state=selected]:bg-muted.border-b (react onClick); span "Fierce Guardianship" (react onClick); tr.hover:bg-muted/50.data-[state=selected]:bg-muted.border-b (react onClick) | pages/BargainHunterPage.tsx |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-1 | pass | Keyboard shortcuts: role "dialog", name "Keyboard shortcuts" | components/ui/KeyboardHelpModal.tsx:66-130 |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-2 | pass | Keyboard shortcuts: modal=true; 0/101 outside nodes inert/aria-hidden; behind-point hits: scrim div.mantine-Modal-overlay.m_9814e45f.mantine-Overlay-root, scrim div.mantine-Modal-overlay.m_9814e45f.mantine-Overlay-root, scrim div.mantine-Modal-overlay.m_9814e45f.mantine-Overlay-root | components/ui/KeyboardHelpModal.tsx:66-130 |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-3 | pass | Keyboard shortcuts: focus after open on button.mantine-focus-auto.mantine-active.m_220c80f2 | components/ui/KeyboardHelpModal.tsx:66-130 |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-13 | pass | Keyboard shortcuts: nothing outside it paints over its box (dialog outside the top layer: paint order by z-index) | components/ui/KeyboardHelpModal.tsx:66-130 |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-4 | pass | Keyboard shortcuts: 25 Tab + 25 Shift+Tab stayed inside | components/ui/KeyboardHelpModal.tsx:66-130 |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-8 | n/a | Keyboard shortcuts: page doesn't scroll at this size | components/ui/KeyboardHelpModal.tsx:66-130 |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-9 | **fail** | Keyboard shortcuts: no named close control found | components/ui/KeyboardHelpModal.tsx:66-130 |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-5 | pass | Keyboard shortcuts: closed after Escape | components/ui/KeyboardHelpModal.tsx:66-130 |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-7 | pass | Keyboard shortcuts: focus after Escape on body (opened from body); opened by a shortcut with focus on <body>, so this pass says little | components/ui/KeyboardHelpModal.tsx:66-130 |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-6 | pass | Keyboard shortcuts: closed on a click at 6,6 | components/ui/KeyboardHelpModal.tsx:66-130 |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-10 | **fail** | Keyboard shortcuts, reduced motion: opening 52 frames: box moved 0 px, resized 0 px; opacity 1 → 1; closing 9 frames: box moved 45 px, resized 72 px; opacity 1 → 0; animates transform | components/ui/KeyboardHelpModal.tsx:66-130 |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-11 | pass | Keyboard shortcuts, forced colours: edge border; close control none (DLG-9) | components/ui/KeyboardHelpModal.tsx:66-130 |
| overlay | KeyboardHelpModal (Mantine Modal) | DLG-12 | n/a | Keyboard shortcuts: did not open at 320×256 | components/ui/KeyboardHelpModal.tsx:66-130 |
| interactive | CommandPalette result rows | IE-1 | **fail** | command palette: 19 non-native clickables (19 div), 19 not in Tab order (19 div): div "Atraxa Superfriendscommander" (react onClick); div "Urza cEDHcommander" (react onClick); div "Kogla and Yidaro: Two Dinosaur" (react onClick); composite widget by keyboard: focus is not on a combobox | components/CommandPalette.tsx:332-357 |
| interactive | CommandPalette result rows | IE-2 | **fail** | command palette: 19/19 have no key handler (19 div): div "Atraxa Superfriendscommander" (react onClick); div "Urza cEDHcommander" (react onClick); div "Kogla and Yidaro: Two Dinosaur" (react onClick) | components/CommandPalette.tsx:332-357 |
| interactive | CommandPalette result rows | IE-5 | **fail** | command palette: 19/19 have no role (19 div): div "Atraxa Superfriendscommander" (react onClick); div "Urza cEDHcommander" (react onClick); div "Kogla and Yidaro: Two Dinosaur" (react onClick) | components/CommandPalette.tsx:332-357 |
| overlay | CommandPalette (Mantine Modal) | DLG-1 | **fail** | Command palette: role "dialog", name ""; its input: aria-label null, role null, aria-activedescendant null | components/CommandPalette.tsx:191 |
| overlay | CommandPalette (Mantine Modal) | DLG-2 | pass | Command palette: modal=true; 0/29 outside nodes inert/aria-hidden; behind-point hits: scrim div.mantine-Modal-overlay.m_9814e45f.mantine-Overlay-root, scrim div.mantine-Modal-overlay.m_9814e45f.mantine-Overlay-root, scrim div.mantine-Modal-overlay.m_9814e45f.mantine-Overlay-root | components/CommandPalette.tsx:191 |
| overlay | CommandPalette (Mantine Modal) | DLG-3 | pass | Command palette: focus after open on input#mantine-5tiuewsvf.m_8fb7ebe7.mantine-Input-input.mantine-TextInput-input | components/CommandPalette.tsx:191 |
| overlay | CommandPalette (Mantine Modal) | DLG-13 | pass | Command palette: nothing outside it paints over its box (dialog outside the top layer: paint order by z-index) | components/CommandPalette.tsx:191 |
| overlay | CommandPalette (Mantine Modal) | DLG-4 | pass | Command palette: 25 Tab + 25 Shift+Tab stayed inside | components/CommandPalette.tsx:191 |
| overlay | CommandPalette (Mantine Modal) | DLG-8 | n/a | Command palette: page doesn't scroll at this size | components/CommandPalette.tsx:191 |
| overlay | CommandPalette (Mantine Modal) | DLG-9 | **fail** | Command palette: no named close control found | components/CommandPalette.tsx:191 |
| overlay | CommandPalette (Mantine Modal) | DLG-5 | pass | Command palette: closed after Escape | components/CommandPalette.tsx:191 |
| overlay | CommandPalette (Mantine Modal) | DLG-7 | pass | Command palette: focus after Escape on body (opened from body); opened by a shortcut with focus on <body>, so this pass says little | components/CommandPalette.tsx:191 |
| overlay | CommandPalette (Mantine Modal) | DLG-6 | pass | Command palette: closed on a click at 6,6 | components/CommandPalette.tsx:191 |
| overlay | CommandPalette (Mantine Modal) | DLG-10 | **fail** | Command palette, reduced motion: opening 56 frames: box moved 0 px, resized 0 px; opacity 1 → 1; closing 7 frames: box moved 35 px, resized 62 px; opacity 1 → 0; animates transform | components/CommandPalette.tsx:191 |
| overlay | CommandPalette (Mantine Modal) | DLG-11 | pass | Command palette, forced colours: edge border; close control none (DLG-9) | components/CommandPalette.tsx:191 |
| overlay | CommandPalette (Mantine Modal) | DLG-12 | pass | Command palette at 320×256: box 16,13,288,230; 0 text elements out of reach; close control none | components/CommandPalette.tsx:191 |
| interactive | League page (/league) | IE-1 | **fail** | league: 43 non-native clickables (30 div, 5 div[role=button], 4 span, 4 img), 38 not in Tab order (30 div, 4 span, 4 img): div._playerAvatar_bqg2p_37._seatLoser_bqg2p_70 "R" (react onClick); div._playerAvatar_bqg2p_37._seatLoser_bqg2p_70 "M" (react onClick); div._playerAvatar_bqg2p_37._seatWinner_bqg2p_62 "B" (react onClick) | pages/LeaguePage.tsx:147 (StandingRow), :180 (Back) |
| interactive | League page (/league) | IE-2 | **fail** | league: 9/43 have no key handler (5 div, 4 span): span (react onClick); span (react onClick); span (react onClick) | pages/LeaguePage.tsx:147 (StandingRow), :180 (Back) |
| interactive | League page (/league) | IE-5 | **fail** | league: 38/43 have no role (30 div, 4 span, 4 img): div._playerAvatar_bqg2p_37._seatLoser_bqg2p_70 "R" (react onClick); div._playerAvatar_bqg2p_37._seatLoser_bqg2p_70 "M" (react onClick); div._playerAvatar_bqg2p_37._seatWinner_bqg2p_62 "B" (react onClick) | pages/LeaguePage.tsx:147 (StandingRow), :180 (Back) |
| overlay | Undo toast from the shortcuts modal | TL-1 | **fail** | on top true (nothing outside it paints over its box); Undo clicked true, row back true, modal stayed open; Undo reached by Tab false (Mantine traps Tab in the modal) | hooks/useWishlistApi.ts:138-238; common/UndoMessage.tsx; App.tsx:88 |
| feedback | Mantine Notifications (Undo toast) | FB-1 | **fail** | text in div#remove-arcane signet.m_5ed0edd0.mantine-Notifications-notification.m_a513464[role=alert] "Removed Arcane SignetUndo" (role=alert born with the message; the container has no live region) | App.tsx:88; common/UndoMessage.tsx:9-15 |
| feedback | Mantine Notifications (Undo toast) | FB-2 | pass | topmost at its centre true; in view true | App.tsx:88; common/UndoMessage.tsx:9-15 |
| overlay | Undo toast after its modal closes | TL-2 | pass | modal closed true; Undo clicked true; "Rhystic Study" back true | hooks/useWishlistApi.ts |
| feedback | Mantine Notifications (Undo toast) | FB-3 | **fail** | Undo is a named button: button.mantine-focus-auto.mantine-active.m_77c9d27d "Undo" (tabIndex 0, not hidden); Tab from the top of the page didn't reach it in 400 presses before the toast's 5 s ran out | hooks/useWishlistApi.ts:138-238 |
| feedback | Mantine Notifications (Undo toast) | FB-4 | pass | focus before body, after body | hooks/useWishlistApi.ts:138-238 |
| feedback | Mantine Notifications (Undo toast) | FB-5 | **fail** | autoClose 5000; with the pointer on it for 6.5 s it went (useWishlistApi.ts:190 runs its own 5 s timer that hides the toast and commits, so hover cannot pause it) | hooks/useWishlistApi.ts:138-238 |
| feedback | Mantine Notifications (Undo toast) | FB-6 | **fail** | withCloseButton: false; no close control, and Escape doesn't reach it | hooks/useWishlistApi.ts:138-238 |
| overlay | Toast region | TL-6 | n/a | Mantine's Notifications container never moves | App.tsx:88 |
| overlay | Flights | TL-3 | n/a | Snowlands has no element flown across the page over a dialog |  |
| overlay | Toast over CardInfoPopup (zIndex 1000) | TL-1 | **fail** | toast on top false; topmost at its centre: PAINTED OVER by div.mantine-Modal-overlay.m_9814e45f.mantine-Overlay-root (fired via the app's @mantine/notifications instance) | common/CardInfoPopup.tsx:238 (zIndex 1000) vs Notifications z 400 |
| overlay | Toast fired while the shortcuts modal opens | TL-5 | pass | on top true; a click on the toast kept the modal (no action on this toast) | KeyboardHelpModal.tsx; App.tsx:88 |
| overlay | Select "Condition" in PreferencesModal | TL-4 | pass | 6 options, portalled outside the modal; last option topmost true; chose "Damaged (D)" → value "Damaged (D)"; modal stayed open | components/PreferencesModal.tsx:360 |
| overlay | Select "Condition" in PreferencesModal | TL-7 | pass | dropdown open true; Escape 1: dropdown closed, modal open; Escape 2: modal closed | components/PreferencesModal.tsx:360 |

## bookshelf: per instance

| Component | Instance | Outcome | Result | Observed | Source |
|---|---|---|---|---|---|
| hover | Hover reveals (CSS) | HT-3 | n/a | Bookshelf has no tooltip component: its hover content is title= (HT-2) and CSS reveals of controls that stay while hovered; nothing to dismiss, hover onto, or describe |  |
| hover | Hover reveals (CSS) | HT-4 | n/a | Bookshelf has no tooltip component: its hover content is title= (HT-2) and CSS reveals of controls that stay while hovered; nothing to dismiss, hover onto, or describe |  |
| hover | Hover reveals (CSS) | HT-5 | n/a | Bookshelf has no tooltip component: its hover content is title= (HT-2) and CSS reveals of controls that stay while hovered; nothing to dismiss, hover onto, or describe |  |
| hover | Hover reveals (CSS) | HT-6 | n/a | Bookshelf has no tooltip component: its hover content is title= (HT-2) and CSS reveals of controls that stay while hovered; nothing to dismiss, hover onto, or describe |  |
| hover | Hover reveals (CSS) | HT-7 | n/a | Bookshelf has no tooltip component: its hover content is title= (HT-2) and CSS reveals of controls that stay while hovered; nothing to dismiss, hover onto, or describe |  |
| hover | Hover reveals (CSS) | HT-8 | n/a | Bookshelf has no tooltip component: its hover content is title= (HT-2) and CSS reveals of controls that stay while hovered; nothing to dismiss, hover onto, or describe |  |
| hover | Hover reveals (CSS) | HT-9 | n/a | Bookshelf has no tooltip component: its hover content is title= (HT-2) and CSS reveals of controls that stay while hovered; nothing to dismiss, hover onto, or describe |  |
| feedback | Toast motion and colour | FB-7 | n/a | not measured yet: FB-7 needs each toast fired again under reduced motion (a runner gap); FB-8 is checked by hand (the runner sees one state at a time) |  |
| feedback | Toast motion and colour | FB-8 | n/a | not measured yet: FB-7 needs each toast fired again under reduced motion (a runner gap); FB-8 is checked by hand (the runner sees one state at a time) |  |
| interactive | Library page (/) | IE-1 | pass | library: no non-native element with a click handler | pages/Library.svelte, components/BookCard.svelte |
| interactive | Library page (/) | IE-2 | pass | library: no non-native element with a click handler | pages/Library.svelte, components/BookCard.svelte |
| interactive | Library page (/) | IE-5 | pass | library: no non-native element with a click handler | pages/Library.svelte, components/BookCard.svelte |
| interactive | Library page (/) | IE-7 | pass | library, forced colours: 0/20 Tab stops with no visible focus change | pages/Library.svelte |
| interactive | Library page (/) | IE-8 | pass | library at 320×256: page has no sideways scroll; 0/118 controls cut off at an edge | pages/Library.svelte |
| interactive | Library page (/) | IE-9 | n/a | library: no links in running text | pages/Library.svelte |
| interactive | Library page (/) | IE-3 | pass | library: 45 Tab stops, 0 unnamed | pages/Library.svelte |
| interactive | Library page (/) | IE-4 | pass | library: 0/45 stops with no visible focus change | pages/Library.svelte |
| interactive | Library page (/) | IE-6 | **fail** | library: 8 targets under 24×24 (size only; the spacing exception is not measured) (button.inline-flex.items-center.justify- 44×16; button.inline-flex.items-center.justify- 22×24; button.block.text-left.text-sm "Anna Kar 98×19) | pages/Library.svelte |
| hover | title= tooltips (library) | HT-2 | **fail** | 5 visible elements carry native title= text they don't show (5 distinct titles, digits folded): "Open Middlemarch: A Study of Provincial ", "Open Anna Karenina", "Open The Woman in White", "Open Twenty Thousand Leagues Under the S", "Open Kim" | StatusDot.svelte:23,33; CurrentlyReading.svelte:141,160,167 |
| hover | BookCard action slip | HT-1 | pass | "Read The Count of Monte Cristo": on top at rest false, on card hover true, on keyboard focus true | components/BookCard.svelte:167-198 |
| hover | BookCard action slip | HT-2 | pass | hidden on touch (not shown, sm:pointer-fine only); the same actions are in the book dialog a tap away | components/BookCard.svelte:167-198 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-1 | pass | book dialog: role "dialog", name "The Count of Monte Cristo" | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-2 | pass | book dialog: modal=true; 0/2 outside nodes inert/aria-hidden; behind-point hits: scrim div#bits-c6.fixed.inset-0.z-overlay, scrim div#bits-c6.fixed.inset-0.z-overlay, scrim div#bits-c6.fixed.inset-0.z-overlay | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-3 | pass | book dialog: focus after open on button.text-sm.text-muted.mt-0.5 "Alexandre Dumas" | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-13 | pass | book dialog: nothing outside it paints over its box (dialog outside the top layer: paint order by z-index) | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-4 | pass | book dialog: 25 Tab + 25 Shift+Tab stayed inside | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-8 | pass | book dialog: page scrollY 200 → 200 on wheel behind the dialog (html/body overflow visible/hidden) | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-9 | pass | book dialog: close control button.inline-flex.items-center.justify-center "Close" | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-5 | pass | book dialog: closed after Escape | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-7 | **fail** | book dialog: focus after Escape on body (opened from button.absolute.inset-0.w-full "Open The Count of Monte Cristo") | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-6 | pass | book dialog: closed on a click at 6,6 | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-10 | pass | book dialog, reduced motion: opening 60 frames: box moved 0 px, resized 0 px; opacity 1 → 1; closing never shown | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-11 | pass | book dialog, forced colours: edge border; close control visible | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| overlay | Book dialog (BookDetailModal on ui/Dialog) | DLG-12 | pass | book dialog at 320×256: box 0,20,320,236; 0 text elements out of reach; close control in view | components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40 |
| interactive | Book dialog controls | IE-7 | pass | book dialog, forced colours: 0/7 Tab stops with no visible focus change | components/BookDetailModal.svelte |
| interactive | Book dialog controls | IE-8 | pass | book dialog at 320×256: page has no sideways scroll; 0/123 controls cut off at an edge | components/BookDetailModal.svelte |
| interactive | Book dialog controls | IE-9 | n/a | book dialog: no links in running text | components/BookDetailModal.svelte |
| interactive | Book dialog controls | IE-3 | pass | book dialog: 7 Tab stops, 0 unnamed | components/BookDetailModal.svelte |
| interactive | Book dialog controls | IE-4 | pass | book dialog: 0/7 stops with no visible focus change | components/BookDetailModal.svelte |
| interactive | Book dialog controls | IE-6 | **fail** | book dialog: 2 targets under 24×24 (size only; the spacing exception is not measured) (input.text-xs.border-0.border-b[role=com 64×21; button.text-sm.text-muted.mt-0.5 "Alexan 114×20) | components/BookDetailModal.svelte |
| hover | title= tooltips (book dialog) | HT-2 | pass | 0 visible elements carry native title= text they don't show (0 distinct titles, digits folded) | BookDetailModal.svelte:310,329 |
| overlay | BookAdminMenu (ui/Popover) | POP-1 | pass | More actions: trigger <button> aria-expanded false → true, aria-haspopup dialog, aria-controls resolves | components/BookAdminMenu.svelte:175-291; ui/Popover.svelte:29-42 |
| overlay | BookAdminMenu (ui/Popover) | POP-2 | **fail** | More actions: content role "generic" name "", 0 menuitems, 6 buttons/links | components/BookAdminMenu.svelte:175-291; ui/Popover.svelte:29-42 |
| overlay | BookAdminMenu (ui/Popover) | POP-3 | pass | More actions: opened by Enter/Space; focus on button.block.w-full.text-left "Edit" | components/BookAdminMenu.svelte:175-291; ui/Popover.svelte:29-42 |
| overlay | BookAdminMenu (ui/Popover) | POP-4 | **fail** | More actions: arrows/Home/End visited 1 distinct items; last focus button.block.w-full.text-left "Edit" | components/BookAdminMenu.svelte:175-291; ui/Popover.svelte:29-42 |
| overlay | BookAdminMenu (ui/Popover) | POP-5 | pass | More actions: closed after Escape; focus on button#bits-c8.inline-flex.items-center.justify-center "More actions" | components/BookAdminMenu.svelte:175-291; ui/Popover.svelte:29-42 |
| overlay | BookAdminMenu (ui/Popover) | POP-6 | pass | More actions: closed on an outside click | components/BookAdminMenu.svelte:175-291; ui/Popover.svelte:29-42 |
| overlay | BookAdminMenu (ui/Popover) | POP-8 | **fail** | More actions, reduced motion: 49 frames: box moved 495 px, resized 512 px; opacity 1 → 1 | components/BookAdminMenu.svelte:175-291; ui/Popover.svelte:29-42 |
| overlay | BookAdminMenu (ui/Popover) | POP-9 | pass | More actions, forced colours: edge border; one item only | components/BookAdminMenu.svelte:175-291; ui/Popover.svelte:29-42 |
| overlay | BookAdminMenu (ui/Popover) | POP-7 | pass | More actions: "Edit" closed the menu; focus moved to input#edit-title.border-[1.5px].border-line-control.rounded-lg (Edit opens the form, so focus there is right) | components/BookAdminMenu.svelte:175-291; ui/Popover.svelte:29-42 |
| overlay | BookAdminMenu (ui/Popover) | TL-4 | pass | menu inside the book dialog: last item topmost at its centre true (button.block.w-full.text-left "Delete"); choosing "Populate metadata" kept the dialog | BookAdminMenu.svelte:175 |
| overlay | BookAdminMenu (ui/Popover) | TL-7 | pass | Escape 1: menu closed, dialog open; Escape 2: dialog closed | BookAdminMenu.svelte:175 |
| feedback | Delete confirm in BookAdminMenu | IC-1 | pass | no window.confirm/alert | components/BookAdminMenu.svelte:51-57, Delete |
| feedback | Delete confirm in BookAdminMenu | IC-2 | pass | after Delete the menu reads "Edit Add physical edition Populate metadata Find EPUB Upload EPUB Are " | components/BookAdminMenu.svelte:51-57, Delete |
| feedback | Delete confirm in BookAdminMenu | IC-3 | **fail** | focus after first activation on button.block.w-full.text-left "Edit" (not the confirm control); Escape closed the menu (backs out), focus on button#bits-c8.inline-flex.items-center.justify-center "More actions" | components/BookAdminMenu.svelte:51-57, Delete |
| feedback | Delete confirm in BookAdminMenu | IC-4 | **fail** | the confirm question is not in a live region and the focused control's name doesn't carry it | components/BookAdminMenu.svelte:51-57, Delete |
| feedback | Delete confirm in BookAdminMenu | IC-5 | pass | 0 write requests before confirming | components/BookAdminMenu.svelte:51-57, Delete |
| overlay | Download menu (ui/Popover) | POP-1 | pass | Download: trigger <button> aria-expanded false → true, aria-haspopup dialog, aria-controls resolves | components/BookDetailModal.svelte:453-491 (stub formats [] hides it; /api/books/3/formats routed to epub+pdf) |
| overlay | Download menu (ui/Popover) | POP-2 | **fail** | Download: content role "generic" name "", 0 menuitems, 2 buttons/links | components/BookDetailModal.svelte:453-491 (stub formats [] hides it; /api/books/3/formats routed to epub+pdf) |
| overlay | Download menu (ui/Popover) | POP-3 | pass | Download: opened by Enter/Space; focus on a.block.w-full.text-left "EPUB" | components/BookDetailModal.svelte:453-491 (stub formats [] hides it; /api/books/3/formats routed to epub+pdf) |
| overlay | Download menu (ui/Popover) | POP-4 | **fail** | Download: arrows/Home/End visited 1 distinct items; last focus a.block.w-full.text-left "EPUB" | components/BookDetailModal.svelte:453-491 (stub formats [] hides it; /api/books/3/formats routed to epub+pdf) |
| overlay | Download menu (ui/Popover) | POP-5 | pass | Download: closed after Escape; focus on button#bits-c10.inline-flex.items-center.justify-center "Download" | components/BookDetailModal.svelte:453-491 (stub formats [] hides it; /api/books/3/formats routed to epub+pdf) |
| overlay | Download menu (ui/Popover) | POP-6 | pass | Download: closed on an outside click | components/BookDetailModal.svelte:453-491 (stub formats [] hides it; /api/books/3/formats routed to epub+pdf) |
| overlay | Download menu (ui/Popover) | POP-8 | **fail** | Download, reduced motion: 48 frames: box moved 423 px, resized 480 px; opacity 1 → 1 | components/BookDetailModal.svelte:453-491 (stub formats [] hides it; /api/books/3/formats routed to epub+pdf) |
| overlay | Download menu (ui/Popover) | POP-9 | pass | Download, forced colours: edge border; one item only | components/BookDetailModal.svelte:453-491 (stub formats [] hides it; /api/books/3/formats routed to epub+pdf) |
| overlay | Download menu (ui/Popover) | POP-7 | n/a | Download: no harmless item to activate with stub data | components/BookDetailModal.svelte:453-491 (stub formats [] hides it; /api/books/3/formats routed to epub+pdf) |
| feedback | Toaster (error toast, role=alert) | FB-1 | **fail** | text in div.pointer-events-auto.bg-surface.text-ink[role=alert] "Send failed: stub refused", which was inserted with the message (no persistent region) | ui/Toaster.svelte:17-44; lib/toast.js |
| feedback | Toaster (error toast, role=alert) | FB-2 | pass | topmost at its centre: true (nothing outside it paints over its box); in view true | ui/Toaster.svelte:17-44; lib/toast.js |
| feedback | Toaster (error toast, role=alert) | FB-4 | pass | focus on the dialog's Close stayed on button.inline-flex.items-center.justify-center "Close" when a toast appeared (fired via /src/lib/toast.js). After the failed send itself focus fell to body: the Send button disables while sending | lib/toast.js |
| overlay | Error toast from the book dialog | TL-1 | pass | readable: on top true over the open dialog; no action on the toast; clicking its Dismiss kept the dialog | BookDetailModal.svelte:153 |
| feedback | Toaster (error toast, role=alert) | FB-3 | n/a | Bookshelf toasts carry no action (no Undo, by its toast-plus-inline-confirm decision); Dismiss is a close control | ui/Toaster.svelte |
| feedback | Toaster (error toast, role=alert) | FB-5 | n/a | no action toasts | ui/Toaster.svelte |
| feedback | Toaster (error toast, role=alert) | FB-6 | **fail** | Dismiss message did not remove the toast by pointer; by keyboard it is unreachable by Tab while the dialog holds focus | ui/Toaster.svelte |
| overlay | Toast fired while the book dialog opens | TL-5 | pass | on top true (nothing outside it paints over its box); Dismiss clickable true; dialog stayed open after the click. Fired via /src/lib/toast.js in the page | lib/toast.js; ui/Toaster.svelte |
| overlay | Undo | TL-2 | n/a | Bookshelf has no Undo toasts and its toaster never moves (ui/Toaster.svelte mounted once in App.svelte:181) | App.svelte:181 |
| overlay | Undo | TL-6 | n/a | Bookshelf has no Undo toasts and its toaster never moves (ui/Toaster.svelte mounted once in App.svelte:181) | App.svelte:181 |
| overlay | Cover flight (lib/coverFlight.js) | TL-3 | pass | clone painted on top in 3/3 paused samples while the dialog was open (clone in the z-index 60; 25%: 100% of it over the dialog's box, on top; 50%: 100% of it over the dialog's box, on top; 75%: 100% of it over the dialog's box, on top). Paint order, not hit testing: outside a native modal the clone is inert, and a hit test skips it | lib/coverFlight.js:61 |
| hover | Edit form: change-cover camera | HT-1 | **fail** | camera opacity at rest 0, on hover 1, on keyboard focus 0 | components/BookEditForm.svelte:207-229 |
| hover | Edit form: change-cover camera | HT-2 | **fail** | camera opacity on a touch phone 0 (the button still works on tap, but the cue that it changes the cover never shows) | components/BookEditForm.svelte:207-229 |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-1 | pass | filter sheet: role "dialog", name "Filters" | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-2 | pass | filter sheet: modal=true; 0/2 outside nodes inert/aria-hidden; behind-point hits: scrim div#bits-c4.fixed.inset-0.z-bar | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-3 | pass | filter sheet: focus after open on button#bits-c7.text-muted.hover:text-body.p-1 "Close" | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-13 | pass | filter sheet: nothing outside it paints over its box (dialog outside the top layer: paint order by z-index) | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-4 | pass | filter sheet: 25 Tab + 25 Shift+Tab stayed inside | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-8 | pass | filter sheet: page scrollY 200 → 200 on wheel behind the dialog (html/body overflow visible/hidden) | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-9 | pass | filter sheet: close control button#bits-c7.text-muted.hover:text-body.p-1 "Close" | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-5 | pass | filter sheet: closed after Escape | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-7 | pass | filter sheet: focus after Escape on button.inline-flex.items-center.justify-center "Open filters" (opened from button.inline-flex.items-center.justify-center "Open filters") | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-6 | pass | filter sheet: closed on a click at 6,6 | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-10 | **fail** | filter sheet, reduced motion: opening 62 frames: box moved 717 px, resized 0 px; opacity 1 → 1; animates transform; closing shown in one frame | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-11 | pass | filter sheet, forced colours: edge border; close control visible | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | Filter sheet (ui/Sheet, bottom) | DLG-12 | pass | filter sheet at 320×256: box 0,38,320,218; 0 text elements out of reach; close control in view | components/FilterBottomSheet.svelte:12; ui/Sheet.svelte |
| overlay | More drawer (ui/Sheet, left) | DLG-1 | pass | More drawer: role "dialog", name "More" | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| overlay | More drawer (ui/Sheet, left) | DLG-2 | pass | More drawer: modal=true; 0/2 outside nodes inert/aria-hidden; behind-point hits: scrim div#bits-c1.fixed.inset-0.z-bar | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| overlay | More drawer (ui/Sheet, left) | DLG-3 | pass | More drawer: focus after open on button#bits-c7.text-muted.hover:text-body.p-1 "Close" | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| overlay | More drawer (ui/Sheet, left) | DLG-13 | pass | More drawer: nothing outside it paints over its box (dialog outside the top layer: paint order by z-index) | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| overlay | More drawer (ui/Sheet, left) | DLG-4 | pass | More drawer: 25 Tab + 25 Shift+Tab stayed inside | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| overlay | More drawer (ui/Sheet, left) | DLG-8 | pass | More drawer: page scrollY 200 → 200 on wheel behind the dialog (html/body overflow visible/hidden) | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| overlay | More drawer (ui/Sheet, left) | DLG-9 | pass | More drawer: close control button#bits-c7.text-muted.hover:text-body.p-1 "Close" | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| overlay | More drawer (ui/Sheet, left) | DLG-5 | pass | More drawer: closed after Escape | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| overlay | More drawer (ui/Sheet, left) | DLG-7 | pass | More drawer: focus after Escape on button.relative.flex-1.h-14 "More" (opened from button.relative.flex-1.h-14 "More") | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| overlay | More drawer (ui/Sheet, left) | DLG-6 | pass | More drawer: closed on a click at 384,6 | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| overlay | More drawer (ui/Sheet, left) | DLG-10 | **fail** | More drawer, reduced motion: opening 61 frames: box moved 288 px, resized 0 px; opacity 1 → 1; animates transform; closing shown in one frame | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| overlay | More drawer (ui/Sheet, left) | DLG-11 | pass | More drawer, forced colours: edge border; close control visible | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| overlay | More drawer (ui/Sheet, left) | DLG-12 | pass | More drawer at 320×256: box 0,0,288,256; 0 text elements out of reach; close control in view | components/FilterDrawer.svelte:28; TabBar.svelte:35-45 |
| interactive | Wishlist page (/wishlist) | IE-1 | pass | wishlist: 6 non-native clickables (6 div[role=button]), 0 not in Tab order | pages/Wishlist.svelte:39-57 (/api/wishlist routed: the stub answers {}) |
| interactive | Wishlist page (/wishlist) | IE-2 | pass | wishlist: 0/6 have no key handler | pages/Wishlist.svelte:39-57 (/api/wishlist routed: the stub answers {}) |
| interactive | Wishlist page (/wishlist) | IE-5 | pass | wishlist: 0/6 have no role | pages/Wishlist.svelte:39-57 (/api/wishlist routed: the stub answers {}) |
| interactive | Wishlist tile (div role=button) | IE-2 | **fail** | Enter opens the sheet: true; Space: false | pages/Wishlist.svelte:51-57 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-1 | pass | wishlist sheet: role "dialog", name "Wishlist book 1" | pages/Wishlist.svelte:80 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-2 | pass | wishlist sheet: modal=true; 0/2 outside nodes inert/aria-hidden; behind-point hits: scrim div#bits-c5.fixed.inset-0.z-bar, scrim div#bits-c5.fixed.inset-0.z-bar, scrim div#bits-c5.fixed.inset-0.z-bar | pages/Wishlist.svelte:80 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-3 | pass | wishlist sheet: focus after open on button.absolute.top-3.right-3 "Close" | pages/Wishlist.svelte:80 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-13 | pass | wishlist sheet: nothing outside it paints over its box (dialog outside the top layer: paint order by z-index) | pages/Wishlist.svelte:80 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-4 | pass | wishlist sheet: 25 Tab + 25 Shift+Tab stayed inside | pages/Wishlist.svelte:80 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-8 | n/a | wishlist sheet: page doesn't scroll at this size | pages/Wishlist.svelte:80 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-9 | pass | wishlist sheet: close control button.absolute.top-3.right-3 "Close" | pages/Wishlist.svelte:80 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-5 | pass | wishlist sheet: closed after Escape | pages/Wishlist.svelte:80 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-7 | pass | wishlist sheet: focus after Escape on div.group.cursor-pointer[role=button] "Wishlist book 1 Public Domain " (opened from div.group.cursor-pointer[role=button] "Wishlist book 1 Public Domain ") | pages/Wishlist.svelte:80 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-6 | pass | wishlist sheet: closed on a click at 6,6 | pages/Wishlist.svelte:80 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-10 | **fail** | wishlist sheet, reduced motion: opening 61 frames: box moved 640 px, resized 0 px; opacity 1 → 1; animates transform; closing never shown | pages/Wishlist.svelte:80 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-11 | pass | wishlist sheet, forced colours: edge border; close control visible | pages/Wishlist.svelte:80 |
| overlay | Wishlist detail sheet (ui/Sheet) | DLG-12 | pass | wishlist sheet at 320×256: box 0,51,320,205; 0 text elements out of reach; close control in view | pages/Wishlist.svelte:80 |
| feedback | ConfirmButton (bulk delete) | IC-2 | pass | asks "Delete 1?" | ui/ConfirmButton.svelte; components/BulkActionBar.svelte:157 |
| feedback | ConfirmButton (bulk delete) | IC-3 | **fail** | focus after first activation on body; Escape backed out, focus on body | ui/ConfirmButton.svelte; components/BulkActionBar.svelte:157 |
| feedback | ConfirmButton (bulk delete) | IC-4 | **fail** | question not announced (no live region; focus not moved to it) | ui/ConfirmButton.svelte; components/BulkActionBar.svelte:157 |
| feedback | ConfirmButton (bulk delete) | IC-5 | pass | 0 write requests before confirming | ui/ConfirmButton.svelte; components/BulkActionBar.svelte:157 |

## crittable: per instance

| Component | Instance | Outcome | Result | Observed | Source |
|---|---|---|---|---|---|
| feedback | Toast motion and colour | FB-7 | n/a | not measured yet: FB-7 needs each toast fired again under reduced motion (a runner gap); FB-8 is checked by hand (the runner sees one state at a time) |  |
| feedback | Toast motion and colour | FB-8 | n/a | not measured yet: FB-7 needs each toast fired again under reduced motion (a runner gap); FB-8 is checked by hand (the runner sees one state at a time) |  |
| interactive | Tool on the docs page (panel, pins, launcher) | IE-1 | pass | tool: no non-native element with a click handler | pinwall.js |
| interactive | Tool on the docs page (panel, pins, launcher) | IE-2 | pass | tool: no non-native element with a click handler | pinwall.js |
| interactive | Tool on the docs page (panel, pins, launcher) | IE-5 | pass | tool: no non-native element with a click handler | pinwall.js |
| interactive | Tool on the docs page (panel, pins, launcher) | IE-7 | pass | tool (from the launcher on), forced colours: 0/6 Tab stops with no visible focus change | pinwall.js |
| interactive | Tool on the docs page (panel, pins, launcher) | IE-8 | pass | tool (from the launcher on) at 320×256: page has no sideways scroll; 0/6 controls cut off at an edge | pinwall.js |
| interactive | Tool on the docs page (panel, pins, launcher) | IE-9 | n/a | tool (from the launcher on): no links in running text | pinwall.js |
| interactive | Tool on the docs page (panel, pins, launcher) | IE-3 | pass | tool (from the launcher on): 11 Tab stops, 0 unnamed | pinwall.js |
| interactive | Tool on the docs page (panel, pins, launcher) | IE-4 | pass | tool (from the launcher on): 0/11 stops with no visible focus change | pinwall.js |
| interactive | Tool on the docs page (panel, pins, launcher) | IE-6 | pass | tool (from the launcher on): 0 targets under 24×24 (size only; the spacing exception is not measured) | pinwall.js |
| hover | title= in the tool | HT-2 | pass | 0 visible elements carry native title= text they don't show (0 distinct titles, digits folded) | pinwall.js:2913 (row status), :2764 |
| overlay | Thread card (opened from the list) | DLG-1 | pass | thread card: role "dialog", name "Note 2 by Ash Moor" | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from the list) | DLG-2 | n/a | thread card: non-modal by design (thread card: modal=false; 1/2 outside nodes inert/aria-hidden; behind-point hits: PAGE main.page "Make your prototype crittable.", PAGE footer.you "DMCritting as Doodling Moth", PAGE main.page "Make your prototype crittable.") | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from the list) | DLG-3 | pass | thread card: focus after open on textarea "Write a reply" | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from the list) | DLG-13 | n/a | thread card: non-modal by design (thread card: PAINTED OVER by span.face (dialog outside the top layer: paint order by z-index)) | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from the list) | DLG-4 | n/a | thread card: non-modal by design (thread card: Tab reached body) | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from the list) | DLG-8 | n/a | thread card: non-modal by design (thread card: page doesn't scroll at this size) | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from the list) | DLG-9 | pass | thread card: close control button.icb "Close note" | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from the list) | DLG-5 | pass | thread card: closed after Escape | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from the list) | DLG-7 | pass | thread card: focus after Escape on button.pick "AMAsh Moor#240 min agoDoes my " (the trigger was re-rendered) (opened from button.pick "AMAsh Moor#240 min agoDoes my "); after an outside click focus is on body (the trigger was re-rendered) (non-modal: not counted) | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from the list) | DLG-6 | pass | thread card: closed on a click at 6,6 | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from the list) | DLG-10 | pass | thread card, reduced motion: opening 60 frames: box moved 1 px, resized 0 px; opacity 1 → 1; closing never shown | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from the list) | DLG-11 | **fail** | thread card, forced colours: edge none (shadow and scrim dropped); close control visible | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from the list) | DLG-12 | pass | thread card at 320×256: box 8,94,304,154; 0 text elements out of reach; close control in view | pinwall.js:2111-2125, :1820-1842 |
| overlay | Thread card (opened from its pin) | DLG-1 | pass | thread card from its pin: role "dialog", name "Note 1 by Rowan Vale" | pinwall.js:2204-2236 |
| overlay | Thread card (opened from its pin) | DLG-2 | n/a | thread card from its pin: non-modal by design (thread card from its pin: modal=false; 1/2 outside nodes inert/aria-hidden; behind-point hits: PAGE main.page "Make your prototype crittable.", PAGE footer.you "CTCritting as Careful Tapir", PAGE main.page "Make your prototype crittable.") | pinwall.js:2204-2236 |
| overlay | Thread card (opened from its pin) | DLG-3 | pass | thread card from its pin: focus after open on textarea "Write a reply" | pinwall.js:2204-2236 |
| overlay | Thread card (opened from its pin) | DLG-13 | n/a | thread card from its pin: non-modal by design (thread card from its pin: PAINTED OVER by span.face (dialog outside the top layer: paint order by z-index)) | pinwall.js:2204-2236 |
| overlay | Thread card (opened from its pin) | DLG-4 | n/a | thread card from its pin: non-modal by design (thread card from its pin: Tab reached body) | pinwall.js:2204-2236 |
| overlay | Thread card (opened from its pin) | DLG-8 | n/a | thread card from its pin: non-modal by design (thread card from its pin: page doesn't scroll at this size) | pinwall.js:2204-2236 |
| overlay | Thread card (opened from its pin) | DLG-9 | pass | thread card from its pin: close control button.icb "Close note" | pinwall.js:2204-2236 |
| overlay | Thread card (opened from its pin) | DLG-5 | pass | thread card from its pin: closed after Escape | pinwall.js:2204-2236 |
| overlay | Thread card (opened from its pin) | DLG-7 | pass | thread card from its pin: focus after Escape on button.pin.rider "Note 1 by Rowan Vale, 0 replie" (opened from button.pin.rider "Note 1 by Rowan Vale, 0 replie"); after an outside click focus is on body (non-modal: not counted) | pinwall.js:2204-2236 |
| overlay | Thread card (opened from its pin) | DLG-6 | pass | thread card from its pin: closed on a click at 6,6 | pinwall.js:2204-2236 |
| overlay | Thread card (opened from its pin) | DLG-10 | pass | thread card from its pin, reduced motion: opening 61 frames: box moved 1 px, resized 0 px; opacity 1 → 1; closing never shown | pinwall.js:2204-2236 |
| overlay | Thread card (opened from its pin) | DLG-11 | **fail** | thread card from its pin, forced colours: edge none (shadow and scrim dropped); close control visible | pinwall.js:2204-2236 |
| overlay | Thread card (opened from its pin) | DLG-12 | pass | thread card from its pin at 320×256 (opened by the trigger's click(): a real click there did not land): box 8,94,304,154; 0 text elements out of reach; close control in view | pinwall.js:2204-2236 |
| overlay | Adrift note (thread card, modal) | DLG-1 | pass | adrift note: role "dialog", name "Note 1 by Rowan Vale" | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | Adrift note (thread card, modal) | DLG-2 | **fail** | adrift note: modal=true; 1/2 outside nodes inert/aria-hidden; behind-point hits: PAGE main.page "Make your prototype crittable.", scrim html "Crittable.js /* Always paper: ", PAGE main.page "Make your prototype crittable." | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | Adrift note (thread card, modal) | DLG-3 | pass | adrift note: focus after open on textarea "Write a reply" | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | Adrift note (thread card, modal) | DLG-13 | pass | adrift note: nothing outside it paints over its box (dialog outside the top layer: paint order by z-index) | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | Adrift note (thread card, modal) | DLG-4 | pass | adrift note: 25 Tab + 25 Shift+Tab stayed inside | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | Adrift note (thread card, modal) | DLG-8 | n/a | adrift note: page doesn't scroll at this size | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | Adrift note (thread card, modal) | DLG-9 | pass | adrift note: close control button.icb "Close note" | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | Adrift note (thread card, modal) | DLG-5 | pass | adrift note: closed after Escape | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | Adrift note (thread card, modal) | DLG-7 | **fail** | adrift note: focus after Escape on button.pick "RVCan't be located on this pag" (the trigger was re-rendered) (opened from button.pick "RVCan't be located on this pag"); after outside click on body (the trigger was re-rendered) | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | Adrift note (thread card, modal) | DLG-6 | pass | adrift note: closed on a click at 6,6 | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | Adrift note (thread card, modal) | DLG-10 | pass | adrift note, reduced motion: opening 60 frames: box moved 0 px, resized 0 px; opacity 1 → 1; closing never shown | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | Adrift note (thread card, modal) | DLG-11 | pass | adrift note, forced colours: edge border; close control visible | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | Adrift note (thread card, modal) | DLG-12 | n/a | adrift note: did not open at 320×256 | pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor) |
| overlay | List "More options" menu | POP-1 | pass | List More options: trigger <button> aria-expanded false → true, aria-haspopup menu, aria-controls resolves | pinwall.js:2721-2751 |
| overlay | List "More options" menu | POP-2 | pass | List More options: content role "menu" name "More options", 5 menuitems, 2 buttons/links | pinwall.js:2721-2751 |
| overlay | List "More options" menu | POP-3 | pass | List More options: opened by Enter/Space; focus on input | pinwall.js:2721-2751 |
| overlay | List "More options" menu | POP-4 | pass | List More options: arrows/Home/End visited 2 distinct items; last focus input | pinwall.js:2721-2751 |
| overlay | List "More options" menu | POP-5 | pass | List More options: closed after Escape; focus on button.icb "More options" | pinwall.js:2721-2751 |
| overlay | List "More options" menu | POP-6 | pass | List More options: closed on an outside click | pinwall.js:2721-2751 |
| overlay | List "More options" menu | POP-8 | pass | List More options, reduced motion: 47 frames: box moved 0 px, resized 0 px; opacity 1 → 1 | pinwall.js:2721-2751 |
| overlay | List "More options" menu | POP-9 | pass | List More options, forced colours: edge border; focused item input marked | pinwall.js:2721-2751 |
| overlay | List "More options" menu | POP-7 | pass | "Move list to other side": menu closed; focus on button.icb "More options" | pinwall.js:2721-2751 |
| overlay | Note options menu (thread card) | POP-1 | pass | Note options: trigger <button> aria-expanded false → true, aria-haspopup menu, aria-controls none | pinwall.js:2100-2109, :2127 |
| overlay | Note options menu (thread card) | POP-2 | pass | Note options: content role "menu" name "Note options", 4 menuitems, 4 buttons/links | pinwall.js:2100-2109, :2127 |
| overlay | Note options menu (thread card) | POP-3 | **fail** | Note options: opened by Enter/Space; focus on button.icb "More options" (trigger re-rendered) | pinwall.js:2100-2109, :2127 |
| overlay | Note options menu (thread card) | POP-4 | **fail** | Note options: arrows/Home/End visited 0 distinct items; last focus button.icb "More options" (trigger re-rendered) | pinwall.js:2100-2109, :2127 |
| overlay | Note options menu (thread card) | POP-5 | pass | Note options: closed after Escape; focus on button.icb "More options" (trigger re-rendered) | pinwall.js:2100-2109, :2127 |
| overlay | Note options menu (thread card) | POP-6 | **fail** | Note options: stayed open on an outside click | pinwall.js:2100-2109, :2127 |
| overlay | Note options menu (thread card) | POP-8 | pass | Note options, reduced motion: 46 frames: box moved 0 px, resized 0 px; opacity 1 → 1 | pinwall.js:2100-2109, :2127 |
| overlay | Note options menu (thread card) | POP-9 | pass | Note options, forced colours: edge border; focus not in the menu | pinwall.js:2100-2109, :2127 |
| overlay | Note options menu (thread card) | POP-7 | n/a | Note options: no harmless item to activate with stub data | pinwall.js:2100-2109, :2127 |
| overlay | Note options menu (thread card) | TL-7 | pass | menu+card open true; Escape 1: menu closed, card open; Escape 2: card closed | pinwall.js:2497-2577 |
| hover | Pin hover preview (.peek role=tooltip) | HT-1 | pass | hover shows "RVRowan Vale1 h agoThis note i"; keyboard focus shows it | pinwall.js:1783-1817, :2213-2221 |
| hover | Pin hover preview (.peek role=tooltip) | HT-2 | pass | touch tap: preview skipped, the note opens with the same text (RVRowan Vale1 h agoThis note i) | pinwall.js:1783-1817, :2213-2221 |
| hover | Pin hover preview (.peek role=tooltip) | HT-3 | pass | Escape hid the preview | pinwall.js:1783-1817, :2213-2221 |
| hover | Pin hover preview (.peek role=tooltip) | HT-4 | pass | pointer onto the preview: stayed | pinwall.js:1783-1817, :2213-2221 |
| hover | Pin hover preview (.peek role=tooltip) | HT-5 | **fail** | pin aria-describedby none; the pin's name ("Note 1 by …, unread") doesn't carry the note text | pinwall.js:1783-1817, :2213-2221 |
| hover | Pin hover preview (.peek role=tooltip) | HT-6 | pass | still shown after 3 s of hover: true | pinwall.js:1783-1817, :2213-2221 |
| hover | Pin hover preview (.peek role=tooltip) | HT-7 | pass | pin preview, reduced motion: 58 frames: box moved 0 px, resized 0 px; opacity 1 → 1 | pinwall.js:1783-1817 |
| hover | Pin hover preview (.peek role=tooltip) | HT-8 | **fail** | pin preview, forced colours: edge none; text rgb(0, 0, 0) on rgb(255, 255, 255) | pinwall.js:1783-1817 |
| hover | Pin hover preview (.peek role=tooltip) | HT-9 | n/a | pin preview: nothing shown at 320 px | pinwall.js:1783-1817 |
| feedback | Undo toast (Resolve) | FB-1 | pass | toast is div.toast[role=status] "Note 2 resolvedUndo" (born with the message); the tool's persistent region says "Note marked resolved" | pinwall.js:1847-1855, :1134 |
| feedback | Undo toast (Resolve) | FB-2 | pass | on top true (nothing outside it paints over its box); in view true | pinwall.js:1847-1855, :1134 |
| feedback | Undo toast (Resolve) | FB-3 | pass | buttons button "Undo"; Undo reached by Tab true | pinwall.js:1847-1855, :1134 |
| feedback | Undo toast (Resolve) | FB-4 | pass | focus did not go to the toast: button.tb.resolve "Resolve" → textarea "Write a reply" (Resolve hands focus to the reply box itself) | pinwall.js:1847-1855, :1134 |
| feedback | Undo toast (Resolve) | FB-5 | pass | 5 s toast; with the pointer on it for 6 s it stayed | pinwall.js:1847-1855, :1134 |
| feedback | Undo toast (Resolve) | FB-6 | **fail** | only Undo: no way to dismiss it early except waiting (Escape closes the note, not the toast) | pinwall.js:1847-1855, :1134 |
| feedback | Delete confirm (thread card) | IC-1 | pass | no window.confirm/alert | pinwall.js:2076-2080, :2518 |
| feedback | Delete confirm (thread card) | IC-2 | pass | asks "Confirm delete: Delete this note and its replies?KeepDelete" | pinwall.js:2076-2080, :2518 |
| feedback | Delete confirm (thread card) | IC-3 | **fail** | focus after Delete on button.quiet "Keep"; Escape backed out, focus on textarea "Write a reply" | pinwall.js:2076-2080, :2518 |
| feedback | Delete confirm (thread card) | IC-4 | pass | focus moves into a group named "Confirm delete", so the question is announced | pinwall.js:2076-2080, :2518 |
| feedback | Delete confirm (thread card) | IC-5 | pass | notes before confirming 3 → 3 | pinwall.js:2076-2080, :2518 |
| overlay | Undo toast inside a host modal <dialog> | TL-1 | pass | host moved into the dialog true; toast on top true; Undo reached by Tab true; dialog open (host dialog injected into the docs page) | pinwall.js:1095-1132, :1847-1855 |
| overlay | Undo toast inside a host modal <dialog> | TL-6 | **fail** | focus on Undo before the host closed its dialog true; host moved back to <body> true; focus then on body (likely the closing <dialog>'s own focus restore: focus was on <body> before showModal) | pinwall.js:1100-1126 (moveBefore) |
| overlay | Undo toast inside a host modal <dialog> | TL-2 | pass | after the dialog closed: Undo clicked true; note reopened true | pinwall.js:1847-1855 |
| overlay | Toast while a host dialog opens | TL-5 | pass | toast on top true (nothing outside it paints over its box); Undo clickable true | pinwall.js:1095-1132 |
| overlay | Note open inside a host modal <dialog> | TL-7 | pass | note open true inside the dialog; Escape → note closed, host dialog open | pinwall.js:2497-2577 (0.9.0 "Escape in dialogs") |
| overlay | Flights and nested menus | TL-3 | n/a | Crittable flies nothing across the page; its menus open inside its own (moved) host, covered by the menu cases |  |
| overlay | Flights and nested menus | TL-4 | n/a | Crittable flies nothing across the page; its menus open inside its own (moved) host, covered by the menu cases |  |

