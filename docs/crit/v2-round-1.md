NOT CLEAN

Version 2, round 1, 2026-12-18. Fresh critic. Reviewed `docs/plan.md` (v2) against `DECISIONS.md`, `TRACKER.md`, product-design-context's `SKILL.md`, and the four product repos at: snowlands `fb2f83d4`, bookshelf `919123c`, portfolio `7c9b1bd8`, and crittablejs `3c66b26`. Nothing was built or run. Every claim below comes from reading the code.

The core bet holds up: native elements, then controllers, then light-DOM elements, with each product's own theme. React 19 and Svelte 5 both handle light-DOM custom elements. The portfolio's CSP is `script-src 'self'` plus inline hashes (`worker/src/headers.mjs`, `tools/site-build/test.mjs:354`), so a vendored external file needs no hash. The plan's code citations that I checked are right: `src/styles/theme.ts:104`, `App.tsx:279`, `spec/DECISIONS.md:270` and `:414`, `BookDetailModal.svelte:153`, `BookEditForm.svelte:95`, and `coverFlight.js:61`. Note that the plan says `theme.ts`, but the file is at `src/styles/theme.ts`.

What fails is the plumbing between Groundwork and the products, and the migration period, when two overlay systems run side by side.

## Blocking

### B1. Product CI can't reach the private repo, so several exits can't be met as written
- **Evidence:**
  - The plan puts `gw vendor --check` in each adopting product's gate (Phase 1 exit; Phase 3 exit). That check compares the copy to its tag, and the tag lives in the private `groundwork` repo.
  - Phase 1's exit also needs "the suite runs green on each adopting product's touched surfaces, in its CI".
  - Bookshelf's tests run on GitHub-hosted `ubuntu-latest` with no secrets (`bookshelf/.github/workflows/deploy.yml`, `test` job).
  - Crittable is public. Its CI also runs on `ubuntu-latest` (`crittablejs/.github/workflows/check.yml:14`). Pull requests from forks never get secrets.
  - Snowlands' CI could take a token (it already passes `GH_PAT`, `snowlands/.github/workflows/tests.yml:76`), but Bookshelf and Crittable can't without adding secrets.
  - The `gw` CLI, the conformance suite, and the Bookshelf data fixture (`fixtures/bookshelf-stub.mjs`, per TRACKER "Bookshelf in Surfaces") all live only in groundwork.
  - product-design-context says "the repo keeps the machinery" and its guard test checks "nothing outside the repo" (SKILL.md, "Put the machinery in the repo"). The plan's own `AGENTS.md` test, "every path exists", fails as soon as a router links up into Groundwork's docs, as "For agents" says it will.
- **Why it breaks:** vendoring was chosen so that no product build needs credentials (plan:61). The check, test, and docs layers bring that dependency straight back, and for Crittable it cannot be met at all.
- **Fix:** make the vendored copy self-contained:
  - `vendor/groundwork/` carries a manifest (version, plus a sha256 per file) and a small standalone checker with no dependencies. `gw vendor --check` in the product then means "the files match the manifest", and needs nothing outside the repo.
  - Matching the manifest to a real tag is checked from the groundwork side (`gw vendor --audit <product>`, run on the desktop).
  - The copy also carries the generated metadata and docs for the adopted components, and that product's conformance tests. Routers link to the vendored docs, not to groundwork.
  - Move the Bookshelf stub into the Bookshelf repo, as TRACKER already suggests, before Phase 1 makes conformance a Bookshelf CI exit.

