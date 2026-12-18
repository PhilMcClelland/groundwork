NOT CLEAN

Version 2, round 2, 2026-12-18. This reviews `docs/plan.md` at `4957bde` against round 1, the new DECISIONS entries ("nothing reaches product mains or sites until Phil says so" and "implementation route"), and the product code at the same commits as round 1. Nothing was built or run.

All five round-1 blocking items are resolved in substance, and so are most concerns. Two new problems block: one comes from the revisions (the open-state contract), and one I missed in round 1 (how bindings resolve under scoped themes). The new no-merge rule also leaves a gap in the bench, listed as a concern (C-F).

## Round-1 items

- **B1 (product CI and the private repo): resolved.**
  - Vendored copies are self-contained: a manifest, a standalone checker, docs, and conformance tests (plan:65-72). Tag matching is audited from the Groundwork side (plan:72).
  - The Bookshelf fixture moves into Bookshelf (plan:268), and every test is "self-contained in its product's repo" (plan:267).
  - What's left is a path detail, in C-A below.
- **B2 (mixed overlays and Escape): resolved for dialogs and Bits UI; partly open for Mantine.**
  - The family rule now covers every portalling product, including tooltips and input dropdowns (plan:154).
  - Escape is the seventh outcome (plan:140-142).
  - Bookshelf's two Popovers and Sheet move in one branch (plan:274).
  - Snowlands' tooltips move together, and the Mantine-modal surfaces they land on must pass Escape first (plan:275).
  - The `Portal target` option is in Gate B (plan:293).
  - The Snowlands mechanism has two holes, in C-B.
