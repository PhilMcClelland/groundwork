<!-- gw-combobox as a Svelte 5 product holds it: a bound input, options and chips rendered from state, the events applied
     (combo-product.js does the same in plain DOM). kind: 'one' | 'several' | 'free' -->
<script>
  import { slug, match } from './combo-product.js';
  let { id, label, listLabel, kind, items, max = 0, empty = 'No matches', delay = 0, multiple = false, freeText = false, openOnFocus = false } = $props();
  let query = $state(''), chosen = $state(kind === 'several' ? [] : null), shown = $state(kind === 'free' ? [] : items), host, input;
  const log = (k, v) => { const c = window.__gwCb ||= {}; (c[k] ||= []).push(v); };
  const labelOf = v => items.find(x => slug(x) === v) || '';
  const isSel = v => kind === 'several' ? chosen.includes(v) : chosen === v;
  $effect(() => {
    const q = kind === 'one' && chosen && query === labelOf(chosen) ? '' : query;
    const r = kind === 'free' ? (query.trim() ? match(items, query) : []) : match(items, q);
    if (!delay) { shown = r; return; }
    const t = setTimeout(() => { shown = r; }, delay); return () => clearTimeout(t);
  });
  const pick = e => {
    log(`${id}:pick`, e.detail.value);
    if (kind === 'several') { if (!chosen.includes(e.detail.value)) chosen = [...chosen, e.detail.value]; query = ''; }
    else { chosen = e.detail.value; query = e.detail.label; }
  };
  const remove = v => { chosen = chosen.filter(x => x !== v); };
  const leave = () => { log(`${id}:leave`, query); query = chosen ? labelOf(chosen) : ''; };
  const search = e => { if (kind === 'free' && e.key === 'Enter' && !input.getAttribute('aria-activedescendant')) { e.preventDefault(); log(`${id}:search`, input.value); } };
</script>

<gw-combobox {id} bind:this={host} multiple={multiple || undefined} free-text={freeText || undefined} open-on-focus={openOnFocus || undefined} max={max || undefined}
  ongw-pick={pick} ongw-remove={e => { log(`${id}:remove`, e.detail.value); remove(e.detail.value); }} ongw-leave={leave}
  ongw-toggle={e => log(`${id}:toggle`, `${e.detail.open ? 'open' : 'closed'}:${e.detail.reason}`)}>
  <label for="{id}-in">{label}</label>
  <div data-gw-part="field" class="cb-field">
    {#if kind === 'several'}{#each chosen as v (v)}<span class="chip" data-gw-chip="" data-value={v}>{labelOf(v)} <button type="button" aria-label="Remove {labelOf(v)}" onclick={() => { remove(v); host.announce(`${labelOf(v)} removed`); input.focus(); log(`${id}:chip-remove`, v); }}>×</button></span>{/each}{/if}
    <input id="{id}-in" type="text" bind:value={query} bind:this={input} onkeydown={search}>
  </div>
  <div role="listbox" aria-label={listLabel} popover="manual" class="cb-list">
    {#each shown as x (x)}<div role="option" id="{id}-o-{slug(x)}" data-value={slug(x)} aria-selected={String(isSel(slug(x)))} aria-disabled={kind === 'several' && max && chosen.length >= max && !isSel(slug(x)) ? 'true' : undefined}>{x}</div>{/each}
    {#if !shown.length && (kind !== 'free' || query.trim())}<p data-gw-part="empty">{empty}</p>{/if}
  </div>
  <div data-gw-part="status" role="status"></div>
</gw-combobox>
