<!-- Svelte 5 fixture: the same product as fixture.js. define() runs before mount (svelte-main.js), so Svelte sets
     `open` as a property and listens to gw-toggle through ongw-toggle. Compiled for the page by
     scripts/build-fixtures.mjs (a test harness only; Groundwork itself has no build, D3). -->
<script>
  import { toast } from './toasts.svelte.js';
  let open = $state(false), sheet = $state(false), menu = $state(false), mb, menuEl, dlgEl;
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
  <div class="tall">{#each Array(40) as _}<p>Page text that makes the page scroll.</p>{/each}</div>
  <gw-dialog id="dlg" {open} ongw-toggle={toggled}>
    <dialog data-gw-part="surface" bind:this={dlgEl}>
      <header class="head"><h2 data-gw-part="title">Dialog title</h2><button type="button" data-gw-part="close" aria-label="Close">×</button></header>
      <div data-gw-part="body">
        <p>Body text. <button type="button" id="in-tip-btn">Hint</button></p>
        <gw-tooltip for="in-tip-btn" popover="manual">A tooltip inside the dialog</gw-tooltip>
        {#each Array(30) as _}<p>Dialog content that scrolls inside the body.</p>{/each}
      </div>
      <footer class="foot"><button type="button" id="menu-btn" bind:this={mb} aria-expanded={String(menu)} aria-controls="menu" aria-haspopup="menu" onclick={() => (menu = !menu)}>Choose</button> <button type="button" id="dlg-menu-btn">More</button> <button type="button" id="dlg-toast" onclick={() => toast('Sent from the dialog')}>Notify</button>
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
