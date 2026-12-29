// SwipeRow (contract/swiperow.md, SW-1..4): Groundwork's fixture page with its negative controls, and the products'
// phone lists on their stubs, measured with lib/swiperow-check.mjs. Read-only on the products; their stubs save nothing.
//   Fixture:    node scripts/fixture-server.mjs 8882
//   Bookshelf:  node bookshelf/scripts/ui-stub.mjs; cd bookshelf/frontend && API_TARGET=http://127.0.0.1:8876 npx vite --port 5312 --strictPort
//   Snowlands:  python3 scripts/ui-stub-backend.py --port 8021; cd frontend-react && SNOWLANDS_API_TARGET=http://localhost:8021 npx vite --port 5197 --strictPort
//   then:       PLAYWRIGHT_CORE=<path to playwright-core> [GW_BOOKSHELF_REV=<sha>] [GW_SNOWLANDS_REV=<sha>] \
//               node scripts/swiperow-check.mjs [--only fixture|bookshelf|snowlands]   → out/swiperow.json, docs/swiperow/results.md
//               node scripts/swiperow-check.mjs --doc                                    (rewrites results.md from the json)
// Wrap browser runs: hardtimeout 900 node scripts/swiperow-check.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { checkRow, SW_IDS } from '../lib/swiperow-check.mjs';

const GW = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(GW, 'out', 'swiperow.json'), DOC = path.join(GW, 'docs', 'swiperow', 'results.md');
const FX = process.env.GW_FIXTURES_ROOT || 'http://127.0.0.1:8882/fixtures/swiperow/plain.html';
const BS = process.env.GW_BOOKSHELF_URL || 'http://localhost:5312';
const SL = process.env.GW_SNOWLANDS_URL || 'http://localhost:5197';
const args = process.argv.slice(2), only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;

// ---- the fixture: both models; each negative breaks one outcome -------------------------------------------------------
export const NEGATIVES = [
  ['nolock', 'SW-1', 'no direction decision and touch-action none'],
  ['cancel', 'SW-2', 'a pointercancel handled as a release'],
  ['tapup', 'SW-3', "the row's tap runs on every pointerup"],
  ['noroute', 'SW-4', 'the buttons behind are inert and the More buttons are gone'],
  ['covered', 'SW-4', "focusing a button behind the row doesn't open it"],
];
const lines = page => page.locator('#log').innerText();
const fxTapped = async page => (await lines(page)).split('\n').filter(l => l.startsWith('tap:')).length + '';
const fxActs = list => async page => (await lines(page)).split('\n').filter(l => l && !l.startsWith('tap:')).join('|') + '#' + (await page.locator(`#${list} .title`).allInnerTexts()).join('|');
function fixtureMaps(open) {
  const rrow = page => page.locator('#reveal li').nth(1), crow = page => page.locator('#commit li').nth(1);
  const behind = name => async page => rrow(page).getByRole('button', { name });
  const viaMore = cls => async page => { const m = crow(page).locator('.more'); if (!(await m.count())) return null; await m.click(); return crow(page).locator(cls); };
  return [
    { key: 'reveal', label: 'Opens to actions', open, row: rrow, surface: page => rrow(page).locator('.surface'), tapped: fxTapped, tapX: 0.3,
      actions: [
        { name: 'open to Done and Hide', dx: -100, snap: async page => (await rrow(page).locator('.surface').evaluate(e => getComputedStyle(e).transform)), routes: [behind(/^Done/), behind(/^Hide/)], behind: true },
        { name: 'long swipe hides', dx: -300, snap: fxActs('reveal'), routes: [behind(/^Hide/)], behind: true }] },
    { key: 'commit', label: 'Acts on release', open, row: crow, surface: page => crow(page).locator('.surface'), tapped: fxTapped, tapX: 0.3,
      actions: [
        { name: 'right stars', dx: 160, snap: fxActs('commit'), routes: [viaMore('.star')] },
        { name: 'left removes', dx: -160, snap: fxActs('commit'), routes: [viaMore('.remove')] }] },
  ];
}

