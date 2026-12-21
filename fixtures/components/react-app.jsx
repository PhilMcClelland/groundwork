// React 19 fixture: the same product as fixture.js, written as a React app. define() runs before createRoot, so React
// sets `open` as a property and listens to gw-toggle through `ongw-toggle` (React 19 custom-element events).
// Bundled for the page by scripts/build-fixtures.mjs (a test harness only; Groundwork itself has no build, D3);
// the gw modules stay external, so the page runs the real src/ files.
import { useState, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './adapter.js';   // before define(), as Snowlands registers its Escape adapter
import { define } from '/src/core.js';
import { GwDialog } from '/src/dialog.js';
import { GwTooltip } from '/src/tooltip.js';
import { GwMenu } from '/src/menu.js';
import { GwToastRegion } from '/src/toast.js';
define([GwDialog, GwTooltip, GwMenu, GwToastRegion]);

// toasts: a tiny store, rendered by React into a region created by script (src/toast.js: only it may move)
let toasts = [], subs = new Set(), n = 0;
const setToasts = next => { toasts = next; subs.forEach(f => f()); };
const toast = m => setToasts([...toasts, { id: String(++n), m }]);
function Toaster() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force(x => x + 1); subs.add(f); return () => subs.delete(f); }, []);
  return <div className="toaster"><div className="toasts" role="status">{toasts.map(t => <div key={t.id} className="toast" data-gw-toast={t.id} data-gw-duration="2500"><p>{t.m}</p><button type="button" data-gw-part="close" aria-label="Dismiss">×</button></div>)}</div></div>;
}
const region = document.createElement('gw-toast-region'); document.body.append(region);
region.addEventListener('gw-dismiss', e => { setToasts(toasts.filter(t => t.id !== e.detail.id)); window.__gwDismissed = (window.__gwDismissed || []).concat(e.detail.reason); });
region.addEventListener('gw-hold', e => { window.__gwHeld = e.detail.held; });
createRoot(region).render(<Toaster />);
const menuPicked = e => { const it = e.target.closest('[role=menuitem]'); if (it) window.__gwMenuPicked = it.textContent; };

function App() {
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [menu, setMenu] = useState(false);
  const [picked, setPicked] = useState('');
  const mb = useRef(null), menuEl = useRef(null), dlgEl = useRef(null);
  useEffect(() => { window.__gwPicked = picked; }, [picked]);
  useEffect(() => {
    if (!menu) return;
    const d = dlgEl.current.getBoundingClientRect(), r = mb.current.getBoundingClientRect();
    menuEl.current.style.setProperty('left', `${Math.round(r.left - d.left)}px`); menuEl.current.style.setProperty('top', `${Math.round(r.bottom - d.top + 4)}px`);
    menuEl.current.querySelector('[role=menuitem]').focus();
    const esc = e => { if (e.key === 'Escape') { setMenu(false); mb.current.focus(); } };
    document.addEventListener('keydown', esc); return () => document.removeEventListener('keydown', esc);
  }, [menu]);
  const choose = t => { setMenu(false); setPicked(t); mb.current.focus(); };
  return (
    <main>
      <h1>Fixture: <span className="env">React 19</span></h1>
      <p>Running text with a <a id="cite" href="#src">cited source</a> and a toolbar button <button type="button" id="icon" aria-label="Settings">⚙</button>.</p>
      <gw-tooltip for="cite" popover="manual">The source, described</gw-tooltip>
      <gw-tooltip for="icon" popover="manual">Settings for this page</gw-tooltip>
      <div className="intro">An introduction tall enough that the page is scrolled when the dialog opens.</div>
      <p><button type="button" id="open" onClick={() => setOpen(true)}>Open dialog</button> <button type="button" id="open-sheet" onClick={() => setSheet(true)}>Open sheet</button></p>
      <p><button type="button" id="page-menu-btn">Page actions</button> <button type="button" id="page-toast" onClick={() => toast('Saved')}>Save</button></p>
      <gw-menu for="page-menu-btn" popover="manual" aria-label="Page actions" onClick={menuPicked}><button type="button" role="menuitem">Rename</button><button type="button" role="menuitem">Duplicate</button><button type="button" role="menuitem" data-gw-keep-open="">Pin</button><button type="button" role="menuitem">Archive</button></gw-menu>
      <div className="tall">{Array.from({ length: 40 }, (_, i) => <p key={i}>Page text that makes the page scroll.</p>)}</div>
      <gw-dialog id="dlg" open={open} ongw-toggle={e => { setOpen(e.detail.open); window.__gwToggles = (window.__gwToggles || []).concat(e.detail.reason); }}>
        <dialog data-gw-part="surface" ref={dlgEl}>
          <header className="head"><h2 data-gw-part="title">Dialog title</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
          <div data-gw-part="body">
            <p>Body text. <button type="button" id="in-tip-btn">Hint</button></p>
            <gw-tooltip for="in-tip-btn" popover="manual">A tooltip inside the dialog</gw-tooltip>
            {Array.from({ length: 30 }, (_, i) => <p key={i}>Dialog content that scrolls inside the body.</p>)}
          </div>
          <footer className="foot"><button type="button" id="menu-btn" ref={mb} aria-expanded={String(menu)} aria-controls="menu" aria-haspopup="menu" onClick={() => setMenu(m => !m)}>Choose</button> <button type="button" id="dlg-menu-btn">More</button> <button type="button" id="dlg-toast" onClick={() => toast('Sent from the dialog')}>Notify</button>
            <gw-menu for="dlg-menu-btn" popover="manual" placement="top-start" aria-label="More" onClick={menuPicked}><button type="button" role="menuitem">Edit</button><button type="button" role="menuitem">Copy link</button><button type="button" role="menuitem">Delete</button></gw-menu></footer>
          <div id="menu" role="menu" aria-label="Choices" hidden={!menu} ref={menuEl}>
            {['First choice', 'Second choice', 'Third choice'].map(t => <button key={t} type="button" role="menuitem" onClick={() => choose(t)}>{t}</button>)}
          </div>
        </dialog>
      </gw-dialog>
      <gw-dialog id="sheet" sheet="end" open={sheet} ongw-toggle={e => setSheet(e.detail.open)}>
        <dialog data-gw-part="surface">
          <header className="head"><h2 data-gw-part="title">Sheet title</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
          <div data-gw-part="body"><p>A sheet against the end edge. <button type="button" id="sheet-action">Sheet action</button></p>{Array.from({ length: 30 }, (_, i) => <p key={i}>Sheet content that scrolls inside the body.</p>)}</div>
        </dialog>
      </gw-dialog>
    </main>
  );
}
createRoot(document.getElementById('app')).render(<App />);
