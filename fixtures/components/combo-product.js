// The fixture product's side of gw-combobox, in plain DOM: it renders the options that match, the chips, and the empty
// text, and applies gw-pick, gw-remove, and gw-leave, as a product does (src/combobox.js, "Ownership"). The React and
// Svelte fixtures do the same in their own way (react-app.jsx, App.svelte). Records what happened on window.__gwCb.
export const SETS = ['Alpha', 'Beta', 'Arabian Nights', 'Antiquities', 'Legends', 'The Dark', 'Fallen Empires', 'Ice Age', 'Homelands', 'Alliances',
  'Mirage', 'Visions', 'Weatherlight', 'Tempest', 'Stronghold', 'Exodus', 'Urza\'s Saga', 'Urza\'s Legacy', 'Urza\'s Destiny', 'Mercadian Masques',
  'Nemesis', 'Prophecy', 'Invasion', 'Planeshift', 'Apocalypse', 'Odyssey', 'Torment', 'Judgment', 'Onslaught', 'Lorwyn'];
export const ARCH = ['Aggro', 'Combo', 'Control', 'Midrange', 'Stax', 'Tempo', 'Tokens', 'Voltron'];
export const CARDS = ['Lightning Bolt', 'Lightning Helix', 'Lightning Greaves', 'Lightning Strike', 'Llanowar Elves', 'Counterspell', 'Sol Ring', 'Swords to Plowshares'];
export const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
export const match = (list, q) => list.filter(x => x.toLowerCase().includes(q.trim().toLowerCase()));
const log = (k, v) => { const c = window.__gwCb ||= {}; (c[k] ||= []).push(v); };

// kind: 'one' | 'several' | 'free'
export function product(host, { kind, items, max = 0, empty = 'No matches', async: delay = 0 }) {
  const input = host.querySelector('input'), list = host.querySelector('[role=listbox]'), field = host.querySelector('[data-gw-part=field]');
  const id = host.id;
  let chosen = kind === 'several' ? [] : null, query = '', timer = 0;
  const renderList = shown => {
    list.replaceChildren(...shown.map(x => {
      const o = document.createElement('div'); o.setAttribute('role', 'option'); o.dataset.value = slug(x); o.id = `${id}-o-${slug(x)}`; o.textContent = x;
      const sel = kind === 'several' ? chosen.includes(slug(x)) : chosen === slug(x);
      o.setAttribute('aria-selected', String(sel));
      if (kind === 'several' && max && chosen.length >= max && !sel) o.setAttribute('aria-disabled', 'true');
      return o;
    }));
    if (!shown.length && (kind !== 'free' || query.trim())) { const p = document.createElement('p'); p.dataset.gwPart = 'empty'; p.textContent = empty; list.append(p); }
  };
  const results = () => kind === 'free' ? (query.trim() ? match(items, query) : []) : match(items, kind === 'one' && chosen && query === labelOf(chosen) ? '' : query);
  const labelOf = v => items.find(x => slug(x) === v) || '';
  const render = () => {
    if (delay) { clearTimeout(timer); timer = setTimeout(() => renderList(results()), delay); } else renderList(results());
    if (kind === 'several') {
      for (const c of field.querySelectorAll('[data-gw-chip]')) c.remove();
      for (const v of chosen) {
        const c = document.createElement('span'); c.dataset.gwChip = ''; c.dataset.value = v; c.className = 'chip';
        c.append(labelOf(v) + ' ');
        const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Remove ${labelOf(v)}`); b.textContent = '×';
        b.addEventListener('click', () => { remove(v); host.announce(`${labelOf(v)} removed`); input.focus(); log(`${id}:chip-remove`, v); });
        c.append(b); field.insertBefore(c, input);
      }
    }
  };
  const remove = v => { chosen = chosen.filter(x => x !== v); render(); };
  input.addEventListener('input', () => { query = input.value; render(); });
  host.addEventListener('gw-pick', e => {
    log(`${id}:pick`, e.detail.value);
    if (kind === 'several') { if (!chosen.includes(e.detail.value)) chosen = [...chosen, e.detail.value]; input.value = ''; query = ''; }
    else { chosen = e.detail.value; input.value = e.detail.label; query = e.detail.label; }
    render();
  });
  host.addEventListener('gw-remove', e => { log(`${id}:remove`, e.detail.value); remove(e.detail.value); });
  host.addEventListener('gw-leave', () => { log(`${id}:leave`, input.value); input.value = chosen ? labelOf(chosen) : ''; query = input.value; render(); });
  host.addEventListener('gw-toggle', e => log(`${id}:toggle`, `${e.detail.open ? 'open' : 'closed'}:${e.detail.reason}`));
  if (kind === 'free') input.addEventListener('keydown', e => { if (e.key === 'Enter' && !input.getAttribute('aria-activedescendant')) { e.preventDefault(); log(`${id}:search`, input.value); } });
  render();
}

// The markup for one combobox, shared by the plain, shadow, CSP, and late pages.
export const comboMarkup = (id, { label, listLabel, attrs = '' }) => `
  <gw-combobox id="${id}" ${attrs}>
    <label for="${id}-in">${label}</label>
    <div data-gw-part="field" class="cb-field"><input id="${id}-in" type="text"></div>
    <div role="listbox" aria-label="${listLabel}" popover="manual" class="cb-list"></div>
    <div data-gw-part="status" role="status"></div>
  </gw-combobox>`;
