# Crit round 1 (adversarial), 2026-12-18

**Verdict: NOT CLEAN: 5 blocking**

Spot-checks that held: BookEditForm.svelte:184 vs lib/cover.js:11-14 (bug real); CurrentlyReading.svelte:87,128; CardNameLink.tsx:44-51 + card-info-sheet.tsx:21 (click only, no keys); manaSymbols.ts:3-22 emoji; pinwall.js 3328 lines, TOKENS :498, constructed sheets :1007-1016, attachShadow :1024; lightbox.js:53-57 (no Tab trap); phil-light.js:21-23 endless rAF; portfolio CLAUDE.md:11,13; sync-crittable.sh:9-10 copies `demo2/`; crittable-shopify has no commits; κ 0.08 (evals README:25). Browser dates (invoker Safari 26.2, anchor Firefox 147, `@scope` Firefox 146) look plausible.

## Blocking

**B1. The opposing case isn't beaten, and Gate A can't decide it.** README:37 sets the bar: share a component only where the same behaviour fails in two or more products. None of the bugs in README:20 meets it. Each is in one product. Two are outside the shared layer's reach: the admin delete is Polaris (README:53), and the stale storefront copy needs a re-sync, not a component. Cover is declared L5 (README:85) but counted as shared evidence. "All four ship their own … toast, inline confirm" is false: the portfolio has neither. Snowlands and Bookshelf already run overlays on Mantine and Bits UI, which trap focus. Every cited bug is also fixed product-side under "Do regardless" (README:159-164), which is the alternative working. The Phase 1 Bookshelf target has no overlay bug at all. Gate A's metric is still an open question (README:196), so "falsifiable early" (README:31) isn't true yet. The doc also never weighs the alternative's strongest form: a shared behaviour contract plus a conformance test suite (axe, keyboard, touch path, focus return) run against each product's own components.
*Fix:* build a behaviour × product matrix (works, broken, or absent, with file:line). Choose Phase 1 only from rows that fail in two or more products. Compare against the conformance-suite variant. Fix Gate A's numbers before Phase 1 starts.

**B2. The Bookshelf Phase 1 swap breaks approved behaviour, so "call sites don't move" is false.** A native modal `<dialog>` sits in the top layer and makes the rest of the page inert. Two things break:
- The Toaster sits above dialogs by z-index (`app.css:207-208`, `Toaster.svelte:18`), and toasts fire from inside the open dialog (`BookDetailModal.svelte:153`, `BookEditForm.svelte:95`). Under a modal `<dialog>` they'd render beneath it and be unclickable. That breaks the approved toast-plus-inline-confirm pattern (decisions.md:96-102).
- The cover-flight clone is appended to body (`coverFlight.js:61`), so it would fly under the dialog. That breaks approved canonical.md:72 and surfaces.md:66.

Crittable's DECISIONS.md:414 already records this platform behaviour.
*Fix:* give L1 a top-layer policy: toasts as `popover=manual`, the flight inside or above the dialog, and a rule for where portals mount. Add "flight lands; toast Undo clickable while the dialog is open" to Phase 1's exit.

**B3. As written, L1/L2 can't reach Crittable.** The overlay family is built on popover and top layer, which Crittable tried and rejected for its own UI (DECISIONS.md:410-414: it moves into the page's dialog instead). The "stateful custom elements" would also register global names in a host page's `customElements` registry. That's a page-footprint change (docs/page-footprint.md enumerates everything the tool does to a page) and a collision risk between versions. Crittable already avoids that with a configurable `tagName` (pinwall.js:5). Scoped registries aren't on Crittable's floor ("2023 or later", page-footprint.md:3). So the claim at README:64, "the only form that reaches a strict-CSP embed", is unsupported for the #1 accelerator.
*Fix:* state that Crittable consumes L3/L4 and the anatomy CSS only, with no `gw-*` element definitions. Or require tag names derived from `tagName`, and raise the footprint change as a flagged decision.

**B4. "Compiled into the single file as now" (README:146) is false.** Crittable's README.md:17 says "There is no build step", and `pinwall.js` is hand-written source; `scripts/` has no build. Phase 3 silently adds a build step to a public no-build library.
*Fix:* keep `pinwall.js` hand-written and check parity against the DTCG file (extend `export_design_system.js --check`). Or raise a build step as decision D3.

**B5. Write-back has no step and no exit, so tuning never lands in Snowlands or Bookshelf.** Phase 0 builds Surfaces, Tokens, Drift, and Compare (README:129) but not Write-back (README:109). The adapters only *read* `theme.ts`, `index.css`, and `app.css`, and no phase moves those two products onto generated tokens. That leaves Phil's "persistent sandbox to fine-tune" unmet for half the products.
*Fix:* add write-back to Phase 0 as a reverse-mapped diff into product files. Exit criterion: one bench edit produces a product diff that passes `motion.test.ts` and `lib/tokens.test.js`.

## Concerns

- **C1.** Light-DOM custom elements must never add or move children that React or Svelte own, or reconciliation breaks (README:60). Make that a contract rule with a test.
- **C2.** Mantine portals its dropdowns and notifications to body, so they'd be inert inside a Groundwork modal Dialog. This matters for Gate B and any Snowlands Dialog work.
- **C3.** Snowlands Phase 1 adds a third tooltip system beside `title=` and Mantine Tooltip (69 uses). Check that Mantine Tooltip's default events actually open on touch, and if they don't, include those too. "Bundle size not larger" (README:136) will likely fail while Mantine stays; say so up front, or measure per route.
- **C4.** L1 is "fixed" but rests on features that are only newly available. Say which code carries the fallbacks on Crittable's 2023 floor and the portfolio's floor. A "current evergreen" floor for Bookshelf also conflicts with the e-ink rework.
- **C5.** Crittable's bench client must live in `sample/`, never in `pinwall.js`; otherwise it becomes a host-theming channel. The portfolio's client must stay out of `allowlist.mjs` and the CSP hashes. Phase 0 step 3 names PRs for Snowlands and Bookshelf only.
- **C6.** The portfolio's `design/system.md` was approved as "a stable system" on 2026-12-17 (design/decisions.md:37). Phase 4 rebases it. Flag that, and adopt its role names in the contract.
- **C7.** Phase 0's exit "the contract expresses all four identities" needs a measure: 100% of product tokens mapped to a shared role or a declared namespace, with zero unmapped. Phase 4's "no duplicated component CSS" needs a stated measure too.
- **C8.** The evals "defaults" finding (README:20) is about contrast from themes. That supports the token layer as much as shared components.

## Nits

- **N1.** "Three keep a `docs/design-context/`" (README:20): only two do. The portfolio uses `design/` and Crittable uses `spec/`. This also affects the C1/C2 file-layout plan.
- **N2.** Bookshelf Popover "decisions, #57" (README:178): decisions.md has no Popover entry. The rule is surfaces.md:70, PR #42.
- **N3.** `scripts/overlap.py` (README:147): the real path is `spec/private/overlap.py` (CLAUDE.local.md:9).
- **N4.** Snowlands brand rule 3 reads "wears the grid's row" (brand.md:29), not "uses".
- **N5.** ThreadBlock delete lines are :110 and :128, not :108 and :125. The `title=` count of 82 doesn't reproduce (a naive grep gives 105).
