# Crit round 2 (adversarial), 2026-12-18

**Verdict: NOT CLEAN: 2 blocking**

Spot-checks of new claims:
- `motion.test.ts:31-38` reads `index.css` as text.
- `export_design_system.js:8` already has a `--check`.
- The portfolio's ←/→ are real `<button>`s with `aria-label` (`lightbox.js:20-21`).
- Most `title=` props in Snowlands belong to Mantine `Modal`, `EmptyState`, and `Section`, not native elements.
- Crittable DECISIONS.md:414 records modal inertness as observed behaviour.

## Round-1 blockers
- **B1 (opposing case):** resolved. Phase 0 delivers the alternative whole, and shared code is gated.
- **B2 (top layer):** partly resolved. A policy now exists, but its toast mechanism is wrong (B1-new).
- **B3 (Crittable reach):** resolved. Crittable takes contracts, tokens, and CSS, with no global element names, and keeps its `tagName`.
- **B4 (build step):** resolved. Crittable stays build-free with a `--check`, and the build step is decision D3.
- **B5 (write-back):** resolved in structure. It has a step (README:191) and an exit (README:196); gaps are under C2.

## Blocking

**B1-new. The top-layer policy prescribes a mechanism Crittable already watched fail.** README:79 offers "`popover="manual"` shown after the dialog" for a toast with Undo. Crittable observed that outside an open modal "a raised tool is seen but not clicked" (spec/DECISIONS.md:414). The alternative, a toast inside the dialog, vanishes when the action that fired it also closes the dialog (delete, Remove from Continue reading).

*Fix:* the simplest policy is that a dialog that can fire an Undo toast stays non-native (Bits UI today, z-index stacking, which works). If a native modal is wanted, put the toast inside the topmost modal and move it out on close. Use `moveBefore` with a remove-and-append fallback, since Safari support isn't assured. Show the flight clone only after `showModal()`, because top-layer order is insertion order. Add a conformance test: "Undo still clickable after the dialog that fired it closes."

**B2-new. Gate A isn't checkable as written.**
- The first clause can't be reached. Phase 1 step 3 fixes every failure locally, and the exit requires "suite runs green in each product's CI" (README:202-204). So "still fails in 2+ products after a first local fix" (README:208) can't be true at gate time.
- The second clause compares local lines already spent against an *estimate* of a shared implementation that doesn't exist, with no estimating method.
- That leaves no checkable route to shared code, which is the superset and bleeding-edge part of Phil's ask.

*Fix:* run Gate A on the measured matrix at step 2, before any local fixes. Count failing products per contract. Estimate both costs one stated way (for example, a one-product spike each way). Add a maintenance clause: the same contract regresses in 2+ products within N months.

## Concerns
- **C1. The reframing only satisfies the ask if Phil accepts it.** "Component layer" now means contracts plus CSS plus conformance, with implementation staying per product. That meets his ask only if he accepts it as a decision (D0). Under the rubric it is not blocking, because there's no "owner's ask" category. D0 should state what he gives up: no shared components or native bleeding edge unless Gate A earns them.
- **C2. Write-back feasibility per product:**
  - **Snowlands.** A generated *import* breaks `motion.test.ts`, which expects `--duration-*` and `--easing-*` in `index.css`. Changing it is a guard-code edit, which is Phil's call. Cheaper: regenerate a marked block inside `index.css` in place, so the test is untouched.
  - **Crittable.** Passing `--check` means rewriting the `TOKENS` literal in hand-written `pinwall.js`. Say so.
  - **Where Crittable's DTCG file lives.** If it sits in private `groundwork`, the public repo can't run its `--check` or the conformance CI. Keep Crittable's DTCG file and its tests in crittablejs, and have groundwork read them.
  - **Bookshelf.** A generated `@theme` file imported into `app.css` works under Tailwind 4.
- **C3. Shared CSS doesn't cross "for free" (README:24).**
  - Specify where the `gw` layer sits, since Snowlands already layers Mantine between Tailwind's layers (`index.css:3`).
  - Bits UI already emits `data-state`, so the anatomy attributes need a namespace.
  - Shared CSS uses no `@scope` or anchor positioning outside `@supports`, so it stays valid on Crittable's 2023 floor.
- **C4. A blind comparison can't judge invisible fixes.** Phase 1's "blind picks show parity" doesn't fit keyboard and touch-path fixes. Use the conformance result for those, and keep Compare for visible changes.

## Nits
- **N1.** The "real control" row covers 2 products, not 3: the portfolio's step buttons are real.
- **N2.** "~105 native `title=`" (README:45) is my round-1 naive count. Roughly 20-30 are on native elements; the row's count of 2 stands.
