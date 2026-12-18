# Crit round 3 (adversarial), 2026-12-18

**Verdict: CLEAN**

Spot-checks:
- Bookshelf `tokens.test.js` scans only `.svelte` and `.js` files, so a generated CSS file isn't flagged.
- Snowlands `motion.test.ts` regexes `index.css` as text, so the marked block works.
- Crittable CI already runs `smoke_test.py` (`.github/workflows/check.yml`).
- The portfolio's `site.css` `:root` holds about 42 more role tokens (lines 21-94).

## Round-2 blockers
- **B1-new: resolved.** The contract states outcomes (README:85-88). It lists mechanisms that pass, and names the manual popover over a modal as the one that fails (:96). Non-modal stays the Bookshelf default, which matches today's Bits UI.
- **B2-new: resolved.** Gate A now runs on the measured matrix before any fixes (:220-221), with *n*, two trials, a threshold, and a regression clause. That can be checked.

## Concerns
- **C1. Gate A's shared trial leaves out the cost that matters most.** Both trials run "in the same product" (:232), so the shared route's second binding never gets measured. With *n* ≥ 2 the products span React and Svelte, and that cross-framework cost was the original risk.
  - Worked example: at *n* = 2, shared wins at ≤ 1.33× one local fix. Yet it still owes a second adoption on another stack.
  - *Fix:* the shared trial counts the build plus adoption in two products on different stacks. Or add a measured per-adopter cost × (*n*−1).
- **C2. Gate A has two units and no rule for combining them.** "Changed lines plus tests added, and agent-hours" (:234) doesn't say which metric decides, or whether both must pass.
  - *Fix:* name one primary metric, or require both to satisfy the inequality.
- **C3. The flight mechanism is worded loosely.** "A flight clone is inserted after `showModal()`" (:93) isn't enough. A clone appended to `<body>` after `showModal()` still paints under the modal. It has to enter the top layer: shown as `popover="manual"` after `showModal()`.
  - The outcome test at :87 would catch this. Fix the wording so nobody builds the wrong thing first.
- **C4. The portfolio's read adapter misses half its tokens.** Phase 0 reads and writes only `tokens.css` (:201, :209). The second role layer in `site.css:21-94` (about 42 tokens, mostly `color-mix` derivations, copied in `pitch/base.css`) is never read.
  - That leaves "zero product tokens unmapped" (:214) vacuously true for the portfolio, and the bench can't tune those roles.
  - *Fix:* include the `site.css` `:root` in the adapter. Write-back either targets it too, or Phase 4 first moves those roles into `tokens.css` (which already says "the grounds' values are in tokens.css").
- **C5. Crittable will have two token exports.** It already generates `design-system/project/tokens.json` from `pinwall.js`. A second DTCG file means two formats to keep in step.
  - *Fix:* have `export_design_system.js` emit the DTCG file itself, so `--check` compares one artifact.
- **C6. Moving the toaster with remove-and-append isn't free.** Where `moveBefore` is missing, remove-and-append restarts animations and drops focus from a focused Undo. Add "focus stays on Undo across the move" to the outcome tests.

## Nits
- **N1.** Snowlands' "matching tuples in `theme.ts`" needs its own marked block, because Mantine's ten-shade tuples aren't one-value-per-role. Say how one role edit maps onto a tuple index.
