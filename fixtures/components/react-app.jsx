// React 19 fixture: the same product as fixture.js, written as a React app. define() runs before createRoot, so React
// sets `open` as a property and listens to gw-toggle through `ongw-toggle` (React 19 custom-element events).
// Bundled for the page by scripts/build-fixtures.mjs (a test harness only; Groundwork itself has no build, D3);
// the gw modules stay external, so the page runs the real src/ files.
import { useState, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { define } from '/src/core.js';
import { GwDialog } from '/src/dialog.js';
import { GwTooltip } from '/src/tooltip.js';
define([GwDialog, GwTooltip]);

function App() {
  const [open, setOpen] = useState(false);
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
      <p><button type="button" id="open" onClick={() => setOpen(true)}>Open dialog</button></p>
      <div className="tall">{Array.from({ length: 40 }, (_, i) => <p key={i}>Page text that makes the page scroll.</p>)}</div>
      <gw-dialog id="dlg" open={open} ongw-toggle={e => { setOpen(e.detail.open); window.__gwToggles = (window.__gwToggles || []).concat(e.detail.reason); }}>
        <dialog data-gw-part="surface" ref={dlgEl}>
          <header className="head"><h2 data-gw-part="title">Dialog title</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
          <div data-gw-part="body">
            <p>Body text. <button type="button" id="in-tip-btn">Hint</button></p>
            <gw-tooltip for="in-tip-btn" popover="manual">A tooltip inside the dialog</gw-tooltip>
            {Array.from({ length: 30 }, (_, i) => <p key={i}>Dialog content that scrolls inside the body.</p>)}
          </div>
          <footer className="foot"><button type="button" id="menu-btn" ref={mb} aria-expanded={String(menu)} aria-controls="menu" aria-haspopup="menu" onClick={() => setMenu(m => !m)}>Choose</button></footer>
          <div id="menu" role="menu" aria-label="Choices" hidden={!menu} ref={menuEl}>
            {['First choice', 'Second choice', 'Third choice'].map(t => <button key={t} type="button" role="menuitem" onClick={() => choose(t)}>{t}</button>)}
          </div>
        </dialog>
      </gw-dialog>
    </main>
  );
}
createRoot(document.getElementById('app')).render(<App />);
