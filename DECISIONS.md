# Decisions

Phil's calls, in his words, with what each one covers. Open decisions are listed at the bottom. Agents don't settle them.

## 2026-12-18: start Phase 0
- **Phil:** "Sounds good. Keep track in a repo and then giv'r"
- **Covers:** creating this repo and doing Phase 0 of `docs/plan.md`.
- **Does not cover:** D0, the Gate A numbers, Gate B, D3, D4, or making the repo public. Phase 0 is the same under either D0 option, so those are asked together at the end of Phase 0, before Phase 1.

## 2026-12-18: in-place write-back (implementation choice, not Phil's call; recorded so it can be reviewed)
- **What:** write-back edits token values in place in each product's existing token file: Bookshelf `app.css`, Snowlands `index.css` + `theme.ts`, portfolio `tokens.css`, Crittable `pinwall.js` `TOKENS`/`SCALE`. The plan described generated files or marked blocks instead.
- **Why:**
  - No file moves, so each product's guards (`motion.test.ts`, `tokens.test.js`, style lint) keep reading the files they read today.
  - The comments that carry each token's reason stay beside it.
  - The first write-back is identical by construction.
- **Cost:** a writer per file format. Each writer is proven by the round-trip check: parse, then regenerate with no edits, and the result must be byte-identical.

## 2026-12-18: bench overrides without a product client (implementation choice). SUPERSEDED same day, see "bench worktrees" below
- Was: reverse-proxy each product under one origin (`/p/<product>/`) and set overrides on the same-origin frame.
- Why it was dropped: Snowlands hard-codes `API_BASE = '/api'` and Vite serves `/@vite/client` and `/src/` from absolute paths, so path-mounting breaks them; and any override stylesheet has to reproduce each token's scope (`html:has(> body.case)`, `.theme-dark`, `@media`, `[data-scene]`), which is the cascade bug class the bench exists to avoid.

## 2026-12-18: D0, shared components; themes and semantics stay per product
- **Phil:** "I don't particularly care about getting these feeling like they're on the same system. Rather, I want them to be different themes and semantics, but sharing the same underlying components, which we'll define"
- **Covers:** D0. The products share one component implementation that we define; each product keeps its own theme (token values and expression) and its own semantics (its own role names and product model). Making the products look or feel alike is a non-goal.
- **Changes in the plan:**
  - "Shared implementation is earned, not assumed" (Gate A as a cost gate) no longer applies. Shared is the default; what remains to decide is which components, in what order, and how one implementation reaches four stacks.
  - The shared interface between components and products is each component's token API, not ~125 shared role names. Each product binds the component tokens from its own semantic tokens. The role mapping built in Phase 0 stays as a map of what exists, not a naming target.
  - Gate B (Snowlands and Mantine) becomes a question of how Mantine's components give way to the shared ones, not whether.
- **Does not cover:** the implementation route across React, Svelte, vanilla, and Crittable's no-build shadow DOM; the component list; Gate B, D3, D4, or public/private.

- **Refined, same day:** "Referring to product-design-context's philosophy, I'm thinking the different products can share different subsets of a component layer, but provide their own semantics / domain models / canonical compositions"
  - The component layer is a superset; each product adopts the subset it needs, and nothing is adopted for uniformity's sake.
  - Each product keeps its own product layer: product model, semantic tokens, object components (`<OfferPrice>`, `<Cover>`), and canonical compositions, approved per product.
  - Per product-design-context's layer tags: `[component]` and `[visual]` rules move up into Groundwork, where the components are shared; `[product]` rules stay in each product's design context.

## 2026-12-18: nothing reaches product mains or sites until Phil says so; Snowlands and Bookshelf cut over before the portfolio
- **Phil:** "nothing ships to main for those products / gets deployed on their normal sites until I say so. I want to see this working before the real cutover, and even then, snowlands and bookshelf before portfolio"
- **Covers:** every product (Snowlands, Bookshelf, portfolio, Crittable). Adoption work lives on branches and is shown working in the bench (and its worktrees) first. Merging to a product's main, and deploying to its normal site (including portfolio staging), each wait for Phil's word per product. Cutover order: Snowlands and Bookshelf, then the portfolio. Crittable's timing is his call too (D5).

