// IndexRow on its fixture page (contract/indexrow.md IR-1..9; fixtures/indexrow/), measured with lib/indexrow-check.mjs.
// Part of the component runner: scripts/conformance-components.mjs runs it after the Ledger (or alone with
// --only indexrow) and writes the IndexRow section of docs/components/conformance.md from out/components/indexrow.json.
//   node scripts/fixture-server.mjs 8882 &   then   node scripts/conformance-components.mjs --only indexrow
import fs from 'node:fs';
import path from 'node:path';
import * as I from '../lib/indexrow-check.mjs';

export const INDEXROW_OUT = 'indexrow.json';
export const INDEXROW_PAGES = [
  { key: 'plain', file: 'plain.html', about: 'three lists: a feed whose rows open (button and link targets, one row with a second control), a reading log in its own scroll box that wraps on a narrow screen (two fixed columns), and unthemed read-only tags whose fixed column narrows on a phone (data-gw-release="narrow")' },
];
// negative controls: the plain page with one fault each (fixtures/indexrow/fixture.css, plain.js); each must fail
// exactly its own outcome
export const NEGATIVES = [
  ['noroles', 'IR-1', 'lists with list-style none and no role="list"'],
  ['colrule', 'IR-2', 'a column rule between cells'],
  ['nofixed', 'IR-3', 'the identifying column sized to its content'],
  ['nopress', 'IR-4', 'the stretched layer passes presses through, so only the title text opens the row'],
  ['cliptitle', 'IR-5', 'truncated cells with no title holding the full text'],
  ['outline', 'IR-6', "the target's own outline inside its truncating cell (the row's frame removed)"],
  ['forcedshadow', 'IR-7', 'the focus frame drawn as an inset shadow in forced colours'],
  ['motion', 'IR-8', 'the row ground still transitions under reduced motion'],
  ['wide', 'IR-9', 'an identifying column wider than a phone'],
  ['drift', 'IR-9', 'in a list marked data-gw-release="narrow", one row\'s identifying cell narrower than the rest on a phone'],
];

