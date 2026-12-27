// The Ledger on its own fixture pages (contract/ledger.md LG-1..12; fixtures/ledger/), measured with the same checks
// the Snowlands baseline uses (lib/ledger-check.mjs). Part of the component runner: scripts/conformance-components.mjs
// runs it after the element pages (or alone with --only ledger, --only ledger-<page>, --only ledger-negatives) and
// writes the Ledger section of docs/components/conformance.md from out/components/ledger.json.
//   node scripts/fixture-server.mjs 8882 &   node scripts/build-fixtures.mjs   then
//   ~/.claude/hooks/hardtimeout 900 node scripts/conformance-components.mjs --only ledger
import fs from 'node:fs';
import path from 'node:path';
import * as L from '../lib/ledger-check.mjs';

export const LEDGER_OUT = 'ledger.json';
// where the parts are, for every fixture (Groundwork's parts are the same on every page)
const PARTS = (scope = '') => ({
  root: `${scope} [data-gw-part=ledger-grid]`.trim(), template: scope ? `${scope}[data-gw-part=ledger], ${scope} [data-gw-part=ledger]` : '[data-gw-part=ledger]',
  scroller: `${scope} [data-gw-part=ledger-scroller]`.trim(),
  headRow: '[data-gw-part=ledger-head] > [data-gw-part=ledger-row]', head: ':scope > [data-gw-part=ledger-cell]',
  row: '[data-gw-part=ledger-body] [data-gw-part=ledger-row]', cell: ':scope > [data-gw-part=ledger-cell]', key: 'data-gw-key', truncate: '[data-gw-truncate]',
});
const WIDE = '[open] 40px [name] 268px [tags] 140px [best] 110px [a] 120px [b] minmax(120px, 1fr) [end]';
// the wishlist-shaped fixtures: two frozen columns, an open control, selection by click, unavailable rows
const PRICES = scope => ({ ...PARTS(scope), frozenHead: '[data-gw-part=ledger-head] [data-gw-freeze]', frozenCell: '[data-gw-part=ledger-body] [data-gw-freeze]', expansion: '[data-gw-part=ledger-expansion]', open: 'button.open-btn', interactive: true, select: true, unavailable: '[data-gw-state~=unavailable]', repeats: [{ value: '[data-gw-part=ledger-group-row]:first-child .g-price', header: 'Best' }], rowHeight: { token: '--gw-ledger-row-h', from: '--gw-ledger-row-height-default (2.5rem)' }, app: true, wideTemplate: WIDE });

