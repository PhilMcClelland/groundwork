// Mode check: Surfaces frames that differ in mode keep their own mode side by side in one browser, because each mode
// loads from its own loopback origin (bench/worktrees.mjs frameUrl). Loads every seeded frame in one context, all open
// at once, then reads each page's mode: Bookshelf's <html data-theme>, Crittable's tool host data-theme.
//   node scripts/modes-check.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const st = await fetch('http://127.0.0.1:8870/__gw/state').then(r => r.json());
const want = { bookshelf: l => /dark/i.test(l) ? 'dark' : 'light', crittable: l => /dark/i.test(l) ? 'dark' : 'light' };
const read = {
  bookshelf: () => document.documentElement.dataset.theme,
  crittable: () => document.querySelector('pin-note-board')?.dataset.theme || 'auto',
};
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
const ctx = await browser.newContext();
const open = [];
for (const p of Object.keys(want)) for (const [label, url] of st.surfaces[p].pages) {
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  open.push({ p, label, page, host: new URL(page.url()).host });
}
let bad = 0;
for (const o of open) {                       // read after all are open, so a later frame can't have reset an earlier one
  const got = await o.page.evaluate(read[o.p]);
  const ok = got === want[o.p](o.label);
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${o.p} · ${o.label} @ ${o.host}: ${got}`);
}
// The same, as the bench shows them: iframes inside the bench page, where localhost frames are cross-site to the
// bench at 127.0.0.1:8870, so their storage is partitioned. Seed and page share that partition, so the mode holds.
const bench = await ctx.newPage();
await bench.goto('http://127.0.0.1:8870/#surfaces', { waitUntil: 'load' });
await bench.waitForTimeout(1500);
for (const el of await bench.$$('iframe')) await el.scrollIntoViewIfNeeded();
await bench.waitForTimeout(6000);
for (const f of bench.frames()) {
  const u = new URL(f.url()); const p = { '8873': 'bookshelf', '8874': 'crittable' }[u.port]; if (!p) continue;
  const label = await f.frameElement().then(e => e.getAttribute('title'));
  const got = await f.evaluate(read[p]).catch(() => 'unreadable');
  const ok = got === want[p](label);
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} iframe ${label} @ ${u.host}: ${got}`);
}
await browser.close();
assert.equal(bad, 0, `${bad} frame(s) in the wrong mode`);
console.log('modes-check: ok');
