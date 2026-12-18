// Headless screenshots of bench views: node scripts/shot.mjs <url> <out.png> [width] [height]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const [url, out, w = 1500, h = 1000] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto(url, { waitUntil: 'networkidle' });
await p.waitForTimeout(400);
await p.screenshot({ path: out });
console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
await b.close();
