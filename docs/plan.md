---
title: One component layer, four products: a cross-product design system (pitch and plan)
status: estimate-v1
started: 2026-12-18
updated: 2026-12-18
tags: [design-systems, agents, portfolio, snowlands, bookshelf, crittable, product-design-context, sandbox]
---

# One component layer, four products

Working name: **Groundwork**. Follows [Design systems for agents](../2026-12-07-design-systems-for-agents/README.md). Evidence: [data/surveys.md](surveys.md) (five code surveys plus Fern's agent page). Crit rounds: [crit/](crit/).

## Question
What is the path to a modern, high-polish design system whose component layer is a superset that serves the portfolio, Snowlands, Bookshelf, and Crittable (Crittable.js and crittable-shopify), while every other layer (tokens, expression, framework binding, browser floor, product model) can be swapped per product? It should come with a persistent sandbox for tuning, not a one-shot handoff. Reworking product UI is in scope when it makes the experience better.

## Current answer (the pitch)

**Make the component layer a contract, not a codebase. Share code only where the contract proves the same thing failing twice.**

Four products, four stacks: React 19 with Mantine, Svelte 5 with Bits UI, static pages behind a build allowlist and CSP hashes, and a zero-dependency, strict-CSP, shadow-DOM embed on other people's pages. Each already has a mature, product-specific system: role-named tokens, design-context docs (in `docs/design-context/`, `design/`, or `spec/`), approved canonicals, and checks. A shared JavaScript component library would have to cross every framework boundary and Crittable's page footprint. And on the evidence so far, most of the experience bugs the surveys found sit in one product each, inside components those products already own.

So the component layer that serves all four is **a superset of component contracts**. Each contract names a component's anatomy (parts and slots), states, roles (what it's for and where it attaches), a token interface, and a behaviour and accessibility contract. Three things ship from it:

1. **Shared CSS**: anatomy styles written only against role tokens, in a named cascade layer. Each product declares where that layer sits; Snowlands already places Mantine between Tailwind's layers, at `index.css:3`. Anatomy attributes use their own namespace (`data-gw-part`, `data-gw-state`), because Bits UI and others already emit `data-state`. Newer features (`@scope`, anchor positioning, relative colours, `light-dark()`) sit behind `@supports`, so the same file is valid on Crittable's 2023 floor. Crittable has no build step, so it takes shared CSS by hand-copying the rules it adopts into its `SKIN` string. The adopted rules are kept as a file inside the public crittablejs repo, the same way its DTCG token file is. Its CI checks the `SKIN` copy against that file. The bench, not Crittable's CI, flags when that file falls behind `groundwork`.
2. **A conformance suite**: framework-neutral Playwright and axe tests (keyboard, focus return, touch path for hover, top-layer order, reduced motion, contrast of the token pairs actually used), run against each product's own implementation in each product's real pages.
3. **Generated agent metadata**: roles, `use_instead`, and one-line whys, so agents pick the right component for the job (the evals pilot's clearest finding is that design systems don't carry component roles).

**Shared implementation is earned, not assumed.** A component gets one shared implementation, native-first, using popover, `<dialog>`, invoker commands, and anchor positioning, only when the conformance suite shows the same contract failing in two or more products and the shared fix costs less than the local ones. Gate A sets those numbers before Phase 1. If nothing earns it, the system is still whole: contracts, CSS, tokens, conformance, and the bench.

**Everything else swaps per product:** token values (role names are shared), expression (shape, elevation, motion personality, density, signature pieces), framework binding, browser floor, and the product layer, which stays product-design-context's.

**The bench is where it lives.** It's a persistent local sandbox that renders the four products' real surfaces side by side. Phil can turn token and expression knobs across all of them at once, run the conformance suite, compare variants blind, and write edits back to each product's source as a diff that passes that product's own tests. It isn't a docs site. Because tuning never ends, the bench, not a document, is the deliverable.

**This reframing is Phil's call (D0).** "Component layer" here means contracts, shared CSS, and conformance tests, with each product keeping its own component code. Here's what that gives up: there is no single shared component library, and no shared native implementation, until Gate A earns one. The bleeding edge then lives in the CSS, which uses cascade layers, `light-dark()`, relative colours, container queries, and anchor positioning behind `@supports`, and in the bench and the agent harness. The alternative is to commit to shared native components now, accepting the cross-framework and page-footprint costs the crit rounds found. Recommendation: the contract framing.

