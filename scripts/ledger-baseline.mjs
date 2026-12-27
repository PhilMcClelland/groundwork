// Ledger baseline (contract/ledger.md, LG-1..12; Phase 2 step 1): Snowlands' tables measured as they are on main,
// on its stub backend, before any Ledger part exists. The checks are lib/ledger-check.mjs; this file only says what to
// open and where the parts are on each page. Read-only on the product: nothing is edited, and the stub saves nothing.
//   Snowlands:  python3 scripts/ui-stub-backend.py --port 8021
//               cd frontend-react && SNOWLANDS_API_TARGET=http://localhost:8021 npm run dev -- --port 5197 --strictPort
//   then:       PLAYWRIGHT_CORE=<path to playwright-core> GW_SNOWLANDS_REV=<sha> \
//               node scripts/ledger-baseline.mjs [--only <page>]   → out/ledger-baseline.json, docs/ledger/baseline.md
//               node scripts/ledger-baseline.mjs --doc               (rewrites baseline.md from the json)
// Wrap browser runs: hardtimeout 900 node scripts/ledger-baseline.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as L from '../lib/ledger-check.mjs';

const GW = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const IDS = L.ledgerIds(fs.readFileSync(path.join(GW, 'contract', 'ledger.md'), 'utf8'));
const OUT = path.join(GW, 'out', 'ledger-baseline.json');
const DOC = path.join(GW, 'docs', 'ledger', 'baseline.md');
const SL = process.env.GW_SNOWLANDS_URL || 'http://localhost:5197';
const args = process.argv.slice(2), only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;

