// gw-combobox in Firefox and WebKit as well as Chrome: the same checks as the component runner (lib/combobox-check.mjs)
// on the plain fixture page. Touch-only checks (a touch scroll of the list) run in Chrome alone.
//   node scripts/fixture-server.mjs 8882 &   then   node scripts/combobox-engines.mjs
// Wrap it: ~/.claude/hooks/hardtimeout 600 node scripts/combobox-engines.mjs
import { createRequire } from 'node:module';
import { checkComboboxes } from '../lib/combobox-check.mjs';
const require = createRequire(import.meta.url);
const pw = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const URL = (process.env.GW_FIXTURES || 'http://127.0.0.1:8882/fixtures/components/') + 'plain.html';
const engines = [['chrome', () => pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] })], ['firefox', () => pw.firefox.launch({ headless: true })], ['webkit', () => pw.webkit.launch({ headless: true })]];
let bad = 0;
for (const [name, launch] of engines) {
  const b = await launch(); const page = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(URL); await page.waitForFunction(() => !!customElements.get('gw-combobox'));
  let rows = [];
  try { rows = await checkComboboxes(page, {}); } catch (e) { errs.push(`crash: ${e.message.split('\n')[0]}`); }
  const flat = rows.flatMap(([, inst, res]) => Object.entries(res).map(([id, [r, note]]) => ({ id, inst, r, note })));
  const fails = flat.filter(x => x.r === 'fail'); bad += fails.length + errs.length;
  console.log(`${name} ${b.version()}: ${flat.filter(x => x.r === 'pass').length} pass, ${fails.length} fail, ${flat.filter(x => x.r === 'n/a').length} n/a${errs.length ? `, errors: ${errs.join(' | ')}` : ''}`);
  for (const f of fails) console.log(`   FAIL ${f.id} ${f.inst}: ${f.note.slice(0, 260)}`);
  await b.close();
}
process.exit(bad ? 1 : 0);