### B2. During migration, the overlay rules cover only Snowlands' menus, but every product mixes overlay systems, and Escape isn't covered at all
- **Evidence:**
  - Gate B requires overlays to move "as a family per surface", but only for Snowlands. Its scope is Mantine menus inside a shared dialog.
  - **Bookshelf.** All three of its overlays portal to `<body>` (`ui/Popover.svelte:33`, `ui/Dialog.svelte:26`, `ui/Sheet.svelte:29`). The book dialog holds two Popovers: the download menu (`BookDetailModal.svelte:455`) and `BookAdminMenu` (`BookDetailModal.svelte:498`, which is a Popover at `BookAdminMenu.svelte:175`). Phase 1 does pair them ("its Bits UI dialog and popover are a contained swap"). But nothing says they land in the same PR, Sheet isn't named, and Escape isn't covered at all. If the Dialog becomes a native modal before Popover moves, both menus render outside it and are inert. Bookshelf goes first, and it deploys to production on merge.
  - **Snowlands.** Phase 1 adopts Tooltip and Toggletip, which are popover-based overlays. That contradicts "its overlays move only under Gate B". They will sit inside Snowlands' 26 Mantine `<Modal>`s.
  - **Mantine and Escape.** Mantine closes a modal on any Escape, through a window-capture `keydown` listener. It skips the close only when the target carries `data-mantine-stop-propagation="true"` (`node_modules/@mantine/core/esm/components/ModalBase/use-modal.mjs:20-28`, `@mantine/core` 7.17.8). Window capture runs before anything a gw controller can register on the element. So Escape on a gw Toggletip inside a Mantine modal dismisses the tip and closes the modal. WCAG 1.4.13 requires a tooltip to be dismissible without moving the pointer or focus. Escape is the usual way to meet that, so a well-built tooltip will hit this.
  - **Bits UI and Escape.** Bits UI listens for Escape on `document` and arbitrates only among its own layers (`bits-ui/dist/bits/utilities/escape-layer/use-escape-layer.svelte.js:29,42`). A native popover's Escape keydown still bubbles to it, so the Bits dialog closes as well.
  - **Mantine inputs.** "Mantine stays for … inputs" misses that `Select` (33 uses), `MultiSelect` (4), and `Autocomplete` (3) portal their dropdowns to `<body>`. Inside a shared modal dialog those dropdowns are inert.
  - The L1 policy's six outcomes cover toasts, Undo, flights, and menus. None covers close requests.
- **Fix:**
  - Make "family per surface" an L1 migration rule for every product whose overlay library portals: Bookshelf's Bits UI and Snowlands' Mantine. The family includes tooltips, toggletips, and input dropdowns, not only menus and dialogs.
  - Add a seventh outcome: "Escape closes only the topmost layer, whichever system owns it." Name the mechanism per product. For Snowlands, the controller sets `data-mantine-stop-propagation` on the element that holds focus while its overlay is open. For Bookshelf, the controller handles Escape itself and stops propagation before `document`.
  - Either move Snowlands' Tooltip and Toggletip to after Gate B, or run the Escape outcome on every Mantine-modal surface they land on before the PR merges.
  - A third Gate B option, possibly cheaper: Mantine's `Portal` takes a `target` element (`esm/components/Portal/Portal.mjs:26-34`). Mantine dropdowns opened inside a shared dialog could portal into that dialog, which keeps them inside its subtree and not inert. Measure it in Phase 1 step 1.

