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
- [ ] Advisor check before product branches

## Phase 0, product side (part B; branches/PRs, unmerged)
- [ ] Bench proxy + Surfaces view (same-origin `/p/<product>/`)
- [ ] Write-back into product files on a branch (first run identical)
- [ ] Probe-theme run per product → drift filed (PR per product)
- [ ] Bookshelf dev fixture (check what the server reads first)
- [ ] Snowlands stub coverage: decks, league, community, dashboard
- [ ] Portfolio LCP baseline (headless, mobile throttling, median of 5)
- [ ] Agent tooling PRs: AGENTS.md routers + tests, CSS token lint, raw-control lint (guard code → flag)
- [ ] Crittable local branch: DTCG export from `export_design_system.js`, `--check` extension
- [ ] Bench: Compare, Drift views

## Phase 0 exits (from the plan)
- [ ] All four products render live in the bench and respond to overrides
- [ ] Zero unmapped tokens; every namespaced token has a reason; shared/namespaced share reported
- [ ] One bench edit per product → diff passing that product's own checks
- [ ] First write-back: identical computed values (byte-identical source for Snowlands, Crittable)
- [ ] Probe-theme results filed
- [ ] Bookshelf dev library + Snowlands stub coverage render in bench
- [ ] AGENTS.md tests + CSS token lint + raw-control lint in each product's gate
- [ ] Contrast test per product, with allowlisted accepted misses

## Log
- 2026-12-18: repo created; Phase 0 started on Phil's "giv'r".
- 2026-12-18: part A built. Found and fixed: the CSS scanner dropped quoted text from selectors, so Bookshelf's dark block was missing; now guarded by expected sets.
