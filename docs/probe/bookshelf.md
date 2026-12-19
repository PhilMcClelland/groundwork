# Probe-theme: Bookshelf

Run 2026-12-19 with `node scripts/probe.mjs bookshelf` against the bench worktree on :8873, which uses groundwork's stub library on :8876.

- **Worktree:** `.gw-bench/bookshelf`, `919123c`.
- **Overlay:** Phil's bench edit to `bookshelf/frontend/src/app.css`, which changes 1 value. So "normal" means main plus that overlay.
- **Method:** product-design-context's probe-theme check (`references/verification.md`).
  - Each colour token gets its own loud value, `!important` on `:root, .theme-dark`. These are the `@theme` roles, the dark block, and the `--cat-*` colours: 53 of the 55 candidates resolve on these pages.
  - Each mode is seeded through `/__gw/seed`, as the bench does.
  - The page loads twice normally and once with the probe, at 1200×900 with reduced motion.
  - Colour properties that paint are compared element by element, and pixels are compared too.
- **Not probed:** shadows and durations.

## Screens

| Screen | Result | Unchanged colour properties | Unchanged pixels |
|---|---|---|---|
| Light · library (`/`) | pass | 0 | 0% |
| Dark · library (`/`) | pass | 0 | 0% |
| Light · book dialog (`/book/3`) | pass | 0 | 0% / 1% / 2.3% (covers) |
| Dark · book dialog (`/book/3`) | pass | 0 | 0% / 1% / 2.3% (covers) |
| Light · reading log (`/log`) | pass | 0 | 0% |

Every colour property that paints changed under the probe, in both modes. That includes the plant illustration, which is a mask painted in a token colour, and the generated covers' frames. The few unchanged pixels are cover images (content) that shifted between loads.

![Light library, normal and probe](img/bookshelf-light-library-0-pair.webp)
![Dark library, normal and probe](img/bookshelf-dark-library-0-pair.webp)
![Dark book dialog, normal and probe](img/bookshelf-dark-book-0-pair.webp)
![Reading log, normal and probe](img/bookshelf-light-reading-log-0-pair.webp)

## Findings
**No raw values.** The only things that kept their colour are cover images, which are content (ok).

**Counts by class:** raw value 0; wrong role 0; content 1 (covers); third-party 0.

### Wrong-role review
Each landed probe colour was mapped back to its role through `classify()`. Then the role family was checked against the property. Namespaced paints (`--color-stamp` on the read stamps) were checked by hand. Choices within one family (strong vs muted ink, page vs raised) are not judged. The family check flagged these uses, and each is the intended pattern:
- **Outline pills** on the series and status badges, top right of a cover: the border uses the same ink as the text (`--color-info-ink`, `--color-muted`).
- **Reading-progress track:** a 4 px bar with `bg-line`.
- **`.rule-label::after` rule:** uses `--color-line-strong`.
- **Generated cover frame:** the inset border uses `--color-on-solid`, on a solid cover colour.

**No wrong-role uses found.**

## Not checked
- Magazines, sheet music, shopping, admin, and settings.
- The book dialog's menus: the download Popover and `BookAdminMenu`.
- Sheet and toasts.
- Hover and focus states.
- Phone widths.
- Dark reading log: the bench serves the log in light only.

## Suggested entry for `docs/design-context/surfaces.md`, "Known drift"
None to add. If the section records sweeps, one line would do: "Probe-theme run 2026-12-19 (groundwork `docs/probe/bookshelf.md`): library, book dialog, and reading log, in light and dark; every painted colour follows a token."
