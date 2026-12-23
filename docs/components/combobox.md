# gw-combobox

Type to filter, then pick one value, pick several, or type free text with suggestions. It follows the WAI-ARIA APG editable combobox with a listbox popup: focus stays in the text box, and the arrow keys move an active option that `aria-activedescendant` points at. Contract: `contract/combobox.md` (CB-1 to CB-12). Code: `src/combobox.js`, `src/combobox.css`.

## Is it a combobox?

It was designed from what Snowlands keeps on Mantine after its selects moved to gw-select: four searchable pick-ones (the printing picker and three set filters), four pick-severals (archetypes, tracked sets, hidden treatments, and tag filters), an "add another printing" field, and three card searches that take free text.

| What the person does | Use |
|---|---|
| Picks one from a short list they can read at a glance | `gw-select` (a native `<select>`) |
| Types to find one in a long list (sets, printings) | `gw-combobox` |
| Types to find several, each shown as a chip (archetypes, sets to track) | `gw-combobox multiple` |
| Picks and adds to a list shown somewhere else ("Add another printing") | `gw-combobox multiple`, with the chips rendered where the list is |
| Types anything, with suggestions as they type, and Enter searches (card search) | `gw-combobox free-text` |
| Ticks a few options from a short list, with no typing | a `gw-menu` of `menuitemcheckbox` items with `data-gw-keep-open`, or checkboxes in a `gw-popover` |
| Runs an action | `gw-menu` |

## Use

```html
<gw-combobox multiple max="10">
  <label for="sets-in">Sets</label>
  <div data-gw-part="field">
    <span data-gw-chip data-value="lrw">Lorwyn <button type="button" aria-label="Remove Lorwyn">×</button></span>
    <input id="sets-in">
  </div>
  <div role="listbox" aria-label="Sets" popover="manual">
    <div role="option" data-value="lrw" aria-selected="true">Lorwyn</div>
    <div role="option" data-value="mor">Morningtide</div>
    <!-- when nothing matches: <p data-gw-part="empty">No matching sets</p> -->
  </div>
  <div data-gw-part="status" role="status"></div>
</gw-combobox>
```

The element supplies the behaviour, and every child is the product's:
- **The product** renders the input, the options that match, the chips, and the empty text. It does the filtering, any limit, and any async search, and it applies what the events report. React, Svelte, and plain DOM each do this their own way (`fixtures/components/`: `react-app.jsx`, `Combo.svelte`, `combo-product.js`).
- **The element** adds `role="combobox"`, `aria-autocomplete`, `aria-expanded`, `aria-controls`, and `aria-activedescendant`. It handles the keys and the pointer, opens and places the list in the top layer, and keeps the active option valid as the options change. It writes announcements into the empty status part. It never adds or removes children.

### Events

None bubble, so listen on the element (React 19: `ongw-pick`; Svelte 5: `ongw-pick`).

| Event | Detail | What the product does |
|---|---|---|
| `gw-pick` | `{ value, label }` | Pick one: set the value and show `label` in the input. Pick several: add a chip and empty the input. Free text: usually set the text. |
| `gw-remove` | `{ value, label }` | Backspace in an empty input: remove that chip. The element has already said "{label} removed". |
| `gw-leave` | `{}` | Pick one, focus left: put back the chosen label, or empty the input if nothing is chosen. The box never shows a value that isn't set (CB-8). |
| `gw-toggle` | `{ open, reason }` | Nothing required. Useful for loading async results only while open. |

A chip's own remove button is the product's. After removing, call `combobox.announce('Lorwyn removed')` and move focus to the input, never leaving it on `<body>` (CB-9).

### Attributes

