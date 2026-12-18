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

## 2026-12-18: bench overrides without a product client (implementation choice). SUPERSEDED same day, see "bench worktrees" below
- Was: reverse-proxy each product under one origin (`/p/<product>/`) and set overrides on the same-origin frame.
- Why it was dropped: Snowlands hard-codes `API_BASE = '/api'` and Vite serves `/@vite/client` and `/src/` from absolute paths, so path-mounting breaks them; and any override stylesheet has to reproduce each token's scope (`html:has(> body.case)`, `.theme-dark`, `@media`, `[data-scene]`), which is the cascade bug class the bench exists to avoid.

## Open (Phil's)
- **D0:** the contract framing, versus shared native components now.
- **Gate A numbers.**
- **Gate B:** Snowlands and Mantine.
- **D3:** Crittable stays build-free.
- **D4:** turn on the portfolio's drafted CI.
- **Public or private:** whether `groundwork` ever goes public.

## 2026-12-18: bench edits are an overlay, applied by name
Edits live in `tokens/<product>.edits.json` as `{from, to}` keyed by set.name, never in the generated DTCG. Write-back re-reads the target checkout and refuses where the source no longer says `from`. Why: offsets recorded from a moving main checkout would splice into the wrong text, and a re-read would wipe tuning (advisor, 2026-12-18).

## 2026-12-18: a role is edited where its value is set
The editor follows var() to the token that holds the value, and an expression's inputs are its controls. Why: replacing `var(--mantine-color-dark-7)` with a hex splits Snowlands' page from Mantine's body; the portfolio's greys are the ink at stepped alphas (`--a-*`), so a grey is tuned at its alpha.

## 2026-12-18: bench worktrees (implementation choice)
- **What:** each product runs from its own git worktree (`~/Documents/Code/.gw-bench/<product>`, branch `gw/bench-<product>` from main, never committed). A bench edit is written into it by `planWriteBack`, the code a real write-back uses, and the product's own server shows it (static now; Vite with HMR for Snowlands and Bookshelf). The bench reads a product from its worktree, not the main checkout, whose working copy other agents change without committing.
- **Why:** the preview is what a write-back would ship, by construction: no override layer, no scope reconstruction, no injected client, nothing in product code. Found on day one: the portfolio main checkout said `--a-mut:.68` uncommitted while main said `.7`.
- **Cost:** a worktree per product (deps symlinked for Vite products); CSS-only edits reload rather than hot-swap for static products. Crittable notes on the bench pages come later, by loading Crittable into each served page, not by a proxy.
