// Snowlands live-edit check: a bench edit to Mantine dark-7 reaches the page through Vite HMR, and revert restores it.
//   node scripts/hmr-check.mjs [outdir for screenshots]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire('/Users/philmcclelland/Documents/Code/groundwork/x.mjs');
const { chromium } = require('/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const post = (path, body) => fetch('http://127.0.0.1:8870' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
const OUT = process.argv[2] || '/tmp';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const bg = () => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
await p.goto('http://127.0.0.1:8872/bargains', { waitUntil: 'load' }); await p.waitForTimeout(3000);
const before = await bg();
await p.screenshot({ path: OUT + '/sl-before.png' });
const r = await post('/__gw/edit', { product: 'snowlands', key: 'mantine.mantine-dark-7', css: '#1d2a3a' });
assert.deepEqual(r.surfaces.snowlands.sync.conflicts, []);
await p.waitForTimeout(3000);
const live = await bg();
await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(3000);
const after = await bg();
await p.screenshot({ path: OUT + '/sl-after.png' });
await post('/__gw/revert', { product: 'snowlands', key: 'mantine.mantine-dark-7' });
await p.waitForTimeout(2500); await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(2500);
const reverted = await bg();
console.log({ before, liveWithoutReload: live, afterReload: after, reverted });
assert.equal(live, 'rgb(29, 42, 58)', 'HMR applies the edit without a reload');
assert.equal(reverted, before, 'revert restores the page');
await b.close();
