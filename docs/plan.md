---
title: One component layer, four products: a cross-product design system (pitch and plan)
status: estimate-v2
started: 2026-12-18
updated: 2026-12-18
tags: [design-systems, agents, portfolio, snowlands, bookshelf, crittable, product-design-context, sandbox, web-components]
---

# One component layer, four products

Working name: **Groundwork**. Follows [Design systems for agents](../2026-12-07-design-systems-for-agents/README.md). Evidence: [surveys.md](surveys.md) (five code surveys plus Fern's agent page). Crit rounds: [crit/](crit/). Version 1 of this plan (contracts first, shared code earned at Gate A) went through six crit rounds and is in git history; D0 replaced its central rule, so this is version 2.

## Question
What is the path to a modern, high-polish design system whose component layer is a superset that serves the portfolio, Snowlands, Bookshelf, and Crittable (Crittable.js and crittable-shopify), while every other layer (tokens, expression, framework binding, browser floor, product model) can be swapped per product? It should come with a persistent sandbox for tuning, not a one-shot handoff. Reworking product UI is in scope when it makes the experience better.

## Current answer (the pitch)

**One shared component layer, built once. Each product adopts the subset it needs and brings its own theme, semantics, domain model, and canonical compositions.**

Phil set this on 2026-12-18 (D0, `DECISIONS.md`): the products should stay different themes and different semantics, "but sharing the same underlying components, which we'll define", and "the different products can share different subsets of a component layer, but provide their own semantics / domain models / canonical compositions". Looking alike is a non-goal.

That is product-design-context's stack with one layer moved upstream:

| Who owns it | What | product-design-context tag |
|---|---|---|
| **Groundwork** | the component superset: behaviour, anatomy, states, accessibility, each component's token API, its conformance tests, and its generated agent metadata | `[component]`, `[visual]` |
| **Each product** | which components it adopts; its semantic tokens and the theme that binds component tokens to them; its expression; its product model and object components (`<OfferPrice>`, `<Cover>`, `Pin`); its canonical compositions, approved by Phil per product | `[product]` |

Four products, four stacks: React 19 with Mantine, Svelte 5 with Bits UI, static pages behind a build allowlist and CSP hashes, and a zero-dependency, strict-CSP, shadow-DOM embed on other people's pages. So the shared layer is built on the web platform, not on a framework:

1. **Native elements first.** `<dialog>`, `popover`, invoker commands, anchor positioning, `<button>`, form controls. The browser already does focus, the top layer, light dismiss, and form participation; shared code adds only what it lacks.
2. **Behaviour controllers.** Plain ES modules that attach to elements someone else rendered: roving focus, typeahead, dismissal rules, the top-layer policy, positioning fallback. No framework, no build, no globals. They work in any root, including a shadow root.
3. **Anatomy CSS.** Written only against each component's own token API (`--gw-menu-bg`, `--gw-dialog-radius`), in `@layer gw.components`. Newer CSS sits behind `@supports`.
4. **Web components** as the way products use it: thin, light-DOM custom elements (`<gw-menu>`, `<gw-dialog>`) that upgrade markup the product wrote and run a controller on it. React 19 and Svelte 5 take custom elements natively; the portfolio's static pages use them as plain HTML.
5. **Conformance tests and generated agent metadata** per component, run in each product's real pages.

Crittable is the exception to (4): it may not register custom element names on a host page, and scoped registries aren't on its 2023 floor. It uses the controllers and CSS directly inside its own shadow root.

**Themes and semantics are the swap.** A component reads only its own tokens. Each product's theme binds them from its own semantic tokens, under its own names: Bookshelf's `--gw-menu-bg` comes from its paper surface, Snowlands' from a Mantine dark shade. Nothing forces a shared role vocabulary.

**The bench is where it lives.** A persistent local sandbox renders the four products' real surfaces side by side from their own git worktrees. Phil tunes token and expression values per product, runs conformance, compares variants blind, and writes edits back to each product's source as a diff that passes that product's own tests. Because tuning never ends, the bench, not a document, is the deliverable. Phase 0 built it.

## Why web components, and where they stop

Asked by Phil, 2026-12-18 ("webcomponents?"). Yes, as the product-facing form, over controllers that do the work. The reasons, and the limits:

- **One implementation reaches three stacks without wrappers.** React 19 passes properties to custom elements and listens to their events; Svelte 5 does too; the portfolio writes them as HTML. A framework-specific library would need a binding per stack.
- **Light DOM, not shadow DOM, for anything that wraps product content.** Menus, dialogs, fields, and tables hold the product's own markup. In light DOM:
  - ARIA ID references (`aria-labelledby`, `aria-controls`, `for`) work. Across a shadow boundary they don't: Reference Target, the fix, had a Chromium intent to ship in June 2026 and isn't on every product's floor (unverified past that).
  - The product's CSS, and its semantic classes, still reach its own content.
  - Form controls stay in the product's `<form>`.
  - Static and server-rendered HTML shows before the script runs, so the portfolio's LCP doesn't wait on an upgrade.
- **Shadow DOM only for leaf components that own all of their content** (the toast region's chrome, the media player's controls). Theming still works there, because custom properties inherit through the boundary: the token API is the theme API in both cases.
- **The light-DOM rule that makes it safe with frameworks:** an element never creates, moves, removes, or reorders children React or Svelte own. It sets only the attributes it owns (`data-gw-state`, and the ARIA attributes its contract lists). A conformance test re-renders the host around it.
- **No side-effect registration.** A product calls `define({ prefix })` once, so a second copy or a host page's own elements can't collide.
- **Where they don't fit:**
  - Crittable, as above: controllers and CSS only.
  - Virtualised tables. A virtualiser owns its rows, which breaks the light-DOM rule. Ledger ships as CSS plus a controller for header pairing and column measuring; the product's virtualiser (TanStack in Snowlands) keeps the rows.
  - Anything where a native element already does the whole job. A plain `<button>` styled by anatomy CSS needs no custom element.

**Distribution: vendored, versioned copies.** `gw vendor <product>` writes a tagged release into the product (`vendor/groundwork/`, with its version), and `gw vendor --check` in the product's gate fails if the copy was edited or doesn't match its tag. Why not a package: `groundwork` is private, and Bookshelf builds inside Docker on the NAS from an rsync of its repo, so a git dependency would need credentials in that build. A vendored copy also means the portfolio's allowlist and CSP hashes see a fixed file, and Crittable can check its copy the way it already checks its token export. Vendoring into crittablejs publishes that code under Crittable's MIT licence: Phil's call (D5).

**Each component declares its browser floor.** A product adopts a component only if the component works on the product's floor, and a test enforces it. Popover reached Firefox in 125 (April 2024), so on Crittable's 2023 floor the overlay controllers need their non-popover path or Crittable doesn't adopt them.

## What the surveys found

Code-derived only; nobody ran a build or looked at a screen. Detail and file:line refs are in [data/surveys.md](surveys.md).

**Behaviour × product matrix** (failures the surveys found; blank means none found, not none present):

| Contract | Portfolio | Snowlands | Bookshelf | Crittable.js | Count |
|---|---|---|---|---|---|
| Interactive element: real control, keyboard reachable | | `CardNameLink` role=button with no key handler; clickable divs in League, CommandPalette | AudioPlayer click handlers on divs; Wishlist `div role=button` | | **2** |
| Hover has a touch path | hover lines (decorative) | roughly 20-30 native `title=` tooltips that never show on touch; name-hover preview only in deck view | edit-form camera icon on hover only | | **2** |
| Motion through tokens, reduced motion honoured | 17 durations, 7 curves, no motion tokens; three Rive loaders | script timers ignore motion tokens | raw `duration-300`, `transition-all` | literal `.4s`, `1.2s` loops | **4** (token layer) |
| Image with fallback | | | 12 raw cover `<img>` with no fallback | | 1 |
| Modal focus containment | lightbox: no Tab trap or inert | | | | 1 |
| Destructive action confirms inline | | | | (crittable-shopify admin, Polaris: outside) | 0 in-system |
| Contrast of used pairs | `--dim` unchecked on two grounds | tag hexes unchecked | | accepted misses (DECISIONS:270) | 2-3 (token layer) |

Read under D0: this matrix no longer decides *whether* to share; it orders the work. Interactive element, hover target, and overlays fail in more than one product, so they come first, and one shared fix lands in each adopting product. Motion and contrast are token-layer failures, which each product's theme and the bound-pair contrast tests cover.

**Bugs to fix regardless** (single-product; each through its product's normal flow, none waits on this plan):
- Bookshelf: cover-picker selection never shows (`BookEditForm.svelte:184`); Continue reading loads full covers into thumbs (`CurrentlyReading.svelte:87,128`); MiniPlayer cover is unversioned.
- Snowlands: mana symbols are emoji (`utils/manaSymbols.ts`); `CardNameLink` has no key handler; the black colour-identity symbol vanishes on zinc.
- crittable-shopify: re-sync the storefront copy, which predates the CSP fixes, and fix the sync script that points at the removed `demo2/`. The admin deletes without a confirm (`ThreadBlock.jsx:110,128`).
- Portfolio: `phil-light.js` runs an endless rAF loop; the lightbox has no focus trap.

## The layers

Bottom to top. **Shared** means one definition in Groundwork; **per product** means each product brings its own.

| Layer | Shared or per product | What it holds |
|---|---|---|
| L0 Browser floor | per product | which features may be assumed. Snowlands: current evergreen. Bookshelf: evergreen, plus the e-ink reader if that rework goes ahead (no animation, no translucency). Portfolio: Baseline widely available, with newly available features as enhancements. Crittable: its stated floor, "a browser from 2023 or later" (`docs/page-footprint.md:3`) |
| L1 Behaviour contract | shared | what a component must do, written as conformance tests: keyboard model, focus return, light dismiss, touch path, **top-layer policy**, reduced motion |
| L2 Components | shared (superset); adopted per product | controllers, anatomy CSS, light-DOM elements, each component's token API, its floor, generated metadata |
| L3 Tokens | per product | each product's semantic tokens, its theme (the binding from its semantic tokens to the component tokens it adopts), and its modes. DTCG 2025.10 source with a resolver |
| L4 Expression | per product | elevation style, shape language, motion personality, density, focus-ring shape, type pairing |
| L5 Product | per product | product model, object components built from shared ones, canonical compositions, design-context docs |
| Framework binding | per product | React 19, Svelte 5, static HTML, Crittable's builders. Only typings are generated per binding (JSX intrinsic elements for React, Svelte element types) |

**Outside the system:** crittable-shopify's admin is Polaris and stays Polaris. It shares the product model and the words (note, Resolve, Reopen), not components or tokens.

### L1: the top-layer policy

The policy has to be explicit because a native modal `<dialog>` makes everything outside it inert, including anything raised into the top layer beside it. Crittable tried raising itself and recorded that it "is seen but not clicked" (spec/DECISIONS.md:414). Bookshelf fires toasts from inside open dialogs (`BookDetailModal.svelte:153`, `BookEditForm.svelte:95`); they're result and error toasts, with no Undo. Its approved pattern is a toast plus an inline confirm (`decisions.md:98-102`). Its Bits UI dialog is modal by default: it traps focus and closes on an outside click, so a click on a toast may dismiss the dialog, and Tab can't reach the toast. Bookshelf also flies covers from `<body>` (`coverFlight.js:61`). Undo toasts exist in Snowlands and Crittable.

**The contract states the outcome. Each product picks a mechanism that passes.**

*Outcomes required:*
- A toast fired from inside an open dialog is readable. If it has an action, the action is reachable by pointer and keyboard without dismissing the dialog.
- Where a product has Undo (Snowlands, Crittable), Undo stays clickable after the dialog that fired it closes.
- A flight visibly lands above any open dialog.
- A menu opened inside a modal is clickable.
- A toast fired while the dialog is still animating open lands correctly. Bookshelf's phone dialog slides up with a transform.
- Focus stays on Undo across any move.

*Candidate mechanisms (each confirmed only by the conformance run):*
- The toaster is rendered inside the open dialog. That keeps it inside both the outside-click boundary and the focus trap. Exempting it from outside-click handling alone fixes pointer clicks but leaves it unreachable by Tab. For Bookshelf this is **unverified until Phase 1 measures it**. Bookshelf gets no Undo; its approved toast-plus-inline-confirm pattern stands.
- With a native modal, the toaster lives inside the topmost open modal and moves back to `<body>` when it closes. It moves with `moveBefore` where available. The fallback, remove and append, must restore focus to a focused Undo.
- A flight clone enters the top layer itself (shown as `popover="manual"`) after `showModal()`, because top-layer order is insertion order. A clone that is only appended to `<body>` still paints under the modal.
- Embeds follow Crittable's rule: move inside the open top-layer element.

*Known not to pass:* a `popover="manual"` toast shown over an open modal. It is visible but inert.

The conformance tests are those six outcomes. The menu test matters for Gate B, because Mantine portals to `<body>`.

### L2: the component superset

The superset is what any product needs that isn't about a product object. Order comes from the survey matrix above: what fails in more than one product goes first, because one fix lands in each.

**Phase 1 components:**
1. **Interactive element and hover target.** Button and link anatomy on native elements (CSS only, no custom element). Tooltip and Toggletip, where every hover reveal has a touch path and a keyboard path. Replaces Snowlands' `title=` tooltips and its clickable divs, and Bookshelf's.
2. **Overlay family.** Popover, Menu, Dialog, Sheet, under the top-layer policy.
3. **Feedback.** Toast region (an action such as Undo is opt-in per product) and InlineConfirm. Bookshelf and Crittable already have the inline confirm approved; Undo exists in Snowlands and Crittable.

**Later components:**
4. **Relationship layout** (Phase 2). Ledger (aligned columns with header pairing, measured columns, phone expansion; virtualisation stays the product's), ExpandRow, IndexRow, and spacing by meaning. Per product-design-context's conviction 2, these are the easy path, so a list doesn't default to cards. There is no Card component; a product that needs a box around one actionable thing writes that composition as a canonical.
5. **Media** (Phase 2). Image with fallback, Lightbox, MediaPlayer (poster swap, in-view play, reduced motion).
6. **Input and chrome** (as products need them). Field, Select, Facet panel, Icon registry, EmptyState, Skeleton, Focus ring (its shape comes from L4).

**What stays in each product (its differentiators and object components):**
- Snowlands: store price cell, mana symbols (as labelled SVG, replacing emoji), sparkline, `OfferPrice`.
- Bookshelf: Cover (built on Image with fallback), stamp, cover flight, reader.
- Crittable: pin, bubble, mark critter, faces.
- Portfolio: sign scene, sprite, margin notes, case lock, motifs.

**Rules for the superset:**
- **Nothing in it is named for a product object.** If a component has to know what an Offer or a Book is, it belongs to that product.
- **Entry.** A component enters when a product needs it and Phil approves its contract by name. The proposal says which products are expected to adopt it, and why it isn't product-specific. A component one product needs today is fine, if it passes the product-object rule; it's usually built in that product first, as a canonical, then promoted. `gw gap` records the "nothing fits" events that suggest candidates.
- **Adoption is per product, per component, and recorded** in `contract/adoption.json`: adopted (with the version), planned, or not adopted with a reason. The bench shows it. A product is never asked to adopt for uniformity's sake.
- **Versioned.** Groundwork releases are semver tags. A product moves to a new version in its own PR, which runs conformance on its surfaces and `check_design_context.py --ack` for every canonical that cites a changed component.
- **Removal.** A component no product adopts for two releases is deprecated, then removed.

### L3: tokens and themes

- **Component token APIs are the only shared names.** Each component's anatomy CSS reads only `--gw-<component>-<property>` (for example `--gw-menu-bg`, `--gw-menu-item-bg-hover`, `--gw-dialog-radius`, `--gw-toast-enter`). Each has a default in system colours and plain values, so an unthemed component is still readable, and the defaults never look like any one product.
- **Each product's theme binds them**, in one generated file per product, from its own semantic tokens. The theme source is DTCG in the product (the same files Phase 0's write-back edits), and the bench edits both semantic values and bindings. Bookshelf binds menus to its paper surface and zero radius; Snowlands to Mantine's dark shades; Crittable fixes them, so hosts still can't theme it (fixed bindings are declared, not left out).
- **A lint per product fails** when an adopted component has an unbound token whose default would show, and when the theme binds a component token to a raw value instead of one of the product's semantic tokens.
- **Contrast is tested on bound pairs.** For every adopted component, each text-on-ground pair its contract lists is resolved through the product's binding and checked in each of the product's modes. Phase 0's contrast tooling already resolves products' tokens per mode; it gains the component pairs.
- **The Phase 0 role map stays, as an inventory.** The ~125 roles describe what each product has and help draft bindings; they are not a vocabulary products must adopt. The "shared share" figures stop being a target.
- **Why it matters.** The evals pilot found contrast failures came from a system's theme defaults. Here every pair a component draws is checked through the product's actual theme.

### L4: expression

Expression is what makes two products on the same components feel like two products:
- **Elevation.** Hard offset, soft, or none.
- **Shape.** Square; 6px controls and 10px containers; or one sharp corner pointing at the anchor.
- **Motion personality.** Bookshelf's one curve, Crittable's "only the mark acts", the portfolio's strong ease-out on cursor entry.
- **Density, focus-ring shape, and type pairing.**

It's implemented as token sets plus one small `@layer gw.expression` stylesheet per product.

## The bench (the sandbox)

The bench is Phase 0's main deliverable, and it stays where the system gets tuned for as long as the system exists. Its centre of gravity is real product surfaces, not isolated specimens. As built (Phase 0, `DECISIONS.md` "bench worktrees"):

- **Where.** The private `groundwork` repo, served at 127.0.0.1:8870. No deploy hooks.
- **Surfaces.** Each product's real pages, live, from its own git worktree (`.gw-bench/<product>`, branch `gw/bench-<product>`, never committed), served by the product's own dev server:
  - Snowlands on its stub backend (never the real scrapers).
  - Bookshelf against a fixture library of public-domain books.
  - Crittable's docs page.
  - The portfolio's local pages.

  A bench edit is written into the worktree by the same code a real write-back uses, so what Phil sees is what would ship. Vite products update live; static ones on reload.
- **Components.** Every component × adopting product × state × density, rendered inside each product's real pages and theme, never as hand-drawn specimens: Snowlands' hand-made specimen page drifted, and Crittable's builder-rendered one didn't. Not-adopted cells show the reason from `adoption.json`.
- **Tokens.** Values and bindings can be edited per product and mode. A live contrast matrix covers every bound pair. A probe-theme mode makes every token a loud, unique colour, so raw values that ignore the system stand out.
- **Conformance.** Runs the L1 and L2 suite against each product's surfaces and shows the component × product matrix live, before and after adoption.
- **Compare.** A blind A/B of two variants on the same surface, with Phil's choices recorded to a file. "Better" means Phil's blind picks plus deterministic checks, never a model judge: in the evals pilot the model judge disagreed with the designer, κ 0.08.
- **Write-back.** An edit becomes a diff on a branch in the product's repo, in that product's own token or theme file. Nothing auto-merges.
- **Drift.** product-design-context's `check_design_context.py --ack` covers canonicals. For tokens, bindings, and components, the same script gains fingerprints of each source, borrowed from Fern. One mechanism, not two. A change names the docs and canonicals it affects and needs an explicit `ack`. Formatting alone never counts.
- **Agents.** Agents use the same sources through a small CLI (`gw tokens`, `gw docs <component>`, `gw check`, `gw gap`, `gw vendor`), not the bench UI.

## For agents

- **Generated metadata, never hand-written.** Per component: parts, states, roles, token API, floor, `use_instead`, the a11y contract, and whys, emitted as JSON plus short markdown. `gw docs <component>` serves it. Fern's work and Sam Rose's harness work agree on this.
- **Rules go where they belong.** The `[component]` and `[visual]` rules in each product's design-context docs move into the component's Groundwork docs as that product adopts it, and the product's file links up to them. `[product]` rules stay in the product.
- **Router file.** An `AGENTS.md` per product under 60 lines, CI-tested for length, the line "not done until checks pass", and that every path exists. It names the adopted components and the version, with hallucination redirects ("`Card` is not a component here. Use `gw-index-row` or the product's object component").
- **Roles as API where the binding allows it.** Mode switches take the views they switch. Destructive actions take InlineConfirm. Dialog is for confirmations and rare blocking tasks.
- **Keep the layers separable for measurement.** Groundwork is the evals' C1 layer (system plus guidance). Each product's design-context folder is C2. They stay in separate files, so product-design-context-evals can add Groundwork as an arm without confounding the two.
- **Deterministic checks first.** Token and binding lint, raw-control lint whose message names the replacement, `gw vendor --check`, the conformance suite, contrast checks, `ai_tells.py`, and drift. No LLM in the enforcement path.

## Plan

Each phase has an exit criterion. Gates and decisions are Phil's.

### Phase 0: inventory, bench, and write-back (no product behaviour changes)
1. Create `groundwork` (private). Write DTCG source per product, starting from **read adapters** that import each product's current tokens:
   - Bookshelf: `app.css`.
   - Snowlands: `theme.ts` + `index.css`.
   - Crittable: through `scripts/export_design_system.js`, which is extended to emit the DTCG file itself, so Crittable keeps one generated token export, not two.
   - Portfolio: `tokens.css` and the second role layer in `site.css:21-94`. That layer has about 37 roles, mostly `color-mix` derivations, copied in `pitch/base.css`.

   Map them onto shared role names.
2. Draft the role inventory: every product token mapped to a descriptive role, or given a reason. (Version 1 called this the role contract. Under D0 it is an inventory that helps draft each product's theme bindings, not a vocabulary products adopt.)
3. Build the bench: Surfaces, Tokens (contrast and probe mode), Drift, Compare.
4. **Write-back.** The generated values land where each product's guards already look, so no guard code changes. One PR per product goes through its normal flow.
   - **Snowlands:** a marked, generated block inside `index.css`, because `motion.test.ts` reads that file as text. Plus a marked block in `theme.ts`, which starts as today's hand-tuned tuples copied verbatim. A shade is regenerated only when Phil edits that role in the bench. The role value goes at index 8. Snowlands doesn't set `primaryShade` (`theme.ts:104` sets only `primaryColor`), so Mantine's default applies: 6 in light, 8 in dark. `App.tsx:279` forces the dark scheme, so 8 is the shade in use. The other shades come from OKLCH lightness steps, so Phil sees the regenerated tuple in Compare before it lands.
   - **Bookshelf:** a generated `@theme` file imported by `app.css`.
   - **Portfolio:** `tokens.css` itself. The `site.css` role layer moves into `tokens.css` first, as its own PR. Every changed value needs Phil's OK, by the portfolio's own rule.
   - **Crittable:** its DTCG file lives in the public crittablejs repo, not in `groundwork`, so its own CI can check it. `pinwall.js` stays hand-written. A bench edit becomes a diff to the `TOKENS`/`SCALE` literal, a source edit rather than a build step. The existing `export_design_system.js --check` is extended to fail when the literal and the DTCG file disagree.
5. Run probe-theme on every product and file what ignores the system as known drift in that product's docs.
6. **Bench data.**
   - **Bookshelf** has no seeded dev library, so add one: a fixture of about 50 public-domain books with covers.
   - **Snowlands:** extend its stub backend to cover the surfaces in the matrix that it doesn't reach yet: decks, league, community, and the dashboard.
   - **Portfolio:** record today's LCP for each page as the Phase 4 baseline. Use a headless Chrome run of the local build, with Lighthouse mobile throttling and software rendering, and take the median of 5 runs per page.
7. **Agent tooling (the "tooling" half of the alternative).**
   - Each product gets an `AGENTS.md` router under 60 lines, tested for its length, the "not done until checks pass" line, and that every path exists. Snowlands' current `AGENTS.md` is 139 lines; what's cut moves into its `docs/design-context/` files or `CLAUDE.md` sections that the router links to.
   - Raw-control lint: each product's lint names the replacement control.
   - `gw check` runs each product's own checks plus the contract checks. `gw gap` records a "nothing fits" event in the product's `findings.md`.
   - **Portfolio:** the portfolio has no live CI. Its workflows are drafts, and turning them on also turns on staging deploys (`design/staging-and-ci.md`). So the portfolio's light checks (the `AGENTS.md` test, token lint, and raw-control lint) run in its existing build gate, `build.mjs`, which already fails the build on style lint. Its conformance suite runs from the bench on the desktop runner, never as a full suite on the laptop, until D4 is decided. Turning on CI is Phil's decision, D4.
   - Each product's role-token lint is extended to its CSS files.
   - `gw tokens` reads the DTCG source.
- **Exit:**
  - All four products render live in the bench and respond to overrides.
  - Zero product tokens are unmapped.
  - One bench edit per product produces a diff that passes that product's own tests (`motion.test.ts` and lint in Snowlands, `tokens.test.js` in Bookshelf, style lint and var-check in the portfolio, smoke test and `--check` in Crittable).
  - Probe-theme results are filed.
  - The first generated write-back produces identical computed values in each product's built CSS. For Snowlands and Crittable, whose values stay in the same file, it is byte-identical source. That proves the pipe with no visual change; in particular, Snowlands' hand-tuned Mantine shades are untouched.
  - Every product token is in the inventory, mapped or with a one-line reason.
  - The Bookshelf dev library and the extended Snowlands stub render in the bench.
  - The `AGENTS.md` tests, the CSS token lint, and the raw-control lint run in each product's check gate: CI for Snowlands, Bookshelf, and Crittable, and `build.mjs` for the portfolio.
  - A token-value change that lowers contrast below the threshold fails a contrast test in each product. Known, accepted misses are allowlisted by name with their source, so the test changes no values and overturns nothing: Crittable's muted and resolved rows (DECISIONS:270), and whatever the first run finds for the portfolio's `--dim`, which goes to Phil as a decision rather than an automatic fix. Bookshelf's `tokens.test.js` only scans `.svelte` and `.js` files, so the bench's contrast matrix is added as a test there.

### Phase 1: the core and the first components
1. **Contracts and tests first.** Write the contracts and conformance tests for the three Phase 1 components (interactive element and hover target, overlay family, feedback). Run them against all four products as they are, before anything is built. That measured matrix is the baseline, and it replaces the survey matrix.
2. **Build the core.** Controllers, anatomy CSS with token APIs, light-DOM elements, `define({ prefix })`, generated typings for React and Svelte, `gw vendor`, and `contract/adoption.json`. Components are tested in Groundwork against fixture pages (a plain page, a page inside a shadow root, a React 19 page, a Svelte 5 page, and a strict-CSP page) before any product adopts them.
3. **Adopt on branches, shown in the bench; cut over only on Phil's word.** Phil's rule (2026-12-18): nothing merges to a product's main or deploys to its normal site, portfolio staging included, until he says so, and he sees it working first. Each product's adoption is a branch whose worktree the bench serves, with its checks green. **Cutover** (merge and deploy) is a separate step per product, on his OK, in this order: Snowlands and Bookshelf, then the portfolio. Crittable's is under D5. Adoption order on branches:
   - **Bookshelf first.** Svelte takes custom elements with no wrapper; it has the toast-from-dialog case the top-layer policy exists for; and its Bits UI dialog and popover are a contained swap. Its approved menus-on-a-shared-Popover (`surfaces.md:70`, PR #42) and toast-plus-inline-confirm pattern (`decisions.md`) carry over; each canonical that cites a replaced component is re-approved by Phil by name. Bookshelf deploys on merge to `main`, so its cutover PR is built and checked locally first.
   - **Snowlands second**, the React 19 proof. Interactive element and hover target first (its clickable divs, `CardNameLink`, its `title=` tooltips). Its overlays move only under Gate B.
   - **Portfolio**: Dialog for the lightbox (which has no focus trap today) and Tooltip where hover lines need a touch path. Its allowlist and CSP hashes gain the vendored file. It cuts over after Snowlands and Bookshelf, staging first.
   - **Crittable** waits for D5.
4. Each product's `[component]` and `[visual]` rules for an adopted component move into Groundwork's docs for it (see For agents).
- **Exit:**
  - Each adopting product's branch runs in the bench with the suite green on its touched surfaces, in its CI (CI runs on branches; nothing merges).
  - Cutover happens per product only on Phil's word, Snowlands and Bookshelf before the portfolio; it is not part of this exit. For the portfolio, it runs from the bench on the desktop runner until D4 is decided.
  - The baseline matrix, the after matrix, and `adoption.json` are kept in the bench.
  - Generated metadata exists for each Phase 1 component; `gw docs <component>` serves it, and a CI test fails when a component's source changes without its metadata being regenerated.
  - `gw vendor --check` runs in each adopting product's gate.
  - Visible changes: Phil makes at least 5 blind picks per surface in Compare, and the shared version is picked or tied in at least half. Where it loses, the product keeps its own for now, with the reason recorded in `adoption.json`, and the loss goes back to the component.
  - Invisible fixes (keyboard, touch path, focus): judged by the tests alone.
- **Adoption review (Phil), replacing v1's Gate A.** Shared is the default, so there is no cost formula deciding whether to share. Per product and component, Phil approves adoption on the blind picks and the tests. Agent-hours per adoption are still logged, from the session logs, so later estimates have data.
- **Gate B (Phil): Snowlands' overlays and Mantine.** Mantine stays for what the superset doesn't cover (inputs, layout props, notifications until Toast is adopted). The question is when its overlays give way. They move **as a family per surface**, not one at a time: Mantine portals its popovers and menus to `<body>`, and a shared Dialog is a native modal in the top layer, so a Mantine menu opened inside a shared dialog would render under it and be inert. Options:
  - Move each surface's overlays together, Dialog and everything that opens inside it, surface by surface. (Recommended.)
  - Keep Mantine overlays and adopt only the non-overlay components.

### Phase 2: relationship layout and media
1. **Ledger.** Written from Snowlands' price grid: measured columns, header pairing (subgrid where the floor allows it), phone expansion. Virtualisation stays the product's. Snowlands' four table systems become one: TanStack for rows, Ledger for layout, with the store price cell as a product cell. Bookshelf's admin pages move to IndexRow.
2. **Image with fallback and MediaPlayer.** Bookshelf's `Cover` is built on Image with fallback, fixing its 12 raw images. The portfolio's three Rive loaders become one player.
- **Exit:**
  - One table system in Snowlands, one cover path in Bookshelf, one player in the portfolio.
  - Every canonical that cites a replaced component is re-approved by Phil by name.

### Phase 3: Crittable
1. **D5 first.** If Phil OKs vendoring into the public repo, Crittable takes the controllers and CSS for the components it adopts, inside its shadow root, through its own builders and configurable `tagName`. It registers no custom elements on host pages. If not, it takes the contracts and conformance tests only, and keeps its own implementations.
2. Its theme binds the adopted components' tokens and declares them fixed, so hosts still can't theme it. Its values and rules stay its own: one yellow, fixed on-page marks, and the move-into-dialog policy.
3. The conformance suite runs against `sample/states.html`.
- **Exit:**
  - `--check`, `gw vendor --check`, the smoke test, and the state sheet pass.
  - Size and CSP posture are unchanged or Phil accepts the difference: the page footprint doc is updated in the same PR.
  - Shared code entering Crittable passes the originality check (`spec/private/overlap.py`).
  - A release tag only on Phil's OK; tags never move.
- **D3 (Phil):** does Crittable ever get a build step? Recommendation: no. Vendored files are plain modules it loads like its own.

### Phase 4: portfolio
1. Merge the `pitch/*` styles back onto one stylesheet family on its own tokens and theme.
2. Add motion tokens. Rebuild the players on MediaPlayer, and finish the lightbox: focus trap, a skip link, and no removed focus rings.
3. Ship to staging first, and to production only on Phil's OK. Update the allowlist and CSP hashes with the file list.
4. Flag: `design/system.md` was approved as "a stable system" on 2026-12-17 (`design/decisions.md`). Its values and roles stay unless Phil says so; Phase 4 only binds component tokens to them.
- **Exit:**
  - The style census shows token-only values, and no component selector is defined in two stylesheets.
  - The lightbox and players pass conformance.
  - LCP is no worse than the Phase 0 baseline.

### Ongoing (the bench's job)
- Re-run conformance and drift on every product change and every Groundwork release.
- Harvest approved screens as canonicals, in the product that owns them.
- Promote candidates from `gw gap` into the superset when Phil approves them.
- Add Groundwork as an arm in product-design-context-evals.
- Move each repeated agent miss down the stack.

## Product reworks worth considering (experience-led)

These are code-derived hypotheses. Each is judged in Compare before it ships.
- **Bookshelf reader.** Opaque chrome, an e-ink mode, and real reading settings (margins, face, sepia) on paper tokens instead of hard-coded hexes.
- **Snowlands tablets.** One breakpoint system, since 992px and 768px disagree today. Name-hover preview everywhere, with a touch path.
- **crittable-shopify admin.** Inside Polaris, follow Crittable's canonicals: inline confirm, "note", flat replies, faces, and optimistic Resolve with Undo.
- **Portfolio.** One motion system. Reconsider whether the night cover's deliberate LCP delay is still worth it once fonts and layers are slimmer.

## Decisions this plan touches (flagged, not assumed)
1. **Snowlands.** Brand rule 3 ("every list wears the grid's row") and the canonicals that cite table components. Ledger implements them, so each affected canonical is re-approved by name.
2. **Bookshelf.** Menus on a shared Popover (`surfaces.md:70`, PR #42) and the toast plus inline confirm pattern (`decisions.md`). Phase 1 keeps both, now on Groundwork's Popover and Toast, under the top-layer policy, and re-approves the citing canonicals.
3. **Portfolio.**
   - "A new value is a new token, and needs Phil's OK" (`CLAUDE.md:11`): write-back changes and theme bindings to new values are per-token approvals.
   - "Ten templates, no eleventh" stays.
   - `design/system.md`'s stable system: see Phase 4.
4. **Crittable.**
   - "Hosts can't theme" stays (fixed bindings).
   - Raising the tool into the top layer was tried and rejected (DECISIONS); the policy follows it.
   - No custom elements registered on host pages; its configurable `tagName` stays.
   - "No build step" stays unless D3 says otherwise.
5. **Unchanged.** Snowlands stays dark-only (#1101) and Bookshelf keeps zero radius. They're theme values, which this system lets differ.

## Boundaries
- **Product repos get branches and PRs only**, never a commit on a main checkout. Nothing merges to a product's main or deploys to its normal site (portfolio staging included) until Phil says so; cutover order is Snowlands and Bookshelf, then the portfolio. Phase 0's bench works in its own worktrees.
- **persistablejs is out of scope** (cleanroom rule).
- **Public repos** (crittablejs, skills-public): nothing is pushed without Phil's OK.
- **Deploy gates set migration order:**
  - Bookshelf deploys to the NAS on merge to `main`, so it gets a local build and checks before merging.
  - Snowlands deploys from main.
  - The portfolio goes to staging first.
  - Crittable's released tags never move.
  - The Shopify plan is never touched.

## Assumptions and caveats
- **The behaviour matrix is code-derived.** Phase 1 step 1 measures it before anything is built.
- **Browser support** was checked by web search on 2026-12-18:
  - Invoker commands: Baseline newly available since Safari 26.2, December 2025.
  - Anchor positioning: Baseline newly available since Firefox 147, January 2026.
  - `@scope`: Baseline newly available since Firefox 146.
  - Customizable select: Chrome and Safari 27 only.
  - Scoped custom element registries: Chrome and Edge 146 and Safari 26; Firefox unclear. Not relied on.
  - Reference Target (cross-root ARIA): a Chromium intent to ship, June 2026; not relied on, which is one reason components that wrap product content use light DOM.
  - Popover: Firefox from 125 (April 2024), so not on Crittable's 2023 floor. (From memory; to confirm when the overlay controllers are written.)
  - Firefox status for cross-document view transitions, scroll-driven animations, and `text-box` trim is unverified, so those are enhancements.
- **React 19 and custom elements.** React 19 sets properties and listens to custom events on custom elements. Re-rendering around a light-DOM element is the risk the conformance re-render test covers.
- **Evals evidence.** The pilot's evidence that product context improves *design* is weak (C2 won 3 of 9 blind pairs). The strong findings are that theme defaults drive contrast and that agents lack component roles. This plan leans on those.

## Open questions
- [x] D0: shared components, with per-product subsets, themes, semantics, domain models, and canonical compositions (Phil, 2026-12-18).
- [ ] Implementation route: native elements, controllers, anatomy CSS, light-DOM web components, vendored copies (this plan; Phil said "That sounds right" to the controllers-plus-elements outline and asked about web components).
- [ ] D5: vendor Groundwork code into crittablejs, which publishes it under MIT? Until then Crittable takes contracts and tests only.
- [ ] Gate B: Snowlands' overlays move as a family per surface? (Recommended.)
- [ ] D3: does Crittable stay build-free? (Recommend yes.)
- [ ] D4: turn on the portfolio's drafted CI? It also turns on staging deploys. Until then, its checks run in `build.mjs`.
- [ ] Should `groundwork` ever be public? (Recommend private until something earns a release; D5 is the first case.)
- [ ] Bench: local only, or also a published read-only snapshot?
- [ ] Portfolio `--dim` on paper is 3.3:1 against 4.5 (found in Phase 0).

## Sources
- Code surveys and Fern summary: [data/surveys.md](surveys.md)
- https://design.buildwithfern.com/agents (accessed 2026-12-18)
- https://web.dev/blog/web-platform-01-2026 (anchor positioning Baseline, accessed 2026-12-18)
- https://developer.mozilla.org/en-us/docs/web/api/invoker_commands_api (accessed 2026-12-18)
- https://caniuse.com/wf-customizable-select and https://webkit.org/blog/18117/the-golden-rule-of-customizable-select/ (accessed 2026-12-18)
- https://caniuse.com/mdn-css_at-rules_scope (accessed 2026-12-18)
- https://www.w3.org/community/reports/design-tokens/CG-FINAL-resolver-20251028/ (DTCG 2025.10 resolver, accessed 2026-12-18)

- https://developer.chrome.com/blog/scoped-registries (scoped custom element registries, accessed 2026-12-18)
- https://groups.google.com/a/chromium.org/g/blink-dev/c/eBx3sXIfJnw (Reference Target intent to ship, accessed 2026-12-18)

## Log
- 2026-12-18: surveyed five codebases and read Fern's page; wrote the first draft.
- 2026-12-18: crit round 1, NOT CLEAN (5 blocking). Changes:
  - Component layer reframed as contracts plus shared CSS plus a conformance suite, with shared implementation earned at Gate A using numbers.
  - Added the behaviour × product matrix and the top-layer policy.
  - Crittable takes CSS and contracts only, stays build-free, and gets a token `--check`.
  - Added a write-back step and exit.
  - Fixed the nits.
- 2026-12-18: crit round 2, NOT CLEAN (2 blocking). Changes:
  - The top-layer policy states outcomes; it lists mechanisms that pass and one that doesn't (a manual popover over a modal).
  - Gate A now runs on the measured matrix before fixes, with one-product trials and a regression clause.
  - Added D0 (the reframing is Phil's call).
  - Write-back lands where each product's guards already look, and Crittable's token file lives in crittablejs.
  - Shared CSS: layer placement, `data-gw-*` namespace, `@supports`.
  - Invisible fixes are judged by tests alone.
  - Corrected the matrix counts.
- 2026-12-18: crit round 3, CLEAN. Folded in its concerns:
  - Gate A counts the second binding, uses one primary metric, and has a tie-breaker.
  - Flight clone enters the top layer.
  - Focus is restored on the toaster move.
  - The portfolio's `site.css` role layer is included.
  - Crittable keeps one token export.
  - The Mantine tuple rule is stated.
- 2026-12-18: crit round 4 (fresh critic), NOT CLEAN (2 blocking). Changes:
  - Corrected the Bookshelf facts: no Undo toasts, and the Bits UI dialog is modal. Its mechanisms are marked unverified until measured.
  - Agent tooling now has Phase 0 and Phase 1 steps and exits.
  - Added bench data (Bookshelf fixture, Snowlands stub coverage) and an LCP baseline.
  - Write-back first reproduces current values byte for byte.
  - Namespaced tokens need a stated reason.
  - Gate A extrapolates adoption.
  - The parity threshold is stated.
  - One drift mechanism (`--ack`).
  - Same-origin proxy for bench notes.
  - Crittable copies shared CSS by hand, with a check.
- 2026-12-18: crit round 5, NOT CLEAN (1 blocking: the portfolio has no live CI). Changes:
  - Portfolio checks run in `build.mjs`, and D4 is added.
  - The toaster renders inside the dialog, which also handles the focus trap.
  - "Identical computed values" defines the first write-back.
  - Contrast has an allowlist for accepted misses.
  - Gate A gets an adoptability edge case.
  - LCP method stated.
  - Snowlands `AGENTS.md` cut plan.
  - Crittable's CSS copy is checked against a file in its own repo.
  - Raw-control lint, `gw check`, and `gw gap` are placed in Phase 0.
- 2026-12-18: crit round 6, CLEAN. Folded in its concerns:
  - The portfolio conformance suite runs on the desktop runner, not the laptop.
  - The Phase 1 toast test fires while the dialog is opening.
  - Fixed the Mantine sentence.
- Final state: CLEAN after 6 rounds (two critics; the second started fresh at round 4).
- 2026-12-18: **version 2.** Phil answered D0 (shared components; per-product subsets, themes, semantics, domain models, and canonical compositions) and asked about web components. Rewrote the pitch, layers, L2, L3, bench (as built), agents, Phases 1 to 4, decisions, and open questions. Kept Phase 0, the survey matrix, the top-layer policy, and L4. Gate A is replaced by an adoption review. Crit rounds restart at v2-1.
