// Live-edit check for a Vite product on the bench: an edit reaches the page through HMR without a reload, and revert
// restores it. Defaults cover Snowlands (Mantine dark-7 in theme.ts) and Bookshelf (the page colour in app.css).
//   node scripts/hmr-check.mjs [snowlands|bookshelf]...
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const CASES = {
  snowlands: { url: 'http://127.0.0.1:8872/bargains', key: 'mantine.mantine-dark-7', css: '#1d2a3a', probe: 'body' },
  bookshelf: { url: 'http://127.0.0.1:8873/', key: 'light.color-page', css: '#e8eef4', probe: '.bg-page' },
};
const post = (path, body) => fetch('http://127.0.0.1:8870' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
// never touch a key Phil is tuning: revert would delete his edit
import fs from 'node:fs';
for (const [product, c] of Object.entries(CASES)) {
  const f = new URL(`../tokens/${product}.edits.json`, import.meta.url);
  if (fs.existsSync(f) && JSON.parse(fs.readFileSync(f, 'utf8'))[c.key]) { console.log(`hmr-check: refusing, ${product} ${c.key} has a bench edit`); process.exit(2); }
}
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
try {
  for (const product of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CASES)) {
    const c = CASES[product];
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    const bg = () => p.evaluate(sel => getComputedStyle(document.querySelector(sel)).backgroundColor, c.probe);   // the element that paints the ground
    await p.goto(c.url, { waitUntil: 'load' }); await p.waitForTimeout(3000);
    const before = await bg();
    const r = await post('/__gw/edit', { product, key: c.key, css: c.css });
    assert.deepEqual(r.surfaces[product].sync.conflicts, [], 'no conflicts');
    await p.waitForTimeout(3000);
    const live = await bg();
    await post('/__gw/revert', { product, key: c.key });
    await p.waitForTimeout(3000);
    const reverted = await bg();
    console.log(product, { before, live, reverted });
    assert.equal(live, await p.evaluate(css => { const d = document.createElement('i'); d.style.color = css; document.body.append(d); const v = getComputedStyle(d).color; d.remove(); return v; }, c.css), `${product}: HMR applies the edit without a reload`);
    assert.equal(reverted, before, `${product}: revert restores the page`);
    await p.close();
  }
  console.log('hmr-check: ok');
} finally { await b.close(); }