export const LEDGER_PAGES = [
  { key: 'plain', file: 'plain.html', about: 'template mode, div markup, 40 rows, two frozen columns, one open row, row keyboard', map: PRICES(''), engines: true },
  { key: 'virtual-react', file: 'virtual-react.html', about: 'React 19 + TanStack Virtual (@tanstack/react-virtual), 10,000 rows, absolute rows, an open row measured, strict CSP', map: { ...PRICES(''), virtualised: true, sample: 6 }, engines: true },
  { key: 'virtual-svelte', file: 'virtual-svelte.html', about: 'Svelte 5 + TanStack Virtual (@tanstack/virtual-core), 10,000 rows, absolute rows, an open row measured, strict CSP', map: { ...PRICES(''), virtualised: true, sample: 6 }, engines: true },
  { key: 'subgrid', file: 'subgrid.html', about: '`<table>` markup in content mode (subgrid): orders with items under the parent\'s columns', map: { ...PARTS('#orders'), frozenHead: '[data-gw-part=ledger-head] [data-gw-freeze]', frozenCell: '[data-gw-part=ledger-body] [data-gw-freeze]', expansion: '[data-gw-part=ledger-expansion]', open: 'button.open-btn', interactive: true, app: true, wideTemplate: '[open] 64px [store] auto [date] auto [status] auto [items] minmax(7rem, auto) [qty] auto [total] auto [end]', unavailable: '[data-gw-state~=unavailable]', repeats: [{ value: '[data-gw-part=ledger-group-row]:first-child .i-qty', header: 'Qty' }, { value: '[data-gw-part=ledger-group-row]:first-child .i-price', header: 'Total' }], list: null }, engines: true, abspos: true },
  { key: 'collapse', file: 'collapse.html', about: 'a small read-only admin table, data-gw-collapse="md": a grid at 1280, a list at 360 with one open row', map: { ...PARTS('#admin'), expansion: '[data-gw-part=ledger-expansion]', open: 'button.more' } },
  { key: 'collapse-content', file: 'collapse.html?mode=content', about: 'the same admin table in content mode (subgrid), data-gw-collapse="md": a grid at 1280, a list at 360 with one open row', map: { ...PARTS('#admin'), expansion: '[data-gw-part=ledger-expansion]', open: 'button.more' } },
  { key: 'collapse-sm', file: 'collapse.html?collapse=sm', about: 'the same admin table, data-gw-collapse="sm" (the 30rem query): a grid at 1280, a list at 360', map: { ...PARTS('#admin'), expansion: '[data-gw-part=ledger-expansion]', open: 'button.more' } },
  { key: 'collapse-layout', file: 'collapse.html?layout=list', about: 'the same admin table, data-gw-layout="list" set by the page below a 30rem viewport: a grid at 1280, a list at 360', map: { ...PARTS('#admin'), expansion: '[data-gw-part=ledger-expansion]', open: 'button.more' } },
  // no scroller in the map: the list has no scroll box of its own, so the checks find the page
  { key: 'short', file: 'short.html', about: 'a short read-only list in content mode, data-gw-head="static" (its head scrolls with the page by design), one row taller than the declared 48 px (a minimum in content mode), data-gw-collapse="sm"', map: { ...PARTS('#short'), scroller: undefined, rowHeight: { token: '--gw-ledger-row-h', from: '--gw-ledger-row-height-default, a minimum in content mode' } } },
  // a frozen column in content mode with rows at fractional heights (modelled on Snowlands' deck comparison)
  { key: 'divider', file: 'divider.html', about: 'content mode, a frozen first column, rows whose wrapped text gives them fractional heights, a box half a pixel down, a sideways scroll: each frozen body cell\'s ground starts 1 px below its row\'s top edge, so no hairline stops at the frozen column', map: { ...PARTS('#divider'), frozenHead: '[data-gw-part=ledger-head] [data-gw-freeze]', frozenCell: '[data-gw-part=ledger-body] [data-gw-freeze]', rowHeight: { token: '--gw-ledger-row-h', from: '--gw-ledger-row-height-default, a minimum in content mode' }, list: null } },
  ...['plain', 'dark', 'paper'].map(t => ({ key: `themes-${t}`, file: 'themes.html', about: `themes page: the ${t === 'plain' ? 'unthemed defaults (system colours)' : `${t} binding`}`, map: { ...PRICES(`#theme-${t}`), app: false, wideTemplate: null } })),
];
// negative controls: the plain fixture with one fault each (fixtures/ledger/fixture.css, plain.js); each must fail
// exactly its own outcome, and the faults that break a documented rule must make the controller warn
export const NEGATIVES = [
  ['shift3', 'LG-2', 'a header cell shifted 3 px'],
  ['clip', 'LG-4', 'a price clipped in a 24 px box, not marked to truncate'],
  ['abbrspan', 'LG-4', 'an abbreviated name whose spelled-out title is on a <span>, not an <abbr>'],
  ['transparent', 'LG-6', 'frozen cells with a transparent fill'],
  ['noroles', 'LG-1', 'div markup with no roles'],
  ['indent', 'LG-3', 'the expansion on a hand-set 52 px indent instead of a grid line'],
  ['forcedfill', 'LG-9', 'selection shown by its fill alone in forced colours (the mark removed)'],
  ['bare1fr', 'LG-2', 'a bare 1fr track in template mode and one long cell', 'definite size'],
  ['noncontig', 'LG-6', 'frozen columns 1 and 3 with an unfrozen column between', 'contiguous prefix'],
  ['hidegap', 'LG-11', 'the list layout: cells marked data-gw-collapse="hide" put back in flow with their padding, on the collapse page', null, 'collapse'],
  ['noinset', 'LG-6', 'content mode: frozen body cells start at their row\'s top edge (no 1 px inset), on the divider page', null, 'divider'],
];

