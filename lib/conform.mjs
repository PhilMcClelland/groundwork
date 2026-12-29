// Conformance checks shared by scripts/conformance.mjs: product-neutral measurements of the outcomes in
// contract/interactive.md, overlay.md, and feedback.md. Each check drives a real page and returns
// { id: [result, note] } where result is 'pass' | 'fail' | 'n/a'. Nothing here knows a product; the per-product
// cases in scripts/conformance.mjs say what to open and where.
import fs from 'node:fs';
import path from 'node:path';

// Outcome ids, read from the contract files so the runner can't report an id the contract doesn't define.
// The contract files with outcome ids. The Ledger's (LG) is measured on the products by scripts/ledger-baseline.mjs, not
// the product runner, so the product matrix asks for the element contracts only (scripts/conformance.mjs).
export const ELEMENT_CONTRACTS = ['interactive.md', 'overlay.md', 'feedback.md', 'combobox.md', 'choice.md', 'textfield.md'];
export const CONTRACTS = [...ELEMENT_CONTRACTS, 'ledger.md', 'indexrow.md', 'swiperow.md'];
export function contractIds(dir, files = CONTRACTS) {
  const ids = {};
  for (const f of files) {
    const text = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of text.matchAll(/^- \*\*([A-Z]+-\d+) ([^*]+?)\.\*\*/gm)) ids[m[1]] = { title: m[2], file: f };
  }
  return ids;
}

// In-page helpers, installed by an init script as window.__gw. Deep: they walk open shadow roots.
export const PAGE_HELPERS = () => {
  const deepActive = () => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a; };
  const up = el => el.parentElement || (el.getRootNode() instanceof ShadowRoot ? el.getRootNode().host : null);
  const within = (el, root) => { for (let n = el; n; n = up(n)) if (n === root) return true; return false; };
  const desc = el => { if (!el) return 'null'; if (el === document.body) return 'body'; let s = el.tagName.toLowerCase(); if (el.id) s += '#' + el.id; const c = (typeof el.className === 'string' ? el.className : el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 3); if (c.length) s += '.' + c.join('.'); const r = el.getAttribute('role'); if (r) s += `[role=${r}]`; const t = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30); return t ? `${s} "${t}"` : s; };
  const all = (root = document) => { const out = []; const walk = r => { for (const el of r.querySelectorAll('*')) { out.push(el); if (el.shadowRoot) walk(el.shadowRoot); } }; walk(root); if (root.shadowRoot) walk(root.shadowRoot); return out; };
  const visible = el => { const r = el.getBoundingClientRect(); if (r.width * r.height === 0) return false; try { return el.checkVisibility({ opacityProperty: true, visibilityProperty: true }); } catch { return true; } };
  const NATIVE = el => (el.tagName === 'A' && el.hasAttribute('href')) || ['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'SUMMARY'].includes(el.tagName) || el.isContentEditable;
  const IROLES = new Set(['button', 'link', 'tab', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'switch', 'checkbox', 'radio', 'combobox', 'slider', 'treeitem', 'gridcell', 'row', 'textbox', 'searchbox', 'spinbutton']);
  // Svelte 5 keeps delegated handlers under an own Symbol(events) property: { click, keydown, ... }
  const svelteEvents = el => { for (const sy of Object.getOwnPropertySymbols(el)) if (sy.description === 'events') { const v = el[sy]; return v instanceof Map ? [...v.keys()] : Object.keys(v || {}); } return []; };
  const reactProps = el => { for (const k in el) if (k.startsWith('__reactProps$')) return el[k]; return null; };
  // evidence that an element itself handles a click: a framework prop or a property handler (vanilla listeners are
  // found over CDP by the caller)
  const clickEvidence = el => {
    const rp = reactProps(el); const ev = [];
    // A React onClick whose whole body is e.stopPropagation() keeps a click from reaching an ancestor (a row); it is
    // not a control (the same exemption as Snowlands' no-raw-control lint). Read from the dev build's handler source.
    const guardOnly = f => typeof f === 'function' && /^(?:function\s*\w*)?\s*\(?\s*(\w+)\s*\)?\s*(?:=>)?\s*\{?\s*\1\.stopPropagation\(\)\s*;?\s*\}?$/.test(String(f).trim());
    if (rp && ((rp.onClick && !guardOnly(rp.onClick)) || rp.onMouseDown || rp.onPointerDown || rp.onMouseUp)) ev.push('react onClick');
    const sv = svelteEvents(el); if (sv.some(k => /^(click|pointerdown|mousedown)$/.test(k))) ev.push('svelte onclick');
    if (typeof el.onclick === 'function' && !rp) ev.push('onclick');   // React sets a no-op onclick on every element it gives an onClick (iOS click delegation)
    return ev;
  };
  const keyEvidence = el => { const rp = reactProps(el); return !!((rp && (rp.onKeyDown || rp.onKeyUp || rp.onKeyPress)) || svelteEvents(el).some(k => /^key/.test(k)) || typeof el.onkeydown === 'function'); };
  const focusLook = el => {
    const pick = cs => ['outline-style', 'outline-width', 'outline-color', 'outline-offset', 'box-shadow', 'background-color', 'background-image', 'border-top-color', 'border-bottom-color', 'border-left-color', 'text-decoration-line', 'color', 'opacity', 'transform'].map(p => cs.getPropertyValue(p)).join('|');
    return [null, '::before', '::after'].map(ps => { const cs = getComputedStyle(el, ps); return ps && (cs.content === 'none' || cs.content === 'normal') ? '' : pick(cs) + (ps ? '|' + cs.content + '|' + cs.display : ''); }).join('§');
  };
  // IE-10: the focus ring's painted box and whatever clips it, for the focused element (focus it after a keystroke so
  // :focus-visible applies). The ring is what changes on focus: an outline (width + offset per side; a negative offset
  // draws it inset), or the non-inset box-shadows (spread + blur, shifted by their offsets). It is looked for on the
  // element, then on its three nearest ancestors (a wrapper lit by :focus-within or :has(:focus-visible)); a ring drawn
  // some other way (a background, a border, a pseudo-element) is not judged here (IE-4 sees it). Transitions are
  // finished before each read, so a ring that fades in is read at its end.
  const settle = el => { for (const a of el.getAnimations?.() || []) try { a.finish(); } catch {} };
  const RINGP = ['outline-style', 'outline-width', 'outline-offset', 'outline-color', 'box-shadow'];
  const ringProps = el => { settle(el); const cs = getComputedStyle(el); return Object.fromEntries(RINGP.map(p => [p, cs.getPropertyValue(p)])); };
  const shadowList = v => {
    const out = []; let depth = 0, cur = '';
    for (const ch of v) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) { out.push(cur); cur = ''; } else cur += ch; }
    if (cur.trim()) out.push(cur);
    return out.map(s => { const inset = /\binset\b/.test(s); const n = s.replace(/[a-z-]+\([^)]*\)/gi, ' ').match(/-?[\d.]+px|\b0\b/g) || []; const [x = 0, y = 0, blur = 0, spread = 0] = n.map(parseFloat); return { inset, x, y, blur, spread }; });
  };
  const isTop = n => { try { return n.matches(':popover-open, dialog:modal, :fullscreen'); } catch { return false; } };
  const cbAbs = cs => cs.position !== 'static' || cbFixed(cs);
  const cbFixed = cs => cs.transform !== 'none' || cs.filter !== 'none' || cs.perspective !== 'none' || (cs.backdropFilter || 'none') !== 'none' || /paint|layout|strict|content/.test(cs.contain) || /transform|filter|perspective/.test(cs.willChange) || (cs.containerType || 'normal') !== 'normal';
  const modeOf = cs => cs.position === 'absolute' ? 'abs' : cs.position === 'fixed' ? 'fixed' : 'flow';
  // What clips n's painting: every ancestor whose overflow (per axis), paint containment, or clip-path cuts it, walked
  // as the browser does: an overflow clips only descendants whose containing-block chain passes through it (an
  // absolutely positioned box escapes a static clipper below its containing block, a fixed one escapes all but a
  // transform-like one), clip-path clips everything inside, and the walk stops at a top-layer element (a popover or a
  // modal dialog), whose own box clips but whose ancestors don't. Scrollers are judged on their scroll range, not the
  // current scroll position: an outline or shadow never adds to the scroll range, so a ring past the range is cut at
  // every scroll position (the clipped ring of a control flush with a footer's edge), while one merely scrolled out of
  // view is not. Last comes the page: its scroll range, or the viewport when the chain is fixed or in the top layer.
  const clippers = p => {
    const out = []; const pcs = getComputedStyle(p); let mode = modeOf(pcs), fixedCtx = mode === 'fixed' || isTop(p);
    const pad = (n, cs) => { const r = n.getBoundingClientRect(); const l = r.left + n.clientLeft, t = r.top + n.clientTop; return { l, t, r: l + n.clientWidth, b: t + n.clientHeight }; };
    if (!isTop(p)) for (let n = up(p); n && n !== document.body && n !== document.documentElement; n = up(n)) {
      const cs = getComputedStyle(n);
      if (cs.clipPath !== 'none') { const r = n.getBoundingClientRect(); out.push({ n, why: 'clip-path (as its border box)', x: true, y: true, box: { l: r.left, t: r.top, r: r.right, b: r.bottom } }); }
      const chain = mode === 'flow' || (mode === 'abs' && cbAbs(cs)) || (mode === 'fixed' && cbFixed(cs));
      if (chain) {
        const ox = cs.overflowX !== 'visible', oy = cs.overflowY !== 'visible', paint = /paint|strict|content/.test(cs.contain) || cs.contentVisibility === 'auto';
        if (ox || oy || paint) {
          let box = pad(n, cs); const vis = { ...box }; const scrolls = v => /auto|scroll/.test(v), sx = scrolls(cs.overflowX), sy = scrolls(cs.overflowY);
          if (sx) { box.l -= n.scrollLeft; box.r = box.l + n.scrollWidth; }
          if (sy) { box.t -= n.scrollTop; box.b = box.t + n.scrollHeight; }
          if (cs.overflowX === 'clip' || cs.overflowY === 'clip') { const m = parseFloat(cs.overflowClipMargin) || 0; if (cs.overflowX === 'clip') { box.l -= m; box.r += m; } if (cs.overflowY === 'clip') { box.t -= m; box.b += m; } }
          out.push({ n, why: paint && !ox && !oy ? `contain: ${cs.contain || 'paint'}` : `overflow ${cs.overflowX === cs.overflowY ? cs.overflowX : cs.overflowX + ' ' + cs.overflowY}`, x: ox || paint, y: oy || paint, box, vis, sx, sy });
        }
        mode = modeOf(cs); if (mode === 'fixed') fixedCtx = true;
      }
      if (isTop(n)) { fixedCtx = true; break; }
    }
    const de = document.documentElement, vw = de.clientWidth, vh = de.clientHeight;
    out.push(fixedCtx ? { n: null, why: 'the viewport', x: true, y: true, box: { l: 0, t: 0, r: vw, b: vh } } : { n: null, why: 'the page (its scroll range)', x: true, y: true, box: { l: -scrollX, t: -scrollY, r: Math.max(vw, de.scrollWidth) - scrollX, b: Math.max(vh, de.scrollHeight) - scrollY } });
    return out;
  };
  const ringOf = el => {
    const cands = [el]; for (let n = up(el), k = 0; n && k < 3 && n !== document.body && !isTop(n); n = up(n), k++) cands.push(n);
    const on = cands.map(ringProps);
    el.blur(); const off = cands.map(ringProps); el.focus({ preventScroll: true }); cands.forEach(settle);
    for (let i = 0; i < cands.length; i++) {
      const a = on[i], b = off[i], ext = { t: -Infinity, r: -Infinity, b: -Infinity, l: -Infinity }, how = [];
      const grow = (s, v) => { ext[s] = Math.max(ext[s], v); };
      if (a['outline-style'] !== 'none' && ['outline-style', 'outline-width', 'outline-offset', 'outline-color'].some(k => a[k] !== b[k])) {
        let w = parseFloat(a['outline-width']) || 0; if (a['outline-style'] === 'auto') w = Math.max(w, 2);   // Chrome's auto ring: about 2px outside
        const o = parseFloat(a['outline-offset']) || 0;
        if (w > 0) { for (const s of 'trbl') grow(s, w + o); how.push(`outline ${w}px at offset ${o}px`); }
      }
      if (a['box-shadow'] !== b['box-shadow'] && a['box-shadow'] !== 'none') {
        // an inset shadow paints inside the border box: it is cut only where the element itself is
        const sh = shadowList(a['box-shadow']);
        for (const s of sh) { if (s.inset) { for (const k of 'trbl') grow(k, 0); continue; } const g = s.blur + s.spread; grow('t', g - s.y); grow('b', g + s.y); grow('l', g - s.x); grow('r', g + s.x); }
        if (sh.length) how.push(`box-shadow ${sh.map(s => `${s.inset ? 'inset ' : ''}${s.spread}px spread${s.blur ? ` + ${s.blur}px blur` : ''}`).join(', ')}`);
      }
      if (!how.length) continue;
      const p = cands[i], r = p.getBoundingClientRect();
      const box = { l: r.left - ext.l, t: r.top - ext.t, r: r.right + ext.r, b: r.bottom + ext.b };
      const cut = [];
      // innermost clipper first. Past a scroller, the ring is judged where scrolling that scroller would bring it into
      // its view (nearest edge), since the scroller's content beyond its own box never reaches an outer clipper
      let dx = 0, dy = 0;
      for (const c of clippers(p)) {
        const b = { l: box.l + dx, r: box.r + dx, t: box.t + dy, b: box.b + dy };
        const d = { t: c.y ? c.box.t - b.t : 0, b: c.y ? b.b - c.box.b : 0, l: c.x ? c.box.l - b.l : 0, r: c.x ? b.r - c.box.r : 0 };
        const sides = Object.entries(d).filter(([, v]) => v > 0.5).map(([s, v]) => `${{ t: 'top', b: 'bottom', l: 'left', r: 'right' }[s]} ${Math.round(v * 10) / 10}px`);
        if (sides.length) cut.push(`${sides.join(', ')} by ${c.n ? desc(c.n).slice(0, 40) : ''}${c.n ? ' (' + c.why + ')' : c.why}`);
        const into = (lo, hi, vlo, vhi) => lo < vlo || hi - lo > vhi - vlo ? vlo - lo : hi > vhi ? vhi - hi : 0;
        if (c.sx) dx += into(Math.max(b.l, c.box.l), Math.min(b.r, c.box.r), c.vis.l, c.vis.r);
        if (c.sy) dy += into(Math.max(b.t, c.box.t), Math.min(b.b, c.box.b), c.vis.t, c.vis.b);
      }
      return { painter: p === el ? 'itself' : desc(p).slice(0, 40), how: how.join(' and '), cut };
    }
    return null;
  };
  window.__gw = { deepActive, up, within, desc, all, visible, NATIVE, IROLES, reactProps, clickEvidence, keyEvidence, focusLook, ringOf, picks: [] };
};

