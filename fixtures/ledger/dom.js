// A small keyed renderer in plain DOM for the ledger fixtures, standing in for a framework: it owns the rows (creates,
// updates, moves, and removes them by key), and the Ledger controller only measures and sets the row tab stop.
// window.__lgApp is the re-render hook the conformance runner drives (LG-8 removal, LG-10).
import { COLS, makeRow } from './data.js';

const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v); for (const k of kids) if (k != null) e.append(k); return e; };
const chevron = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('width', '14'); s.setAttribute('height', '14'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'chev'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', 'M4 6l4 4 4-4'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.5'); s.append(p); return s; };

// opts: { table: false (div markup) | true (<table> markup), roles: true, cellRole: 'gridcell'|'cell', freeze: ['open','name'] }
export function mountLedger(host, { rows, label, roles = true, cellRole = 'gridcell', gridRole = 'grid', freeze = ['open', 'name'], select = true, open = new Set(), id = '' }) {
  const R = r => roles ? r : null;
  const fz = line => { const i = freeze.indexOf(line); return i >= 0 ? String(i + 1) : null; };
  const state = { rows: [...rows], open: new Set(open), sel: new Set() };
  const head = el('div', { role: R('rowgroup'), 'data-gw-part': 'ledger-head' },
    el('div', { role: R('row'), 'data-gw-part': 'ledger-row' }, ...COLS.map(([line, text, sr]) => el('div', { role: R('columnheader'), 'data-gw-part': 'ledger-cell', 'data-gw-freeze': fz(line), 'data-gw-align': ['best', 'a', 'b'].includes(line) ? 'end' : null, 'data-col': line }, sr ? el('span', { class: 'sr-only' }, text) : text))));
  const body = el('div', { role: R('rowgroup'), 'data-gw-part': 'ledger-body' });
  const grid = el('div', { role: R(gridRole), 'aria-label': label, 'aria-rowcount': String(rows.length + 1), 'data-gw-part': 'ledger-grid' }, head, body);
  const scroller = el('div', { 'data-gw-part': 'ledger-scroller' }, grid);
  const root = el('div', { 'data-gw-part': 'ledger', id: id || null }, scroller);
  host.append(root);
  const byKey = new Map();   // key -> { row, exp }
  const rowEl = r => {
    const btn = el('button', { type: 'button', class: 'open-btn', 'aria-label': `Details for ${r.name}` }, chevron());
    btn.addEventListener('click', e => { e.stopPropagation(); state.open.has(r.key) ? state.open.delete(r.key) : state.open.add(r.key); render(); });
    const tagBtn = el('button', { type: 'button', class: 'tag-btn' }, r.tags);
    tagBtn.addEventListener('click', e => e.stopPropagation());
    const cell = (line, ...kids) => el('div', { role: R(cellRole), 'data-gw-part': 'ledger-cell', 'data-gw-freeze': fz(line), 'data-gw-align': ['best', 'a', 'b'].includes(line) ? 'end' : null, 'data-col': line }, ...kids);
    const row = el('div', { role: R('row'), 'data-gw-part': 'ledger-row', 'data-gw-key': r.key },
      cell('open', btn),
      cell('name', el('span', { class: 'name', title: r.name.length > 22 ? r.name : null }, r.name)),
      cell('tags', tagBtn),
      cell('best', el('span', {}, r.best)),
      cell('a', el('a', { href: `#${r.key}-a` }, r.a)),
      cell('b', el('a', { href: `#${r.key}-b` }, r.b)));
    if (select) row.addEventListener('click', e => { if (e.target.closest('a, button')) return; state.sel.has(r.key) ? state.sel.delete(r.key) : state.sel.add(r.key); render(); });
    return row;
  };
  const expEl = r => el('div', { role: R('row'), 'data-gw-part': 'ledger-expansion', 'data-gw-key': r.key },
    el('div', { role: R(cellRole), 'data-gw-part': 'ledger-cell', 'aria-colspan': String(COLS.length - 1) },
      el('ul', { 'data-gw-part': 'ledger-group', 'aria-label': `Printings of ${r.name}` }, ...r.printings.map(p => el('li', { 'data-gw-part': 'ledger-group-row' }, el('span', { class: 'g-set' }, p.set), el('span', { 'data-col': 'best', 'data-gw-align': 'end', class: 'g-price' }, p.price))))));
  function render() {
    const want = new Set(state.rows.map(r => r.key));
    for (const [k, v] of byKey) if (!want.has(k)) { v.row.remove(); v.exp?.remove(); byKey.delete(k); }
    let at = body.firstChild;
    state.rows.forEach((r, i) => {
      let v = byKey.get(r.key); if (!v) { v = { row: rowEl(r), exp: null }; byKey.set(r.key, v); }
      const isOpen = state.open.has(r.key), isSel = select && state.sel.has(r.key);
      const st = [isSel && 'selected', isOpen && 'open', r.unavailable && 'unavailable'].filter(Boolean).join(' ');
      if ((v.row.getAttribute('data-gw-state') || '') !== st) st ? v.row.setAttribute('data-gw-state', st) : v.row.removeAttribute('data-gw-state');
      if (select) v.row.setAttribute('aria-selected', String(isSel));
      v.row.setAttribute('aria-rowindex', String(i + 2));
      v.row.querySelector('.open-btn').setAttribute('aria-expanded', String(isOpen));
      if (at !== v.row) body.insertBefore(v.row, at); at = v.row.nextSibling;
      if (isOpen) { if (!v.exp) v.exp = expEl(r); if (at !== v.exp) body.insertBefore(v.exp, at); at = v.exp.nextSibling; }
      else if (v.exp) { if (at === v.exp) at = v.exp.nextSibling; v.exp.remove(); v.exp = null; }
    });
  }
  render();
  let n = state.rows.length;
  const app = {
    root, render,
    add(count = 3, at = 0) { const fresh = Array.from({ length: count }, () => makeRow(n++)); state.rows.splice(at, 0, ...fresh); render(); return fresh.map(r => r.key); },
    remove(key) { state.rows = state.rows.filter(r => r.key !== key); render(); },
    reorder() { state.rows.reverse(); render(); },
    setTemplate(t) { root.style.setProperty('--gw-ledger-columns', t); },
    dataKeys: () => state.rows.map(r => r.key),
    windowKeys: () => state.rows.map(r => r.key),
  };
  return app;
}
