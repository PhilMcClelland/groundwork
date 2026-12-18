// The bench UI. Plain modules, no build. Views route on the hash.
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PRODUCTS = ['portfolio', 'snowlands', 'bookshelf', 'crittable'];
const NAMES = { portfolio: 'Portfolio', snowlands: 'Snowlands', bookshelf: 'Bookshelf', crittable: 'Crittable' };
let S = null;

async function api(path, body) {
  const r = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j;
}
const status = t => { $('#status').textContent = t; };

async function refresh() { S = await api('/api/state'); render(); }

function columns() { return PRODUCTS.flatMap(p => S.products[p].modes.map(m => ({ p, m }))); }

// ---- previews by role type
function preview(type, css) {
  if (css === undefined) return '<span class="cell none">—</span>';
  const v = esc(css);
  if (type === 'color') return `<span class="sw"><i style="background:${v}"></i></span><span class="val" title="${v}">${v}</span>`;
  if (type === 'shadow') return `<span class="shadow" style="box-shadow:${v}"></span><span class="val" title="${v}">${v}</span>`;
  if (type === 'dimension') { const px = parseFloat(css) * (/rem$/.test(css) ? 16 : 1); return `<span class="bar" style="width:${Math.max(2, Math.min(80, px))}px"></span><span class="val">${v}</span>`; }
  if (type === 'fontFamily') return `<span class="font" style="font-family:${v}">Ag</span><span class="val" title="${v}">${v}</span>`;
  return `<span class="val" title="${v}">${v}</span>`;
}

// ---- Roles: every shared role × every product mode, editable in place
function viewRoles() {
  const cols = columns();
  const groups = {};
  for (const [role, def] of Object.entries(S.roles)) (groups[role.split('.')[0]] ||= []).push([role, def]);
  let rows = '';
  for (const [g, list] of Object.entries(groups)) {
    rows += `<tr class="group"><td colspan="${cols.length + 2}">${esc(g)}</td></tr>`;
    for (const [role, def] of list) {
      rows += `<tr><td class="role">${esc(role)}</td><td class="why">${esc(def.why)}</td>`;
      for (const { p, m } of cols) {
        const P = S.products[p];
        const key = P.roleSources[m][role];
        const row = key && P.rows.find(r => r.key === key);
        const resolved = P.roleValues[m][role];
        if (!row) { rows += '<td><span class="cell none">—</span></td>'; continue; }
        rows += `<td><div class="cell${row.edited ? ' edited' : ''}" tabindex="0" role="button" data-p="${p}" data-key="${esc(key)}" data-type="${def.type}" title="${esc(p + ' · ' + key + (row.css !== resolved ? '\n' + row.css : '') + '\n' + row.description)}">${preview(def.type, resolved ?? row.css)}</div></td>`;
      }
      rows += '</tr>';
    }
  }
  return `<h1>Roles</h1><p class="lede">Every shared role, and what each product binds it to in each mode. Click a value to change it; the edit goes to that product's DTCG source (<code>tokens/</code>), never to the product, until it's written back on a branch.</p>
  <div class="scroll"><table><thead><tr><th>Role</th><th>Why</th>${cols.map(c => `<th>${NAMES[c.p]} · ${esc(c.m)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
}

function openEditor(cell) {
  const p = cell.dataset.p, key = cell.dataset.key, type = cell.dataset.type;
  const row = S.products[p].rows.find(r => r.key === key);
  const isHex = /^#[0-9a-f]{6}$/i.test(row.css);
  cell.outerHTML = `<form class="editor" data-p="${p}" data-key="${esc(key)}">
    ${type === 'color' && isHex ? `<input type="color" value="${esc(row.css)}" aria-label="Pick colour">` : ''}
    <input name="css" value="${esc(row.css)}" aria-label="${esc(key)}" autocomplete="off" spellcheck="false">
    <button>Set</button><button type="button" data-cancel>Cancel</button></form>`;
  const form = $(`form.editor[data-key="${CSS.escape(key)}"][data-p="${p}"]`);
  const text = form.querySelector('[name=css]');
  text.focus(); text.select();
  form.querySelector('input[type=color]')?.addEventListener('input', e => { text.value = e.target.value; });
}

// ---- Contrast
function viewContrast() {
  let html = `<h1>Contrast</h1><p class="lede">Role pairs from <code>contract/pairs.json</code>, checked in every product and mode where both roles are bound. Translucent values are composited over their ground. Accepted misses are allowlisted with their source and shown here, not hidden.</p>`;
  for (const p of PRODUCTS) {
    const rs = S.products[p].contrast;
    const fails = rs.filter(r => !r.pass && !r.allowed).length;
    html += `<h2>${NAMES[p]} <span class="pill">${rs.filter(r => r.pass).length}/${rs.length} pass${fails ? `, ${fails} failing` : ''}</span></h2><div class="scroll"><table><thead><tr><th>Mode</th><th>Text</th><th>On</th><th>Sample</th><th>Ratio</th><th>Needs</th><th>Result</th></tr></thead><tbody>`;
    for (const r of rs) {
      if (r.unreadable) { html += `<tr><td>${esc(r.mode)}</td><td>${esc(r.fgR)}</td><td>${esc(r.bgR)}</td><td colspan="4" class="allowed">can't read: ${esc(r.fgCss)} on ${esc(r.bgCss)}</td></tr>`; continue; }
      const res = r.pass ? '<span class="pass">Pass</span>' : r.allowed ? `<span class="allowed" title="${esc(r.allowed)}">Accepted miss</span>` : '<span class="fail">Fails</span>';
      html += `<tr><td>${esc(r.mode)}</td><td>${esc(r.fgR)}</td><td>${esc(r.bgR)}</td><td><span class="sample" style="color:${r.fg};background:${r.bg}">Aa</span></td><td>${r.ratio}</td><td>${r.min}</td><td>${res}</td></tr>`;
    }
    html += '</tbody></table></div>';
  }
  return html;
}

// ---- Coverage
function viewCoverage() {
  const colors = { shared: 'var(--act)', namespaced: 'var(--mut)', excluded: 'var(--line-strong)' };
  let html = `<h1>Coverage</h1><p class="lede">Every product token is a shared role, a declared namespace with a reason, or excluded with a reason. Zero unmapped is the bar; the shared share says how much of each product's identity the contract expresses.</p><div class="cov">`;
  for (const p of PRODUCTS) {
    const c = S.products[p].coverage, rows = S.products[p].rows;
    const pc = k => (100 * c[k] / c.total).toFixed(1) + '%';
    const nsCount = {};
    for (const r of rows) if (r.kind === 'namespaced' || r.kind === 'excluded') { const k = r.ns || 'excluded'; (nsCount[k] ||= { n: 0, reason: r.reason }).n++; }
    html += `<div class="card"><h2 style="margin-top:0">${NAMES[p]}</h2>
      <div>${c.total} tokens · <b>${c.share}</b> shared (of those not excluded) · ${c.unmapped.length ? `<span class="fail">${c.unmapped.length} unmapped</span>` : '0 unmapped'}</div>
      <div class="stack" role="img" aria-label="${c.shared} shared, ${c.namespaced} namespaced, ${c.excluded} excluded">${['shared', 'namespaced', 'excluded'].map(k => `<span style="width:${pc(k)};background:${colors[k]}"></span>`).join('')}</div>
      <div style="font-size:12px;color:var(--mut)">${['shared', 'namespaced', 'excluded'].map(k => `<span class="k" style="background:${colors[k]}"></span>${c[k]} ${k}`).join(' · ')}</div>
      ${Object.entries(nsCount).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `<p class="ns"><b>${esc(k)}</b> (${v.n}): ${esc(v.reason)}</p>`).join('')}
      ${c.unmapped.map(u => `<p class="ns fail">${esc(u)}</p>`).join('')}</div>`;
  }
  return html + '</div>';
}

// ---- Tokens: one product's full list, filterable
let tokP = 'snowlands', tokQ = '';
function viewTokens() {
  const rows = S.products[tokP].rows.filter(r => !tokQ || JSON.stringify(r).toLowerCase().includes(tokQ.toLowerCase()));
  return `<h1>Tokens</h1><div class="filter"><select id="tokP" aria-label="Product">${PRODUCTS.map(p => `<option value="${p}"${p === tokP ? ' selected' : ''}>${NAMES[p]}</option>`).join('')}</select>
    <input id="tokQ" type="search" placeholder="Filter" value="${esc(tokQ)}" aria-label="Filter tokens"><span style="color:var(--mut)">${rows.length} shown</span></div>
    <div class="scroll"><table><thead><tr><th>Set</th><th>Token</th><th>Value</th><th>Is</th><th>Reason</th><th>Source</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${esc(r.set)}</td><td>${esc(r.name)}</td><td><span class="val" title="${esc(r.css)}">${esc(r.css)}</span></td>
      <td>${r.kind === 'shared' ? esc(r.role) + (r.onlyMode ? ' @' + esc(r.onlyMode) : '') : r.kind === 'namespaced' ? '<span class="pill">' + esc(r.ns) + '</span>' : esc(r.kind)}</td>
      <td class="why">${esc(r.description || r.reason || '')}</td><td class="val">${esc(r.file)}:${r.line}</td></tr>`).join('')}
    </tbody></table></div>`;
}

function viewSurfaces() { return `<h1>Surfaces</h1><p class="empty">Each product's real pages, live, side by side. Comes with the proxy (Phase 0, part B).</p>`; }

