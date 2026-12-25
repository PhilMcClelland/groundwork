# Groundwork

Shared UI components and contracts for four products (portfolio, Snowlands, Bookshelf, Crittable). Each product keeps its own theme and semantics; making them look alike is a non-goal.

## Read first
- `TRACKER.md`: where we are, and "Rules while working" (which products may ship, what needs Phil's OK). Update it after every step.
- `DECISIONS.md`: what Phil has decided, in his words. Don't settle an open decision or reopen a closed one.
- `README.md`: what each folder and script is. `docs/plan.md`: phases and gates.

## Rules
- This repo is public. No secrets, private product details or local host names.
- Never commit in a product's main checkout; use a worktree on a fresh branch.
- `tokens/*.tokens.json` is generated. Change values through the bench or `gw`, never by hand.
- Fix a component here, then copy it out with `node bin/gw.mjs vendor <product> --root <worktree>`. Never edit a product's vendored copy.

## Checks
- `node --test` always.
- `node bin/gw.mjs check` after touching adapters, tokens or contracts. It reads the product checkouts, so it only runs on a machine that has them.
- `node scripts/conformance-components.mjs` after touching `src/`. It drives a browser, so run it in the foreground. It needs `node scripts/fixture-server.mjs 8882` running and `PLAYWRIGHT_CORE` set to a playwright-core folder.

There is no CI here, so say which of these you ran.
