// The "product" for the component fixtures: plain markup and product-owned state, rendered into a root (the document,
// or an open shadow root). Each fixture page imports this, so plain, shadow-root, strict-CSP, and late-define pages
// carry the same markup and differ only in their environment.
//   import { render } from './fixture.js'; render(root, { define: true | ms })
import './adapter.js';   // before define(): the product's Escape adapter runs first, as Snowlands' does
import { define } from '../../src/core.js';
import { GwDialog } from '../../src/dialog.js';
import { GwTooltip } from '../../src/tooltip.js';
import { GwMenu } from '../../src/menu.js';
import { GwToastRegion } from '../../src/toast.js';
import { GwPopover } from '../../src/popover.js';
import { GwCombobox } from '../../src/combobox.js';
import { makeToaster } from './toaster.js';
import { product, comboMarkup, SETS, ARCH, CARDS } from './combo-product.js';

const MARKUP = `
<main>
  <h1>Fixture: <span class="env"></span></h1>
  <p>Running text with a <a id="cite" href="#src">cited source</a> and a toolbar button <button type="button" id="icon" aria-label="Settings">⚙</button>.</p>
  <gw-tooltip for="cite" popover="manual">The source, described</gw-tooltip>
  <gw-tooltip for="icon" popover="manual">Settings for this page</gw-tooltip>
  <div class="intro">An introduction tall enough that the page is scrolled when the dialog opens.</div>
  <p><button type="button" id="open">Open dialog</button> <button type="button" id="open-sheet">Open sheet</button></p>
  <p><button type="button" id="page-menu-btn">Page actions</button> <button type="button" id="page-toast">Save</button></p>
  <gw-menu for="page-menu-btn" popover="manual" aria-label="Page actions"><button type="button" role="menuitem">Rename</button><button type="button" role="menuitem">Duplicate</button><button type="button" role="menuitem" data-gw-keep-open>Pin</button><button type="button" role="menuitem">Archive</button></gw-menu>
  <p><button type="button" id="pop-btn">Price alert</button> <button type="button" id="after-pop">Next control</button> <button type="button" id="pop2-btn">Columns</button> <button type="button" id="view-btn">View</button></p>
  <gw-popover id="pop" for="pop-btn" popover="manual" aria-label="Price alert">
    <div data-gw-part="body">
      <p class="pop-row"><label>Alert below <input type="text" id="pop-price" inputmode="decimal" value="2.50"></label></p>
      <p class="pop-row"><label><input type="checkbox" id="pop-foil"> Foil only</label> <button type="button" id="pop-hint" aria-label="About foil">?</button></p>
      <gw-tooltip for="pop-hint" popover="manual">Foil printings only</gw-tooltip>
      <p class="pop-note">Alerts are checked once a day against the listed price at every store you follow. The alert fires once, then waits until the price goes back above it.</p>
      <p class="pop-row"><button type="button" id="pop-manage">Manage alerts…</button></p>
      <p class="pop-row"><button type="button" id="pop-sub-btn">Hide stores</button><gw-popover id="pop-sub" for="pop-sub-btn" popover="manual" aria-label="Hide stores"><label><input type="checkbox" id="pop-sub-sold"> Sold out</label> <button type="button" data-gw-part="close">Done</button></gw-popover></p>
      <p class="pop-row"><button type="button" id="pop-store-btn" aria-haspopup="menu">Any store</button></p>
    </div>
    <footer class="pop-foot"><button type="button" id="pop-cancel" data-gw-part="close">Cancel</button> <button type="button" id="pop-save">Save</button></footer>
    <div id="pop-store" role="menu" aria-label="Stores" hidden><button type="button" role="menuitem">Store one</button><button type="button" role="menuitem">Store two</button><button type="button" role="menuitem">Store three</button></div>
  </gw-popover>
  <gw-popover id="pop2" for="pop2-btn" popover="manual" aria-label="Columns"><p class="pop-row"><label><input type="checkbox" id="pop2-price" checked> Price</label></p><p class="pop-row"><label><input type="checkbox"> Store</label></p><p class="pop-row"><button type="button" id="sort-btn">Sort by</button></p><gw-menu id="sort-menu" for="sort-btn" popover="manual" aria-label="Sort by"><button type="button" role="menuitem">Name</button><button type="button" role="menuitem">Price</button></gw-menu><button type="button" data-gw-part="close">Done</button></gw-popover>
  <gw-menu id="view-menu" for="view-btn" popover="manual" aria-label="View"><button type="button" role="menuitem">Compact</button><button type="button" role="menuitem">Comfortable</button><button type="button" role="menuitem" id="labels-btn" data-gw-keep-open>Labels…</button></gw-menu>
  <gw-popover id="labels" for="labels-btn" popover="manual" aria-label="Labels"><p class="pop-row"><label><input type="checkbox" id="labels-set" checked> Set code</label></p><button type="button" data-gw-part="close">Done</button></gw-popover>
  <div class="tall">${'<p>Page text that makes the page scroll.</p>'.repeat(40)}</div>
  <section class="selects">
    <p><label data-gw-part="select-label" for="page-sel">Orders</label><select id="page-sel" data-gw-part="select"><option value="all">Any order status</option><option value="not">Not ordered</option><option value="exact">Ordered exact printing</option><option value="other">Ordered a different printing</option></select></p>
    <p><button type="button" id="sel-pop-btn">Stores</button> <button type="button" id="sel-dlg-btn">Filters</button></p>
    <gw-popover id="sel-pop" for="sel-pop-btn" popover="manual" aria-label="Stores"><div data-gw-part="body"><p class="pop-row"><select id="pop-sel" data-gw-part="select" data-gw-size="sm" aria-label="Sort stores"><option value="name">Name</option><option value="price">Lowest price</option><option value="count">Most cards</option></select></p><p class="pop-row"><label><input type="checkbox" id="sel-pop-check"> Hide sold out</label></p></div></gw-popover>
  </section>
  <section class="choices">
    <p><label data-gw-part="choice"><input type="checkbox" id="ch-foil" data-gw-part="checkbox" checked><span data-gw-part="choice-text"><span data-gw-part="choice-label">Show foils</span></span></label></p>
    <p><label data-gw-part="choice"><input type="checkbox" id="ch-all" data-gw-part="checkbox"><span data-gw-part="choice-text"><span data-gw-part="choice-label">All stores</span></span></label></p>
    <p><label data-gw-part="choice" data-gw-size="md"><input type="checkbox" id="ch-mail" data-gw-part="checkbox" aria-labelledby="ch-mail-l" aria-describedby="ch-mail-d"><span data-gw-part="choice-text"><span data-gw-part="choice-label" id="ch-mail-l">Email me price drops</span><span data-gw-part="choice-description" id="ch-mail-d">Once a day, only for cards on your wishlist</span></span></label></p>
    <p><label data-gw-part="choice"><input type="checkbox" id="ch-off" data-gw-part="checkbox" checked disabled><span data-gw-part="choice-text"><span data-gw-part="choice-label">Track prices (always on)</span></span></label></p>
    <p><label data-gw-part="choice" data-gw-size="xs"><input type="checkbox" role="switch" id="sw-owned" data-gw-part="switch" checked><span data-gw-part="choice-text"><span data-gw-part="choice-label">Hide owned</span></span></label>
      <label data-gw-part="choice" data-gw-size="md"><input type="checkbox" role="switch" id="sw-compact" data-gw-part="switch"><span data-gw-part="choice-text"><span data-gw-part="choice-label">Compact rows</span></span></label></p>
    <fieldset class="radios"><legend>Condition</legend>
      <label data-gw-part="choice"><input type="radio" name="cond" value="nm" id="rd-nm" data-gw-part="radio"><span data-gw-part="choice-text"><span data-gw-part="choice-label">Near mint</span></span></label>
      <label data-gw-part="choice"><input type="radio" name="cond" value="lp" id="rd-lp" data-gw-part="radio" checked><span data-gw-part="choice-text"><span data-gw-part="choice-label">Lightly played</span></span></label>
      <label data-gw-part="choice"><input type="radio" name="cond" value="mp" id="rd-mp" data-gw-part="radio"><span data-gw-part="choice-text"><span data-gw-part="choice-label">Moderately played</span></span></label></fieldset>
    <div role="radiogroup" aria-label="View" id="seg-view" data-gw-part="segmented"><label data-gw-part="segment"><input type="radio" name="view" value="cards" data-gw-part="segment-input" checked><span>Cards</span></label><label data-gw-part="segment"><input type="radio" name="view" value="list" data-gw-part="segment-input"><span>List</span></label><label data-gw-part="segment"><input type="radio" name="view" value="grid" data-gw-part="segment-input" disabled><span>Grid</span></label><label data-gw-part="segment"><input type="radio" name="view" value="table" data-gw-part="segment-input"><span>Table</span></label></div>
    <div role="radiogroup" aria-label="Side" id="seg-side" data-gw-part="segmented" data-gw-size="xs" data-gw-full><label data-gw-part="segment"><input type="radio" name="side" value="front" data-gw-part="segment-input"><span>Front</span></label><label data-gw-part="segment"><input type="radio" name="side" value="back" data-gw-part="segment-input" checked><span>Back</span></label></div>
  </section>
  <section class="textfields">
    <div data-gw-part="textfield" data-gw-size="xs"><div data-gw-part="textfield-control"><span data-gw-part="textfield-start" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M11 11l3 3" stroke="currentColor" stroke-width="1.5"/></svg></span><input id="tf-search" data-gw-part="textfield-input" type="search" aria-label="Search cards" placeholder="Search cards"></div></div>
    <div data-gw-part="textfield"><label data-gw-part="textfield-label" for="tf-name">Tracker name</label><span data-gw-part="textfield-description" id="tf-name-d">Up to 60 letters</span><div data-gw-part="textfield-control"><input id="tf-name" data-gw-part="textfield-input" aria-describedby="tf-name-d" maxlength="60" placeholder="e.g. Kamigawa: Neon Dynasty"></div></div>
    <div data-gw-part="textfield" data-gw-size="md"><label data-gw-part="textfield-label" for="tf-price">Max price</label><div data-gw-part="textfield-control"><span data-gw-part="textfield-start" aria-hidden="true">$</span><input id="tf-price" data-gw-part="textfield-input" inputmode="decimal" value="abc" aria-invalid="true" aria-describedby="tf-price-e"><span data-gw-part="textfield-end"><button type="button" id="tf-price-clear" aria-label="Clear max price">×</button></span></div><span data-gw-part="textfield-error" id="tf-price-e">Enter a number, like 4.50</span></div>
    <div data-gw-part="textfield"><label data-gw-part="textfield-label" for="tf-off">Moxfield link</label><div data-gw-part="textfield-control"><input id="tf-off" data-gw-part="textfield-input" disabled value="moxfield.com/decks/abc"></div></div>
    <div data-gw-part="textfield"><label data-gw-part="textfield-label" for="tf-notes">Notes</label><div data-gw-part="textfield-control"><textarea id="tf-notes" data-gw-part="textfield-input" rows="2" data-gw-max-rows="4" placeholder="Anything to remember"></textarea></div></div>
  </section>
  <section class="combos">
    <form id="cb-form">
      ${comboMarkup('cb-set', { label: 'Set', listLabel: 'Sets' })}
      ${comboMarkup('cb-arch', { label: 'Archetypes', listLabel: 'Archetypes', attrs: 'multiple max="3"' })}
      ${comboMarkup('cb-card', { label: 'Card search', listLabel: 'Cards', attrs: 'free-text' })}
      <p><button type="button" id="cb-after">After the comboboxes</button> <button type="button" id="cb-dlg-btn">Pick a set</button> <button type="button" id="cb-pop-btn">Archetypes…</button> <button type="submit" id="cb-submit">Apply</button></p>
    </form>
    <gw-popover id="cb-pop" for="cb-pop-btn" popover="manual" aria-label="Archetypes"><div data-gw-part="body">${comboMarkup('cb-parch', { label: 'Archetypes', listLabel: 'Archetypes', attrs: 'multiple open-on-focus' })}</div><button type="button" data-gw-part="close">Done</button></gw-popover>
  </section>
  <gw-dialog id="cb-dlg">
    <dialog data-gw-part="surface">
      <header class="head"><h2 data-gw-part="title">Pick a set</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
      <div data-gw-part="body">${comboMarkup('cb-dset', { label: 'Set', listLabel: 'Sets' })}</div>
    </dialog>
  </gw-dialog>
  <gw-dialog id="sel-dlg">
    <dialog data-gw-part="surface">
      <header class="head"><h2 data-gw-part="title">Filters</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
      <div data-gw-part="body"><label data-gw-part="select-label" for="dlg-sel">Owned</label><select id="dlg-sel" data-gw-part="select"><option value="all">Any owned</option><option value="owned">Owned</option><option value="unowned">Not owned</option></select></div>
    </dialog>
  </gw-dialog>
  <gw-dialog id="dlg">
    <dialog data-gw-part="surface">
      <header class="head"><h2 data-gw-part="title">Dialog title</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
      <div data-gw-part="body">
        <p>Body text. <button type="button" id="in-tip-btn">Hint</button></p>
        <gw-tooltip for="in-tip-btn" popover="manual">A tooltip inside the dialog</gw-tooltip>
        ${'<p>Dialog content that scrolls inside the body.</p>'.repeat(30)}
      </div>
      <footer class="foot"><button type="button" id="menu-btn" aria-haspopup="menu">Choose</button> <button type="button" id="dlg-menu-btn">More</button> <button type="button" id="dlg-toast">Notify</button> <button type="button" id="dlg-pop-btn">Filter</button>
        <gw-popover for="dlg-pop-btn" popover="manual" placement="top-start" aria-label="Filter"><p class="pop-row"><label><input type="checkbox" id="dlg-pop-stock"> In stock</label></p><p class="pop-row"><label><input type="checkbox"> Foil</label></p><button type="button" data-gw-part="close">Done</button></gw-popover>
        <gw-menu for="dlg-menu-btn" popover="manual" placement="top-start" aria-label="More"><button type="button" role="menuitem">Edit</button><button type="button" role="menuitem">Copy link</button><button type="button" role="menuitem">Delete</button></gw-menu></footer>
      <div id="menu" role="menu" aria-label="Choices" hidden><button type="button" role="menuitem">First choice</button><button type="button" role="menuitem">Second choice</button><button type="button" role="menuitem">Third choice</button></div>
    </dialog>
  </gw-dialog>
  <gw-dialog id="sheet" sheet="end">
    <dialog data-gw-part="surface">
      <header class="head"><h2 data-gw-part="title">Sheet title</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
      <div data-gw-part="body"><p>A sheet against the end edge. <button type="button" id="sheet-action">Sheet action</button></p>${'<p>Sheet content that scrolls inside the body.</p>'.repeat(30)}</div>
    </dialog>
  </gw-dialog>
</main>`;

