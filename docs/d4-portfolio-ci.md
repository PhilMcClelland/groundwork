# D4: the portfolio's drafted CI, checked against today's repo

2026-12-18. A proposal only. Nothing in the portfolio repo, GitHub, or Cloudflare was changed: no workflow was copied in, no secret or variable was set, no runner was registered, and no test suite was run. The evidence comes from `git show main:…` in `~/Documents/Code/portfolio-art-log`, where the main checkout has uncommitted work from other sessions. It also uses read-only `gh api` calls and public GETs against the two live hosts.

Phil's go-ahead (`DECISIONS.md`, "Gate B, D4, public, and --dim"): "d4 consider if needs rework but yes". The rework comes to him as a diff before anything is switched on.

## 1. Verdict: rework first

The drafts (`portfolio-v3-local/design/ci-drafts/`, 2026-11-26) were written when nothing was live. Since then, production and staging have both gone live and are deployed by hand through `worker/deploy.sh`. The drafts re-implement that script, but less well, and they assume a staging environment that was never built. Switched on as drafted:

- **Phase 1 (tests) cannot run at all.** The clips are still git-ignored, and `clips.mjs` was never written.
- **The first promote would deindex the live site.**
- **The first staging deploy would fail.** It checks for a Cloudflare Access login that does not exist and calls a `--env` option that was never written.
- **A hand-dispatched staging deploy could put a Groundwork branch on staging.**

The design's core ideas still hold: tests off the laptop, one runner as the lock, a pinned clip manifest, promotion by SHA, rollback on a GitHub-hosted machine, and two tokens. The rework keeps them. It routes every deploy through `deploy.sh` and leaves four decisions open for Phil (section 4).

**What can switch on soonest:** `ci.yml` as tests only, after `clips.mjs` and the runner exist. Deploys stay on the laptop, as today. This is safe under both of Phil's rules (staging first, and no Groundwork deploys) for a mechanical reason: no deploy token exists in GitHub, only an R2 read token, so no workflow can deploy, even one an unmerged branch edits.

From phase 2 on, that guarantee becomes policy, not mechanism. A `pull_request` run uses the PR branch's own copy of the workflow, with repo secrets, because these are same-repo branches. `gh workflow run … --ref <branch>` also runs that branch's copy. So a branch that edits a workflow could drop the `if:` and ancestor checks below and deploy. The mechanical fix is a GitHub Environment holding `CLOUDFLARE_API_TOKEN` with a deployment-branch rule of `main` only. **Check:** whether Environments with branch rules are available for a private repo on Phil's plan. I could not confirm it from here, and the design says required reviewers are not available (`staging-and-ci.md:220`).

**Separate from CI, and live now:** staging is public and indexable, and it shares production's passwords and locked-clips bucket (finding 4). Phil should hear this first.

## 2. What is stale or wrong

Line numbers are for the draft files in `portfolio-v3-local/design/ci-drafts/` and for `main` (7c9b1bd8) everywhere else.

### Blocking, or harmful on first run

1. **Clips: still git-ignored, `clips.mjs` doesn't exist.**
   - `.gitignore:15` (`*.mp4`). `git ls-tree -r main` holds no `.mp4`, and `tools/site-build/` on main has no `clips.mjs` or `clips.manifest.json`.
   - The drafts' first real step is `node clips.mjs pull` (`ci.yml:67-71`, `deploy-staging.yml:70-71`, `promote.yml:98-99`). Without the clips the build fails at `build.mjs:674` ("names …, which is missing").
   - **Today's count:** `index.html`, `flow.html`, and `app-platform.html` name 21 `.mp4` paths. 19 resolve to about 32 MB. Clips named only from scripts add more; a looser count over every ignored clip any page or script names gives 31 files, about 60 MB. The design said 39 files and 86 MB. Either way the clips fit easily in R2's free tier.
   - **Since the design:** `media.mjs:123-125` added `MEDIA_CANON`, an env override for the main checkout the clip gate compares against. In a fresh clone the clone is its own main checkout, so the gate only checks that each clip exists, as the design expected. The hash check has to come from `clips.mjs pull`.

2. **Production is indexable today, and the promote default would make it noindex.**
   - `promote.yml:74` turns anything except an explicit `PROD_SOFT_LAUNCH=0` into `SOFT_LAUNCH=1`.
   - The live site is indexable. `https://philmcclelland.com/robots.txt` ends with `Allow: /`, `Disallow: /api/`, and `Sitemap: https://philmcclelland.com/sitemap.xml`. `/portfolio/` has no `X-Robots-Tag` and no meta robots tag.
   - So with the variable unset, the first promote would deindex the site. In November unset was the safe side; now it isn't.

3. **The robots smoke check is wrong twice.**
   - `promote.yml:116`: `GET /` must answer 200. Since 2026-12-07 `/` answers 302 to `/portfolio/` (`site.config.json` basePath, `wrangler.toml:41-43`), so the check would fail every promote.
   - `promote.yml:119`: Cloudflare's managed robots block now comes first in `robots.txt`, with `Disallow: /` lines for each AI crawler. So `grep '^Disallow: /$'` passes even when the site is indexable, and the soft-launch check means nothing.
   - `tools/site-build/smoke.mjs` already checks the basePath redirects, every page, Crittable, the site's own scripts, `/api/unlocked`, and the gated bounces. `deploy.sh:39-46` runs it with one retry.

