// The "product" for the component fixtures: plain markup and product-owned state, rendered into a root (the document,
// or an open shadow root). Each fixture page imports this, so plain, shadow-root, strict-CSP, and late-define pages
// carry the same markup and differ only in their environment.
//   import { render } from './fixture.js'; render(root, { define: true | ms })
import { define } from '../../src/core.js';
import { GwDialog } from '../../src/dialog.js';
import { GwTooltip } from '../../src/tooltip.js';

const MARKUP = `
<main>
  <h1>Fixture: <span class="env"></span></h1>
  <p>Running text with a <a id="cite" href="#src">cited source</a> and a toolbar button <button type="button" id="icon" aria-label="Settings">⚙</button>.</p>
  <gw-tooltip for="cite" popover="manual">The source, described</gw-tooltip>
  <gw-tooltip for="icon" popover="manual">Settings for this page</gw-tooltip>
  <div class="intro">An introduction tall enough that the page is scrolled when the dialog opens.</div>
  <p><button type="button" id="open">Open dialog</button></p>
  <div class="tall">${'<p>Page text that makes the page scroll.</p>'.repeat(40)}</div>
  <gw-dialog id="dlg">
    <dialog data-gw-part="surface">
      <header class="head"><h2 data-gw-part="title">Dialog title</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
      <div data-gw-part="body">
        <p>Body text. <button type="button" id="in-tip-btn">Hint</button></p>
        <gw-tooltip for="in-tip-btn" popover="manual">A tooltip inside the dialog</gw-tooltip>
        ${'<p>Dialog content that scrolls inside the body.</p>'.repeat(30)}
      </div>
      <footer class="foot"><button type="button" id="menu-btn" aria-expanded="false" aria-controls="menu" aria-haspopup="menu">Choose</button></footer>
      <div id="menu" role="menu" aria-label="Choices" hidden><button type="button" role="menuitem">First choice</button><button type="button" role="menuitem">Second choice</button><button type="button" role="menuitem">Third choice</button></div>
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
  // a stand-in for another library's dropdown inside the dialog (Mantine's Portal target, Bits UI): absolutely
  // positioned inside the dialog, opening below its last row so it overflows the dialog's box, with its own Escape
  // handler on the document
  const setMenu = on => {
    mb.setAttribute('aria-expanded', String(on)); menu.hidden = !on;
    if (on) { const d = dlg.querySelector('dialog').getBoundingClientRect(), r = mb.getBoundingClientRect(); menu.style.setProperty('left', `${Math.round(r.left - d.left)}px`); menu.style.setProperty('top', `${Math.round(r.bottom - d.top + 4)}px`); menu.querySelector('[role=menuitem]').focus(); }
  };
  mb.addEventListener('click', () => setMenu(mb.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && mb.getAttribute('aria-expanded') === 'true') { setMenu(false); mb.focus(); } });
  for (const it of menu.querySelectorAll('[role=menuitem]')) it.addEventListener('click', () => { setMenu(false); mb.focus(); window.__gwPicked = it.textContent; });
  // late define: React/Svelte would set the property before the element is defined
  if (defineAt) { dlg.open = false; setTimeout(() => define([GwDialog, GwTooltip]), defineAt); }
  else define([GwDialog, GwTooltip]);
  return { dlg };
}
