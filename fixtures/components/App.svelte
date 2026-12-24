<!-- Svelte 5 fixture: the same product as fixture.js. define() runs before mount (svelte-main.js), so Svelte sets
     `open` as a property and listens to gw-toggle through ongw-toggle. Compiled for the page by
     scripts/build-fixtures.mjs (a test harness only; Groundwork itself has no build, D3). -->
<script>
  import { toast } from './toasts.svelte.js';
  import Combo from './Combo.svelte';
  import { SETS, ARCH, CARDS } from './combo-product.js';
  let cbDlg = $state(false);
  // text fields: the price field's value and error belong to the app; the clear button empties it and refocuses
  let maxPrice = $state('abc'), priceEl; const priceBad = $derived(maxPrice !== '' && !/^\d+(\.\d{1,2})?$/.test(maxPrice));
  const cbSubmit = e => { e.preventDefault(); window.__gwCbSubmits = (window.__gwCbSubmits || 0) + 1; };
  // choice controls (CSS only): "All stores" is tri-state; a press ignored while busy puts mixed back on the element,
  // since the browser has already cleared it and Svelte sees no state change (CH-5)
  let allState = $state('mixed'), allEl;
  const allChange = () => { const next = window.__gwChBusy ? allState : allState === 'on' ? 'off' : 'on'; allState = next; allEl.checked = next === 'on'; allEl.indeterminate = next === 'mixed'; window.__gwChAll = (window.__gwChAll || []).concat(next); };
  let open = $state(false), sheet = $state(false), menu = $state(false), mb, menuEl, dlgEl;
  let pop = $state(false), store = $state(false), popEl, sb, storeEl, price;
  // gw-select: native selects (CSS only), bound, as a product holds them
  let pageSel = $state('all'), popSel = $state('name'), dlgSel = $state('all'), selDlg = $state(false);
  const selChange = e => { window.__gwSelChanges = (window.__gwSelChanges || []).concat(`${e.target.id}=${e.target.value}`); };
  // the stand-in for another library's dropdown inside the popover (fixture.js says what it stands for)
  $effect(() => {
    if (!store) return;
    const p = popEl.getBoundingClientRect(), r = sb.getBoundingClientRect();
    storeEl.style.setProperty('left', `${Math.round(r.left - p.left)}px`); storeEl.style.setProperty('top', `${Math.round(r.bottom - p.top + 4)}px`);
    storeEl.querySelector('[role=menuitem]').focus();
    const esc = e => { if (e.key === 'Escape') { store = false; sb.focus(); } };
    document.addEventListener('keydown', esc); return () => document.removeEventListener('keydown', esc);
  });
  const pickStore = t => { store = false; window.__gwStorePicked = t; sb.focus(); };
  const popToggled = e => { pop = e.detail.open; window.__gwPopToggles = (window.__gwPopToggles || []).concat(e.detail.reason); };
  const choose = t => { menu = false; window.__gwPicked = t; mb.focus(); };
  $effect(() => {
    if (!menu) return;
    const d = dlgEl.getBoundingClientRect(), r = mb.getBoundingClientRect();
    menuEl.style.setProperty('left', `${Math.round(r.left - d.left)}px`); menuEl.style.setProperty('top', `${Math.round(r.bottom - d.top + 4)}px`);
    menuEl.querySelector('[role=menuitem]').focus();
    const esc = e => { if (e.key === 'Escape') { menu = false; mb.focus(); } };
    document.addEventListener('keydown', esc); return () => document.removeEventListener('keydown', esc);
  });
  const picked = e => { const it = e.target.closest('[role=menuitem]'); if (it) window.__gwMenuPicked = it.textContent; };
  const toggled = e => { open = e.detail.open; window.__gwToggles = (window.__gwToggles || []).concat(e.detail.reason); };
</script>