// ---- the products -----------------------------------------------------------------------------------------------------
const BS_ROW = page => page.locator('ul.sm\\:hidden li').nth(1);
const bsTitles = page => page.locator('ul.sm\\:hidden li [data-swipe-surface]').evaluateAll(es => es.map(e => e.innerText.split('\n')[0]).join('|'));
const SLR = '[style*="touch-action: pan-y"]';
const SL_ROW = page => page.locator(SLR).nth(1);
const SL_SURFACE = page => SL_ROW(page).locator(':scope > div[style*="translateX"]');
// back at the top first: the lists render only the rows near the screen, so a scroll alone changes what is there
const slRows = async page => { await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); return page.locator(SLR).evaluateAll(es => es.map(e => e.innerText.split('\n')[0]).join('|')); };
const slExpanded = async page => (await page.getByText('Scryfall', { exact: true }).count()) + '';
// the gesture-free way to a card's actions (round 33b, "In the expanded row"): open the row from the keyboard through
// its chevron button, then the action's button in the open row
const slViaExpand = name => async page => { const chev = SL_ROW(page).locator('button[aria-expanded]'); if (!(await chev.count())) return null; await chev.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(600); return SL_ROW(page).getByRole('button', { name }); };
export const PRODUCTS = {
  bookshelf: open => [{ key: 'bookshelf-continue', label: 'Bookshelf: Continue reading (phones)', where: 'ui/SwipeRow.svelte; components/CurrentlyReading.svelte', open, row: BS_ROW, surface: page => BS_ROW(page).locator('[data-swipe-surface]'),
    tapped: page => page.evaluate(() => location.pathname + location.hash + (document.querySelector('dialog[open]') ? ' dialog' : '')), tapX: 0.5,
    actions: [
      { name: 'open to Mark read and Dismiss', dx: -120, snap: page => BS_ROW(page).locator('[data-swipe-surface]').evaluate(e => getComputedStyle(e).transform), routes: [async page => BS_ROW(page).getByRole('button', { name: /^Mark .* as read$/ }), async page => BS_ROW(page).getByRole('button', { name: /^Dismiss / })], behind: true },
      { name: 'long swipe dismisses', dx: -300, snap: bsTitles, routes: [async page => BS_ROW(page).getByRole('button', { name: /^Dismiss / })], behind: true }] }],
  snowlands: open => {
    const byStore = async p => { await p.getByRole('button', { name: /by Card/ }).click(); await p.getByRole('menuitemradio', { name: /by Store/ }).click(); await p.waitForTimeout(700); };
    return [
      { key: 'snowlands-wishlist', label: 'Snowlands: wishlist by card (phones)', where: 'shopping/mobile/SwipeableCard.tsx; MobileCardList.tsx', open: () => open('/shopping'), row: SL_ROW, surface: SL_SURFACE, tapped: slExpanded,
        actions: [
          { name: 'right stars', dx: 160, snap: slRows, routes: [slViaExpand(/^(Star|Unstar)$/)] },
          { name: 'left removes', dx: -160, snap: slRows, routes: [slViaExpand(/^Remove$/)] }] },
      { key: 'snowlands-bargains', label: 'Snowlands: Bargains (phones)', where: 'shopping/mobile/SwipeableCard.tsx; bargain/BargainMobileCardList.tsx', open: () => open('/bargains'), row: SL_ROW, surface: SL_SURFACE, tapped: slExpanded,
        actions: [{ name: 'right adds to the wishlist', dx: 160, snap: slRows, routes: [slViaExpand(/^Add to wishlist$/)] }] },
      { key: 'snowlands-stores', label: 'Snowlands: wishlist by store (phones)', where: 'shopping/mobile/SwipeableStoreItem.tsx; MobileStoreList.tsx', open: () => open('/shopping', byStore), row: SL_ROW, surface: SL_SURFACE,
        tapped: async p => ((await SL_ROW(p).innerText()).split('\n').length > 6) + '',
        actions: [{ name: 'left excludes the store', dx: -160, snap: slRows, routes: [async p => { const name = (await SL_ROW(p).innerText()).split('\n')[0].trim(); await p.getByRole('button', { name: 'Filters', exact: true }).click(); await p.waitForTimeout(600); return p.getByRole('checkbox', { name: new RegExp('^' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }); }] }] },
    ];
  },
};

// ---- run ----------------------------------------------------------------------------------------------------------------
function writeDoc(res) {
  const head = `| Page | ${SW_IDS.join(' | ')} |\n|---|${SW_IDS.map(() => '---').join('|')}|\n`;
  const table = rows => head + rows.map(r => `| ${r.label} | ${SW_IDS.map(id => r.res[id][0]).join(' | ')} |`).join('\n');
  const notes = rows => rows.map(r => `- **${r.label}**${r.where ? ` (\`${r.where}\`)` : ''}:\n${SW_IDS.map(id => `  - ${id} ${r.res[id][0]}: ${r.res[id][1]}`).join('\n')}`).join('\n');
  const neg = (res.negatives || []).map(n => `| \`${n.key}\` | ${n.target} | ${n.about} | ${n.failed.join(', ') || 'none'} | ${n.ok ? 'ok' : '**not only its own**'} |`).join('\n');
  const parts = [`# SwipeRow results\n\nGenerated by \`scripts/swiperow-check.mjs\` from \`out/swiperow.json\` (${res.when}). Contract: \`contract/swiperow.md\` (SW-1..4, approved 2026-12-29). Chrome at 390 with touch input through the DevTools protocol; Firefox and WebKit not measured.\n`];
  if (res.fixture) parts.push(`## Fixture (\`fixtures/swiperow/\`)\n\n${table(res.fixture)}\n\nNegative controls (each must fail only its own outcome):\n\n| Key | Breaks | How | Failed | |\n|---|---|---|---|---|\n${neg}\n\n${notes(res.fixture)}\n`);
  for (const [k, label] of [['bookshelf', 'Bookshelf'], ['snowlands', 'Snowlands']]) if (res[k]) parts.push(`## ${label}${res.rev?.[k] ? ` at ${res.rev[k]}` : ''} (stub)\n\n${table(res[k])}\n\n${notes(res[k])}\n`);
  fs.mkdirSync(path.dirname(DOC), { recursive: true }); fs.writeFileSync(DOC, parts.join('\n'));
}

if (args.includes('--doc')) { writeDoc(JSON.parse(fs.readFileSync(OUT, 'utf8'))); process.exit(0); }
if (!process.env.PLAYWRIGHT_CORE) { console.error('Set PLAYWRIGHT_CORE to a playwright-core folder.'); process.exit(2); }
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
const ctxOpts = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const res = { ...prev, when: new Date().toISOString().slice(0, 10), rev: { ...prev.rev } };
const runMaps = async maps => { const rows = []; for (const m of maps) { const r = await checkRow(m); rows.push({ key: m.key, label: m.label, where: m.where, res: r }); console.log(m.label, SW_IDS.map(id => `${id} ${r[id][0]}`).join(' · ')); } return rows; };
const opener = (base, ready) => async (p = '', prep) => { const ctx = await browser.newContext(ctxOpts); const page = await ctx.newPage(); page.setDefaultTimeout(10000); await page.goto(base + p, { waitUntil: 'networkidle' }); if (prep) await prep(page); await ready(page); await page.waitForTimeout(800); return page; };
try {
  if (!only || only === 'fixture') {
    const fxOpen = q => opener(FX + q, p => p.locator('#commit li').nth(1).waitFor());
    res.fixture = await runMaps(fixtureMaps(() => fxOpen('')()));
    res.negatives = [];
    for (const [key, target, about] of NEGATIVES) {
      const rows = await runMaps(fixtureMaps(() => fxOpen('?neg=' + key)()));
      const failed = SW_IDS.filter(id => rows.some(r => r.res[id][0] === 'fail'));
      res.negatives.push({ key, target, about, failed, ok: failed.length === 1 && failed[0] === target });
      console.log(`neg ${key}: failed ${failed.join(',') || 'none'} ${failed.length === 1 && failed[0] === target ? 'ok' : 'NOT ONLY ITS OWN'}`);
    }
  }
  if (!only || only === 'bookshelf') { res.bookshelf = await runMaps(PRODUCTS.bookshelf(opener(BS, p => BS_ROW(p).waitFor()))); res.rev.bookshelf = process.env.GW_BOOKSHELF_REV || ''; }
  if (!only || only === 'snowlands') { res.snowlands = await runMaps(PRODUCTS.snowlands(opener(SL, p => SL_ROW(p).waitFor()))); res.rev.snowlands = process.env.GW_SNOWLANDS_REV || ''; }
} finally { await browser.close(); }
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(res, null, 1)); writeDoc(res);