### B3. The ownership table and the L3 theme source contradict a recorded decision and the portfolio's token rule
- **Evidence:**
  - L3 says each product's theme bindings live "in one generated file per product", and that "the theme source is DTCG in the product (the same files Phase 0's write-back edits)".
  - The settled rule this breaks is the portfolio's (below). The plan also disagrees with its own recorded implementation choice, "in-place write-back" (DECISIONS; an agent's choice, not Phil's, so supporting evidence only). Write-back edits values in each product's own token file: `app.css`, `index.css` + `theme.ts`, `tokens.css`, and the `TOKENS`/`SCALE` literal in `pinwall.js`. For Bookshelf, Snowlands, and the portfolio, the DTCG files are read from those sources into groundwork (`tokens/<product>.tokens.json`, TRACKER part A), so they are not a source in the product. Crittable is the exception the plan already chose: its DTCG file lives in crittablejs, emitted by `export_design_system.js` (plan, Phase 0 steps 1 and 4).
  - Phase 0 step 4 still describes "a marked, generated block" (Snowlands) and "a generated `@theme` file" (Bookshelf). DECISIONS notes it replaced exactly that.
  - The portfolio's rule is "Tokens live only in `tokens.css` (one file, one theme, "flank")" (`portfolio-v3-local/CLAUDE.md`, "Designing UI here"). A binding such as `--gw-dialog-bg: var(--paper)` is a token definition, so a second generated binding file breaks the rule.
  - Crittable's tokens live in the `pinwall.js` literal, and its loader loads only its listed files (`crittable/crittable.js:1-5`).
  - A DTCG source in each product beside its CSS gives each product two sources of truth. product-design-context conviction 3: "more than one source of truth means zero".
- **Fix:**
  - Bindings are written in place, in the file where that product's semantic tokens already live: `tokens.css`, the `app.css` `@theme`, `index.css`, or the `pinwall.js` literal. They go through the same `planWriteBack` path and its round-trip proof.
  - The groundwork DTCG stays a read model of those files.
  - Rewrite Phase 0 step 4 and its exit bullet to match DECISIONS.

### B4. Rules pushed up into the shared layer override products' own approved compositions
- **Evidence:** the clearest case is the "Roles as API" rules.
  - "For agents" lists "Roles as API": "Destructive actions take InlineConfirm. Dialog is for confirmations and rare blocking tasks."
  - Bookshelf's Resource detail surface *is* a dialog: `BookDetailModal.svelte` (`docs/design-context/surfaces.md:16`). Its cover flight lands in that dialog (`surfaces.md:66`).
  - Snowlands' removals use an undo toast. Its one confirm-in-a-dialog is kept on purpose (`snowlands/docs/design-context/surfaces.md:159`).
  - DECISIONS (D0, refined) says each product brings "its own … canonical compositions".
  - The same applies to `[visual]` rules. The refined D0 says `[component]` and `[visual]` rules move up "where the components are shared". That qualifier matters, because D0, L3, and L4 keep each product's theme and expression its own. Bookshelf's "Selection is never a ring" (`surfaces.md:130`) is tagged `[visual]`, but its reason is Bookshelf's hard-shadow theme, not a shared component. So under the decision's own wording it stays in Bookshelf. The ownership table (plan:24-27) doesn't make that distinction.
- **Fix:**
  - Groundwork's metadata states what a component *can* do: its contract, states, and a11y. It does not say when a product uses it.
  - "Which component expresses this role" stays in each product's design context, or in its binding.
  - Apply D0's "where the components are shared" as written: a rule moves up when it is about the shared component itself. A rule whose reason is one product's theme or expression stays with that product. Say this in the ownership table.
  - Delete the two "Roles as API" rules, or attribute each to the product that holds it.

### B5. The router requirement would rewrite Crittable's adopter guide
- **Evidence:**
  - Phase 0 step 7 and its exit give "each product" an `AGENTS.md` router: the "not done until checks pass" line, the adopted components, the version, and hallucination redirects.
  - crittablejs `CLAUDE.md:3`: "`AGENTS.md` is written for an adopter's agent, not for you."
  - `crittablejs/AGENTS.md:3`: "This file is for an agent adding it to someone's prototype." It holds install steps (`:26`, `:47`). It ships in a public repo, to strangers' agents.
- **Fix:** Crittable's contributor router goes in its `CLAUDE.md`, or a file `CLAUDE.md` links to. Leave `AGENTS.md` alone, and exempt it from the router test.

## Concerns

