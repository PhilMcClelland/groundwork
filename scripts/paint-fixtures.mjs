// Self-test for the paint check (lib/conform.mjs paintOver; DLG-13 and TL-3 in contract/overlay.md). Each fixture in
// fixtures/paint/ has a modal and a #suspect; this asserts what paints over the modal, whether the suspect is on top,
// and cross-checks the paint verdict against pixels (the overlap screenshotted with the suspect shown, then hidden).
// It also prints what the old hit test said, which is the gap this check closes.
//   node scripts/fixture-server.mjs 8882 &      then
//   ~/.claude/hooks/hardtimeout 120 node scripts/paint-fixtures.mjs        (exit 1 on any unexpected result)
import { createRequire } from 'node:module';
import { PAGE_HELPERS, paintOver, paintNote } from '../lib/conform.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const BASE = process.env.GW_FIXTURES || 'http://127.0.0.1:8882/fixtures/paint/';

// page, expected DLG-13, expected "suspect painted on top of the modal" (the TL-3 question for a flight)
const CASES = [
  ['native-zmax.html', 'pass', false],
  ['native-popover-after.html', 'pass', true],
  ['div-modal-covered.html', 'fail', true],
  ['div-modal-clear.html', 'pass', true],
  ['div-modal-canvas.html', 'pass', true],
  ['div-modal-canvas-block.html', 'fail', true],
];

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
let bad = 0;
for (const [file, want13, wantTop] of CASES) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  await ctx.addInitScript(PAGE_HELPERS);
  const page = await ctx.newPage();
  await page.goto(BASE + file, { waitUntil: 'load' }); await page.waitForTimeout(300);
  const cdp = await ctx.newCDPSession(page);
  const geo = await page.evaluate(() => {
    const g = window.__gw; g.dlg = document.querySelector('dialog[open], [aria-modal=true]'); g.suspect = document.getElementById('suspect');
    const a = g.dlg.getBoundingClientRect(), b = g.suspect.getBoundingClientRect();
    const x0 = Math.max(a.left, b.left), x1 = Math.min(a.right, b.right), y0 = Math.max(a.top, b.top), y1 = Math.min(a.bottom, b.bottom);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, h = document.elementFromPoint(cx, cy);
    return { clip: { x: Math.round(x0) + 2, y: Math.round(y0) + 2, width: Math.round(x1 - x0) - 4, height: Math.round(y1 - y0) - 4 }, hit: g.desc(h), hitSuspect: !!h && g.within(h, g.suspect) };
  });
  const dlg = await paintOver(page, cdp, { target: 'window.__gw.dlg', modal: true });
  const sus = await paintOver(page, cdp, { target: 'window.__gw.suspect' });
  const got13 = dlg.covers.length ? 'fail' : 'pass';
  const gotTop = !sus.covers.length;
  // pixels: does hiding the suspect change the overlap? (then it is what's drawn there)
  const shown = await page.screenshot({ clip: geo.clip });
  await page.evaluate(() => { window.__gw.suspect.style.visibility = 'hidden'; });
  const hidden = await page.screenshot({ clip: geo.clip });
  const pixTop = !shown.equals(hidden);
  const ok = got13 === want13 && gotTop === wantTop && pixTop === wantTop;
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'BAD '} ${file}\n     DLG-13 ${got13} (want ${want13}): ${paintNote(dlg)}\n     suspect on top by paint ${gotTop}, by pixels ${pixTop} (want ${wantTop}); old hit test at the overlap: ${geo.hit}${geo.hitSuspect ? ' (the suspect)' : ''}`);
  await ctx.close();
}
await browser.close();
console.log(bad ? `${bad} unexpected` : 'all as expected');
process.exit(bad ? 1 : 0);
