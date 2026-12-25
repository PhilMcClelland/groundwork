// Content mode on <table> markup (the Orders shape): ledger-grid is the grid, head, body, rows, and expansions are
// subgrids, so auto tracks fit the widest content in any row, and an order's items (a ledger-group in its expansion)
// sit under the parent's Items, Qty, and Total columns. A row click opens the order; so does its chevron. Explicit roles
// on every element, since display: grid on table elements can drop their roles. window.__lgApp is the re-render hook.
import { ledger } from '/src/ledger.js';
const STORES = ['Card Kingdom', 'Face to Face Games', '401 Games', 'Hairy Tarantula', 'Wizard\u2019s Tower', 'Dragon\u2019s Den'];
const CARDS = ['Sol Ring', 'Arcane Signet', 'Rhystic Study', 'Cultivate', 'Command Tower', 'Counterspell', 'Mind Stone'];
const money = c => `$${(c / 100).toFixed(2)}`;
const order = i => { const items = Array.from({ length: 1 + (i % 3) }, (_, j) => ({ name: CARDS[(i + j * 2) % CARDS.length], qty: 1 + ((i + j) % 4), price: 120 + ((i * 37 + j * 91) % 2400) })); return { key: `o${i}`, store: STORES[i % STORES.length], date: `2026-12-${String(1 + (i % 24)).padStart(2, '0')}`, status: i % 4 === 3 ? 'Received' : i % 4 === 1 ? 'Shipped' : 'Placed', items, received: i % 4 === 3 }; };
const COLS = [['open', 'Details', true], ['store', 'Store'], ['date', 'Date'], ['status', 'Status'], ['items', 'Items'], ['qty', 'Qty'], ['total', 'Total']];
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v); for (const k of kids) if (k != null) e.append(k); return e; };
const chev = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('width', '14'); s.setAttribute('height', '14'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'chev'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', 'M4 6l4 4 4-4'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.5'); s.append(p); return s; };
const FZ = { open: '1', store: '2' }, END = ['qty', 'total'];

const state = { rows: Array.from({ length: 30 }, (_, i) => order(i)), open: new Set(['o5']) };
let next = 30;
const head = el('thead', { role: 'rowgroup', 'data-gw-part': 'ledger-head' }, el('tr', { role: 'row', 'data-gw-part': 'ledger-row' }, ...COLS.map(([k, t, sr]) => el('th', { role: 'columnheader', scope: 'col', 'data-gw-part': 'ledger-cell', 'data-gw-freeze': FZ[k], 'data-gw-align': END.includes(k) ? 'end' : null }, sr ? el('span', { class: 'sr-only' }, t) : t))));
const body = el('tbody', { role: 'rowgroup', 'data-gw-part': 'ledger-body' });
const table = el('table', { role: 'grid', 'aria-label': 'Orders', 'data-gw-part': 'ledger-grid' }, head, body);
const root = el('div', { 'data-gw-part': 'ledger', 'data-gw-mode': 'content', id: 'orders' }, el('div', { 'data-gw-part': 'ledger-scroller' }, table));
document.getElementById('orders-host').append(root);
const toggle = k => { state.open.has(k) ? state.open.delete(k) : state.open.add(k); render(); };
const byKey = new Map();
const rowEl = o => {
  const btn = el('button', { type: 'button', class: 'open-btn', 'aria-label': `Items in the ${o.store} order` }, chev());
  btn.addEventListener('click', e => { e.stopPropagation(); toggle(o.key); });
  const td = (k, ...kids) => el('td', { role: 'gridcell', 'data-gw-part': 'ledger-cell', 'data-gw-freeze': FZ[k], 'data-gw-align': END.includes(k) ? 'end' : null }, ...kids);
  const total = o.items.reduce((a, it) => a + it.qty * it.price, 0);
  const tr = el('tr', { role: 'row', 'data-gw-part': 'ledger-row', 'data-gw-key': o.key },
    td('open', btn), td('store', el('span', {}, o.store)), td('date', el('span', {}, o.date)), td('status', el('span', {}, o.status)),
    td('items', el('span', {}, `${o.items.length} item${o.items.length > 1 ? 's' : ''}`)), td('qty', el('span', {}, String(o.items.reduce((a, it) => a + it.qty, 0)))), td('total', el('span', {}, money(total))));
  tr.addEventListener('click', e => { if (e.target.closest('a, button')) return; toggle(o.key); });
  return tr;
};
const expEl = o => el('tr', { role: 'row', 'data-gw-part': 'ledger-expansion', 'data-gw-key': o.key },
  el('td', { role: 'gridcell', 'data-gw-part': 'ledger-cell', colspan: '3' },
    el('ul', { 'data-gw-part': 'ledger-group', 'aria-label': `Items in the ${o.store} order` }, ...o.items.map(it => el('li', { 'data-gw-part': 'ledger-group-row' }, el('span', { class: 'i-name' }, it.name), el('span', { class: 'i-qty' }, `\u00d7${it.qty}`), el('span', { class: 'i-price' }, money(it.qty * it.price)))))));
function render() {
  const want = new Set(state.rows.map(r => r.key));
  for (const [k, v] of byKey) if (!want.has(k)) { v.row.remove(); v.exp?.remove(); byKey.delete(k); }
  let at = body.firstChild;
  for (const o of state.rows) {
    let v = byKey.get(o.key); if (!v) { v = { row: rowEl(o), exp: null }; byKey.set(o.key, v); }
    const isOpen = state.open.has(o.key);
    const st = [isOpen && 'open', o.received && 'unavailable'].filter(Boolean).join(' ');
    if ((v.row.getAttribute('data-gw-state') || '') !== st) st ? v.row.setAttribute('data-gw-state', st) : v.row.removeAttribute('data-gw-state');
    v.row.querySelector('.open-btn').setAttribute('aria-expanded', String(isOpen));
    if (at !== v.row) body.insertBefore(v.row, at); at = v.row.nextSibling;
    if (isOpen) { if (!v.exp) v.exp = expEl(o); if (at !== v.exp) body.insertBefore(v.exp, at); at = v.exp.nextSibling; }
    else if (v.exp) { if (at === v.exp) at = v.exp.nextSibling; v.exp.remove(); v.exp = null; }
  }
}
render();
window.__lgApp = {
  root, render,
  add(n = 3, at = 0) { const fresh = Array.from({ length: n }, () => order(next++)); state.rows.splice(at, 0, ...fresh); render(); },
  remove(k) { state.rows = state.rows.filter(r => r.key !== k); render(); },
  reorder() { state.rows.reverse(); render(); },
  setTemplate(t) { root.style.setProperty('--gw-ledger-columns', t); },
  dataKeys: () => state.rows.map(r => r.key),
  windowKeys: () => state.rows.map(r => r.key),
};
window.__lgCtl = ledger(root, { rowKeyboard: true });