<main>
  <h1>Fixture: <span class="env">Svelte 5</span></h1>
  <p>Running text with a <a id="cite" href="#src">cited source</a> and a toolbar button <button type="button" id="icon" aria-label="Settings">⚙</button>.</p>
  <gw-tooltip for="cite" popover="manual">The source, described</gw-tooltip>
  <gw-tooltip for="icon" popover="manual">Settings for this page</gw-tooltip>
  <div class="intro">An introduction tall enough that the page is scrolled when the dialog opens.</div>
  <p><button type="button" id="open" onclick={() => (open = true)}>Open dialog</button> <button type="button" id="open-sheet" onclick={() => (sheet = true)}>Open sheet</button></p>
  <p><button type="button" id="page-menu-btn">Page actions</button> <button type="button" id="page-toast" onclick={() => toast('Saved')}>Save</button></p>
  <gw-menu for="page-menu-btn" popover="manual" aria-label="Page actions" onclick={picked}><button type="button" role="menuitem">Rename</button><button type="button" role="menuitem">Duplicate</button><button type="button" role="menuitem" data-gw-keep-open>Pin</button><button type="button" role="menuitem">Archive</button></gw-menu>
  <p><button type="button" id="pop-btn">Price alert</button> <button type="button" id="after-pop">Next control</button> <button type="button" id="pop2-btn">Columns</button> <button type="button" id="view-btn">View</button></p>
  <gw-popover id="pop" for="pop-btn" popover="manual" aria-label="Price alert" bind:this={popEl} open={pop} ongw-toggle={popToggled}>
    <div data-gw-part="body">
      <p class="pop-row"><label>Alert below <input type="text" id="pop-price" inputmode="decimal" value="2.50" bind:this={price}></label></p>
      <p class="pop-row"><label><input type="checkbox" id="pop-foil"> Foil only</label> <button type="button" id="pop-hint" aria-label="About foil">?</button></p>
      <gw-tooltip for="pop-hint" popover="manual">Foil printings only</gw-tooltip>
      <p class="pop-note">Alerts are checked once a day against the listed price at every store you follow. The alert fires once, then waits until the price goes back above it.</p>
      <p class="pop-row"><button type="button" id="pop-manage" onclick={() => { open = true; pop = false; }}>Manage alerts…</button></p>
      <p class="pop-row"><button type="button" id="pop-sub-btn">Hide stores</button><gw-popover id="pop-sub" for="pop-sub-btn" popover="manual" aria-label="Hide stores"><label><input type="checkbox" id="pop-sub-sold"> Sold out</label> <button type="button" data-gw-part="close">Done</button></gw-popover></p>
      <p class="pop-row"><button type="button" id="pop-store-btn" aria-haspopup="menu" bind:this={sb} aria-controls={store ? 'pop-store' : undefined} onclick={() => (store = !store)}>Any store</button></p>
    </div>
    <footer class="pop-foot"><button type="button" id="pop-cancel" data-gw-part="close">Cancel</button> <button type="button" id="pop-save" onclick={() => { window.__gwPopSaved = price.value; pop = false; }}>Save</button></footer>
    <div id="pop-store" role="menu" aria-label="Stores" hidden={!store} bind:this={storeEl}>
      {#each ['Store one', 'Store two', 'Store three'] as t}<button type="button" role="menuitem" onclick={() => pickStore(t)}>{t}</button>{/each}
    </div>
  </gw-popover>
  <gw-popover id="pop2" for="pop2-btn" popover="manual" aria-label="Columns"><p class="pop-row"><label><input type="checkbox" id="pop2-price" checked> Price</label></p><p class="pop-row"><label><input type="checkbox"> Store</label></p><p class="pop-row"><button type="button" id="sort-btn">Sort by</button></p><gw-menu id="sort-menu" for="sort-btn" popover="manual" aria-label="Sort by"><button type="button" role="menuitem">Name</button><button type="button" role="menuitem">Price</button></gw-menu><button type="button" data-gw-part="close">Done</button></gw-popover>
  <gw-menu id="view-menu" for="view-btn" popover="manual" aria-label="View"><button type="button" role="menuitem">Compact</button><button type="button" role="menuitem">Comfortable</button><button type="button" role="menuitem" id="labels-btn" data-gw-keep-open>Labels…</button></gw-menu>
  <gw-popover id="labels" for="labels-btn" popover="manual" aria-label="Labels"><p class="pop-row"><label><input type="checkbox" id="labels-set" checked> Set code</label></p><button type="button" data-gw-part="close">Done</button></gw-popover>
  <div class="tall">{#each Array(40) as _}<p>Page text that makes the page scroll.</p>{/each}</div>
<section class="selects">
  <p><label data-gw-part="select-label" for="page-sel">Orders</label><select id="page-sel" data-gw-part="select" bind:value={pageSel} onchange={selChange}><option value="all">Any order status</option><option value="not">Not ordered</option><option value="exact">Ordered exact printing</option><option value="other">Ordered a different printing</option></select></p>
  <p><button type="button" id="sel-pop-btn">Stores</button> <button type="button" id="sel-dlg-btn" onclick={() => (selDlg = true)}>Filters</button></p>
  <gw-popover id="sel-pop" for="sel-pop-btn" popover="manual" aria-label="Stores"><div data-gw-part="body"><p class="pop-row"><select id="pop-sel" data-gw-part="select" data-gw-size="sm" aria-label="Sort stores" bind:value={popSel} onchange={selChange}><option value="name">Name</option><option value="price">Lowest price</option><option value="count">Most cards</option></select></p><p class="pop-row"><label><input type="checkbox" id="sel-pop-check"> Hide sold out</label></p></div></gw-popover>
</section>
<section class="choices">
    <p><label data-gw-part="choice"><input type="checkbox" id="ch-foil" data-gw-part="checkbox" checked><span data-gw-part="choice-text"><span data-gw-part="choice-label">Show foils</span></span></label></p>
    <p><label data-gw-part="choice"><input type="checkbox" id="ch-all" data-gw-part="checkbox" bind:this={allEl} checked={allState === 'on'} indeterminate={allState === 'mixed'} onchange={allChange}><span data-gw-part="choice-text"><span data-gw-part="choice-label">All stores</span></span></label></p>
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
    <div data-gw-part="textfield" data-gw-size="md"><label data-gw-part="textfield-label" for="tf-price">Max price</label><div data-gw-part="textfield-control"><span data-gw-part="textfield-start" aria-hidden="true">$</span><input id="tf-price" bind:this={priceEl} data-gw-part="textfield-input" inputmode="decimal" bind:value={maxPrice} aria-invalid={priceBad || undefined} aria-describedby={priceBad ? 'tf-price-e' : undefined}><span data-gw-part="textfield-end"><button type="button" id="tf-price-clear" aria-label="Clear max price" onclick={() => { maxPrice = ''; priceEl.focus(); }}>×</button></span></div>{#if priceBad}<span data-gw-part="textfield-error" id="tf-price-e">Enter a number, like 4.50</span>{/if}</div>
    <div data-gw-part="textfield"><label data-gw-part="textfield-label" for="tf-off">Moxfield link</label><div data-gw-part="textfield-control"><input id="tf-off" data-gw-part="textfield-input" disabled value="moxfield.com/decks/abc"></div></div>
    <div data-gw-part="textfield"><label data-gw-part="textfield-label" for="tf-notes">Notes</label><div data-gw-part="textfield-control"><textarea id="tf-notes" data-gw-part="textfield-input" rows="2" data-gw-max-rows="4" placeholder="Anything to remember"></textarea></div></div>
</section>
<section class="combos">
    <form id="cb-form" onsubmit={cbSubmit}>
      <Combo id="cb-set" label="Set" listLabel="Sets" kind="one" items={SETS} empty="No matching sets" />
      <Combo id="cb-arch" label="Archetypes" listLabel="Archetypes" kind="several" items={ARCH} max={3} multiple />
      <Combo id="cb-card" label="Card search" listLabel="Cards" kind="free" items={CARDS} delay={120} empty="No cards found" freeText />
      <p><button type="button" id="cb-after">After the comboboxes</button> <button type="button" id="cb-dlg-btn" onclick={() => (cbDlg = true)}>Pick a set</button> <button type="button" id="cb-pop-btn">Archetypes…</button> <button type="submit" id="cb-submit">Apply</button></p>
    </form>
    <gw-popover id="cb-pop" for="cb-pop-btn" popover="manual" aria-label="Archetypes"><div data-gw-part="body"><Combo id="cb-parch" label="Archetypes" listLabel="Archetypes" kind="several" items={ARCH} multiple openOnFocus /></div><button type="button" data-gw-part="close">Done</button></gw-popover>
  </section>
  <gw-dialog id="cb-dlg" open={cbDlg} ongw-toggle={e => (cbDlg = e.detail.open)}>
    <dialog data-gw-part="surface">
      <header class="head"><h2 data-gw-part="title">Pick a set</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
      <div data-gw-part="body"><Combo id="cb-dset" label="Set" listLabel="Sets" kind="one" items={SETS} empty="No matching sets" /></div>
    </dialog>
  </gw-dialog>
  <gw-dialog id="sel-dlg" open={selDlg} ongw-toggle={e => (selDlg = e.detail.open)}>
  <dialog data-gw-part="surface">
    <header class="head"><h2 data-gw-part="title">Filters</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
    <div data-gw-part="body"><label data-gw-part="select-label" for="dlg-sel">Owned</label><select id="dlg-sel" data-gw-part="select" bind:value={dlgSel} onchange={selChange}><option value="all">Any owned</option><option value="owned">Owned</option><option value="unowned">Not owned</option></select></div>
  </dialog>
</gw-dialog>
  <gw-dialog id="dlg" {open} ongw-toggle={toggled}>
    <dialog data-gw-part="surface" bind:this={dlgEl}>
      <header class="head"><h2 data-gw-part="title">Dialog title</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
      <div data-gw-part="body">
        <p>Body text. <button type="button" id="in-tip-btn">Hint</button></p>
        <gw-tooltip for="in-tip-btn" popover="manual">A tooltip inside the dialog</gw-tooltip>
        {#each Array(30) as _}<p>Dialog content that scrolls inside the body.</p>{/each}
      </div>
      <footer class="foot"><button type="button" id="menu-btn" bind:this={mb} aria-controls={menu ? 'menu' : undefined} aria-haspopup="menu" onclick={() => (menu = !menu)}>Choose</button> <button type="button" id="dlg-menu-btn">More</button> <button type="button" id="dlg-toast" onclick={() => toast('Sent from the dialog')}>Notify</button> <button type="button" id="dlg-pop-btn">Filter</button>
        <gw-popover for="dlg-pop-btn" popover="manual" placement="top-start" aria-label="Filter"><p class="pop-row"><label><input type="checkbox" id="dlg-pop-stock"> In stock</label></p><p class="pop-row"><label><input type="checkbox"> Foil</label></p><button type="button" data-gw-part="close">Done</button></gw-popover>
        <gw-menu for="dlg-menu-btn" popover="manual" placement="top-start" aria-label="More" onclick={picked}><button type="button" role="menuitem">Edit</button><button type="button" role="menuitem">Copy link</button><button type="button" role="menuitem">Delete</button></gw-menu></footer>
      <div id="menu" role="menu" aria-label="Choices" hidden={!menu} bind:this={menuEl}>
        {#each ['First choice', 'Second choice', 'Third choice'] as t}<button type="button" role="menuitem" onclick={() => choose(t)}>{t}</button>{/each}
      </div>
    </dialog>
  </gw-dialog>
  <gw-dialog id="sheet" sheet="end" open={sheet} ongw-toggle={e => (sheet = e.detail.open)}>
    <dialog data-gw-part="surface">
      <header class="head"><h2 data-gw-part="title">Sheet title</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
      <div data-gw-part="body"><p>A sheet against the end edge. <button type="button" id="sheet-action">Sheet action</button></p>{#each Array(30) as _}<p>Sheet content that scrolls inside the body.</p>{/each}</div>
    </dialog>
  </gw-dialog>
</main>
