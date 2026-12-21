# Survey reports (2026-12-18)

Five read-only code surveys by fresh-context agents, plus one web read. Lightly trimmed for length; every file:line claim is kept as the agent wrote it. None ran a build or a browser unless it says so. Verify against the code before relying on a line number.

---

## 1. Bookshelf (`~/Documents/Code/bookshelf`, app in `bookshelf/`)

Not Calibre-Web styling. A Svelte 5 SPA with a mature, documented, partly test-enforced system ("Card Catalogue"). Calibre is used only for files and CLI tools (`README.md`).

**Stack.** Express 5 + SQLite (`bookshelf/server.js`; compression :54, serves `public/dist` :57, SPA fallback :95, port 8084 :72). Frontend Svelte 5 + Vite 6 + Tailwind 4 + Bits UI 2 under `bookshelf/frontend/src/` (`ui/`, `components/`, `pages/`). epubjs and pdfjs-dist in own chunks (`vite.config.js:13`), html5-qrcode, Archivo Variable + IBM Plex Mono (Fontsource). Hand-rolled router (`lib/router.js`). PWA service worker with no caching (`main.js:12`). Pre-paint theme script (`index.html:10`). Every page imported up front in `App.svelte:10-35`; only PdfReader lazy.

**Tokens** (all `src/app.css`; `lib/tokens.test.js` checks them). Role names only, Tailwind default palette off (:14): surfaces, lines, ink/body/muted/faint, accent, info/warn/danger tiers; `on-solid`, `scrim`, `paper` fixed in both themes; five category hues (:140). Dark via `[data-theme=dark]` + `.theme-dark` region pin (:148); accent and solid fills not redefined for dark; `theme-color` hex `#064e3b` (`index.html:9`). All radii 0px (:96) though markup says `rounded-lg`. One face Archivo + Plex Mono for the stamp; `meta` 11px semibold (:276), `text-2xs`; no named type scale beyond Tailwind. Hard offset shadows only (:115); `lift` utility (:237-270); `frame`, `rule-label`, `knockout`, `stamp`, `tone-cat`; z-index tokens (:203). One easing + four durations (:121-127); global reduced motion (:372). Spacing 4/8/12/32/48 only in prose (`surfaces.md:36`).

**Components.** `ui/`: Button (9 variants, min touch size, `ui/Button.svelte:24-57`), Dialog, Sheet, Popover (+`MENU_ITEM`), Suggestions, ConfirmButton, Toaster, SwipeRow, FacetGroup/FacetRow/CheckRow, Input/Select, ActionTile, Card, Badge, Chip, EmptyState, BackLink, Icon (one registry). Domain: BookCard, StackTile, PlainCover, StatusDot (stamp), BookDetailModal + BookEditForm + BookAdminMenu, BulkActionBar, FilterPanel in Sidebar or FilterBottomSheet, BookLoader, cover flight (`lib/coverFlight.js`).
- No `<Cover>` component: image + PlainCover fallback repeated in BookCard, StackTile, CurrentlyReading, BookDetailModal, BookEditForm, ReadingLog; ~12 raw `<img>` covers with no fallback (MiniPlayer :93, Wishlist :60, Activity :164, Magazines :104, Deals :609, MissingEpubs :628/:851/:903, Search, AudioPlayer).
- Admin monoliths: MissingEpubs (979 lines), Deals (706), Admin (662), ad-hoc boxed bars (`MissingEpubs.svelte:789`).

**Surfaces** (`surfaces.md:11-20`): Overview, Index, Bulk edit, Resource detail, Immersive, Operations, Shared page (signed-out `/wishlist`), Chrome. Touch first-class (pointer-coarse sizing, swipe rows, bottom sheets, tablet short names, iPad hover rules). E-ink not addressed; reader assumes animation, translucent bar, colour.

**Rules.** Objects vs paper (`surfaces.md:7`): only books framed/shadowed/lifted. Test-enforced: no blur/gradients/rings/soft shadows (:135), `faint` never on text (:134), one square-cap icon family (:123), toasts + inline confirms never alert/confirm (:125), no raw white/black (:118). Prose only: sentence case (:132), every hover action has a touch path (:139-140), raw `<button>` only on tiles/rows/tabs/reader chrome (:137), motion jobs table (:142-156). 25 decisions in `decisions.md`; canonicals in `canonical.md`.

