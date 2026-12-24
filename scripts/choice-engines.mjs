// Choice controls across engines (contract/choice.md, "How it is measured"): the tick, the dash, the dot, and the switch's
// thumb are ::before on an <input>, so each is drawn and counted in Chrome, Firefox, and WebKit (Playwright's builds),
// on and off, along with Space on a checkbox and an arrow key in the segmented control.
//   node scripts/fixture-server.mjs 8882 &      then
//   ~/.claude/hooks/hardtimeout 300 node scripts/choice-engines.mjs      → out/components/choice-engines.json
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const pw = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');
const GW = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const URL = (process.env.GW_FIXTURES || 'http://127.0.0.1:8882/fixtures/components/') + 'plain.html';
const engines = [['chrome', () => pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] })], ['firefox', () => pw.firefox.launch({ headless: true })], ['webkit', () => pw.webkit.launch({ headless: true })]];
// light pixels (the fixture's white mark) inside an element's box, read back from a screenshot of it
const lightIn = async (page, sel) => {
  const buf = await page.locator(sel).screenshot({ animations: 'disabled' });
  return page.evaluate(async b64 => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = new OffscreenCanvas(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, img.width, img.height).data; let n = 0, left = 0, sx = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) { n++; sx += (i / 4) % img.width; }
    return { n, x: n ? +(sx / n / img.width).toFixed(2) : null };
  }, buf.toString('base64'));
};
const rows = [];
for (const [name, launch] of engines) {
  const b = await launch(); const page = await b.newPage({ viewport: { width: 1000, height: 800 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  // a blank page of the same origin to decode screenshots in, then the fixture
  await page.goto(URL, { waitUntil: 'load' }); await page.waitForTimeout(900);
  await page.locator('#seg-view').scrollIntoViewIfNeeded();
  const tickOn = await lightIn(page, '#ch-foil'), dash = await lightIn(page, '#ch-all'), dot = await lightIn(page, '#rd-lp'), dotOff = await lightIn(page, '#rd-nm');
  const thumbOn = await lightIn(page, '#sw-owned'), thumbOff = await lightIn(page, '#sw-compact');
  await page.locator('#ch-foil').focus(); await page.keyboard.press('Space'); await page.waitForTimeout(100);
  const tickOff = await lightIn(page, '#ch-foil'); const spaced = await page.locator('#ch-foil').evaluate(i => i.checked);
  await page.locator('#seg-view input[value=cards]').focus(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(100);
  const seg = await page.evaluate(() => document.querySelector('#seg-view input:checked')?.value);
  // label shapes: each label is exactly as tall as its box (one line), whatever it holds. The cap-height trim reaches only
  // inline text, so a label holding a row, a badge, or truncated text must not get the trim's margins (0.10.1 grew a
  // flex-row label by 8.7px); a text label is trimmed and keeps its height
  const shapes = await page.evaluate(() => {
    const S = { text: 'Show foils', marked: ['<span>Chimera Gaming <small>(Chimera)</small></span>', true], row: '<span style="display:flex;gap:6px;align-items:center"><i style="width:12px;height:12px;background:currentColor"></i>Alice</span>', badge: '<span style="display:inline-flex;height:14px;padding:0 6px;overflow:hidden;font-size:11px;line-height:14px">Badge</span>', truncated: '<span style="display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;width:80px">A truncated long label</span>' };
    const first = document.querySelector('#ch-foil').closest('label'); const out = {};
    for (const [k, v] of Object.entries(S)) {
      const [html, mark] = Array.isArray(v) ? v : [v, false];
      const c = first.cloneNode(true); c.querySelector('input').id = 'shape-' + k; const L = c.querySelector('[data-gw-part=choice-label]');
      L.removeAttribute('id'); if (mark) L.setAttribute('data-gw-trim', ''); L.innerHTML = html; first.parentElement.append(c);
      out[k] = +(c.getBoundingClientRect().height - c.querySelector('input').getBoundingClientRect().height).toFixed(2); c.remove();
    }
    return out;
  });
  const shapesOk = Object.values(shapes).every(d => Math.abs(d) < 0.5);
  // the mark sits in a filled box, so "light pixels" in an unchecked white box are the box itself: compare on and off
  const ok = shapesOk && tickOn.n > 4 && dash.n > 4 && dot.n > 2 && !spaced && seg === 'list' && thumbOn.x > 0.5 && (thumbOff.x === null || thumbOff.x < 0.6) && tickOff.n !== tickOn.n;
  rows.push({ engine: name, version: b.version(), result: ok ? 'pass' : 'fail', tick: tickOn, tickOff, dash, dot, dotOff, thumbOn, thumbOff, spaceUnticked: !spaced, arrow: seg, labelHeightOverBox: shapes, errors });
  console.log(`${name} ${b.version()}: ${ok ? 'pass' : 'FAIL'} — tick ${tickOn.n}px (off: ${tickOff.n}), dash ${dash.n}px, dot ${dot.n}px, switch thumb at ${thumbOn.x} on / ${thumbOff.x} off, Space unticked ${!spaced}, ArrowRight → ${seg}, label taller than box by ${Object.entries(shapes).map(([k, d]) => `${k} ${d}`).join(', ')}${errors.length ? ', errors: ' + errors.join('; ') : ''}`);
  await b.close();
}
fs.mkdirSync(path.join(GW, 'out', 'components'), { recursive: true });
fs.writeFileSync(path.join(GW, 'out', 'components', 'choice-engines.json'), JSON.stringify(rows, null, 1));
process.exitCode = rows.every(r => r.result === 'pass') ? 0 : 1;
