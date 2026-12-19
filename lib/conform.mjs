// Conformance checks shared by scripts/conformance.mjs: product-neutral measurements of the outcomes in
// contract/interactive.md, overlay.md, and feedback.md. Each check drives a real page and returns
// { id: [result, note] } where result is 'pass' | 'fail' | 'n/a'. Nothing here knows a product; the per-product
// cases in scripts/conformance.mjs say what to open and where.
import fs from 'node:fs';
import path from 'node:path';

// Outcome ids, read from the contract files so the runner can't report an id the contract doesn't define.
export function contractIds(dir) {
  const ids = {};
  for (const f of ['interactive.md', 'overlay.md', 'feedback.md']) {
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
    if (rp && (rp.onClick || rp.onMouseDown || rp.onPointerDown || rp.onMouseUp)) ev.push('react onClick');
    const sv = svelteEvents(el); if (sv.some(k => /^(click|pointerdown|mousedown)$/.test(k))) ev.push('svelte onclick');
    if (typeof el.onclick === 'function') ev.push('onclick');
    return ev;
  };
  const keyEvidence = el => { const rp = reactProps(el); return !!((rp && (rp.onKeyDown || rp.onKeyUp || rp.onKeyPress)) || svelteEvents(el).some(k => /^key/.test(k)) || typeof el.onkeydown === 'function'); };
  const focusLook = el => {
    const pick = cs => ['outline-style', 'outline-width', 'outline-color', 'outline-offset', 'box-shadow', 'background-color', 'background-image', 'border-top-color', 'border-bottom-color', 'border-left-color', 'text-decoration-line', 'color', 'opacity', 'transform'].map(p => cs.getPropertyValue(p)).join('|');
    return [null, '::before', '::after'].map(ps => { const cs = getComputedStyle(el, ps); return ps && (cs.content === 'none' || cs.content === 'normal') ? '' : pick(cs) + (ps ? '|' + cs.content + '|' + cs.display : ''); }).join('§');
  };
  window.__gw = { deepActive, up, within, desc, all, visible, NATIVE, IROLES, reactProps, clickEvidence, keyEvidence, focusLook, picks: [] };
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
      rows.push({ i: g.picks.length - 1, hidden: hid, kind: el.tagName.toLowerCase() + (el.getAttribute('role') ? `[role=${el.getAttribute('role')}]` : ''), desc: g.desc(el), ev, ptr, role: el.getAttribute('role') || '', tabindex: el.getAttribute('tabindex'), tabIndex: el.tabIndex, key: g.keyEvidence(el) });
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
export async function tabWalk(page, cdp, { max = 40, start = null } = {}) {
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
      return { i: g.picks.length - 1, id, desc: g.desc(a), visibleFocus: on !== off, w: Math.round(r.width), h: Math.round(r.height), shown: g.visible(a), inText };
    });
    if (!s) break;
    if (seen.has(s.id)) break;
    seen.add(s.id); stops.push(s);
  }
  const ax = await axOf(page, cdp, stops.map(s => s.i));
  stops.forEach((s, j) => { s.role = ax[j]?.role; s.name = ax[j]?.name; });
  return stops;
}

export function summarizeTabWalk(stops, label) {
  const res = {};
  if (!stops.length) { for (const id of ['IE-3', 'IE-4', 'IE-6']) res[id] = ['n/a', `${label}: no Tab stops reached`]; return res; }
  const hidden = stops.filter(s => !s.shown);
  const unnamed = stops.filter(s => s.shown && !s.name);
  const noRing = stops.filter(s => s.shown && !s.visibleFocus);
  const small = stops.filter(s => s.shown && !s.inText && (s.w < 24 || s.h < 24));
  const ex = a => a.slice(0, 3).map(s => s.desc.slice(0, 60)).join('; ');
  res['IE-3'] = [unnamed.length ? 'fail' : 'pass', `${label}: ${stops.length} Tab stops, ${unnamed.length} unnamed${unnamed.length ? ' (' + ex(unnamed) + ')' : ''}`];
  res['IE-4'] = [noRing.length ? 'fail' : 'pass', `${label}: ${noRing.length}/${stops.length} stops with no visible focus change${noRing.length ? ' (' + ex(noRing) + ')' : ''}${hidden.length ? `; ${hidden.length} stops land on hidden elements (${ex(hidden)})` : ''}`];
  res['IE-6'] = [small.length ? 'fail' : 'pass', `${label}: ${small.length} targets under 24×24 (size only; the spacing exception is not measured)${small.length ? ' (' + small.slice(0, 3).map(s => `${s.desc.slice(0, 40)} ${s.w}×${s.h}`).join('; ') + ')' : ''}`];
  return res;
}

