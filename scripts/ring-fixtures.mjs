// Self-test for the focus-ring clipping check (IE-10 in contract/interactive.md; __gw.ringOf in lib/conform.mjs).
// fixtures/rings/index.html holds one control per case with data-expect: pass (ring drawn in full), fail (a clipping
// box, a clip-path, or the viewport cuts it), or n/a (no outline or box-shadow ring). Each is focused after a keystroke,
// so :focus-visible applies, and the verdict is checked against the expectation.
//   node scripts/fixture-server.mjs 8882 &      then
//   ~/.claude/hooks/hardtimeout 120 node scripts/ring-fixtures.mjs        (exit 1 on any unexpected result)
import { createRequire } from 'node:module';
import { PAGE_HELPERS } from '../lib/conform.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const URL = (process.env.GW_FIXTURES_ROOT || 'http://127.0.0.1:8882/fixtures/') + 'rings/index.html';

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 } });
await ctx.addInitScript(PAGE_HELPERS);
const page = await ctx.newPage();
await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(300);
await page.locator('#pop-btn').click();
await page.keyboard.press('Shift');
const rows = await page.evaluate(() => [...document.querySelectorAll('[data-expect]')].map(el => {
  el.focus(); const r = window.__gw.ringOf(el);
  return { name: (el.textContent || el.getAttribute('aria-label')).trim(), want: el.dataset.expect, got: r ? (r.cut.length ? 'fail' : 'pass') : 'n/a', note: r ? `${r.how}${r.painter !== 'itself' ? ' on ' + r.painter : ''}${r.cut.length ? '; cut ' + r.cut.join('; ') : ''}` : 'no outline or box-shadow ring' };
}));
let bad = 0;
for (const r of rows) { const ok = r.got === r.want; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'BAD '} ${r.want.padEnd(4)} ${r.got.padEnd(4)} ${r.name}: ${r.note}`); }
console.log(`${rows.length - bad}/${rows.length} as expected`);
await browser.close();
process.exit(bad ? 1 : 0);
