// Phase 1 conformance baseline: drives real surfaces of each product, as it is today, through the bench's running dev
// servers, and records pass / fail / n/a per outcome of contract/interactive.md, overlay.md, and feedback.md.
// Read-only on products: nothing is edited; where a case needs a toast or a fixture it is fired or injected into the
// running page (the product's own toast module through Vite, or a host <dialog> for Crittable), and the note says so.
//   node scripts/conformance.mjs [product ...] [--out dir]      (default: all four, out/conformance/<product>.json)
//   node scripts/conformance.mjs --matrix                       (writes docs/baseline/matrix.json + the table in matrix.md)
// Wrap browser runs: ~/.claude/hooks/hardtimeout 600 node scripts/conformance.mjs bookshelf
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PAGE_HELPERS, contractIds, ELEMENT_CONTRACTS } from '../lib/conform.mjs';
import { CASES, DECLARED } from './conformance-cases.mjs';
const require = createRequire(import.meta.url);

const GW = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = opt('--out', path.join(GW, 'out', 'conformance'));
const IDS = contractIds(path.join(GW, 'contract'), ELEMENT_CONTRACTS);
const ORDER = ['portfolio', 'snowlands', 'bookshelf', 'crittable'];

if (args.includes('--matrix')) { (await import('./conformance-matrix.mjs')).writeMatrix({ GW, OUT, IDS, ORDER, DECLARED }); process.exit(0); }

const { chromium } = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const products = args.filter(a => !a.startsWith('--') && a !== opt('--out')).length ? args.filter(a => ORDER.includes(a)) : ORDER;
const only = opt('--only', null);   // run one case by name substring, for debugging
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
for (const product of products) {
  const t0 = Date.now();
  const rows = [];
  const errors = [];
  const contexts = [];
  // desktop: 1280×800, fine pointer, hover. touch: 390×844 phone, coarse pointer, no hover (Chromium matches
  // (hover: none) and (pointer: coarse) under isMobile + hasTouch).
  const mkctx = async (kind = 'desktop', extra = {}) => {
    const ctx = await browser.newContext(kind === 'touch' ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, ...extra } : { viewport: { width: 1280, height: 800 }, ...extra });
    await ctx.addInitScript(PAGE_HELPERS);
    contexts.push(ctx);
    return ctx;
  };
  const open = async (ctx, url, { wait = 1500 } = {}) => {
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push(`${url}: ${e.message.slice(0, 160)}`));
    page.on('dialog', d => { errors.push(`${url}: browser ${d.type()} dialog "${d.message().slice(0, 60)}"`); d.dismiss().catch(() => {}); });
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(wait);
    const cdp = await ctx.newCDPSession(page);
    return { page, cdp };
  };
  // record(component, instance, { id: [result, note] }, where)
  const record = (component, instance, res, where = '') => {
    for (const [id, [result, note]] of Object.entries(res)) {
      if (!IDS[id]) throw new Error(`unknown outcome id ${id}`);
      rows.push({ product, component, instance, outcome: id, result, note, where });
    }
  };
  const t = { product, mkctx, open, record, errors, log: (...a) => console.log(`  ${product}:`, ...a) };
  if (!only) for (const [component, instance, ids, note] of DECLARED[product] || []) record(component, instance, Object.fromEntries(ids.map(id => [id, ['n/a', note]])));
  for (const [name, fn] of Object.entries(CASES[product])) {
    if (only && !name.includes(only)) continue;
    const c0 = Date.now();
    try { await fn(t); console.log(`${product} · ${name}: ok (${Math.round((Date.now() - c0) / 1000)}s)`); }
    catch (e) { errors.push(`${name}: ${String(e).slice(0, 300)}`); console.log(`${product} · ${name}: ERROR ${String(e).slice(0, 300)}`); }
    for (const ctx of contexts.splice(0)) await ctx.close().catch(() => {});
  }
  const file = path.join(OUT, `${product}${only ? '.' + only.replace(/\W+/g, '_') : ''}.json`);
  fs.writeFileSync(file, JSON.stringify({ product, when: new Date().toISOString(), secs: Math.round((Date.now() - t0) / 1000), rows, errors }, null, 1));
  const n = r => rows.filter(x => x.result === r).length;
  console.log(`${product}: ${rows.length} results (${n('pass')} pass, ${n('fail')} fail, ${n('n/a')} n/a), ${errors.length} errors → ${file}`);
}
await browser.close();
