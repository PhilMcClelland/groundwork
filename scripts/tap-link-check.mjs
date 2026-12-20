// gw-tooltip on a link, by tap, click, and key: tap-link="preview" (first tap shows, a tap while open follows) and
// the default (a tap shows and follows). Also: two tooltips on one trigger stay independent (detach one, the other works).
//   node scripts/fixture-server.mjs 8882 &      then
//   node scripts/tap-link-check.mjs              (exit 1 on any failure)
// Wrap browser runs: ~/.claude/hooks/hardtimeout 300 node scripts/tap-link-check.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const BASE = process.env.GW_FIXTURES || 'http://127.0.0.1:8882/fixtures/components/';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
const TOUCH = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, DESK = { viewport: { width: 1280, height: 800 } };
const fails = [], ok = (cond, what) => { console.log(`${cond ? 'pass' : 'FAIL'}  ${what}`); if (!cond) fails.push(what); };
// the fixture's citation (#cite, href="#src") and its tooltip, in the page or in the shadow fixture's root
const q = `(() => { const r = document.querySelector('fixture-host')?.shadowRoot || document; return { a: r.getElementById('cite'), tip: r.querySelector('gw-tooltip[for=cite]') }; })()`;
async function page(ctxOpt, file, mode) {
  const ctx = await browser.newContext(ctxOpt); const p = await ctx.newPage();
  await p.goto(BASE + file, { waitUntil: 'load' }); await p.waitForTimeout(800);
  await p.evaluate(({ q, mode }) => { const { tip } = eval(q); if (mode) tip.setAttribute('tap-link', mode); }, { q, mode });
  const st = () => p.evaluate(q2 => { const { tip } = eval(q2); return { open: tip.open, hash: location.hash }; }, q);
  const box = async () => p.evaluate(q2 => { const { a } = eval(q2); a.scrollIntoView({ block: 'center' }); const r = a.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, q);
  return { ctx, p, st, box };
}
for (const file of ['plain.html', 'shadow.html']) {
  { const { ctx, p, st, box } = await page(TOUCH, file, 'preview'); const [x, y] = await box();
    await p.touchscreen.tap(x, y); await p.waitForTimeout(400); const a = await st();
    ok(a.open && a.hash === '', `${file} preview: first tap shows the tooltip and stays on the page (open ${a.open}, hash "${a.hash}")`);
    await p.touchscreen.tap(x, y); await p.waitForTimeout(400); const b = await st();
    ok(b.hash === '#src', `${file} preview: second tap follows the link (hash "${b.hash}", open ${b.open})`);
    await ctx.close(); }
  { const { ctx, p, st, box } = await page(TOUCH, file, null); const [x, y] = await box();
    await p.touchscreen.tap(x, y); await p.waitForTimeout(400); const a = await st();
    ok(a.hash === '#src', `${file} default: a tap follows the link (hash "${a.hash}", open ${a.open})`);
    await ctx.close(); }
  { const { ctx, p, st, box } = await page(DESK, file, 'preview'); const [x, y] = await box();
    await p.mouse.click(x, y); await p.waitForTimeout(300); const a = await st();
    ok(a.hash === '#src', `${file} preview: a mouse click follows at once (hash "${a.hash}")`);
    await p.evaluate(() => { history.replaceState(null, '', location.pathname); });
    await p.evaluate(q2 => eval(q2).a.focus(), q); await p.keyboard.press('Enter'); await p.waitForTimeout(300); const b = await st();
    ok(b.hash === '#src', `${file} preview: Enter follows at once (hash "${b.hash}")`);
    await ctx.close(); }
}
{ // two tooltips on one trigger: detaching the first leaves the second's listeners in place
  const ctx = await browser.newContext(DESK); const p = await ctx.newPage();
  await p.goto(BASE + 'plain.html', { waitUntil: 'load' }); await p.waitForTimeout(800);
  const r = await p.evaluate(async () => {
    const a = document.getElementById('cite'), first = document.querySelector('gw-tooltip[for=cite]');
    const second = document.createElement('gw-tooltip'); second.textContent = 'A second tooltip'; document.body.append(second); second.attach(a);
    first.removeAttribute('for'); first.detach(a);
    a.focus(); a.blur(); a.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    await new Promise(res => setTimeout(res, 500));
    return { second: second.open, first: first.open, described: a.getAttribute('aria-describedby') };
  });
  ok(r.second && !r.first, `two tooltips on one trigger: after detaching one, the other opens (second ${r.second}, first ${r.first}, aria-describedby "${r.described}")`);
  await ctx.close();
}
await browser.close();
console.log(fails.length ? `${fails.length} failed` : 'all passed');
process.exit(fails.length ? 1 : 0);
