// LCP baseline: a page on a phone (390x844 @3x), Lighthouse's mobile throttling, cold cache, 5 runs, median.
//   node scripts/lcp.mjs <url>        (headless Chrome, --disable-gpu; wrap in ~/.claude/hooks/hardtimeout if backgrounded)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const URL = process.argv[2], RUNS = 5;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
const out = [];
for (let i = 0; i < RUNS; i++) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  // Lighthouse's mobile preset: 150 ms RTT, 1.6 Mbps down, 750 Kbps up, 4x CPU slowdown
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.addInitScript(() => { window.__lcp = null; new PerformanceObserver(l => { const e = l.getEntries().at(-1); window.__lcp = { t: e.startTime, el: (e.element && (e.element.tagName + (e.element.id ? '#' + e.element.id : '') + (e.element.className && typeof e.element.className === 'string' ? '.' + e.element.className.split(' ')[0] : ''))) || e.url || '?' }; }).observe({ type: 'largest-contentful-paint', buffered: true }); });
  await p.goto(URL, { waitUntil: 'load', timeout: 90000 }); await p.waitForTimeout(3000);
  const r = await p.evaluate(() => ({ lcp: window.__lcp, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime, bytes: performance.getEntriesByType('resource').reduce((n, e) => n + (e.transferSize || 0), 0) + (performance.getEntriesByType('navigation')[0]?.transferSize || 0) }));
  out.push(r); console.log(`run ${i + 1}: LCP ${Math.round(r.lcp?.t)} ms on ${r.lcp?.el}, FCP ${Math.round(r.fcp)} ms, ${Math.round(r.bytes / 1024)} KB`);
  await ctx.close();
}
const med = a => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log(`median LCP ${Math.round(med(out.map(r => r.lcp?.t)))} ms, FCP ${Math.round(med(out.map(r => r.fcp)))} ms, ${Math.round(med(out.map(r => r.bytes)) / 1024)} KB`);
await b.close();
