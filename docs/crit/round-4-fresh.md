NOT CLEAN: 2 blocking

Fresh review, 2026-12-18; crit/ not read. Verified true: Snowlands `index.css:3`, `motion.test.ts:31`, `CardNameLink.tsx:44-51`; Crittable `DECISIONS.md:414`, `page-footprint.md:3`, README:17, `export_design_system.js --check`; portfolio `CLAUDE.md:11`, `system.md:141`, `decisions.md:37`; `ThreadBlock.jsx:110,128`; `sync-crittable.sh:9-10`; Bits UI emits `data-state`. Two claims fail.

## Blocking

**B1. The top-layer policy misdescribes Bookshelf, and its default mechanism there rests on that error.** README:80, 92, 108, 285.
- No Undo toast exists in Bookshelf. `BookDetailModal.svelte:153` and `BookEditForm.svelte:95` are `toast.error(...)`, and `lib/toast.js` has only error, notice, done, and working. The approved pattern is toast plus inline confirm, no Undo (`decisions.md:98-102`). So "already approved in Bookshelf" (README:108) is false. Undo exists only in Crittable (`pinwall.js:1844-1847`) and Snowlands (`UndoMessage`).
- The Bits UI dialog is not "non-modal". `ui/Dialog.svelte:4` says "Modal dialog: focus trap, Escape, outside click". Bits UI defaults `trapFocus = true` (`dialog-content.svelte:24`) and `interactOutsideBehavior = "close"` (`dismissible-layer.svelte:9`); `src/` overrides neither. A click on a toast control fired from inside the dialog probably dismisses the dialog, and Tab can't reach the toast. That likely fails outcomes 1 and 5, yet README:92 lists this setup as "known to pass" and makes it Bookshelf's default. (Unverified in a browser.)
- **Fix:**
  - Restate the Bookshelf case as "a Dismiss control fired from inside an open Bits UI modal".
  - Move the mechanism to "unverified, measured in Phase 1". Name the remedy: an `onInteractOutside` exemption for the toaster, or the Toaster rendered inside the dialog portal.
  - Cite Crittable and Snowlands for Undo.
  - If the plan adds Undo to Bookshelf, flag it against `decisions.md:98`.

**B2. The agent layer has no phase and no exit, so "Phase 0 delivers the alternative whole" (README:36) is false.**
- Generated metadata (README:26), `AGENTS.md`, role-token and raw-control lints, and the `gw` CLI appear only in "For agents" (README:183-191), in no Plan step or exit, so no phase delivers the opposing case's tooling half.
- **Fix:**
  - Add a Phase 0 step for lint and `AGENTS.md`, with the exit "the lints run in each product's CI, and `AGENTS.md` passes its length and path test".
  - Add to Phase 1: "metadata is generated for the three contracts; `gw docs <contract>` returns it".

## Concerns

- **C1. Bookshelf has no dev data** (README:168). Add a fixture database and covers as a Phase 0 step, modelled on Snowlands' `ui-stub-backend.py`.
- **C2. The Snowlands stub doesn't cover decks, league, community, or the dashboard** (`.claude/skills/verify/SKILL.md:16`). Gate A's matrix is blind where `CardNameLink`, League divs, and tables live. Make "add fixtures for matrix surfaces" a Phase 0 exit.
- **C3. The Bookshelf exit test is vacuous for a value edit** (README:216). `tokens.test.js` scans only `.svelte` and `.js` files. Add a token-pair contrast check.
- **C4. Phase 0 promises "no behaviour changes", but the tuple rule (README:208) regenerates Snowlands' hand-tuned shades** (`theme.ts:15-91`). It also doesn't name the index, and `theme.ts:104` sets no `primaryShade`. Require round-trip identity (adapter, then generate, then unchanged values) before any write-back, and pin index 8.
- **C5. Shared CSS has no path into Crittable.** It is build-free, and constructed sheets can't `@import`. Give the CSS the same source-edit plus `--check` treatment as the tokens, or limit Crittable to contracts and tokens. Make the Phase 3 "size unchanged" exit a byte budget.
- **C6. Gate A is asymmetric.** The shared route counts 2 adoptions against the local route's ×*n*, which biases toward shared when *n* is 3 or 4. Count *n* adoptions.
- **C7. "Zero unmapped" (README:215) can be met by dumping everything into `pf.*`**, and it conflicts with "unmappable means an open question" (README:139). Report the namespace counts, and have Phil accept the open questions.
- **C8. Phase 4's "LCP no worse than today's" has no baseline.** Record the method, device, and run count in Phase 0.
- **C9. Phase 1's "parity or better" in blind picks has no count.** State the number of pairs and the threshold.
- **C10. Bench notes (README:182) won't work across products.** The products run on different localhost ports, so they are cross-origin, and Crittable reads same-origin frames only (`DECISIONS.md:414`). Proxy all products under one origin.
- **C11. Drift reinvents product-design-context's `check_design_context.py --ack`.** It wins over Fern; extend it.
- **C12. `light-dark()` (README:34) isn't on Crittable's 2023 floor** and isn't in the `@supports` list. `@scope` can't be reliably gated by `@supports`; keep base rules outside it.

## Nits

- README:106 says "(3 and 2)", but the matrix shows 2 and 2, and motion (4) is the highest count.
- `site.css:21-94` holds about 37 custom properties, not about 42.
- Bookshelf deploys when a branch merges to `main` (`CLAUDE.md:3`), not on push.
- The DTCG file and `sample/` client put Groundwork's role names in a public repo.
