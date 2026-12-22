// gw-select across engines: the fixture page's native selects in a gw-dialog and a gw-popover, in Chrome, Firefox, and
// WebKit (Playwright's builds), each with the list the engine draws: in-page where it has appearance: base-select
// (Chrome 135+, WebKit/Safari 27), the OS list where it doesn't (Firefox). The component runner is Chrome only, and
// headless Chrome doesn't keep its OS-drawn list open, so Firefox is where the OS-list cases are measured.
//   node scripts/fixture-server.mjs 8882 &      then
//   ~/.claude/hooks/hardtimeout 300 node scripts/select-engines.mjs      → out/components/select-engines.json
// Firefox: a click doesn't leave the list open in headless Firefox (`:open` never matches after page.click), so the
// pointer cases run only where the list is in the page; the keyboard cases (Alt+ArrowDown) run everywhere.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const pw = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const GW = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const URL = (process.env.GW_FIXTURES || 'http://127.0.0.1:8882/fixtures/components/') + 'plain.html';
const engines = [['chrome', () => pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] })], ['firefox', () => pw.firefox.launch({ headless: true })], ['webkit', () => pw.webkit.launch({ headless: true })]];
const rows = [];
for (const [name, launch] of engines) {
  const b = await launch(); const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(900);
  const ss = () => page.evaluate(() => { const f = id => document.getElementById(id); const op = el => { try { return el.matches(':open'); } catch { return false; } }; const a = document.activeElement;
    return { app: getComputedStyle(f('dlg-sel')).appearance, dlg: f('sel-dlg').querySelector('dialog').open, pop: f('sel-pop').matches(':popover-open'), dsel: op(f('dlg-sel')), psel: op(f('pop-sel')), dv: f('dlg-sel').value, pv: f('pop-sel').value, a: a ? a.id || a.tagName.toLowerCase() : 'none' }; });
  const esc = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(300); return ss(); };
  const shut = async () => { for (let k = 0; k < 4; k++) { const x = await ss(); if (!x.dlg && !x.pop && !x.dsel && !x.psel) return; await esc(); } };
  const rec = (instance, outcome, ok, note) => rows.push({ engine: name, instance, outcome, result: ok === null ? 'n/a' : ok ? 'pass' : 'fail', note });
  // dialog, keyboard
  await page.click('#sel-dlg-btn'); await page.waitForTimeout(400);
  await page.focus('#dlg-sel'); await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(250);
  const d1 = await ss(); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(80); const d2 = await esc(); const d3 = await esc();
  const list = d1.app === 'base-select' ? 'in-page list' : 'OS list';
  rec(`gw-select in gw-dialog (${list})`, 'TL-7', d1.dsel ? !d2.dsel && d2.dlg && d2.dv === d1.dv && d2.a === 'dlg-sel' && !d3.dlg : null,
    d1.dsel ? `Alt+ArrowDown opened the list; ArrowDown, Escape 1 → list ${d2.dsel ? 'open' : 'closed'}, dialog ${d2.dlg ? 'open' : 'closed'}, value ${d1.dv} → ${d2.dv}, focus on #${d2.a}; Escape 2 → dialog ${d3.dlg ? 'open' : 'closed'}` : `Alt+ArrowDown didn't open the list (appearance ${d1.app})`);
  await shut();
  // popover, keyboard
  await page.click('#sel-pop-btn'); await page.waitForTimeout(300);
  await page.focus('#pop-sel'); await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(250);
  const k1 = await ss(); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(80); const k2 = await esc(); const k3 = await esc();
  rec(`gw-select in gw-popover (${list})`, 'TL-7', k1.psel ? k1.pop && !k2.psel && k2.pop && k2.pv === k1.pv && k2.a === 'pop-sel' && !k3.pop : null,
    k1.psel ? `ArrowDown, Escape 1 → list ${k2.psel ? 'open' : 'closed'}, popover ${k2.pop ? 'open' : 'closed'}, value ${k1.pv} → ${k2.pv}, focus on #${k2.a}; Escape 2 → popover ${k3.pop ? 'open' : 'closed'}` : `Alt+ArrowDown didn't open the list (appearance ${k1.app})`);
  await shut();
  // pointer: choose inside the popover, and a press beside the open list (in-page list only; see the header)
  if (list === 'in-page list') {
    await page.click('#sel-pop-btn'); await page.waitForTimeout(300);
    await page.click('#pop-sel'); await page.waitForTimeout(250); const c0 = await ss();
    await page.locator('#pop-sel option[value=count]').click(); await page.waitForTimeout(300); const c1 = await ss();
    await page.click('#pop-sel'); await page.waitForTimeout(250); await page.mouse.click(4, 4); await page.waitForTimeout(400); const c2 = await ss();
    rec(`gw-select in gw-popover (${list})`, 'POP-13', c0.psel && c1.pv === 'count' && c1.pop && !c2.psel && c2.pop, `click opened the list ${c0.psel}; choosing "Most cards" set ${c1.pv}, popover ${c1.pop ? 'stayed open' : 'CLOSED'}; a press beside the open list → list ${c2.psel ? 'open' : 'closed'}, popover ${c2.pop ? 'open' : 'CLOSED too'}`);
    await shut();
    await page.click('#sel-dlg-btn'); await page.waitForTimeout(400);
    await page.click('#dlg-sel'); await page.waitForTimeout(250); await page.locator('#dlg-sel option[value=owned]').click(); await page.waitForTimeout(300); const p1 = await ss();
    await page.click('#dlg-sel'); await page.waitForTimeout(250); await page.mouse.click(4, 4); await page.waitForTimeout(400); const p2 = await ss();
    rec(`gw-select in gw-dialog (${list})`, 'TL-4', p1.dv === 'owned' && p1.dlg && !p2.dsel && p2.dlg, `choosing "Owned" set ${p1.dv}, dialog ${p1.dlg ? 'stayed open' : 'CLOSED'}; a press on the backdrop with the list open → list ${p2.dsel ? 'open' : 'closed'}, dialog ${p2.dlg ? 'open' : 'CLOSED too'}`);
    await shut();
  } else rec(`gw-select in gw-popover (${list})`, 'POP-13', null, 'not measured: a click does not leave the OS list open in headless ' + name);
  if (errors.length) rec('page', 'errors', false, errors.join('; '));
  console.log(`${name} (${(await b.version?.()) || ''}): ${rows.filter(r => r.engine === name).map(r => `${r.outcome} ${r.result}`).join(', ')}`);
  for (const r of rows.filter(r => r.engine === name && r.result !== 'pass')) console.log(`   ${r.result.toUpperCase()} ${r.outcome} ${r.instance}: ${r.note}`);
  await b.close();
}
fs.mkdirSync(path.join(GW, 'out', 'components'), { recursive: true });
fs.writeFileSync(path.join(GW, 'out', 'components', 'select-engines.json'), JSON.stringify({ when: new Date().toISOString(), url: URL, rows }, null, 1));
