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
import { makeToaster } from './toaster.js';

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
  <div class="tall">${'<p>Page text that makes the page scroll.</p>'.repeat(40)}</div>
  <gw-dialog id="dlg">
    <dialog data-gw-part="surface">
      <header class="head"><h2 data-gw-part="title">Dialog title</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
      <div data-gw-part="body">
        <p>Body text. <button type="button" id="in-tip-btn">Hint</button></p>
        <gw-tooltip for="in-tip-btn" popover="manual">A tooltip inside the dialog</gw-tooltip>
        ${'<p>Dialog content that scrolls inside the body.</p>'.repeat(30)}
      </div>
      <footer class="foot"><button type="button" id="menu-btn" aria-haspopup="menu">Choose</button> <button type="button" id="dlg-menu-btn">More</button> <button type="button" id="dlg-toast">Notify</button>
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
  const toast = makeToaster();
  $('#page-toast').addEventListener('click', () => toast('Saved'));
  $('#dlg-toast').addEventListener('click', () => toast('Sent from the dialog'));
  // late define: React/Svelte would set the property before the element is defined
  const all = [GwDialog, GwTooltip, GwMenu, GwToastRegion];
  if (defineAt) { dlg.open = false; sheet.open = false; setTimeout(() => define(all), defineAt); }
  else define(all);
  return { dlg };
}
