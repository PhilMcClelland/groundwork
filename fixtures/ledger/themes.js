// The same ledger three times: unthemed (Groundwork's defaults are system colours, so it looks like no product), and
// two bindings that are neither Snowlands nor Bookshelf. Each binds only --gw-ledger-* tokens (fixture.css).
import { ledger } from '/src/ledger.js';
import { makeRows } from './data.js';
import { mountLedger } from './dom.js';
for (const t of ['plain', 'dark', 'paper']) {
  const rows = makeRows(16, 0);
  const app = mountLedger(document.getElementById(`host-${t}`), { rows, label: `Prices, ${t} binding`, open: new Set([rows[4].key]), id: `theme-${t}` });
  if (t === 'paper') app.root.setAttribute('data-gw-density', 'comfortable');
  ledger(app.root, { rowKeyboard: true });
}
window.__lgReady = true;
