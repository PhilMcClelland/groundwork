<script>
  // Svelte 5 + TanStack Virtual (@tanstack/virtual-core, framework-free): 10,000 rows on the Ledger's parts, laid out as
  // Snowlands' DataTable does (data-table.tsx): rows and an open row's expansion are siblings in the body, each absolutely
  // positioned with its own translateY; no wrapper between the rowgroup and its rows. Svelte owns every row; the
  // controller owns the row tabindex and the root's --gw-ledger-freeze-*. Styles go through style: directives (CSSOM),
  // so the page's strict CSP holds, and the template is one property on the root, never a rewritten style attribute.
  import { onMount } from 'svelte';
  import { Virtualizer, elementScroll, observeElementOffset, observeElementRect } from '@tanstack/virtual-core';
  import { ledger } from '/src/ledger.js';
  import { makeRows, makeRow, ROW_H, TEMPLATE, COLS } from './data.js';

  const N = 10000, FREEZE = ['open', 'name'], END = ['best', 'a', 'b'];
  const fz = line => { const i = FREEZE.indexOf(line); return i >= 0 ? String(i + 1) : undefined; };
  let rows = $state.raw(makeRows(N));
  let open = $state.raw(new Set(['r4']));
  let sel = $state.raw(new Set());
  let tpl = $state(TEMPLATE);
  let expH = $state.raw({});
  let items = $state.raw([]), total = $state(0);
  let root, scroller, ctl, next = N;
  const size = i => ROW_H + (open.has(rows[i].key) ? (expH[rows[i].key] ?? 0) : 0);
  const v = new Virtualizer({
    count: rows.length, getScrollElement: () => scroller, estimateSize: size, overscan: 6, getItemKey: i => rows[i].key,
    scrollToFn: elementScroll, observeElementRect, observeElementOffset,
    onChange: inst => { items = inst.getVirtualItems(); total = inst.getTotalSize(); },
  });
  const relayout = () => { v.setOptions({ ...v.options, count: rows.length, estimateSize: size, getItemKey: i => rows[i].key }); v.measure(); items = v.getVirtualItems(); total = v.getTotalSize(); };
  onMount(() => {
    const off = v._didMount(); v._willUpdate(); relayout();
    ctl = ledger(root, { rowKeyboard: true }); window.__lgCtl = ctl;
    window.__lgApp = {
      add: (n = 3, at = 0) => { const fresh = Array.from({ length: n }, () => makeRow(next++)); const c = [...rows]; c.splice(at, 0, ...fresh); rows = c; },
      remove: k => { rows = rows.filter(r => r.key !== k); },
      reorder: () => { rows = [...rows].reverse(); },
      setTemplate: t => { tpl = t; },
      dataKeys: () => rows.map(r => r.key),
      windowKeys: () => items.map(i => rows[i.index].key),
    };
    window.__lgReady = true;
    return () => { ctl.destroy(); off(); };
  });
  // data, open rows, or a measured expansion changed: tell the virtualiser, and give the controller every key in the
  // data before the DOM update ($effect.pre), so a row scrolled out of the window isn't taken as deleted
  $effect.pre(() => { rows; open; expH; if (ctl) ctl.keys(new Set(rows.map(r => r.key))); relayout(); });
  const toggleSel = (k, e) => { if (e.target.closest('a, button')) return; const n = new Set(sel); n.has(k) ? n.delete(k) : n.add(k); sel = n; };
  const toggleOpen = (k, e) => { e.stopPropagation(); const n = new Set(open); n.has(k) ? n.delete(k) : n.add(k); open = n; };
  const stateOf = r => [sel.has(r.key) && 'selected', open.has(r.key) && 'open', r.unavailable && 'unavailable'].filter(Boolean).join(' ') || undefined;
  // an expansion reports its height, so its slot makes room (Snowlands' DataTable does the same with a ResizeObserver)
  function measured(el, key) {
    const report = () => { const h = Math.ceil(el.getBoundingClientRect().height); if (expH[key] !== h) expH = { ...expH, [key]: h }; };
    report(); const ro = new ResizeObserver(report); ro.observe(el);
    return { destroy: () => ro.disconnect() };
  }
</script>

<div bind:this={root} data-gw-part="ledger" style:--gw-ledger-columns={tpl}>
  <div bind:this={scroller} data-gw-part="ledger-scroller">
    <div role="grid" aria-label="Wishlist prices" aria-rowcount={rows.length + 1} data-gw-part="ledger-grid">
      <div role="rowgroup" data-gw-part="ledger-head">
        <div role="row" data-gw-part="ledger-row" aria-rowindex="1">
          {#each COLS as [line, text, sr] (line)}
            <div role="columnheader" data-gw-part="ledger-cell" data-gw-freeze={fz(line)} data-gw-align={END.includes(line) ? 'end' : undefined} data-col={line}>{#if sr}<span class="sr-only">{text}</span>{:else}{text}{/if}</div>
          {/each}
        </div>
      </div>
      <div role="rowgroup" data-gw-part="ledger-body" data-gw-virtual="" style:height="{total}px">
        {#each items as it (rows[it.index].key)}
          {@const r = rows[it.index]}
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_interactive_supports_focus (src/ledger.js sets the row tabindex and dispatches the click from Enter and Space) -->
          <div role="row" data-gw-part="ledger-row" data-gw-key={r.key} data-gw-state={stateOf(r)} aria-selected={sel.has(r.key)} aria-rowindex={it.index + 2} style:transform="translateY({it.start}px)" onclick={e => toggleSel(r.key, e)}>
            <div role="gridcell" data-gw-part="ledger-cell" data-gw-freeze="1" data-col="open"><button type="button" class="open-btn" aria-label="Details for {r.name}" aria-expanded={open.has(r.key)} onclick={e => toggleOpen(r.key, e)}><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" class="chev"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" /></svg></button></div>
            <div role="gridcell" data-gw-part="ledger-cell" data-gw-freeze="2" data-col="name"><span class="name">{r.name}</span></div>
            <div role="gridcell" data-gw-part="ledger-cell" data-col="tags"><button type="button" class="tag-btn" onclick={e => e.stopPropagation()}>{r.tags}</button></div>
            <div role="gridcell" data-gw-part="ledger-cell" data-gw-align="end" data-col="best"><span>{r.best}</span></div>
            <div role="gridcell" data-gw-part="ledger-cell" data-gw-align="end" data-col="a"><a href="#{r.key}-a">{r.a}</a></div>
            <div role="gridcell" data-gw-part="ledger-cell" data-gw-align="end" data-col="b"><a href="#{r.key}-b">{r.b}</a></div>
          </div>
          {#if open.has(r.key)}
            <div role="row" data-gw-part="ledger-expansion" data-gw-key={r.key} style:transform="translateY({it.start + ROW_H}px)" use:measured={r.key}>
              <div role="gridcell" data-gw-part="ledger-cell" aria-colspan={COLS.length - 1}>
                <ul data-gw-part="ledger-group" aria-label="Printings of {r.name}">
                  {#each r.printings as p}<li data-gw-part="ledger-group-row"><span class="g-set">{p.set}</span><span data-col="best" data-gw-align="end" class="g-price">{p.price}</span></li>{/each}
                </ul>
              </div>
            </div>
          {/if}
        {/each}
      </div>
    </div>
  </div>
</div>