Why this beats "share tokens and tooling only": it *is* that alternative, plus the two things the alternative leaves out. One is a shared definition of what each component must do, checked by machine in every product. The other is a rule for when duplicated behaviour becomes shared code. Phase 0 delivers the alternative whole. Phases 1 and 2 add the contract layer and let data decide on shared code.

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

Read honestly: the cross-product failures are about **contracts and tokens** (interactive elements, touch paths, motion, contrast), which shared CSS, tokens, and a conformance suite fix. None of them yet proves a shared JavaScript component is needed. That's why shared implementation is gated.

**Bugs to fix regardless** (single-product; each through its product's normal flow, none waits on this plan):
- Bookshelf: cover-picker selection never shows (`BookEditForm.svelte:184`); Continue reading loads full covers into thumbs (`CurrentlyReading.svelte:87,128`); MiniPlayer cover is unversioned.
- Snowlands: mana symbols are emoji (`utils/manaSymbols.ts`); `CardNameLink` has no key handler; the black colour-identity symbol vanishes on zinc.
- crittable-shopify: re-sync the storefront copy, which predates the CSP fixes, and fix the sync script that points at the removed `demo2/`. The admin deletes without a confirm (`ThreadBlock.jsx:110,128`).
- Portfolio: `phil-light.js` runs an endless rAF loop; the lightbox has no focus trap.

## The layers

Bottom to top. **Fixed** means one shared definition; **swaps** means each product brings its own.

| Layer | Fixed or swaps | What it holds |
|---|---|---|
| L0 Browser floor | swaps | which features may be assumed. Snowlands: current evergreen. Bookshelf: evergreen, plus the e-ink reader if that rework goes ahead (no animation, no translucency). Portfolio: Baseline widely available, with newly available features as enhancements. Crittable: its stated floor, "a browser from 2023 or later" (`docs/page-footprint.md:3`) |
| L1 Behaviour contract | fixed | what a component must do, written as conformance tests: keyboard model, focus return, light dismiss, touch path, **top-layer policy**, reduced motion |
| L2 Component contracts | fixed (superset) | anatomy, states, roles, token interface, a11y contract, generated metadata; shared CSS per contract |
| L3 Tokens | names fixed, values swap | DTCG 2025.10 source, resolver for mode, density, and contrast; product-only roles in declared namespaces |
| L4 Expression | swaps | elevation style, shape language, motion personality, density, focus-ring shape, type pairing |
| L5 Product | per product | product types, object components (`OfferPrice`, `Cover`, `Pin`), canonicals, design-context docs |
| Implementation and binding | per product by default | Mantine, Bits UI, hand-written vanilla, and Crittable's own builders, each conforming to L1 and L2. Shared native implementation only when earned (Gate A) |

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

### L2: the contract superset, triaged

Inventory comes from the surveys, not a generic atom list. Triage uses product-design-context's terms: accelerators get contracts; differentiators stay product-side; diluters get cut.

**Accelerators (contracts, in priority order):**
1. **Interactive element and hover target.** Every clickable thing is a real control. Every hover reveal has a touch path and a keyboard path. Highest cross-product count (2 each).
2. **Overlay family.** Popover, Menu, Tooltip, Dialog, Sheet, under the top-layer policy.
3. **Feedback.** Toast (with an optional action such as Undo), and InlineConfirm. The inline confirm is already approved in Bookshelf and Crittable; Undo exists in Snowlands and Crittable. The contract codifies these, and a product opts into Undo.
4. **Relationship layout.** Ledger (aligned columns with header pairing; virtualisation and row height as props; phone expansion), ExpandRow, IndexRow, and spacing by meaning. Snowlands has four table systems; Bookshelf's admin pages use ad-hoc boxed rows.
5. **Media.** Image with fallback, Lightbox, MediaPlayer (poster swap, in-view play, reduced motion).
6. **Input and chrome.** Field, Select, Facet panel, Button roles, Icon registry, EmptyState, Skeleton, Focus ring (its shape comes from L4).

**Differentiators (stay in L5):**
- Snowlands: store price cell, mana symbols (as labelled SVG, replacing emoji), sparkline.
- Bookshelf: Cover, stamp, cover flight, reader.
- Crittable: pin, bubble, mark critter, faces.
- Portfolio: sign scene, sprite, margin notes, case lock, motifs.

**Diluters (cut as each product is touched):**
- Snowlands: the second type scale, the second skeleton, `UIElementsPage.tsx` (the bench replaces it), and the Paper sheen.
- Portfolio: the `pitch/*` copies of site styles; dead `scenes.js`, `phil-walk.js`, and `.way`.
- Bookshelf: three Plex Mono weights for one stamp.

**Rules for any shared implementation** (if Gate A earns one):
- Light-DOM custom elements never add, remove, or reorder children that React or Svelte own. A conformance test re-renders the host around them.
- Nothing registers a global custom element name on a host page through Crittable. Crittable takes contracts, tokens, expression, and CSS only, and keeps its own builders and configurable `tagName`.

### L3: the token contract

- **Source and outputs.** The source is DTCG 2025.10 JSON, with the resolver module for mode, density, and contrast. Generated outputs: CSS custom properties, TS and Svelte types, a JSON index for agents, and a one-line why per token.
- **Role names are the shared contract; values are per product.** The contract is tested against all four identities at once:
  - Bookshelf: zero radius, hard offset shadows.
  - Snowlands: dark-only zinc and ice.
  - Crittable: on-page marks that never theme.
  - Portfolio: night and paper grounds.

  Product-only roles live in declared namespaces (`sl.*`, `bs.*`, `cm.*`, `pf.*`).
- **Measure.** Every product token maps to a shared role or a declared namespace, with zero left unmapped. Unmappable ones are open questions, not forced fits.
- **Role groups:**
  - surface, ink, and line ladders
  - status, plus each product's selection colour
  - on-solid and scrim
  - space by meaning (related, group, section)
  - type by role
  - radius by role (control, container, object)
  - elevation by role
  - motion by job (enter, exit, feedback, lift), as duration and easing pairs
- **Fixed by declaration.** A token a product doesn't let anyone theme is declared fixed, not left out. That is how Crittable's "hosts can't theme" survives.
- **Why it matters.** The evals pilot's accessibility finding was that contrast failures came from a system's theme defaults, which argues for exactly this layer.

### L4: expression

Expression is what makes two products on the same contracts feel like two products:
- **Elevation.** Hard offset, soft, or none.
- **Shape.** Square; 6px controls and 10px containers; or one sharp corner pointing at the anchor.
- **Motion personality.** Bookshelf's one curve, Crittable's "only the mark acts", the portfolio's strong ease-out on cursor entry.
- **Density, focus-ring shape, and type pairing.**

It's implemented as token sets plus one small `@layer gw.expression` stylesheet per product.

## The bench (the sandbox)

The bench is Phase 0's main deliverable, and it stays where the system gets tuned for as long as the system exists. Its centre of gravity is real product surfaces, not isolated specimens.

- **Where.** A new private repo, `groundwork`, holding the system source and the bench, served at 127.0.0.1. It has no deploy hooks.
- **Surfaces.** Each product's real pages, live, side by side:
  - Snowlands on its stub backend (never the real scrapers).
  - Bookshelf with dev books.
  - Crittable's `sample/states.html`, which shows every glossary state.
  - The portfolio's local build.

  A dev-only bench client in each product applies token and expression overrides over `postMessage`. Where the client lives:
  - **Crittable:** only in `sample/`, never in `pinwall.js`, so it can't become a host theming path.
  - **Portfolio:** outside the build allowlist and CSP hashes.
  - **Snowlands and Bookshelf:** stripped from production builds, with a test proving it. Bookshelf deploys when a branch merges to `main`, so check locally before merging.
- **Components.** Every contract × product × state × density. Each is rendered from the product's own real components, never hand-drawn specimens: Snowlands' hand-made specimen page drifted, and Crittable's builder-rendered one didn't.
- **Tokens.** Values can be edited per product and mode. A live contrast matrix covers every token pair the components use. A probe-theme mode makes every role a loud, unique colour, so raw values that ignore the system stand out.
- **Conformance.** Runs the L1 and L2 suite against each product's surfaces and shows the behaviour × product matrix live. This replaces the survey-derived matrix above with measured data.
- **Compare.** A blind A/B of two variants on the same surface, with Phil's choices recorded to a file. "Better" means Phil's blind picks plus deterministic checks, never a model judge: in the evals pilot the model judge disagreed with the designer, κ 0.08.
- **Write-back.** An edit becomes a diff on a branch in the product's repo, in that product's own token file. Nothing auto-merges.
- **Drift.** product-design-context's existing `check_design_context.py --ack` covers canonicals. For tokens and contracts, the same script gains fingerprints of each source, borrowed from Fern. One mechanism, not two. A change names the docs and canonicals it affects and needs an explicit `ack`. Formatting alone never counts.
- **Notes.** Crittable is embedded in the bench, so tuning notes pin onto the surface they're about. The bench reverse-proxies each product's dev server under its own origin. Crittable reaches same-origin frames only, so the product frames have to be same-origin for notes to land in them.
- **Agents.** Agents use the same sources through a small CLI (`gw tokens`, `gw docs <contract>`, `gw check`, `gw gap`), not the bench UI.

## For agents

- **Generated metadata, never hand-written.** Per contract: parts, states, roles, `use_instead`, the a11y contract, and whys, emitted as JSON plus short markdown. Fern's work and Sam Rose's harness work agree on this.
- **Router file.** An `AGENTS.md` per product under 60 lines, CI-tested for length, the line "not done until checks pass", and that every path exists. Add hallucination redirects, for example "`Card` is not a component here. Use `IndexRow` or the product's object component".
- **Roles as API where the binding allows it.** Mode switches take the views they switch. Destructive actions take InlineConfirm. Dialog is for confirmations and rare blocking tasks.
- **Keep the layers separable for measurement.** Groundwork is the evals' C1 layer (system plus guidance). Each product's design-context folder is C2. They stay in separate files, so product-design-context-evals can add Groundwork as an arm without confounding the two.
- **Deterministic checks first.** Role-token lint, extended to CSS. Raw-control lint whose message names the replacement. The conformance suite, contrast checks, `ai_tells.py`, and drift. No LLM in the enforcement path.

## Plan

Each phase has an exit criterion. Gates and decisions are Phil's.

### Phase 0: contract, bench, and write-back (no product behaviour changes)
1. Create `groundwork` (private). Write DTCG source per product, starting from **read adapters** that import each product's current tokens:
   - Bookshelf: `app.css`.
   - Snowlands: `theme.ts` + `index.css`.
   - Crittable: through `scripts/export_design_system.js`, which is extended to emit the DTCG file itself, so Crittable keeps one generated token export, not two.
   - Portfolio: `tokens.css` and the second role layer in `site.css:21-94`. That layer has about 37 roles, mostly `color-mix` derivations, copied in `pitch/base.css`.

   Map them onto shared role names.
2. Draft the role contract. Record every role that won't map as an open question.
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
  - Every product-namespaced token carries a one-line reason it can't be a shared role, and the bench reports the shared-versus-namespaced share per product.
  - The Bookshelf dev library and the extended Snowlands stub render in the bench.
  - The `AGENTS.md` tests, the CSS token lint, and the raw-control lint run in each product's check gate: CI for Snowlands, Bookshelf, and Crittable, and `build.mjs` for the portfolio.
  - A token-value change that lowers contrast below the threshold fails a contrast test in each product. Known, accepted misses are allowlisted by name with their source, so the test changes no values and overturns nothing: Crittable's muted and resolved rows (DECISIONS:270), and whatever the first run finds for the portfolio's `--dim`, which goes to Phil as a decision rather than an automatic fix. Bookshelf's `tokens.test.js` only scans `.svelte` and `.js` files, so the bench's contrast matrix is added as a test there.

### Phase 1: contracts and conformance
1. Write contracts and conformance tests for the top three accelerators: interactive element and hover target, overlay family under the top-layer policy, and feedback.
2. Run them against all four products in the bench, before fixing anything. The measured matrix replaces the survey matrix.
3. **Gate A** (below) runs on that measured matrix.
4. Fix each failure the way Gate A decided:
   - **Local:** inside the product's own implementation (Mantine, Bits UI, vanilla, Crittable's builders), with the shared CSS where it fits.
   - **Shared:** one native implementation adopted by the failing products whose floor allows it.