**Warts.**
- Cover-picker selection never shows (likely bug): `BookEditForm.svelte:184` compares `coverSrc(book) === cover.url`; `coverSrc` returns `/api/books/:id/cover?v=…` (`lib/cover.js:12`).
- Edit-form cover: text box not PlainCover with no art (:220) against `surfaces.md:120`; camera icon hover-only (:226); labels not `meta` (:234).
- Continue reading loads full covers into 40-48px thumbs (`CurrentlyReading.svelte:87,128`).
- MiniPlayer cover unversioned, no fallback (`MiniPlayer.svelte:93`). Dead check `BookCard.svelte:133`.
- Wishlist tile is `div role=button` with svelte-ignore (`Wishlist.svelte:39`), direct `book.cover_url`.
- Reader: top bar `bg-surface/90` translucent against "opaque bars" (`Reader.svelte:291`); raw `duration-300` (:292, :376, :413); 5 `aria-` attributes; EPUB themes hard-coded stone hexes (`EpubReader.svelte:120-124`); settings only font size + dark.
- Raw durations / `transition-all`: `MiniPlayer.svelte:43`, `Admin.svelte:252`, `PublicationDetail.svelte:150,200` (known drift).
- AudioPlayer click handlers on bare divs (`AudioPlayer.svelte:225,254,274,344,355`); ~20 known build a11y warnings (`surfaces.md:162`).
- Cover slip magic pixels (`BookCard.svelte:166-172`). Raw buttons in BookAdminMenu (10), BookEditForm (4), IssueDetail (4).
- Load: three Plex Mono weights for one 10px stamp (`main.js:2-4`); all pages eager, so a signed-out `/wishlist` visitor downloads admin.

---

## 2. Snowlands (`~/Documents/Code/snowlands`, frontend `frontend-react/`)

Full design-context system already: four brand rules (approved 2026-11-23), 11 approved canonicals, motion test, lint guard. 203 non-test .tsx, ~37.7k lines.

**Stack.** React 19, Vite 7, TS 5.9, react-router 7, all pages `lazy()` (`src/App.tsx:29-53`). Mantine 7.17 (core, modals, notifications, dropzone) + Tabler icons. Tailwind v4 as a shadcn layer (`components.json` new-york + lucide, lucide unused). CSS mixed: ~1,549 Mantine style props, 334 `className=` lines, one global `src/index.css` (1,001 lines, Mantine layered between Tailwind base and utilities :3), one CSS module, 669 inline `style={{}}`. Tables: TanStack + react-virtual price grid (`shopping/data-table.tsx`, `use-table-virtualization.ts`), plain Mantine `Table` in 13 files, `IndexTable` (`ui/index-table.tsx`), shadcn `ui/table.tsx`. Zustand, dnd-kit, use-gesture, recharts.

