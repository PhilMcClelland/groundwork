CLEAN

Round 6, 2026-12-18. This re-reviews the README after the round-5 revisions.

## Round-5 items

- **B1 (portfolio CI): resolved.**
  - README:221 sends every portfolio check through `build.mjs`. That gate already fails the build on style lint, and it already loads each page headless, so Playwright-style checks fit there.
  - The exits at README:232 and :243 name the right gate for each product.
  - D4 (README:339) leaves turning on CI as Phil's decision.
- **Mantine shade: correct.**
  - `theme.ts:104` sets only `primaryColor`, so `primaryShade` falls back to the Mantine default, 6 in light and 8 in dark.
  - `App.tsx:279` sets `forceColorScheme="dark"`, so the shade in use is 8.
- **Toaster mechanism: resolved.** README:92 renders the toaster inside the dialog, which also deals with the focus trap. It stays unverified until Phase 1.
- **Write-back test: resolved.** "Identical computed values" replaces "byte for byte" where values move files, and byte-identical source remains for Snowlands and Crittable (README:229).
- **Contrast exit: resolved.** Accepted misses are allowlisted by name and source, and the portfolio's `--dim` goes to Phil as a decision (README:233).
- **Gate A edge case: resolved.** README:249 makes the fix local when fewer than two of the failing products can adopt shared code.
- **The rest: resolved.**
  - The LCP method is stated (README:216).
  - Snowlands' `AGENTS.md` cut plan is stated (README:218).
  - Crittable's CSS copy is checked against a file in its own repo (README:24).
  - `gw check` and `gw gap` are placed in Phase 0 (README:220).

## Concerns

- **C1. Running the conformance suite in `build.mjs` puts a full suite on the laptop.**
  - Phil's standing rule is "Never CI here. Always GHA or at least desktop runner" (2026-11-16). The portfolio is built and deployed by hand from the laptop.
  - **Fix:** run only the lint and `AGENTS.md` checks in `build.mjs`. Run portfolio conformance from the bench on the desktop until D4 is decided, and say so in D4.
- **C2. The toaster can sit inside a transformed element.** On phones, Bookshelf's dialog slides up with a `transform` animation (`app.css:358`, `:365`). While that runs, a `position: fixed` toaster inside it is placed relative to the dialog, not the viewport. It's brief, because the animation has no `forwards` fill, but the Phase 1 test should fire a toast while the dialog is opening.

## Nits

- **README:208 is a garbled sentence.** It reads "…and Snowlands is dark-only. and the other shades come from…". Drop the stray full stop. It could also cite `forceColorScheme` as the evidence.
- **README:99 now says "five outcomes", which matches.** No change needed.

No new blocking issues.