// ---- the pages and their maps ---------------------------------------------------------------------------------------
export const PAGES = [
  // on the Ledger since snowlands #1230 (round 20)
  { key: 'wishlist', name: 'Wishlist', path: '/', system: 'Groundwork Ledger (LedgerTable, TanStack + react-virtual)', where: 'shopping/ShoppingTable.tsx, ui/Ledger.tsx',
    map: { root: '[data-gw-part=ledger-grid][aria-label="Price comparison table"]', template: '[data-gw-part=ledger]', scroller: '[data-gw-part=ledger-scroller]',
      headRow: '[data-gw-part=ledger-head] > [data-gw-part=ledger-row]', head: ':scope > [data-gw-part=ledger-cell]',
      row: '[data-gw-part=ledger-body] [data-gw-part=ledger-row]', cell: ':scope > [data-gw-part=ledger-cell]', key: 'data-gw-key', truncate: '[data-gw-truncate], .truncate',
      frozenHead: '[data-gw-part=ledger-head] [data-gw-freeze]', frozenCell: '[data-gw-part=ledger-body] [data-gw-freeze]',
      rowHeight: { declared: [48, 66], from: 'use-table-virtualization.ts:5-7, set per row by getRowSize' }, virtualised: true, interactive: true, select: true,
      unavailable: '[data-gw-part=ledger-row][data-gw-state~=unavailable]', list: { text: 'Arcane Signet' } } },
  // Orders on the Ledger in content mode since snowlands #1232 (round 22). The items are a ledger-group under the order's
  // columns; the quantity is the value that repeats Items. A received order (dimmed row) opened too.
  { key: 'orders', name: 'Orders', path: '/orders', system: 'Groundwork Ledger, content mode (LedgerTable mode="content", not virtualised)', where: 'orders/OrdersPage.tsx, ui/Ledger.tsx',
    map: { root: '[data-gw-part=ledger-grid][aria-label="Orders"]', template: '[data-gw-part=ledger]',
      headRow: '[data-gw-part=ledger-head] > [data-gw-part=ledger-row]', head: ':scope > [data-gw-part=ledger-cell]',
      row: '[data-gw-part=ledger-body] > [data-gw-part=ledger-row]', cell: ':scope > [data-gw-part=ledger-cell]', key: 'data-gw-key', truncate: '[data-gw-truncate], .truncate',
      rowHeight: { token: '--gw-ledger-row-h', from: '--gw-ledger-row-height-default, ROW_HEIGHT 48 (round 22), a minimum in content mode' },
      expansion: '[data-gw-part=ledger-expansion]', open: '', interactive: true,
      unavailable: '[data-gw-part=ledger-row][data-gw-state~=unavailable]',
      repeats: [{ value: '[data-gw-part=ledger-group-row]:first-child .order-item-qty', header: 'Items' }], list: { text: '401games' } },
    extra: [['received order opened (row 3)', { which: 2 }]] },
  // Community and Suggestions on the Ledger since snowlands #1233 (round 23). Community: template mode, every row in
  // flow in its own scroll box, collapse="sm" (Groundwork's list layout under 30rem), read-only rows. Suggestions:
  // content mode, rows at least 48 px and taller when a suggestion needs a second line, and a head that scrolls away
  // with the page (Phil: "Wrap in full, head scrolls"). No scroller in either map: the checks find the box that scrolls
  // (Community's own box; for Suggestions, the page).
  { key: 'community', name: 'Community', path: '/community', system: 'Groundwork Ledger (LedgerTable, not virtualised, own scroll box, collapse="sm")', where: 'CommunityWishlistPage.tsx, ui/Ledger.tsx',
    map: { root: '[data-gw-part=ledger-grid][aria-label="Community wishlists"]', template: '[data-gw-part=ledger]',
      headRow: '[data-gw-part=ledger-head] > [data-gw-part=ledger-row]', head: ':scope > [data-gw-part=ledger-cell]',
      row: '[data-gw-part=ledger-body] > [data-gw-part=ledger-row]', cell: ':scope > [data-gw-part=ledger-cell]', key: 'data-gw-key', truncate: '[data-gw-truncate], .truncate',
      rowHeight: { token: '--gw-ledger-row-h', from: '--gw-ledger-row-height-default, ROW_HEIGHT 48' }, list: { text: 'Rhystic Study' } } },
  { key: 'suggestions', name: 'Suggestions', path: '/community/suggestions', system: 'Groundwork Ledger, content mode (LedgerTable mode="content", not virtualised)', where: 'SuggestionBox.tsx, ui/Ledger.tsx',
    map: { root: '[data-gw-part=ledger-grid][aria-label="Suggestions"]', template: '[data-gw-part=ledger]',
      headRow: '[data-gw-part=ledger-head] > [data-gw-part=ledger-row]', head: ':scope > [data-gw-part=ledger-cell]',
      row: '[data-gw-part=ledger-body] > [data-gw-part=ledger-row]', cell: ':scope > [data-gw-part=ledger-cell]', key: 'data-gw-key', truncate: '[data-gw-truncate], .truncate',
      rowHeight: { token: '--gw-ledger-row-h', from: '--gw-ledger-row-height-default, ROW_HEIGHT 48, a minimum in content mode' }, list: { text: 'Import from Archidekt' } } },
  { key: 'collection', name: 'Collection (desktop)', path: '/collection', system: 'DataTable, virtualised, no freeze or selection', where: 'collection/CollectionTable.tsx:49',
    // On the Ledger since snowlands #1228 (round 18): Groundwork's parts, not the DataTable markup
    map: { root: '[data-gw-part=ledger-grid][aria-label="Collection table"]', template: '[data-gw-part=ledger]', scroller: '[data-gw-part=ledger-scroller]',
      headRow: '[data-gw-part=ledger-head] > [data-gw-part=ledger-row]', head: ':scope > [data-gw-part=ledger-cell]',
      row: '[data-gw-part=ledger-body] [data-gw-part=ledger-row]', cell: ':scope > [data-gw-part=ledger-cell]', key: 'data-gw-key', truncate: '[data-gw-truncate], .truncate',
      rowHeight: { token: '--gw-ledger-row-h', from: '--gw-ledger-row-height-default, set from ROW_HEIGHT (use-table-virtualization.ts:5, 48)' }, virtualised: true, list: { text: 'Arcane Signet' },
      // rows open in place to their printing's store prices (snowlands gw/collection-expand, round 19)
      expansion: '[data-gw-part=ledger-expansion]', open: '', interactive: true } },
  // Bargains and JJ's Singles on the Ledger since snowlands #1231 (round 21). Every row is drawn in flow (LedgerTable
  // virtualized={false}) at the Ledger's 48 px. No scroller in the map: the checks find the box that scrolls (each page's
  // own box, which keeps the head in view).
  { key: 'bargains', name: 'Bargains', path: '/bargains', system: 'Groundwork Ledger (LedgerTable, TanStack, not virtualised)', where: 'BargainHunterPage.tsx, ui/Ledger.tsx',
    map: { root: '[data-gw-part=ledger-grid][aria-label="Price comparison table"]', template: '[data-gw-part=ledger]',
      headRow: '[data-gw-part=ledger-head] > [data-gw-part=ledger-row]', head: ':scope > [data-gw-part=ledger-cell]',
      row: '[data-gw-part=ledger-body] [data-gw-part=ledger-row]', cell: ':scope > [data-gw-part=ledger-cell]', key: 'data-gw-key', truncate: '[data-gw-truncate], .truncate',
      frozenHead: '[data-gw-part=ledger-head] [data-gw-freeze]', frozenCell: '[data-gw-part=ledger-body] [data-gw-freeze]',
      rowHeight: { token: '--gw-ledger-row-h', from: '--gw-ledger-row-height-default, set from ROW_HEIGHT (use-table-virtualization.ts:5, 48)' },
      interactive: true, select: true, list: { text: 'Fierce Guardianship' } } },
  { key: 'jj', name: "JJ's Singles", path: '/jj-inventory', system: 'Groundwork Ledger (LedgerTable, TanStack, not virtualised, sorted by the server)', where: 'JJInventoryPage.tsx, ui/Ledger.tsx',
    map: { root: '[data-gw-part=ledger-grid][aria-label="JJ inventory table"]', template: '[data-gw-part=ledger]',
      headRow: '[data-gw-part=ledger-head] > [data-gw-part=ledger-row]', head: ':scope > [data-gw-part=ledger-cell]',
      row: '[data-gw-part=ledger-body] [data-gw-part=ledger-row]', cell: ':scope > [data-gw-part=ledger-cell]', key: 'data-gw-key', truncate: '[data-gw-truncate], .truncate',
      rowHeight: { token: '--gw-ledger-row-h', from: '--gw-ledger-row-height-default, set from ROW_HEIGHT (use-table-virtualization.ts:5, 48)' },
      list: { text: 'Fierce Guardianship' } } },
];

