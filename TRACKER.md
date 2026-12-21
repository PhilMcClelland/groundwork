# Tracker

Read this first when resuming. It is updated after every step. The plan is in `docs/plan.md`, Phase 0.

## Rules while working
- **Products: never commit in a main checkout.** Work in `git worktree add` from a fresh branch off main.
- **Snowlands and Bookshelf:** push the branch or open a PR, but never merge. Merging deploys.
- **Crittable (public repo):** local branch only. Pushing needs Phil's OK.
- **skills-public (public repo):** no changes without Phil's OK.
- **Guard code is Phil's call:** new lints, test changes, and rewrites of AGENTS.md or CLAUDE.md. Open them as PRs and flag them.
- **Portfolio:** short-lived branch off main. Staging and production only on Phil's OK.
- **Headless checks:** run in the foreground with `--disable-gpu`. Any background browser run is wrapped in `~/.claude/hooks/hardtimeout`. No full test suites on the laptop.

## Phase 0, groundwork-only (part A)
- [x] Repo, plan, decisions, tracker
- [x] Read adapters → `tokens/<product>.tokens.json` (expressions kept, comments → `$description`, source file:line). `gw read` fails if an expected set is missing
  - [x] Bookshelf: 118 tokens (light + dark)
  - [x] Snowlands: 226 tokens (incl. 80 Mantine shades, 40 Tailwind bindings)
  - [x] Portfolio: 129 tokens (tokens.css, site.css first :root classified, paper ground from `html:has(> body.case)`)
  - [x] Crittable: 156 tokens, read from the `TOKENS`/`SCALE` literal (offsets) with reasons from tokens.json
- [x] Round-trip proof (`gw roundtrip`): identity, sentinel placement through the adapter, typed fidelity. All four pass
- [x] Role contract draft 1 (`contract/roles.json`) + maps: 0 unmapped, every namespace has a reason. Shared share: Bookshelf 96%, Crittable 72%, portfolio 34%, Snowlands 30%
- [x] `gw` CLI: read, roundtrip, map, contrast (role pairs, allowlist with sources), tokens, check
- [x] Bench slice 1 (`node bench/server.mjs`, :8870): Roles (editable), Contrast, Coverage, Tokens
- [x] Advisor check before product branches (2026-12-18). Its five points, done:
  - [x] Write-back by overlay (`tokens/<p>.edits.json`, `{from,to}` by set.name): re-reads the target checkout, refuses a stale `from`; the round trip now runs through that same path
  - [x] Editor edits where a value is set: follows var() chains (Snowlands page → Mantine dark-7), offers an expression's inputs (portfolio --mut → --night-i, --a-mut), shows what else uses it
  - [x] `gw invariants`: Snowlands shade 4 = its CSS token (5 pairs)
  - [x] `gw unread`: every unread custom property is component-local or has a reason; 3 open gaps (portfolio lightbox and on-light line alphas, pitch/base.css copy)
  - [x] Honest numbers: binders per role (66 roles bound by 2+ products, 59 by one), cross-product share, Snowlands with Mantine shades collapsed (52%); colour-identical modes no longer double-count; portfolio product pairs (`contract/contrast-product.json`)
- [ ] For Phil at end of Phase 0: `--dim` captions on paper are 3.3:1 (needs 4.5)