- **Exit:**
  - The suite runs green for the touched surfaces in each product's CI. For the portfolio, it runs from the bench on the desktop runner until D4 is decided.
  - The measured matrix and the Gate A record are kept in the bench.
  - Generated metadata exists for each of the three contracts: parts, states, roles, `use_instead`, and whys. `gw docs <contract>` serves it, and a CI test fails when a contract's source changes without its metadata being regenerated.
  - Visible changes: Phil makes at least 5 blind picks per surface in Compare, and the new version is picked or tied in at least half.
  - Invisible fixes (keyboard, touch path, focus): judged by the tests alone.
- **Gate A (Phil; numbers proposed here, confirmed before Phase 1 starts).** For each contract, take *n*, the number of products failing it in the measured matrix.
  - If *n* < 2, the fix is local. It is also local when fewer than two of the failing products could adopt a shared implementation. Crittable takes CSS only, and a product's browser floor may rule the implementation out.
  - If *n* ≥ 2, run a **one-product trial** of each route in the same product: the local fix, and the shared native implementation.
  - The shared trial is not only its build. It also counts adoption in **two products on different stacks**, so the second binding's cost is measured.
  - The shared route wins when **shared build + (mean measured adoption × *n*) ≤ local trial × *n* ÷ 1.5**, and it works on every adopting product's floor without a polyfill. Adoption is measured in two products and extrapolated to all *n*, so the gate doesn't favour shared code as *n* grows.
  - **Primary metric:** agent-hours from the session logs.
  - **Tie-breaker:** changed lines plus tests added. It is used only when the hours fall within 20% of each other.
  - **Maintenance clause:** a contract fixed locally that regresses in two or more products within six months comes back to Gate A.

