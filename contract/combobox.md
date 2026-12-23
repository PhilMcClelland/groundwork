# Contract: combobox (type to filter, pick one or several, or free text with suggestions)

Phase 1, after gw-select (`docs/components/select.md`, "Is it a select?"). These are outcomes with ids, and the conformance runner reports against them. They say what must be true, not how: a gw element, Mantine's Combobox, or a hand-built one can each pass.

The pattern is the WAI-ARIA APG editable combobox with a listbox popup and list autocomplete. Focus stays in the text box, and the active option is pointed at with `aria-activedescendant`. Three kinds share it:
- **Pick one**: type to filter a long list, and choose one value (a set filter, a printing).
- **Pick several**: each pick adds a value, shown as a chip with a remove button, and the list stays open (archetypes, tracked sets). An "add another" field whose chosen values are shown elsewhere is this kind too.
- **Free text**: what is typed is the value, and the list only offers suggestions (card search). Enter with no option active belongs to the product, such as going to a search page.

A short list with no typing is a select (gw-select), and a list of actions is a menu (gw-menu). Neither is a combobox.

## Combobox (CB)

- **CB-1 Roles and name.** The text box is `role="combobox"`, has a non-empty accessible name, and has `aria-autocomplete="list"`. Its `aria-expanded` matches whether the list is shown, and its `aria-controls` points at the list. The list is `role="listbox"` and has a name. Options are `role="option"`. In a pick-several combobox the list has `aria-multiselectable="true"` and chosen options have `aria-selected="true"`. In a pick-one combobox only the chosen option has it.
- **CB-2 Focus stays in the text box.** ArrowDown and ArrowUp move the active option. Focus doesn't move: `aria-activedescendant` names the active option, by an id in the same root. The active option is scrolled into view and marked by more than colour, and no option is a Tab stop.
- **CB-3 Opening keys.** With the list closed:
  - ArrowDown opens it on the chosen option, or on the first option if none is chosen.
  - ArrowUp opens it on the last option.
  - Alt+ArrowDown opens it with no option active.
  - Typing a character opens it, unless the product opens it only on request.
  - Opening on focus is the product's choice (off by default), and it opens with no option active: focus alone isn't a choice, so a stray Enter picks nothing. Text editing keys (Home, End, and arrow keys across the text) keep their native behaviour.
- **CB-4 Enter picks only an active option.** With the list open and an option active, Enter picks it and doesn't submit the form around it. With no option active, Enter does nothing to the list. In a free-text combobox it is the product's key.
- **CB-5 Typing filters, and the count is said.** As the person types, the options shown change. The active option resets to the first match, or to none in free text. The number of results is announced politely after typing pauses. When nothing matches, "no matches" is said and shown as text in the list, not as an option. Keys pressed while an input method is composing never move or pick.
- **CB-6 Escape, one layer at a time.** With the list open, Escape closes only the list and focus stays in the text box. With the list closed, Escape is left to the layer around the combobox (a dialog or a popover closes, TL-7).
- **CB-7 Pointer.** A press on an option picks it and focus stays in the text box. A press outside the text box and list closes the list without taking the click. A touch that scrolls the list doesn't pick.
- **CB-8 Pick one.** Picking shows the chosen label in the text box and closes the list. Leaving the text box with text that doesn't name an option puts back the chosen label, or empties the box if nothing is chosen, so the box never shows a value that isn't set. Clearing is a named control, or emptying the text where the product allows no value.
- **CB-9 Pick several.** A pick adds the value, empties the text, and leaves the list open on the same position.
  - Each chosen value is a chip with a remove button named for it ("Remove Lorwyn").
  - Backspace in the empty text box removes the last chip.
  - A removal is announced.
  - Focus goes to the text box after a chip is removed by its button, never to `<body>`.
  - At a maximum, the remaining options are `aria-disabled="true"`, and reaching it is announced.
- **CB-10 Inside layers.** The list is drawn above a modal dialog that contains it, and isn't inert (TL-4). Opening it doesn't close a popover or menu it sits in (POP-15). Escape and a press outside close only the list (CB-6, CB-7).
- **CB-11 Placement.**
  - The list is placed against the text box in the frame it is first shown, with no jump (POP-8).
  - It opens on the side with room and keeps that side while open, even as its height changes with typing.
  - Its height is capped to the room there, and past that it scrolls.
  - At 320×256 CSS px, the text box, the active option, and the list's contents can all be reached (WCAG 1.4.10).
- **CB-12 Forced colours and reduced motion.** In forced-colours mode, the active option and the chosen ones are visible (System colours, such as Highlight), and the list's edge is visible. With `prefers-reduced-motion: reduce`, the list doesn't slide or scale.

## How it is measured

The component runner (`scripts/conformance-components.mjs`) drives each case by keyboard and pointer on the six fixture pages (plain, shadow root, strict CSP, late define, React 19, Svelte 5). Announcements are read from the live region's text after each step. CB-5's composition rule dispatches `compositionstart` and a keydown with `isComposing`. The product runner matches Mantine's markup (role=combobox on the input, `aria-controls` while open) as well as gw, so a product's main can be measured before it moves.