## Phase 0, product side (part B; branches/PRs, unmerged)
- [x] Surfaces view from bench worktrees (portfolio :8871, Crittable :8874); edits written by planWriteBack; `scripts/bench-e2e.mjs` covers edit → overlay → served file → revert → byte-identical restore
- [x] Snowlands in Surfaces: Vite + HMR on :8872 against the repo's own `ui-stub-backend.py` (:8875); `scripts/hmr-check.mjs` proves an edit to `theme.ts` reaches the live page without a reload
- [x] Bookshelf in Surfaces: Vite + HMR on :8873 against `fixtures/bookshelf-stub.mjs` (:8876; 36 public-domain books with series, statuses, missing covers, tags). The real server starts scrapers on listen, so it is never run. Could move into the Bookshelf repo as a PR, like Snowlands' own stub
- [x] `scripts/hmr-check.mjs`: a role edit reaches Snowlands and Bookshelf live, without a reload, and revert restores it
- [x] Dark-mode Surfaces: Bookshelf light + dark, Crittable light + dark tool. Each mode loads from its own loopback origin (127.0.0.1, localhost) through `/__gw/seed`, which writes the mode into that origin's storage (Bookshelf localStorage `theme`; Crittable's docs page sessionStorage `crittable-site.theme`). `scripts/modes-check.mjs` checks every frame's mode, as pages and as bench iframes (cross-site, partitioned storage)
- [x] Bench hardening (advisor, 2026-12-18): own Vite cache (`.gw-bench/cache`, the main checkouts' `.vite` was shared), child logs in `.gw-bench/logs` with exits and a TCP port check shown in Surfaces, branches fast-forwarded to main on start, sync writes only changed text, `gw` reads committed `main` snapshots (prints SHAs; `--working` for working copies), checks refuse keys Phil is tuning, `scripts/crittable-check.mjs`
- [x] Finding for the Snowlands review: a page-colour edit doesn't reach the price grid. Addressed by snowlands#1206 (rows read `var(--card)`/`var(--accent)`; rebased 2026-12-19 past main's new `--table-row-open*`, which stay literal on purpose)
- [ ] Known gaps in portfolio Surfaces: `img/side/*` (not in git), Crittable vendor submodule, `/api/crit-token` (Worker only)
- [x] Write-back on a branch per product: Snowlands draft PR #1206 (table rows → card/hover tokens, computed values identical), Bookshelf draft PR #100 (light faint 3:1), Crittable local `gw/wb-text-hint` (smoke + export `--check` ok), portfolio `gw/retire-dim`. Branches are made from the bench worktree's diff, so they carry exactly what planWriteBack wrote
- [x] Probe-theme run per product (2026-12-19, `scripts/probe.mjs <product>`; results in `docs/probe/<product>.md`, images in `docs/probe/img/`)
  - Portfolio: landing, Flow, and writing. 2 raw values: the `.hl-stage` shadow literal (`site.css:1396`), and the `#0f131a` load cover (`sign/sign.css:2,51`), which should be `--street`. 1 low-priority wrong role: the cards landing uses `--night`/`--night-ink`/`--void` directly. The win-light chrome and sprite shade are content
  - Snowlands: 7 screens (decks not checked: the stub's `{}` crashes the page). 2 raw values: the nav count `#fff` (`Layout.tsx:266`) and the gallery's stale nav-pill fills (`UIElementsPage.tsx:753,783`). 1 wrong role: Mantine's text and dimmed (`#FAFAFA`/`#D4D4D8`, via the `mantine` layer beating `base`, plus `c="dimmed"` ×372) bypass `--foreground` and `--muted-foreground` (`#F4F4F5`/`#B4B4BC`). Third-party: Mantine `white` is unthemed, the default `gray` scale (`color="gray"`, 96 uses), generated `-light` literals, and the default border dark-4. Tag colours are data
  - Bookshelf: 5 screens, light and dark. Pass: no raw values and no wrong roles
  - Crittable: list, thread, and menu, light and dark. The tool DOM passes. 1 raw value: the page-level highlight, selection, and cursor are baked from `TOKENS.light` (`pinwall.js:2396-2397`)
  - [ ] Drift into each product's own docs, one PR per product (suggested entries at the end of each `docs/probe/<product>.md`)
- [x] Bookshelf dev fixture (stub in groundwork; see Surfaces)
- [x] Move the Bookshelf fixture into the Bookshelf repo: `bookshelf/scripts/ui-stub.mjs`, draft PR books#101. Once it merges, point `bench/worktrees.mjs` at it and drop `fixtures/bookshelf-stub.mjs`
- [x] Snowlands stub coverage: decks, league, community, dashboard (draft PR https://github.com/PhilMcClelland/snowlands/pull/1207, unmerged)
- [x] Portfolio LCP baseline (2026-12-19, `scripts/lcp.mjs`, staging `/portfolio/` at main 2e05322f, CI-built): median **LCP 1628 ms** (= FCP; the element is `h1.name`), 1316 KB transferred; 5 runs within 24 ms. Phone 390x844 @3x, 150 ms RTT, 1.6 Mbps, 4x CPU, cold cache. Re-run before and after the portfolio cutover
- [ ] Agent tooling branches: contributor routers (Snowlands `AGENTS.md`; `CLAUDE.md` for Bookshelf, portfolio, Crittable) + router tests, CSS token lint, raw-control lint, contrast test. Each test is new guard code → brought to Phil with its diff
- [ ] Crittable local branch: DTCG export from `export_design_system.js`, `--check` extension
- [ ] Bench: Compare, Drift views
- [x] Portfolio `var-check` false positive (fixed on `gw/portfolio`, not yet pushed) (found 2026-12-19): its rule walk ignores whether an `@media` block matches, so `--cl` (set inside `@media (min-width:900px)` on `html[data-cards] .intro-crop`, added 12-18) reads as unresolved at 390 px. Fix: skip a `CSSMediaRule` whose `matchMedia(r.media.mediaText)` is false. Guard code: goes on `gw/portfolio` for Phil's review, after the current portfolio agent finishes

- [ ] When `gw/retire-dim` merges: drop the portfolio `dim` pairs from `contract/contrast-product.json` and `dim` from the portfolio map
- [x] Bench: check a port is free before serving (portsOf + portFree; a held port turns that product's surfaces off with the reason)

- [x] promote-guard hook (mac-setup 7d19bd0): agents can't dispatch the portfolio promotion or answer a pending deployment (D4)
- [x] Portfolio CI rework on branch `gw/ci` (8278d46d, ef1799a8; pushed, no PR): ci/deploy-staging/promote/rollback workflows, `clips.mjs` + manifest (55 clips), `live-deploy.mjs`, `deploy.sh` token line, CLAUDE.md rules. Phil's setup steps in its `design/staging-and-ci.md`
- [x] At cutover of `gw/ci` (merged #94, 2026-12-19): extend promote-guard to production rollback and `deploy.sh production` : done, mac-setup ca97fac (each needs the phil-ok quote)

## Phase 0 exits (from the plan)
- [ ] All four products render live in the bench and respond to bench edits
- [ ] Every product token in the inventory, mapped or with a reason (shared share is no longer a target under D0)
- [ ] One bench edit per product → diff passing that product's own checks
- [ ] First write-back: identical computed values (byte-identical source for Snowlands, Crittable)
- [x] Probe-theme results filed (`docs/probe/`; the per-product doc PRs are still open, see part B)
- [x] Bookshelf dev library + Snowlands stub coverage render in bench (2026-12-19: `bench/worktrees.mjs` STUBS runs each stub from its PR branch by `git show`, falling back to main then the groundwork fixture; Snowlands Surfaces gain Decks, League, Community, Dashboard, all rendering with no errors; Bookshelf's only 404s are the stub's deliberately missing covers)
- [ ] Router tests + CSS token lint + raw-control lint in each product's gate (on branches; Phil's OK per guard)
- [ ] Contrast test per product, with allowlisted accepted misses

## Phase 1
- [x] Step 1: contracts (`contract/interactive.md`, `overlay.md`, `feedback.md`; 46 outcome ids) and conformance runner (`scripts/conformance.mjs`, cases in `scripts/conformance-cases.mjs`, checks in `lib/conform.mjs`), run against all four products; baseline in `docs/baseline/matrix.md` + `.json`; Gate B option 3 measured (fixture arms in the matrix)
- [ ] Bring the Gate B option 3 result to Phil (Dialog owns overflow + an Escape guard; Snowlands points Mantine portals at it)
- [x] Step 1b: contract gaps closed: reduced motion (HT-7, DLG-10, POP-8, FB-7), forced colours (IE-7, HT-8, DLG-11, POP-9), 320 px reflow (IE-8, HT-9, DLG-12), not colour alone (IE-9, FB-8 by hand); measured by `lib/conform.mjs` (pageModes, dialogModes, menuModes, hoverModes); baseline re-run on all four
- [x] Step 2: core (`src/core.js`: define, GwElement, one Escape listener over a layer stack), `gw-dialog` and `gw-tooltip` (`src/`, docs in `docs/components/`), fixtures (plain, shadow root, strict CSP, late define, React 19, Svelte 5) all 38/38 outcomes (`docs/components/conformance.md`), typings from `static meta` with a staleness test, `gw vendor` + `--audit` with a sha256 manifest and a standalone `check.mjs`
- [x] Portfolio adoption on `gw/portfolio` (PR #98, draft, do not merge): lightbox on gw-dialog, Phil's lines and citations on gw-tooltip; built-site conformance 40 pass / 20 fail -> 63 / 4; LCP local 2792 -> 2812 ms (main 2776); decisions for Phil in the PR body
- [ ] Phil: the portfolio decisions (close button, speech on focus/tap and staying while hovered, citation tooltip look, tap on a citation link, the two gate edits)
- [x] gw-menu (APG menu button on popover=manual) and gw-toast-region (follows the topmost modal gw-dialog; hold, Escape, close control), with fixtures on all six pages (58/58; shadow 57 + 1 n/a); gw-dialog gains gw-beforetoggle, an exit fade, and close controls scoped to the dialog; core 0.2.0 (watchLayers, topModal)
- [ ] Step 3: Bookshelf book dialog family on gw-dialog, gw-menu, gw-toast-region: branch gw/adopt-dialog (draft PR), see the PR body for the adoption proposal and Phil's re-approvals
- [x] Step 3, Snowlands interactive element: draft snowlands#1210 (gw/interactive, do not merge): CardNameLink a native button; price-grid rows one Tab stop (grid, arrows, Enter/Space as the click); command palette APG combobox + listbox; League and tag triggers buttons. Snowlands cases 75/46 → 86/35 pass/fail; League IE-1/IE-5 left to the hover step (Mantine Tooltip avatars). No gw component vendored (row model product-local, Ledger candidate). Decisions for Phil in the PR body (UnstyledButton vs native button under #1208's lint; rows as a grid)
- [x] Step 3, Snowlands hover targets: draft snowlands#1211 (gw/tooltip, on #1210, do not merge): every Mantine Tooltip (67 sites) on gw-tooltip through a product wrapper `Tip`, the Escape adapter for Mantine modals in `src/gw.ts`, 22 icon buttons named, non-controls get sr-only text and no tab stop, League avatars no longer clickable divs. gw-tooltip gained an optional arrow (3fd651c). Snowlands cases on both sides' common rows 88/32 → 93/27 pass/fail (store header HT-1/4/8, League IE-1/5); HT-2 on the store header still fails (a tap sorts and the sort re-mounts the header). Decisions for Phil in the PR body
- [ ] Reproduce the portfolio's Tab cycle in a fixture (an open tooltip beside its link sent Tab to Crittable's Notes button and back on Flow; `fixtures/components/launcher.js` doesn't trigger it yet)

## Log
- 2026-12-21: Bookshelf's last conformance failures, in draft books#105 (gw/last-fails, based on #104). IE-6 is fixed with padding plus an equal negative margin (ui/Button link variant, Continue reading, book dialog). HT-2: the Continue reading title= is removed. IE-2: the wishlist tile is now a native button. On one runner snapshot (3fd651c plus the uncommitted TL-3 paint check), the base has 4 failures (126 results) and the branch has 0. **Runner handoff:** the wishlist case at `scripts/conformance-cases.mjs:255` finds its tile with `div[role=button]`, which doesn't match a native button. Widen it to `:is(div[role=button], button)`. Until then the branch reports IE-2 as n/a ("no tile rendered"), and the sheet's DLG checks don't run.
- 2026-12-20: Snowlands interactive element, draft snowlands#1210. Runner precision (each run on both sides; cases changed after the first run were re-run on main served on its own port): a React onClick that only calls stopPropagation isn't a control (as the lint), React's no-op `onclick` property no longer counts as a second handler, IE-1's composite exemption counts only when the case drives the widget by keyboard (`proveRowGrid`, `proveListbox`), a native button's implicit role, and FB-4 judges only the toast when Delete removed the focused row. `GW_SNOWLANDS_URL` serves a branch on another port.
- 2026-12-19: Bookshelf book dialog family on Groundwork, draft books#104 (gw/adopt-dialog; CI test pass): Bookshelf cases 83/22 → 100/5 pass/fail; gw-menu and gw-toast-region added (fixtures 58/58). Portfolio on gw/portfolio (#98): 67/0, var-check fixed (local, unpushed). Contrast drafts under the blanket rule: snowlands#1209, books#103, Crittable local gw/contrast. Guard drafts: snowlands#1208, books#102, portfolio folded into #98, Crittable local gw/guards. Runner gap: the cover-flight clone paints above the modal but the conformance hit test skips it (inert): needs a paint-based check.
- 2026-12-19: gw-menu and gw-toast-region. The React fixture caught a toast's Dismiss inside a dialog closing the dialog too (React removes the toast after the click reaches the dialog; Svelte and plain DOM before), so gw-dialog's close control is now the one whose nearest [data-gw-root] is the dialog. Bookshelf runner cases now match native and gw overlays (GW_BOOKSHELF_URL), IC-4 accepts a live region inside the menu or the focused control's description, FB-6 clicks the right toast's Dismiss.
- 2026-12-19: Phase 1 step 2. Components pass on all six fixture pages. The fixtures caught: gw-toggle bubbling (a tooltip's close inside a dialog closed the dialog in React and Svelte; now non-bubbling), aria-describedby missing on upgrade, a shadow-root outside click. Portfolio: Chrome lets Tab fall out of a native modal dialog to <body>, so the dialog wraps Tab itself. Runner fixes found on the way: DLG-8 compared against the scroll before open() scrolled the trigger into view; IE-9 counted a tooltip's text as running text; the forced-colours walk re-ran start() over an open dialog; menu modes ran after an activation that removed the trigger; the 320 px reopen could miss a trigger under a sticky bar. gw-tooltip no longer uses showPopover({ source }) (it made the trigger the invoker and changed Tab order on the portfolio) and places by script, following scroll; it doesn't open behind a modal dialog.
- 2026-12-19: Phase 1 step 1. Baseline measured on all four products (failing instances: portfolio 12, Snowlands 32, Bookshelf 17, Crittable 9). Gate B option 3: Portal target into a native modal dialog passes TL-4/TL-7/POP-3/5/6 and DLG-4 only with `overflow: visible` on the dialog and a keydown Escape guard (held twice without user activation in Chrome); plain target fails on clipping, on one Escape closing both layers, and on outside click.
- 2026-12-19: portfolio CI end to end. Runner ffmpeg 6.1 → static 8.1 (6.1 squeezed full-range clips to 16-235 while tagging them full range: Bookshelf/Crittable whites at 228 vs 248). First promote of 2e05322f failed on a test false positive (`"b64"` matched inside a hex sha), fixed in #95; production = main 815567e3, smoke 30/30. Staging rollback rehearsed both ways (runs 50515807120, 50515910366); promote's check reads the version label, so it still works after a rollback. #96 (draft) updates the rollback.yml comments.
- 2026-12-19: probe-theme run on all four products (`scripts/probe.mjs`): computed-style diff per element (shadow roots, pseudo-elements) plus a pixel mask with a noise pass. Raw values: portfolio 2, Snowlands 2 (+4 Mantine third-party), Bookshelf 0, Crittable 1. Wrong role: Snowlands 1 (Mantine text/dimmed vs the text roles), portfolio 1 low (primitives on the cards landing).
- 2026-12-18: plan v2 (D0: shared components, per-product subsets/themes/semantics; web components over controllers; D5 MIT; no merges/deploys until Phil says, Snowlands and Bookshelf before portfolio). Crit v2 CLEAN after 3 rounds. Checked: PRs can't deploy (Bookshelf deploy job `if: push`; Snowlands deploy runs on `workflow_run` of main pushes only).
- 2026-12-18: repo created; Phase 0 started on Phil's "giv'r".
- 2026-12-18: Surfaces built on worktrees, not a proxy (DECISIONS). The e2e check caught two bugs: a trimmed `git status` line broke revert, and the bench read the main checkout's uncommitted `--a-mut:.68` while previewing main's `.7`.
- 2026-12-18: part A built. Found and fixed: the CSS scanner dropped quoted text from selectors, so Bookshelf's dark block was missing; now guarded by expected sets.