export function render(root, { label = '', defineAt = 0 } = {}) {
  const box = document.createElement('div'); box.innerHTML = MARKUP; root.append(...box.childNodes);
  const $ = s => root.querySelector(s);
  $('.env').textContent = label;
  const dlg = $('#dlg'), menu = $('#menu'), mb = $('#menu-btn');
  // product state: the product owns `open` and applies gw-toggle
  const state = { open: false };
  const apply = () => { dlg.open = state.open; };
  $('#open').addEventListener('click', () => { state.open = true; apply(); });
  dlg.addEventListener('gw-toggle', e => { state.open = e.detail.open; window.__gwToggles = (window.__gwToggles || []).concat(e.detail.reason); });
  const sheet = $('#sheet');
  $('#open-sheet').addEventListener('click', () => { sheet.open = true; });
  sheet.addEventListener('gw-toggle', e => { window.__gwSheetToggles = (window.__gwSheetToggles || []).concat(e.detail.reason); });
  // a stand-in for another library's dropdown inside the dialog (Mantine's Portal target): absolutely positioned
  // inside the dialog, opening below its last row so it overflows the dialog's box, with its own Escape handler on
  // the document. It says it is open as Mantine's Select does: aria-controls while open, and no aria-expanded.
  const isOpen = () => mb.hasAttribute('aria-controls');
  const setMenu = on => {
    if (on) mb.setAttribute('aria-controls', 'menu'); else mb.removeAttribute('aria-controls'); menu.hidden = !on;
    if (on) { const d = dlg.querySelector('dialog').getBoundingClientRect(), r = mb.getBoundingClientRect(); menu.style.setProperty('left', `${Math.round(r.left - d.left)}px`); menu.style.setProperty('top', `${Math.round(r.bottom - d.top + 4)}px`); menu.querySelector('[role=menuitem]').focus(); }
  };
  mb.addEventListener('click', () => setMenu(!isOpen()));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) { setMenu(false); mb.focus(); } });
  for (const it of menu.querySelectorAll('[role=menuitem]')) it.addEventListener('click', () => { setMenu(false); mb.focus(); window.__gwPicked = it.textContent; });
  // gw-menu activations, and toasts from the page and from inside the dialog
  for (const m of root.querySelectorAll('gw-menu')) m.addEventListener('click', e => { const it = e.target.closest('[role=menuitem]'); if (it) window.__gwMenuPicked = it.textContent; });
  // gw-popover: the product closes it on Save; "Manage alerts…" opens the dialog (focus there closes the popover); a
  // stand-in for another library's dropdown inside it (as Mantine's Select with withinPortal false): positioned in the
  // popover, reaching past its box, aria-controls while open, its own document Escape handler
  const pop = $('#pop'), sb = $('#pop-store-btn'), store = $('#pop-store');
  pop.addEventListener('gw-toggle', e => { window.__gwPopToggles = (window.__gwPopToggles || []).concat(e.detail.reason); });
  $('#pop-save').addEventListener('click', () => { window.__gwPopSaved = $('#pop-price').value; pop.open = false; });
  $('#pop-manage').addEventListener('click', () => { state.open = true; apply(); pop.open = false; });
  const storeOpen = () => sb.hasAttribute('aria-controls');
  const setStore = on => {
    if (on) sb.setAttribute('aria-controls', 'pop-store'); else sb.removeAttribute('aria-controls'); store.hidden = !on;
    if (on) { const p = pop.getBoundingClientRect(), r = sb.getBoundingClientRect(); store.style.setProperty('left', `${Math.round(r.left - p.left)}px`); store.style.setProperty('top', `${Math.round(r.bottom - p.top + 4)}px`); store.querySelector('[role=menuitem]').focus(); }
  };
  sb.addEventListener('click', () => setStore(!storeOpen()));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && storeOpen()) { setStore(false); sb.focus(); } });
  for (const it of store.querySelectorAll('[role=menuitem]')) it.addEventListener('click', () => { setStore(false); sb.focus(); window.__gwStorePicked = it.textContent; });
  // gw-select: native selects, CSS only. The product applies their value (change) and opens the select dialog
  const selDlg = $('#sel-dlg');
  $('#sel-dlg-btn').addEventListener('click', () => { selDlg.open = true; });
  for (const sel of root.querySelectorAll('select')) sel.addEventListener('change', () => { window.__gwSelChanges = (window.__gwSelChanges || []).concat(`${sel.id}=${sel.value}`); });
  // choice controls (CSS only): the product sets mixed (a DOM property, cleared by a click) and keeps it while the
  // set is partial; a press on "All stores" turns every store on or off, as Snowlands' store filter does
  // (mixed → all on → all off → all on). While a save is busy (window.__gwChBusy) the product ignores the press and puts
  // mixed back, as Snowlands' tracker bulk bar does: the browser has already cleared it and ticked the box (CH-5)
  const chAll = $('#ch-all'); let allState = 'mixed'; const showAll = () => { chAll.checked = allState === 'on'; chAll.indeterminate = allState === 'mixed'; }; showAll();
  chAll.addEventListener('change', () => { if (!window.__gwChBusy) allState = allState === 'on' ? 'off' : 'on'; showAll(); window.__gwChAll = (window.__gwChAll || []).concat(allState); });
  // text fields (CSS only): the clear button empties the price field, drops its error, and puts focus back in it
  $('#tf-price-clear').addEventListener('click', () => { const i = $('#tf-price'); i.value = ''; i.removeAttribute('aria-invalid'); i.focus(); });
  for (const i of root.querySelectorAll('.choices input')) i.addEventListener('change', () => { window.__gwCh = (window.__gwCh || []).concat(`${i.id || i.name + '=' + i.value}:${i.checked}`); });
  // gw-combobox: the product filters, renders options and chips, and applies the events (combo-product.js)
  product($('#cb-set'), { kind: 'one', items: SETS, empty: 'No matching sets' });
  product($('#cb-arch'), { kind: 'several', items: ARCH, max: 3 });
  product($('#cb-card'), { kind: 'free', items: CARDS, async: 120, empty: 'No cards found' });
  product($('#cb-parch'), { kind: 'several', items: ARCH });
  product($('#cb-dset'), { kind: 'one', items: SETS, empty: 'No matching sets' });
  $('#cb-form').addEventListener('submit', e => { e.preventDefault(); window.__gwCbSubmits = (window.__gwCbSubmits || 0) + 1; });
  const cbDlg = $('#cb-dlg');
  $('#cb-dlg-btn').addEventListener('click', () => { cbDlg.open = true; });
  const toast = makeToaster();
  $('#page-toast').addEventListener('click', () => toast('Saved'));
  $('#dlg-toast').addEventListener('click', () => toast('Sent from the dialog'));
  // late define: React/Svelte would set the property before the element is defined
  const all = [GwDialog, GwTooltip, GwMenu, GwToastRegion, GwPopover, GwCombobox];
  if (defineAt) { dlg.open = false; sheet.open = false; pop.open = false; selDlg.open = false; cbDlg.open = false; setTimeout(() => define(all), defineAt); }
  else define(all);
  return { dlg };
}
