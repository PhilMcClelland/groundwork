// React 19 fixture: the same product as fixture.js, written as a React app. define() runs before createRoot, so React
// sets `open` as a property and listens to gw-toggle through `ongw-toggle` (React 19 custom-element events).
// Bundled for the page by scripts/build-fixtures.mjs (a test harness only; Groundwork itself has no build, D3);
// the gw modules stay external, so the page runs the real src/ files.
import { useState, useRef, useEffect, useLayoutEffect, useReducer } from 'react';
import { createRoot } from 'react-dom/client';
import './adapter.js';   // before define(), as Snowlands registers its Escape adapter
import { define } from '/src/core.js';
import { GwDialog } from '/src/dialog.js';
import { GwTooltip } from '/src/tooltip.js';
import { GwMenu } from '/src/menu.js';
import { GwToastRegion } from '/src/toast.js';
import { GwPopover } from '/src/popover.js';
import { GwCombobox } from '/src/combobox.js';
import { SETS, ARCH, CARDS, slug, match } from './combo-product.js';
define([GwDialog, GwTooltip, GwMenu, GwToastRegion, GwPopover, GwCombobox]);

// gw-combobox as a React product holds it: a controlled input, options and chips rendered from state, the events applied
// (combo-product.js does the same in plain DOM). kind: 'one' | 'several' | 'free'
const cbLog = (k, v) => { const c = window.__gwCb ||= {}; (c[k] ||= []).push(v); };
// text fields (CSS only): React owns the price field's value and its error; the clear button empties it and puts focus back
function TextFields() {
  const [price, setPrice] = useState('abc'); const priceEl = useRef(null);
  const bad = price !== '' && !/^\d+(\.\d{1,2})?$/.test(price);
  return (
    <section className="textfields">
      <div data-gw-part="textfield" data-gw-size="xs"><div data-gw-part="textfield-control"><span data-gw-part="textfield-start" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M11 11l3 3" stroke="currentColor" strokeWidth="1.5" /></svg></span><input id="tf-search" data-gw-part="textfield-input" type="search" aria-label="Search cards" placeholder="Search cards" /></div></div>
      <div data-gw-part="textfield"><label data-gw-part="textfield-label" htmlFor="tf-name">Tracker name</label><span data-gw-part="textfield-description" id="tf-name-d">Up to 60 letters</span><div data-gw-part="textfield-control"><input id="tf-name" data-gw-part="textfield-input" aria-describedby="tf-name-d" maxLength={60} placeholder="e.g. Kamigawa: Neon Dynasty" /></div></div>
      <div data-gw-part="textfield" data-gw-size="md"><label data-gw-part="textfield-label" htmlFor="tf-price">Max price</label><div data-gw-part="textfield-control"><span data-gw-part="textfield-start" aria-hidden="true">$</span><input id="tf-price" ref={priceEl} data-gw-part="textfield-input" inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} aria-invalid={bad || undefined} aria-describedby={bad ? 'tf-price-e' : undefined} /><span data-gw-part="textfield-end"><button type="button" id="tf-price-clear" aria-label="Clear max price" onClick={() => { setPrice(''); priceEl.current.focus(); }}>×</button></span></div>{bad && <span data-gw-part="textfield-error" id="tf-price-e">Enter a number, like 4.50</span>}</div>
      <div data-gw-part="textfield"><label data-gw-part="textfield-label" htmlFor="tf-off">Moxfield link</label><div data-gw-part="textfield-control"><input id="tf-off" data-gw-part="textfield-input" disabled defaultValue="moxfield.com/decks/abc" /></div></div>
      <div data-gw-part="textfield"><label data-gw-part="textfield-label" htmlFor="tf-notes">Notes</label><div data-gw-part="textfield-control"><textarea id="tf-notes" data-gw-part="textfield-input" rows={2} data-gw-max-rows="4" placeholder="Anything to remember" /></div></div>
    </section>
  );
}

