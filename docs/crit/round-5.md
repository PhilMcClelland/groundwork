NOT CLEAN: 1 blocking

Round 5, 2026-12-18. This re-reviews the README after the round-4 revisions.

## Round-4 blockers

- **B1 (Bookshelf facts): resolved.** README:80 now says there are no Undo toasts and that the Bits UI dialog is modal. README:85-86 restates the outcomes, README:92 marks the mechanism unverified and keeps Bookshelf's approved pattern, and README:108 makes Undo opt-in.
- **B2 (agent tooling): resolved.** Phase 0 adds step 7 and the exits at README:229. Phase 1 adds a metadata exit (README:242), so README:36 now holds.

## Blocking

**B1. The portfolio has no CI, but Phase 0 and Phase 1 exits require it.**
- README:229 requires the "`AGENTS.md` tests and the CSS token lint" to "run in each product's CI", and README:240 requires the suite to run "green in each product's CI".
- The portfolio has no live workflows. The `portfolio-art-log` repo has no `.github/workflows`, and `design/staging-and-ci.md:5` says "Nothing here is live. No workflow runs". Its CI sits in `design/ci-drafts/`.
- Turning on `ci.yml` also turns on staging deploys (`staging-and-ci.md:92`), so that is Phil's decision, and no step asks for it. As written, two exits can't be met for one of the four products.
- **Fix:** either add "Portfolio: run these checks in the build's style gate (`build.mjs`), which already fails the build, until Phil turns on `ci-drafts`", or list turning on CI as a Phil decision before Phase 0's exit.

## Concerns

- **C1. The first Bits UI mechanism only half-works.** Exempting the toaster from interact-outside fixes the pointer but not the keyboard, because `trapFocus` still holds Tab inside the dialog. README:92 should pair the exemption with rendering the toaster inside the dialog, or say that the exemption alone covers the pointer only.
- **C2. "Byte for byte" (README:226) is unclear where values move files.** For Bookshelf the values move to a new `@theme` file, and for the portfolio the `site.css` layer moves into `tokens.css`. Define the test as identical computed custom-property values in the built CSS.
- **C3. The contrast exit (README:230) will fail on day one.**
  - Crittable has accepted contrast misses (`DECISIONS.md:270`), and the portfolio's `--dim` has never been checked.
  - Baseline the known misses as an allowlist. Otherwise it forces value changes, or overturns DECISIONS:270 unflagged.
- **C4. Gate A has an undecidable edge case.** If *n* ≥ 2 but fewer than two failing products can adopt shared code, the "two products on different stacks" trial can't run. That happens when Crittable is excluded (README:126) or the portfolio's Baseline-widely floor rules it out. State that the fix is then local.
- **C5. Snowlands' `AGENTS.md` is 139 lines.** The 60-line router is a rewrite there, not a new file. Say where the cut content goes.
- **C6. Crittable's CSS copy check compares against a source in the private `groundwork` repo** (README:24). Crittable's public CI can't read that without a private-repo key. Vendor the adopted rules into crittablejs, as the DTCG file already is, and check `SKIN` against that copy.
- **C7. The LCP baseline (README:216) has no method, device, or run count.**

## Nits

- README:99 says "those four outcomes", but five are listed.
- The open question at README:335 still states the old Gate A formula.
- The tuple rule cites `primaryShade`, which `theme.ts` doesn't set, so the defaults apply (light 6, dark 8). Pin the index.
- The raw-control lint and `gw check` and `gw gap` still appear in no phase.
