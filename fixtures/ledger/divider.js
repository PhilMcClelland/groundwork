// Content mode with a frozen first column, in a box half a pixel down, rows whose wrapped text gives them fractional
// heights (13px text on an 18.57px line), and a sideways scroll. Modelled on Snowlands' deck comparison, where a frozen
// cell's ground rounded up over the hairline of the row above (LG-6: each frozen body cell's ground starts 1px below
// its row's top edge). ?fault=noinset removes that inset (the negative control).
import { ledger } from '/src/ledger.js';
const fault = new URLSearchParams(location.search).get('fault') || '';
if (fault) document.documentElement.dataset.fault = fault;
const DECKS = ['Atraxa', 'Kinnan', 'Yuriko', 'Tymna and Thrasios', 'Najeela', 'Korvold'];
const CARDS = ['Sol Ring', 'Arcane Signet', 'Rhystic Study', 'Cultivate', 'Command Tower', 'Counterspell', 'Mind Stone', 'Fierce Guardianship', 'Smothering Tithe', 'Cyclonic Rift', 'Demonic Tutor', 'Esper Sentinel', 'Mana Crypt', 'Chrome Mox', 'Swords to Plowshares', 'Brainstorm', 'Ponder', 'Dark Ritual', 'Lotus Petal', 'Mystic Remora'];
const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v); for (const k of kids) if (k != null) e.append(k); return e; };
const COLS = [['card', 'Card'], ['decks', 'In decks'], ['need', 'Need'], ['own', 'Own'], ['short', 'Shortfall']];
const head = el('div', { role: 'rowgroup', 'data-gw-part': 'ledger-head' }, el('div', { role: 'row', 'data-gw-part': 'ledger-row' }, ...COLS.map(([k, t]) => el('div', { role: 'columnheader', 'data-gw-part': 'ledger-cell', 'data-gw-freeze': k === 'card' ? '1' : null, 'data-gw-align': ['need', 'own', 'short'].includes(k) ? 'end' : null }, t))));
const body = el('div', { role: 'rowgroup', 'data-gw-part': 'ledger-body' });
[...CARDS, ...CARDS].forEach((name, i) => {
  const decks = DECKS.filter((_, j) => (i + j) % 3 !== 0).slice(0, 1 + (i % 5)).join(', ');
  const need = 1 + (i % 3), own = i % 2;
  const cell = (k, text) => el('div', { role: 'cell', 'data-gw-part': 'ledger-cell', 'data-gw-freeze': k === 'card' ? '1' : null, 'data-gw-align': ['need', 'own', 'short'].includes(k) ? 'end' : null }, el('span', {}, text));
  body.append(el('div', { role: 'row', 'data-gw-part': 'ledger-row', 'data-gw-key': `c${i}` }, cell('card', name), cell('decks', decks), cell('need', String(need)), cell('own', String(own)), cell('short', String(need - own))));
});
const root = el('div', { 'data-gw-part': 'ledger', 'data-gw-mode': 'content', id: 'divider' }, el('div', { 'data-gw-part': 'ledger-scroller' }, el('div', { role: 'table', 'aria-label': 'Cards missing from collection', 'data-gw-part': 'ledger-grid' }, head, body)));
document.getElementById('divider-host').append(root);
ledger(root);
window.__lgReady = true;