### Phase 2: relationship layout and media
1. **Ledger contract.** Write it from Snowlands' price grid: virtualisation, measured columns, header pairing, phone expansion. Migrate Snowlands' four table systems onto one implementation inside Snowlands (TanStack plus the contract), keeping the store price cell as a product cell. Bookshelf's admin pages move to IndexRow.
2. **Image with fallback and MediaPlayer.** Bookshelf builds `Cover` on the contract, fixing its 12 raw images. The portfolio's three Rive loaders become one player.
- **Exit:**
  - One table system in Snowlands, one cover path in Bookshelf, one player in the portfolio.
  - Every canonical that cites a replaced component is re-approved by Phil by name.
- **Gate B (Phil): Snowlands and Mantine.** Options:
  - Keep Mantine for inputs, layout props, and notifications, under the contracts.
  - Move to Tailwind plus contract CSS and a small headless layer over time. That removes the double type scale and the radius collision, but it is the largest migration here. Mantine's body-level portals are a known cost either way.

### Phase 3: Crittable
1. Crittable adopts the shared role names and expression where they describe it. Its values and rules stay its own: one yellow, fixed on-page marks, and the move-into-dialog policy.
2. The conformance suite runs against `sample/states.html`.
- **Exit:**
  - `--check` passes, and so do the smoke test and the state sheet.
  - Size and CSP posture are unchanged.
  - A release tag only on Phil's OK; tags never move.