// ---- the last Mantine tables, on the Ledger since snowlands #1235 (round 25) --------------------------------------------
// Admin panels, dialogs, and the demo. Most are behind a click, so `prepare` opens them before every check. Every row is
// at least the Ledger's 48 px (Phil, round 25: "r25-height: 48px"); content mode makes that a minimum.
const FROZEN = { frozenHead: '[data-gw-part=ledger-head] [data-gw-freeze]', frozenCell: '[data-gw-part=ledger-body] [data-gw-freeze]' };
const ledgerMap = (label, extra = {}) => ({ root: `[data-gw-part=ledger-grid][aria-label="${label}"]`, template: `[data-gw-part=ledger]:has(> [data-gw-part=ledger-scroller] > [aria-label="${label}"])`,
  headRow: '[data-gw-part=ledger-head] > [data-gw-part=ledger-row]', head: ':scope > [data-gw-part=ledger-cell]',
  row: '[data-gw-part=ledger-body] > [data-gw-part=ledger-row]', cell: ':scope > [data-gw-part=ledger-cell]', key: 'data-gw-key', truncate: '[data-gw-truncate], .truncate',
  rowHeight: { token: '--gw-ledger-row-h', from: 'LedgerTable rowHeight, ROW_HEIGHT 48 (round 25), a minimum in content mode' }, ...extra });