const VIEWS = { roles: viewRoles, contrast: viewContrast, coverage: viewCoverage, tokens: viewTokens, surfaces: viewSurfaces };
function render() {
  const v = VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'roles';
  for (const a of document.querySelectorAll('.tabs a')) { if (a.getAttribute('href') === '#' + v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  $('#view').innerHTML = VIEWS[v]();
  const edited = PRODUCTS.reduce((n, p) => n + S.products[p].rows.filter(r => r.edited).length, 0);
  status(edited ? `${edited} edited token${edited > 1 ? 's' : ''} (not written to any product)` : 'No edits');
}

document.addEventListener('click', async e => {
  const cell = e.target.closest('.cell[data-key]');
  if (cell) return openEditor(cell);
  if (e.target.matches('[data-cancel]')) return render();
});
document.addEventListener('keydown', e => {
  const cell = e.target.closest?.('.cell[data-key]');
  if (cell && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openEditor(cell); }
  if (e.key === 'Escape' && e.target.closest('form.editor')) render();
});
document.addEventListener('submit', async e => {
  const form = e.target.closest('form.editor');
  if (!form) return;
  e.preventDefault();
  try { S = await api('/api/edit', { product: form.dataset.p, key: form.dataset.key, css: form.css.value.trim() }); render(); }
  catch (err) { status('Not saved: ' + err.message); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'tokQ') { tokQ = e.target.value; const pos = e.target.selectionStart; render(); const q = $('#tokQ'); q.focus(); q.setSelectionRange(pos, pos); }
});
document.addEventListener('change', e => { if (e.target.id === 'tokP') { tokP = e.target.value; render(); } });
addEventListener('hashchange', render);
refresh().catch(err => { $('#view').innerHTML = `<p class="empty">Bench server not answering: ${esc(err.message)}</p>`; });
