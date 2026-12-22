# gw-select

A native `<select>` for one choice from a short fixed list: a filter, a sort order, a setting. Groundwork ships its anatomy only, the field look, the chevron, two sizes, and the focus ring, so it is CSS with no element and no script of its own: the `<select>` already does the keyboard, the form value, the accessible name and role, and the list. Code: `src/select.css`. The one piece of script it needs lives in the layers around it (`src/core.js`, `holdForSelect` and `pressedPicker`, used by gw-dialog and gw-popover). Contract: `contract/overlay.md` TL-4, TL-7, POP-13; `contract/interactive.md` IE-10. Conformance: `docs/components/conformance.md` (the gw-select rows) and `out/components/select-engines.json` (`scripts/select-engines.mjs`, Chrome, Firefox, and WebKit).

## Is it a select?

| What it is | Use |
|---|---|
| One value from a short fixed list, which stays chosen and shows in the box (Orders: Any, Not ordered, Ordered exact printing) | `gw-select` |
| A list the person types to search, or a long one (sets, cards, archetypes) | a combobox (not in Groundwork yet; Snowlands keeps Mantine's searchable Select) |
| Several values at once | a multi-select or checkboxes (not in Groundwork yet) |
| An action that runs on picking, with nothing left chosen ("Add another printing", where the box resets to empty) | a `gw-menu`. A native select fires `change` on each arrow step on Windows and in Firefox when it is closed, so arrowing past an action would run it |
| A pick-one on a word button in a toolbar, that closes on picking | a `gw-menu` with `menuitemradio` items |

## Use

```html
<label data-gw-part="select-label" for="orders">Orders</label>
<select id="orders" data-gw-part="select">
  <option value="all">Any order status</option>
  <option value="not_ordered">Not ordered</option>
  <option value="exact">Ordered exact printing</option>
</select>

<select data-gw-part="select" data-gw-size="sm" aria-label="Sort stores">…</select>
```

- `data-gw-part="select"` opts the `<select>` in. `data-gw-size="sm"` is the small size; there is no size attribute for the default.
- Name it with a `<label for>` (`data-gw-part="select-label"` gives it the label look), or with `aria-label` when the box has no visible label.
- "All" or "Any" is an option, the first one, not an empty value with a clear button. A native select has no clear control, and an explicit first option is one the keyboard can reach.
- A label that may be longer than the box: where the browser draws the list in the page (base-select), its own button keeps the chosen label at full width, so the text runs under the chevron and past the box. Give the select a first-child `<button type="button" aria-hidden="true" tabindex="-1"><span data-gw-part="select-value">…the chosen label…</span></button>`. That is customizable select's own way to style the shown value: the button fills the box, and the label ends in an ellipsis. Keep the span's text in step with the value. `<selectedcontent>` mirrors the label for you where the framework supports it; React 19.3 doesn't. Browsers without base-select don't render the button. It is hidden from assistive tech, which reads the chosen option, as before. Measured in Chrome 159, WebKit 27.2, and Firefox 158: focus stays on the select, Space opens the list, and the button isn't rendered in Firefox.
- A value that isn't one of the options: a controlled select (React) shows the first option while the product's state holds something else. Add an option for the current value, or a disabled placeholder option, so the box never claims a choice that isn't made.

## What it does

- **Field look.** The box, a chevron drawn in `currentColor` with one gradient (no image, so a strict `img-src` is fine, and the chevron follows the text into forced colours), and padding that keeps text clear of the chevron, with an ellipsis past that.
- **The list, two ways.**
  - Where the browser has customizable select (`appearance: base-select`: Chrome 135 and later, Safari 27), the list is drawn in the page, in the top layer, and themed from the same tokens: the picker box, rows, a row's fill under the pointer or the keyboard, a check on the chosen row. It sits above any gw-dialog or gw-popover it was opened from, and flips above the box when there's no room below.
  - Everywhere else (Firefox; older Chrome and Safari) the browser draws the list itself. It takes its colours from the select's `color-scheme`, which is inherited: a dark product sets `color-scheme: dark` on its root, or the list comes up light on a dark page.
  - Both are behind `@supports (appearance: base-select)`, so nothing changes for a browser without it.
- **Escape closes only the list.** With the list open inside a gw-dialog or gw-popover, Escape closes the list and leaves the layer open, with focus on the select and the value unchanged; the next Escape closes the layer (TL-7). This needed script, in the layers: with an in-page list, focus is on its options, so Escape reaches the layers' window-capture listener, and the dialog's own close took it. The layer now holds the key (`HELD`) without `preventDefault()`, because the browser closes the list as its close request and `preventDefault()` cancels that too (Chrome 159: the list stayed open). Firefox sends Escape to the page while its OS list is open and then closes both the list and a modal `<dialog>`, even a bare one with no Groundwork; there the layer prevents the default and closes the list by moving focus off the select and back (a workaround: no API closes a picker; `showPicker()` only opens one). A product adapter that runs the layers' `escape()` itself (Snowlands' Mantine adapter) needs no change: `HELD` already means "don't stop the key".
- **One press, one layer.** A press beside the open list closes the list and not the gw-dialog or gw-popover around it (`pressedPicker`), as gw-menu inside a dialog does, and as a press beside an OS list does. Choosing an option is a press inside the layer, so a gw-popover stays open (POP-13), and a gw-dialog stays open (TL-4). gw-popover doesn't close when focus leaves it, so the list taking focus can't close it either.
- **Touch.** On a coarse pointer the text is at least 16px (`--gw-select-touch-font-size`), because iOS zooms the page when a control under 16px takes focus.
- **Focus ring.** `--gw-select-ring` at `--gw-select-ring-offset`, so the product binds the ring it draws everywhere else. The ring reaches past the box by its width plus its offset: a container that clips (a scrolling body) leaves that much room inside, or the ring is cut (IE-10). gw-popover's body leaves `--gw-popover-ring-room`; gw-dialog's body leaves none of its own, so a product whose controls sit flush against the dialog body's edge pads the body by the ring's reach and takes it back with an equal negative margin (Snowlands does, with `--ring-reach`).

