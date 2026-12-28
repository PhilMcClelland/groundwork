// React 19 + TanStack Virtual (@tanstack/react-virtual): 10,000 rows on the Ledger's parts, the way Snowlands'
// DataTable lays them out (data-table.tsx): every row and an open row's expansion are siblings in the body, each
// absolutely positioned with its own translateY, so no wrapper sits between the rowgroup and its rows. The virtual
// slot is the row plus, when open, its measured expansion. React owns every row; the controller (src/ledger.js) owns
// the row tabindex and the root's --gw-ledger-freeze-*. window.__lgApp is the re-render hook the runner drives.
// Bundled by scripts/build-fixtures.mjs (test harness only); /src/ledger.js stays external, so the page runs it as is.
import { useState, useRef, useLayoutEffect, useEffect, useCallback, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ledger } from '/src/ledger.js';
import { makeRows, makeRow, ROW_H, TEMPLATE, COLS } from './data.js';

const N = 10000, FREEZE = ['open', 'name'], END = ['best', 'a', 'b'];
const fz = line => { const i = FREEZE.indexOf(line); return i >= 0 ? String(i + 1) : undefined; };
const Chev = () => <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className="chev"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>;

function Expansion({ r, style, onHeight }) {
  const ref = useRef(null);
  useLayoutEffect(() => { const el = ref.current; const report = () => onHeight(r.key, Math.ceil(el.getBoundingClientRect().height)); report(); const ro = new ResizeObserver(report); ro.observe(el); return () => ro.disconnect(); }, [r.key, onHeight]);
  return (
    <div ref={ref} role="row" data-gw-part="ledger-expansion" data-gw-key={r.key} style={style}>
      <div role="gridcell" data-gw-part="ledger-cell" aria-colspan={COLS.length - 1}>
        <ul data-gw-part="ledger-group" aria-label={`Printings of ${r.name}`}>{r.printings.map((p, j) => <li key={j} data-gw-part="ledger-group-row"><span className="g-set">{p.set}</span><span data-col="best" data-gw-align="end" className="g-price">{p.price}</span></li>)}</ul>
      </div>
    </div>
  );
}

function App() {
  const [rows, setRows] = useState(() => makeRows(N));
  const [open, setOpen] = useState(() => new Set(['r4']));
  const [sel, setSel] = useState(() => new Set());
  const [tpl, setTpl] = useState(TEMPLATE);
  const [expH, setExpH] = useState({});
  const root = useRef(null), scroller = useRef(null), ctl = useRef(null), next = useRef(N);
  const onHeight = useCallback((k, h) => setExpH(x => x[k] === h ? x : { ...x, [k]: h }), []);
  const v = useVirtualizer({ count: rows.length, getScrollElement: () => scroller.current, estimateSize: i => ROW_H + (open.has(rows[i].key) ? (expH[rows[i].key] ?? 0) : 0), overscan: 6, getItemKey: i => rows[i].key });
  useEffect(() => { v.measure(); }, [expH, open, rows]);   // a slot's size changed: lay the window out again
  useLayoutEffect(() => { ctl.current = ledger(root.current, { rowKeyboard: true }); window.__lgCtl = ctl.current; return () => ctl.current.destroy(); }, []);
  // every key in the data, in the same commit, so a row scrolled out of the window isn't taken as deleted
  useLayoutEffect(() => { ctl.current.keys(new Set(rows.map(r => r.key))); }, [rows]);
  const items = v.getVirtualItems();
  useEffect(() => {
    window.__lgApp = {
      add: (n = 3, at = 0) => setRows(rs => { const fresh = Array.from({ length: n }, () => makeRow(next.current++)); const c = [...rs]; c.splice(at, 0, ...fresh); return c; }),
      remove: k => setRows(rs => rs.filter(r => r.key !== k)),
      reorder: () => setRows(rs => [...rs].reverse()),
      setTemplate: t => setTpl(t),
      dataKeys: () => rows.map(r => r.key),
      windowKeys: () => v.getVirtualItems().map(i => rows[i.index].key),
    };
    window.__lgReady = true;
  });
  const toggleSel = (k, e) => { if (e.target.closest('a, button')) return; setSel(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; }); };
  const toggleOpen = (k, e) => { e.stopPropagation(); setOpen(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; }); };
  return (
    <div ref={root} data-gw-part="ledger" style={{ '--gw-ledger-columns': tpl }}>
      <div ref={scroller} data-gw-part="ledger-scroller">
        <div role="grid" aria-label="Wishlist prices" aria-rowcount={rows.length + 1} data-gw-part="ledger-grid">
          <div role="rowgroup" data-gw-part="ledger-head">
            <div role="row" data-gw-part="ledger-row" aria-rowindex={1}>
              {COLS.map(([line, text, sr]) => <div key={line} role="columnheader" data-gw-part="ledger-cell" data-gw-freeze={fz(line)} data-gw-align={END.includes(line) ? 'end' : undefined} data-col={line}>{sr ? <span className="sr-only">{text}</span> : text}</div>)}
            </div>
          </div>
          <div role="rowgroup" data-gw-part="ledger-body" data-gw-virtual="" style={{ height: `${v.getTotalSize()}px` }}>
            {items.map(it => {
              const r = rows[it.index]; const isOpen = open.has(r.key), isSel = sel.has(r.key);
              const st = [isSel && 'selected', isOpen && 'open', r.unavailable && 'unavailable'].filter(Boolean).join(' ') || undefined;
              const cell = (line, kid) => <div role="gridcell" data-gw-part="ledger-cell" data-gw-freeze={fz(line)} data-gw-align={END.includes(line) ? 'end' : undefined} data-col={line}>{kid}</div>;
              const row = (
                <div key={r.key} role="row" data-gw-part="ledger-row" data-gw-key={r.key} data-gw-state={st} aria-selected={isSel} aria-rowindex={it.index + 2} style={{ transform: `translateY(${it.start}px)` }} onClick={e => toggleSel(r.key, e)}>
                  {cell('open', <button type="button" className="open-btn" aria-label={`Details for ${r.name}`} aria-expanded={isOpen} onClick={e => toggleOpen(r.key, e)}><Chev /></button>)}
                  {cell('name', <span className="name">{r.name}</span>)}
                  {cell('tags', <button type="button" className="tag-btn" onClick={e => e.stopPropagation()}>{r.tags}</button>)}
                  {cell('best', <span>{r.best}</span>)}
                  {cell('a', <a href={`#${r.key}-a`}>{r.a}</a>)}
                  {cell('b', <a href={`#${r.key}-b`}>{r.b}</a>)}
                </div>
              );
              return isOpen ? [row, <Expansion key={r.key + '-x'} r={r} onHeight={onHeight} style={{ transform: `translateY(${it.start + ROW_H}px)` }} />] : row;
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
createRoot(document.getElementById('app')).render(<App />);