- **C1. Crittable can't load ES modules "like its own".**
  - Plan:283 says vendored files are "plain modules it loads like its own". Its own files are classic scripts that the loader inserts in order (`crittable/crittable.js:23-31`). They talk through globals (`CrittableStore`, `__crittableLoader`; `docs/page-footprint.md`, "Globals").
  - `pinwall.js` is one IIFE ("one file", `CLAUDE.md:3`), so it can't use `import`.
  - The precedent, `crittable/vendor/persistable.js`, is a classic script that sets a global and arrives by a sync PR. That clashes with the plan's "no globals".
  - Phase 3 needs a stated route:
    - a classic-script build of the controllers that sets one namespaced global (a footprint change), or
    - a dynamic `import()` from `pinwall.js` with an absolute URL from the loader's `base` (another request; check it under `'strict-dynamic'` policies), or
    - a hand-copied, `--check`ed paste into `pinwall.js`.
  - Each changes `page-footprint.md`. The copy must sit under `crittable/`, because the loader fetches nothing outside its own folder.
- **C2. Who owns open state is undefined, which matters most in React.**
  - Escape, or a light dismiss, closes a native dialog without telling React.
  - Snowlands' dialogs must leave on the `exit` motion (`snowlands/docs/design-context/surfaces.md:119`). A conditionally rendered `<gw-dialog>` is unmounted at once, so it can't animate out.
  - The contract needs these rules:
    - `open` is a property the product owns.
    - The element asks to close by a cancelable event.
    - The product keeps the element mounted through its exit.
  - Conformance needs two more tests: close by Escape, then reopen from product state; and unmount while open, with focus returning.
  - React 19 and Svelte 5 set properties only when the element is already defined at render (an `in` check). Say that `define()` runs before the app mounts, and add a fixture where it runs late.
- **C3. Moving the toaster contradicts the light-DOM rule if a framework renders it.**
  - The second mechanism moves the toaster into the top modal and back.
  - Bookshelf's toaster is Svelte-rendered (`ui/Toaster.svelte`). Snowlands' is Mantine's (`App.tsx:88`).
  - Moving a framework-owned node breaks React's later `removeChild` and Svelte's range removal. That is exactly what plan:54 forbids.
  - State that only a gw-owned toast region (its shadow-DOM leaf) moves. A product that keeps its own toaster needs the first mechanism, or none.
- **C4. Native dialog light dismiss isn't on Safari.**
  - Plan:31 says the browser "already does … light dismiss". For `<dialog>` that is `closedby`, which Safari, desktop and iOS, doesn't support (caniuse `wf-dialog-closedby`; web-features: Baseline blocked by Safari since July 2025).
  - Bookshelf's dialog closes on an outside click today (`ui/Dialog.svelte:4`). Its phone sheet is used on iPhones.
  - The Dialog controller has to supply outside-click close where `closedby` is missing, and the floor table should say so.
- **C5. Where `@layer gw` sits is unstated.**
  - Snowlands declares `@layer theme, base, mantine, components, utilities;` (`src/index.css:3`). A `gw` layer first seen after that lands *above* `utilities`, so Tailwind classes can't adjust gw anatomy. Seen before it, `gw` lands below them.
  - Bookshelf's `app.css` starts with `@import "tailwindcss"` (Tailwind's own layer order).
  - The portfolio's `site.css` and `tokens.css` use no layers, so every unlayered rule there, such as `button {}` or `a {}`, beats gw anatomy.
  - Write each product's layer order into its adoption, and add a conformance check that anatomy renders under the product's own global rules.
  - Also say what anatomy CSS selects on. If a product changes `prefix`, selectors on tag names break, so use `[data-gw-part]` or classes.
