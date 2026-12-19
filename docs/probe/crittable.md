# Probe-theme: Crittable

Run 2026-12-19 with `node scripts/probe.mjs crittable` against the bench worktree on :8874 (`.gw-bench/crittable`, `3c66b26`).

- **Overlay:** Phil's bench edit to `crittable/pinwall.js`, which changes 2 values in the `TOKENS` literal. So "normal" means main plus that overlay.
- **Method:** product-design-context's probe-theme check (`references/verification.md`).
  - Crittable renders its tokens from `pinwall.js` `TOKENS`/`SCALE` into `:host` in its own shadow roots. So the probe patches `attachShadow` in an init script, and every new shadow root gets a `<style>` that sets all 64 `--cm-*` colour tokens to loud values, `!important` on `:host`.
  - The page loads twice normally and once with the probe, at 1200×900 with reduced motion.
  - Colour properties that paint are compared element by element, including inside shadow roots, and pixels are compared too.
- **Not probed:** elevation shadows and durations.
- **Scope:** only the tool's elements. The host docs page is not part of `--cm-*`: its chrome and its 18 unchanged values are not findings.

## Screens
Each mode is seeded through the docs page's `sessionStorage` (`crittable-site.theme`). The tool opens with its list panel and two pins showing. The thread and the options menu are opened by clicking inside the shadow root.

| Screen | Result | Unchanged tool properties |
|---|---|---|
| Light tool · list panel and pins | **fail** (JS-baked page highlight) | 1 (elevation shadow) |
| Dark tool · list panel and pins | **fail** (JS-baked page highlight) | 1 (elevation shadow) |
| Light tool · thread open | **fail** (JS-baked page highlight) | 2 (elevation shadows) |
| Dark tool · thread open | **fail** (JS-baked page highlight) | 2 (elevation shadows) |
| Light tool · options menu | pass | 5 (shadows; a checkbox's non-painting `color`) |
| Dark tool · options menu | pass | 5 (as light) |

Inside the shadow DOM, every colour that paints followed the probe in all six screens. The unchanged entries are shadow tokens (`--cm-elev-*`), which were not probed, and a checkbox `input` whose `color` doesn't paint.

![Light tool, normal and probe](img/crittable-light-tool-docs-page-0-pair.webp)
![Light tool, unchanged pixels (page chrome is out of scope; note the quote highlight)](img/crittable-light-tool-docs-page-0-mask.webp)
![Dark tool, thread open, normal and probe](img/crittable-dark-tool-thread-open-0-pair.webp)
![Dark tool, thread open, unchanged pixels](img/crittable-dark-tool-thread-open-0-mask.webp)
![Light tool, options menu, normal and probe](img/crittable-light-tool-options-menu-0-pair.webp)

## Findings

### 1. Page-level styles baked from the light literal
- **Elements:** the quote highlight `::highlight(pw-quote)` around the anchored word ("crittable" in the docs headline), `::selection` while aiming, and the aim cursor's fill.
- **Value and source:** `pinwall.js:2396-2397`. `CURSOR_FILL = TOKENS.light.accent`, and `pageText` interpolates `TOKENS.light.halo` (and `SCALE['pin-ink']` for the cursor stroke) into a document-level sheet as literals.
- **Should use:** focus.halo and accent, resolved for the tool's current theme.
- **Class:** raw value (a token literal baked in by JS).

This is the only colour the tool paints that ignores both the probe and the theme. In the screenshots the highlight stays the light yellow under the probe and with the dark tool. A host page can't reach it with a token override either. One open question: the highlight sits on the host page, so whether it should follow the tool's theme or the page's ground is a design call. Today it follows neither.

**Counts by class:** raw value 1 (three uses from one source); wrong role 0; content 0 (avatars are generated from `--cm-av-*` and followed the probe); third-party 0.

### Wrong-role review
Each landed probe colour was mapped back to its role through `classify()`. Then the role family was checked against the property. Namespaced paints (`cm.pin`: the pins' ink and paper; `cm.text` author names; avatar inks) were checked by hand and paint what their names say. Choices within one family are not judged. The family check flagged these uses, and each is intended:
- The options-menu checkboxes draw their border and tick in `--cm-accent-ink` and `--cm-on-accent`.
- The unread `span.dot` is a 7 px dot filled with `--cm-accent-ink`.
- The panel's hairlines use `--cm-border-hair`.

**No wrong-role uses found.**

## Not checked
- The composer (Add note) and the sort and filter popover.
- Pin drag and lift, and mark animations.
- The banner and the editor.
- Hover and focus states.
- Coarse-pointer sizes.
- The cursor itself, which headless screenshots don't capture: its fill comes from source (finding 1).
- The tool on a dark host page.

## Suggested entry for `spec/GLOSSARY.md`, section 13 "Known drift"
For a later local branch. Pushing to the public repo needs Phil's OK.
- **Page-level colours are baked from the light theme.** `pinwall.js:2396-2397` writes `TOKENS.light.accent` (the aim cursor) and `TOKENS.light.halo` (the `::highlight(pw-quote)` quote highlight and `::selection` while aiming) into the document sheet as literals. They don't follow the dark theme or a host's token override, and they are the only colours the tool paints outside `var(--cm-*)`. Found by the probe-theme run, 2026-12-19. Open question: should the page highlight follow the tool's theme or the host page's ground?