## 2026-12-18: implementation route, web components over controllers
- **Phil:** "That sounds right. document and get an adversarial crit" (to native elements, plain controllers, anatomy CSS, and thin wrappers, vendored per product, with Crittable taking the core directly); then "webcomponents?", and "yup" to the answer: light-DOM `gw-` custom elements over controllers, shadow DOM only for leaf components, Crittable on controllers and CSS inside its own shadow root.
- **Covers:** the route in `docs/plan.md` ("Why web components, and where they stop"). Crit details (vendoring layout, layer order, Escape handling) are the plan's, not his.

## 2026-12-18: D5, Groundwork code may be vendored into crittablejs under MIT
- **Phil:** "MIT's good."
- **Covers:** the controllers and CSS Crittable adopts may live in the public crittablejs repo under its MIT licence.
- **Does not cover:** pushing to crittablejs or tagging a release; each push to the public repo still waits for his OK, and cutover timing stays his.

## 2026-12-18: Gate B, D4, public, and --dim
- **Phil:** "gate B your recco, d3 say more, d4 consider if needs rework but yes, groundwork public eventually once it's mostly stable for a first cut, dim yep we should fix"
- **Gate B:** Snowlands' Mantine dialogs, menus, and input dropdowns move as a family per surface, surface by surface (the recommendation).
- **D4:** yes, turn on the portfolio's drafted CI, after checking whether the drafts (`design/ci-drafts/`, written 2026-11-26) need rework. The rework comes to him as a diff before anything is switched on; staging deploys from it still follow the cutover rule.
- **Public:** `groundwork` goes public once it's mostly stable for a first cut. Until then it stays private.
- **--dim:** fix the portfolio's `--dim` (3.3:1 on paper against 4.5). The value is still his OK under the portfolio's token rule; the proposal (`--a-dim` .5 → .62, one alpha on every ground) is a bench edit for him to look at.
- **Still open:** D3 (he asked for more).
- **--dim value (same day):** "yep, that dim fix works": `--a-dim` .5 → .62. Lands on a portfolio branch; deploys follow the cutover rule. He also asked why there's both a muted and a dim (proposal: retire `--dim`, below in Open).

## 2026-12-18: portfolio --dim retired into --mut
- **Phil:** "yep to cleaning up" (after comparing branch `gw/retire-dim`, served at 127.0.0.1:8879, with `--dim` at .62).
- **Covers:** every `var(--dim)` becomes `var(--mut)`; `--a-dim` and the `--dim` definitions go; `system.md` and `surfaces.md` say why. Supersedes the .62 value. The style-lint message change rides along in the same branch.
- **Does not cover:** merging or deploying; branch `gw/retire-dim` (portfolio-art-log, 7e89856a) waits for his word, staging first.

## 2026-12-18: D4, portfolio CI and deploys
- **Phil:** "D4: deployments - suggest. I want promotion to be very intentional, and staging to be easy; tests: always desktop; access?; recco me", then, to the recommendation: "1 yes, 2 yes, 3 yes, 4 ah, skip for now. obscurity is enough for the moment"
- **1, tests:** always on the desktop runner, on every PR and every push to `main`.
- **2, staging:** CI on the desktop deploys every green push to `main` to staging through `deploy.sh`, plus a manual "preview this branch" dispatch. PRs never deploy.
- **3, production:** only `promote.yml`, only the commit staging shows, gates re-run, through `deploy.sh`, behind a GitHub Environment with Phil as required reviewer (fallback if his plan lacks it: a laptop command only he runs). Agents never start or approve a promotion: a `CLAUDE.md` rule plus a hook that blocks it from agent sessions (guard code, approved here).
- **4, Access on staging:** skipped for now; obscurity is enough. Read as covering the noindex backup too, since it was part of 4.
- **Built on a branch** in portfolio-art-log; nothing merges or is switched on until he says. The setup only he can do (clips bucket and tokens, GitHub secrets and variables, runner registration) is listed for him.

