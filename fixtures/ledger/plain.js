// The plain fixture (template mode, div markup, 40 rows, two frozen columns, one open row, row keyboard on).
// ?fault=<name> applies one negative control (fixture.css and below); the runner checks it fails only its outcome.
import { ledger } from '/src/ledger.js';
import { makeRows } from './data.js';
import { mountLedger } from './dom.js';
const fault = new URLSearchParams(location.search).get('fault') || '';
if (fault) document.documentElement.dataset.fault = fault;
const rows = makeRows(40);
if (fault === 'bare1fr') rows[3].a = 'Ships from the far warehouse only, in about three weeks';
// noncontig: the card column isn't frozen and the tags column after it takes freeze 2, so columns 1 and 3 are frozen
const app = mountLedger(document.getElementById('plain'), { rows, label: 'Wishlist prices', roles: fault !== 'noroles', open: new Set([rows[4].key]), freeze: fault === 'noncontig' ? ['open', 'tags'] : ['open', 'name'] });
if (fault === 'bare1fr') app.root.querySelector('[data-gw-key=r3] [data-col=a] a').classList.add('long');
// an abbreviated name whose title spells it out (LG-4): an <abbr> title is its full form even though it doesn't repeat
// the shown text; abbrspan puts the same title on a <span>, which gives no full text, so LG-4 must fail
{ const span = app.root.querySelector('[data-gw-key=r1] .name'); const ab = document.createElement(fault === 'abbrspan' ? 'span' : 'abbr');
  ab.className = 'name'; ab.textContent = 'CMM #410 FA, BL, EA, FE, Serialized, Galaxy Foil'; ab.title = 'Commander Masters #410 · Full Art, Borderless, Extended Art, Foil Etched, Serialized, Galaxy Foil'; span.replaceWith(ab); }
window.__lgApp = app;
window.__lgCtl = ledger(app.root, { rowKeyboard: true });