export function summarizeClickables(cands, label) {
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
  res['IE-1'] = [unreach.length ? 'fail' : 'pass', `${label}: ${handled.length} non-native clickables (${kinds(handled)}), ${unreach.length} not in Tab order${unreach.length ? ` (${kinds(unreach)}): ` + ex(unreach) : ''}${tail}`];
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
export async function testDialog(page, cdp, { open, sel = null, label, closeSel = null, scrollable = true, modal = true }) {
  const R = {};
  const isOpen = async () => (await page.evaluate(FIND_DIALOG, sel)) >= 0;
  // 1. open
  await page.evaluate(() => window.scrollTo(0, 200));
  const y0 = await page.evaluate(() => scrollY);
  await open();
  await page.waitForTimeout(500);
  const trig = await page.evaluate(() => window.__gw.desc(window.__gw.triggerEl || null));
  const di = await page.evaluate(FIND_DIALOG, sel);
  if (di < 0) { for (const id of ['DLG-1', 'DLG-2', 'DLG-3', 'DLG-4', 'DLG-5', 'DLG-6', 'DLG-7', 'DLG-8', 'DLG-9']) R[id] = ['n/a', `${label}: did not open`]; return R; }
  const [ax] = await axOf(page, cdp, [di]);
  const info = await page.evaluate(i => {
    const g = window.__gw; const d = g.picks[i]; g.dlg = d;
    const a = g.deepActive();
    const modal = d.matches('dialog') ? d.matches(':modal') : d.getAttribute('aria-modal') === 'true';
    // is the page behind blocked for pointer? sample a point outside the dialog's box
    const r = d.getBoundingClientRect();
    const pts = [[4, 4], [innerWidth - 4, innerHeight - 4], [4, innerHeight / 2]].filter(([x, y]) => x < r.left || x > r.right || y < r.top || y > r.bottom);
    const behind = pts.map(([x, y]) => { const h = document.elementFromPoint(x, y); if (!h || g.within(h, d)) return 'inside'; const hr = h.getBoundingClientRect(); return (hr.width >= innerWidth - 2 && hr.height >= innerHeight - 2 ? 'scrim ' : 'PAGE ') + g.desc(h); });
    // assistive tech: siblings hidden or inert?
    let n = d, hiddenSibs = 0, sibs = 0; while (n && n !== document.body) { const p = g.up(n); if (p) for (const s of p.children) if (s !== n && !['SCRIPT', 'STYLE'].includes(s.tagName)) { sibs++; if (s.inert || s.getAttribute('aria-hidden') === 'true') hiddenSibs++; } n = p; }
    const closeBtns = g.all(d).filter(e => (e.tagName === 'BUTTON' || e.getAttribute('role') === 'button') && g.visible(e) && /close|dismiss|cancel|done|back|×|✕/i.test((e.getAttribute('aria-label') || e.textContent || e.title || '').trim()));
    const htmlOv = getComputedStyle(document.documentElement).overflow + '/' + getComputedStyle(document.body).overflow;
    return { modal, focusIn: g.within(a, d), active: g.desc(a), behind, hiddenSibs, sibs, close: closeBtns.map(b => g.desc(b)), htmlOv, rect: [r.left, r.top, r.width, r.height], scrollH: document.documentElement.scrollHeight, ih: innerHeight };
  }, di);
  R['DLG-1'] = [/dialog/.test(ax?.role || '') && ax?.name ? 'pass' : 'fail', `${label}: role "${ax?.role}", name "${(ax?.name || '').slice(0, 40)}"`];
  R['DLG-2'] = [info.modal && !info.behind.some(b => b.startsWith('PAGE')) ? 'pass' : 'fail', `${label}: modal=${info.modal}; ${info.hiddenSibs}/${info.sibs} outside nodes inert/aria-hidden; behind-point hits: ${info.behind.join(', ') || 'none outside'}`];
  R['DLG-3'] = [info.focusIn ? 'pass' : 'fail', `${label}: focus after open on ${info.active}`];
  // 2. trap: Tab and Shift+Tab, 25 presses each
  let escaped = null;
  for (const key of ['Tab', 'Shift+Tab']) for (let k = 0; k < 25 && !escaped; k++) {
    await page.keyboard.press(key); await page.waitForTimeout(30);
    const r = await page.evaluate(() => { const g = window.__gw; const a = g.deepActive(); return g.within(a, g.dlg) ? null : g.desc(a); });
    if (r) escaped = `${key} reached ${r}`;
  }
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
  if (R['DLG-8'][0] === 'pass' && escClosed && y1 !== y0) R['DLG-8'] = ['fail', R['DLG-8'][1] + `; scroll moved ${y0} → ${y1} across open/close`];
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
  if (!modal) for (const id of ['DLG-2', 'DLG-4', 'DLG-8']) R[id] = ['n/a', `${label}: non-modal by design (${R[id] ? R[id][1] : ''})`];
  await page.waitForTimeout(300);
  return R;
}

// Menu or popover from its trigger (a Playwright locator).
export async function testMenu(page, cdp, { trigger, label, contentSel = '[role=menu], [role=listbox], [role=dialog], [data-popover-content], [data-menu-content]', isMenu = true, after = null }) {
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
  return info;
}

// Records every live region present before an action, so FB-1 can tell a pre-existing region from one born with its message.
export async function markLiveRegions(page) {
  await page.evaluate(() => { const g = window.__gw; for (const el of g.all()) if (/status|alert|log/.test(el.getAttribute('role') || '') || (el.getAttribute('aria-live') && el.getAttribute('aria-live') !== 'off')) el.dataset.gwBorn = 'before'; });
}