export async function runLedgerFixtures({ pw, chromium, BASE, OUT, IDS, only }) {
  const LG = BASE.replace(/components\/?$/, 'ledger/');
  const want = k => !only || only === 'ledger' || only === `ledger-${k}`;
  const prevPath = path.join(OUT, LEDGER_OUT);
  const prev = fs.existsSync(prevPath) ? JSON.parse(fs.readFileSync(prevPath, 'utf8')) : null;
  const keepPages = only && only !== 'ledger' ? (prev?.pages || []) : [];
  const runPages = LEDGER_PAGES.filter(p => want(p.key));
  const rows = prev && only && only !== 'ledger' ? prev.rows.filter(r => !runPages.some(p => p.key === r.page) && !(only === 'ledger-negatives' && r.page.startsWith('negative-'))) : [];
  const warnings = prev && only && only !== 'ledger' ? (prev.warnings || []).filter(w => !runPages.some(p => p.key === w.page)) : [];
  const errors = [];
  let negatives = prev && only && only !== 'ledger' && only !== 'ledger-negatives' ? prev.negatives || [] : [];
  const others = {};
  const rec = (page, instance, res) => { for (const [id, [result, note]] of Object.entries(res)) { if (!IDS[id]) throw new Error(`unknown outcome ${id}`); rows.push({ page, component: 'ledger', instance, outcome: id, result, note }); } };
  const engine = async name => others[name] ||= name === 'chromium' ? chromium : await pw[name].launch({ headless: true });
  async function fresh(name, url, opts = {}) {
    const ctx = await (await engine(name)).newContext({ viewport: { width: 1280, height: 800 }, ...opts });
    await ctx.addInitScript(L.LEDGER_SPY);
    await ctx.addInitScript(() => { window.__csp = []; addEventListener('securitypolicyviolation', e => window.__csp.push(`${e.violatedDirective} ${e.blockedURI || ''}`)); });
    const page = await ctx.newPage(); page.setDefaultTimeout(10000);
    const seen = { warn: [], err: [] };
    page.on('console', m => { if (m.type() === 'warning' && /groundwork ledger/.test(m.text())) seen.warn.push(m.text()); else if (m.type() === 'error') seen.err.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => seen.err.push(`pageerror: ${e.message.slice(0, 200)}`));
    const r = await page.goto(url, { waitUntil: 'load' }); if (!r || !r.ok()) throw new Error(`${url}: HTTP ${r && r.status()}`);
    await page.waitForFunction(() => !!window.__lgReady || !!window.__lgCtl, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(400);
    return { ctx, page, seen };
  }
  // one check on a fresh page; console errors and CSP violations become run errors, ledger warnings are kept
  const run = async (key, url, name, fn, opts) => {
    const { ctx, page, seen } = await fresh(name, url, opts);
    try { return await fn(page, ctx); } finally {
      const csp = await page.evaluate(() => window.__csp || []).catch(() => []);
      for (const e of [...seen.err, ...csp.map(c => `CSP: ${c}`)]) if (!errors.includes(`${key}: ${e}`)) errors.push(`${key}: ${e}`);
      for (const w of seen.warn) if (!warnings.some(x => x.page === key && x.text === w)) warnings.push({ page: key, text: w });
      await ctx.close();
    }
  };
  const guard = async (key, instance, ids, fn) => { try { rec(key, instance, await fn()); } catch (e) { errors.push(`${key} ${ids}: ${e.message.split('\n')[0].slice(0, 200)}`); rec(key, instance, Object.fromEntries(ids.map(id => [id, ['fail', `check errored: ${e.message.split('\n')[0].slice(0, 160)}`]]))); } };

  async function battery(key, url, m, label, { engines = false, skip = [] } = {}) {
    const has = id => !skip.includes(id);
    for (const name of engines ? ['chromium', 'firefox', 'webkit'] : ['chromium']) {
      await guard(key, `${label}, ${name}`, ['LG-1'], () => run(key, url, name, async (page, ctx) => name === 'chromium' ? { 'LG-1': L.summarizeSemantics('chromium', await L.semanticsChrome(page, await ctx.newCDPSession(page), m), label) } : { 'LG-1': L.summarizeSemantics(name, await L.semanticsMapped(page, m), label) }));
      // the layout outcomes in Firefox and WebKit too (sticky, subgrid, and the template differ by engine)
      if (name !== 'chromium') for (const [id, fn] of [['LG-2', L.checkPairing], ['LG-3', L.checkExpansion], ['LG-6', L.checkFreeze]]) await guard(key, `${label}, ${name}`, [id], () => run(key, url, name, p => fn(p, m)));
    }
    const one = (id, fn, opts) => has(id) ? guard(key, label, [id], () => run(key, url, 'chromium', p => fn(p, m), opts)) : null;
    await one('LG-2', L.checkPairing); await one('LG-3', L.checkExpansion); await one('LG-4', L.checkClipping); await one('LG-5', L.checkRowHeight);
    await one('LG-6', L.checkFreeze); await one('LG-7', L.checkStickyHead); await one('LG-8', L.checkRowKeyboard); await one('LG-9', L.checkStates);
    await one('LG-10', L.checkLightDom);
    await one('LG-11', L.checkNarrow, { viewport: { width: 360, height: 780 } });
    if (has('LG-12')) await guard(key, label, ['LG-12'], async () => { const n = await run(key, url, 'chromium', p => L.measureMotion(p, m)); const r = await run(key, url, 'chromium', p => L.measureMotion(p, m), { reducedMotion: 'reduce' }); return L.summarizeMotion(n, r); });
  }

  for (const pg of runPages) {
    const t0 = Date.now(); const url = LG + pg.file;
    await battery(pg.key, url, pg.map, pg.key, { engines: pg.engines });
    // the abspos-subgrid case: an absolutely positioned row with subgrid columns (not graded: an abspos box isn't a grid
    // item, so it isn't expected to take the parent's tracks)
    if (pg.abspos) for (const name of ['chromium', 'firefox', 'webkit']) await guard(pg.key, `abspos subgrid row, ${name} (measured, not graded)`, ['LG-2'], () => run(pg.key, url, name, async page => {
      const r = await page.evaluate(() => { const h = [...document.querySelectorAll('#abspos [data-gw-part=ledger-head] [data-gw-part=ledger-cell]')].map(c => c.getBoundingClientRect()); const a = [...document.querySelectorAll('#abspos .abs-row > [data-gw-part=ledger-cell]')].map(c => c.getBoundingClientRect()); const f = [...document.querySelectorAll('#abspos .flow-row > [data-gw-part=ledger-cell]')].map(c => c.getBoundingClientRect()); const d = xs => Math.max(...xs.map((c, i) => h[i] ? Math.max(Math.abs(c.left - h[i].left), Math.abs(c.right - h[i].right)) : Infinity)); return { abs: +d(a).toFixed(1), flow: +d(f).toFixed(1), cols: getComputedStyle(document.querySelector('#abspos .abs-row')).gridTemplateColumns }; });
      return { 'LG-2': ['n/a', `an in-flow subgrid row pairs with the head within ${r.flow} px; an absolutely positioned subgrid row is off by up to ${r.abs} px (its columns compute to "${r.cols.slice(0, 60)}"): an abspos box isn't a grid item, so subgrid falls back. That is why template mode, not content mode, is the one for virtualised bodies`] };
    }));
    console.log(`ledger ${pg.key}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }

  if (!only || only === 'ledger' || only === 'ledger-negatives') {
    negatives = [];
    const plain = LEDGER_PAGES[0];
    for (const [fault, expect, about, warnWord, on = 'plain'] of NEGATIVES) {
      const key = `negative-${fault}`, t0 = Date.now(); const base = LEDGER_PAGES.find(p => p.key === on);
      await battery(key, `${LG}${base.file}?fault=${fault}`, base.map, `${on} + ${fault}`, { skip: ['LG-12'] });
      const mine = rows.filter(r => r.page === key);
      const failed = [...new Set(mine.filter(r => r.result === 'fail').map(r => r.outcome))];
      const warned = warnings.filter(w => w.page === key).map(w => w.text);
      const warnOk = warnWord ? warned.some(w => w.includes(warnWord)) : !warned.length;
      negatives.push({ fault, expect, about, failed, warned: warned.map(w => w.slice(0, 160)), ok: failed.length === 1 && failed[0] === expect && warnOk, note: mine.find(r => r.outcome === expect)?.note || '' });
      console.log(`ledger negative ${fault}: fails ${failed.join(', ') || 'nothing'} (expected ${expect})${warnWord ? `; warned: ${warnOk}` : warned.length ? `; unexpected warnings: ${warned.length}` : ''} — ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
  }
  for (const [n, b] of Object.entries(others)) if (n !== 'chromium') await b.close();
  const pages = [...keepPages.filter(p => !runPages.some(q => q.key === p.key)), ...runPages.map(({ key, file, about }) => ({ key, url: LG + file, about }))].sort((a, b) => LEDGER_PAGES.findIndex(p => p.key === a.key) - LEDGER_PAGES.findIndex(p => p.key === b.key));
  const out = { when: new Date().toISOString(), pages, rows, warnings, negatives, errors };
  fs.writeFileSync(prevPath, JSON.stringify(out, null, 1));
  const n = r => rows.filter(x => !x.page.startsWith('negative-') && x.result === r).length;
  console.log(`ledger: ${n('pass')} pass, ${n('fail')} fail, ${n('n/a')} n/a on ${pages.length} pages; negatives ${negatives.filter(x => x.ok).length}/${negatives.length} fail only their own outcome; ${errors.length} errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
  for (const r of rows.filter(x => !x.page.startsWith('negative-') && x.result === 'fail')) console.log(`   FAIL ${r.outcome} ${r.instance}: ${r.note.slice(0, 260)}`);
}

// the Ledger section of docs/components/conformance.md
export function ledgerDoc(OUT, IDS) {
  const p = path.join(OUT, LEDGER_OUT); if (!fs.existsSync(p)) return ['## The Ledger (fixtures/ledger/)', '', 'Not run.', ''];
  const o = JSON.parse(fs.readFileSync(p, 'utf8'));
  const esc = s => String(s).replace(/\|/g, '\\|');
  const ids = Object.keys(IDS).filter(id => id.startsWith('LG-'));
  const cell = (k, id) => { const rs = o.rows.filter(r => r.page === k && r.outcome === id && !/not graded/.test(r.instance)); if (!rs.length) return 'not run'; const g = rs.filter(r => r.result !== 'n/a'); if (g.some(r => r.result === 'fail')) return '**fail**'; if (!g.length) return 'n/a'; return id === 'LG-1' ? 'pass (Chrome; Firefox, WebKit not checked)' : 'pass'; };   // LG-1 is never a pass in Firefox or WebKit, run there or not
  return ['## The Ledger (fixtures/ledger/)', '',
    `Generated from \`out/components/ledger.json\` (${o.when.slice(0, 16).replace('T', ' ')} UTC) by \`scripts/ledger-components.mjs\`, with the checks the Snowlands baseline uses (\`lib/ledger-check.mjs\`). Chrome at 1280×800 unless a row says otherwise. LG-1 in Firefox and WebKit is **not checked**: Playwright can't read those engines' own accessibility trees, and its role mapping ignores CSS \`display\`, so it could only report a false pass; their DOM-mapped counts are in the notes. LG-2, LG-3, and LG-6 also run in Firefox and WebKit on the pages marked so.`, '',
    '| Page | What it is |', '|---|---|', ...o.pages.map(pg => `| ${pg.key} | ${esc(pg.about)} |`), '',
    `| Outcome | ${o.pages.map(pg => pg.key).join(' | ')} |`, `|---|${o.pages.map(() => '---').join('|')}|`,
    ...ids.map(id => `| ${id} ${IDS[id].title} | ${o.pages.map(pg => cell(pg.key, id)).join(' | ')} |`), '',
    '### Negative controls', '', 'The plain fixture with one fault each (`plain.html?fault=<name>`). A control holds when the fixture fails exactly its own outcome (and nothing else), and the controller warns where the fault breaks a documented rule.', '',
    '| Fault | Expected | Failed | Controller warning | Holds | Measured |', '|---|---|---|---|---|---|',
    ...o.negatives.map(x => `| ${x.fault}: ${esc(x.about)} | ${x.expect} | ${x.failed.join(', ') || 'nothing'} | ${x.warned.length ? esc(x.warned[0].slice(0, 110)) : 'none'} | ${x.ok ? 'yes' : '**no**'} | ${esc(x.note.slice(0, 220))} |`), '',
    '### Per instance', '', '| Page | Instance | Outcome | Result | Measured |', '|---|---|---|---|---|',
    ...o.rows.filter(r => !r.page.startsWith('negative-')).sort((a, b) => o.pages.findIndex(pg => pg.key === a.page) - o.pages.findIndex(pg => pg.key === b.page) || ids.indexOf(a.outcome) - ids.indexOf(b.outcome)).map(r => `| ${r.page} | ${esc(r.instance)} | ${r.outcome} | ${r.result === 'fail' ? '**fail**' : r.result} | ${esc(r.note)} |`), '',
    ...(o.warnings.filter(w => !w.page.startsWith('negative-')).length ? ['Controller warnings on the fixture pages:', '', ...o.warnings.filter(w => !w.page.startsWith('negative-')).map(w => `- ${w.page}: ${esc(w.text)}`), ''] : ['No controller warnings on the fixture pages.', '']),
    ...(o.errors.length ? ['Errors during the run:', '', ...o.errors.map(e => `- ${esc(e)}`), ''] : ['No console errors or CSP violations during the run.', ''])];
}
