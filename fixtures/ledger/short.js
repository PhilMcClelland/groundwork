// A short, read-only list in content mode (subgrid), modelled on a suggestions box: a handful of rows, no scroll box of
// its own, so the page scrolls and the head goes with it. data-gw-head="static" on the root declares that (LG-7). Rows
// hold the declared height as a minimum and grow when a value needs a second line (LG-5 in content mode). Collapses to
// the list layout below 30rem of its own width (data-gw-collapse="sm", LG-11).
//   ?head=sticky  leaves the attribute off (LG-7 must then fail: the head moves with the content)
//   ?short=1      squeezes one row below the declared height (LG-5 must then fail: a minimum, never shorter)
import { ledger } from '/src/ledger.js';
const q = new URLSearchParams(location.search);
const IDEAS = [['Import from Archidekt', 'Paste a deck URL and its cards land in the wishlist, tagged with the deck', 'Sam', 14], ['Price alerts by email', null, 'Robin', 11], ['Dark mode for the phone list', null, 'Alex', 9], ['Show the cheapest store first', null, 'Jo', 7], ['Group by set', null, 'Kim', 5], ['Export to CSV', null, 'Lee', 3], ['Share a wishlist link', null, 'Pat', 2], ['Hide foils', null, 'Max', 1]];
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v); for (const k of kids) if (k != null) e.append(k); return e; };
const COLS = [['idea', 'Suggestion'], ['by', 'From'], ['votes', 'Votes', 'end']];
const head = el('div', { role: 'rowgroup', 'data-gw-part': 'ledger-head' }, el('div', { role: 'row', 'data-gw-part': 'ledger-row' }, ...COLS.map(([, t, a]) => el('div', { role: 'columnheader', 'data-gw-part': 'ledger-cell', 'data-gw-align': a || null }, t))));
const body = el('div', { role: 'rowgroup', 'data-gw-part': 'ledger-body' }, ...IDEAS.map(([t, note, by, n], i) => el('div', { role: 'row', 'data-gw-part': 'ledger-row', 'data-gw-key': `s${i}`, style: q.get('short') && i === 3 ? 'min-height: 30px; height: 30px; overflow: hidden' : null },
  el('div', { role: 'cell', 'data-gw-part': 'ledger-cell' }, el('div', {}, el('span', { class: 'idea' }, t), note ? el('span', { class: 'note' }, note) : null, note ? el('span', { class: 'note' }, 'Planned · 2 comments') : null)),
  el('div', { role: 'cell', 'data-gw-part': 'ledger-cell' }, el('span', {}, by)),
  el('div', { role: 'cell', 'data-gw-part': 'ledger-cell', 'data-gw-align': 'end' }, el('span', {}, String(n))))));
const root = el('div', { 'data-gw-part': 'ledger', 'data-gw-mode': 'content', 'data-gw-collapse': 'sm', 'data-gw-head': q.get('head') === 'sticky' ? null : 'static', id: 'short' }, el('div', { 'data-gw-part': 'ledger-scroller' }, el('div', { role: 'table', 'aria-label': 'Suggestions', 'data-gw-part': 'ledger-grid' }, head, body)));
document.getElementById('short-host').append(root);
window.__lgCtl = ledger(root);
