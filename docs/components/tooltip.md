# gw-tooltip

Supplementary text for a trigger: on a resting pointer, on keyboard focus, and on a tap. Contract: `contract/interactive.md` (HT-1 to HT-9). Code: `src/tooltip.js`, `src/tooltip.css`. Follows the WAI-ARIA APG Tooltip pattern, adds the touch path the APG leaves out, and meets WCAG 1.4.13 (dismissible, hoverable, persistent).

## Use

```html
<a href="https://…" id="src">About two-thirds</a>
…
<!-- at the end of <body> -->
<gw-tooltip for="src" popover="manual">Shopify earnings call transcript</gw-tooltip>
```

`popover="manual"` in the markup keeps the text hidden before the script runs; the element adds it, `role="tooltip"`, and an id when they're missing, and adds its id to each trigger's `aria-describedby` beside the product's own ids (HT-5). **Where to put it:** outside the running content (at the end of `<body>`, or in a container after the content), not right after its trigger. On the portfolio's Flow page (Chrome 159), an open tooltip sitting right after its link sent Tab to an unrelated button at the end of the page and back. A tooltip is for supplementary text: never put a control or the only copy of essential information in one (use a dialog or a toggletip, later).

## What it does
- **Opens** after `delay` ms of pointer rest (default 300), at once on keyboard focus (`:focus-visible`, so a mouse click that focuses a link doesn't open it), and on a tap (a touch that comes up where it went down; a touch that turns into a scroll doesn't count) (HT-1, HT-2).
- **Stays** while the pointer is on the trigger or the tooltip, or focus is on the trigger. It never times out (HT-6). Leaving the trigger starts a `grace` (default 150 ms) that entering the tooltip cancels, so the pointer can move onto it (HT-4). `holdUntil` lets a product keep it a little longer after the pointer leaves (the portfolio holds Phil's line for the time it takes him to say it).
- **Escape** hides it without moving focus and without closing anything else: it is a layer in the core's stack, so inside a dialog the first Escape closes the tooltip and the second the dialog (HT-3, TL-7).
- **Placed** in the top layer (`popover="manual"`), above its trigger, flipping below and sliding sideways to stay in the viewport (HT-9), by a few lines of script that follow the trigger while the page scrolls (`data-gw-anchor="js"`). Not by CSS anchor positioning with an implicit anchor: `showPopover({ source })` also makes the trigger the popover's invoker, which changed the page's Tab order on the portfolio (Tab went from a citation to Crittable's launcher and back). `placement="manual"` leaves placement to the product.
- **Behind a modal dialog** (a trigger outside an open `dialog:modal`), it doesn't open: it would sit under the dialog and take the next Escape.
- **`presentation="product"`**: the element keeps the same open state (hover intent, focus, tap, Escape, persistence) but draws nothing; the product renders its own content from `gw-toggle`. For content that is a product object rather than a label: the portfolio's speech bubble is pixel text on a canvas above Phil's head, not next to the trigger.
- **`tap-link`**: `follow` (default) or `preview`, for a trigger that is a link; see "Touch, and links" below.
- **`shouldOpen(trigger, reason)`**: a product filter, asked before hover, focus, or tap opens it (the portfolio uses it to keep Phil quiet while the page scrolls under a still pointer).
- **Events:** `gw-toggle` `{ open, reason, trigger }`, not bubbling. Reasons: `hover`, `focus`, `tap`, `leave`, `blur`, `escape`, `outside`, `product`.

## Tokens (`--gw-tooltip-*`)

| Token | Default |
|---|---|
| `--gw-tooltip-bg` / `--gw-tooltip-fg` | `Canvas` / `CanvasText` |
| `--gw-tooltip-border-color` | `CanvasText` (a 1px border, so it has an edge in forced colours: HT-8) |
| `--gw-tooltip-radius` | `0.25rem` |
| `--gw-tooltip-padding` | `0.25rem 0.5rem` |
| `--gw-tooltip-font` | `inherit` |
| `--gw-tooltip-shadow` | `none` |
| `--gw-tooltip-offset` | `6px` (gap to the trigger) |
| `--gw-tooltip-max-width` | `min(20rem, 100vw - 16px)` |
| `--gw-tooltip-duration` | `0s` (opt-in fade; none under reduced motion: HT-7) |
| `--gw-tooltip-arrow-size` | `0px` (no arrow). A size turns on an arrow on the side facing the trigger, centred on it; it takes the tooltip's background and border, so it keeps the edge in forced colours. The element sets `data-gw-side` (`top` or `bottom`) and `--gw-tooltip-arrow-x` when it places itself |

## Touch, and links
By default (`tap-link="follow"`) a tap on a trigger that is also a link both shows the tooltip and follows the link. On a link that opens elsewhere, the person may never see the tooltip; that is acceptable only because a tooltip holds supplementary text.

`tap-link="preview"` is the product's opt-in for the other behaviour: the first tap only shows the tooltip (the click that tap makes is cancelled), and a tap while it is open for that link follows the link and leaves it open. Only a touch tap that opened the tooltip holds its click back, so a mouse click, Enter (a click with `detail` 0), and an assistive-tech activation follow the link at once. A screen-reader user on a touch screen hears the tooltip through `aria-describedby`; if their activation arrives as a touch tap, the first one shows the tooltip and the second follows. The second tap is on the link itself, not on a link inside the tooltip: a tooltip never holds a control (APG), and one that did would be a toggletip. The portfolio uses it on its citations (Phil, 2026-12-19). Checked by `scripts/tap-link-check.mjs` (plain and shadow-root fixtures; also that two tooltips on one trigger stay independent, as the portfolio's email mark has).

## Floor
`popover`: Baseline 2024 (newly available). Placement is script, so it needs nothing newer. On a floor without `popover` (Crittable's 2023 floor) the component is not adopted (Phase 3 uses the controller inside Crittable's own shadow root).