**Tokens.** Mantine tuples `styles/theme.ts:15-91` (dark/zinc, pink=brand, neutral primary :105, positive, negative, warning, info, ice), mirrored as CSS vars `index.css:83-207` (price-, table-, sparkline-, rarity-, swipe-), Tailwind map :8-52. Archivo Variable with width axis (`main.tsx:3`; `--width-display` 68%, `--width-condensed` 80%, `index.css:167`). Two type scales: Mantine fontSizes (`theme.ts:110`) and Tailwind `--text-micro…lead` 10-15px (`index.css:60-71`). Radii rule 6 controls / 10 containers (`theme.ts:107`) but Tailwind ladder from `--radius:10px` (`index.css:9-15`) makes `rounded-md` 8px vs Mantine `md` 10px; inline radii 8 (14 uses), 12, 16, 2, 3, 4. Motion `--duration-*`/`--easing-*` (`index.css:171-184`) mirrored in `styles/motion.ts`; `motion.test.ts` enforces parity; reduced motion :244. No spacing tokens. Dark only (#1101); grey literals repeat.

**Components.** MTG/price-specific: store price cell ("the signature", `shopping/cells/store-price-cell.tsx`), best-price-cell, low-line, card-name-cell, star-cell, Sparkline, printing line (`utils/listingLabel.ts`), own-pill, AlertPresets, TagsCell, TagEditPopover, BatchTagPopover, MobilePriceTile, MobileCardItem, MobileTileGroup, SwipeableCard, CardInfoPopup (only card detail), ScryfallTile, FlippableCardImage, CardPreviewPane (deck view only), RarityBadge, `decks/ColorSymbol.tsx`, `utils/manaSymbols.ts`, DeckCard, deck CardList, proxies (SlotTile, ArtPickerDrawer, FramingModal), PreferencesModal. Generic: EmptyState, ExpandChevron, AnimatedNumber, Price, UndoMessage, TableSkeleton + SkeletonTable, FilterBar, FilterResult, MobileFilterSheet, StoreFilterPopover, CardSearchBar, CommandPalette, Layout, SubNav, UserMenu, PageActions, KeyboardHelpModal, BulkEditModal, TagManagementModal. No shared stat component (StatCard deleted #1118).

**Surfaces** (`surfaces.md:218-226`): price grid (densest; rows 48/66px `use-table-virtualization.ts:5,7`; measured widths `column-widths.ts`; <992px expanding phone rows), Index (Orders, Collection, JJ's Singles, Proxies, Community, Suggestions), card gallery (Search 5/3/1 cols `SearchResultsGrid.tsx:57`, Spoilers…), Bulk edit, Resource detail (card popup/bottom sheet, proxy editor, deck view), Overview (Dashboard, League; admin, unreviewed), Chrome (top nav, 4-tab phone bar + More, `nav.ts`).

**Rules.** `brand.md`: green only means best price; rose only wordmark + current location; every list uses the grid's row; one signature, the store price cell. `surfaces.md`: per-surface roles, Motion table, Known drift (:353-402), AI tells with a role (:313-318). `canonical.md` 11 approved + 1 candidate. `decisions.md` 20. Vendored `scripts/design/ai_tells.py` + `check_design_context.py`. ESLint `eslint-rules/no-client-best-offer.js` + palette-name guard; CSS outside ESLint.

**Warts.**
- Mana symbols are emoji (`utils/manaSymbols.ts:3-22`: `{U}`→🔵 etc.), used in `CardInfoPopup.tsx:67`; breaks no-emoji rule, varies by OS, screen readers say "blue circle".
- `ColorSymbol.tsx:8-14` raw WUBRG hexes; black `#150B00` vanishes on zinc; no colour-identity tokens.
- Card-name hover: `CardNameLink` `role="button" tabIndex=0` with no key handler (`common/CardNameLink.tsx:44-51`); wrapper `card-info-sheet.tsx:21` click only. Hover preview only in deck view despite product-model saying image shows on name hover.
- Four table systems; brand rule 3 adoption ~15%.
- Two type scales, two skeletons; centred `Loader` in 42 files.
- 82 native `title=` vs 69 Mantine Tooltip; titles never show on touch.
- `isMobile` at 992px vs SimpleGrid at 768px: tablets get phone chrome with desktop grids.
- Clickable divs (`LeaguePage.tsx:147`, `CommandPalette.tsx:332-357`).
- AI-looking leftovers: gradient avatar (`UserMenu.tsx:48`), mono scores (`LeaguePage.tsx:155`), uppercase labels (`TrackerSpoilerGrid.tsx:159,387`), decorative gradient (`DeckCard.tsx:369`).
- `.mantine-Paper-root` styled twice (`index.css:525`, `:544` adds a sheen); `.store-price-link` alias duplicates `.cell-link` (:291-297).
- `UIElementsPage.tsx` (1,036 lines) hand-made, imports no shared parts, raw hexes.
- Tag colours hex in `TagManagementModal.tsx` (10), unchecked contrast.
- Large files: `ProxiesEditorPage.tsx` 1,541, `columns.tsx` 767, `OperationBanner.tsx` 695.
- No phone handling: Dashboard, Netrunner, Community + Suggestions tables, 3 of 4 Proxies pages (`surfaces.md:401`).
- Hard-coded `MOBILE_TAB_BAR_HEIGHT` 67px (`styles/constants.ts`).
- Known drift: five number displays, script timers ignoring motion tokens (`SwipeableCard.tsx:19`, `star-cell.tsx:20`), short-store-name lookup in four places, centred prices.
- Repo clutter: `frontend-react-dist/`, `.claude/worktrees/agent-*`, ~40 deck `.txt` at root.

---

## 3. Crittable.js (`~/Documents/Code/crittablejs`, PUBLIC) and crittable-shopify

(Did not open persistablejs, `.board/`, or `spec/private/`.)

**Build and isolation.** `crittable/pinwall.js` (3328 lines), vanilla JS; styling one template string `SKIN` (:567); tokens in `TOKENS` light/dark (:498) and `SCALE` (:523) → `--cm-*` on `:host` with `all:initial` (:568); dark via `:host([data-theme=dark])` (:569). Shadow DOM `attachShadow({mode:'open'})` (:1018-1028). Host styles inline `all:initial`, z 2147483000 (:1005-1006). Strict CSP: constructed stylesheets via `adoptedStyleSheets`, `<style>` only as fallback (:1007-1016; CHANGELOG 0.9.0). Host theming: only `theme` auto/light/dark, labels, `tagName`, `onEvent` (docs/reference.md:37-56); no token overrides; on-page marks ignore theme (brand rule 3; `pin-*`, `av-*` :524-527). One yellow `#ffd83a` at rest/hover/press; hover/press as inset `pin-ink` ring (:839-841). Print handling (:2397, :2843-2845). CSS zoom compensation (`sizeLayers` :1328). Trapped fixed positioning → top layer manual popover (:1080-1099). Moves into open modal dialogs/popovers with `moveBefore` (:1100-1126). Phone keyboard `--cm-kb`/`--cm-seen` (:1029-1048); 16px phone fields (:971); 40px coarse targets (:970). `docs/page-footprint.md`.

**design-system/.** `design-system/project/` "Ink and Highlighter", generated from pinwall.js (`scripts/export_design_system.js`, `dump_specimens.js`, `build_ds_previews.js`). Not imported by anything: documentation. `tokens.json` (764 lines) roles with light/dark + `usage`; `cm-` surfaces, text ladder, borders, accent, status, six face + six avatar pairs, spacing s1-s6, radii, two type sizes, elevation, z, motion. README four rules: yellow fill only; one sharp corner pointing at the anchor; on-page marks don't theme; working motion quiet, only the mark acts. `components/bundle.css` (398 lines), short selectors, needs shadow root; class twins for states. Cards: Composer, Icon, Launcher, Menu, Notice, Pin, PreviewCard, Row, Sidebar, ThreadCard, Toast. Rules in `spec/`: PRODUCT-MODEL, GLOSSARY (§12 surface rules + motion, §13 drift), DESIGN, CANONICAL (12 approved), DECISIONS (~45). `smoke_test.py:44-62` off-scale literals + contrast. Specimens from product builders (`kit.parts`, :3300). Source of truth is a JS object in a closure; outputs `site/tokens.css` and the bundle.

**Components** (pinwall.js): pins :1445, target wash :1381, bubble :1686 (pin/preview/thread one growing shell), hover preview :1781, thread card `buildThread` (inline delete confirm, "adrift" dialog), composer/drafts :2274, placing mode + cursor :2390, launcher :2580 (mark critter, `eyes()` :563), sidebar :2646, toast/banner, faces (`colourOf`/`lettersOf`, six colours). Docs site `index.html` 142 lines; `sample/states.html`/`states.js` state sheet.

**crittable-shopify.** Polaris web components on the Worker app page (`worker/src/app-page.js:20-60`) and admin blocks (`shared/ThreadBlock.jsx`, `extensions/{product,collection}-thread`). Rule (AGENTS.md): admin = Polaris, storefront = Crittable's design system, never fork Crittable. Storefront loads copies `crittable-pinwall.js`, `crittable-store.js` via `crit-loader.js`/`crit-adapter.js`, sets only `storagePrefix` (crit-loader.js:44).

**Pin layer.** Page-coordinate layer (0.8.0; :1304-1317), clipped to page size. Pins stay on window, placed every frame when element is fixed/sticky/transformed/animated/iframe/scroll box/under modal, or pin open/focused/pressed/dragged. Rejected: per-scroller layer (changes host selector matches, :1314-1315). Other rules: translate only; one detail view per note; edit in place; no dialog over page except missing-pin; one button on host page; replies don't indent (DECISIONS:38); "note" never "thread" (DECISIONS:12); colour cue paired with glyph or word; no AI tells.

**Warts.**
1. Shopify storefront copy stale: `CRITTABLE_VERSION` `ca51e97` (2026-11-20), 1982 lines vs 3328; still injects `<style>` (crittable-pinwall.js:691, 1481) so lacks CSP/page-layer/print/zoom/trapped/one-yellow fixes; `scripts/sync-crittable.sh:9-10` copies from removed `demo2/`; repo has no commits.
2. Admin block contradicts Crittable canonicals (`ThreadBlock.jsx`): delete with no confirm (:108, :125); replies indented (:103); "comment" not "note", button "Comment" not "Send"; no faces; raw server errors in banner; full reload per action, no optimistic update, no Undo for Resolve.
3. No host theming at all (may be correct; a shared system needs a documented small overridable set or an explicit "none").
4. Tokens trapped in a closure (:498-541); export one-way.
5. Literal drift: font sizes 13/15/16/20 baselined despite "two sizes" (smoke_test.py:50); 4px checkbox radius, `.4s`, `1.2s`/`.7s` loops; 26px row toggles on touch vs 40px; Cover preview `--font-sans` 13px; docs page 17px/.92rem/.95rem + own mono stack.
6. Accepted contrast misses (DECISIONS:270).
7. Mac cursor yellow shift unfixable (:2392).
8. Hidden-note warning console-only (STATUS.md).

---

## 4. Portfolio (`~/Documents/Code/portfolio-art-log/portfolio-v3-local`)

(UI system only; case content not read.)

**Stack.** Plain HTML/CSS/JS, no framework; pages list scripts by hand (`index.html` 22 scripts; `app-platform.html` 28 scripts + 14 stylesheets, `pitch/dd-tour.css` twice). `tools/site-build/build.mjs` loads each page headless to find requested files, copies only those, fails on files not in `allowlist.mjs`; style gate (`build.mjs:95-106`, `style-lint.mjs`), lock leak check, redrawn-UI check (:510-516), CSP hashes; esbuild strips whitespace only (:769). `style-census.mjs`, `var-check.mjs`. `tokens.css` 76 lines; `site.css` 216 KB / 2,159 lines; App Platform doesn't load `site.css` — uses `pitch/base.css`, `case.css`, `case-b.css` (941), `site-lock.css` (generated by `tools/port-ap-case.py`). Fonts self-hosted `font-display:block`: Geist variable, "Geist Site Display" 800, Kalam ("Phil Hand"), Inter for redraws; Geist `@font-face` declared again in `site.css:16-20`, `pitch/base.css`, `pitch/site-lock.css`.

**Tokens.** Type root-2 scale 12.5/17/24/34/48/68 as font shorthands (`tokens.css:14-35`) + one-offs; phone overrides :74-76. Colour (:37-48): night/paper grounds, ink + RGB triplets, product grounds (`--g-ap`, `--g-dd`, `--canvas`), wine pairs, `--a-*` shade alphas; second role layer `site.css:21-94` copied in `pitch/base.css`. Shadow/radius/spacing (:50-72): `--r-card` 16, `--r-pill`, `--r-win` 6; `--sp-cap` 8…`--sp-sec` 192; legacy `--gap`×n (63 uses site.css, 14 writing.css vs 50 `--sp-*`). No motion tokens: ~17 durations, 7 cubic-beziers. Unused tokens; ~13 raw alphas; scrim `rgba(10,10,12,.97)` (`site.css:849`).

**Components.** Lightbox (`lightbox.js`, CSS copied in `site.css` + `pitch/lightbox.css`); pill `.go`/`.next b` twice; stepped pixel focus ring (`site.css:95`, copied); figure `.shot` + modifiers, markup pasted per page; layouts `.row/.pair/.stack/.beside/.mat/.quote-mat/.beat.framed/dl.calls`; figcaption, `a.cite`; margin notes `.margin-note`/`.hn` + `anno.js` (Rough.js); landing `.chapter`×3 + `sign/cards.js`; sign scene (Blender→PNG layers, `sign/sign.css`, `sign/rain.js`, `phil-light.js`, `scenes-free.js`); Phil sprite (`site.js`, `phil-look.js`, `sign/phil-walk.js`, `phil-burst.js`, `phil-lines.js`); three Rive loaders each with own reduced-motion + IO (`ap-rive.js`, `tile-live.js`, `hero-live.js`); live animatics per figure; Crittable embed (`crittable-on.js` + `vendor/crittable`); case lock (`case-lock.js`); writing template copied per post.

**Specific vs generic.** Specific: sprite, sign scene (lamp, rain, trees, Bayer dither, 3px cells), wipe/seams, stepped focus ring, pixel arrow `--arw`, Kalam notes, wine, product grounds. Generic: type + spacing scale, ink-alpha shades, link roles, figure/caption/row/stack, lightbox, pill, `text-box` trim, lint + census tooling.

**Rules.** "Never write a value in a rule… A new value is a new token, and needs Phil's OK" (`CLAUDE.md:11`). "Never redraw product UI" (`CLAUDE.md:13`; `REDRAWN_OK` `build.mjs:514`). "Ten templates… don't make an eleventh" (`system.md:141`). Four link roles; pixel ring on square targets, 2px outline on round (`system.md:121-133`). Pill hover "translateX(3px), 160 ms ease-out" (`surfaces.md:198`); lift ".18 s in, .3 s out" (:199). No AI tells; mono for code only (`surfaces.md:39-40`). No rounding except landing cards + window frames (:56-57); one edge per screen (:59). One light; "Phil is not a light source" (:70-71,80). "Type is never dithered" (:195). "Nothing loops except blink and breath" (:209).

**Warts.**
1. Two style systems: `pitch/*` copies focus, pill, links, lightbox, fonts, role tokens from `site.css`.
2. Docs drift: `surfaces.md` describes retired wipe/rail/wayfinder; landing defaults `data-plain data-cards`; CARDS block labelled "a local experiment" (`site.css:1813`), ~121 selectors; `product-model.md:4` says tokens in `site.css :root`; `writing/README.md` retired roles; `canonical.md` says 680px, column is 960 (`site.css:68`).
3. Dead code: `scenes.js` (879 lines) unused; root `phil-walk.js` unused; `.way` retired but built (`site.css:113`); `allowlist.mjs` lists parked page; `site-lab.css`, `flow-options.*`.
4. A11y: lightbox `aria-modal` but no Tab trap/inert, keys Escape + arrows only (`lightbox.js:53-57`); bare ←/→ step buttons; no skip link; focus removed (`site.css:128,275,2147`; `case-b.css:920` !important); thin landmarks; `--dim` .50 at 12.5px contrast unchecked on `--street`, `--g-ap`.
5. Perf: `sign/phil-light.js:21-23` endless rAF with `getBoundingClientRect` every frame; `font-display:block` + `sg-wait` cover (`sign.css:52`) delay LCP on purpose; three Rive runtimes on landing; 216 KB `site.css` on every page.
6. No motion system.
7. Spacing half migrated.
8. Inline styles: 61 in `app-platform.html`, 14 in `flow.html`.
9. Media players share no wrapper.

`portfolio-figma-library` is an image catalogue only.

---

## 5. product-design-context + evals

Skill: `~/Documents/Code/skills-public/skills/product-design-context/`. Evals: `PhilMcClelland/product-design-context-evals` (clone at `/private/tmp/claude-501/s/758096520962/scratchpad/evals`); `design-memory-evals` is an older copy.

**Skill.** Six convictions (product is the system; relationship before shape; every mark by role; write down why; make it code; people judge). Stack: tokens → product types → components named for objects and relationships → embedded whys → canonicals → validations → fresh review → design owner. Files in `docs/design-context/`: product-model, surfaces (with `[product]`/`[component]`/`[visual]` layer tags), canonical, decisions, findings, evals. Scripts: `check_design_context.py` (structure, paths, `--ack`, `--ui`), `ai_tells.py`; probe-theme check in `references/verification.md`.

**Evals.** Ladder: C0 no DS; C1-api components only; C1 + usage guidance; (rationale, examples unbuilt); C2 + domain model; C2-flat / C2-struct controls; C3 review loop without product docs; C4 with. Systems: Primer React, Primer tokens + HTML, shadcn, Carbon, Atlassian. Haiku builder. Specs: inventory, invoicing, issue triage. Grading: hidden Playwright role tests, S/D rules, `analysis/adherence.py`, axe, blind pairwise human ratings, model judge only if κ ≥ 0.4.

**Pilot (80 builds).** Correctness at ceiling. Uptake moved (S3 0/5→5/5; S6 0.6→1.0); C2-flat carried facts as well as C2. Designer did not prefer semantics builds (C2 won 3/9 blind pairs, CI 0.12-0.65). Model judge 9/9 for C2, κ 0.08 vs designer. Component roles missing from design systems: mode switches plain buttons in 55/59; beside the search box in 16/45 semantics builds vs 1/14. Two semantics rules conflicted. Canonical brought its own defect (StockLevel header). Reviewer without product docs blocks nothing (C3 0 BLOCKING on 14/15). **Accessibility depends on the system's defaults, not docs** (shadcn theme most contrast hits; Primer none serious). Modes hard to judge from stills. Invoicing batch: 62/153 builds missed a named job; reclassified as protocol work. Open hypotheses H3, H3b, H3c, H8, H9. Rewrite rule R1: if data rule out a designer preferring C2 two times in three, "the skill stops claiming to improve design and becomes a requirements tool."

**What a DS alone doesn't give** (per skill): product objects/states/actions; component roles (Primer: no "when to use" in 802 files); relationship grammar; phases; canonicals; reasons; conflict resolution.

**What the component layer should expose:** role-named tokens with whys (enables probe-theme); component roles as machine-readable metadata, ideally enforced by API (a `ModeSwitch` that must sit with its views); relationship layout primitives with mechanical variants as props (virtualisation, row height, header pairing); a slot for product object components; canonical registry hooks (stable source path, companions, hash for `--ack`); typed variant unions; lint messages naming the right path. Keep C1 (system guidance) and C2 (product context) separable to stay measurable.

---

## 6. Fern "Rhizome" design system for agents (https://design.buildwithfern.com/agents, read 2026-12-18)

Internal DS for Fern's dashboard. Agent resources: `DESIGN.md` rules, `COMPONENTS.md` catalogue (source, stories, import, props, variants), `TOKENS.md` "single source of truth", `design-system.css`, a design-review skill and a pasteable agent brief. Rules: "Never use raw `<button>`, `<input>`…", "NEVER create new primitive components", semantic tokens, "Never a generic sparkle, robot or 'AI' label". Tiers: fronds (atoms), fiddles (molecules), understories (organisms); nothing above a frond restyles it. Stories as contract; every component needs Default + loading/empty/error. **Drift check** `check:design-system` fingerprints each source against `designSystemSync.generated.json`, names the docs pages to update, ack with `design-system:ack`; "Reformatting alone never counts." Coverage gap list "only shrinks". Non-blocking CI design review comment; designer asked only for new components. CLI rules: glyph + words never colour alone; "Every prompt has a flag"; `--yes`; Ctrl-C exits 130. Agent voice: "Show the work," "Ask, don't assume," "Nothing sparkles"; no layout shift while streaming. Not found: llms.txt, MCP, JSON token export.

## 7. Popover uses, and the plan for Snowlands' second overlay family (2026-12-21)
Read for `gw-popover`, with Snowlands at `.gw-bench/snowlands-overlays` (branch gw/overlays, snowlands#1212) and Bookshelf main.

**What the products put in popovers.**
- Snowlands has 13 Mantine Popovers. Nine are non-modal panels holding several controls, or a control that stays open while you work in it: TagEdit (a search box, tag checkboxes, Create, and "Manage all tags…"); BatchTag in BulkActionBar and MobileSelectionBar (the `t` key opens it); TrackerBulkBar's tag search; the price alert form (AlertPresets); StoreFilter (a sort Select plus store checkboxes); the tag-chip filter; the tablet filters (Selects plus chips); and Archetype (a MultiSelect that stays open while you pick several).
- Three are menus or selects in disguise, because they hold one choice and close on picking it: FilterButton (one component, four instances: Orders, Starred, Owned, In stock), the mobile sort popover, and Bracket (a Select inside a Popover).
- One is the UI Elements gallery's demo.
- Bookshelf's `ui/Popover` (Bits UI) has three uses, and all three are menus: Download, admin More (with inline confirms), and Deals' add menu. books#104 already moves them to gw-menu. The portfolio has no popover; its lock field is inline on purpose.

**Plan: price grid, Decks, and Collection as one family per surface (Gate B).** Each surface moves whole, on one branch, so no Mantine overlay is left to open over or under a gw one there. It needs gw-popover vendored (Groundwork 0.4.0), plus a product wrapper `ui/Popover.tsx` with Mantine's compound shape (Target, Dropdown), as `ui/Menu.tsx` has.

| Surface | Mantine overlay (file:line on gw/overlays) | Becomes |
|---|---|---|
| Price grid | BulkActionBar.tsx:66 and MobileSelectionBar.tsx:99 Popover (BatchTag, `t` key) | gw-popover; the shortcut sets `open`, which moves focus in |
| | TagEditPopover.tsx:288 (TagsCell) | gw-popover, `autofocus` on the search field; drop its own Escape handler (gw-popover's does it) |
| | alert-cell.tsx:55 Popover (AlertPresets) | gw-popover with a fixed width; gw-beforetoggle holds it open while a save is running |
| | FilterBar.tsx:193 tag-chip Popover; :250 tablet filter Popover with Selects | gw-popover; its Selects get `comboboxProps={{ withinPortal: false }}` (inside the popover, POP-13) |
| | StoreFilterPopover.tsx:115 | gw-popover (its Select already has withinPortal false); fix `onChange={onToggle}` so it doesn't toggle on its own close |
| | FilterBar.tsx:80 FilterButton ×4; UnifiedToolbar.tsx:291 sort | gw-menu with `menuitemradio` (Phil's call, below) |
| | UnifiedToolbar.tsx:379 view Menu; card-name-cell.tsx:236 Menu; own/purchased/best-price/store-header Menus | gw-menu through `ui/Menu` (view switch as `menuitemradio`) |
| | MobileFilterSheet.tsx:102 Drawer | gw-dialog `sheet="bottom"` through `ui/Dialog`; its Selects portal into it (LayerRoot) |
| | BulkEditModal.tsx:329 and TagManagementModal.tsx:255 Modals, with their `openConfirmModal` confirms and the ColorInput dropdown | gw-dialog through `ui/Dialog`; the confirms through `confirmDialog`; ColorInput portals into the dialog |
| | CardSearchBar.tsx:291 Autocomplete | stays (a combobox; the `/` key) |
| Decks | DeckCard.tsx:209 Menu | gw-menu; its "Review sim swaps" item opens SimSwapsModal (POP-14 brings focus back to the menu's trigger) |
| | SimSwapsModal.tsx:27, SimAnalysis.tsx:218, ComparisonModal.tsx:202 Modals | gw-dialog; SimSwaps over SimAnalysis is a dialog over a dialog (TL-7 holds) |
| | DeckViewHeader.tsx:146 Archetype Popover + MultiSelect | gw-popover around the MultiSelect (withinPortal false), and the Badge trigger becomes a button |
| | DeckViewHeader.tsx:185 Bracket Popover + Select | gw-menu with `menuitemradio` on a button (Phil's call, below) |
| | DeckSearchAndSort.tsx Selects ×4 | stay (selects) |
| Collection | CollectionPage.tsx:567 CSV Modal (`closeOnEscape`/outside off while uploading) | gw-dialog; gw-beforetoggle cancels while uploading |
| | CollectionBulkEditModal.tsx:109, AddTrackerModal.tsx:172 (with MultiSelect) | gw-dialog; MultiSelect portals into it |
| | TrackerView.tsx:232 `openConfirmModal` | `confirmDialog` |
| | TrackerBulkBar.tsx:87 Popover (uncontrolled, `onClose` clears the search) | gw-popover; clear the search on gw-toggle `open: false` |
| | TrackerSpoilerGrid.tsx:405 Menu | gw-menu |
| | TrackerView.tsx Selects | stay |

**Found on the way, to fix in the same branches.**
- `use-keyboard-shortcuts.tsx:96-108` skips shortcuts only inside `.mantine-Popover-dropdown`, `role=menu`/`listbox`, and `data-radix-*`. It must also skip `gw-popover`, `[role=dialog]`, and `dialog[open]`. Otherwise typing in a gw-popover (or pressing `s`, `t`, Delete, or Escape in BulkEditModal, PreferencesModal, or CardInfoPopup) acts on the selected rows today.
- Popovers rendered in a grid row get the row's click and keydown: keep the `stopPropagation` on the content and have `use-row-keyboard` ignore events from inside an open layer.
- LayerRoot points Mantine portals at the topmost gw-dialog. With gw-popover, a Select inside a popover must not portal there (it would be drawn under the popover): withinPortal false, as above.
- Badges used as triggers (DeckViewHeader, SimAnalysis) can't be reached from the keyboard; they become buttons.
