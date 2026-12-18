# Decisions

Phil's calls, in his words, with what each one covers. Open decisions are listed at the bottom. Agents don't settle them.

## 2026-12-18: start Phase 0
- **Phil:** "Sounds good. Keep track in a repo and then giv'r"
- **Covers:** creating this repo and doing Phase 0 of `docs/plan.md`.
- **Does not cover:** D0, the Gate A numbers, Gate B, D3, D4, or making the repo public. Phase 0 is the same under either D0 option, so those are asked together at the end of Phase 0, before Phase 1.

## 2026-12-18: in-place write-back (implementation choice, not Phil's call; recorded so it can be reviewed)
- **What:** write-back edits token values in place in each product's existing token file: Bookshelf `app.css`, Snowlands `index.css` + `theme.ts`, portfolio `tokens.css`, Crittable `pinwall.js` `TOKENS`/`SCALE`. The plan described generated files or marked blocks instead.
- **Why:**
  - No file moves, so each product's guards (`motion.test.ts`, `tokens.test.js`, style lint) keep reading the files they read today.
  - The comments that carry each token's reason stay beside it.
  - The first write-back is identical by construction.
- **Cost:** a writer per file format. Each writer is proven by the round-trip check: parse, then regenerate with no edits, and the result must be byte-identical.

## 2026-12-18: bench overrides without a product client (implementation choice)
- **What:** the bench reverse-proxies each product's dev server under its own origin (`/p/<product>/`) and sets overrides directly on the same-origin frame's document. This replaces the dev-only bench client the plan put in each product.
- **Why:** it changes nothing in the products' code. Crittable's host-level `--cm-*` overrides are set on its host element, because `:host` declares them.

## Open (Phil's)
- **D0:** the contract framing, versus shared native components now.
- **Gate A numbers.**
- **Gate B:** Snowlands and Mantine.
- **D3:** Crittable stays build-free.
- **D4:** turn on the portfolio's drafted CI.
- **Public or private:** whether `groundwork` ever goes public.
