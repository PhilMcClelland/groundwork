// End-to-end bench check (headless, foreground): edit through the UI, confirm state + overlay + status, revert.
//   node scripts/bench-e2e.mjs [http://127.0.0.1:8870]
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8870';
const OVERLAY = new URL('../tokens/portfolio.edits.json', import.meta.url);
assert.ok(!fs.existsSync(OVERLAY), 'start with no portfolio edits');
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
const p = await b.newPage({ viewport: { width: 1500, height: 900 } });
const errs = []; p.on('pageerror', e => errs.push(e.message));
try {
  await p.goto(BASE + '/#roles', { waitUntil: 'networkidle' });
  assert.equal(await p.textContent('#status'), 'No edits');
  await p.click('.cell[data-p=portfolio][data-m=night][data-key="night.mut"]');
  const field = p.locator('.editing form[data-key="base.a-mut"] [name=css]');
  await field.fill('.7');
  await field.press('Enter');
  await p.waitForFunction(() => document.querySelector('#status').textContent.startsWith('1 edited'));
  const status = await p.textContent('#status');
  assert.ok(!/stale/.test(status), 'a fresh edit is not stale: ' + status);
  const overlay = JSON.parse(fs.readFileSync(OVERLAY, 'utf8'));
  assert.deepEqual(Object.keys(overlay), ['base.a-mut']);
  assert.equal(overlay['base.a-mut'].to, '.7');
  const state = await (await fetch(BASE + '/__gw/state')).json();
  const mut = state.products.portfolio.roleValues.night['ink.muted'];
  assert.match(mut, /\/ \.7\)$/, 'the role resolves through the edited alpha: ' + mut);
  // revert from the editor
  await p.click('.cell[data-p=portfolio][data-m=night][data-key="night.mut"]');
  await p.click('.editing [data-revert="base.a-mut"]');
  await p.waitForFunction(() => document.querySelector('#status').textContent === 'No edits');
  assert.ok(!fs.existsSync(OVERLAY), 'revert removes the overlay');
  assert.deepEqual(errs, []);
  console.log('bench e2e: ok (edit → overlay → resolved role → status → revert)');
} finally { await b.close(); }
