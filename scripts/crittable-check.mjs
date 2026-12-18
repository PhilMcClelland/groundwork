// Crittable live-edit check: a bench edit to a `cm-*` token in pinwall.js's TOKENS literal reaches the docs page (the
// loader, crittable.js, pulls pinwall.js at runtime) on the shadow host, and revert restores it.
//   node scripts/crittable-check.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const KEY = 'light.cm-raised', NAME = '--cm-raised', TO = '#fff7e8';
const f = new URL('../tokens/crittable.edits.json', import.meta.url);
if (fs.existsSync(f) && JSON.parse(fs.readFileSync(f, 'utf8'))[KEY]) { console.log(`crittable-check: refusing, ${KEY} has a bench edit`); process.exit(2); }
const post = (path, body) => fetch('http://127.0.0.1:8870' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  // the tool's tokens are declared on its shadow host (:host), so read them there
  const probe = () => p.evaluate(n => { const h = [...document.querySelectorAll('*')].find(e => e.shadowRoot && getComputedStyle(e).getPropertyValue(n)); return h ? getComputedStyle(h).getPropertyValue(n).trim() : null; }, NAME);
  const load = async () => { await p.goto('http://127.0.0.1:8874/index.html', { waitUntil: 'load' }); await p.waitForFunction(n => [...document.querySelectorAll('*')].some(e => e.shadowRoot && getComputedStyle(e).getPropertyValue(n)), NAME, { timeout: 15000 }); };
  await load(); const before = await probe();
  const r = await post('/__gw/edit', { product: 'crittable', key: KEY, css: TO });
  assert.deepEqual(r.surfaces.crittable.sync.conflicts, []);
  await load(); const after = await probe();
  await post('/__gw/revert', { product: 'crittable', key: KEY });
  await load(); const reverted = await probe();
  console.log({ before, after, reverted });
  assert.equal(after.toLowerCase(), TO, 'the edit reaches the docs page');
  assert.equal(reverted, before, 'revert restores it');
  console.log('crittable-check: ok');
} finally { await b.close(); }