// Accessible role and name from Chrome's own accessibility tree (not an approximation).
export async function axOf(page, cdp, exprIndexes) {
  const out = [];
  for (const i of exprIndexes) {
    try {
      const { result } = await cdp.send('Runtime.evaluate', { expression: `window.__gw.picks[${i}]` });
      if (!result.objectId) { out.push(null); continue; }
      const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { objectId: result.objectId, fetchRelatives: false });
      const n = nodes.find(x => !x.ignored) || nodes[0];
      out.push({ role: n?.role?.value || '', name: (n?.name?.value || '').trim(), ignored: !!n?.ignored });
    } catch (e) { out.push(null); }
  }
  return out;
}

// Listener types attached directly to the element (vanilla pages; React and Svelte delegate, so their evidence comes
// from PAGE_HELPERS.clickEvidence instead).
export async function listenersOf(cdp, i) {
  try {
    const { result } = await cdp.send('Runtime.evaluate', { expression: `window.__gw.picks[${i}]` });
    const { listeners } = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId, depth: 0 });
    return [...new Set(listeners.map(l => l.type))];
  } catch { return []; }
}

// ---- paint: what is drawn on top, not what takes the click (contract/overlay.md, "How on top is measured") --------
// Hit testing (elementFromPoint, elementsFromPoint) skips inert content and pointer-events:none, and everything outside
// a modal <dialog> is inert, so it can't see what paints over a modal (or that a top-layer flight paints over one).
// This reads Chrome's own paint order instead: DOMSnapshot's per-layout-node paintOrders (stacking contexts and the
// top layer resolved by the browser), with the top layer's order from DOM.getTopLayerElements.
// paintOver(page, cdp, { target, allow, modal }) → which nodes outside `target` paint over its box.
//   target: a page expression for the element (e.g. 'window.__gw.dlg'); allow: an expression for an array of elements
//   whose subtrees may paint over it (a declared flight or toast region); modal: true for DLG-13, which also allows
//   the layers the contract puts above a modal (below). Without it, anything over the target counts (TL-3, toasts).
//   Returns { covers: [desc], allowed: [desc (why)], inTopLayer, vt } or null if the target isn't laid out.
// A node counts as painting when it is visible, its effective opacity is above 0.02, and it draws something: text, a
// replaced element (img, video, canvas, svg, iframe, form fields), a background colour or image, a border, or a box
// shadow. A transparent full-viewport wrapper doesn't count. A canvas, image, or svg with no box paint of its own is
// confirmed by pixels (pixelShare below), since it may be clear where it overlaps. Always allowed: the target's own subtree and the `allow`
// subtrees; with `modal`, also a later top-layer entry (a dialog, menu, popover, or flight shown after it) and a live
// region (a toast, TL-1).
// Not seen: ::view-transition pseudo-elements (they paint above everything, the snapshot doesn't list them), so a
// running view transition is reported in `vt`; ::backdrop isn't listed either (a later entry's backdrop is allowed).
const SNAP_STYLES = ['visibility', 'opacity', 'background-color', 'background-image', 'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-color', 'box-shadow', 'color'];
const REPLACED = new Set(['IMG', 'VIDEO', 'CANVAS', 'svg', 'SVG', 'IFRAME', 'INPUT', 'TEXTAREA', 'SELECT', 'OBJECT', 'EMBED', 'PICTURE']);
const alphaOf = c => { if (!c || c === 'transparent') return 0; const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return 1; const p = m[1].split(/[\s,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
async function backendIdsOf(cdp, expr) {
  const { result } = await cdp.send('Runtime.evaluate', { expression: `(() => { const v = (${expr}); return v == null ? [] : Array.isArray(v) ? v.filter(Boolean) : [v]; })()` });
  if (!result.objectId) return [];
  const { result: props } = await cdp.send('Runtime.getProperties', { objectId: result.objectId, ownProperties: true });
  const ids = [];
  for (const p of props) if (/^\d+$/.test(p.name) && p.value?.objectId) { try { const { node } = await cdp.send('DOM.describeNode', { objectId: p.value.objectId }); ids.push(node.backendNodeId); } catch {} }
  return ids;
}
export async function paintOver(page, cdp, { target, allow = null, modal = false }) {
  const [tid] = await backendIdsOf(cdp, target);
  if (!tid) return null;
  const allowIds = new Set(allow ? await backendIdsOf(cdp, allow) : []);
  await cdp.send('DOM.getDocument', { depth: 0 });
  const tl = [];
  try { const { nodeIds } = await cdp.send('DOM.getTopLayerElements'); for (const id of nodeIds) { const { node } = await cdp.send('DOM.describeNode', { nodeId: id }); if (!node.pseudoType) tl.push(node.backendNodeId); } } catch {}
  const vt = await page.evaluate(() => !!document.activeViewTransition).catch(() => false);
  const snap = await cdp.send('DOMSnapshot.captureSnapshot', { computedStyles: SNAP_STYLES, includePaintOrder: true });
  const doc = snap.documents[0], S = i => (i >= 0 ? snap.strings[i] : ''), N = doc.nodes, L = doc.layout;
  const idx = new Map(N.backendNodeId.map((b, i) => [b, i]));
  const lay = new Map(L.nodeIndex.map((n, i) => [n, i]));
  const t = idx.get(tid); const tl0 = lay.get(t);
  if (t == null || tl0 == null) return null;
  const attrs = n => { const a = N.attributes[n] || [], o = {}; for (let k = 0; k < a.length; k += 2) o[S(a[k])] = S(a[k + 1]); return o; };
  const style = i => Object.fromEntries(SNAP_STYLES.map((k, j) => [k, S(L.styles[i][j])]));
  const parent = n => N.parentIndex[n];
  const inSub = (n, root) => { for (let x = n; x >= 0; x = parent(x)) if (x === root) return true; return false; };
  const tlRank = n => { for (let x = n; x >= 0; x = parent(x)) { const r = tl.indexOf(N.backendNodeId[x]); if (r >= 0) return r; } return -1; };
  const allowedBy = n => { for (let x = n; x >= 0; x = parent(x)) if (allowIds.has(N.backendNodeId[x])) return true; return false; };
  const live = n => { for (let x = n; x >= 0; x = parent(x)) { const a = attrs(x); if (/^(status|alert|log)$/.test(a.role || '') || (a['aria-live'] && a['aria-live'] !== 'off')) return true; } return false; };
  const opacity = n => { let o = 1; for (let x = N.nodeType[n] === 3 ? parent(n) : n; x >= 0; x = parent(x)) { const li = lay.get(x); if (li != null) o *= parseFloat(style(li).opacity || '1'); } return o; };
  const paintsBox = i => {
    const s = style(i);
    if (alphaOf(s['background-color']) > 0 || (s['background-image'] && s['background-image'] !== 'none')) return true;
    if (['top', 'right', 'bottom', 'left'].some(k => parseFloat(s[`border-${k}-width`]) > 0) && alphaOf(s['border-top-color']) > 0) return true;
    return !!s['box-shadow'] && s['box-shadow'] !== 'none';
  };
  const paints = (i, n) => {
    const s = style(i);
    if (s.visibility !== 'visible' || opacity(n) <= 0.02) return false;
    if (N.nodeType[n] === 3) return S(L.text[i]).trim() !== '' && alphaOf(s.color) > 0;
    return REPLACED.has(S(N.nodeName[n])) || paintsBox(i);
  };
  const desc = n => { if (N.nodeType[n] === 3) n = parent(n); const a = attrs(n); let d = S(N.nodeName[n]).toLowerCase(); if (a.id) d += '#' + a.id; const c = (a.class || '').trim().split(/\s+/).filter(Boolean).slice(0, 3); if (c.length) d += '.' + c.join('.'); if (a.role) d += `[role=${a.role}]`; if (a.popover != null) d += '[popover]'; return d; };
  // report each painter by its outermost painting ancestor in the same paint layer, so one card isn't twenty rows
  const owner = (n, po) => { let o = n; for (let x = parent(n); x >= 0; x = parent(x)) { const li = lay.get(x); if (li == null || L.paintOrders[li] !== po) break; if (paints(li, x)) o = x; } return o; };
  const [tx, ty, tw, th] = L.bounds[tl0], tpo = L.paintOrders[tl0], trank = tlRank(t);
  const covers = new Map(), allowed = new Map(), only = new Map();
  for (let i = 0; i < L.nodeIndex.length; i++) {
    const n = L.nodeIndex[i], po = L.paintOrders[i];
    if (!(po > tpo) || inSub(n, t)) continue;
    const [x, y, w, h] = L.bounds[i];
    const ix = Math.min(x + w, tx + tw) - Math.max(x, tx), iy = Math.min(y + h, ty + th) - Math.max(y, ty);
    if (ix < 2 || iy < 2 || !paints(i, n)) continue;
    const r = tlRank(n), d = desc(owner(n, po));
    if (allowedBy(n)) allowed.set(d, 'declared');
    else if (modal && r >= 0 && r > trank) allowed.set(d, 'later top-layer entry');
    else if (modal && live(n)) allowed.set(d, 'toast, in a live region');
    else if (!covers.has(d)) { const o = owner(n, po), oi = lay.get(o); covers.set(d, { o, oi, replacedOnly: REPLACED.has(S(N.nodeName[o])) && !paintsBox(oi) }); }
  }
  // A canvas, image, or svg can be transparent where it overlaps (a rain layer over the page): its styles can't say, so
  // pixels decide. The overlap is screenshotted with the element shown and hidden; it covers if hiding it changes more
  // than PIXEL_SHARE of the overlap's pixels.
  const thin = [];
  for (const [d, c] of covers) {
    if (!c.replacedOnly) continue;
    const [x, y, w, h] = L.bounds[c.oi];
    const vw = await page.evaluate(() => [innerWidth, innerHeight]);
    const x0 = Math.max(x, tx) - (doc.scrollOffsetX || 0), y0 = Math.max(y, ty) - (doc.scrollOffsetY || 0), x1 = Math.min(x + w, tx + tw) - (doc.scrollOffsetX || 0), y1 = Math.min(y + h, ty + th) - (doc.scrollOffsetY || 0);
    const clip = { x: Math.max(0, Math.ceil(x0)), y: Math.max(0, Math.ceil(y0)) }; clip.width = Math.min(vw[0], Math.floor(x1)) - clip.x; clip.height = Math.min(vw[1], Math.floor(y1)) - clip.y;
    if (clip.width < 2 || clip.height < 2) continue;
    const share = await pixelShare(page, cdp, N.backendNodeId[c.o], clip).catch(() => null);
    if (share != null && share < PIXEL_SHARE) { covers.delete(d); thin.push(`${d} (${Math.round(share * 1000) / 10}% of the overlap's pixels)`); }
    else if (share != null) c.share = share;
  }
  return { covers: [...covers].map(([d, c]) => c.share != null ? `${d} (${Math.round(c.share * 100)}% of the overlap's pixels)` : d), allowed: [...allowed].map(([d, why]) => `${d} (${why})`), thin, inTopLayer: trank >= 0, vt };
}
// Share of the clip's pixels that change when the node is hidden (visibility: hidden, restored at once). Decoded in the
// page from the screenshots' bytes (createImageBitmap on a Blob, so a strict img-src CSP doesn't block it).
export const PIXEL_SHARE = 0.05;
async function pixelShare(page, cdp, backendNodeId, clip) {
  const { object } = await cdp.send('DOM.resolveNode', { backendNodeId });
  const vis = async v => (await cdp.send('Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: 'function (v) { const o = this.style.visibility; this.style.visibility = v; return o; }', arguments: [{ value: v }], returnByValue: true })).result.value;
  const shown = await page.screenshot({ clip });
  const was = await vis('hidden');
  let hidden; try { hidden = await page.screenshot({ clip }); } finally { await vis(was); }
  return page.evaluate(async ([a, b]) => {
    const px = async b64 => { const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const bm = await createImageBitmap(new Blob([bytes], { type: 'image/png' })); const c = new OffscreenCanvas(bm.width, bm.height); const x = c.getContext('2d'); x.drawImage(bm, 0, 0); return x.getImageData(0, 0, bm.width, bm.height).data; };
    const [p, q] = await Promise.all([px(a), px(b)]); let n = 0;
    for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 24) n++;
    return n / (p.length / 4);
  }, [shown.toString('base64'), hidden.toString('base64')]);
}
export const paintNote = p => !p ? 'not laid out' : (p.covers.length ? `PAINTED OVER by ${p.covers.slice(0, 4).join(', ')}${p.covers.length > 4 ? ` and ${p.covers.length - 4} more` : ''}` : 'nothing outside it paints over its box') + (p.allowed.length ? `; above it by design: ${p.allowed.slice(0, 3).join(', ')}` : '') + (p.thin?.length ? `; overlapping but mostly clear there: ${p.thin.slice(0, 2).join(', ')}` : '') + (p.vt ? '; a view transition was running (its pseudo-elements are not measured)' : '');

// IE-1/2/5: every element with click evidence that is not a native control. `vanilla` adds CDP listener evidence.
export async function scanClickables(page, cdp, { vanilla = false, scope = null } = {}) {
  const cands = await page.evaluate(({ scope }) => {
    const g = window.__gw; g.picks = [];
    const root = scope ? document.querySelector(scope) : document;
    const rows = [];
    for (const el of g.all(root || document)) {
      if (!g.visible(el) || g.NATIVE(el)) continue;
      if (el.closest && el.closest('button, a[href], summary')) continue;   // inside a native control: the control is the target
      let hid = false; for (let n = el; n; n = g.up(n)) if (n.getAttribute && n.getAttribute('aria-hidden') === 'true') { hid = true; break; }
      if (el.id === 'root' || el === document.body || el === document.documentElement || el.id === 'app') continue;   // framework root listeners
      let ev = g.clickEvidence(el);
      const cs = getComputedStyle(el); const pcs = g.up(el) ? getComputedStyle(g.up(el)) : null;
      const ptr = cs.cursor === 'pointer' && (!pcs || pcs.cursor !== 'pointer');
      // a wrapper whose handler only guards the native control inside it (stopPropagation): no pointer cursor, holds a control
      if (ev.length && cs.cursor !== 'pointer' && el.querySelector('button, a[href], input, select, textarea, [role=button], [role=checkbox]')) ev = [];
      if (!ev.length && !ptr) continue;
      g.picks.push(el);
      // An item of a composite widget (IE-1's exemption): its role, implicit for a <tr> in a grid, and the widget it
      // belongs to. Whether the widget's own keys reach it is proved by the case (summarizeClickables' composite).
      const box = el.closest && el.closest('[role=grid], [role=treegrid], [role=listbox], [role=menu], [role=tablist]');
      const role = el.getAttribute('role') || (el.tagName === 'TR' && box && /grid/.test(box.getAttribute('role')) ? 'row' : '');
      const item = box && ['row', 'gridcell', 'option', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'tab'].includes(role) ? box.getAttribute('role') : null;
      rows.push({ i: g.picks.length - 1, hidden: hid, kind: el.tagName.toLowerCase() + (role ? `[role=${role}]` : ''), desc: g.desc(el), ev, ptr, role, item, tabindex: el.getAttribute('tabindex'), tabIndex: el.tabIndex, key: g.keyEvidence(el) });
    }
    return rows;
  }, { scope });
  if (vanilla) for (const c of cands) {
    const types = await listenersOf(cdp, c.i);
    if (types.some(t => ['click', 'mousedown', 'pointerdown', 'pointerup', 'mouseup', 'touchend'].includes(t))) c.ev.push('listener ' + types.filter(t => /click|down|up|touch/.test(t)).join('/'));
    if (types.some(t => /^key/.test(t))) c.key = true;
  }
  return cands;
}

// IE-3/4/6 on the Tab order: walk Tab from the top of the page and inspect every stop.
export async function tabWalk(page, cdp, { max = 40, start = null, modes = true } = {}) {
  if (start) await start(); else { await page.evaluate(() => { document.activeElement?.blur?.(); window.scrollTo(0, 0); }); await page.mouse.click(1, 1).catch(() => {}); }
  const stops = []; const seen = new Set();
  for (let k = 0; k < max; k++) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(60);
    const s = await page.evaluate(() => {
      const g = window.__gw; const a = g.deepActive();
      if (!a || a === document.body) return null;
      const on = g.focusLook(a);
      const r = a.getBoundingClientRect();
      const id = g.desc(a) + '@' + Math.round(r.left) + ',' + Math.round(r.top + scrollY);
      a.blur(); const off = g.focusLook(a); a.focus({ preventScroll: true });
      g.picks.push(a);
      const inText = a.tagName === 'A' && getComputedStyle(a).display === 'inline' && /\S/.test((a.parentElement?.textContent || '').replace(a.textContent, ''));
      const ring = g.visible(a) ? g.ringOf(a) : null;
      return { i: g.picks.length - 1, id, desc: g.desc(a), visibleFocus: on !== off, w: Math.round(r.width), h: Math.round(r.height), shown: g.visible(a), inText, ring };
    });
    if (!s) break;
    if (seen.has(s.id)) break;
    seen.add(s.id); stops.push(s);
  }
  const ax = await axOf(page, cdp, stops.map(s => s.i));
  stops.forEach((s, j) => { s.role = ax[j]?.role; s.name = ax[j]?.name; });
  // IE-7/8/9 on the same page: a forced-colours walk from the same start, a 320 px reflow, links in running text
  if (modes) stops.modes = await pageModes(page, cdp, { start, max: Math.min(max, 20) });
  return stops;
}

export function summarizeTabWalk(stops, label) {
  const res = {};
  if (stops.modes) Object.assign(res, summarizeModes(stops.modes, label));
  if (!stops.length) { for (const id of ['IE-3', 'IE-4', 'IE-6']) res[id] = ['n/a', `${label}: no Tab stops reached`]; return res; }
  const hidden = stops.filter(s => !s.shown);
  const unnamed = stops.filter(s => s.shown && !s.name);
  const noRing = stops.filter(s => s.shown && !s.visibleFocus);
  const small = stops.filter(s => s.shown && !s.inText && (s.w < 24 || s.h < 24));
  const ex = a => a.slice(0, 3).map(s => s.desc.slice(0, 60)).join('; ');
  res['IE-3'] = [unnamed.length ? 'fail' : 'pass', `${label}: ${stops.length} Tab stops, ${unnamed.length} unnamed${unnamed.length ? ' (' + ex(unnamed) + ')' : ''}`];
  res['IE-4'] = [noRing.length ? 'fail' : 'pass', `${label}: ${noRing.length}/${stops.length} stops with no visible focus change${noRing.length ? ' (' + ex(noRing) + ')' : ''}${hidden.length ? `; ${hidden.length} stops land on hidden elements (${ex(hidden)})` : ''}`];
  res['IE-10'] = summarizeRings(stops.filter(s => s.shown).map(s => ({ desc: s.desc, ring: s.ring })), label);
  res['IE-6'] = [small.length ? 'fail' : 'pass', `${label}: ${small.length} targets under 24×24 (size only; the spacing exception is not measured)${small.length ? ' (' + small.slice(0, 3).map(s => `${s.desc.slice(0, 40)} ${s.w}×${s.h}`).join('; ') + ')' : ''}`];
  return res;
}

// IE-10 over a list of { desc, ring } (ring from __gw.ringOf: null when no outline or box-shadow ring is drawn).
export function summarizeRings(list, label) {
  const seen = new Set(); list = list.filter(x => !seen.has(x.desc) && seen.add(x.desc));
  const judged = list.filter(x => x.ring), cut = judged.filter(x => x.ring.cut.length), other = list.length - judged.length;
  if (!judged.length) return ['n/a', `${label}: ${list.length ? `none of ${list.length} focused controls draws its ring with an outline or a box-shadow` : 'no focused controls'} (not judged here)`];
  const ex = cut.slice(0, 3).map(x => `${x.desc.slice(0, 50)}: ${x.ring.how}${x.ring.painter !== 'itself' ? ' on ' + x.ring.painter : ''}, cut ${x.ring.cut[0]}${x.ring.cut.length > 1 ? ` (and by ${x.ring.cut.length - 1} outer clipper${x.ring.cut.length > 2 ? 's' : ''})` : ''}`).join(' | ');
  return [cut.length ? 'fail' : 'pass', `${label}: ${judged.length} focus rings measured, ${cut.length} clipped${cut.length ? ` (${ex}${cut.length > 3 ? ` | and ${cut.length - 3} more: ${cut.slice(3).map(x => x.desc.slice(0, 70)).join('; ')}` : ''})` : ''}${other ? `; ${other} drawn another way, not judged` : ''}`];
}

// IE-10 sweep: focus every focusable inside the open layer `scope`, each after a keystroke so :focus-visible applies,
// and read its ring. scope: '@content' (testMenu's open content), '@dlg' (testDialog's dialog), or a selector, matched
// through shadow roots (the last visible match). No eval: strict-CSP pages forbid it. Focus goes back where it was at
// the end, so the case goes on from the same state.
export async function ringSweep(page, scope) {
  await page.keyboard.press('Shift');
  const out = await page.evaluate(sel => {
    const g = window.__gw; const root = sel === '@content' ? g.content : sel === '@dlg' ? g.dlg : g.all().filter(e => e.matches(sel) && g.visible(e)).pop(); if (!root) return [];
    const was = g.deepActive(); const out = [];
    const focusable = el => (g.NATIVE(el) || el.hasAttribute('tabindex') || /^menuitem|^option$/.test(el.getAttribute('role') || '')) && !el.disabled && !el.closest('[inert]') && !(el.tagName === 'INPUT' && el.type === 'hidden') && g.visible(el);
    for (const el of g.all(root).filter(focusable)) { el.focus(); if (g.deepActive() !== el) continue; out.push({ desc: g.desc(el), ring: g.ringOf(el) }); }
    if (was && was !== document.body) was.focus({ preventScroll: true });
    return out;
  }, scope);
  await page.waitForTimeout(400);   // a tooltip shown by focusing its trigger closes after its grace (gw-tooltip: 150 ms)
  return out;
}

// composite: { ok, note } from the case, when it drove the widget by keyboard (ArrowDown moved to the next item, Enter or
// Space acted on it). Only then do the widget's items count as reached and keyed (IE-1's composite exemption): a role
// on its own proves nothing.
export function summarizeClickables(cands, label, { composite = null } = {}) {
  if (composite?.ok) cands = cands.map(c => c.item ? { ...c, tabIndex: 0, tabindex: '0', key: true } : c);
  const exempt = cands.filter(c => c.ev.length && c.hidden);
  const handled = cands.filter(c => c.ev.length && !c.hidden);
  const kinds = a => { const m = {}; for (const c of a) m[c.kind] = (m[c.kind] || 0) + 1; return Object.entries(m).sort((x, y) => y[1] - x[1]).map(([k, n]) => `${n} ${k}`).join(', '); };
  const tail = exempt.length ? `; ${exempt.length} aria-hidden pointer-only shortcut(s) exempt (${exempt.slice(0, 2).map(c => c.desc.slice(0, 40)).join('; ')})` : '';
  const res = {};
  if (!handled.length) { const n = cands.filter(c => !c.ev.length).length; for (const id of ['IE-1', 'IE-2', 'IE-5']) res[id] = ['pass', `${label}: no non-native element with a click handler${n ? ` (${n} cursor:pointer only, not counted)` : ''}${tail}`]; return res; }
  const unreach = handled.filter(c => c.tabIndex < 0 || c.tabindex === null);
  const nokey = handled.filter(c => !c.key);
  const norole = handled.filter(c => !c.role);
  const ex = a => a.slice(0, 3).map(c => c.desc.slice(0, 60) + ` (${c.ev[0]})`).join('; ');
  const comp = composite ? `; composite widget by keyboard: ${composite.note}` : '';
  res['IE-1'] = [unreach.length ? 'fail' : 'pass', `${label}: ${handled.length} non-native clickables (${kinds(handled)}), ${unreach.length} not in Tab order${unreach.length ? ` (${kinds(unreach)}): ` + ex(unreach) : ''}${tail}${comp}`];
  res['IE-2'] = [nokey.length ? 'fail' : 'pass', `${label}: ${nokey.length}/${handled.length} have no key handler${nokey.length ? ` (${kinds(nokey)}): ` + ex(nokey) : ''}`];
  res['IE-5'] = [norole.length ? 'fail' : 'pass', `${label}: ${norole.length}/${handled.length} have no role${norole.length ? ` (${kinds(norole)}): ` + ex(norole) : ''}`];
  return res;
}

// Native title= tooltips on visible elements (HT-2 fails for each: touch and keyboard never show them).
// Note text for HT-2 from a list of title= hits: elements, distinct title texts, examples.
export function titleNote(titles, what) {
  const distinct = [...new Set(titles.map(t => (t.match(/title="([^"]*)"/) || [, ''])[1].replace(/\d+/g, '#')))];
  return `${titles.length} ${what} carry native title= text they don't show (${distinct.length} distinct titles, digits folded)${titles.length ? ': ' + distinct.slice(0, 5).map(d => `"${d}"`).join(', ') : ''}`;
}

export async function titleTooltips(page, scope = null) {
  // Only titles that carry text the element doesn't already show or name (a title repeating the label hides nothing).
  return page.evaluate(scope => { const g = window.__gw; const norm = s => (s || '').toLowerCase().replace(/\s+/g, ' ').trim(); const root = scope ? g.all().filter(e => e.matches(scope) && g.visible(e)).pop() : document; if (!root) return []; return g.all(root).filter(el => el.hasAttribute('title') && el.getAttribute('title').trim() && !['IFRAME', 'svg', 'title', 'LINK', 'STYLE', 'ABBR'].includes(el.tagName) && g.visible(el)).filter(el => { const t = norm(el.getAttribute('title')); const shown = norm((el.getAttribute('aria-label') || '') + ' ' + (el.innerText || el.textContent || '')); return !shown.includes(t.replace(/\s*\(.*\)$/, '')); }).map(el => g.desc(el) + ` title="${el.getAttribute('title').slice(0, 40)}"`); }, scope);
}

// An open() for testDialog: marks the trigger (so focus return can be checked), then clicks it, or presses a key with
// focus where it is (the trigger is then whatever had focus).
export const openBy = (page, locator) => async () => { await locator.evaluate(el => { window.__gw.triggerEl = el; }); await locator.click(); };
export const openByKey = (page, key) => async () => { await page.evaluate(() => { window.__gw.triggerEl = window.__gw.deepActive(); }); await page.keyboard.press(key); };

// ---- overlays -------------------------------------------------------------------------------------------------
// Finds the topmost open dialog-like layer (deep). Returns its index in __gw.picks, or -1.
const FIND_DIALOG = (sel) => {
  const g = window.__gw;
  const c = g.all().filter(el => (sel ? el.matches(sel) : (el.matches('[role=dialog], [role=alertdialog], dialog[open]'))) && g.visible(el));
  if (!c.length) return -1;
  const el = c[c.length - 1]; g.picks.push(el); return g.picks.length - 1;
};

// Where focus ends up after a close: polled for up to 1.5 s, since some products return focus after an exit motion.
async function settleFocus(page) {
  let r;
  for (let k = 0; k < 8; k++) { r = await page.evaluate(() => { const g = window.__gw; const a = g.deepActive(); return { same: a === g.triggerEl || (g.triggerEl && !g.triggerEl.isConnected && a && a !== document.body), a: g.desc(a), gone: g.triggerEl ? !g.triggerEl.isConnected : false }; }); if (r.same) break; await page.waitForTimeout(200); }
  if (r.gone) r.a += ' (the trigger was re-rendered)';
  return r;
}

// Full Dialog/Sheet run. open(): opens it from its real trigger (and leaves focus on the trigger before opening).
// sel: selector for the dialog root (default any role=dialog/dialog[open]). reopen between dismissal routes.
export async function testDialog(page, cdp, { open, sel = null, label, closeSel = null, scrollable = true, modal = true, modes = true, paintAllow = null }) {
  const R = {};
  const isOpen = async () => (await page.evaluate(FIND_DIALOG, sel)) >= 0;
  // 1. open
  await page.evaluate(() => window.scrollTo(0, 200));
  await open();
  await page.waitForTimeout(500);
  const trig = await page.evaluate(() => window.__gw.desc(window.__gw.triggerEl || null));
  const di = await page.evaluate(FIND_DIALOG, sel);
  if (di < 0) { for (const id of ['DLG-1', 'DLG-2', 'DLG-3', 'DLG-4', 'DLG-5', 'DLG-6', 'DLG-7', 'DLG-8', 'DLG-9', 'DLG-13']) R[id] = ['n/a', `${label}: did not open`]; return R; }
  // the page's position once open (opening may scroll the trigger into view first): the lock must keep it through close
  const yOpen = await page.evaluate(() => scrollY);
  const [ax] = await axOf(page, cdp, [di]);
  const info = await page.evaluate(i => {
    const g = window.__gw; const d = g.picks[i]; g.dlg = d;
    const a = g.deepActive();
    const modal = d.matches('dialog') ? d.matches(':modal') : d.getAttribute('aria-modal') === 'true';
    // is the page behind blocked for pointer? sample a point outside the dialog's box
    const r = d.getBoundingClientRect();
    const pts = [[4, 4], [innerWidth - 4, innerHeight - 4], [4, innerHeight / 2]].filter(([x, y]) => x < r.left || x > r.right || y < r.top || y > r.bottom);
    const behind = pts.map(([x, y]) => { let h = document.elementFromPoint(x, y); while (h && h.shadowRoot && h.shadowRoot.elementFromPoint) { const d2 = h.shadowRoot.elementFromPoint(x, y); if (!d2 || d2 === h) break; h = d2; } if (!h || g.within(h, d)) return 'inside'; const hr = h.getBoundingClientRect(); return (hr.width >= innerWidth - 2 && hr.height >= innerHeight - 2 ? 'scrim ' : 'PAGE ') + g.desc(h); });
    // assistive tech: siblings hidden or inert?
    let n = d, hiddenSibs = 0, sibs = 0; while (n && n !== document.body) { const p = g.up(n); if (p) for (const s of p.children) if (s !== n && !['SCRIPT', 'STYLE'].includes(s.tagName)) { sibs++; if (s.inert || s.getAttribute('aria-hidden') === 'true') hiddenSibs++; } n = p; }
    const closeBtns = g.all(d).filter(e => (e.tagName === 'BUTTON' || e.getAttribute('role') === 'button') && g.visible(e) && /close|dismiss|cancel|done|back|×|✕/i.test((e.getAttribute('aria-label') || e.textContent || e.title || '').trim()));
    const htmlOv = getComputedStyle(document.documentElement).overflow + '/' + getComputedStyle(document.body).overflow;
    return { modal, focusIn: g.within(a, d), active: g.desc(a), behind, hiddenSibs, sibs, close: closeBtns.map(b => g.desc(b)), htmlOv, rect: [r.left, r.top, r.width, r.height], scrollH: document.documentElement.scrollHeight, ih: innerHeight };
  }, di);
  R['DLG-1'] = [/dialog/.test(ax?.role || '') && ax?.name ? 'pass' : 'fail', `${label}: role "${ax?.role}", name "${(ax?.name || '').slice(0, 40)}"`];
  R['DLG-2'] = [info.modal && !info.behind.some(b => b.startsWith('PAGE')) ? 'pass' : 'fail', `${label}: modal=${info.modal}; ${info.hiddenSibs}/${info.sibs} outside nodes inert/aria-hidden; behind-point hits: ${info.behind.join(', ') || 'none outside'}`];
  R['DLG-3'] = [info.focusIn ? 'pass' : 'fail', `${label}: focus after open on ${info.active}`];
  // DLG-13: by paint order, so inert content drawn over the modal counts (the hit test above can't see it)
  const po = await paintOver(page, cdp, { target: 'window.__gw.dlg', allow: paintAllow, modal: true });
  R['DLG-13'] = [po ? (po.covers.length ? 'fail' : 'pass') : 'n/a', `${label}: ${paintNote(po)}${po && !po.inTopLayer ? ' (dialog outside the top layer: paint order by z-index)' : ''}`];
  // 2. trap: Tab and Shift+Tab, 25 presses each
  let escaped = null; const rings = [];
  for (const key of ['Tab', 'Shift+Tab']) for (let k = 0; k < 25 && !escaped; k++) {
    await page.keyboard.press(key); await page.waitForTimeout(30);
    const r = await page.evaluate(() => { const g = window.__gw; const a = g.deepActive(); if (!g.within(a, g.dlg)) return { out: g.desc(a) }; return { ring: a && g.visible(a) ? { desc: g.desc(a), ring: g.ringOf(a) } : null }; });
    if (r.out) escaped = `${key} reached ${r.out}`; else if (r.ring) rings.push(r.ring);
  }
  R['IE-10'] = summarizeRings(rings, `${label}, Tab stops inside`);
  R['DLG-4'] = [escaped ? 'fail' : 'pass', `${label}: ${escaped || '25 Tab + 25 Shift+Tab stayed inside'}`];
  if (escaped && R['DLG-2'][0] === 'pass') R['DLG-2'] = ['fail', R['DLG-2'][1] + `; but the page behind is reachable by Tab (${escaped})`];
  // 3. scroll lock: wheel over the backdrop
  if (info.scrollH > info.ih + 50 && scrollable) {
    const before = await page.evaluate(() => scrollY);
    await page.mouse.move(6, info.ih - 6); await page.mouse.wheel(0, 600); await page.waitForTimeout(300);
    const after = await page.evaluate(() => scrollY);
    R['DLG-8'] = [before === after ? 'pass' : 'fail', `${label}: page scrollY ${before} → ${after} on wheel behind the dialog (html/body overflow ${info.htmlOv})`];
  } else R['DLG-8'] = ['n/a', `${label}: page doesn't scroll at this size`];
  R['DLG-9'] = [info.close.length ? 'pass' : 'fail', `${label}: ${info.close.length ? 'close control ' + info.close[0] : 'no named close control found'}`];
  // 4. Escape
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  const escClosed = !(await isOpen());
  const ret = await settleFocus(page);
  R['DLG-5'] = [escClosed ? 'pass' : 'fail', `${label}: ${escClosed ? 'closed' : 'still open'} after Escape`];
  if (escClosed) R['DLG-7'] = [ret.same ? 'pass' : 'fail', `${label}: focus after Escape on ${ret.a} (opened from ${trig})${trig === 'body' ? '; opened by a shortcut with focus on <body>, so this pass says little' : ''}`];
  else { await page.keyboard.press('Escape'); }
  const y1 = await page.evaluate(() => scrollY);
  if (R['DLG-8'][0] === 'pass' && escClosed && y1 !== yOpen) R['DLG-8'] = ['fail', R['DLG-8'][1] + `; scroll moved ${yOpen} → ${y1} across open/close`];
  // 5. outside click
  if (!(await isOpen())) { await open(); await page.waitForTimeout(500); }
  if (await isOpen()) {
    const r = await page.evaluate(s => { const g = window.__gw; const i = (() => { const c = g.all().filter(el => (s ? el.matches(s) : el.matches('[role=dialog], [role=alertdialog], dialog[open]')) && g.visible(el)); return c[c.length - 1]; })(); const b = i.getBoundingClientRect(); const pts = [[6, 6], [innerWidth - 6, 6], [6, innerHeight - 6], [innerWidth - 6, innerHeight - 6]]; return pts.find(([x, y]) => x < b.left || x > b.right || y < b.top || y > b.bottom) || null; }, sel);
    if (r) {
      await page.mouse.click(r[0], r[1]); await page.waitForTimeout(500);
      const closed = !(await isOpen());
      const ret2 = await settleFocus(page);
      R['DLG-6'] = [closed ? 'pass' : 'fail', `${label}: ${closed ? 'closed' : 'stayed open'} on a click at ${r.map(Math.round)}`];
      // a click on a modal's scrim returns focus to the trigger; a click past a non-modal layer leaves focus where it put it
      if (modal && closed && !R['DLG-7']) R['DLG-7'] = [ret2.same ? 'pass' : 'fail', `${label}: focus after outside click on ${ret2.a}`];
      else if (modal && closed && R['DLG-7'][0] === 'pass' && !ret2.same) R['DLG-7'] = ['fail', R['DLG-7'][1] + `; after outside click on ${ret2.a}`];
      else if (!modal && closed && R['DLG-7']) R['DLG-7'][1] += `; after an outside click focus is on ${ret2.a} (non-modal: not counted)`;
      if (!closed) await page.keyboard.press('Escape');
    } else {
      // a full-viewport layer: its own backdrop is the outside; click a corner that holds no control
      await page.mouse.click(6, 6); await page.waitForTimeout(500);
      const closed = !(await isOpen());
      R['DLG-6'] = [closed ? 'pass' : 'fail', `${label}: full-viewport layer; a click on its backdrop corner ${closed ? 'closed' : 'did not close'} it`];
      if (!closed) await page.keyboard.press('Escape');
    }
  }
  if (!R['DLG-7']) R['DLG-7'] = ['n/a', `${label}: no dismissal route closed it`];
  if (!modal) for (const id of ['DLG-2', 'DLG-4', 'DLG-8', 'DLG-13']) R[id] = ['n/a', `${label}: non-modal by design (${R[id] ? R[id][1] : ''})`];
  await page.waitForTimeout(300);
  if (modes) {
    Object.assign(R, await dialogModes(page, { open, sel, label, isOpen }));
    // the modes leave emulation, viewport, and scroll changed and reopen the dialog several times; a case goes on from a
    // freshly loaded page, as it did before they were measured
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1500);
  }
  return R;
}

// Menu or popover from its trigger (a Playwright locator).
export async function testMenu(page, cdp, { trigger, label, contentSel = '[role=menu], [role=listbox], [role=dialog], [data-popover-content], [data-menu-content]', isMenu = true, after = null, modes = true }) {
  const R = {};
  const findContent = () => page.evaluate(s => { const g = window.__gw; const c = g.all().filter(el => el.matches(s) && g.visible(el) && !g.within(g.triggerEl, el)); if (!c.length) return null; const el = c[c.length - 1]; g.content = el; g.picks.push(el); return { i: g.picks.length - 1, desc: g.desc(el), role: el.getAttribute('role') || '', items: g.all(el).filter(e => /^menuitem/.test(e.getAttribute('role') || '') && g.visible(e)).length, buttons: g.all(el).filter(e => (e.tagName === 'BUTTON' || e.tagName === 'A') && g.visible(e)).length }; }, contentSel);
  const markTrigger = async () => { await trigger.evaluate(el => { window.__gw.triggerEl = el; }); };
  const trigState = () => trigger.evaluate(el => ({ exp: el.getAttribute('aria-expanded'), hp: el.getAttribute('aria-haspopup'), ctl: el.getAttribute('aria-controls'), ctlOk: !!(el.getAttribute('aria-controls') && (el.getRootNode().getElementById?.(el.getAttribute('aria-controls')) || document.getElementById(el.getAttribute('aria-controls')))), tag: el.tagName, role: el.getAttribute('role') }));
  if (!(await trigger.count())) { for (const id of ['POP-1', 'POP-2', 'POP-3', 'POP-4', 'POP-5', 'POP-6', 'POP-7']) R[id] = ['n/a', `${label}: trigger not found`]; return R; }
  await markTrigger();
  const s0 = await trigState();
  // keyboard open
  await trigger.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  let c = await findContent();
  if (!c) { await page.keyboard.press(' '); await page.waitForTimeout(400); c = await findContent(); }
  const kbOpened = !!c;
  if (!c) { await trigger.click(); await page.waitForTimeout(400); c = await findContent(); }
  if (!c) { for (const id of ['POP-1', 'POP-2', 'POP-3', 'POP-4', 'POP-5', 'POP-6', 'POP-7']) R[id] = ['n/a', `${label}: content did not open`]; return R; }
  const s1 = await trigState();
  const [ax] = await axOf(page, cdp, [c.i]);
  R['POP-1'] = [s0.exp === 'false' && s1.exp === 'true' && (s1.ctlOk || s1.hp) ? 'pass' : 'fail', `${label}: trigger <${s0.tag.toLowerCase()}${s0.role ? ' role=' + s0.role : ''}> aria-expanded ${s0.exp} → ${s1.exp}, aria-haspopup ${s1.hp}, aria-controls ${s1.ctl ? (s1.ctlOk ? 'resolves' : 'dangling') : 'none'}`];
  R['POP-2'] = [isMenu ? (ax?.role === 'menu' && c.items > 0 ? 'pass' : 'fail') : (/dialog|group|region|listbox|menu/.test(ax?.role || '') && ax?.name !== undefined ? 'pass' : 'fail'), `${label}: content role "${ax?.role}" name "${(ax?.name || '').slice(0, 30)}", ${c.items} menuitems, ${c.buttons} buttons/links`];
  const focusInfo = () => page.evaluate(() => { const g = window.__gw; const a = g.deepActive(); const t = g.triggerEl; const onTrig = a === t || (!!t && !t.isConnected && !!a && a.tagName === t.tagName && a.getAttribute('aria-label') === t.getAttribute('aria-label') && a.textContent === t.textContent); return { inside: g.content && g.within(a, g.content), a: g.desc(a) + (onTrig && a !== t ? ' (trigger re-rendered)' : ''), onTrig }; });
  const f1 = await focusInfo();
  R['POP-3'] = [kbOpened && f1.inside ? 'pass' : 'fail', `${label}: ${kbOpened ? 'opened by Enter/Space' : 'did not open from the keyboard'}; focus on ${f1.a}`];
  // arrows
  if (isMenu) {
    const seq = [];
    for (const k of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'End', 'Home']) { await page.keyboard.press(k); await page.waitForTimeout(80); seq.push(await focusInfo()); }
    const moved = new Set(seq.filter(s => s.inside).map(s => s.a)).size;
    R['POP-4'] = [moved >= 2 && seq.every(s => s.inside) ? 'pass' : 'fail', `${label}: arrows/Home/End visited ${moved} distinct items; last focus ${seq.at(-1).a}`];
  } else R['POP-4'] = ['n/a', `${label}: not a menu`];
  // IE-10: every control inside it, focused from the keyboard
  R['IE-10'] = summarizeRings(await ringSweep(page, '@content'), `${label}, controls inside`);
  // Escape
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  const cEsc = await findContent(); const fEsc = await focusInfo();
  R['POP-5'] = [!cEsc && fEsc.onTrig ? 'pass' : 'fail', `${label}: ${cEsc ? 'still open' : 'closed'} after Escape; focus on ${fEsc.a}`];
  if (cEsc) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
  // outside click (if Escape failed the content may still be open; then don't toggle it shut with the trigger)
  if (!(await findContent())) { await trigger.click(); await page.waitForTimeout(400); }
  if (await findContent()) {
    const pt = await page.evaluate(() => { const g = window.__gw; const b = g.content.getBoundingClientRect(), t = g.triggerEl.getBoundingClientRect(); const pts = [[innerWidth - 8, innerHeight - 8], [8, innerHeight - 8], [innerWidth / 2, innerHeight - 8], [8, 8]]; return pts.find(([x, y]) => !(x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) && !(x >= t.left && x <= t.right && y >= t.top && y <= t.bottom)); });
    await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(400);
    const still = await findContent();
    R['POP-6'] = [!still ? 'pass' : 'fail', `${label}: ${still ? 'stayed open' : 'closed'} on an outside click`];
    if (still) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
  } else R['POP-6'] = ['n/a', `${label}: didn't reopen on click`];
  // activation: only when the caller names a harmless item
  // the modes before activation: activating an item can take the trigger away (Bookshelf's Edit swaps the dialog's body)
  if (modes) Object.assign(R, await menuModes(page, { trigger, contentSel, label, isMenu, findContent }));
  if (after) R['POP-7'] = await after(); else R['POP-7'] = ['n/a', `${label}: no harmless item to activate with stub data`];
  return R;
}

// Toast checks once a toast is showing. textRe finds it. Returns FB-1..FB-4 (+ extras the caller merges).
export async function inspectToast(page, cdp, { textRe, label, focusBefore = null }) {
  const info = await page.evaluate(src => {
    const g = window.__gw; const re = new RegExp(src, 'i');
    const hits = g.all().filter(el => g.visible(el) && re.test(el.textContent || '') && ![...el.children].some(ch => re.test(ch.textContent || '')));
    if (!hits.length) return null;
    const t = hits[hits.length - 1];
    let live = null; for (let n = t; n; n = g.up(n)) { const r = n.getAttribute && n.getAttribute('role'); const l = n.getAttribute && n.getAttribute('aria-live'); if (/status|alert|log/.test(r || '') || (l && l !== 'off')) { live = { desc: g.desc(n), born: n.dataset?.gwBorn || '' }; break; } }
    // the toast card: climb while the box stays small
    let card = t; for (let n = t.parentElement; n && n !== document.body; n = n.parentElement) { const r = n.getBoundingClientRect(); if (r.width > innerWidth * .9 || r.height > innerHeight * .6 || r.width * r.height === 0) break; card = n; }
    const b = card.getBoundingClientRect();
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    let top = document.elementFromPoint(cx, cy); while (top && top.shadowRoot && top.shadowRoot.elementFromPoint) { const d = top.shadowRoot.elementFromPoint(cx, cy); if (!d || d === top) break; top = d; }
    const onTop = top && g.within(top, card);
    const btns = g.all(card).filter(e => (e.tagName === 'BUTTON' || e.getAttribute('role') === 'button') && g.visible(e));
    g.toast = card; g.toastBtns = btns;
    return { text: t.textContent.trim().slice(0, 60), live, onTop, topAt: g.desc(top), inView: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth, buttons: btns.map(e => g.desc(e)), inert: !!card.closest('[inert]'), active: g.desc(g.deepActive()) };
  }, textRe.source);
  // "on top" is judged by paint (FB-2, TL-1, TL-5: readable); whether its controls take a click is each case's own click
  if (info) { const po = await paintOver(page, cdp, { target: 'window.__gw.toast' }); info.hitTop = info.onTop; info.onTop = !!po && !po.covers.length; info.topAt = paintNote(po); }
  return info;
}

// Records every live region present before an action, so FB-1 can tell a pre-existing region from one born with its message.
export async function markLiveRegions(page) {
  await page.evaluate(() => { const g = window.__gw; for (const el of g.all()) if (/status|alert|log/.test(el.getAttribute('role') || '') || (el.getAttribute('aria-live') && el.getAttribute('aria-live') !== 'off')) el.dataset.gwBorn = 'before'; });
}

// ---- modes: reduced motion, forced colours, reflow (IE-7..9, HT-7..9, DLG-10..12, POP-8/9, FB-7) ------------------
// Each mode is set on the page itself (page.emulateMedia / setViewportSize) and restored afterwards, so the helpers
// slot into an existing case without a new context.

// Finds an element by a deep selector (last visible match). Used inside page.evaluate by the helpers below.
const FIND_LAST = `(sel => { const g = window.__gw; const c = g.all().filter(el => el.matches(sel) && g.visible(el)); return c[c.length - 1] || null; })`;

// Starts sampling an element's box and opacity on every frame for `ms`, from before a show() until after it.
export async function startMotion(page, sel, ms = 700) {
  await page.evaluate(({ sel, ms, FIND }) => {
    const find = eval(FIND); const m = window.__gwMotion = { samples: [], anims: new Set() }; const t0 = performance.now();
    let el = null, n = 0;   // the deep search is costly on a big page: once found, keep the element while it stays in the page
    const tick = () => {
      if (!el || !el.isConnected || (++n % 15 === 0)) el = find(sel);
      if (el) {
        const r = el.getBoundingClientRect(); m.samples.push([Math.round(performance.now() - t0), r.left, r.top, r.width, r.height, +getComputedStyle(el).opacity]);
        for (const a of document.getAnimations()) { const t = a.effect?.target; if (!t || !(t === el || el.contains(t) || t.contains?.(el))) continue; const kf = a.effect.getKeyframes?.() || []; const props = new Set(kf.flatMap(k => Object.keys(k)).filter(k => !['offset', 'easing', 'composite', 'computedOffset'].includes(k))); if (a.transitionProperty) props.add(a.transitionProperty); for (const p of props) m.anims.add(p); }
      }
      if (performance.now() - t0 < ms) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, { sel, ms, FIND: FIND_LAST });
}
// Reads the samples: did the element move or resize by more than 2 px between frames it was shown in?
export async function readMotion(page) {
  return page.evaluate(() => {
    const m = window.__gwMotion || { samples: [], anims: new Set() }; const s = m.samples.filter(x => x[3] * x[4] > 0);
    if (s.length < 2) return { seen: s.length > 0, moved: false, note: s.length ? 'shown in one frame' : 'never shown' };
    let dx = 0, dy = 0, dw = 0, dh = 0; for (const x of s) { dx = Math.max(dx, Math.abs(x[1] - s[0][1])); dy = Math.max(dy, Math.abs(x[2] - s[0][2])); dw = Math.max(dw, Math.abs(x[3] - s.at(-1)[3])); dh = Math.max(dh, Math.abs(x[4] - s.at(-1)[4])); }
    const moving = [...m.anims].filter(p => /transform|translate|scale|rotate|^inset|^top|^left|^right|^bottom|^margin|^width|^height/.test(p));
    const moved = dx > 2 || dy > 2 || dw > 2 || dh > 2;
    return { seen: true, moved, note: `${s.length} frames: box moved ${Math.round(Math.max(dx, dy))} px, resized ${Math.round(Math.max(dw, dh))} px; opacity ${s[0][5]} → ${s.at(-1)[5]}${moving.length ? '; animates ' + moving.join(', ') : ''}` };
  });
}

// The edge and text of an element in forced-colours mode (call with forced colours on).
export async function forcedLook(page, sel) {
  return page.evaluate(({ sel, FIND }) => {
    const el = eval(FIND)(sel); if (!el) return null;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    const fills = r.width >= innerWidth - 2 && r.height >= innerHeight - 2;
    const border = ['top', 'right', 'bottom', 'left'].some(s => parseFloat(cs.getPropertyValue(`border-${s}-width`)) > 0 && !/none|hidden/.test(cs.getPropertyValue(`border-${s}-style`)));
    const outline = parseFloat(cs.outlineWidth) > 0 && cs.outlineStyle !== 'none';
    const pixels = el.tagName === 'CANVAS' || el.tagName === 'IMG';
    // text vs its ground: the first text-bearing descendant's colour against the nearest opaque background
    let txt = null; for (const n of [el, ...el.querySelectorAll('*')]) if ([...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) { txt = n; break; }
    let bg = 'rgba(0, 0, 0, 0)'; for (let n = txt || el; n; n = n.parentElement) { const b = getComputedStyle(n).backgroundColor; if (b && !/rgba\(.*, 0\)$/.test(b) && b !== 'transparent') { bg = b; break; } }
    const fg = txt ? getComputedStyle(txt).color : '';
    return { fills, border, outline, pixels, fg, bg, textOk: !txt || fg !== bg, edge: fills || border || outline };
  }, { sel, FIND: FIND_LAST });
}

// Runs fn at a 320×256 viewport (WCAG 1.4.10's 1280×1024 at 400%), then puts the viewport back.
export async function atReflow(page, fn, size = { width: 320, height: 256 }) {
  const was = page.viewportSize();
  await page.setViewportSize(size); await page.waitForTimeout(600);
  try { return await fn(); } finally { await page.setViewportSize(was); await page.waitForTimeout(600); }
}
// Is an element inside the viewport's width (and, with `y`, its height)?
export async function inViewport(page, sel, { y = false } = {}) {
  return page.evaluate(({ sel, FIND, y }) => { const el = eval(FIND)(sel); if (!el) return null; const r = el.getBoundingClientRect(); const okX = r.left >= -1 && r.right <= innerWidth + 1; const okY = !y || (r.top >= -1 && r.bottom <= innerHeight + 1); return { ok: okX && okY, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], vw: innerWidth, vh: innerHeight }; }, { sel, FIND: FIND_LAST, y });
}

// Page-level modes for IE-7/8/9: a forced-colours Tab walk, a 320 px reflow, and links in running text.
export async function pageModes(page, cdp, { start = null, max = 20 } = {}) {
  const out = {};
  // start() runs again for the forced-colours walk: close what the first walk's start() opened, so it can open it again
  if (start) for (let k = 0; k < 2; k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
  await page.emulateMedia({ forcedColors: 'active' });
  try { out.forced = await tabWalk(page, cdp, { max, start, modes: false }); } finally { await page.emulateMedia({ forcedColors: 'none' }); }
  out.reflow = await atReflow(page, () => page.evaluate(() => {
    const g = window.__gw; const de = document.documentElement;
    // a box that scrolls sideways on its own is allowed to hold wide content (IE-8's exemption)
    const inScroller = el => { for (let n = g.up(el); n && n !== document.body; n = g.up(n)) { const cs = getComputedStyle(n); if (/auto|scroll/.test(cs.overflowX) && n.scrollWidth > n.clientWidth) return true; } return false; };
    const ctl = g.all().filter(el => (g.NATIVE(el) || g.IROLES.has(el.getAttribute('role') || '')) && g.visible(el) && !el.closest('[aria-hidden=true]'));
    const cut = ctl.filter(el => { const r = el.getBoundingClientRect(); return (r.right > innerWidth + 1 || r.left < -1) && !inScroller(el); });
    return { sideways: de.scrollWidth > innerWidth + 1, scrollW: de.scrollWidth, vw: innerWidth, controls: ctl.length, cut: cut.slice(0, 4).map(el => g.desc(el).slice(0, 50) + ` @${Math.round(el.getBoundingClientRect().left)}..${Math.round(el.getBoundingClientRect().right)}`), cutN: cut.length };
  }));
  out.links = await page.evaluate(() => {
    const g = window.__gw; const rows = [];
    for (const a of document.querySelectorAll('a[href]')) {
      if (!g.visible(a)) continue; const cs = getComputedStyle(a); if (cs.display !== 'inline') continue;
      const p = a.parentElement; if (!p) continue; let rest = (p.innerText || '').replace(a.innerText, ''); for (const x of p.querySelectorAll('[popover]')) rest = rest.replace(x.innerText, ''); rest = rest.trim();
      // (rendered text, less any popover beside the link: a tooltip's text, open or not, isn't running text)
      if (rest.length < 12 || !/[a-z]{3}/i.test(rest)) continue;
      const ps = getComputedStyle(p);
      const cue = [/underline/.test(cs.textDecorationLine) && 'underline', parseInt(cs.fontWeight) !== parseInt(ps.fontWeight) && 'weight', cs.fontStyle !== ps.fontStyle && 'style', (parseFloat(cs.borderBottomWidth) > 0 && cs.borderBottomStyle !== 'none') && 'border', cs.backgroundImage !== 'none' && 'background', a.querySelector('svg, img') && 'icon'].filter(Boolean);
      rows.push({ desc: g.desc(a).slice(0, 50), cue, colour: cs.color !== ps.color });
    }
    return rows;
  });
  return out;
}
export function summarizeModes(m, label) {
  const R = {};
  const f = m.forced || [];
  const shown = f.filter(s => s.shown), noRing = shown.filter(s => !s.visibleFocus);
  R['IE-7'] = shown.length ? [noRing.length ? 'fail' : 'pass', `${label}, forced colours: ${noRing.length}/${shown.length} Tab stops with no visible focus change${noRing.length ? ' (' + noRing.slice(0, 3).map(s => s.desc.slice(0, 50)).join('; ') + ')' : ''}`] : ['n/a', `${label}: no Tab stops reached in forced colours`];
  const r = m.reflow;
  R['IE-8'] = r ? [r.sideways || r.cutN ? 'fail' : 'pass', `${label} at 320×256: page ${r.sideways ? `scrolls sideways (${r.scrollW} px wide)` : 'has no sideways scroll'}; ${r.cutN}/${r.controls} controls cut off at an edge${r.cutN ? ' (' + r.cut.join('; ') + ')' : ''}`] : ['n/a', `${label}: reflow not measured`];
  const l = m.links || [];
  const bare = l.filter(x => !x.cue.length);
  R['IE-9'] = l.length ? [bare.length ? 'fail' : 'pass', `${label}: ${l.length} links in running text, ${bare.length} told by colour alone at rest${bare.length ? ' (' + bare.slice(0, 3).map(x => x.desc).join('; ') + ')' : ''}`] : ['n/a', `${label}: no links in running text`];
  return R;
}

// HT-7/8/9 for one hover target. show(): makes the content appear (hover or focus); hide(): puts it away; sel: the
// content (deep selector). reflowShow: the same at 320 px (defaults to show).
export async function hoverModes(page, { show, hide, sel, label, reflowShow = null }) {
  const R = {};
  await hide(); await page.emulateMedia({ reducedMotion: 'reduce' });
  try { await startMotion(page, sel, 4000); await show(); await page.waitForTimeout(1000); const m = await readMotion(page); R['HT-7'] = m.seen ? [m.moved ? 'fail' : 'pass', `${label}, reduced motion: ${m.note}`] : ['n/a', `${label}: nothing shown under reduced motion (the product turns it off there)`]; }
  finally { await hide(); await page.emulateMedia({ reducedMotion: 'no-preference' }); }
  await page.emulateMedia({ forcedColors: 'active' });
  try { await show(); await page.waitForTimeout(700); const f = await forcedLook(page, sel); R['HT-8'] = f ? [f.textOk && (f.edge || f.pixels) ? 'pass' : 'fail', `${label}, forced colours: ${f.pixels ? 'drawn pixels (not adjusted by forced colours)' : `edge ${f.edge ? (f.border ? 'border' : f.outline ? 'outline' : 'fills the viewport') : 'none'}; text ${f.fg} on ${f.bg}`}`] : ['n/a', `${label}: nothing shown in forced colours`]; }
  finally { await hide(); await page.emulateMedia({ forcedColors: 'none' }); }
  R['HT-9'] = await atReflow(page, async () => { await (reflowShow || show)(); await page.waitForTimeout(700); const v = await inViewport(page, sel); await hide(); return v ? [v.ok ? 'pass' : 'fail', `${label} at 320 px: content box ${v.rect.join(',')} in a ${v.vw} px viewport`] : ['n/a', `${label}: nothing shown at 320 px`]; });
  return R;
}

const CLOSE_RE = 'close|dismiss|cancel|done|back|×|✕';
// DLG-10/11/12 for a dialog testDialog has just measured (it is closed on entry and on exit).
async function dialogModes(page, { open, sel, label, isOpen }) {
  const R = {}; const dsel = sel || '[role=dialog], [role=alertdialog], dialog[open]';
  // closed, and the page takes pointer events again (a library that set pointer-events: none on <body> while open puts it back after its exit)
  const shut = async () => {
    for (let k = 0; k < 2 && await isOpen(); k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(450); }
    await page.waitForFunction(() => getComputedStyle(document.body).pointerEvents !== 'none', null, { timeout: 3000 }).catch(() => {});
  };
  await shut();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try {
    await startMotion(page, dsel, 4000); await open(); await page.waitForTimeout(1000); const m1 = await readMotion(page);
    let m2 = null; if (await isOpen()) { await startMotion(page, dsel, 700); await page.keyboard.press('Escape'); await page.waitForTimeout(800); m2 = await readMotion(page); }
    R['DLG-10'] = m1.seen ? [m1.moved || m2?.moved ? 'fail' : 'pass', `${label}, reduced motion: opening ${m1.note}${m2 ? '; closing ' + m2.note : ''}`] : ['n/a', `${label}: did not open under reduced motion`];
  } finally { await shut(); await page.emulateMedia({ reducedMotion: 'no-preference' }); }
  await page.emulateMedia({ forcedColors: 'active' });
  try {
    await open(); await page.waitForTimeout(600);
    const f = await forcedLook(page, dsel);
    const close = await page.evaluate(({ dsel, re, FIND }) => { const g = window.__gw; const d = eval(FIND)(dsel); if (!d) return null; const b = g.all(d).find(e => (e.tagName === 'BUTTON' || e.getAttribute('role') === 'button') && g.visible(e) && new RegExp(re, 'i').test((e.getAttribute('aria-label') || e.textContent || e.title || '').trim())); if (!b) return null; const cs = getComputedStyle(b); return { desc: g.desc(b), shown: cs.visibility !== 'hidden' && +cs.opacity > 0.3 && (b.textContent.trim() || b.querySelector('svg, img') || parseFloat(cs.borderTopWidth) > 0) ? true : false }; }, { dsel, re: CLOSE_RE, FIND: FIND_LAST });
    R['DLG-11'] = f ? [f.edge && (!close || close.shown) ? 'pass' : 'fail', `${label}, forced colours: edge ${f.edge ? (f.fills ? 'fills the viewport' : f.border ? 'border' : 'outline') : 'none (shadow and scrim dropped)'}; close control ${close ? (close.shown ? 'visible' : 'not visible') : 'none (DLG-9)'}`] : ['n/a', `${label}: did not open in forced colours`];
  } finally { await shut(); await page.emulateMedia({ forcedColors: 'none' }); }
  R['DLG-12'] = await atReflow(page, async () => {
    // at 320×256 a sticky bar can sit over the trigger, so a real click may not land: then the trigger's own click() opens it (DLG-12 is about the dialog, not the trigger)
    let viaClick = true; await open().catch(async () => { viaClick = false; await page.evaluate(() => window.__gw.triggerEl?.click()); }); await page.waitForTimeout(700);
    if (!(await isOpen())) return ['n/a', `${label}: did not open at 320×256`];
    const r = await page.evaluate(({ dsel, re, FIND }) => {
      const g = window.__gw; const d = eval(FIND)(dsel); const b = d.getBoundingClientRect();
      const scrollsY = n => /auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 1;
      const scrollsX = n => /auto|scroll/.test(getComputedStyle(n).overflowX) && n.scrollWidth > n.clientWidth + 1;
      // a descendant with text that sits outside the viewport and has no scroller between it and the dialog (or the dialog itself) is out of reach
      const out = []; for (const el of g.all(d)) { if (!g.visible(el) || ![...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) continue; const r = el.getBoundingClientRect(); if (r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 && r.top >= -1 && r.left >= -1) continue; let ok = false; for (let n = el; n; n = g.up(n)) { if ((r.bottom > innerHeight || r.top < 0) && scrollsY(n)) { ok = true; break; } if ((r.right > innerWidth || r.left < 0) && scrollsX(n)) { ok = true; break; } if (n === d) break; } if (!ok && document.documentElement.scrollHeight > innerHeight && getComputedStyle(document.documentElement).overflowY !== 'hidden' && !d.matches(':modal')) ok = true; if (!ok) out.push(g.desc(el).slice(0, 40)); }
      const cb = g.all(d).find(e => (e.tagName === 'BUTTON' || e.getAttribute('role') === 'button') && g.visible(e) && new RegExp(re, 'i').test((e.getAttribute('aria-label') || e.textContent || e.title || '').trim()));
      const cr = cb && cb.getBoundingClientRect();
      return { fitsX: b.left >= -1 && b.right <= innerWidth + 1, box: [b.left, b.top, b.width, b.height].map(Math.round), outN: out.length, out: out.slice(0, 3), close: cb ? (cr.left >= -1 && cr.right <= innerWidth + 1 && cr.top >= -1 && cr.bottom <= innerHeight + 1) : null };
    }, { dsel, re: CLOSE_RE, FIND: FIND_LAST });
    await shut();
    return [r.fitsX && !r.outN && r.close !== false ? 'pass' : 'fail', `${label} at 320×256${viaClick ? '' : ' (opened by the trigger\'s click(): a real click there did not land)'}: box ${r.box.join(',')}${r.fitsX ? '' : ' wider than the viewport'}; ${r.outN} text elements out of reach${r.outN ? ' (' + r.out.join('; ') + ')' : ''}; close control ${r.close === null ? 'none' : r.close ? 'in view' : 'out of view'}`];
  });
  return R;
}

// POP-8/9 for a menu or popover testMenu has just measured.
async function menuModes(page, { trigger, contentSel, label, isMenu, findContent }) {
  const R = {};
  const shut = async () => { for (let k = 0; k < 2 && await findContent(); k++) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); } };
  await shut();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  try { await startMotion(page, contentSel, 800); await trigger.click(); await page.waitForTimeout(900); const m = await readMotion(page); R['POP-8'] = m.seen ? [m.moved ? 'fail' : 'pass', `${label}, reduced motion: ${m.note}`] : ['n/a', `${label}: did not open under reduced motion`]; }
  finally { await shut(); await page.emulateMedia({ reducedMotion: 'no-preference' }); }
  await page.emulateMedia({ forcedColors: 'active' });
  try {
    await trigger.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(450);
    if (!(await findContent())) { await trigger.click(); await page.waitForTimeout(450); }
    const f = await forcedLook(page, contentSel);
    let item = null;
    if (f && isMenu) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150); item = await page.evaluate(() => { const g = window.__gw; const a = g.deepActive(); if (!g.content || !g.within(a, g.content)) return { note: 'focus not in the menu' }; const other = g.all(g.content).find(e => e !== a && (e.getAttribute('role') || '').startsWith('menuitem') && g.visible(e)); if (!other) return { note: 'one item only' }; return { marked: g.focusLook(a).replace(/\|rgba?\([^)]*\)/g, '') !== g.focusLook(other).replace(/\|rgba?\([^)]*\)/g, '') || g.focusLook(a) !== g.focusLook(other), desc: g.desc(a).slice(0, 40) }; }); }
    R['POP-9'] = f ? [f.edge && (!item || item.marked !== false) ? 'pass' : 'fail', `${label}, forced colours: edge ${f.edge ? (f.border ? 'border' : f.outline ? 'outline' : 'fills the viewport') : 'none'}${item ? (item.note ? '; ' + item.note : `; focused item ${item.desc} ${item.marked ? 'marked' : 'looks like the others'}`) : ''}`] : ['n/a', `${label}: did not open in forced colours`];
  } finally { await shut(); await page.emulateMedia({ forcedColors: 'none' }); }
  return R;
}

// A tooltip on one trigger (HT-1..6), the same measurement for a gw tooltip and for a native title= (which never
// shows in the page, so it fails the paths it can't take). tipSel: the content, deep; touchPage: a touch-phone page
// with the same trigger (touchTrigger), for HT-2.
export async function testTooltip(page, { trigger, tipSel = '[role=tooltip]', label, touchPage = null, touchTrigger = null }) {
  const R = {};
  const tip = () => page.evaluate(({ s, FIND }) => { const el = eval(FIND)(s); return el ? el.textContent.trim().slice(0, 50) : null; }, { s: tipSel, FIND: FIND_LAST });
  const title = await trigger.getAttribute('title');
  await page.mouse.move(1, 1); await page.waitForTimeout(300);
  await trigger.scrollIntoViewIfNeeded().catch(() => {});
  await trigger.hover(); await page.waitForTimeout(700);
  const onHover = await tip();
  let hoverable = null, persists = null, escHidden = null, escFocus = null;
  if (onHover) {
    const box = await page.evaluate(({ s, FIND }) => { const r = eval(FIND)(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, { s: tipSel, FIND: FIND_LAST });
    await page.mouse.move(box[0], box[1], { steps: 6 }); await page.waitForTimeout(500); hoverable = !!(await tip());
    await trigger.hover(); await page.waitForTimeout(3200); persists = !!(await tip());
  }
  await page.mouse.move(1, 1); await page.waitForTimeout(500);
  await trigger.focus(); await page.waitForTimeout(600);
  const onFocus = await tip();
  if (onFocus) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); escHidden = !(await tip()); escFocus = await trigger.evaluate(el => window.__gw.deepActive() === el); }
  const desc = await trigger.evaluate(el => { const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean); const t = ids.map(id => el.getRootNode().getElementById?.(id) || document.getElementById(id)).filter(Boolean); return t.length ? t.map(x => (x.getAttribute('role') || x.tagName.toLowerCase()) + ': ' + x.textContent.trim().slice(0, 40)).join('; ') : null; });
  await trigger.evaluate(el => el.blur());
  let onTap = null;
  if (touchPage && touchTrigger) { await touchTrigger.scrollIntoViewIfNeeded().catch(() => {}); await touchTrigger.tap({ timeout: 3000, noWaitAfter: true }).catch(() => {}); await touchPage.waitForTimeout(600); onTap = await touchPage.evaluate(({ s, FIND }) => { const el = eval(FIND)(s); return el ? el.textContent.trim().slice(0, 50) : null; }, { s: tipSel, FIND: FIND_LAST }); }
  const via = title && !onHover ? ` (native title="${title.slice(0, 30)}": drawn by the browser on a mouse rest only, outside the page)` : '';
  R['HT-1'] = [onFocus ? 'pass' : 'fail', `${label}: keyboard focus ${onFocus ? `shows "${onFocus}"` : 'shows nothing'}${via}`];
  if (touchPage) R['HT-2'] = [onTap ? 'pass' : 'fail', `${label}: a tap on a touch phone ${onTap ? `shows "${onTap}"` : 'shows nothing'}${via}`];
  R['HT-3'] = onFocus ? [escHidden && escFocus ? 'pass' : 'fail', `${label}: Escape ${escHidden ? 'hid it' : 'left it up'}; focus ${escFocus ? 'stayed on the trigger' : 'moved'}`] : ['n/a', `${label}: no focus path to dismiss from (HT-1)`];
  R['HT-4'] = onHover ? [hoverable ? 'pass' : 'fail', `${label}: pointer moved onto the tooltip: ${hoverable ? 'stayed' : 'went'}`] : ['n/a', `${label}: nothing shown in the page on hover${via}`];
  R['HT-5'] = [desc ? 'pass' : (title ? 'pass' : 'fail'), desc ? `${label}: aria-describedby → ${desc}` : title ? `${label}: the title text is the accessible description` : `${label}: not referenced from the trigger`];
  R['HT-6'] = onHover ? [persists ? 'pass' : 'fail', `${label}: after 3 s of a resting pointer ${persists ? 'still shown' : 'gone'}`] : ['n/a', `${label}: nothing shown in the page on hover${via}`];
  return R;
}
