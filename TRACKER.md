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
- [ ] Read adapters → `tokens/<product>.tokens.json` (expressions kept, comments → `$description`, source file:line)
  - [ ] Bookshelf (`app.css`: @theme light, dark block, `.theme-dark` scope, `--cat-*`)
  - [ ] Snowlands (`index.css` :root + @theme static; `theme.ts` tuples)
  - [ ] Portfolio (`tokens.css`; `site.css` :root classified: roles / layout / runtime-excluded)
  - [ ] Crittable (`design-system/project/tokens.json`)
- [ ] Round-trip proof: regenerate each token region from DTCG, byte-identical except marker comments
- [ ] Role contract `contract/roles.json` + `map.<product>.json`; report unmapped and namespaced share (every namespaced token needs a reason)
- [ ] `gw` CLI: tokens, map, contrast, roundtrip, check
- [ ] Bench slice 1: Tokens view, contrast matrix, unmapped/namespaced report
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