- `multiple`: pick several. A pick leaves the list open and empties the text. Backspace in an empty input asks to remove the last `[data-gw-chip]`.
- `max="n"`: with `multiple`, reaching n chips is announced. The product marks the remaining options `aria-disabled="true"`.
- `free-text`: what is typed is the value. No option is active until an arrow key moves to one, so Enter belongs to the product, for example to go to a search page. The product's Enter handler skips an event that is `defaultPrevented`: that Enter picked an option. The element handles keys in the capture phase, so this holds wherever the product listens (on the input, or React's and Svelte's root). Don't test `aria-activedescendant` instead: the pick has already cleared it by the time a root listener runs. The product calls `preventDefault()` on its own Enter if the input is in a form.
- `open-on-focus`: open the list as soon as the input takes focus. Use it when picking from the list is the only reason to be in the field, as with Snowlands' archetype popover (round 13, "Keep it open"). Off by default, because a field you Tab through shouldn't open a list in your way. It opens with no option active, so a stray Enter picks nothing; an arrow key or typing makes one active.
- `placement="top"`: open above the field when there is room there, else below (default: below, else above). For a field low on the screen, such as a phone's bottom bar, where the on-screen keyboard covers what is below. The list keeps the side it opened on while it is open either way.
- `results-text`, `one-result-text`, `removed-text`, `max-text`: the announcement wording, with `{n}`, `{label}`, and `{max}` replaced. Defaults: "{n} results", "1 result", "{label} removed", and "Maximum of {max} chosen". "No matches" is the empty part's own text.

### Keys

| Key | List closed | List open |
|---|---|---|
| ArrowDown | Opens on the chosen option, or the first | Next option (wraps) |
| ArrowUp | Opens on the last | Previous option (wraps) |
| Alt+ArrowDown | Opens with none active | — |
| Alt+ArrowUp | — | Closes |
| Enter | Nothing (free text: the product's) | Picks the active option. Doesn't submit the form |
| Escape | Goes to the layer around it (a dialog closes) | Closes only the list |
| Tab | Moves on | Closes the list and moves on. Nothing is picked |
| Backspace in an empty input | Pick several: removes the last chip | The same |
| Typing | Opens it and filters | Filters. The active option resets to the first match (none in free text) |

Home, End, and arrows across the text keep their native behaviour. Nothing moves or picks while an input method is composing.

### Inside other layers

The list is `popover="manual"`, kept a DOM descendant of the element (no portal):
- **In a gw-dialog**, it is drawn above the dialog and isn't inert (TL-4).
- **In a gw-popover**, opening it doesn't close the popover, since it isn't a panel (POP-15).
- **Escape** with the list open closes only the list (TL-7).
- **A press outside** the list closes only the list, and the dialog or popover around it stays (core.js: its layer is marked `press` and `list`).

### Placement

The list lines up with `[data-gw-part=field]` (the chips and input together), or with the input if there is none. Its minimum width is that box's width. It opens below (or above, with `placement="top"`) when there is room, else on the other side, and keeps that side while open even as typing changes its height. Its height is capped to the room there, and it scrolls past that.

## Tokens

| Token | Default |
|---|---|
| `--gw-combobox-bg` / `--gw-combobox-fg` | `Canvas` / `CanvasText` |
| `--gw-combobox-border`, `--gw-combobox-radius`, `--gw-combobox-shadow` | `1px solid CanvasText`, `0`, `none` |
| `--gw-combobox-padding` | `0.25rem 0` |
| `--gw-combobox-offset`, `--gw-combobox-viewport-margin` | `4px`, `8px` |
| `--gw-combobox-max-height` | `20rem` |
| `--gw-combobox-active-bg` / `--gw-combobox-active-fg` | `Highlight` / `HighlightText` |
| `--gw-combobox-duration` | `0s` (a fade only, and none under reduced motion) |

The active option is also outlined, so it isn't marked by colour alone (CB-2). In forced-colours mode the active option is Highlight with an outline, and chosen options have a dashed outline (CB-12).

## Measured

`scripts/conformance-components.mjs` runs `lib/combobox-check.mjs` on all six fixture pages (plain, shadow root, strict CSP, late define, React 19, Svelte 5): pick one, pick several with max, free text with async results, one inside a gw-dialog, and one inside a gw-popover with `open-on-focus`. Negative controls, each failing only its outcome:

| Removed | Fails |
|---|---|
| The list's `list` layer flag | CB-10 and TL-7 in a popover |
| `preventDefault()` on Enter | CB-4 (the form submits) |
| `preventDefault()` on an option press | CB-7 (the input blurs) |
| Keeping the side while open | CB-11 |
