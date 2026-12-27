// A small, read-only admin table (no row keyboard: rows don't select or open on click). data-gw-collapse="md" turns it
// into a list below 48rem of its own width: the head isn't drawn (still read), the optional columns (data-gw-collapse=
// "hide") aren't drawn either, and the rest wrap. One row's details are open, from a button in its first cell.
import { ledger } from '/src/ledger.js';
const USERS = [['Ada Lovelace', 'ada@example.com', 'Admin', '2 min ago'], ['Grace Hopper', 'grace.hopper@example.com', 'Editor', '1 h ago'], ['Alan Turing', 'alan@example.com', 'Viewer', 'yesterday'], ['Katherine Johnson', 'k.johnson@example.com', 'Editor', '3 days ago'], ['Edsger Dijkstra', 'edsger@example.com', 'Viewer', 'last week'], ['Barbara Liskov', 'barbara.liskov@example.com', 'Admin', '5 min ago'], ['Donald Knuth', 'knuth@example.com', 'Viewer', 'in March'], ['Margaret Hamilton', 'margaret@example.com', 'Editor', '2 h ago'], ['Ken Thompson', 'ken@example.com', 'Viewer', 'today'], ['Frances Allen', 'fran.allen@example.com', 'Editor', '4 days ago'], ['John Backus', 'backus@example.com', 'Viewer', 'last month'], ['Radia Perlman', 'radia@example.com', 'Admin', '1 min ago']];
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v); for (const k of kids) if (k != null) e.append(k); return e; };
const COLS = [['user', 'User'], ['email', 'Email', 'hide'], ['role', 'Role'], ['seen', 'Last seen', 'hide']];
const open = new Set([2]);
const head = el('div', { role: 'rowgroup', 'data-gw-part': 'ledger-head' }, el('div', { role: 'row', 'data-gw-part': 'ledger-row' }, ...COLS.map(([, t, h]) => el('div', { role: 'columnheader', 'data-gw-part': 'ledger-cell', 'data-gw-collapse': h || null }, t))));
const body = el('div', { role: 'rowgroup', 'data-gw-part': 'ledger-body' });
// ?mode=content draws the same table in content mode (subgrid), which must collapse the same way. ?collapse=sm uses the
// 30rem container query instead; ?layout=list leaves the query off and sets data-gw-layout="list" from a viewport
// breakpoint, as a product would. ?fault=hidegap is the negative control (fixture.css): hidden cells put back in flow.
const q = new URLSearchParams(location.search);
const mode = q.get('mode'), byLayout = q.get('layout') === 'list';
if (q.get('fault')) document.documentElement.dataset.fault = q.get('fault');
const root = el('div', { 'data-gw-part': 'ledger', 'data-gw-collapse': byLayout ? null : q.get('collapse') === 'sm' ? 'sm' : 'md', 'data-gw-mode': mode === 'content' ? 'content' : null, id: 'admin' }, el('div', { 'data-gw-part': 'ledger-scroller' }, el('div', { role: 'table', 'aria-label': 'Users', 'data-gw-part': 'ledger-grid' }, head, body)));
document.getElementById('admin-host').append(root);
if (byLayout) { const mq = matchMedia('(width < 30rem)'); const set = () => { if (mq.matches) root.dataset.gwLayout = 'list'; else delete root.dataset.gwLayout; }; set(); mq.addEventListener('change', set); }
function render() {
  body.replaceChildren(...USERS.flatMap((u, i) => {
    const btn = el('button', { type: 'button', class: 'more', 'aria-expanded': String(open.has(i)), 'aria-label': `Details for ${u[0]}` }, open.has(i) ? '\u2212' : '+');
    btn.addEventListener('click', () => { open.has(i) ? open.delete(i) : open.add(i); render(); });
    const row = el('div', { role: 'row', 'data-gw-part': 'ledger-row', 'data-gw-key': `u${i}`, 'data-gw-state': open.has(i) ? 'open' : null },
      el('div', { role: 'cell', 'data-gw-part': 'ledger-cell' }, btn, el('span', {}, u[0])),
      ...u.slice(1).map((v, j) => el('div', { role: 'cell', 'data-gw-part': 'ledger-cell', 'data-gw-collapse': COLS[j + 1][2] || null }, el('span', {}, v))));
    return open.has(i) ? [row, el('div', { role: 'row', 'data-gw-part': 'ledger-expansion', 'data-gw-key': `u${i}` }, el('div', { role: 'cell', 'data-gw-part': 'ledger-cell' }, el('p', {}, `${u[0]} has ${u[2].toLowerCase()} access, signed in ${u[3]}. Two-factor sign-in is on.`)))] : [row];
  }));
}
render();
window.__lgCtl = ledger(root);