export async function runIndexRowFixtures({ pw, chromium, BASE, OUT, IDS }) {
  const IR = BASE.replace(/components\/?$/, 'indexrow/');
  const rows = [], errors = [], others = {};
  const m = I.IR_MAP;
  const rec = (page, instance, res) => { for (const [id, [result, note]] of Object.entries(res)) { if (!IDS[id]) throw new Error(`unknown outcome ${id}`); rows.push({ page, component: 'indexrow', instance, outcome: id, result, note }); } };
  const engine = async name => others[name] ||= name === 'chromium' ? chromium : await pw[name].launch({ headless: true });
  const run = async (key, url, name, fn, opts = {}) => {
    const ctx = await (await engine(name)).newContext({ viewport: { width: 1280, height: 800 }, ...opts });
    const page = await ctx.newPage(); page.setDefaultTimeout(10000);
    page.on('console', msg => { if (msg.type() === 'error') errors.push(`${key}: ${msg.text().slice(0, 200)}`); });
    page.on('pageerror', e => errors.push(`${key}: pageerror: ${e.message.slice(0, 200)}`));
    try {
      const r = await page.goto(url, { waitUntil: 'load' }); if (!r || !r.ok()) throw new Error(`${url}: HTTP ${r && r.status()}`);
      await page.waitForFunction(() => !!window.__irReady, null, { timeout: 8000 }); await page.waitForTimeout(150);
      return await fn(page, ctx);
    } finally { await ctx.close(); }
  };
  const guard = async (key, instance, ids, fn) => { try { rec(key, instance, await fn()); } catch (e) { errors.push(`${key} ${ids}: ${e.message.split('\n')[0].slice(0, 200)}`); rec(key, instance, Object.fromEntries(ids.map(id => [id, ['fail', `check errored: ${e.message.split('\n')[0].slice(0, 160)}`]]))); } };

  async function battery(key, url, label, { engines = false } = {}) {
    const one = (id, instance, fn, opts) => guard(key, instance, [id], () => run(key, url, 'chromium', fn, opts));
    await one('IR-1', `${label}, chromium`, async (p, ctx) => I.checkSemantics(p, m, { cdp: await ctx.newCDPSession(p) }));
    await one('IR-2', label, p => I.checkRules(p, m));
    await one('IR-3', label, p => I.checkFixed(p, m));
    await one('IR-4', `${label}, chromium`, p => I.checkTarget(p, m));
    await one('IR-5', `${label}, 1280`, p => I.checkClipping(p, m));
    await one('IR-5', `${label}, 360`, p => I.checkClipping(p, m), { viewport: { width: 360, height: 780 } });
    await one('IR-6', label, p => I.checkRing(p, m));
    await one('IR-7', `${label}, forced colours`, p => I.checkForced(p, m), { forcedColors: 'active' });
    await guard(key, label, ['IR-8'], async () => I.summarizeMotion(await run(key, url, 'chromium', p => I.measureMotion(p, m)), await run(key, url, 'chromium', p => I.measureMotion(p, m), { reducedMotion: 'reduce' })));
    await one('IR-9', label, p => I.checkNarrow(p, m));
    // the target and the ring in Firefox and WebKit too (the stretched ::after, :has(), and overflow clipping are
    // engine work); IR-1 there is the explicit role only
    if (engines) for (const name of ['firefox', 'webkit']) {
      await guard(key, `${label}, ${name}`, ['IR-1'], () => run(key, url, name, p => I.checkSemantics(p, m)));
      await guard(key, `${label}, ${name}`, ['IR-4'], () => run(key, url, name, p => I.checkTarget(p, m)));
      await guard(key, `${label}, ${name}`, ['IR-6'], () => run(key, url, name, p => I.checkRing(p, m)));
      await guard(key, `${label}, ${name}`, ['IR-3'], () => run(key, url, name, p => I.checkFixed(p, m)));
    }
  }

  for (const pg of INDEXROW_PAGES) { const t0 = Date.now(); await battery(pg.key, IR + pg.file, pg.key, { engines: true }); console.log(`indexrow ${pg.key}: ${((Date.now() - t0) / 1000).toFixed(0)} s`); }
  const negatives = [];
  for (const [fault, expect, about] of NEGATIVES) {
    const key = `negative-${fault}`;
    await battery(key, `${IR}plain.html?fault=${fault}`, `plain + ${fault}`);
    const mine = rows.filter(r => r.page === key);
    const failed = [...new Set(mine.filter(r => r.result === 'fail').map(r => r.outcome))];
    negatives.push({ fault, expect, about, failed, ok: failed.length === 1 && failed[0] === expect, note: mine.find(r => r.outcome === expect && r.result === 'fail')?.note || mine.find(r => r.outcome === expect)?.note || '' });
    console.log(`indexrow negative ${fault}: fails ${failed.join(', ') || 'nothing'} (expected ${expect})`);
  }
  for (const [n, b] of Object.entries(others)) if (n !== 'chromium') await b.close();
  const out = { when: new Date().toISOString(), pages: INDEXROW_PAGES.map(({ key, file, about }) => ({ key, url: IR + file, about })), rows, negatives, errors };
  fs.writeFileSync(path.join(OUT, INDEXROW_OUT), JSON.stringify(out, null, 1));
  const n = r => rows.filter(x => !x.page.startsWith('negative-') && x.result === r).length;
  console.log(`indexrow: ${n('pass')} pass, ${n('fail')} fail, ${n('n/a')} n/a; negatives ${negatives.filter(x => x.ok).length}/${negatives.length} fail only their own outcome; ${errors.length} errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
  for (const r of rows.filter(x => !x.page.startsWith('negative-') && x.result === 'fail')) console.log(`   FAIL ${r.outcome} ${r.instance}: ${r.note.slice(0, 260)}`);
}

// the IndexRow section of docs/components/conformance.md
export function indexRowDoc(OUT, IDS) {
  const p = path.join(OUT, INDEXROW_OUT); if (!fs.existsSync(p)) return ['## IndexRow (fixtures/indexrow/)', '', 'Not run.', ''];
  const o = JSON.parse(fs.readFileSync(p, 'utf8'));
  const esc = s => String(s).replace(/\|/g, '\\|');
  const ids = Object.keys(IDS).filter(id => id.startsWith('IR-'));
  const cell = (k, id) => { const rs = o.rows.filter(r => r.page === k && r.outcome === id); if (!rs.length) return 'not run'; if (rs.some(r => r.result === 'fail')) return '**fail**'; return rs.some(r => r.result === 'pass') ? 'pass' : 'n/a'; };
  return ['## IndexRow (fixtures/indexrow/)', '',
    `Generated from \`out/components/indexrow.json\` (${o.when.slice(0, 16).replace('T', ' ')} UTC) by \`scripts/indexrow-components.mjs\` (checks in \`lib/indexrow-check.mjs\`). Chrome at 1280×800 unless a row says otherwise; IR-3, IR-4, and IR-6 also run in Firefox and WebKit. IR-1 there checks only the explicit list role (Playwright can't read those engines' own trees). The contract is **proposed**, not yet approved by Phil.`, '',
    '| Page | What it is |', '|---|---|', ...o.pages.map(pg => `| ${pg.key} | ${esc(pg.about)} |`), '',
    `| Outcome | ${o.pages.map(pg => pg.key).join(' | ')} |`, `|---|${o.pages.map(() => '---').join('|')}|`,
    ...ids.map(id => `| ${id} ${IDS[id].title} | ${o.pages.map(pg => cell(pg.key, id)).join(' | ')} |`), '',
    '### Negative controls', '', 'The plain page with one fault each (`plain.html?fault=<name>`). A control holds when the page fails exactly its own outcome and nothing else.', '',
    '| Fault | Expected | Failed | Holds | Measured |', '|---|---|---|---|---|',
    ...o.negatives.map(x => `| ${x.fault}: ${esc(x.about)} | ${x.expect} | ${x.failed.join(', ') || 'nothing'} | ${x.ok ? 'yes' : '**no**'} | ${esc(x.note.slice(0, 220))} |`), '',
    '### Per instance', '', '| Page | Instance | Outcome | Result | Measured |', '|---|---|---|---|---|',
    ...o.rows.filter(r => !r.page.startsWith('negative-')).sort((a, b) => ids.indexOf(a.outcome) - ids.indexOf(b.outcome)).map(r => `| ${r.page} | ${esc(r.instance)} | ${r.outcome} | ${r.result === 'fail' ? '**fail**' : r.result} | ${esc(r.note)} |`), '',
    ...(o.errors.length ? ['Errors during the run:', '', ...o.errors.map(e => `- ${esc(e)}`), ''] : ['No console errors during the run.', ''])];
}