- **C6. Vendored files meet the products' raw-value guards.**
  - The portfolio's style gate checks only the stylesheets in `CHECKED`, and "a page that loads a new one must add it here" (`tools/site-build/style-lint.mjs`, `CHECKED`). Anatomy defaults in system colours and plain px will fail it unless they sit inside `var()` fallbacks or get an `ALLOW_FILES` entry. The allowlist (`allowlist.mjs`) needs `vendor/groundwork/…` too. Both are guard code, so Phil's call (TRACKER rules).
  - Snowlands' `motion.test.ts` scans every `.css` under `src/` and ignores what is inside `var()` (`styles/motion.test.ts:16-18,53`). Fallback durations pass, raw ones fail.
  - The build bans `<style>` in pages (`build.mjs:507`), so shadow-DOM leaves must use constructed sheets, as Crittable does.
  - Run each guard against the vendored copy in Phase 1 step 2, before any adoption PR.
- **C7. Bookshelf's decision text says "Native dialogs are banned by test"** (`docs/design-context/decisions.md:101`). The test bans only `alert(` and `confirm(` (`src/lib/tokens.test.js:23-25`). An agent reading the decision could "fix" a `<dialog>` away. Clarify the wording in the Bookshelf adoption PR. That is a decision edit, so it is Phil's.
- **C8. Bench component coverage has no home.**
  - "Every component × adopting product × state × density, rendered inside each product's real pages" needs a per-product route that puts each state on screen with real bindings. Real pages don't show every state.
  - Say where these routes live (in the product, generated from the component's metadata, like Crittable's builder-rendered sheet) and give them an exit.
- **C9. Phase 1's blind-pick exit has no bound.**
  - "At least 5 blind picks per surface" doesn't say which surfaces, or what a pick compares (the shared component on the product theme against the product's current one).
  - Invisible fixes are judged by tests, but most Phase 1 changes are partly visible.
  - Name the surfaces per product in the adoption proposal.
- **C10. Snowlands ends up with two tooltip systems again.** Replacing `title=` with gw Tooltip while Mantine `Tooltip` stays (69 uses) swaps one known drift (`surfaces.md:188`, "Two tooltip mechanisms") for another. Plan the Mantine tooltips' move, or record the drift.
- **C11. `define({ prefix })` has a cost the plan doesn't count.**
  - Typings, metadata, `use_instead` redirects ("Use `gw-index-row`"), and conformance selectors all take the prefix as a parameter.
  - The only stated collision is with host pages, which applies only to Crittable, and Crittable registers nothing.
  - Fix the prefix at `gw-`, or list everything the prefix touches.

## Nits

- Plan:41 and plan:177 say "Phase 0 built it" and "As built". TRACKER shows Compare, Drift, write-back, probe-theme, and the agent tooling still open.
- Phase 0 step 1 still says "Map them onto shared role names". Under D0 that's the inventory, and plan:162 says shared share is no longer a target. TRACKER's exit "shared/namespaced share reported" should drop that too.
- The Phase 0 exit says "respond to overrides". The override layer was superseded (DECISIONS, "bench worktrees"); say "bench edits".
- Phase 0 exits list "Zero product tokens are unmapped" and "Every product token is in the inventory". These are the same check.
- Plan:252: the portfolio's CSP hashes cover inline scripts only. A vendored file served from `'self'` needs an allowlist entry, not a hash, unless `define()` is called inline.
- The portfolio lightbox's focus trap is in both Phase 1 (Dialog) and Phase 4 ("finish the lightbox: focus trap"). Keep one.
- D5 is open in the plan but missing from the Open list in `DECISIONS.md`.
- The "Popover: Firefox 125 (April 2024)" date is right. Crittable already uses `popover="manual"` on transformed pages, and `moveBefore` (`docs/page-footprint.md`; `spec/DECISIONS.md:414`), with a fallback. So the "non-popover path" already exists there; cite it.
- Crittable skips its single-letter keys when focus is on any hyphenated element (`pinwall.js:2489-2492`). That's harmless while gw elements aren't focusable themselves. Keep it that way: focusable hosts would silently turn off C, J, and K on product pages.

Sources: https://caniuse.com/wf-dialog-closedby, https://web-platform-dx.github.io/web-features-explorer/features/dialog-closedby (accessed 2026-12-18).
