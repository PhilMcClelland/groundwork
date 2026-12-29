# Groundwork

A design system for four products (the portfolio, Snowlands, Bookshelf, Crittable). The component layer is a superset of **contracts**: anatomy, states, roles, a token interface, and behaviour. It ships as shared CSS, a conformance suite, and generated agent metadata. Shared code is earned at Gate A. Token values, expression, binding, and browser floor swap per product.

- Plan: [docs/plan.md](docs/plan.md) (pitch, layers, phases, gates). Crit rounds are in [docs/crit/](docs/crit/), and the code surveys are in [docs/surveys.md](docs/surveys.md).
- Where we are: [TRACKER.md](TRACKER.md). Read this first when resuming.
- What Phil has decided: [DECISIONS.md](DECISIONS.md).

## Layout
- `adapters/`: read each product's token source and write `tokens/<product>.tokens.json` (DTCG 2025.10).
- `tokens/`: the generated DTCG files, one per product. They are never edited by hand; edits go through the bench or `gw`.
- `contract/`: shared role names (`roles.json`) and each product's mapping onto them (`map.<product>.json`).
- `bin/gw.mjs`: the CLI (`gw tokens`, `gw map`, `gw contrast`, `gw roundtrip`, `gw check`).
- `bench/`: the sandbox (local only, 127.0.0.1).
- `src/`: the components, plain ES modules and CSS in `@layer gw`, no build (D3): `core.js`, `dialog.*`, `tooltip.*`, `menu.*`, `popover.*`, `toast.*`, `combobox.*`, the CSS-only parts (`select.css`, `choice.css`, `textfield.css`, `indexrow.css`), and the Ledger (`ledger.css`, `ledger.js`). Docs in `docs/components/`; typings in `types/` (`node scripts/typings.mjs`, checked by `node --test`).
- `fixtures/components/`: the component fixtures (`node scripts/fixture-server.mjs 8882`, React/Svelte harness `node scripts/build-fixtures.mjs`), measured by `node scripts/conformance-components.mjs`. The Ledger's and IndexRow's own pages are `fixtures/ledger/` and `fixtures/indexrow/` (`--only ledger`, `--only indexrow`).
- `fixtures/swiperow/`: both swipe-row models with negative controls, for `contract/swiperow.md` (no Groundwork part: products keep their own swipe code). `node scripts/swiperow-check.mjs` measures the fixture and the products' phone lists on their stubs (Chrome, touch through the DevTools protocol) → `docs/swiperow/results.md`.
- `fixtures/paint/` and `fixtures/rings/`: self-tests for the runner's own measurements (what paints over a modal, DLG-13; whether a focus ring is clipped, IE-10): `node scripts/paint-fixtures.mjs`, `node scripts/ring-fixtures.mjs`.
- `gw vendor <product> --root <worktree> [--audit]`: copies what `contract/adoption.json` says a product adopted into it, with a sha256 manifest and `check.mjs`.

No dependencies beyond Node 22. Nothing here deploys anything.