## 2026-12-18: first real write-backs, one per product
- **Phil:** "you can make a suggestion for each of the others, yeah", then "y" to: Snowlands table rows read `var(--card)` / `var(--accent)` (no visual change); Bookshelf light `faint` `#8b948c` → `#808a82` (icons clear 3:1); Crittable `text-hint` takes `text-meta`'s value in both themes.
- **Where:** made as bench edits, then branches from the bench worktree's diff: Snowlands `gw/wb-table-rows` (draft PR #1206), Bookshelf `gw/wb-faint` (draft PR #100), Crittable `gw/wb-text-hint` (local only; public repo). Portfolio's is `gw/retire-dim`. None merges until Phil says.

## 2026-12-18: production moves on Phil's yes, not by his hand
- **Phil:** "I don't mind doing as we've been, with my consent allowing promote rather than me running the command"
- **So:** an agent may dispatch the portfolio promote, or a production rollback, once Phil has said yes to that commit in the conversation, quoting him in the command (`# phil-ok: "<his words>"`). The global promote-guard (mac-setup abb48fb) refuses it without that, and always refuses answering a pending deployment. No required reviewer on the `production` Environment. Applied on `gw/ci`.

## 2026-12-19: D3, no build step
- **Asked:** "D3 blocks step 2 ... My recommendation is still no build step. Each product copies the plain JS and CSS files in, so there's nothing to compile, version, or break between products. The typings would be checked-in `.d.ts` files, regenerated by a script. OK?"
- **Phil:** "ya"
- **Covers:** Groundwork's core and components ship as plain ES modules and CSS, vendored as-is (no bundler, no transpile, no package build). React and Svelte typings are checked-in `.d.ts` files a script regenerates, and a test fails when they're stale. Crittable stays build-free, which is what the plan's D3 asked.
- **Does not cover:** products' own builds (Vite in Snowlands and Bookshelf, `build.mjs` in the portfolio) are untouched.

## 2026-12-19: guard code for the rest of Phase 0, as drafts
- **Asked:** whether to prepare a short contributor guide per product with a test that checks it, a raw-token lint for CSS, a raw-control lint, and a contrast test per product, as draft PRs, one per product, for one review sitting.
- **Phil:** "ya"
- **Covers:** preparing them on branches (Crittable local only). Each is guard code: none merges, and none is pushed to crittablejs, without his word on its diff.

