# Text fields

Native `<input>`s and `<textarea>`s for typing: names, links, searches, prices, and notes. Groundwork ships their look only: the frame, the label, the description, the error, an icon or a control at either end, three sizes, the focus look, and a textarea that grows with its text. Each is CSS with no element and no script: the input already does typing, the caret, selection, autofill, undo, the form value, and what a screen reader hears. Code: `src/textfield.css`. Contract: `contract/textfield.md` (TF-1..8) and `contract/interactive.md` IE-10. Conformance: `docs/components/conformance.md` (the text field rows).

## Which one?

| What it is | Use |
|---|---|
| A line of text (a name, a link, a price) | a text field: `<input>` |
| A search that filters what's on the page as you type | a text field: `<input type="search">` with a search icon at the start |
| A search that suggests matches in a list | a combobox (`gw-combobox`), not a text field |
| One of a fixed set of values | a select (`gw-select`) or a segmented control |
| Several lines (notes, a pasted card list) | a text field: `<textarea>`, growing with its text |

## Use

```html
<div data-gw-part="textfield">
  <label data-gw-part="textfield-label" for="tracker-name">Tracker name</label>
  <span data-gw-part="textfield-description" id="tracker-name-d">Up to 60 letters</span>
  <div data-gw-part="textfield-control">
    <input id="tracker-name" data-gw-part="textfield-input" aria-describedby="tracker-name-d" maxlength="60">
  </div>
</div>
```

- `data-gw-part="textfield-input"` on the `<input>` or `<textarea>` opts it in. Every other part is optional, but the input needs a name: a `<label for>`, or `aria-label` when nothing visible names it (a search box with an icon). A placeholder is not a name: it goes away as the person types, and some screen readers skip it (TF-1).
- Sizes: `data-gw-size="xs"`, `"sm"` (the default; no attribute needed), or `"md"`, on the `textfield` wrapper.
- **Description and error:** tie each to the input with `aria-describedby`. A field in error gets `aria-invalid="true"` (a thicker, coloured edge) and a `textfield-error` that says what to do: "Enter a number, like 4.50", not "Invalid" (TF-8). Show the error after the person leaves the field or submits, not on every keystroke.
- **Icons and controls at either end:** put them in `textfield-start` or `textfield-end` inside `textfield-control`, after or before the input. The input fills the frame and the slots sit over its padding, so a press on an icon lands on the input and puts the caret there, with no script (TF-2). Mark a decorative icon `aria-hidden="true"`. A button in a slot (clear, show password) takes its own presses; give it an `aria-label` and room (24 px).
- **Growing textarea:** `rows` is the minimum (1 to 10) and `data-gw-max-rows` the maximum (1 to 12); it grows a line at a time from one to the other, then scrolls (`field-sizing: content`, in Chrome, Firefox, and Safari). Both are attributes, so a strict CSP that blocks inline styles still sizes it; `--gw-textfield-rows` and `--gw-textfield-max-rows` also work from a stylesheet.
- **Touch:** on a touch screen the text is at least 16 px (`--gw-textfield-touch-font-size`), so iOS doesn't zoom the page when the field takes focus (TF-6).
- **Focus** shows whenever the field has it, from a press as well as the keyboard (`:focus`, not `:focus-visible`), because the person needs to see where the caret is. It's drawn with an outline (`--gw-textfield-ring`), which forced colours keep. A product that draws focus with a border and a shadow sets the ring to `1px solid transparent` and binds `--gw-textfield-focus-border` and `--gw-textfield-focus-shadow`: forced colours turn the transparent outline visible, where they'd drop the shadow (TF-7).
- Numbers: use `inputmode="decimal"` or `"numeric"` with `type="text"`, and parse in the product. `type="number"` changes the value on a scroll over the field and drops text it can't parse.

## Tokens

All optional; the defaults are system colours (`Field`, `FieldText`, `GrayText`), so an unthemed field is readable and looks like no product. Fields usually sit on the page, so bind them on `:root`.

| Group | Tokens |
|---|---|
| Size | `--gw-textfield-height-{xs,sm,md}`, `--gw-textfield-padding-x-{xs,sm,md}`, `--gw-textfield-font-size-{xs,sm,md}`, `--gw-textfield-padding-y` (textarea), `--gw-textfield-textarea-line-height`, `--gw-textfield-touch-font-size` |
| Frame | `--gw-textfield-bg`, `--gw-textfield-fg`, `--gw-textfield-border`, `--gw-textfield-radius`, `--gw-textfield-placeholder-fg`, `--gw-textfield-duration`, `--gw-textfield-resize` |
| Focus | `--gw-textfield-ring`, `--gw-textfield-ring-offset`, `--gw-textfield-focus-border`, `--gw-textfield-focus-shadow` |
| States | `--gw-textfield-invalid-border`, `--gw-textfield-disabled-{bg,fg,opacity}`, `--gw-textfield-readonly-bg` |
| Slots | `--gw-textfield-slot-width` (default: the field's height), `--gw-textfield-slot-fg` |
| Text around it | `--gw-textfield-gap`, `--gw-textfield-label-{fg,font-size,weight}`, `--gw-textfield-description-{fg,font-size}`, `--gw-textfield-error-{fg,font-size}` |

The edge or the fill needs 3:1 against the ground behind the field, or a visible label to make it findable (TF-4); the placeholder needs 4.5:1 against the field.

## What it doesn't do

- **No suggestions.** A field that suggests as you type is `gw-combobox`.
- **No number stepping or formatting.** No up and down buttons, no thousands separators, no currency formatting as you type: the product parses and formats (on blur, if at all). A prefix like `$` goes in `textfield-start`.
- **No character counter.** A product that needs one puts it in the description and updates it, politely (`aria-live="polite"`, debounced).