- **D3 (Phil):** does Crittable ever get a build step to compile tokens in? Its README says "There is no build step". Recommendation: no; keep the `--check`.

### Phase 4: portfolio
1. Merge the `pitch/*` styles back onto one stylesheet family on the generated tokens.
2. Add motion tokens. Rebuild the lightbox and players to their contracts: focus trap, a skip link, and no removed focus rings.
3. Ship to staging first, and to production only on Phil's OK. Update the allowlist and CSP hashes with the file list.
4. Flag: `design/system.md` was approved as "a stable system" on 2026-12-17 (`design/decisions.md`). Phase 4 maps it onto Groundwork's roles without changing its values or roles unless Phil says so.
- **Exit:**
  - The style census shows token-only values, and no component selector is defined in two stylesheets.
  - The lightbox and players pass conformance.
  - LCP is no worse than the Phase 0 baseline.

### Ongoing (the bench's job)
- Re-run conformance and drift on every product change.
- Harvest approved screens as canonicals.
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
2. **Bookshelf.** Menus on a shared Popover (`surfaces.md:70`, PR #42) and the toast plus inline confirm pattern (`decisions.md`). Phase 1 keeps both and codifies them, under the top-layer policy.
3. **Portfolio.**
   - "A new value is a new token, and needs Phil's OK" (`CLAUDE.md:11`): write-back changes are per-token approvals.
   - "Ten templates, no eleventh" stays.
   - `design/system.md`'s stable system: see Phase 4.
4. **Crittable.**
   - "Hosts can't theme" stays (declared fixed tokens).
   - Raising the tool into the top layer was tried and rejected (DECISIONS); the policy follows it.
   - "No build step" stays unless D3 says otherwise.
   - Shared CSS entering Crittable passes the originality check (`spec/private/overlap.py`).
5. **Unchanged.** Snowlands stays dark-only (#1101) and Bookshelf keeps zero radius. They're theme values, which this system lets differ.

## Boundaries
- **No product changes in this session.** Phase 0 starts on Phil's go.
- **persistablejs is out of scope** (cleanroom rule).
- **Deploy gates set migration order:**
  - Bookshelf deploys to the NAS on merge to `main`, so it gets a local build and checks before merging.
  - Snowlands deploys from main.
  - The portfolio goes to staging first.
  - Crittable's released tags never move.
  - The Shopify plan is never touched.

## Assumptions and caveats
- **Code-derived only.** The surveys read code; nobody ran builds or looked at screens. Every experience claim, and the behaviour matrix, is code-derived until the bench measures it.
- **Browser support** was checked by web search on 2026-12-18:
  - Invoker commands: Baseline newly available since Safari 26.2, December 2025.
  - Anchor positioning: Baseline newly available since Firefox 147, January 2026.
  - `@scope`: Baseline newly available since Firefox 146.
  - Customizable select: Chrome and Safari 27 only.
  - Firefox status for cross-document view transitions, scroll-driven animations, and `text-box` trim is unverified, so those are enhancements.

  None of these is on Crittable's 2023 floor, which is why Crittable takes CSS and contracts, not shared behaviour code.
- **Evals evidence.** The pilot's evidence that product context improves *design* is weak (C2 won 3 of 9 blind pairs). The strong findings are that theme defaults drive contrast and that agents lack component roles. This plan leans on those.

## Open questions
- [ ] D0: should the component layer be contracts plus shared CSS plus conformance tests, with shared code earned at Gate A? (Recommend yes.) Or should it be shared native components from the start?
- [ ] Gate A numbers: shared build + (mean adoption × *n*) ≤ local trial × *n* ÷ 1.5. Agent-hours are the primary metric and lines the tie-breaker, with a six-month regression clause. Right numbers?
- [ ] D4: turn on the portfolio's drafted CI? It also turns on staging deploys. Until then, its checks run in `build.mjs`.
- [ ] Gate B: does Snowlands keep Mantine under the contracts, or move off it?
- [ ] D3: does Crittable stay build-free, with a token `--check`? (Recommend yes.)
- [ ] Should `groundwork` ever be public? (Recommend private until something earns a release.)
- [ ] Bench: local only, or also a published read-only snapshot?

## Sources
- Code surveys and Fern summary: [data/surveys.md](surveys.md)
- https://design.buildwithfern.com/agents (accessed 2026-12-18)
- https://web.dev/blog/web-platform-01-2026 (anchor positioning Baseline, accessed 2026-12-18)
- https://developer.mozilla.org/en-us/docs/web/api/invoker_commands_api (accessed 2026-12-18)
- https://caniuse.com/wf-customizable-select and https://webkit.org/blog/18117/the-golden-rule-of-customizable-select/ (accessed 2026-12-18)
- https://caniuse.com/mdn-css_at-rules_scope (accessed 2026-12-18)
- https://www.w3.org/community/reports/design-tokens/CG-FINAL-resolver-20251028/ (DTCG 2025.10 resolver, accessed 2026-12-18)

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