function Combo({ id, label, listLabel, kind, items, max = 0, empty = 'No matches', delay = 0, ...attrs }) {
  const [query, setQuery] = useState(''), [chosen, setChosen] = useState(kind === 'several' ? [] : null), [shown, setShown] = useState(kind === 'free' ? [] : items);
  const host = useRef(null);
  const labelOf = v => items.find(x => slug(x) === v) || '';
  useEffect(() => {
    const q = kind === 'one' && chosen && query === labelOf(chosen) ? '' : query;
    const r = kind === 'free' ? (query.trim() ? match(items, query) : []) : match(items, q);
    if (!delay) { setShown(r); return; }
    const t = setTimeout(() => setShown(r), delay); return () => clearTimeout(t);
  }, [query, chosen]);
  const pick = e => {
    cbLog(`${id}:pick`, e.detail.value);
    if (kind === 'several') { setChosen(c => c.includes(e.detail.value) ? c : [...c, e.detail.value]); setQuery(''); }
    else { setChosen(e.detail.value); setQuery(e.detail.label); }
  };
  const remove = v => setChosen(c => c.filter(x => x !== v));
  const isSel = v => kind === 'several' ? chosen.includes(v) : chosen === v;
  return (
    <gw-combobox id={id} ref={host} {...attrs} max={max || undefined} ongw-pick={pick} ongw-remove={e => { cbLog(`${id}:remove`, e.detail.value); remove(e.detail.value); }}
      ongw-leave={() => { cbLog(`${id}:leave`, query); setQuery(chosen ? labelOf(chosen) : ''); }} ongw-toggle={e => cbLog(`${id}:toggle`, `${e.detail.open ? 'open' : 'closed'}:${e.detail.reason}`)}>
      <label htmlFor={`${id}-in`}>{label}</label>
      <div data-gw-part="field" className="cb-field">
        {kind === 'several' && chosen.map(v => <span key={v} className="chip" data-gw-chip="" data-value={v}>{labelOf(v)} <button type="button" aria-label={`Remove ${labelOf(v)}`} onClick={() => { remove(v); host.current.announce(`${labelOf(v)} removed`); document.getElementById(`${id}-in`).focus(); cbLog(`${id}:chip-remove`, v); }}>×</button></span>)}
        <input id={`${id}-in`} type="text" value={query} onChange={e => setQuery(e.target.value)}
          onKeyDown={kind === 'free' ? e => { if (e.key === 'Enter' && !e.defaultPrevented) { e.preventDefault(); cbLog(`${id}:search`, e.currentTarget.value); } } : undefined} />
      </div>
      <div role="listbox" aria-label={listLabel} popover="manual" className="cb-list">
        {shown.map(x => <div key={x} role="option" id={`${id}-o-${slug(x)}`} data-value={slug(x)} aria-selected={String(isSel(slug(x)))} aria-disabled={kind === 'several' && max && chosen.length >= max && !isSel(slug(x)) ? 'true' : undefined}>{x}</div>)}
        {!shown.length && (kind !== 'free' || query.trim()) && <p data-gw-part="empty">{empty}</p>}
      </div>
      <div data-gw-part="status" role="status"></div>
    </gw-combobox>
  );
}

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
  const [pop, setPop] = useState(false);
  const [store, setStore] = useState(false);
  // gw-select: native selects (CSS only), controlled, as a product holds them
  const [cbDlg, setCbDlg] = useState(false);
  const [pageSel, setPageSel] = useState('all'), [popSel, setPopSel] = useState('name'), [dlgSel, setDlgSel] = useState('all'), [selDlg, setSelDlg] = useState(false);
  const selChange = set => e => { set(e.target.value); window.__gwSelChanges = (window.__gwSelChanges || []).concat(`${e.target.id}=${e.target.value}`); };
  // choice controls (CSS only): "All stores" is tri-state. mixed is a DOM property React doesn't hold, and a click clears
  // it, so it is set again after every render, and a press ignored while busy forces a render to put it back (CH-5)
  const [allState, setAllState] = useState('mixed'), [, bump] = useReducer(x => x + 1, 0), allEl = useRef(null);
  useLayoutEffect(() => { allEl.current.indeterminate = allState === 'mixed'; });
  const allChange = () => { const next = window.__gwChBusy ? allState : allState === 'on' ? 'off' : 'on'; if (next === allState) bump(); else setAllState(next); window.__gwChAll = (window.__gwChAll || []).concat(next); };
  const mb = useRef(null), menuEl = useRef(null), dlgEl = useRef(null), popEl = useRef(null), sb = useRef(null), storeEl = useRef(null), price = useRef(null);
  // the stand-in for another library's dropdown inside the popover (fixture.js says what it stands for)
  useEffect(() => {
    if (!store) return;
    const p = popEl.current.getBoundingClientRect(), r = sb.current.getBoundingClientRect();
    storeEl.current.style.setProperty('left', `${Math.round(r.left - p.left)}px`); storeEl.current.style.setProperty('top', `${Math.round(r.bottom - p.top + 4)}px`);
    storeEl.current.querySelector('[role=menuitem]').focus();
    const esc = e => { if (e.key === 'Escape') { setStore(false); sb.current.focus(); } };
    document.addEventListener('keydown', esc); return () => document.removeEventListener('keydown', esc);
  }, [store]);
  const pickStore = t => { setStore(false); window.__gwStorePicked = t; sb.current.focus(); };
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
      <p><button type="button" id="pop-btn">Price alert</button> <button type="button" id="after-pop">Next control</button> <button type="button" id="pop2-btn">Columns</button> <button type="button" id="view-btn">View</button></p>
      <gw-popover id="pop" for="pop-btn" popover="manual" aria-label="Price alert" ref={popEl} open={pop} ongw-toggle={e => { setPop(e.detail.open); window.__gwPopToggles = (window.__gwPopToggles || []).concat(e.detail.reason); }}>
        <div data-gw-part="body">
          <p className="pop-row"><label>Alert below <input type="text" id="pop-price" inputMode="decimal" defaultValue="2.50" ref={price} /></label></p>
          <p className="pop-row"><label><input type="checkbox" id="pop-foil" /> Foil only</label> <button type="button" id="pop-hint" aria-label="About foil">?</button></p>
          <gw-tooltip for="pop-hint" popover="manual">Foil printings only</gw-tooltip>
          <p className="pop-note">Alerts are checked once a day against the listed price at every store you follow. The alert fires once, then waits until the price goes back above it.</p>
          <p className="pop-row"><button type="button" id="pop-manage" onClick={() => { setOpen(true); setPop(false); }}>Manage alerts…</button></p>
          <p className="pop-row"><button type="button" id="pop-sub-btn">Hide stores</button><gw-popover id="pop-sub" for="pop-sub-btn" popover="manual" aria-label="Hide stores"><label><input type="checkbox" id="pop-sub-sold" /> Sold out</label> <button type="button" data-gw-part="close">Done</button></gw-popover></p>
          <p className="pop-row"><button type="button" id="pop-store-btn" aria-haspopup="menu" ref={sb} aria-controls={store ? 'pop-store' : undefined} onClick={() => setStore(x => !x)}>Any store</button></p>
        </div>
        <footer className="pop-foot"><button type="button" id="pop-cancel" data-gw-part="close">Cancel</button> <button type="button" id="pop-save" onClick={() => { window.__gwPopSaved = price.current.value; setPop(false); }}>Save</button></footer>
        <div id="pop-store" role="menu" aria-label="Stores" hidden={!store} ref={storeEl}>
          {['Store one', 'Store two', 'Store three'].map(t => <button key={t} type="button" role="menuitem" onClick={() => pickStore(t)}>{t}</button>)}
        </div>
      </gw-popover>
      <gw-popover id="pop2" for="pop2-btn" popover="manual" aria-label="Columns"><p className="pop-row"><label><input type="checkbox" id="pop2-price" defaultChecked /> Price</label></p><p className="pop-row"><label><input type="checkbox" /> Store</label></p><p className="pop-row"><button type="button" id="sort-btn">Sort by</button></p><gw-menu id="sort-menu" for="sort-btn" popover="manual" aria-label="Sort by"><button type="button" role="menuitem">Name</button><button type="button" role="menuitem">Price</button></gw-menu><button type="button" data-gw-part="close">Done</button></gw-popover>
      <gw-menu id="view-menu" for="view-btn" popover="manual" aria-label="View"><button type="button" role="menuitem">Compact</button><button type="button" role="menuitem">Comfortable</button><button type="button" role="menuitem" id="labels-btn" data-gw-keep-open="">Labels…</button></gw-menu>
      <gw-popover id="labels" for="labels-btn" popover="manual" aria-label="Labels"><p className="pop-row"><label><input type="checkbox" id="labels-set" defaultChecked /> Set code</label></p><button type="button" data-gw-part="close">Done</button></gw-popover>
      <div className="tall">{Array.from({ length: 40 }, (_, i) => <p key={i}>Page text that makes the page scroll.</p>)}</div>
      <section className="selects">
        <p><label data-gw-part="select-label" htmlFor="page-sel">Orders</label><select id="page-sel" data-gw-part="select" value={pageSel} onChange={selChange(setPageSel)}><option value="all">Any order status</option><option value="not">Not ordered</option><option value="exact">Ordered exact printing</option><option value="other">Ordered a different printing</option></select></p>
        <p><button type="button" id="sel-pop-btn">Stores</button> <button type="button" id="sel-dlg-btn" onClick={() => setSelDlg(true)}>Filters</button></p>
        <gw-popover id="sel-pop" for="sel-pop-btn" popover="manual" aria-label="Stores"><div data-gw-part="body"><p className="pop-row"><select id="pop-sel" data-gw-part="select" data-gw-size="sm" aria-label="Sort stores" value={popSel} onChange={selChange(setPopSel)}><option value="name">Name</option><option value="price">Lowest price</option><option value="count">Most cards</option></select></p><p className="pop-row"><label><input type="checkbox" id="sel-pop-check" /> Hide sold out</label></p></div></gw-popover>
      </section>
      <section className="choices">
          <p><label data-gw-part="choice"><input type="checkbox" id="ch-foil" data-gw-part="checkbox" defaultChecked /><span data-gw-part="choice-text"><span data-gw-part="choice-label">Show foils</span></span></label></p>
          <p><label data-gw-part="choice"><input type="checkbox" id="ch-all" data-gw-part="checkbox" ref={allEl} checked={allState === 'on'} onChange={allChange} /><span data-gw-part="choice-text"><span data-gw-part="choice-label">All stores</span></span></label></p>
          <p><label data-gw-part="choice" data-gw-size="md"><input type="checkbox" id="ch-mail" data-gw-part="checkbox" aria-labelledby="ch-mail-l" aria-describedby="ch-mail-d" /><span data-gw-part="choice-text"><span data-gw-part="choice-label" id="ch-mail-l">Email me price drops</span><span data-gw-part="choice-description" id="ch-mail-d">Once a day, only for cards on your wishlist</span></span></label></p>
          <p><label data-gw-part="choice"><input type="checkbox" id="ch-off" data-gw-part="checkbox" defaultChecked disabled /><span data-gw-part="choice-text"><span data-gw-part="choice-label">Track prices (always on)</span></span></label></p>
          <p><label data-gw-part="choice" data-gw-size="xs"><input type="checkbox" role="switch" id="sw-owned" data-gw-part="switch" defaultChecked /><span data-gw-part="choice-text"><span data-gw-part="choice-label">Hide owned</span></span></label>
            <label data-gw-part="choice" data-gw-size="md"><input type="checkbox" role="switch" id="sw-compact" data-gw-part="switch" /><span data-gw-part="choice-text"><span data-gw-part="choice-label">Compact rows</span></span></label></p>
          <fieldset className="radios"><legend>Condition</legend>
            <label data-gw-part="choice"><input type="radio" name="cond" value="nm" id="rd-nm" data-gw-part="radio" /><span data-gw-part="choice-text"><span data-gw-part="choice-label">Near mint</span></span></label>
            <label data-gw-part="choice"><input type="radio" name="cond" value="lp" id="rd-lp" data-gw-part="radio" defaultChecked /><span data-gw-part="choice-text"><span data-gw-part="choice-label">Lightly played</span></span></label>
            <label data-gw-part="choice"><input type="radio" name="cond" value="mp" id="rd-mp" data-gw-part="radio" /><span data-gw-part="choice-text"><span data-gw-part="choice-label">Moderately played</span></span></label></fieldset>
          <div role="radiogroup" aria-label="View" id="seg-view" data-gw-part="segmented"><label data-gw-part="segment"><input type="radio" name="view" value="cards" data-gw-part="segment-input" defaultChecked /><span>Cards</span></label><label data-gw-part="segment"><input type="radio" name="view" value="list" data-gw-part="segment-input" /><span>List</span></label><label data-gw-part="segment"><input type="radio" name="view" value="grid" data-gw-part="segment-input" disabled /><span>Grid</span></label><label data-gw-part="segment"><input type="radio" name="view" value="table" data-gw-part="segment-input" /><span>Table</span></label></div>
          <div role="radiogroup" aria-label="Side" id="seg-side" data-gw-part="segmented" data-gw-size="xs" data-gw-full=""><label data-gw-part="segment"><input type="radio" name="side" value="front" data-gw-part="segment-input" /><span>Front</span></label><label data-gw-part="segment"><input type="radio" name="side" value="back" data-gw-part="segment-input" defaultChecked /><span>Back</span></label></div>
        </section>
        <TextFields />
            <section className="combos">
        <form id="cb-form" onSubmit={e => { e.preventDefault(); window.__gwCbSubmits = (window.__gwCbSubmits || 0) + 1; }}>
          <Combo id="cb-set" label="Set" listLabel="Sets" kind="one" items={SETS} empty="No matching sets" />
          <Combo id="cb-arch" label="Archetypes" listLabel="Archetypes" kind="several" items={ARCH} max={3} multiple="" />
          <Combo id="cb-card" label="Card search" listLabel="Cards" kind="free" items={CARDS} delay={120} empty="No cards found" free-text="" />
          <p><button type="button" id="cb-after">After the comboboxes</button> <button type="button" id="cb-dlg-btn" onClick={() => setCbDlg(true)}>Pick a set</button> <button type="button" id="cb-pop-btn">Archetypes…</button> <button type="submit" id="cb-submit">Apply</button></p>
        </form>
        <gw-popover id="cb-pop" for="cb-pop-btn" popover="manual" aria-label="Archetypes"><div data-gw-part="body"><Combo id="cb-parch" label="Archetypes" listLabel="Archetypes" kind="several" items={ARCH} multiple="" open-on-focus="" /></div><button type="button" data-gw-part="close">Done</button></gw-popover>
      </section>
      <gw-dialog id="cb-dlg" open={cbDlg} ongw-toggle={e => setCbDlg(e.detail.open)}>
        <dialog data-gw-part="surface">
          <header className="head"><h2 data-gw-part="title">Pick a set</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
          <div data-gw-part="body"><Combo id="cb-dset" label="Set" listLabel="Sets" kind="one" items={SETS} empty="No matching sets" /></div>
        </dialog>
      </gw-dialog>
      <gw-dialog id="sel-dlg" open={selDlg} ongw-toggle={e => setSelDlg(e.detail.open)}>
        <dialog data-gw-part="surface">
          <header className="head"><h2 data-gw-part="title">Filters</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
          <div data-gw-part="body"><label data-gw-part="select-label" htmlFor="dlg-sel">Owned</label><select id="dlg-sel" data-gw-part="select" value={dlgSel} onChange={selChange(setDlgSel)}><option value="all">Any owned</option><option value="owned">Owned</option><option value="unowned">Not owned</option></select></div>
        </dialog>
      </gw-dialog>
      <gw-dialog id="dlg" open={open} ongw-toggle={e => { setOpen(e.detail.open); window.__gwToggles = (window.__gwToggles || []).concat(e.detail.reason); }}>
        <dialog data-gw-part="surface" ref={dlgEl}>
          <header className="head"><h2 data-gw-part="title">Dialog title</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
          <div data-gw-part="body">
            <p>Body text. <button type="button" id="in-tip-btn">Hint</button></p>
            <gw-tooltip for="in-tip-btn" popover="manual">A tooltip inside the dialog</gw-tooltip>
            {Array.from({ length: 30 }, (_, i) => <p key={i}>Dialog content that scrolls inside the body.</p>)}
          </div>
          <footer className="foot"><button type="button" id="menu-btn" ref={mb} aria-controls={menu ? 'menu' : undefined} aria-haspopup="menu" onClick={() => setMenu(m => !m)}>Choose</button> <button type="button" id="dlg-menu-btn">More</button> <button type="button" id="dlg-toast" onClick={() => toast('Sent from the dialog')}>Notify</button> <button type="button" id="dlg-pop-btn">Filter</button>
            <gw-popover for="dlg-pop-btn" popover="manual" placement="top-start" aria-label="Filter"><p className="pop-row"><label><input type="checkbox" id="dlg-pop-stock" /> In stock</label></p><p className="pop-row"><label><input type="checkbox" /> Foil</label></p><button type="button" data-gw-part="close">Done</button></gw-popover>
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