const step = fn => async page => { await fn(page); await page.waitForTimeout(400); };
const openDashPanel = text => step(async page => { await page.getByText(text).first().click(); });
async function openSim(page) { await page.locator('button[aria-haspopup=dialog]', { hasText: 'sim:' }).last().click(); await page.getByRole('dialog').waitFor(); }
async function openCompare(page, tab) {
  const direct = page.getByRole('button', { name: /^Compare$/ }).first();
  if (await direct.isVisible()) await direct.click();
  else { await page.getByRole('button', { name: 'More actions' }).click(); await page.getByRole('menuitem', { name: /^Compare$/ }).click(); }
  const boxes = page.locator('label[data-gw-part=choice]', { hasText: 'Select' });
  for (const i of [0, 1, 2]) await boxes.nth(i).click();
  await page.getByRole('button', { name: /^Compare/ }).last().click();
  await page.getByRole('dialog').waitFor();
  await page.getByRole('tab', { name: tab }).click();
}
const R25 = [
  // [key, name, path, open steps, the Ledger's aria-label, source, Ledger map extras, a row's text for the list layout]
  ['proxies-list', "Proxies' projects", '/proxies', null, 'Proxy projects', 'proxies/ProxiesListPage.tsx', {}, 'Tokens'],
  ['dash-users', 'Dashboard: users', '/dashboard', openDashPanel(/^\d+ users?$/), 'Users', 'dashboard/panels/UsersPanel.tsx', FROZEN],
  ['dash-tracked', 'Dashboard: tracked cards', '/dashboard', openDashPanel('Tracked Cards'), 'Tracked cards', 'dashboard/panels/TrackedCardsPanel.tsx', FROZEN],
  ['dash-perf', 'Dashboard: 7-day trend', '/dashboard', openDashPanel('Frontend Performance'), '7-day trend (page load)', 'dashboard/panels/PerfMetricsPanel.tsx', FROZEN],
  ['email-log', 'Orders: admin email log', '/orders', step(page => page.getByText('Email Ingest Log (Admin)').click()), 'Email ingest log', 'orders/AdminEmailLog.tsx', FROZEN],
  ['sim-suggestions', 'Decks: sim suggestions', '/decks', step(openSim), 'Sim suggestions', 'decks/SimAnalysis.tsx', FROZEN],
  ['sim-swaps', 'Decks: sim swaps', '/decks', step(async page => { await openSim(page); await page.getByRole('button', { name: 'Review swaps' }).click(); }), 'Open sim suggestions', 'decks/SimSwapsModal.tsx',
    { ...FROZEN, unavailable: '[data-gw-part=ledger-row][data-gw-state~=unavailable]' }],
  ['compare-collection', 'Decks: collection check', '/decks', step(page => openCompare(page, /Collection Check/)), 'Cards missing from collection', 'decks/ComparisonModal.tsx', FROZEN],
  ['compare-common', 'Decks: cards in common', '/decks', step(page => openCompare(page, /Cards in Common/)), 'Cards shared between decks', 'decks/ComparisonModal.tsx', FROZEN],
  ['compare-unique', 'Decks: unique cards', '/decks', step(page => openCompare(page, /Unique Cards/)), 'Cards unique to each deck', 'decks/ComparisonModal.tsx', FROZEN],
  ['ui-elements', 'UI Elements: table demo', '/ui-elements', null, 'Table demo', 'UIElementsPage.tsx', { interactive: true, select: true }],
];
for (const [key, name, path, prepare, label, src, extra, list] of R25)
  PAGES.push({ key, name, path, system: 'Groundwork Ledger (LedgerTable, not virtualised)', where: `${src}, ui/Ledger.tsx`, ...(prepare ? { prepare } : {}),
    map: ledgerMap(label, list ? { ...extra, list: { text: list } } : extra) });

// Draft (snowlands gw/store-grid, round 28): the dashboard's store grid on the Ledger, template mode, collapse="md", its
// own box (45vh) with a sticky head. prepare shows the healthy stores, so the box has something to scroll; the shared
// bucket is the row that opens (its button), its stores a ledger-group on the open ground. Runs only with --only.
PAGES.push({ key: 'dash-stores', name: 'Dashboard: store grid', path: '/dashboard', system: 'Groundwork Ledger (LedgerTable, not virtualised)', where: 'dashboard/panels/StoreGrid.tsx, ui/Ledger.tsx',
  draft: true, prepare: step(async page => {
    await page.getByRole('button', { name: /^Show \d+ healthy stores?$/ }).click();
  }),
  map: ledgerMap('Stores', { list: { text: 'Face to Face Games' }, expansion: '[data-gw-part=ledger-expansion]', open: 'button[aria-expanded]' }) });

