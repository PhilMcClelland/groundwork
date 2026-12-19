// Probe-theme check (product-design-context references/verification.md): every colour token gets its own loud,
// unique value at runtime, and whatever paints the same colour under the probe as under the normal theme is a value
// that ignores the token system. Nothing is edited: the probe is a stylesheet added by an init script (and, for
// shadow roots such as Crittable's, by a patched attachShadow), every declaration !important so it beats Mantine's
// generated :root block and Vite's late style tags.
//   node scripts/probe.mjs <product> [--out dir] [--img dir]
// Per screen it loads normal twice (the second marks animation noise) and probe once, then compares computed styles
// element by element (document, open shadow roots, ::before/::after) and pixels. Writes <out>/<product>.json (each
// unchanged property with the rule it comes from; each landed probe colour, for the wrong-role review) and WebP images
// (normal | probe, and the mask: original colour = unchanged, cyan = changed, yellow = noise, grey = img/video) to <img>.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { classify } from '../lib/map.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '/Users/philmcclelland/.npm/_npx/314abffa6aaf2cd1/node_modules/playwright-core');

const GW = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const product = args[0];
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = opt('--out', path.join(os.tmpdir(), 'gw-probe'));
const IMG = opt('--img', path.join(OUT, 'img'));   // key images are copied to docs/probe/img by hand
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(IMG, { recursive: true });
const W = 1200, H = 900;

// Screens: the bench's own Surfaces pages (seeded per mode), plus extras that reach more of the product.
const st = await fetch('http://127.0.0.1:8870/__gw/state').then(r => r.json());
const screens = st.surfaces[product].pages.map(([label, url]) => ({ label, url }));
const EXTRA = {
  snowlands: [['UI elements (gallery)', 'http://127.0.0.1:8872/ui-elements'], ['Decks (stub: none)', 'http://127.0.0.1:8872/decks'], ['Dashboard', 'http://127.0.0.1:8872/dashboard']],
};
for (const [label, url] of EXTRA[product] || []) screens.push({ label, url });
// Crittable opens with its list panel and pins showing; more of it is reached by clicking inside its shadow root.
if (product === 'crittable') for (const { label, url } of screens.slice()) {
  screens.push({ label: label.replace('docs page', 'thread open'), url, act: 'li button.pick' });
  screens.push({ label: label.replace('docs page', 'options menu'), url, act: 'button.icb[aria-label="More options"]' });
}
const act = async (page, sel) => {
  if (!sel) return [];
  const ok = await page.evaluate(sel => { const h = [...document.querySelectorAll('*')].find(e => e.shadowRoot && e.shadowRoot.querySelector(sel)); const el = h && h.shadowRoot.querySelector(sel); if (!el) return false; el.click(); return true; }, sel);
  await page.waitForTimeout(800);
  return ok ? [sel] : [`NOT FOUND: ${sel}`];
};

// Tokens to probe: every colour token, plus role tokens whose value is an expression of colours (var(), color-mix).
const doc = JSON.parse(fs.readFileSync(path.join(GW, 'tokens', `${product}.tokens.json`), 'utf8'));
const cls = Object.fromEntries(classify(product, doc).map(c => [c.key, c]));
const varOf = (set, name) => set === 'mantine' ? `--${name.replace(/^mantine-/, 'mantine-color-')}` : `--${name}`;
const cand = [];
for (const [set, group] of Object.entries(doc)) {
  if (set.startsWith('$')) continue;
  for (const [key, t] of Object.entries(group)) {
    const x = t.$extensions['dev.groundwork'];
    if (!/^role/.test(x.kind)) continue;
    // channel triples ("27 27 25", read as rgb(var(--i) / a)) are probed too, as channels
    const isColor = t.$type === 'color' || (!t.$type && (/var\(|color-mix|rgb|#|oklch|hsl/.test(x.css || '') || /^\d+ \d+ \d+$/.test(x.css || '')) && !/px|rem|ms|cubic|\d+s\b|url\(|em\b|%/.test(x.css || ''));
    if (!isColor) continue;
    cand.push({ set, name: key.replace(/~\d+$/, ''), v: varOf(set, key.replace(/~\d+$/, '')), scope: x.scope, file: x.file, line: x.line, css: x.css });
  }
}
// one probe value per custom property name (modes share names; a screen shows one mode)
const names = [...new Set(cand.map(c => c.v))];
const hex = n => n.toString(16).padStart(2, '0');
function hsl2rgb(h, s, l) { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l); const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0), f(8), f(4)].map(v => Math.round(v * 255)); }
const probe = {}; const rev = {}; const used = new Set();
names.forEach((v, i) => {
  let h = (i * 137.508) % 360, L = [50, 38, 62][i % 3], rgb;
  for (let j = 0; ; j++) { rgb = hsl2rgb((h + j) % 360, 100, L); const k = rgb.join(','); if (!used.has(k)) { used.add(k); break; } }
  probe[v] = rgb; rev[rgb.join(',')] = v;
});
const tokenOfVar = v => cand.filter(c => c.v === v);

