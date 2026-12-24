# Choice controls: checkbox, switch, radio, segmented control

Native `<input>`s for on/off and one-of-a-few choices. Groundwork ships their look only: the box, the tick and the dash, the circle and its dot, the switch's track and thumb, the segmented bar, three sizes, and the focus ring. Each is CSS with no element and no script: the input already does the keyboard, the press on its label, the form value, and what a screen reader hears. Code: `src/choice.css`. Contract: `contract/choice.md` (CH-1..8) and `contract/interactive.md` IE-10. Conformance: `docs/components/conformance.md` (the choice rows) and `out/components/choice-engines.json` (`scripts/choice-engines.mjs`: Chrome, Firefox, and WebKit).

## Which one?

| What it is | Use |
|---|---|
| A setting or a view filter that takes effect at once (Hide owned, Compact rows) | a switch |
| A choice that takes effect with the rest of a form or list, or one of several to pick (stores to include, cards to export) | a checkbox |
| "All" over a set that may be partly on | a checkbox that shows mixed (`indeterminate`) |
| One of a few choices that each need room (a label with a picture, a sentence) | radios |
| One of two to five short choices, side by side (a view, a mode, front or back) | a segmented control |
| One of a short list that sits in a field | `gw-select` |
| A pick-one on a word button that closes on picking | a `gw-menu` with `menuitemradio` items |
| On/off choices in a menu (which treatments to hide) | a `gw-menu` with `menuitemcheckbox` items |

## Use

```html
<label data-gw-part="choice">
  <input type="checkbox" data-gw-part="checkbox" checked>
  <span data-gw-part="choice-text"><span data-gw-part="choice-label">Show foils</span></span>
</label>

<label data-gw-part="choice" data-gw-size="xs">
  <input type="checkbox" role="switch" data-gw-part="switch">
  <span data-gw-part="choice-text"><span data-gw-part="choice-label">Hide owned</span></span>
</label>

<label data-gw-part="choice" data-gw-size="md">
  <input type="checkbox" data-gw-part="checkbox" aria-labelledby="mail-l" aria-describedby="mail-d">
  <span data-gw-part="choice-text">
    <span data-gw-part="choice-label" id="mail-l">Email me price drops</span>
    <span data-gw-part="choice-description" id="mail-d">Once a day</span>
  </span>
</label>

<div role="radiogroup" aria-label="View" data-gw-part="segmented" data-gw-size="xs">
  <label data-gw-part="segment"><input type="radio" name="view" value="cards" data-gw-part="segment-input" checked><span>Cards</span></label>
  <label data-gw-part="segment"><input type="radio" name="view" value="list" data-gw-part="segment-input"><span>List</span></label>
</div>
```

- `data-gw-part` on the input opts it in: `checkbox`, `radio`, `switch` (a checkbox with `role="switch"`), or `segment-input` (a radio inside a `segment` label).
- Sizes: `data-gw-size="xs"`, `"sm"` (the default; no attribute needed), or `"md"`, on the `choice` label or the `segmented` bar.
- The `<label>` around the input is the target: a press on its text works as a press on the box. Keep the text in the label, so the target is the box and its words together (CH-3). A control with no visible label takes `aria-label`, and then its box alone is the target: give it room (24 px from its neighbours) or the `md` size.
- Text that explains a control goes in `choice-description` and is tied to the input with `aria-describedby`. The `<label>` wraps it too, so name the input with `aria-labelledby` on `choice-label`; without it the description is read twice, once as part of the name.
- **Mixed** is a DOM property (`input.indeterminate`), not an attribute, and a press clears it before `change` fires. A product that keeps it mixed (a save that's still busy, a set that's still partial) sets it again after every `change`, including when its own state didn't change. React and Svelte won't do that for you: set it in a layout effect that runs on every render, and force a render when a press is ignored. The fixtures' "All stores" does it in all three.
- **Segmented control:** the radio is stretched over its label, so the whole choice is the target and the ring goes around it. Give each bar its own `name` (one per row in a table). The arrow keys move and choose, as for any group of radios; a disabled choice is skipped. The bar takes its choices' content widths; `data-gw-full` makes it fill its container with equal shares. Keep the text short: it ends in an ellipsis rather than wrapping.
- The label's capitals are centred on the box, not its line box, in any font: `choice-label` is trimmed to cap height and baseline (`text-box`) with half of the rest added back above and below, so each line is still `1lh` tall. That only reaches inline text, so it applies to a plain-text label, or one marked `data-gw-trim` because it holds only inline text (a `<p>`, a `<span>` that isn't flex or grid). A label holding a row, a badge, or truncated text (`overflow: hidden`) is left alone and keeps line-box centring: the trim can't reach in, and its margins would grow the row. The label's baseline is its text's first line, so a count beside it can align to it (`align-items: baseline` on the row).
- A control in a row or a tile that acts on press stops the press reaching the row (`stopPropagation` on the label's click), as any control in a row does.

## Tokens

All optional; the defaults are system colours, so an unthemed control is readable and looks like no product. Controls usually sit on the page, so bind them on `:root`.

| Group | Tokens |
|---|---|
| Label | `--gw-choice-gap`, `--gw-choice-fg`, `--gw-choice-font-size-{xs,sm,md}`, `--gw-choice-disabled-fg`, `--gw-choice-description-{fg,font-size,gap}` |
| Box and circle | `--gw-choice-size-{xs,sm,md}`, `--gw-choice-border`, `--gw-choice-radius`, `--gw-choice-bg`, `--gw-choice-checked-bg`, `--gw-choice-checked-border`, `--gw-choice-mark` (tick, dash, and dot colour), `--gw-choice-mark-width`, `--gw-choice-dot`, `--gw-choice-disabled-{bg,border-color,mark}`, `--gw-choice-duration` |
| Switch | `--gw-switch-{width,height,thumb,inset}-{xs,sm,md}`, `--gw-switch-line{,-xs,-md}` (the label's line, the track's height), `--gw-switch-border`, `--gw-switch-radius`, `--gw-switch-bg`, `--gw-switch-checked-{bg,border}`, `--gw-switch-thumb-{bg,border,checked-border,disabled-bg,disabled-border-color}`, `--gw-switch-duration` |
| Segmented | `--gw-segmented-{padding,border,radius,bg,duration}`, `--gw-segment-padding-{xs,sm,md}`, `--gw-segment-font-size-{xs,sm,md}`, `--gw-segment-{radius,fg,fg-hover,weight,line-height,checked-bg,checked-fg,checked-weight,disabled-fg}` |
| Ring | `--gw-choice-ring`, `--gw-choice-ring-offset`, `--gw-segment-ring`, `--gw-segment-ring-offset` |

The chosen segment needs to stand apart from the bar by 3:1, or by a second difference besides colour: `--gw-segment-checked-weight`, as the fixtures' light theme does (CH-4).

## What it doesn't do

- **No sliding indicator.** The chosen segment's ground changes in place (over `--gw-segmented-duration`); it doesn't slide from the old choice to the new one. Sliding needs the positions of both, which CSS alone doesn't have.
- **Forced colours:** the box, circle, and switch go back to the browser's own drawing (`appearance: auto`), so a switch looks like a checkbox there. The chosen segment is drawn in the system's highlight colours.
- **Text fields** (text, number, textarea) are not here yet.
