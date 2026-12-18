CLEAN

Version 2, round 3, 2026-12-18. This reviews `docs/plan.md` at `a02a02a` against round 2, the D5 decision ("MIT's good."), and the product code at the same commits as before. Nothing was built or run.

N1 and N2 are resolved, and the binding model now holds up in every scoped region I checked. Nothing new blocks. Four concerns remain, all about edge cases the conformance fixtures should name before Phase 1 builds against them.

## Round-2 items

### N1 (open state): resolved
- Plan:58-62 now says the element closes itself and fires `gw-toggle` afterwards, and the product applies it to its own state. The conformance tests match what the platform allows.
- **React 19.** On a custom element, React 19 turns an `on…` prop into an `addEventListener` call on the prop name minus `on`, with case kept, so `ongw-toggle={e => setOpen(e.detail.open)}` listens for `gw-toggle`. React also sets `open` as a property, because the element defines it (`'open' in el`). After a native close, `setOpen(false)` re-renders with `open` going from `true` to `false`, so React writes the property, which is already closed and so a no-op. A later `setOpen(true)` changes the value again, so React writes it and the popover reopens. The round-2 failure (a stale `true` that can't be set again) is gone, because the product's state now follows the browser.
- **Svelte 5.** Svelte sets `open` as a property on a defined custom element and attaches `on…` attributes as listeners. Bookshelf's `ui/Popover.svelte` keeps its `open = $bindable` API and maps it to the event inside the wrapper.
- **"Stays mounted" is migration work in Bookshelf, not a break.** Mantine's `Modal` already takes an `opened` prop. Bookshelf instead mounts its dialogs already open, inside `{#if}` blocks:
  - the book dialog, `{#if $activeBookId}<BookDetailModal …>` (`App.svelte:176-178`), with `ui/Dialog.svelte` defaulting to `open = $bindable(true)`;
  - the Wishlist sheet (`pages/Wishlist.svelte:79-80`);
  - the MissingEpubs preview (`pages/MissingEpubs.svelte:931-934`).

  Each caller changes to a mounted element with `open` in the adoption branch. The book dialog's cover flight depends on the landing place existing on the dialog's first frame (`docs/design-context/surfaces.md:66`), so that branch has to keep the timing. Its Compare and conformance cover it.
- The plan's Svelte 5 fixture page should include a hyphenated `on…` event, to confirm the compiler treats it as a listener. I didn't verify that in Svelte's source.

### N2 (bindings under scoped themes): resolved
`:where([data-gw-root]) { --gw-x: var(--semantic) }` puts the `var()` on every component root. Each root resolves it against whatever it inherits there. I checked each scope:
- **Bookshelf `.theme-dark`.** The dark values are redefined on the region (`app.css:148-149`), and a gw root inside it inherits them, so the binding resolves dark. Light values sit in `@theme`, which Tailwind emits on `:root`, and they are inherited the same way. To check: whether Tailwind 4.1 still emits an `@theme` variable that is referenced only from non-utility CSS, such as the binding block. `@theme static`, or a computed-value assertion in conformance, settles it.
- **Portfolio `[data-scene]`.** `--g` is set on the chapter section (`site.css:959-962`), and a root inside it resolves `var(--g)` to that chapter's ground.
- **Portfolio paper case pages.** `html:has(> body.case)` sets tokens on `<html>`, which every root inherits.
- **Top layer.** A popover or modal shown in the top layer is still the DOM child of its region and inherits through the DOM, not the layer, so the binding holds there too.
- **The moved toast region.** It re-resolves at its new parent, inside the dialog.
- **Shadow-DOM leaves.** The binding matches the host in the light DOM, and custom properties inherit into the shadow.
- **Crittable** is better off than with `:root` bindings. A host page that uses Groundwork declares `--gw-*` only on its own roots, so nothing inherits into Crittable's shadow root. Crittable's fixed bindings on its own roots win in any case, so "hosts can't theme" holds.
- **Specificity and layers.** `:where()` has zero specificity, and the binding blocks are unlayered in every product's token file. They beat anatomy defaults, which live in `var()` fallbacks (plan:81). Nothing here depends on layer order.

### Concerns and nits
- **C-A (vendored paths): resolved.** Each path sits inside its build context and dev-server root (plan:65). `portfolio-v3-local/vendor/` already exists.
- **C-B (Snowlands Escape): resolved.** The Escape guard is now a Snowlands adapter, and the dropdown case is a fixture (plan:141).
- **C-C (layer order): resolved,** including the computed-order assertion (plan:75-77).
- **C-D (checked paste): resolved.** Controllers are import-free factories, pasted verbatim (plan:306).
- **C-E (draft PRs): resolved** (plan:281).
- **C-F (bench branches): resolved.** Plan:217 adds the branch selector and the stack rebase, and plan:272 puts them in Phase 1's build list.
- **All four round-2 nits: resolved.**

## Blocking

None.

## Concerns

- **C1. Exit motion in CSS works only in Chromium.**
  - Plan:61 runs exit motion with `transition-behavior: allow-discrete`, `@starting-style`, and the `overlay` property.
  - `overlay` ships in Chrome and Edge 117+. Firefox lacks it, and caniuse shows no Safari support (iOS 26.6 is listed as unsupported). web-features marks it "limited availability".
  - Without `overlay`, a closing dialog leaves the top layer at once and loses its `:modal` placement. Its exit then plays at its DOM position, or not at all.
  - Snowlands' dialogs must leave on the `exit` motion (`surfaces.md:119`), and Snowlands' floor is current evergreen, which includes Safari and Firefox. Bookshelf's phone users are on iOS.
  - **Fix:** where `overlay` isn't supported, the controller keeps the element in the top layer until its exit animation ends, then closes it. Add a conformance case on WebKit and Gecko.
  - This doesn't block: the fix lives in the controller, and Phase 1 conformance can check Snowlands' exit-motion rule.
- **C2. Properties set before the element is connected.**
  - React builds an element and its children, sets the initial props, and only then inserts it. Svelte 5 also runs template effects before the fragment is attached.
  - So a component that renders already open gets `open = true` while disconnected. `showPopover()` and `showModal()` throw on a disconnected element.
  - In Bookshelf this is the normal path, not an edge case, until its callers change: its dialogs mount already open (N1 above).
  - **Fix:** the setter queues the state until `connectedCallback`. Add a fixture with `open` true on first render, in both the React and the Svelte page.
- **C3. Tooltips shouldn't need product state.**
  - Plan:58-60 puts Tooltip in the "product holds `open`" group, and says a product that ignores `gw-toggle` is "out of contract".
  - Snowlands is moving 69 Mantine `Tooltip`s plus its `title=` tooltips (plan:275). A `useState` and a handler on every one is heavy work, and the kind of ceremony agents skip.
  - **Fix:** say that when `open` is never set, the component is uncontrolled and owns its own state. The mirror applies only once the product sets `open`. Tooltip is normally used this way.
- **C4. `data-gw-root` on CSS-only components.**
  - Button and link anatomy is "CSS only, no custom element" (plan:166). A native `<button>` has no element to set `data-gw-root` on itself, so the product must write it in markup, or the bindings never reach the button.
  - **Fix:** state that product markup carries it for CSS-only components. Have the raw-control lint, or the unbound-token lint, catch a missing root.

## Nits

- **Since D5, the originality exit needs a reference.** Phase 3's exit says shared code entering Crittable passes `spec/private/overlap.py`. That script reports overlap between Crittable's source and a directory. A verbatim paste of Groundwork controllers matches Groundwork by design. Name what the check compares against (its cleanroom sources, not Groundwork), or the exit can't pass.

- **Snowlands' motion guard no longer sees the vendored files.** `frontend-react/vendor/groundwork/` is outside `src/`, and `motion.test.ts` scans only `src/` (`styles/motion.test.ts:5,53`). Plan:81's "Snowlands' `motion.test.ts` … so anatomy defaults live in `var()` fallbacks" now describes a guard that won't scan them. Either point the guard at the vendor folder, or rely on the vendored checker and say so.
- **The adapter's mechanism.** Snowlands' Escape adapter (plan:141) works if it adds its own window-capture `keydown` listener before Mantine's. Listeners on the same target and phase run in registration order, and `define()` runs before the app mounts (plan:57). Say that this is the mechanism.
- **The read adapters.** They and `gw roundtrip` need to recognise the new `:where([data-gw-root])` block as a token set in each product's file. `gw read` fails on unexpected sets (TRACKER).
- **"Each file self-contained" (plan:306).** Controllers that build on each other (Menu on roving focus, dismissal, and positioning) will either repeat code or need a stated paste order in `pinwall.js`.

Sources: https://caniuse.com/mdn-css_properties_overlay and https://web-platform-dx.github.io/web-features-explorer/features/overlay (accessed 2026-12-18).