// Selectors: where each product defines its tokens, so the probe lands on the same elements.
const SEL = { portfolio: ':root', snowlands: ':root', bookshelf: ':root, .theme-dark', crittable: ':host' };
const INIT = ({ probe, alpha, chan, sel, shadow }) => {
  const decl = Object.entries(probe).filter(([v]) => alpha[v] !== undefined || chan.includes(v)).map(([v, [r, g, b]]) => chan.includes(v) ? `${v}:${r} ${g} ${b} !important;` : `${v}:rgb(${r} ${g} ${b} / ${alpha[v]}) !important;`).join('');
  const css = `${sel}{${decl}}`;
  if (shadow) {
    const orig = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (o) { const r = orig.call(this, o); try { const s = document.createElement('style'); s.dataset.gwProbe = '1'; s.textContent = css; r.appendChild(s); const mo = new MutationObserver(() => { if (s.parentNode !== r || r.lastElementChild !== s) r.appendChild(s); }); mo.observe(r, { childList: true }); } catch {} return r; };
  } else {
    const add = () => { const s = document.createElement('style'); s.dataset.gwProbe = '1'; s.textContent = css; (document.head || document.documentElement).appendChild(s); new MutationObserver(() => { if (document.head && s.parentNode !== document.head) document.head.appendChild(s); }).observe(document.documentElement, { childList: true, subtree: true }); };
    if (document.documentElement) add(); else document.addEventListener('readystatechange', add, { once: true });
  }
};
const CALM = '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important}';

