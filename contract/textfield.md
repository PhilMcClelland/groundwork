# Contract: text fields (text, search, number-like, and multi-line inputs)

Phase 1, after the choice controls. These are outcomes with ids, and the conformance runner reports against them. They say what must be true, not how. A native input styled by `src/textfield.css`, Mantine's TextInput, or a product's own field can each pass.

A text field is a native `<input>` (text, search, email, url, tel, or a number typed as text with `inputmode`) or a `<textarea>`. The browser already does typing, selection, the caret, autofill, undo, the form value, and what a screen reader hears. Groundwork draws the frame around it, the label, the description, the error, and an icon or a control at either end.

A field that opens a list of suggestions is a combobox (gw-combobox). A choice from a fixed list is a select (gw-select). Neither is a text field, though both share its look.

## Text fields (TF)

- **TF-1 Name, description, and error.** Each field has a non-empty accessible name: a visible `<label>` pointing at it, or `aria-label` when nothing visible names it. A placeholder is not a name: it disappears as the person types, and some screen readers don't read it. Text that explains the field is tied to it with `aria-describedby`. A field in error has `aria-invalid="true"`, and its error message is tied to it with `aria-describedby`, so a screen reader reads the message with the field.
- **TF-2 Pointer.** A press anywhere on the field's frame, including on an icon at either end, puts the caret in the field. A control in the frame (a clear button) does its own job instead, and is a target of at least 24 by 24 CSS pixels or has that much room around it (WCAG 2.5.8). A press on the label focuses the field.
- **TF-3 Focus.** A focused field shows where the caret is, whether it got focus from the keyboard or a press: an outline, a border change, or both, at 3:1 against what's around it (WCAG 2.4.13's contrast, for 2.4.7). No container clips it (IE-10).
- **TF-4 Edge.** The field's edge or fill, the part that shows where to type, is 3:1 against what is behind it (WCAG 1.4.11), or its visible label makes it findable without that. The placeholder text is 4.5:1 against the field (WCAG 1.4.3): it's text, even if it's a hint.
- **TF-5 Growing.** A multi-line field that grows with its text starts at its minimum height, grows a line at a time as lines are added, stops at its maximum and scrolls from there, and shrinks again when lines are removed. It doesn't jump on the first keystroke.
- **TF-6 Touch.** On a touch screen the field's text is at least 16 CSS pixels, so iOS doesn't zoom the page when it takes focus, and the field is at least 24 CSS pixels tall.
- **TF-7 Forced colours.** In forced colours (Windows contrast themes) each field still shows its edge, its focus, and its error state (a thicker edge, not colour alone).
- **TF-8 Error in words.** An error is said in text beside the field, not only by a red edge (WCAG 1.4.1, 3.3.1), and the text says what to do ("Enter a number, like 4.50"), not only that something is wrong.

Disabled fields are exempt from TF-3, TF-4, and TF-6's size (WCAG 1.4.11 exempts inactive components), but keep their name (TF-1).