## 2026-12-19: portfolio Groundwork work on one long-running branch
- **Phil:** "Do the portfolio work on a long running branch. I want to keep going, but won't be able to get it to safe confidence today. I'll need images and or video. I'm on remote today"
- **So:** the portfolio side of Groundwork lives on `gw/portfolio` in portfolio-art-log, off main, with `gw/retire-dim` and `gw/guards` (#97) folded in, and one draft PR whose body lists each part. It collects work over days; main is merged in at checkpoints; pushes only at checkpoints (each runs `test.mjs` on the one runner). Nothing merges or reaches staging until he says. An exception to the portfolio's short-branch rule, for this work only.
- **Review is by files sent to him** (stills for looks, short clips for behaviour), not localhost URLs.

## 2026-12-19: portfolio component calls, and a blanket contrast rule
- **Asked (portfolio, five calls):** keep the lightbox's × close button; speech lines start on keyboard focus and on a tap; first tap on a citation link only shows its tooltip (a second tap follows the link); the citation tooltip's look (a still to follow); the guard edits for vendored files (allowlist, hash check in build.mjs, style-lint exemption). Then the five remaining portfolio conformance failures fixed on the branch.
- **Phil:** "1 yes, but still stay in the branch till I eventually review."
- **So:** all of it lands on `gw/portfolio` only; nothing merges until he reviews.
- **Asked (contrast misses found by the guard tests):** decide each, or a blanket rule: "fix anything under the minimum unless the dimming is deliberate, and write those down as accepted".
- **Phil:** "2 blanket."
- **So:** per product, a draft branch changes the failing token values to clear the minimum with the least visible move; a miss whose dimming the product's docs call deliberate is instead recorded as accepted, with that doc as its source. Value changes still reach him as diffs with before/after stills; nothing merges without his word (cutover rule).

## 2026-12-19: stack convergence, selective
- **Phil:** "We can refactor crittable snowlands etc to share a stack if appropriate", then "Yep" to the recommendation below.
- **Component layer:** already shared (plain JS and light-DOM web components, D3). Crittable sets the floor: it runs inside other people's pages, so it stays tiny, framework-free, isolated, and build-free.
- **Snowlands:** keeps React; **retiring Mantine is a stated goal**, piece by piece as Groundwork components land (the probe showed Mantine's colours overriding its tokens; the baseline put most of its accessibility gaps in Mantine-era patterns). Gate B's per-surface moves are the mechanism.
- **Portfolio:** stays static (strict CSP, LCP tracked).
- **Bookshelf:** keeps Svelte for now.
- **Reopened later, with evidence:** whether Bookshelf and Snowlands share one app framework, decided at Phase 2's Ledger by measuring how painful sharing compositions across React and Svelte is. If painful, Bookshelf to React is the smaller rewrite.
- **Reaffirming D0 (same day):** "All else being equal, I'd like a shared component set but systems that differ by product in the other layers (semantics etc)". So when a product needs behaviour a shared component lacks, extend the shared component rather than fork it; a product keeps its own only with a stated reason in `adoption.json`.
- **Converge now, cheaply:** one tool per job (Vite, Vitest, Playwright, one lint setup), one token format (DTCG), one guard set (router test, colour lint, contrast test).

## 2026-12-21: review page answers (24 decisions)
Asked on the Groundwork review page (https://claude.ai/artifact/XhV1Ew17rpauZffVbUjAnR), each card with a before/after and a recommendation. Phil's answers, verbatim:

```
p-tooltip: Change it (note what) — The link doesn't need a tooltip. It's just a link
p-underline: Every source link
p-wrap360: Keep the wrap
p-email: Drop the tooltip
p-flow: Keep
b-focus: Keep new
b-canon: Re-approve all
b-bits: Drop it
b-check: Add it
b-native: Use that wording
b-warn: Amber with dark text
b-toasts: Approve
b-faint: Approve
s-pink: Approve
s-fills: Approve with the ice hover fix
s-oos: Accept
s-keys: Approve
s-btn: Accept plain buttons in the lint
s-grid: Keep
s-rows: Approve
c-toggles: Approve with the saving cue
c-hint: Approve and push
c-highlight: Host page
g-guards: Approve all
```

- **So:** each is applied on its existing branch or draft PR. "Approve" approves the change and its design; it is not the cutover word. Merging to a product's main (and deploying) still waits for Phil to say so, Snowlands and Bookshelf before the portfolio (2026-12-18 rule).
- **c-hint "Approve and push":** push the Crittable branch to the public repo and open a PR; merging it is still his word.
- **b-canon "Re-approve all":** the Bookshelf canonicals citing replaced components (book dialog, menus, toaster, sheet motion, cover flight) are re-approved by name, with these words on their Approved lines.

## 2026-12-21: review page round 2 answers
Phil, verbatim:

```
r2-cite: Looks right
r2-email: Looks right
r2-test: Push it
r2-warn: Looks right
r2-swipe: It's approved
r2-ice: Looks right
r2-agents: Approve
r2-tog: Not right (note) — I'd imagine it to be centre-aligned w/ the dot beside. is it? higher?
r2-quote: Looks right
r2-lint: Approve
```

- **r2-test:** the portfolio test.mjs fix (guard code) is pushed on gw/portfolio.
- **r2-swipe:** Bookshelf's Swipe row is an approved canonical, stamped with his words on #104.
- **r2-agents, r2-lint:** guard/doc edits approved (Snowlands AGENTS.md controls line; Crittable colour-lint entry for the host-page highlight).
- **r2-tog:** open: measure the spinner against the unread dot and centre it.

## 2026-12-21: Groundwork goes public, unlinked for now
Phil: "groundwork public, but just won't like to it publicly for now" (read: won't link to it publicly).
- **So:** the repo will be public (MIT, D5), but nothing public links to it yet: the philmcclelland.com docs page describes Groundwork without a repo link until he says.
- **Blocker found before flipping:** history holds `docs/probe/img/portfolio-paper-case-page-flow-1-{pair,mask}.webp`, a capture of the locked Flow case page. Locked captures never go public, so the visibility flip waits until those are removed from history (filter-repo + force-push, after running agents finish) or a clean public repo is cut. Phil chose the history scrub ("1", 2026-12-21): filter-repo out the two images once the running agents finish, recheck all history, then flip to public.
- **Done 2026-12-21:** both images filtered out of all 78 commits (backup bundle kept locally); every commit rechecked for locked captures, secrets, and personal details (none); MIT LICENSE added; repo flipped to public. From now: no force pushes, history is public. Still not linked from anywhere public.
- **Rule from now:** probe and bench captures of locked pages (Flow, App Platform) are never committed; `scripts/probe.mjs` must skip them.

## 2026-12-21: a menu highlights its first item only when opened from the keyboard
Phil (round 4, r4-menufocus), verbatim: "Only from the keyboard. A menu still moves focus to its first item on open, but the first item shows the highlight only when the menu was opened from the keyboard. Opened with a mouse or a tap, no item is highlighted until the user presses an arrow key or hovers."
- **How:** gw-menu still focuses the first item on every open (APG). The highlight is styled on `:is(:focus-visible, :focus:hover)`, never bare `:focus` (`src/menu.css` forced colours; products' item styles, `docs/components/menu.md`, Highlight). Browsers give script focus `:focus-visible` only after a keystroke, so no modality tracking in the component: checked in Chrome, Firefox, and WebKit (Playwright builds of the last two). `:focus:hover`, not `:hover`, so only one item is ever lit.

## 2026-12-21: round 6 answers (gw-popover)
Phil, verbatim:

```
r6-pop: Approve
r6-radios: Yes
r6-blur: Leave it open: "Aren't you misinterpreting the rule? Like, wouldn't tabbing while focus is captured wrap back around until dismissed? Or what's actually the common pattern here?"
r6-arrow: No arrow
r6-narrow: Product chooses
r6-plan: Go, price grid first
r6-push: Push freely. You may push Groundwork's main, but never force-push, never commit private material, and never put the portfolio docs page's address in the repo.
```

- **r6-pop:** gw-popover is approved as built. Placement by script (`placeAgainst`), `popover="manual"`, and info-only content leaving focus on the trigger were part of the component he saw, not asked one by one, so they stand as built and can still change without touching a product.
- **r6-blur, "Leave it open": a popover stays open when focus leaves it.** Focus-out close is removed. Tab still goes trigger → content → the control after the trigger (`showPopover({ source })`), with no trap. It closes on Escape, an outside press, its close part, or the trigger. Escape from the page beside it closes it and leaves focus where it is; from inside, focus goes to the trigger. POP-11 now says this ("Tab goes on from the trigger, and it stays open until dismissed").
  - **His question, answered.** Yes, the earlier recommendation misread WCAG 2.4.11. Its understanding doc doesn't count content the user opened as obscuring a focused control when the user can dismiss it without moving focus, and Escape does that from anywhere. Tab wrapping around until dismissed is the *modal* pattern: it is what gw-dialog does (DLG-4), because the page behind a modal is off limits. A popover is non-modal, so the page beside it stays reachable and Tab goes on. That is the whole difference between the two. Common practice, checked locally: Mantine's Popover defaults to `trapFocus: false` and stays open on blur (`@mantine/core` Popover.mjs), and the native `popover` attribute's light dismiss closes on a press outside or Escape, never on focus moving.
  - **Measured:** fixtures 88/88 on all six pages (shadow 87 + 1 n/a). Two negative controls fail POP-11 and nothing else: a Tab wrap inside the popover ("never left (trapped)"), and the old focus-out close put back ("it is then closed").
  - **A product closing it on a hand-off:** a control that opens a dialog ("Manage tags…") sets `open = false` in its own handler; POP-14 still brings focus back to the trigger.
- **r6-radios "Yes":** single-choice popovers (Snowlands' FilterButton ×4, the mobile sort, Bracket) become gw-menu with `menuitemradio` items.
- **r6-arrow "No arrow":** gw-popover has no arrow. A product asking for one later can copy gw-tooltip's optional arrow.
- **r6-narrow "Product chooses":** the component never switches to a sheet by itself. A product that wants a bottom sheet on phones uses gw-dialog `sheet` there (Snowlands keeps each surface's current choice).
- **r6-plan:** the Snowlands price grid moves first, as one family (gw/overlays-grid, on #1212).
- **r6-push:** Groundwork's main is pushed freely from now on. No force pushes, no private material, and never the portfolio docs page's address.

## 2026-12-21: round 8, one popover at a time (r8-one)
Phil, verbatim: "Yes" (r8-one).
- **Asked:** opening a gw-popover closes any other open gw-popover, except one it is nested in. The reason given: it is what the browser's own `popover="auto"` does, and since gw-popover now stays open when Tab leaves it (r6-blur), a keyboard user could Tab to the next toolbar button and stack a second panel over the first. Menus already behave this way (they close on Tab).
- **How (POP-15):** in gw-popover, since it uses `popover="manual"`. Nested is HTML's popover-ancestor rule: an open popover that contains the new one, or contains its trigger, in the flat tree (through shadow hosts), and that one's ancestors in turn. A child kept inside its parent and a child rendered elsewhere whose trigger sits inside the parent both count. Closing a popover closes the ones nested in it. The others close with gw-toggle reason `'other'` and no gw-beforetoggle, since native light dismiss can't be refused either (no product listens for gw-beforetoggle on a popover today; Snowlands uses it on dialogs only). Core 0.5.0.
- **Not covered:** a gw-menu opened while a gw-popover is open, or the reverse. Neither closes the other. Answered in round 9 (r9-menupop), below.

## 2026-12-21: round 9, menus and popovers one at a time together (r9-menupop)
Phil, verbatim: "Yes" (r9-menupop).
- **Asked:** should opening a gw-menu close an open gw-popover it isn't inside, and opening a gw-popover close an open gw-menu, with POP-15's nesting exception (a menu opened from inside a popover keeps the popover open, and the reverse)? The reason given: to a person both are the same thing, a panel off a button, so one rule should hold across them. Today, with a popover open, Tab on to a menu button and Enter stacks the menu over the popover.
- **How (POP-16):** one shared rule in `src/core.js` (`closeOtherPanels`, `closeNestedPanels`), called by both gw-menu and gw-popover, in place of gw-popover's own copy; a layer joins with `panel: true`. One function so the two can't drift. Nesting is POP-15's popover-ancestor rule unchanged, now over menus and popovers alike. The one closed gets gw-toggle reason `'other'`, which gw-menu now has too (same word as gw-popover's, so one reason means one thing across the family); not cancelable. Closing a menu closes what is nested in it, so a popover opened from a menu item needs `data-gw-keep-open` on that item. A press in a gw layer opened after a menu (a popover from its item, rendered outside it) no longer closes the menu, as gw-popover already did (POP-13). It follows from one rule that a programmatic open of one gw-menu also closes another open gw-menu (by a person's click or Tab, the first menu had closed already). Core 0.6.0.

## 2026-12-24: the Ledger (Phase 2 step 1), six calls
Phil, verbatim, to the six recommendations from `docs/ledger/research.md` §5: "Yes, though I'll likely want to consolidate bookshelf's stack eventually".
- **So:** (1) the Ledger is built in Groundwork now, though Snowlands is its only tabular consumer; (2) IndexRow is its own CSS part, sharing the Ledger's tokens; (3) subgrid content mode is in v1 (Orders' items go under the parent's columns); (4) desktop first, the five Snowlands phone lists move one at a time after; (5) DataTable's expand-in-place is rebuilt on the Ledger with Collection as its production consumer; (6) Bookshelf stays on Svelte for now and shares through parts, a controller, and thin wrappers.
- **Not settled:** the "eventually" on Bookshelf's stack. A later consolidation (one framework for Bookshelf and Snowlands) is expected; the wrapper line counts from Bookshelf's IndexRow slice are the evidence to bring when it comes up. Nothing in Groundwork should assume either framework.
- **Order:** contracts LG-1..12 against main first (Wishlist, Orders, Community on the stub), then `ledger.css` + `ledger.js`, then Collection desktop as the first slice.

## 2026-12-21: focus rings are never clipped (IE-10)
Phil, verbatim, holding a Snowlands PR whose popover footer showed only the top edge of the "Manage all tags…" button's ring: "The clipped focus rings are bad. They need to accommodate the controls presentation - inset or similar".
- **So:** IE-10 in `contract/interactive.md`, measured by the conformance runner on every Tab stop it reaches and every control inside each open dialog, menu, and popover it opens, products and fixtures alike. The fix for a control flush with a clipping edge is an inset ring (negative `outline-offset`) or room around it, in whichever CSS draws the ring.

## 2026-12-29: swipe rows are a contract, not a part (rounds 33 and 33b)
- **Asked:** round 33 (a contract and checker, a shared part in code, or per product), then round 33b with the contract text, the checker's results, and the gap it found.
- **Decided:** Phil, verbatim: "r33-part: Contract and checker" (2026-12-28); "r33b-contract: Approve SW-1 to SW-4 / r33b-guards: Approve" (2026-12-29).
- **So:** `contract/swiperow.md` SW-1..4 is approved: direction first, a cancelled swipe never acts, a swipe is not a tap, and another way to every action (a long press is a gesture). Groundwork ships no swipe part; products keep their own code, look, distances, and meanings, and `scripts/swiperow-check.mjs` measures them on their stubs. A shared part can follow if a third product needs swipe rows.

## Open (Phil's)
- None.

## 2026-12-18: bench edits are an overlay, applied by name
Edits live in `tokens/<product>.edits.json` as `{from, to}` keyed by set.name, never in the generated DTCG. Write-back re-reads the target checkout and refuses where the source no longer says `from`. Why: offsets recorded from a moving main checkout would splice into the wrong text, and a re-read would wipe tuning (advisor, 2026-12-18).

## 2026-12-18: a role is edited where its value is set
The editor follows var() to the token that holds the value, and an expression's inputs are its controls. Why: replacing `var(--mantine-color-dark-7)` with a hex splits Snowlands' page from Mantine's body; the portfolio's greys are the ink at stepped alphas (`--a-*`), so a grey is tuned at its alpha.

## 2026-12-18: bench worktrees (implementation choice)
- **What:** each product runs from its own git worktree (`~/Documents/Code/.gw-bench/<product>`, branch `gw/bench-<product>` from main, never committed). A bench edit is written into it by `planWriteBack`, the code a real write-back uses, and the product's own server shows it (static now; Vite with HMR for Snowlands and Bookshelf). The bench reads a product from its worktree, not the main checkout, whose working copy other agents change without committing.
- **Why:** the preview is what a write-back would ship, by construction: no override layer, no scope reconstruction, no injected client, nothing in product code. Found on day one: the portfolio main checkout said `--a-mut:.68` uncommitted while main said `.7`.
- **Cost:** a worktree per product (deps symlinked for Vite products); CSS-only edits reload rather than hot-swap for static products. Crittable notes on the bench pages come later, by loading Crittable into each served page, not by a proxy.