// Walk the document and open shadow roots. For each element (and its ::before/::after) record the colour properties
// that actually paint, keyed by a structural path so two loads can be matched.
const SNAP = () => {
  const out = []; const content = [];
  const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'use']);
  const vis = el => { try { return el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); } catch { return true; } };
  const ownText = el => [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
  const desc = el => { let s = el.tagName.toLowerCase(); if (el.id) s += '#' + el.id; const c = (el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 4); if (c.length) s += '.' + c.join('.'); return s; };
  const rulesFor = (el, root, pseudo, props) => {
    // the stylesheet rules that set one of props on el, in sheet order; plus the inline style
    const hits = [];
    const sheets = [...(root.styleSheets || []), ...(root.adoptedStyleSheets || [])];
    const walk = (rules, sheet) => { for (const r of rules) {
      if (r.cssRules && !r.selectorText) { try { if (r.media && !matchMedia(r.media.mediaText).matches) continue; } catch {} walk(r.cssRules, sheet); continue; }
      if (!r.selectorText || !r.style) continue;
      let set = props.map(p => [p, r.style.getPropertyValue(p)]).filter(([, v]) => v);
      if (!set.length) continue;
      const sels = r.selectorText.split(/,(?![^(]*\))/).map(s => s.trim());
      const m = sels.some(s => { const isP = /::?(before|after)\b/.test(s); if (!!pseudo !== isP) return false; if (pseudo && !s.includes(pseudo.slice(2))) return false; const base = s.replace(/::?(before|after)\b/g, '').replace(/:(hover|focus|focus-visible|active)\b/g, '\u0000') || '*'; if (base.includes('\u0000')) return false; try { return el.matches(base); } catch { return false; } });
      if (!m) continue;
      if (r.cssRules && r.cssRules.length) walk(r.cssRules, sheet);
      const node = sheet.ownerNode; const src = node ? (node.dataset?.viteDevId || node.getAttribute?.('href') || (node.dataset?.mantineStyles !== undefined ? 'mantine (generated)' : node.tagName === 'STYLE' ? 'inline <style>' : '')) : (sheet.href || 'adopted sheet');
      hits.push({ sel: r.selectorText.slice(0, 160), decl: set.map(([p, v]) => `${p}: ${v}`).join('; ').slice(0, 200), src: (sheet.href || src || '').replace(location.origin, '') });
    } };
    for (const s of sheets) { try { walk(s.cssRules, s); } catch {} }
    if (!pseudo) { const st = el.getAttribute && el.getAttribute('style'); const set = props.filter(p => el.style.getPropertyValue(p)); if (st && set.length) hits.push({ sel: '[style]', decl: set.map(p => `${p}: ${el.style.getPropertyValue(p)}`).join('; ').slice(0, 200), src: 'inline style attribute' }); }
    return hits;
  };
  const visit = (root, prefix, inShadow) => {
    const count = {};
    for (const el of root.children ? [...root.children] : []) {
      const tag = el.tagName.toLowerCase();
      count[tag] = (count[tag] || 0) + 1;
      const key = `${prefix}/${tag}[${count[tag]}]`;
      if (['script', 'style', 'link', 'meta', 'head', 'title', 'template', 'noscript'].includes(tag)) continue;
      const r = el.getBoundingClientRect();
      const box = [Math.round(r.left + scrollX), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)];
      const shown = r.width * r.height > 0 && vis(el);
      if (shown && (['img', 'video', 'canvas', 'iframe', 'picture', 'object', 'embed'].includes(tag) || (tag === 'image'))) content.push({ key, tag, box, desc: desc(el) });
      if (shown) {
        for (const pseudo of [null, '::before', '::after']) {
          const cs = getComputedStyle(el, pseudo);
          if (pseudo && (cs.content === 'none' || cs.content === 'normal' || cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0')) continue;
          const props = {};
          const isSvg = el instanceof SVGElement;
          if ((pseudo ? cs.content !== '""' && cs.content !== "''" : ownText(el)) && !isSvg) props.color = cs.color;
          if (isSvg && tag === 'text') props.fill = cs.fill;
          if (!/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor)) props['background-color'] = cs.backgroundColor;
          if (/gradient/.test(cs.backgroundImage)) props['background-image'] = cs.backgroundImage;
          if (/url\(/.test(cs.backgroundImage) && !pseudo) props['background-image-url'] = cs.backgroundImage.slice(0, 160);
          for (const s of ['top', 'right', 'bottom', 'left']) if (parseFloat(cs[`border-${s}-width`]) > 0 && !/none|hidden/.test(cs[`border-${s}-style`]) && !/rgba\(0, 0, 0, 0\)/.test(cs[`border-${s}-color`])) props[`border-${s}-color`] = cs[`border-${s}-color`];
          if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) props['outline-color'] = cs.outlineColor;
          if (isSvg && SHAPES.has(tag)) { if (cs.fill !== 'none' && !/rgba\(0, 0, 0, 0\)/.test(cs.fill)) props.fill = cs.fill; if (cs.stroke !== 'none' && parseFloat(cs.strokeWidth) > 0) props.stroke = cs.stroke; }
          if (cs.boxShadow !== 'none') props['box-shadow'] = cs.boxShadow;
          if (cs.textDecorationLine !== 'none' && props.color) props['text-decoration-color'] = cs.textDecorationColor;
          if (Object.keys(props).length) out.push({ key: key + (pseudo || ''), desc: desc(el) + (pseudo || ''), box, props, text: (el.textContent || '').trim().slice(0, 40), shadow: inShadow, _el: el, _root: root.getRootNode ? root.getRootNode() : document, _pseudo: pseudo });
        }
      }
      if (el.shadowRoot) visit(el.shadowRoot, key + '#shadow', true);
      visit(el, key, inShadow);
    }
  };
  visit(document, '', false);
  // attach the rule sources lazily: only callers who ask (window.__gwWhy) pay for the walk
  window.__gwSnap = out;
  // Where an unchanged value comes from: the last rule (or inline style) that sets the property on the element, on the
  // nearest ancestor for inherited properties, and, when that value is var(--x), the nearest rule that redefines --x
  // on the element or an ancestor (a local re-declaration the :root probe can't reach).
  const PROPS = p => p.startsWith('border') ? [p, 'border-color', 'border', p.replace('-color', '')] : p === 'background-color' ? [p, 'background'] : p === 'outline-color' ? [p, 'outline'] : p === 'background-image' ? [p, 'background'] : [p];
  const up = el => el.parentElement || (el.getRootNode() instanceof ShadowRoot ? el.getRootNode().host : null);
  window.__gwWhy = asks => asks.map(({ key, prop }) => {
    const e = out.find(o => o.key === key); if (!e) return null;
    let el = e._el, pseudo = e._pseudo, hit = null, from = 'self';
    let want = prop;
    for (let n = 0; el && n < 40; n++, el = up(el), pseudo = null, from = from === 'self' ? 'inherited' : from) {
      const h = rulesFor(el, el.getRootNode(), pseudo, PROPS(want));
      const attr = !pseudo && (want === 'fill' || want === 'stroke') && el.getAttribute && el.getAttribute(want);
      if (h.length && !/currentcolor/i.test(h[h.length - 1].decl)) { hit = h[h.length - 1]; break; }
      if (attr && !/currentcolor/i.test(attr)) { hit = { sel: `[${want}] attribute`, decl: `${want}="${attr}"`, src: 'SVG presentation attribute' }; break; }
      // fill/stroke of currentColor (rule or attribute) paint the colour property: chase that instead
      if ((want === 'fill' || want === 'stroke') && (attr || h.length)) { want = 'color'; from = 'currentColor'; const hc = rulesFor(el, el.getRootNode(), null, ['color']); if (hc.length) { hit = hc[hc.length - 1]; break; } continue; }
      if (!['color', 'fill', 'stroke'].includes(want)) { if (h.length) hit = h[h.length - 1]; break; }
    }
    if (!hit) return { from: 'none' };
    const vars = [...hit.decl.matchAll(/var\((--[\w-]+)/g)].map(m => m[1]);
    const via = [];
    for (const v of vars) {
      for (let a = el, n = 0; a && n < 40; a = up(a), n++) {
        const h = rulesFor(a, a.getRootNode(), null, [v]).filter(r => !/^(:root|:host|html)$/.test(r.sel.trim()));
        if (h.length) { const last = h[h.length - 1]; via.push({ v, at: desc(a), ...last, decl: last.sel === '[style]' ? `${v}: ${a.style.getPropertyValue(v)}` : last.decl }); break; }
      }
    }
    return { from, at: el ? desc(el) : '', ...hit, via };
  });
  return { els: out.map(({ _el, _root, _pseudo, ...rest }) => rest), content, scroll: document.documentElement.scrollHeight };
};

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
await ctx.addInitScript(css => { const add = () => { const s = document.createElement('style'); s.textContent = css; (document.head || document.documentElement).appendChild(s); }; if (document.documentElement) add(); else document.addEventListener('readystatechange', add, { once: true }); }, CALM);
const errors = [];
async function load(url, init) {
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message.slice(0, 200)));
  if (init) await page.addInitScript(INIT, init);
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(1800);
  await page.evaluate(() => document.querySelectorAll('video,audio').forEach(v => { try { v.pause(); v.currentTime = 0; } catch {} }));
  return page;
}
async function shots(page, steps) { const out = []; for (const y of steps) { await page.evaluate(y => scrollTo(0, y), y); await page.waitForTimeout(350); out.push((await page.screenshot()).toString('base64')); } await page.evaluate(() => scrollTo(0, 0)); return out; }
// pixel work happens in the browser: there is no image library on this machine
const lab = await ctx.newPage();
await lab.setContent('<canvas id=c></canvas>');
async function compare(a, a2, b, contentBoxes, y) {
  return lab.evaluate(async ({ a, a2, b, boxes, y }) => {
    const img = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + src; });
    const [A, A2, B] = await Promise.all([img(a), img(a2), img(b)]);
    const w = A.width, h = A.height;
    const px = i => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, w, h).data; };
    const pa = px(A), pa2 = px(A2), pb = px(B);
    const inContent = new Uint8Array(w * h);
    for (const [bx, by, bw, bh] of boxes) for (let yy = Math.max(0, by - y); yy < Math.min(h, by - y + bh); yy++) for (let xx = Math.max(0, bx); xx < Math.min(w, bx + bw); xx++) inContent[yy * w + xx] = 1;
    const mask = new ImageData(w, h); let same = 0, noise = 0, cont = 0;
    const d = (p, q, i) => Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]));
    for (let i = 0, k = 0; k < w * h; i += 4, k++) {
      const m = mask.data;
      if (inContent[k]) { cont++; m[i] = m[i + 1] = m[i + 2] = 200; m[i + 3] = 255; continue; }
      if (d(pa, pa2, i) > 6) { noise++; m[i] = 255; m[i + 1] = 235; m[i + 2] = 120; m[i + 3] = 255; continue; }
      if (d(pa, pb, i) <= 6) { same++; m[i] = pa[i]; m[i + 1] = pa[i + 1]; m[i + 2] = pa[i + 2]; m[i + 3] = 255; continue; }
      m[i] = 0; m[i + 1] = 200; m[i + 2] = 255; m[i + 3] = 255;
    }
    const enc = async (draw, cw, ch) => { const c = new OffscreenCanvas(cw, ch); draw(c.getContext('2d')); const bl = await c.convertToBlob({ type: 'image/png' }); const buf = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000)); return btoa(s); };
    const pair = await enc(x => { x.drawImage(A, 0, 0); x.drawImage(B, w + 16, 0); }, w * 2 + 16, h);
    const maskPng = await enc(x => x.putImageData(mask, 0, 0), w, h);
    return { same, noise, cont, total: w * h, pair, mask: maskPng };
  }, { a, a2, b, boxes: contentBoxes, y });
}
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const webp = (b64, out) => { const tmp = path.join(os.tmpdir(), `gw-${process.pid}-${Math.random().toString(36).slice(2)}.png`); fs.writeFileSync(tmp, Buffer.from(b64, 'base64')); execFileSync('cwebp', ['-quiet', '-resize', '1200', '0', '-q', '70', tmp, '-o', out]); fs.rmSync(tmp); };

