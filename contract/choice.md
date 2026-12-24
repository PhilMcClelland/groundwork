# Contract: choice controls (checkbox, radio, switch, segmented control)

Phase 1, after gw-select. These are outcomes with ids, and the conformance runner reports against them. They say what must be true, not how. A native input styled by `src/choice.css`, Mantine's Checkbox, or a hand-built `role="checkbox"` can each pass.

The four are one family because each is a native `<input>` that the browser already makes work: Tab, Space, arrow keys within a group, a press on its label, form submission, and what a screen reader hears. Groundwork only draws them. The look a person sees has to say the same thing the input says.
- **Checkbox**: on or off, or mixed for a "select all" over a partial set (`indeterminate`). Used for choices that take effect with the rest of a form or list, and for picking several.
- **Switch**: on or off, taking effect at once (a setting, a view filter). A checkbox with `role="switch"`, so a screen reader says "switch, on".
- **Radio**: one of a few choices, each with room for a label or a picture.
- **Segmented control**: one of two to five short choices shown side by side as one bar (a view, a mode). A group of radios, one Tab stop, arrow keys move and choose.

A list of choices that opens from a field is a select (gw-select). A pick-one in a menu is a menu radio (gw-menu). Neither is a choice control.

## Choice controls (CH)

- **CH-1 Role, name, and state.** Each control is a native input (or has the matching role) with a non-empty accessible name: a `<label>` around it or pointing at it, or `aria-label` when nothing visible names it. A switch is `role="switch"`. A segmented control is a group (`role="radiogroup"` or a `<fieldset>`) with a name, and each of its choices is a radio. Text that explains a control further is tied to it with `aria-describedby`, and is not also part of its name: a label that wraps the description too names the input with `aria-labelledby` on the label text. The state a screen reader reads (checked, not checked, mixed, disabled) is the state the person sees.
- **CH-2 Keyboard.** Each checkbox and switch is one Tab stop and Space turns it on or off. A group of radios and a segmented control is one Tab stop, on the chosen choice (or the first if none is chosen), and the arrow keys move to the next choice and choose it. A disabled control is skipped.
- **CH-3 Pointer.** A press anywhere on a control's label, its text as well as its box, does what Space does. A press on the label of a disabled control does nothing. The target a person can press, the label with its box, is at least 24 by 24 CSS pixels, or has that much room around it (WCAG 2.5.8). A control that is pressed inside a row or a tile does not also act on the row (the product stops the press, as for any control in a row).
- **CH-4 State shown by more than colour.** A checked checkbox shows a tick, a mixed one a dash, a checked radio a dot, and an on switch has its thumb at the end. A segmented control's chosen choice has a filled ground that sets it apart from the others by 3:1 against the bar, or a second difference besides colour (weight, a border). Each control's edge or fill, the part that shows where it is, is 3:1 against what is behind it (WCAG 1.4.11), or its label makes it findable without that.
- **CH-5 Mixed.** A checkbox set to mixed shows a dash, and is read as mixed. Pressing it sets it on or off as the product decides, and if the product keeps it mixed (a save that's still busy), it shows mixed again, never a tick the input doesn't have.
- **CH-6 Focus ring.** A focused control shows the product's focus ring from the keyboard (`:focus-visible`), around the box or track, or around the chosen segment. No container clips it (IE-10). A press with a pointer shows none.
- **CH-7 Forced colours.** In forced colours (Windows contrast themes) each control still shows its state: the browser's own checkbox, radio, or switch, and the chosen segment in the system's highlight colours.
- **CH-8 Touch.** On a touch screen the target stays at least 24 by 24 CSS pixels, and a tap on the label works as a click does, with no double-tap delay and no layer over it taking the tap.

## How it is measured

`lib/choice-check.mjs`, run by `scripts/conformance-components.mjs` on each fixture page, drives each control by keyboard and pointer and reads back the input's state, its accessible name, and what is drawn: the computed tick, dot, and thumb (`::before`), and the chosen segment's ground against the bar. The focus ring sweep (IE-10) covers every control. `scripts/choice-engines.mjs` draws the controls in Chrome, Firefox, and WebKit and counts the pixels of the tick, the dot, and the thumb on and off, since `::before` on an `<input>` is something engines could disagree on.
