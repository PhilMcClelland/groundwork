// The Ledger's controller (contract/ledger.md; docs/components/ledger.md). Optional, framework-free, import-free:
//   const ctl = ledger(rootEl, { rowKeyboard: true, hasKey: k => data.has(k) });   ctl.update(); ctl.keys(set); ctl.destroy();
// Plain ES module, vendored as-is (D3: no build step).
//
// What it owns, and nothing else (LG-10, the light-DOM rule): it never adds, removes, moves, or reorders a row or a
// cell. It writes
//   - `tabindex` on body rows, when rowKeyboard is on (the rows are one Tab stop; ported from Snowlands'
//     use-row-keyboard.ts);
//   - on the root, through style.setProperty: --gw-ledger-freeze-1 … -8 (each frozen column's inline offset, the widths
//     of the frozen header cells before it), --gw-ledger-freeze-end (where the frozen columns end; the scroller's
//     scroll-padding-inline-start reads it), and --gw-ledger-freeze-top (the head's height, border included; the
//     scroller's scroll-padding-block-start reads it, so a row reached by keyboard stops under the head, LG-7);
//   - `data-gw-scrolled` on the root while the box is scrolled sideways, only in a browser without scroll-driven
//     animations (the frozen edge's shadow reads it there).
// React and Svelte set style per property, so the root's own style props and these don't collide; when a framework
// rewrites the whole style attribute, the controller sees it and writes its properties again.
//
// The keyboard model (rowKeyboard: true), for rows that select or open on click:
//   - the body rows are one Tab stop: the row that last had focus, or held the focused control, keeps it; otherwise the
//     first rendered row does. A control inside a row keeps its own Tab stop;
//   - ArrowDown and ArrowUp move focus to the next or previous rendered row (and scroll it clear of the sticky head);
//   - Enter and Space dispatch a click on the row with the key's modifiers, so selection stays the product's click
//     handler (Shift extends, Ctrl or Cmd toggles);
//   - keys pressed on a control inside a row are that control's: only keys whose target is the row itself are handled;
//   - when the framework only moves the focused row (a reorder), focus stays on it;
//   - when the focused row leaves the data, focus goes to the row now in its place, not to the page; when it only
//     unmounted (scrolled out of a virtualised window) focus is left alone. Telling the two apart needs the keys of every
//     row in the data: pass hasKey(key), or call keys(set) in the same commit as the render (useLayoutEffect, or Svelte's
//     $effect.pre). A virtualised ledger without either warns the first time it has to guess.
// A focused control in the grid (not a row) is scrolled into view with 'nearest' on keyboard focus, so a control half
// under the frozen columns or half past the edge comes fully into view; frozen cells are skipped (always in view).
const BODY_ROW = '[data-gw-part=ledger-body] [data-gw-part=ledger-row]';
const HEAD = '[data-gw-part=ledger-head]';
const HEAD_ROW = '[data-gw-part=ledger-head] > [data-gw-part=ledger-row]';
const MAX_FREEZE = 8;
const live = new WeakMap();

// tracks of a grid-template-columns value that don't have one definite size in every row (template mode, LG-2)
function indefiniteTracks(value) {
  const t = String(value || '').replace(/\[[^\]]*\]/g, ' ').trim();
  const split = (s, sep) => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (d === 0 && (sep === ' ' ? /\s/.test(ch) : ch === sep)) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim()); return out; };
  const length = s => /^(0|-?[\d.]+(px|r?em|ch|ex|cap|lh|rlh|vw|vh|vi|vb|vmin|vmax|cm|mm|in|pt|pc|q|%))$/i.test(s) || /^(calc|min|max|clamp)\(/i.test(s);
  const bad = [];
  const check = tr => {
    const rep = tr.match(/^repeat\((.*)\)$/i);
    if (rep) { const [n, ...rest] = split(rep[1], ','); if (!/^\d+$/.test(n)) { bad.push(tr); return; } for (const x of split(rest.join(','), ' ')) check(x); return; }
    const mm = tr.match(/^minmax\((.*)\)$/i);
    if (mm) { const [lo] = split(mm[1], ','); if (!length(lo)) bad.push(tr); return; }
    if (!length(tr)) bad.push(tr);
  };
  for (const tr of split(t, ' ')) check(tr);
  return bad;
}