## Tokens (`--gw-select-*`)

Bind them on `:root`: a select usually sits on the page, outside any gw element, so `:where([data-gw-root])` would miss it.

| Token | Default |
|---|---|
| `--gw-select-bg` / `--gw-select-bg-hover` / `--gw-select-fg` | `Canvas` / the bg / `CanvasText` |
| `--gw-select-border` / `--gw-select-radius` | `1px solid CanvasText` / `0` |
| `--gw-select-height` / `--gw-select-padding-x` / `--gw-select-font-size` | `2.25rem` / `0.75rem` / inherited |
| `--gw-select-height-sm` / `--gw-select-padding-x-sm` / `--gw-select-font-size-sm` | `1.875rem` / `0.5rem` / the default size's |
| `--gw-select-touch-font-size` | `16px` (the least on a coarse pointer) |
| `--gw-select-chevron-size` / `--gw-select-chevron-room` | `5px` / `1.25rem` (kept clear of text) |
| `--gw-select-chevron-image` | the triangle. One image for the chevron's shape. In a fixed colour, it doesn't follow forced colours. Or `none`, when the product draws its own icon over the end of the box (`pointer-events: none`). |
| `--gw-select-chevron-width` / `--gw-select-chevron-height` | `2 × chevron-size` / `chevron-size` (the image's box; with `none`, the room the in-page box keeps for the product's icon) |
| `--gw-select-chevron-open-rotate` | `180deg` (the in-page chevron's turn when open; `0deg` for a glyph that doesn't turn, such as up-down arrows) |
| `--gw-select-ring` / `--gw-select-ring-offset` | `2px solid Highlight` / `2px` |
| `--gw-select-disabled-opacity` | `0.6` |
| `--gw-select-label-gap` / `-label-font-size` / `-label-weight` / `-label-fg` | `0.25rem` / inherited / `500` / inherited |
| In-page list only: `--gw-select-picker-bg` / `-fg` / `-border` / `-radius` / `-shadow` / `-padding` | the box's / `none` / `4px` |
| `--gw-select-offset` | `4px` (gap between box and list) |
| `--gw-select-option-height` / `-option-padding` / `-option-radius` | `2rem` / `0.25rem 0.75rem 0.25rem 0.5rem` / `0` |
| `--gw-select-option-bg-hover` / `-option-fg-hover` / `-option-ring` | `Highlight` / `HighlightText` / `none` (a row's ring is drawn inset) |
| `--gw-select-option-checked-weight` / `--gw-select-checkmark` | `600` / `'✓'` |
| `--gw-select-duration` | `0s` (the list's fade and the chevron's turn are opt-in; none under reduced motion) |

In forced colours the box keeps a `ButtonText` edge, the chevron follows the text, the in-page list keeps a `CanvasText` edge, and the highlighted row is `Highlight`.

## What was measured

- Component fixtures (all six pages, Chrome 159): a select in a gw-dialog, in a gw-popover, and on the page, each run twice, with the in-page list and with `select.css`'s `@supports` block switched off. TL-7, TL-4, POP-13, and IE-10 pass with the in-page list; with the OS list, IE-10 passes and TL-7 is n/a because headless Chrome doesn't keep its OS list open.
- `scripts/select-engines.mjs`: TL-7 in a dialog and in a popover passes in Chrome (in-page list), WebKit 27.2 (in-page list), and Firefox 158 (OS list, opened with Alt+ArrowDown); POP-13 and TL-4 by pointer pass in Chrome and WebKit. A click in headless Firefox doesn't leave its list open, so the pointer cases aren't measured there.
- Not measured: Chrome's OS list (headless Chrome doesn't keep it open; it needs a headed run). If Chrome sends Escape to the page while it is open, the Firefox path above applies.
- Placement: Chrome flips the in-page list above the box when the room below is short, down to 320×256, and keeps it inside the viewport at 390 px wide against either edge. WebKit 27.2 (a preview) laid a long list (15 options) over its own box when it didn't fit below: at 320×256, and at 1440×900 with the box mid-screen. That's the browser's default placement; Groundwork sets no placement of its own for the list. Short lists (Snowlands' first slice has at most four options) open below.

## Floor

A native `<select>` works everywhere. `appearance: base-select`, `::picker(select)`, `::picker-icon`, `::checkmark`, and `:open` are enhancements behind `@supports`. `:open` is read in a `try`, so a browser without it skips the Escape and press rules; it has no in-page list either.