if (args.includes('--doc')) { writeDoc(JSON.parse(fs.readFileSync(OUT, 'utf8'))); process.exit(0); }

if (!process.env.PLAYWRIGHT_CORE) { console.error('set PLAYWRIGHT_CORE to a playwright-core install'); process.exit(2); }
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE);
const engines = {
  chromium: await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] }),
  firefox: await pw.firefox.launch({ headless: true }),
  webkit: await pw.webkit.launch({ headless: true }),
};
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
const rows = prev && only ? prev.rows.filter(r => r.page !== only) : [];
const errors = prev && only ? (prev.errors || []).filter(e => !e.startsWith(`${only} `)) : [];
const rec = (pg, instance, res) => { for (const [id, [result, note]] of Object.entries(res)) { if (!IDS[id]) throw new Error(`unknown outcome ${id}`); rows.push({ page: pg.key, instance, outcome: id, result, note }); } };

async function fresh(engine, pg, opts = {}) {
  const ctx = await engines[engine].newContext({ viewport: { width: 1280, height: 800 }, ...opts });
  const page = await ctx.newPage(); page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(`${pg.key} ${engine}: ${e.message.slice(0, 160)}`));
  page.on('dialog', d => d.dismiss().catch(() => {}));
  await page.goto(SL + pg.path, { waitUntil: 'load', timeout: 30000 });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  // a table behind a click (a collapsed panel, a dialog): the page's own steps to show it, run before every check
  if (pg.prepare) await pg.prepare(page).catch(e => errors.push(`${pg.key} prepare: ${e.message.split('\n')[0].slice(0, 160)}`));
  await page.locator(pg.map.root).first().waitFor({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1200);
  return { ctx, page };
}
const guard = async (pg, instance, ids, fn) => { try { rec(pg, instance, await fn()); } catch (e) { errors.push(`${pg.key} ${ids}: ${e.message.split('\n')[0].slice(0, 200)}`); rec(pg, instance, Object.fromEntries(ids.map(id => [id, ['fail', `check errored: ${e.message.split('\n')[0].slice(0, 160)}`]]))); } };