export function ledger(root, opts = {}) {
  if (!root || root.nodeType !== 1) throw new TypeError('ledger(root): root must be an element ([data-gw-part=ledger])');
  live.get(root)?.destroy();
  const rowKeyboard = !!opts.rowKeyboard;
  const keyAttr = opts.keyAttr || 'data-gw-key';
  const hasKey = typeof opts.hasKey === 'function' ? opts.hasKey : null;
  const scroller = root.querySelector('[data-gw-part=ledger-scroller]');
  const warned = new Set();
  const warn = (k, msg) => { if (warned.has(k)) return; warned.add(k); console.warn(`[groundwork ledger] ${msg}`); };
  const written = new Set();
  let dataKeys = null, stopKey = null, focused = null, focusedIndex = 0, dead = false, frame = 0;

  const rows = () => [...root.querySelectorAll(BODY_ROW)];
  const keyOf = r => r.getAttribute(keyAttr);
  const known = () => !!hasKey || !!dataKeys;
  const inData = k => k != null && (hasKey ? !!hasKey(k) : !!dataKeys && dataKeys.has(k));
  const virtual = () => !!root.querySelector('[data-gw-part=ledger-body][data-gw-virtual]');

  // ---- the row Tab stop ------------------------------------------------------------------------------------------
  function sync(moved = false) {
    if (dead || !rowKeyboard) return;
    const all = rows();
    // the framework moved the focused row (a reorder takes it out and puts it back, which drops focus to the page)
    if (moved && focused?.isConnected && (document.activeElement === document.body || document.activeElement === null)) focused.focus({ preventScroll: true });
    if (focused && !focused.isConnected) {
      const k = keyOf(focused);
      // without the data's keys, a row that left the DOM is taken as removed (an unvirtualised ledger)
      const gone = known() ? !inData(k) : true;
      if (!known() && virtual()) warn('keys', 'the focused row left a virtualised body and the controller has no hasKey(key) or keys(set), so it took the row as deleted and moved focus; pass the keys so a row that only scrolled out of the window keeps focus where it was');
      const fell = document.activeElement === document.body || document.activeElement === null;
      // a row remounted under the same key (a framework re-created its element) gets focus back
      const again = !gone && k != null ? all.find(r => keyOf(r) === k) : null;
      const heir = gone ? all[Math.min(focusedIndex, all.length - 1)] : again;
      focused = null;
      if (heir && fell) { stopKey = keyOf(heir); heir.focus({ preventScroll: true }); }
    } else if (focused) focusedIndex = all.indexOf(focused);
    const stop = all.find(r => keyOf(r) === stopKey) ?? all[0];
    for (const r of all) { const t = r === stop ? '0' : '-1'; if (r.getAttribute('tabindex') !== t) r.setAttribute('tabindex', t); }
  }
  function moveTo(row) {
    stopKey = keyOf(row); sync();
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'nearest' });
  }
  const onFocusIn = e => {
    const el = e.target;
    const row = el.closest?.(BODY_ROW);
    if (rowKeyboard) {
      if (row && row === el) { focused = row; focusedIndex = rows().indexOf(row); } else focused = null;
      if (row && root.contains(row) && keyOf(row) !== stopKey) { stopKey = keyOf(row); sync(); }
    }
    // a control (not a row) reached by keyboard comes fully into view, clear of the frozen columns (scroll-padding)
    if (row === el || el === root || !el.matches?.(':focus-visible')) return;
    if (el.closest('[data-gw-freeze]')) return;
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const onFocusOut = () => { setTimeout(() => { if (focused?.isConnected && document.activeElement !== focused) focused = null; }); };
  const onKeyDown = e => {
    if (!rowKeyboard) return;
    const row = e.target;
    if (!row.matches?.(BODY_ROW) || !root.contains(row) || e.altKey) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const all = rows(); const next = all[all.indexOf(row) + (e.key === 'ArrowDown' ? 1 : -1)];
      e.preventDefault();
      if (next) moveTo(next);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();   // Space would scroll the box
      row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey }));
    }
  };

  // ---- frozen offsets, the head's height, the template check ------------------------------------------------------
  const set = (prop, value) => { written.add(prop); if (root.style.getPropertyValue(prop) !== value) root.style.setProperty(prop, value); };
  const unset = prop => { if (written.has(prop)) { root.style.removeProperty(prop); written.delete(prop); } };
  function measure() {
    if (dead) return;
    const headRow = root.querySelector(HEAD_ROW);
    const cells = headRow ? [...headRow.children].filter(c => c.matches('[data-gw-part=ledger-cell]')) : [];
    const frozen = cells.filter(c => c.hasAttribute('data-gw-freeze'));
    const idx = c => parseInt(c.getAttribute('data-gw-freeze'), 10);
    if (!frozen.every((c, i) => cells[i] === c && idx(c) === i + 1)) {
      warn('prefix', `frozen columns must be a contiguous prefix of the head, numbered data-gw-freeze="1", "2", … in order; found ${cells.map((c, i) => c.hasAttribute('data-gw-freeze') ? `${i + 1}:${c.getAttribute('data-gw-freeze') || '?'}` : `${i + 1}:-`).join(' ')}. Each offset is the widths of the frozen columns before it, so a column between frozen ones slides under them (LG-6).`);
    }
    if (frozen.length > MAX_FREEZE) warn('max', `at most ${MAX_FREEZE} frozen columns (data-gw-freeze="1" … "${MAX_FREEZE}"); ${frozen.length} found`);
    let x = 0;
    const seen = new Set();
    for (const c of [...frozen].sort((a, b) => idx(a) - idx(b))) {
      const n = idx(c); if (!(n >= 1 && n <= MAX_FREEZE) || seen.has(n)) continue; seen.add(n);
      set(`--gw-ledger-freeze-${n}`, `${+x.toFixed(3)}px`);
      x += c.getBoundingClientRect().width;
    }
    for (let n = 1; n <= MAX_FREEZE; n++) if (!seen.has(n)) unset(`--gw-ledger-freeze-${n}`);
    set('--gw-ledger-freeze-end', `${+x.toFixed(3)}px`);
    const head = root.querySelector(HEAD);
    set('--gw-ledger-freeze-top', `${head ? +head.getBoundingClientRect().height.toFixed(3) : 0}px`);
    // template mode: every track needs one definite size, or head and rows stop pairing (LG-2)
    const content = root.getAttribute('data-gw-mode') === 'content';
    if (!content) {
      const bad = indefiniteTracks(getComputedStyle(root).getPropertyValue('--gw-ledger-columns'));
      if (bad.length) warn('tracks', `template mode needs a definite size for every track (fixed lengths, or minmax(<length>, <flex>)); ${bad.join(', ')} would size to each row's own content, so the head and rows stop lining up (LG-2). Use data-gw-mode="content" for content-sized columns (not virtualised).`);
    } else if (virtual()) warn('content-virtual', 'data-gw-mode="content" sizes columns to the rows that exist, so with a virtualised body the columns would change as you scroll: use template mode');
    observeSizes(head, frozen);
  }

  // ---- observers ------------------------------------------------------------------------------------------------
  const schedule = () => { if (!frame && !dead) frame = requestAnimationFrame(() => { frame = 0; measure(); sync(); }); };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
  let sized = [];
  function observeSizes(head, frozen) {
    if (!ro) return;
    const want = [head, scroller, ...frozen].filter(Boolean);
    if (want.length === sized.length && want.every((e, i) => e === sized[i])) return;
    ro.disconnect(); sized = want; for (const e of want) ro.observe(e);
  }
  const headTouched = recs => recs.some(r => { const t = r.target.nodeType === 1 ? r.target : r.target.parentElement; return !!t && (t.matches(HEAD) || !!t.closest(HEAD) || [...r.addedNodes, ...r.removedNodes].some(n => n.nodeType === 1 && (n.matches(HEAD) || !!n.querySelector?.(HEAD)))); });
  const tree = new MutationObserver(recs => { sync(!!focused && recs.some(r => [...r.removedNodes].some(n => n === focused || n.contains?.(focused)))); if (headTouched(recs)) schedule(); });
  const attrs = new MutationObserver(schedule);
  // the root's style, class, or mode changed (a new template, or a framework rewrote the whole style attribute and wiped
  // what this controller wrote): measure again. Writes only happen when a value differs, so its own writes settle.
  const own = new MutationObserver(schedule);
  const supportsScrollTimeline = typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline: scroll()');
  const onScroll = () => { const s = Math.abs(scroller.scrollLeft) > 0; if (s !== root.hasAttribute('data-gw-scrolled')) root.toggleAttribute('data-gw-scrolled', s); };

  tree.observe(root, { childList: true, subtree: true });
  attrs.observe(root, { attributes: true, subtree: true, attributeFilter: ['data-gw-freeze'] });
  own.observe(root, { attributes: true, attributeFilter: ['style', 'class', 'data-gw-mode', 'data-gw-density', 'data-gw-layout'] });
  root.addEventListener('focusin', onFocusIn);
  root.addEventListener('focusout', onFocusOut);
  root.addEventListener('keydown', onKeyDown);
  if (scroller && !supportsScrollTimeline) { scroller.addEventListener('scroll', onScroll, { passive: true }); onScroll(); }
  measure(); sync();

  const api = {
    /** Measure again now: frozen offsets, the head's height, and the row Tab stop. Observers call it on their own. */
    update() { measure(); sync(); },
    /** The keys of every row in the data (not only the rendered ones), so a removed row can be told from one that
     *  scrolled out of a virtualised window. Call it in the same commit as the render. */
    keys(next) { dataKeys = next instanceof Set ? next : new Set(next || []); sync(); },
    /** Stop: observers and listeners off, the row tabindex and the root properties it wrote removed. */
    destroy() {
      if (dead) return; dead = true;
      if (frame) cancelAnimationFrame(frame);
      tree.disconnect(); attrs.disconnect(); own.disconnect(); ro?.disconnect();
      root.removeEventListener('focusin', onFocusIn); root.removeEventListener('focusout', onFocusOut); root.removeEventListener('keydown', onKeyDown);
      if (scroller && !supportsScrollTimeline) scroller.removeEventListener('scroll', onScroll);
      if (rowKeyboard) for (const r of rows()) r.removeAttribute('tabindex');
      for (const p of [...written]) unset(p);
      root.removeAttribute('data-gw-scrolled');
      if (live.get(root) === api) live.delete(root);
    },
  };
  live.set(root, api);
  return api;
}

export { indefiniteTracks };