4. **Staging is public and indexable. It has no Access application, and it shares production's passwords and locked-clips bucket.**
   - `curl https://staging.philmcclelland.com/` returns 302 to `/portfolio/`, which returns 200 with no login. Its `robots.txt` says `Allow: /` and names production's sitemap. There is no noindex.
   - `wrangler.toml:86-124` already has `[env.staging]`. It shares the `PASSWORDS` namespace (`:114-116`, the same id as production's `:71-73`) and the `phil-portfolio-locked` bucket (`:110-112`). That was on purpose (`:90-91`: "so the same labels and links work on both; design/staging-and-ci.md plans its own once CI arrives").
   - What this breaks in the drafts:
     - `deploy-staging.yml:91-106` fails every run: no Access redirect.
     - `deploy-staging.yml:85` and the `--env` plan in `wrangler.staging.toml.md` call `locked-media.mjs --env staging`, which doesn't exist. It isn't needed while the bucket is shared, because clip objects are named by content hash, so uploads only ever add (`deploy.sh:6-7`).
     - `wrangler.staging.toml.md` is fully superseded. `[env.staging.assets]` was copied in by hand (`wrangler.toml:96-100`), which also settles that note's first "unverified".
   - This is the biggest open question, and it predates CI: unreleased review builds sit on a public, indexable host. Canonical links point to production, because staging is built with production's origin, so search engines should prefer production, but the pages are still reachable.

5. **`[env.staging]` does not repeat `workers_dev` or `preview_urls`.** `wrangler.toml:92-94` sets only `name` and `routes`. Both keys are set at the top level (`:24-25`) and probably inherit, but `deploy-staging.yml:81-82` greps the env block for them and would fail.

6. **The drafts bypass the one sanctioned deploy path.**
   - `CLAUDE.md:31`: "deploy only with `worker/deploy.sh staging` (or `production`, on Phil's OK for that change). Never run `wrangler deploy` directly."
   - The drafts call `wrangler deploy` and `locked-media.mjs` themselves (`deploy-staging.yml:84-89`, `promote.yml:104-109`).
   - They miss everything `deploy.sh` grew after 2026-11-26:
     - the `.site-dist.lock` wait (`:13-22`)
     - the build-stamp == HEAD check (`:23-27`)
     - the submodule check (`:30-33`, after production shipped without Crittable)
     - `smoke.mjs` with a retry (`:36-47`)
   - `deploy.sh` can't run in CI as written: `:11` runs `unset CLOUDFLARE_API_TOKEN` on every run, and in CI that token is the only login.

7. **No submodules in checkout.** All three `actions/checkout` steps (`ci.yml:46`, `deploy-staging.yml:60-62`, `promote.yml:88-90`) leave out `submodules: recursive`. `portfolio-v3-local/deps/crittablejs` (`.gitmodules`) would be empty, and `build.mjs` stops on it, as does `deploy.sh:32-33`. The submodule is public, so the default token is enough.

8. **Staging isn't "the newest green main" today. It is last-deploy-wins from branches.**
   - `CLAUDE.md:31`: "Several sessions share `site-dist/` and the staging Worker … Staging is last-deploy-wins."
   - Branch previews go there: `origin/ap-case-staging` and its "Staging: re-port" commits. The writing post was held "off main, staging and production" (c9a8e8ab).
   - Effects on the drafts:
     - An automatic deploy of main to staging (`ci.yml:88-95`) would overwrite whatever branch Phil is reviewing, and the next hand deploy would overwrite main.
     - The promote gate's "it is what staging shows now" (`promote.yml:59-65`) would be false whenever a hand deploy is the latest.
     - Laptop and CI deploys don't share a lock. The `.site-dist.lock` is per machine, and the GitHub concurrency groups don't see the laptop.

9. **A hand-dispatched staging deploy accepts any commit.** `deploy-staging.yml:21-26` takes any 40-character SHA, including one from an unmerged Groundwork branch. Under the 2026-12-18 rule (`DECISIONS.md:36-38`), a Groundwork branch must never reach staging. `promote.yml:51-52` checks that the commit is on main; `deploy-staging.yml` doesn't.

### Smaller

10. **One of two Worker test files runs.** `ci.yml:74` runs only `worker/test/passwords.test.mjs`. `worker/test/gate.test.mjs` arrived with the gated cases (96526b76, 2026-12-17).
11. **Cleanup misses the test's own folders.** `ci.yml:86` leaves out `site-dist-gatetest` and `site-private-gatetest`, which `test.mjs` writes (`:125`, `:200`, `:228`). Checkout's `git clean -ffdx` removes them next run anyway, but locked material from a failed run would sit on the runner until then.
12. **Staging's build settings differ from production's in the drafts.**
    - `deploy-staging.yml:42-43` builds staging with `SOFT_LAUNCH=1` and a staging origin.
    - Today one build goes to both: `wrangler.toml:88-89`, "promote: ./deploy.sh production (the same build, to production)". That is better: what Phil approves is what ships.
    - If staging needs to be noindex, the Worker should add the header from an env var. A build flag would make the build Phil sees differ from the one that ships.
13. **Comments in `wrangler.toml` are out of date.** `:20` says "Not deployed yet: no routes or custom domain are configured on purpose", but `:27` routes `philmcclelland.com`. Fix it in the same PR.
14. **The redaction retirement shrinks a risk.** The design's "first promoted build is not today's build" risk (`staging-and-ci.md:212`) was mostly about locked-word widths measured in Chrome. Redaction in place was retired on 2026-12-17 (10390572), so only clip re-encodes and Chrome rendering differ between the macOS and Linux builds.
15. **Open question 4 is answered.** "Is pushing main routine?" (`staging-and-ci.md:223`): yes. `origin/main` is 3451ac9f (2026-12-17), two commits behind local main.
16. **Two checks could join CI now.** The case audit (`_calm/audit.cjs`) still has its port written in. But the AI-tells and design-context checks now live in `~/Documents/Code/skills-public`, whose remote `PhilMcClelland/skills` is public (`gh repo view`: PUBLIC), so CI could check them out at a pinned SHA. Whether to add them is guard code, so it's Phil's call. Not proposed here.
17. **The workflow pins are dated.** Checkout and setup-node are pinned to v4 SHAs. Snowlands uses `@v4` tags too, so it's consistent. The runners are on 2.337.0, so newer majors work if Dependabot proposes them.

### Unchanged and still right

- The single-runner lock (`portfolio` label).
- PR runs are cancellable and main runs are not.
- PR jobs get no deploy token.
- Promotion by explicit SHA.
- Rollback on `ubuntu-latest`.
- The two-token split.
- Setting secrets from files with `gh secret set … < file`.
- `questions.py --check` exists on main.
- `play/` is not a problem. The build ships only tracked `play/sprites` and `play/ui` (`site-dist/portfolio/play/`); the generated `play/index.html` isn't shipped.
- The repo is private. It has 0 runners and 0 workflows.

## 3. The proposed rework

The shape:

- `ci.yml` tests PRs and main. It never deploys from a PR.
- Every deploy goes through `worker/deploy.sh`.
- Staging deploys from CI only on a push to main, and only when Phil turns on the repo variable `STAGING_FROM_CI`.
- Promotion requires proof that staging showed the same tree. It requires `PROD_SOFT_LAUNCH` to be set, so there is no silent default.

### 3a. `ci.yml`

```diff
@@ header
-#   2. tools/site-build/clips.mjs and clips.manifest.json exist (not written yet), and `node clips.mjs push`
-#      has been run once from the main checkout.
+#   2. tools/site-build/clips.mjs and clips.manifest.json are on main, and `node clips.mjs push` has been run
+#      once from the main checkout (it fills the private bucket phil-portfolio-clips).
 #   3. Secrets: CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_R2_READ_TOKEN (R2 read only). Variable: RUNNER_CACHE_DIR.
 #   4. Copy this file to .github/workflows/ci.yml on main.
-# To enable phase 2: also copy deploy-staging.yml, then uncomment the `staging` job at the bottom.
+# Phase 2 (staging from CI) is off until Phil sets the repo variable STAGING_FROM_CI=1 (design: groundwork
+# docs/d4-portfolio-ci.md, decision D4-a). A pull request never deploys: the staging job runs on push to main only.
@@ jobs.test.steps
       - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4
-        # the default clean removes git-ignored leftovers from an earlier job: locktest-src, site-dist,
-        # site-private, worker/.dev.vars
+        with:
+          submodules: recursive    # deps/crittablejs: the build and deploy.sh stop on an empty submodule
+        # the default clean removes git-ignored leftovers from an earlier job: locktest-src, site-dist,
+        # site-private, the gatetest folders, worker/.dev.vars
@@
       - name: Worker unit tests
-        run: node --test ../../worker/test/passwords.test.mjs
+        run: node --test ../../worker/test/
@@
       - name: Leave no locked material on the runner
         if: always()
         working-directory: ${{ github.workspace }}
-        run: rm -rf site-private site-dist locktest-src tmp portfolio-v3-local/worker/.dev.vars portfolio-v3-local/worker/.wrangler
+        run: rm -rf site-private site-dist site-private-gatetest site-dist-gatetest locktest-src tmp portfolio-v3-local/worker/.dev.vars portfolio-v3-local/worker/.wrangler
 
-  # Phase 2. Uncomment once deploy-staging.yml is in .github/workflows/ and its own checklist is done.
-  # staging:
-  #   needs: test
-  #   if: github.event_name == 'push' && github.ref == 'refs/heads/main'
-  #   uses: ./.github/workflows/deploy-staging.yml
-  #   with:
-  #     sha: ${{ github.sha }}
-  #   secrets: inherit
+  # Phase 2: main to staging. Never from a pull request (Groundwork rule, 2026-12-18: nothing from an unmerged
+  # branch reaches staging). Off until Phil sets STAGING_FROM_CI=1, which also means branch previews no longer go
+  # to staging by hand (D4-a).
+  staging:
+    needs: test
+    if: github.event_name == 'push' && github.ref == 'refs/heads/main' && vars.STAGING_FROM_CI == '1'
+    uses: ./.github/workflows/deploy-staging.yml
+    with:
+      sha: ${{ github.sha }}
+    secrets: inherit
```

If Phil picks GitHub-hosted for tests (D4-b), these replace the runner lines:

```diff
-    runs-on: [self-hosted, desktop, portfolio]
+    runs-on: ubuntu-latest
     env:
-      MEDIA_CACHE: ${{ vars.RUNNER_CACHE_DIR }}/media
-      CLIPS_CACHE: ${{ vars.RUNNER_CACHE_DIR }}/clips
-      FFMPEG: /usr/bin/ffmpeg
-      CWEBP: /usr/bin/cwebp
-      ENCODE_THREADS: "4"
+      MEDIA_CACHE: ${{ github.workspace }}/../cache/media
+      CLIPS_CACHE: ${{ github.workspace }}/../cache/clips
+      FFMPEG: /usr/bin/ffmpeg
+      CWEBP: /usr/bin/cwebp
+      ENCODE_THREADS: "0"
     steps:
+      - run: sudo apt-get update && sudo apt-get install -y ffmpeg webp
+      - uses: actions/cache@v4
+        with:
+          path: ${{ github.workspace }}/../cache
+          key: portfolio-media-${{ hashFiles('portfolio-v3-local/tools/site-build/clips.manifest.json', 'portfolio-v3-local/tools/site-build/media.config.json') }}
+          restore-keys: portfolio-media-
```

(`ubuntu-latest` ships Google Chrome. Whether Ubuntu's `ffmpeg` package has `libsvtav1` is **unverified**; the "runner has what the build needs" step settles it on the first run.)

### 3b. `deploy-staging.yml`

This is close to a rewrite. It drops its own build settings and its own deploy, and calls `deploy.sh`.

```diff
-# To enable, in this order:
-#   1. Phil: a Cloudflare Access application for staging.philmcclelland.com (his email only) exists BEFORE the
-#      first deploy. Otherwise staging is public until it does.
-#   2. Phil: the bucket phil-portfolio-locked-staging (private) and a second PASSWORDS namespace exist.
-#   3. worker/wrangler.toml has the [env.staging] block (wrangler.staging.toml.md), and
-#      `wrangler deploy --dry-run --env staging` passes.
-#   4. locked-media.mjs and passwords.mjs take --env (today both read the production names).
-#   5. Phil: staging's COOKIE_KEY is set and `node passwords.mjs add staging --env staging` is done.
-#   6. Secret CLOUDFLARE_API_TOKEN (the deploy token) is set.
-#   7. Copy this file to .github/workflows/deploy-staging.yml and uncomment the staging job in ci.yml.
+# To enable (groundwork docs/d4-portfolio-ci.md, section 4, phase 2):
+#   1. Phil has decided D4-a (staging shows main, from CI) and D4-c (Access in front of staging, or not yet).
+#   2. If Access: the application exists, plus a service token for the smoke check (secrets
+#      CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET), and smoke.mjs sends them (guard code: Phil's OK).
+#   3. worker/deploy.sh keeps CLOUDFLARE_API_TOKEN under GitHub Actions (section 3e).
+#   4. Secret CLOUDFLARE_API_TOKEN (the deploy token) is set. Then repo variable STAGING_FROM_CI=1.
+# Staging gets the same build production would (one origin, one indexing), so what Phil approves is what ships.
+# It shares production's PASSWORDS and locked-clips bucket (worker/wrangler.toml [env.staging]).
@@ on.workflow_dispatch.inputs.sha
-        description: Commit to put on staging (full SHA). Use for a redeploy; main normally arrives by itself.
+        description: A commit on main to put back on staging (full SHA). Branches never go to staging from here.
@@ jobs.deploy.env
-      SOFT_LAUNCH: "1"                                     # staging is always noindex
-      SITE_ORIGIN: https://staging.philmcclelland.com
+      # no SOFT_LAUNCH, no SITE_ORIGIN: the same build as production's (wrangler.toml: "the same build, to production")
+      SOFT_LAUNCH: ${{ vars.PROD_SOFT_LAUNCH }}
+      CF_ACCESS_CLIENT_ID: ${{ secrets.CF_ACCESS_CLIENT_ID }}
+      CF_ACCESS_CLIENT_SECRET: ${{ secrets.CF_ACCESS_CLIENT_SECRET }}
@@ steps
       - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4
         with:
           ref: ${{ inputs.sha }}
+          fetch-depth: 0
+          submodules: recursive
+
+      - name: The commit is on main (a Groundwork or other unmerged branch never reaches staging)
+        run: git merge-base --is-ancestor "$SHA" origin/main
@@
-      - name: Build with staging's settings (every gate runs)
+      - name: Build (every gate runs; the same settings production gets)
         run: node build.mjs
 
       - name: Staging keeps no second address
         working-directory: portfolio-v3-local/worker
         run: |
           ../tools/site-build/node_modules/.bin/wrangler deploy --dry-run --env staging
           awk '/^\[env\.staging\]/{s=1} s' wrangler.toml | grep -Eq '^workers_dev *= *false' || { echo "[env.staging] must set workers_dev = false"; exit 1; }
           awk '/^\[env\.staging\]/{s=1} s' wrangler.toml | grep -Eq '^preview_urls *= *false' || { echo "[env.staging] must set preview_urls = false"; exit 1; }
 
-      - name: Locked clips into the staging bucket (before the Worker that names them)
-        run: node locked-media.mjs --remote --env staging
-
-      - name: Deploy phil-portfolio-staging
+      - name: Deploy staging (deploy.sh - locks, stamp, submodules, locked clips, deploy, smoke check)
         working-directory: portfolio-v3-local/worker
-        run: ../tools/site-build/node_modules/.bin/wrangler deploy --env staging --tag "${SHA:0:12}" --message "staging $SHA"
+        run: ./deploy.sh staging
 
       - name: Staging is behind Access
+        if: vars.STAGING_ACCESS == '1'
         working-directory: ${{ runner.temp }}
         run: |
           # (unchanged: no login must mean a redirect to *.cloudflareaccess.com, never a 200)
@@
       - name: Leave no locked material on the runner
         if: always()
         working-directory: ${{ github.workspace }}
-        run: rm -rf site-private site-dist tmp portfolio-v3-local/worker/.wrangler
+        run: rm -rf site-private site-dist tmp portfolio-v3-local/worker/.wrangler .site-dist.lock
```

`SOFT_LAUNCH: ${{ vars.PROD_SOFT_LAUNCH }}` makes staging build exactly as production would. `build.mjs:81` treats an empty value as indexable, which matches today. `deploy.sh` labels the deploy `staging <short sha>`, the label the promote gate reads (3c).

### 3c. `promote.yml`

Use this only with D4-a (2) and D4-d = CI, where staging and production are both built on the same runner (section 4). With a laptop-built staging, the tree check below passes while the shipped bytes differ.

```diff
@@ header
-#   2. Variable PROD_SOFT_LAUNCH is set on purpose: 1 = noindex, 0 = indexable. Unset is treated as 1.
-#   3. worker/wrangler.toml's top level is the production Worker as launched (its custom domain included).
-#   4. Copy this file to .github/workflows/promote.yml on main, with rollback.yml, and rehearse a rollback on
-#      staging before the first promote.
+#   2. Variable PROD_SOFT_LAUNCH is set on purpose: 0 = indexable (production today), 1 = noindex. Unset STOPS
+#      the promote: production is live and indexable, so no default is safe.
+#   3. worker/deploy.sh keeps CLOUDFLARE_API_TOKEN under GitHub Actions (section 3e).
+#   4. Copy this file to .github/workflows/promote.yml on main, with rollback.yml, and rehearse a rollback on
+#      staging before the first promote. Phil decides D4-d first (production from CI, or from the laptop).
 # To use:  gh workflow run promote.yml -f sha=<the commit staging shows>
@@ on.workflow_dispatch.inputs
-      allow_older:
-        description: Promote a commit that is not the newest green main (staging has moved past it)
+      allow_unseen:
+        description: Promote although staging is not showing this commit's tree (said on purpose)
         type: boolean
         default: false
@@ jobs.gate
-    env:
-      SHA: ${{ inputs.sha }}
-      ALLOW_OLDER: ${{ inputs.allow_older }}
-      GH_TOKEN: ${{ github.token }}
+    env:
+      SHA: ${{ inputs.sha }}
+      GH_TOKEN: ${{ github.token }}
+      PROD_SOFT_LAUNCH: ${{ vars.PROD_SOFT_LAUNCH }}
     steps:
       - name: A full commit SHA
         run: echo "$SHA" | grep -Eq '^[0-9a-f]{40}$'
+
+      - name: Production's indexing is set on purpose
+        run: |
+          case "$PROD_SOFT_LAUNCH" in 0|1) ;; *) echo "::error::Set the repo variable PROD_SOFT_LAUNCH to 0 (indexable, as live today) or 1 (noindex)."; exit 1 ;; esac
@@
-      - name: It is what staging shows now (the newest green main)
-        run: |
-          latest=$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/ci.yml/runs?event=push&branch=main&status=success&per_page=1" --jq '.workflow_runs[0].head_sha')
-          if [ "$latest" != "$SHA" ] && [ "$ALLOW_OLDER" != "true" ]; then
-            echo "::error::Staging has moved on to $latest. Review that, or pass -f allow_older=true to ship $SHA anyway."
-            exit 1
-          fi
+      # "Is it what staging shows" needs the deploy token, so it moved into the deploy job, before the build.
@@ jobs.deploy.env
-      PROD_URL: https://philmcclelland.com
-      SOFT_LAUNCH: ${{ vars.PROD_SOFT_LAUNCH == '0' && '0' || '1' }}   # anything but an explicit 0 is noindex
+      SOFT_LAUNCH: ${{ vars.PROD_SOFT_LAUNCH }}              # 0 or 1, checked by the gate
+      ALLOW_UNSEEN: ${{ inputs.allow_unseen }}
@@ jobs.deploy.steps
       - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4
         with:
           ref: ${{ inputs.sha }}
+          fetch-depth: 0                # every branch, so the commit staging names can be found
+          submodules: recursive
 
       - run: npm ci
+
+      - name: Staging showed this commit's tree (staging first, Phil, 2026-11-26)
+        run: |
+          # deploy.sh labels each deploy "<env> <short sha>[ +uncommitted]"; a branch that was reviewed on staging and
+          # then fast-forwarded or merged up to date has the same tree as the main commit
+          unseen() { if [ "$ALLOW_UNSEEN" = "true" ]; then echo "::warning::$1 (allow_unseen)"; else echo "::error::$1. Put it on staging for Phil first, or pass -f allow_unseen=true."; exit 1; fi; }
+          msg=$(cd ../../worker && ../tools/site-build/node_modules/.bin/wrangler deployments status --env staging 2>/dev/null | sed -n 's/^Message: *//p' | head -1)
+          short=$(printf '%s' "$msg" | grep -oE '\b[0-9a-f]{7,40}\b' | head -1)
+          echo "staging's current deploy: ${msg:-unknown}"
+          [ -n "$short" ] || unseen "Staging's current deploy names no commit"
+          case "$msg" in *uncommitted*) echo "::warning::Staging was built with uncommitted changes in the laptop checkout" ;; esac
+          git cat-file -e "$short^{commit}" 2>/dev/null || unseen "Staging shows $short, which is not on GitHub"
+          [ "$(git rev-parse "$short^{tree}")" = "$(git rev-parse "$SHA^{tree}")" ] || unseen "Staging shows $short, whose files differ from $SHA"
@@
-      - name: Locked clips into the production bucket (before the Worker that names them)
-        run: node locked-media.mjs --remote
-
-      - name: Deploy phil-portfolio
-        working-directory: portfolio-v3-local/worker
-        run: ../tools/site-build/node_modules/.bin/wrangler deploy --tag "${SHA:0:12}" --message "promote $SHA"
-
-      - name: Smoke test the public site
-        working-directory: ${{ runner.temp }}
-        run: |
-          sleep 10
-          fail() { ...; }
-          [ "$(curl -s -o /dev/null -w '%{http_code}' "$PROD_URL/")" = "200" ] || fail "The front page did not answer 200."
-          robots=$(curl -s "$PROD_URL/robots.txt")
-          ...
-          [ "$(curl -s "$PROD_URL/api/unlocked")" = '{"unlocked":false}' ] || fail "..."
+      - name: Deploy production (deploy.sh - stamp, submodules, locked clips, deploy, smoke.mjs with a retry)
+        working-directory: portfolio-v3-local/worker
+        run: ./deploy.sh production "promote ${SHA:0:7}"
+
+      - name: Indexing is what was chosen
+        working-directory: ${{ runner.temp }}
+        run: |
+          # the site's own block is the last "User-agent: *" in robots.txt (Cloudflare's managed block comes first)
+          own=$(curl -s https://philmcclelland.com/robots.txt | awk '/^User-agent: \*$/{b=""} {b=b $0 "\n"} END{printf "%s", b}')
+          if [ "$SOFT_LAUNCH" = "1" ]; then printf '%s' "$own" | grep -q '^Disallow: /$' || { echo "::error::noindex chosen, but the site's robots block allows crawling"; exit 1; }
+          else printf '%s' "$own" | grep -q '^Sitemap:' || { echo "::error::indexable chosen, but the site's robots block names no sitemap"; exit 1; }; fi
@@ Summary
-            echo "Production: \`$SHA\`, $([ "$SOFT_LAUNCH" = "1" ] && echo noindex || echo indexable). Result: ${{ job.status }}"
+            echo "Production: \`$SHA\`, $([ "$SOFT_LAUNCH" = "1" ] && echo noindex || echo indexable). Result: ${{ job.status }}"
@@ Leave no locked material
-        run: rm -rf site-private site-dist tmp portfolio-v3-local/worker/.wrangler
+        run: rm -rf site-private site-dist tmp portfolio-v3-local/worker/.wrangler .site-dist.lock
```

`promote ${SHA:0:7}` keeps the commit in Cloudflare's deploy message, as `deploy.sh` does for hand deploys.

### 3d. `rollback.yml`

The draft is sound. Two changes:

```diff
@@ header
 # It does not undo password changes (KV) or anything in a bucket.
+# Staging and production share one PASSWORDS namespace and one locked-clips bucket (worker/wrangler.toml), so a
+# password change on either is live on both, and no rollback brings it back. Clip objects are named by content
+# hash and never deleted, so an older version still finds its clips.
+# Hand deploys from the laptop (deploy.sh) don't join this workflow's concurrency group: say so before rolling back
+# while someone is deploying.
@@ "Before" step
-        run: node_modules/.bin/wrangler deployments list --name "$WORKER" | tail -n 30
+        run: node_modules/.bin/wrangler deployments list --name "$WORKER" | tail -n 30
+        # unverified until the staging rehearsal: that this lists versions with the deploy.sh messages
```

The `wrangler rollback --yes` with no id behaviour stays **unverified** (`rollback.yml:8-9`). The staging rehearsal is still the way to check it.

### 3e. `worker/deploy.sh` (one line, needed by 3b and 3c)

```diff
-unset CLOUDFLARE_API_TOKEN   # a scoped token in the shell would override the account login and lack Workers/R2 rights
+# On the laptop a scoped token in the shell would override the account login and lack Workers/R2 rights, so drop it.
+# Under GitHub Actions the deploy token is the only login, so keep it there.
+[ "${GITHUB_ACTIONS:-}" = "true" ] || unset CLOUDFLARE_API_TOKEN
```

`GITHUB_ACTIONS=true` is the variable GitHub sets on its runners, both hosted and self-hosted.

### 3f. `worker/wrangler.toml` (state what staging already gets by inheritance)

```diff
@@ header
-# Not deployed yet: no routes or custom domain are configured on purpose.
+# Live: production at philmcclelland.com (routes below), staging at staging.philmcclelland.com ([env.staging]).
@@ [env.staging]
 name = "phil-portfolio-staging"
+# no second address that Access would not cover; stated again so a change to the top level cannot open one
+workers_dev = false
+preview_urls = false
 routes = [{ pattern = "staging.philmcclelland.com", custom_domain = true }]
```

### 3g. `tools/site-build/smoke.mjs` (Access headers). Guard code, Phil's call

Needed only if staging goes behind Access (D4-c). Without it, the laptop's `deploy.sh staging` would fail its smoke check too.

```diff
-const UA = { "user-agent": "site-smoke-check/1.0" };   // generic: names no person
+const UA = { "user-agent": "site-smoke-check/1.0" };   // generic: names no person
+// Behind Cloudflare Access (staging): a service token, from the environment only (CI secrets; on the laptop from
+// ~/.config/portfolio/access-smoke.env, 0600). Never on a command line.
+if (process.env.CF_ACCESS_CLIENT_ID && process.env.CF_ACCESS_CLIENT_SECRET) {
+  UA["CF-Access-Client-Id"] = process.env.CF_ACCESS_CLIENT_ID;
+  UA["CF-Access-Client-Secret"] = process.env.CF_ACCESS_CLIENT_SECRET;
+}
```

On the laptop `deploy.sh` would source that env file before the smoke check (`[ -f ~/.config/portfolio/access-smoke.env ] && set -a && . ~/.config/portfolio/access-smoke.env && set +a`).

### 3h. New script: `tools/site-build/clips.mjs`, plus `clips.manifest.json`

This keeps the design's choice: a manifest in git, the bytes in a private R2 bucket. It is still needed, because the clips are still ignored. It does not touch the build, and the build's own clip gate stays as it is.

- **`push`** (laptop, main checkout):
  - Lists every git-ignored `*.mp4` under `portfolio-v3-local/` and `portfolio/`, skipping `lab/`, `tools/`, and folders starting with `_`: `git ls-files -o -i --exclude-standard`. Those folders hold sources and drafts that no page ships.
  - A superset of what pages name is fine: a few extra MB stored, and nothing missed. The pages also name clips in the sibling `portfolio/img/`, which is why that folder is in the list.
  - Hashes each clip with sha256 and uploads any the bucket lacks to `phil-portfolio-clips/sha256/<hash>.mp4`, using `wrangler r2 object put --remote` with Phil's own login (the laptop never holds the read token).
  - Writes `clips.manifest.json` as `{ "<repo-relative path>": { "sha256": "…", "bytes": n } }`, sorted, for Phil or the agent to commit with the page change.
- **`pull`** (runner):
  - For each manifest entry, copies the file from `CLIPS_CACHE/<hash>.mp4`, or else downloads it with `wrangler r2 object get --remote`, using `CLOUDFLARE_API_TOKEN` (the read token) and `CLOUDFLARE_ACCOUNT_ID`.
  - Checks the hash and places the file at its path.
  - If the bucket lacks a clip, it stops, names the file, and gives the fix: "run `node clips.mjs push` on the laptop".
- **`check`** (anywhere): working files against the manifest. Exit 1 if any is missing or differs.

About 120 lines, Node built-ins plus the `wrangler` binary the repo already pins (`package.json`: wrangler 4.156.0). `CLAUDE.md:29-34` gains one line: after adding or replacing a clip, run `node tools/site-build/clips.mjs push` before committing. CI catches a forgotten push.

### 3i. Delete `ci-drafts/wrangler.staging.toml.md`

`wrangler.toml:86-124` superseded it. Add a line to `design/staging-and-ci.md` saying staging shares production's passwords and bucket since 2026-11-26, by Phil's choice, until he decides otherwise.

## 4. Switch-on order, who does what, and what it costs

### Decisions only Phil can make, before anything else

| | Decision | Options | Recommendation and why |
| --- | --- | --- | --- |
| **D4-a** | What staging shows | (1) Stays as it is: hand deploys from any branch, last-deploy-wins; CI never deploys staging. (2) Becomes main, from CI; branch previews stop going there, or get a second host. | **(1) for now.** It is how review works today, and (2) would overwrite whatever branch Phil is looking at. The promote gate in 3c works under either: it checks the tree staging shows, not where it came from. |
| **D4-b** | Where tests run | Desktop runner `[self-hosted, desktop, portfolio]`, or GitHub-hosted `ubuntu-latest` | **Desktop.** It matches Snowlands, the cache persists, and it costs no Actions minutes: the free private-repo allowance is 2,000 a month, and one `test.mjs` run is up to 15 minutes by its own watchdog. GitHub-hosted is cleaner on security, because PR code stays off a machine where jobs run as root with the Docker socket, and it needs no lock. It's a fair choice if the desktop's memory trouble keeps recurring. |
| **D4-c** | Access in front of staging | Now, later, or never | **Now, separate from CI.** Staging is public and indexable today, and it carries unreleased review builds. Access needs the smoke.mjs change (3g) and a service token, and it would shut out Crittable reviewers on staging until each one's email is added to the rule. |
| **D4-d** | Production deploys | From CI (`promote.yml`), or stay on the laptop (`deploy.sh production`) with CI only testing | **Laptop for now, coupled to D4-a.** While staging is built on the laptop, D4-a (1), production must come from the same build: `deploy.sh production` ships the very `site-dist` Phil saw. A CI promote would rebuild on Linux, with a different Chrome measuring sizes and a different ffmpeg encoding clips, so the content-hashed media would differ on every promote. The tree check in 3c proves the source matches, not the build. **CI for production makes sense only together with D4-a (2)**, when staging is also CI-built on the same runner. Then phase 3 must also update `CLAUDE.md:31`, which tells agents to run `deploy.sh production`. |
| | Guard code | `node --test ../../worker/test/` (runs one more existing test), the smoke.mjs headers (3g), and any later case-audit or AI-tells job | Each is his to OK; none is decided here. |

### Phase 1: tests only. Needs D4-b

| Step | Who | Cost |
| --- | --- | --- |
| 1. Write `clips.mjs` (3h) on a branch, with tests of its own on a temporary folder (not the full suite) | agent | about half a day; a PR |
| 2. Make the private R2 bucket `phil-portfolio-clips` (no public access, no r2.dev, no custom domain) | **Phil** (Cloudflare) | 5 minutes; free (about 32-60 MB of R2's 10 GB) |
| 3. Run `node clips.mjs push` once from the main checkout; commit the manifest | Phil, or an agent with his login | a few minutes of upload |
| 4. Make the read-only R2 token (Workers R2 Storage: Read, 90-day expiry, calendar note) | **Phil** (Cloudflare) | 5 minutes |
| 5. Secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_R2_READ_TOKEN`, from files with `gh secret set … < file`; variable `RUNNER_CACHE_DIR` | **Phil** (the token values) | 5 minutes |
| 6. Runner (if desktop): add `portfolio-art-log` to the `desktop-runners` fine-grained token's repo list; start one runner container labelled `self-hosted, desktop, portfolio`, from an image with Google Chrome, ffmpeg (libsvtav1, libx264), cwebp, Node 22, and Python 3, and with a volume for `RUNNER_CACHE_DIR` | **Phil** for the token's repo list (GitHub settings); agent for the image and the compose entry, on the desktop | 1-2 hours; one more container on the shared WSL VM (memory: Chrome plus 4 encode threads during a run). Only one runner may carry `portfolio` |
| 7. GitHub notifications: Actions set to "only failed workflows" | **Phil** | 1 minute |
| 8. PR with `.github/workflows/ci.yml` (3a), `deploy.sh` (3e), `wrangler.toml` (3f), and the draft file updates; merge on Phil's OK | agent opens; **Phil** OKs | the first run encodes every clip once (time unmeasured) |

After step 8, every push and PR is tested off the laptop. No deploy changes. Groundwork's portfolio PRs get CI and never deploy.

### Phase 2: staging from CI. Only if D4-a is (2)

| Step | Who | Cost |
| --- | --- | --- |
| 1. If D4-c is yes: the Access application for `staging.philmcclelland.com` (his email), a service token, and secrets `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`; smoke.mjs change (3g); variable `STAGING_ACCESS=1` | **Phil** (Access, token, and the guard OK) | 15 minutes; Access is free up to 50 users |
| 2. Deploy token (design's token 2: Workers Scripts Edit, R2 Edit, Account Settings Read, Workers Routes Edit on the zone; no KV to start), as secret `CLOUDFLARE_API_TOKEN` | **Phil** | 10 minutes |
| 3. Copy `deploy-staging.yml` (3b) in; set `STAGING_FROM_CI=1`; agents stop hand-deploying branches to staging | agent; **Phil** sets the variable | none beyond runner time |

### Phase 3: promote and roll back. Needs D4-a (2) and D4-d = CI

`rollback.yml` (3d) is useful on its own and can come in with phase 2, since it doesn't build anything: it needs only the deploy token.

| Step | Who | Cost |
| --- | --- | --- |
| 0. If available on his plan: a GitHub Environment `production` (and `staging`) holding `CLOUDFLARE_API_TOKEN`, with deployment branches limited to `main` | **Phil** (GitHub settings) | 5 minutes; makes "only main deploys" mechanical |
| 1. Variable `PROD_SOFT_LAUNCH=0` (indexable, as live) | **Phil** | 1 minute |
| 2. Deploy token (phase 2, step 2) if not made yet | **Phil** | 10 minutes |
| 3. Copy `promote.yml` (3c) and `rollback.yml` (3d) in | agent, on Phil's OK | none |
| 4. Rehearse `gh workflow run rollback.yml -f environment=staging`, then deploy staging again | agent, on Phil's OK | about 2 minutes of staging showing the version before |
| 5. Update `CLAUDE.md:29-34`: production goes out with `gh workflow run promote.yml -f sha=…`, and `deploy.sh production` is for emergencies only | agent, on Phil's OK | a PR |
| 6. First promote: Phil compares the CI-built production with staging. Clips are re-encoded on Linux | **Phil** | a careful look, once |

## 5. Risks and what's unverified

**Risks**

- **The desktop runner is a shared, root, Docker-socket machine** (2026-11-03 audit). PR code from agents runs there with the R2 read token, and from phase 2 deploy jobs hold the deploy token there. That's acceptable for a private repo pushed only by Phil and his agents. It's the reason D4-b is a real choice.
- **Anyone who can push a workflow file can use the secrets**, agents included. There is no branch protection on a free private repo. In phase 1 that exposes only the R2 read token. From phase 2, the no-deploy-from-a-branch rule holds only as long as nobody edits a workflow on a branch. A PR run and `gh workflow run --ref <branch>` both use the branch's own workflow file, so the `if:` and ancestor checks are policy. Only a branch-restricted Environment (phase 3, step 0, if available) makes it mechanical.
- **A laptop-built staging and a CI-built production differ in bytes** (D4-d). That's why the two decisions are coupled.
- **Laptop and CI deploys don't lock against each other.** While both exist, a hand `deploy.sh staging` and a CI deploy can interleave, and the last one wins. The promote gate reads what staging actually shows, so it stays correct. A reviewer can still be surprised.
- **Shared KV and bucket.** A password added for staging works on production, and the other way round. This was chosen on 2026-11-26, and CI doesn't change it.
- **Desktop downtime** (WSL memory) queues tests and deploys. Rollback doesn't depend on the desktop.
- **Clip workflow friction.** A forgotten `clips.mjs push` fails CI on the next push. It's loud, but it's a new step for Phil.

**Unverified**

- The clip count: two rough counts gave 19 clips (32 MB) and 31 (about 60 MB). `clips.mjs push` will list the real set.
- Whether the desktop runner image can get Google Chrome, an ffmpeg with `libsvtav1`, and cwebp. Same question for Ubuntu's packages on `ubuntu-latest`.
- `wrangler deployments status --env staging` printing a `Message:` line in the format the promote gate parses (3c). Check it in the rollback rehearsal. If the format differs, the gate fails closed: `allow_unseen` is needed until it's fixed.
- `wrangler rollback --yes` with no id going to the previous version.
- Whether `workers_dev` and `preview_urls` inherit into `[env.staging]` today. 3f sets them explicitly, so it doesn't matter.
- Whether the deploy token needs KV Edit to bind `PASSWORDS`, or anything for the Analytics Engine bindings (`wrangler.toml:60-62`, `:106-108`).
- How long `test.mjs` runs on the desktop, and how long the first cold-cache encode takes.
- Whether GitHub Environments with deployment-branch rules are available for this private repo on Phil's plan.
- Whether the old `new.philmcclelland.com` host (design open question 3) still answers. Not checked.