const result = { product, when: new Date().toISOString(), viewport: [W, H], probed: names.length, probe: Object.fromEntries(Object.entries(probe).map(([v, rgb]) => [v, '#' + rgb.map(hex).join('')])), screens: [], errors };
for (const s of screens) {
  const t0 = Date.now();
  try {
    const n1 = await load(s.url);
    // the alpha each token has in this mode, so a translucent role stays translucent under the probe
    const alpha = await n1.evaluate(({ names, crit }) => {
      const host = crit ? [...document.querySelectorAll('*')].find(e => e.shadowRoot && getComputedStyle(e).getPropertyValue('--cm-base')) : document.documentElement;
      if (!host) return { _missing: true };
      const cs = getComputedStyle(host); const probe = document.createElement('i'); document.body.appendChild(probe); const a = {}; const live = [];
      const chan = [];
      for (const v of names) { const val = cs.getPropertyValue(v).trim(); if (!val) continue; if (/^\d+(\.\d+)? \d+(\.\d+)? \d+(\.\d+)?$/.test(val)) { chan.push(v); live.push(v); continue; } probe.style.color = ''; probe.style.color = val; if (!probe.style.color) continue; live.push(v); const m = getComputedStyle(probe).color.match(/rgba?\(([^)]+)\)/); const parts = m ? m[1].split(/[ ,/]+/).filter(Boolean) : []; a[v] = parts.length > 3 ? +parts[3] : 1; }
      probe.remove(); return { a, live, chan };
    }, { names, crit: product === 'crittable' });
    const steps1 = await act(n1, s.act);
    const height = await n1.evaluate(() => document.documentElement.scrollHeight);
    const ys = [0, H, 2 * H].filter(y => y === 0 || y < height - H / 3);
    const snapA = await n1.evaluate(SNAP);
    const shotsA = await shots(n1, ys);
    await n1.close();
    const n2 = await load(s.url); await act(n2, s.act);
    const shotsA2 = await shots(n2, ys); await n2.close();
    const p = await load(s.url, { probe, alpha: alpha.a || {}, chan: alpha.chan || [], sel: SEL[product], shadow: product === 'crittable' });
    await act(p, s.act);
    const snapB = await p.evaluate(SNAP);
    const shotsB = await shots(p, ys);
    // computed-style diff
    const bmap = new Map(snapB.els.map(e => [e.key, e]));
    const unchanged = [], landed = [];
    for (const e of snapA.els) {
      const b = bmap.get(e.key); if (!b) continue;
      for (const [prop, va] of Object.entries(e.props)) {
        const vb = b.props[prop]; if (vb === undefined) continue;
        if (prop === 'background-image-url') continue;
        if (va === vb) { if (/^rgba\(\d+, \d+, \d+, 0\)$/.test(va) || (prop === 'box-shadow' && /rgba\(0, 0, 0, 0\)/.test(va))) continue; unchanged.push({ key: e.key, desc: e.desc, prop, value: va, box: e.box, text: e.text, shadow: e.shadow }); }
        else { const m = vb.match(/rgba?\((\d+), (\d+), (\d+)/); const v = m && rev[`${m[1]},${m[2]},${m[3]}`]; if (v && /color|fill|stroke/.test(prop)) landed.push({ key: e.key, desc: e.desc, prop, v, box: e.box }); }
      }
    }
    // rule sources for the unchanged ones (from the probe page, where the same rules apply)
    const why = unchanged.length ? await p.evaluate(a => window.__gwWhy(a), unchanged.map(u => ({ key: u.key, prop: u.prop }))) : [];
    unchanged.forEach((u, i) => { u.why = why[i]; });
    await p.close();
    const px = [];
    for (let i = 0; i < ys.length; i++) {
      const c = await compare(shotsA[i], shotsA2[i], shotsB[i], snapA.content.filter(c => c.tag !== 'canvas').map(c => c.box), ys[i]);
      const base = `${product}-${slug(s.label)}-${i}`;
      webp(c.pair, path.join(IMG, `${base}-pair.webp`));
      webp(c.mask, path.join(IMG, `${base}-mask.webp`));
      px.push({ y: ys[i], unchangedPct: +(100 * c.same / c.total).toFixed(1), noisePct: +(100 * c.noise / c.total).toFixed(1), contentPct: +(100 * c.cont / c.total).toFixed(1), pair: `${base}-pair.webp`, mask: `${base}-mask.webp` });
    }
    result.screens.push({ ...s, opened: steps1, live: alpha.live?.length, chan: alpha.chan, missingHost: !!alpha._missing, ys, px, unchanged, landed, content: snapA.content, secs: Math.round((Date.now() - t0) / 1000) });
    console.log(`${s.label}: ${unchanged.length} unchanged props, ${landed.length} landed, px ${px.map(x => x.unchangedPct + '%').join('/')} (${Math.round((Date.now() - t0) / 1000)}s)`);
  } catch (e) { result.screens.push({ ...s, error: String(e).slice(0, 300) }); console.log(`${s.label}: ERROR ${e}`); }
}
result.tokens = cand.map(c => ({ ...c, role: cls[`${c.set}.${c.name}`]?.role || cls[`${c.set}.${c.name}`]?.ns || cls[`${c.set}.${c.name}`]?.kind }));
fs.writeFileSync(path.join(OUT, `${product}.json`), JSON.stringify(result, null, 1));
console.log(`wrote ${path.join(OUT, product + '.json')}; probed ${names.length} custom properties`);
await browser.close();