- **B3 (bindings and the portfolio's one-token-file rule): resolved.** Bindings live in place (plan:186), and Phase 0 step 4 now matches DECISIONS (plan:242-246). A new problem with *how* in-place bindings resolve is N2.
- **B4 (shared rules overriding product compositions): resolved.**
  - The ownership table splits rules by their reason (plan:26-29).
  - "Roles as API" is gone.
  - "For agents" says Groundwork describes what a component can do, not when to use it (plan:225).
- **B5 (Crittable's adopter-facing `AGENTS.md`): resolved.** The router goes in `CLAUDE.md`, and `AGENTS.md` is exempt (plan:226, :253). `crittablejs/CLAUDE.md` is 33 lines, so a router fits under 60.
- **C1 (Crittable code route): resolved,** with options and a recommendation (plan:305-308). One wording point is in the Nits.
- **C2 (open state): addressed, but the stated contract can't hold for popover-based components.** See N1.
- **C3 (toaster move): resolved** (plan:146).
- **C4 (Safari `closedby`): resolved** (plan:33).
- **C5 (layer order): resolved per product** (plan:74-78). An import-order caveat is in C-C.
- **C6 (guards against vendored files): resolved** (plan:80-83, :272).
- **C7 (Bookshelf "Native dialogs are banned"): resolved** (plan:274).
- **C8 (states routes): resolved** (plan:214, :283).
- **C9 (bounded blind picks): resolved** (plan:279, :288).
- **C10 (two tooltip systems): resolved** (plan:275).
- **C11 (prefix): resolved.** The prefix is fixed at `gw-` (plan:57).

## Blocking

### N1. "The element does not close itself" can't be true for native popovers, which Menu, Popover, Tooltip, and Toggletip are built on
- **Evidence:**
  - Plan:58 says that on Escape or an outside click, the element "fires a cancelable `gw-close-request` and does not close itself; the product sets `open` to false". Plan:33 builds on native `popover`, which does its own light dismiss.
  - A `popover="auto"` hides itself on Escape and on an outside click. The hide can't be cancelled: `beforetoggle` is cancelable only when opening.
  - Dialogs only partly help. Their Escape `cancel` event runs through close watchers, which let a page cancel only when it has a fresh user activation. A second Escape closes the dialog anyway.
  - So in React, which re-sets a prop only when its value changes, the product's `open` stays `true` after the browser has closed the popover. Setting `open` to `true` again changes nothing, so the product can't reopen it.
  - That is exactly the round-1 C2 test the plan adopted: "close by Escape, then reopen from product state" (plan:58). It will fail for every popover-based component.
- **Fix:** state the model per kind of component. Either:
  - **(a)** The product's state mirrors the browser's. The element closes natively and fires `gw-toggle` after the fact; the product must apply it to its state (`onGwToggle={e => setOpen(e.detail.open)}`). Conformance tests that the mirror is applied. This is the standard pattern for native popover in React and Svelte, and it keeps native light dismiss and stacking. Or:
  - **(b)** Controlled components use `popover="manual"` with light dismiss in the controller. The cost is that the controller also reimplements the auto-popover stack (nested menus) and the dialog's Escape.
  - Recommend (a) for Popover, Menu, Tooltip, and Toggletip. Choose for Dialog separately, because `cancel` is sometimes cancelable. Either way, rewrite plan:58 so the conformance test matches what the platform allows.

### N2. In-place bindings resolve at `:root`, so scoped themes don't reach gw components
- **Evidence:**
  - A custom property's computed value has its `var()` already substituted where it is declared, and descendants inherit that resolved value.
  - Bookshelf keeps light values in `@theme` (`src/app.css:13-128`) and redefines the same variables under `:root[data-theme="dark"], .theme-dark` (`app.css:148-149`).
  - `.theme-dark` "pins a region (readers, players, the bulk bar) to the dark values whatever the page theme is" (`app.css:10-11`).
  - Suppose the binding is written once, as plan:186 says ("Bookshelf's `app.css` `@theme`"), for example `--gw-menu-bg: var(--color-surface)`. A gw menu or tooltip inside the bulk bar or a player then inherits the light surface, already resolved at `:root`, inside a dark region. The page's other utilities, which read `var(--color-surface)` at the element, go dark around it.
  - The contrast test checks "each of the product's modes" (plan:188), which are page modes, not scopes, so it won't catch this.
  - The portfolio has the same pattern. `[data-scene=…]` redefines `--g` on chapter sections, not on the root (`site.css:959-962`; `index.html:196`, `:216`, `:235`). Scopes on the root element itself are fine, because substitution happens on that same element: `html:has(> body.case)`, `:root[data-theme="dark"]`, and `@media` on `:root`. The bug is only in scopes set on descendants.
- **Fix:**
  - The in-place writer emits each binding in every selector block that redefines a semantic token it references: Bookshelf's light block and its `:root[data-theme="dark"], .theme-dark` block, and the portfolio's `[data-scene]` blocks. The round-trip proof covers this.
  - Add a conformance case that renders an adopted component inside each product's scoped region (Bookshelf `.theme-dark`) and checks its bound contrast pair there.
  - Extend the contrast test from modes to scopes.

## Concerns

- **C-A. Vendored paths must sit inside each build context.**
  - Plan:65 says "`vendor/groundwork/`" in the product. Bookshelf's image builds with context `./bookshelf` (`docker-compose.yml:5`), and the Dockerfile copies only `frontend/`, `*.js`, `routes/`, and the like (`bookshelf/Dockerfile:10-17`).
  - A copy at the repo root is missing from the image and is outside Vite's root (`bookshelf/frontend`).
  - Name the path per product: `bookshelf/frontend/vendor/groundwork/`, `frontend-react/vendor/groundwork/`, `portfolio-v3-local/vendor/groundwork/`, and `crittable/` per Phase 3.
- **C-B. The Snowlands Escape mechanism breaks the light-DOM rule and misses Mantine's dropdowns.**
  - Setting `data-mantine-stop-propagation` "on the focused element" (plan:141) writes an attribute onto a node React owns. Plan:56 allows only `data-gw-state` and listed ARIA attributes. It also puts Mantine knowledge into shared controllers, which shouldn't know about any product's library.
  - Mantine's Popover and Menu dropdowns close on Escape in capture, through `closeOnEscape`, which never checks that attribute (`@mantine/core/esm/core/utils/close-on-escape/close-on-escape.mjs`; `components/Popover/PopoverDropdown/PopoverDropdown.mjs:70-80`). A gw tooltip inside a Mantine dropdown therefore closes the dropdown too. Tooltips move before Gate B, and at least one `title=` tooltip sits inside a dropdown today (`components/proxies/editor/SlotTile.tsx:178`, `:187`).
  - **Fix:** make the Escape guard a product-side adapter that Snowlands passes in (`define({ onLayerOpen })`, or a small Snowlands hook). Add "gw tooltip inside a Mantine dropdown" to the Escape fixtures in Phase 1 step 2.
- **C-C. Layer order depends on import order.**
  - Adding `gw` to Snowlands' `@layer` statement (plan:75) works only if `index.css` is evaluated before any vendored file that declares `@layer gw`. A layer first seen earlier keeps its earlier position.
  - Bookshelf's statement has to come before `@import "tailwindcss"` (an `@layer` statement is allowed there).
  - Have conformance assert the computed layer order (an anatomy rule that a utility should beat).
- **C-D. The checked paste needs import-free sources.**
  - Plan:306 has the checker "compare the paste with the vendored source". ES-module controllers carry `import` and `export`, which can't be pasted into `pinwall.js`'s IIFE unchanged.
  - Either author controllers as import-free factories so the paste is verbatim, or say that the checker compares after a stated transform.
- **C-E. Branch CI means draft PRs.** Snowlands' CI runs only for pushes to `main` and pull requests into `main` (`.github/workflows/tests.yml:3-7`). Bookshelf's runs tests on pushes to `main` and on any pull request (`.github/workflows/deploy.yml`, `on:`). So "CI runs on branches" (plan:281) means draft PRs in both. Say so. For Crittable, TRACKER keeps branches local without Phil's OK, so its "in CI" exits (plan:266) also need his OK to push, or a run on the dev remote.

- **C-F. Under Phil's new rule, the bench is where he sees adoption branches, but it has no way to serve them yet.** Plan:273 says each adoption branch's worktree is served by the bench, but nothing in the build list or the bench design does it. A scheduling gap, not a break.
  - **Evidence:**
    - DECISIONS (2026-12-18, "nothing reaches product mains…"): "Adoption work lives on branches and is shown working in the bench (and its worktrees) first."
    - Phase 1's exit: "Each adopting product's branch runs in the bench" (plan:281).
    - As built, the bench serves only `gw/bench-<product>`, "never committed" (DECISIONS, "bench worktrees"; plan:207). TRACKER's hardening step fast-forwards those branches to main on start, which is impossible for a branch with commits.
    - Bench edits are an overlay applied by name to "the target checkout" (DECISIONS, "bench edits are an overlay").
    - Nothing says which checkout that is once an adoption branch exists.
    - Nothing says how stacked, unmerged branches are kept current while other agents keep landing on product mains (Snowlands main is at #1195). The stack would be the Phase 0 write-back, router, lint, and fixture branches, with the Phase 1 adoption branch on top.
  - **Fix:**
    - The bench gets a per-product branch selector: `main` (today's never-committed bench worktree) or a named adoption branch, each in its own worktree.
    - The edits overlay applies to whichever branch is selected, with the same refusal on a stale `from`.
    - Name the stacking rule: the Phase 1 branch is based on the Phase 0 branches, and an agent rebases the stack onto main on a schedule, under the "no merge mechanics to Phil" rule.
    - Add "the bench serves each adoption branch" to Phase 1 step 2's build list.

## Nits

- The open questions still read "Gate B: … move as a family per surface? (Recommended.)" (plan:386). DECISIONS now lists three options, including `Portal target`.
- Plan:306 says the checked paste "matches how Crittable already takes shared CSS". That was version 1's plan; Crittable takes no shared CSS today. Say "the same pattern as its token `--check`".
- Bookshelf and the portfolio have no `AGENTS.md` today (their contributor guides are `CLAUDE.md`, 22 and 40 lines). "It's `AGENTS.md` everywhere" (plan:226) means creating new files, which is guard code and so Phil's call.
- Plan:186 names Bookshelf's `@theme` block for bindings. `--gw-*` is in no Tailwind theme namespace, so check whether Tailwind 4.1 keeps `@theme` variables that no utility uses. A plain `:root` block, like `--shelf-cols` (`app.css:135-137`), plus the dark block (per N2), avoids the question.