for (const pg of PAGES) {
  if (only && pg.key !== only) continue;
  if (pg.draft && only !== pg.key) continue;
  const t0 = Date.now(); const m = pg.map; const inst = pg.name;
  // LG-1 in each engine
  for (const engine of Object.keys(engines)) {
    await guard(pg, `${inst}, ${engine}`, ['LG-1'], async () => {
      const { ctx, page } = await fresh(engine, pg);
      try {
        if (engine === 'chromium') return { 'LG-1': L.summarizeSemantics('chromium', await L.semanticsChrome(page, await ctx.newCDPSession(page), m), inst) };
        return { 'LG-1': L.summarizeSemantics(engine, await L.semanticsMapped(page, m), inst) };
      } finally { await ctx.close(); }
    });
  }
  // the rest in Chrome, a fresh page per check (checks scroll, click, and hover)
  const one = (id, fn, opts) => guard(pg, inst, [id], async () => { const { ctx, page } = await fresh('chromium', pg, opts); try { return await fn(page); } finally { await ctx.close(); } });
  await one('LG-2', p => L.checkPairing(p, m));
  await one('LG-3', p => L.checkExpansion(p, m));
  for (const [label, o] of pg.extra || []) await guard(pg, `${inst}, ${label}`, ['LG-3'], async () => { const { ctx, page } = await fresh('chromium', pg); try { return await L.checkExpansion(page, m, o); } finally { await ctx.close(); } });
  await one('LG-4', p => L.checkClipping(p, m));
  await one('LG-5', p => L.checkRowHeight(p, m));
  await one('LG-6', p => L.checkFreeze(p, m));
  await one('LG-7', p => L.checkStickyHead(p, m));
  await one('LG-8', p => L.checkRowKeyboard(p, m));
  await one('LG-9', p => L.checkStates(p, m));
  rec(pg, inst, L.lightDom(inst));
  await one('LG-11', p => L.checkNarrow(p, m), { viewport: { width: 360, height: 780 } });
  await guard(pg, inst, ['LG-12'], async () => {
    const a = await fresh('chromium', pg); const n = await L.measureMotion(a.page, m); await a.ctx.close();
    const b = await fresh('chromium', pg, { reducedMotion: 'reduce' }); const r = await L.measureMotion(b.page, m); await b.ctx.close();
    return L.summarizeMotion(n, r);
  });
  console.log(`${pg.key}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
for (const b of Object.values(engines)) await b.close();

const out = { when: new Date().toISOString(), product: 'snowlands', rev: process.env.GW_SNOWLANDS_REV || 'unknown', backend: 'scripts/ui-stub-backend.py (stub data)', engines: { chromium: 'Chrome (channel chrome)', firefox: 'Playwright Firefox', webkit: 'Playwright WebKit' }, pages: PAGES.map(({ key, name, path, system, where }) => ({ key, name, path, system, where })), rows, errors };
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(`wrote out/ledger-baseline.json: ${rows.filter(r => r.result === 'pass').length} pass, ${rows.filter(r => r.result === 'fail').length} fail, ${rows.filter(r => r.result === 'n/a').length} n/a; ${errors.length} errors`);
writeDoc(out);

function writeDoc(o) {
  const ids = Object.keys(IDS);
  const cell = (k, id) => { const rs = o.rows.filter(r => r.page === k && r.outcome === id); if (!rs.length) return 'not run'; const g = rs.filter(r => r.result !== 'n/a'); return g.some(r => r.result === 'fail') ? '**fail**' : g.some(r => r.result === 'pass') ? (g.length < rs.length ? 'pass (Chrome; Firefox, WebKit n/a)' : 'pass') : 'n/a'; };
  const esc = s => String(s).replace(/\|/g, '\\|');
  // everything above the marker is written by hand and kept
  const head = fs.existsSync(DOC) ? fs.readFileSync(DOC, 'utf8').split('<!-- generated -->')[0].trimEnd() : '';
  const L2 = [head || '# Ledger baseline: Snowlands on main', '', '<!-- generated -->', '',
    `Generated by \`node scripts/ledger-baseline.mjs\` (checks in \`lib/ledger-check.mjs\`) on ${o.when.slice(0, 16).replace('T', ' ')} UTC, Snowlands ${o.rev}, ${o.backend}. Chrome at 1280×800 unless a note says otherwise.`, '',
    `| Outcome | ${o.pages.map(p => p.name).join(' | ')} |`, `|---|${o.pages.map(() => '---').join('|')}|`,
    ...ids.map(id => `| ${id} ${IDS[id].title} | ${o.pages.map(p => cell(p.key, id)).join(' | ')} |`), '',
    ...o.pages.flatMap(p => [`### ${p.name} (\`${p.path}\`): ${p.system}`, '', `Source: \`${p.where}\`.`, '', '| Outcome | Instance | Result | Measured |', '|---|---|---|---|',
      ...o.rows.filter(r => r.page === p.key).sort((a, b) => ids.indexOf(a.outcome) - ids.indexOf(b.outcome)).map(r => `| ${r.outcome} | ${esc(r.instance)} | ${r.result === 'fail' ? '**fail**' : r.result} | ${esc(r.note)} |`), '']),
    ...(o.errors.length ? ['### Errors seen during the run', '', ...o.errors.map(e => `- ${esc(e)}`), ''] : [])];
  fs.mkdirSync(path.dirname(DOC), { recursive: true });
  fs.writeFileSync(DOC, L2.join('\n'));
  console.log('wrote docs/ledger/baseline.md');
}
