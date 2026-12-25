// Ledger checks (contract/ledger.md, LG-1..12), product-neutral. A case passes a page and a "map" that says where the
// ledger's parts are on that page; each check measures and returns { 'LG-n': [result, note] } with result 'pass',
// 'fail' or 'n/a', and the note gives the numbers. Nothing here knows a product: selectors and declared values come in
// the map, and scripts/ledger-baseline.mjs holds the per-product cases.
//
// The map (selectors are CSS; `row`, `cell` and the head selectors are looked up inside `root`):
//   root        the table or grid element                         e.g. 'table[aria-label="Collection table"]'
//   scroller    optional: the scroll box (else the nearest ancestor that scrolls on that axis, else the page)
//   headRow     the row of column headers                          'thead > tr'
//   head        header cells, inside headRow                       ':scope > th'
//   row         body rows (not expansion rows)                     'tbody > tr[data-table-row]'
//   cell        cells, inside a row                                ':scope > td'
//   expansion   optional: an expansion row (follows its row)       'tbody > tr[data-row-expansion]'
//   open        optional: what to click to open a row, inside the row ('' = the row itself); presence = has expansion
//   frozenHead, frozenCell   optional: frozen header cells / body cells (presence = has frozen columns)
//   rowHeight   optional: { declared: [48, 66], from: 'file:line' } the heights the product declares for closed rows
//   virtualised optional: true when only rows near the viewport exist
//   interactive optional: true when rows select or open on click (LG-8 applies)
//   select      optional: true when a click on a row selects it (LG-9's aria-selected clause applies)
//   unavailable optional: a selector for an unavailable row
//   truncate    optional: extra selector for cells marked to truncate (computed text-overflow: ellipsis and line-clamp
//               count as marked too)
//   repeats     optional: [{ value: selector inside the expansion, header: 'Items' }] values that repeat a parent column
//   list        optional: what the page shows instead of the ledger at 360 px (a list layout), for LG-11
//
// LG-1 reads the engine's own accessibility tree. Chrome exposes it (CDP Accessibility.getFullAXTree). Playwright no
// longer exposes Firefox's or WebKit's native tree, and its getByRole/ariaSnapshot compute roles from tag names in its
// own script, blind to CSS `display`, which is the very thing LG-1 is about. So Firefox and WebKit are reported as n/a
// with their DOM-mapped roles in the note, never as a pass.

const P = ok => ok ? 'pass' : 'fail';
const f1 = n => (n == null || Number.isNaN(n)) ? '?' : (Math.round(n * 10) / 10).toString();

// ---- in-page helpers: window.__lg -------------------------------------------------------------------------------------
export const LEDGER_HELPERS = () => {
  if (window.__lg) return;
  const q = (m, sel, from) => sel ? [...(from || document.querySelector(m.root) || document).querySelectorAll(sel)] : [];
  const root = m => document.querySelector(m.root);
  const shown = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const rows = m => q(m, m.row).filter(r => shown(r) && !(m.expansion && r.matches(m.expansion)));
  const heads = m => { const hr = q(m, m.headRow)[0]; return hr ? q(m, m.head, hr) : []; };
  const cells = (m, row) => q(m, m.cell, row);
  const scrolls = (n, ax) => { const cs = getComputedStyle(n); return /(auto|scroll)/.test(ax === 'x' ? cs.overflowX : cs.overflowY); };
  const box = (m, ax) => {
    if (m.scroller) return document.querySelector(m.scroller);
    for (let n = root(m)?.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (scrolls(n, ax) && (ax === 'x' || n.scrollHeight > n.clientHeight + 1)) return n;
    }
    return document.scrollingElement;
  };
  const isPage = n => n === document.scrollingElement || n === document.documentElement || n === document.body;
  // the visible inside of a scroll box (its padding box, without scrollbars)
  const view = n => { if (isPage(n)) return { left: 0, top: 0, right: document.documentElement.clientWidth, bottom: document.documentElement.clientHeight }; const r = n.getBoundingClientRect(); const left = r.left + n.clientLeft, top = r.top + n.clientTop; return { left, top, right: left + n.clientWidth, bottom: top + n.clientHeight }; };
  const rgb = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const opacityChain = e => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity; return +o.toFixed(3); };
  // the colour a box shows: its own fill, else the first ancestor's (what the eye sees behind its text)
  const ground = e => { for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c && c.a > 0) return { c: `${c.r},${c.g},${c.b},${+c.a.toFixed(3)}`, own: n === e, a: c.a }; } return { c: '255,255,255,1', own: false, a: 1 }; };
  const text = e => (e.textContent || '').replace(/\s+/g, ' ').trim();
  const desc = e => { if (!e) return 'null'; let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id; const t = text(e).slice(0, 24); return t ? `${s} "${t}"` : s; };
  const srOnly = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return (r.width <= 1 && r.height <= 1) || /rect\(0/.test(cs.clip) || cs.clipPath === 'inset(50%)'; };
  const focusables = el => [...el.querySelectorAll('a[href], button, input, select, textarea, [tabindex], summary, [contenteditable="true"]')]
    .filter(e => !e.disabled && e.tabIndex >= 0 && shown(e) && getComputedStyle(e).visibility !== 'hidden');
  window.__lg = { q, root, rows, heads, cells, box, isPage, view, rgb, ground, opacityChain, text, desc, srOnly, shown, focusables };
};
const install = page => page.evaluate(LEDGER_HELPERS);

// scroll a box (or the page) on one axis and read back where it got to
async function scrollBy(page, m, ax, to) {
  return page.evaluate(({ m, ax, to }) => {
    const g = window.__lg, b = g.box(m, ax), k = ax === 'x' ? 'scrollLeft' : 'scrollTop';
    const max = ax === 'x' ? b.scrollWidth - b.clientWidth : b.scrollHeight - b.clientHeight;
    const before = b[k]; b[k] = to === 'max' ? max : to === 'half' ? Math.round(max / 2) : to; return { before, after: b[k], max, page: g.isPage(b) };
  }, { m, ax, to });
}

// ---- LG-1 semantics ---------------------------------------------------------------------------------------------------
// Chrome: the engine's own tree. Returns a raw record; summarizeSemantics grades it.
export async function semanticsChrome(page, cdp, m) {
  await install(page);
  // the DOM's own count of cells per rendered row, head first, in document order
  const dom = await page.evaluate(m => { const g = window.__lg; const hr = g.q(m, m.headRow)[0]; const rs = [hr, ...g.rows(m)].filter(Boolean); return rs.map(r => (r === hr ? g.q(m, m.head, r) : g.cells(m, r)).length); }, m);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  const { root: doc } = await cdp.send('DOM.getDocument', { depth: 0 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: doc.nodeId, selector: m.root });
  if (!nodeId) return { error: `no ${m.root}` };
  const { node } = await cdp.send('DOM.describeNode', { nodeId });
  const byId = new Map(nodes.map(n => [n.nodeId, n]));
  const top = nodes.find(n => n.backendDOMNodeId === node.backendNodeId);
  if (!top) return { error: 'the root is not in the accessibility tree' };
  const role = n => n?.role?.value || '', name = n => (n?.name?.value || '').trim();
  const kids = n => (n.childIds || []).map(id => byId.get(id)).filter(Boolean);
  // walk through ignored/generic wrappers to the rows, then each row's cells
  const rowsAx = []; const walk = (n, d) => { for (const c of kids(n)) { const r = role(c); if (r === 'row') rowsAx.push(c); else if (d < 6 && !['table', 'grid', 'treegrid'].includes(r)) walk(c, d + 1); } };
  walk(top, 0);
  const cellRoles = ['cell', 'gridcell', 'columnheader', 'rowheader'];
  const cellsOf = r => { const out = []; const w = (n, d) => { for (const c of kids(n)) { if (cellRoles.includes(role(c))) out.push(c); else if (d < 3 && (c.ignored || ['generic', 'none', 'presentation', ''].includes(role(c)))) w(c, d + 1); } }; w(r, 0); return out; };
  const rows = rowsAx.map(r => { const cs = cellsOf(r); return { roles: cs.map(role), names: cs.map(name) }; });
  return { rootRole: role(top), rootName: name(top), rows, dom };
}

// Firefox / WebKit: Playwright's DOM-mapped roles (not the engine's tree); reported, not graded
export async function semanticsMapped(page, m) {
  const snap = await page.locator(m.root).first().ariaSnapshot({ timeout: 8000 }).catch(e => 'error: ' + e.message.slice(0, 80));
  const lines = String(snap).split('\n');
  const count = re => lines.filter(l => re.test(l)).length;
  return { top: (lines[0] || '').trim().slice(0, 60), rows: count(/^\s*- '?row\b/), headers: count(/^\s*- '?columnheader\b/), cells: count(/^\s*- '?(cell|gridcell)\b/) };
}

export function summarizeSemantics(engine, raw, label) {
  if (engine !== 'chromium') return ['n/a', `${label}, ${engine}: native accessibility tree not readable through Playwright; DOM-mapped roles only (blind to CSS display): ${raw.top}, ${raw.rows} rows, ${raw.headers} column headers, ${raw.cells} cells`];
  if (raw.error) return ['fail', `${label}, Chrome: ${raw.error}`];
  const okRoot = ['table', 'grid', 'treegrid'].includes(raw.rootRole);
  const head = raw.rows[0] || { roles: [], names: [] };
  const hdrs = head.roles.filter(r => r === 'columnheader').length;
  const unnamed = head.names.map((n, i) => [n, i]).filter(([n, i]) => head.roles[i] === 'columnheader' && !n).map(([, i]) => i + 1);
  const body = raw.rows.slice(1);
  const short = body.map((r, i) => [r.roles.filter(x => x === 'cell' || x === 'gridcell').length, raw.dom[i + 1], i]).filter(([ax, dom]) => ax !== dom);
  const rowsLost = raw.dom.length - raw.rows.length;
  const ok = okRoot && hdrs === raw.dom[0] && hdrs > 0 && !unnamed.length && !short.length && rowsLost === 0;
  return [P(ok), `${label}, Chrome (engine tree): root role ${raw.rootRole || 'none'}${raw.rootName ? ` "${raw.rootName}"` : ''}; ${raw.rows.length}/${raw.dom.length} DOM rows exposed as rows; head: ${hdrs}/${raw.dom[0]} column headers${unnamed.length ? `, ${unnamed.length} with no name (column${unnamed.length > 1 ? 's' : ''} ${unnamed.join(', ')})` : ', all named'}; body rows whose cell count differs from the DOM: ${short.length}${short.length ? ` (e.g. row ${short[0][2] + 1}: ${short[0][0]} cells exposed of ${short[0][1]})` : ''}`];
}

// ---- LG-2 header pairing ----------------------------------------------------------------------------------------------
const PAIR = m => {
  const g = window.__lg; const hs = g.heads(m).map(h => { const r = h.getBoundingClientRect(); return { l: r.left, r: r.right, t: g.text(h).slice(0, 14) || h.getAttribute('aria-label') || '' }; });
  let worst = { d: 0 }, n = 0, skipped = 0;
  for (const [i, row] of g.rows(m).entries()) {
    const cs = g.cells(m, row); if (cs.length !== hs.length || cs.some(c => c.colSpan > 1)) { skipped++; continue; } n++;
    cs.forEach((c, j) => { const r = c.getBoundingClientRect(); const d = Math.max(Math.abs(r.left - hs[j].l), Math.abs(r.right - hs[j].r)); if (d > worst.d) worst = { d, row: i + 1, col: j + 1, head: hs[j].t, dl: r.left - hs[j].l, dr: r.right - hs[j].r }; });
  }
  return { cols: hs.length, rows: n, skipped, worst };
};

export async function checkPairing(page, m) {
  await install(page);
  const sets = []; const at = async tag => { const r = await page.evaluate(PAIR, m); sets.push({ tag, ...r }); };
  await at('at rest');
  // every row of a virtualised body, a window at a time
  if (m.virtualised) { for (const to of ['half', 'max']) { await scrollBy(page, m, 'y', to); await page.waitForTimeout(250); await at(`scrolled down (${to})`); } await scrollBy(page, m, 'y', 0); await page.waitForTimeout(250); }
  const sx = await scrollBy(page, m, 'x', 'half'); await page.waitForTimeout(300);
  const moved = sx.after - sx.before;
  if (moved) await at(`after scrollLeft ${sx.before}→${sx.after}`);
  await scrollBy(page, m, 'x', 0); await page.waitForTimeout(200);
  // how the pairing is made (reported, not graded: a measurement can't tell intent apart, see the note in baseline.md)
  const mech = await page.evaluate(m => { const g = window.__lg; const row = g.rows(m)[0]; if (!row) return '?'; const cs = getComputedStyle(row); const inl = g.cells(m, row).filter(c => c.style.width || c.style.minWidth).length; return `body rows display:${cs.display}${cs.display.includes('grid') ? ` (columns ${cs.gridTemplateColumns.slice(0, 40)})` : ''}, ${inl}/${g.cells(m, row).length} cells with an inline width`; }, m);
  const worst = Math.max(...sets.map(s => s.worst.d || 0));
  const measured = sets.reduce((a, s) => a + s.rows, 0);
  const geo = worst <= 0.5 && measured > 0;
  const w = sets.find(s => s.worst.d === worst)?.worst || {};
  const note = `${sets[0].cols} columns; ${sets.map(s => `${s.tag}: ${s.rows} rows, max edge delta ${f1(s.worst.d)} px`).join('; ')}${worst > 0.5 ? ` (worst: row ${w.row} col ${w.col} "${w.head}" left ${f1(w.dl)}, right ${f1(w.dr)})` : ''}${moved ? '' : `; no sideways scroll available (scrollWidth ${sx.max === 0 ? '=' : '≤'} clientWidth), so the after-scroll clause is untested`}${sets.some(s => s.skipped) ? `; ${sets[0].skipped} rows with a spanning cell skipped` : ''}; how: ${mech}`;
  return { 'LG-2': [P(geo), note] };
}

// ---- LG-3 expansion joins ---------------------------------------------------------------------------------------------
async function openFirst(page, m, { which = 0 } = {}) {
  return page.evaluate(({ m, which }) => {
    const g = window.__lg; const row = g.rows(m)[which]; if (!row) return null;
    const t = m.open ? row.querySelector(m.open) : row; (t || row).scrollIntoView({ block: 'center' });
    const r = (t || row).getBoundingClientRect(); return { x: r.left + Math.min(12, r.width / 2), y: r.top + r.height / 2, key: which };
  }, { m, which });
}
export async function checkExpansion(page, m, { which = 0 } = {}) {
  if (m.open == null || !m.expansion) return { 'LG-3': ['n/a', 'no row opens in place on this page'] };
  await install(page);
  const at = await openFirst(page, m, { which }); if (!at) return { 'LG-3': ['fail', `no row ${which + 1}`] };
  await page.mouse.click(at.x, at.y); await page.waitForTimeout(600); await page.mouse.move(1, 1); await page.waitForTimeout(500);
  const geo = await page.evaluate(m => {
    const g = window.__lg; const row = g.rows(m).find(r => r.nextElementSibling?.matches(m.expansion)); if (!row) return null;
    const ex = row.nextElementSibling; const exr = ex.getBoundingClientRect(), rr = row.getBoundingClientRect(), tr = g.root(m).getBoundingClientRect();
    // the expansion's content edge: its first cell's left + border + padding, and where its first visible content starts
    const c0 = ex.querySelector(':scope > td, :scope > th, :scope > [role=cell], :scope > [role=gridcell]') || ex; const cs = getComputedStyle(c0), cr = c0.getBoundingClientRect();
    const contentEdge = cr.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
    // where the first visible content starts: text runs and images anywhere in the expansion
    let first = Infinity; const tw = document.createTreeWalker(ex, NodeFilter.SHOW_TEXT); for (let t = tw.nextNode(); t; t = tw.nextNode()) { if (!t.textContent.trim() || g.srOnly(t.parentElement)) continue; const rg = document.createRange(); rg.selectNodeContents(t); const r = rg.getBoundingClientRect(); if (r.width > 0) first = Math.min(first, r.left); }
    for (const e of ex.querySelectorAll('img, svg')) { const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) first = Math.min(first, r.left); }
    const edges = g.cells(m, row).flatMap((c, j) => { const r = c.getBoundingClientRect(), s = getComputedStyle(c); return [{ j: j + 1, kind: 'cell edge', x: r.left }, { j: j + 1, kind: 'content edge', x: r.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft) }]; });
    const near = x => edges.map(e => ({ ...e, d: x - e.x })).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0];
    const nested = ex.querySelector('table, [role=table], [role=grid]');
    const nestedCols = nested ? [...(nested.querySelector('tr, [role=row]')?.children || [])].map(c => Math.round(c.getBoundingClientRect().left - tr.left)) : null;
    const rowCols = g.cells(m, row).map(c => Math.round(c.getBoundingClientRect().left - tr.left));
    const reps = (m.repeats || []).map(rp => { const h = g.heads(m).find(h => g.text(h) === rp.header); const v = ex.querySelector(rp.value); if (!h || !v) return { header: rp.header, missing: !h ? 'header' : 'value' }; const hr = h.getBoundingClientRect(), vr = v.getBoundingClientRect(); return { header: rp.header, value: g.text(v).slice(0, 12), col: [Math.round(hr.left - tr.left), Math.round(hr.right - tr.left)], at: [Math.round(vr.left - tr.left), Math.round(vr.right - tr.left)], under: vr.left >= hr.left - 0.5 && vr.right <= hr.right + 0.5 }; });
    return { pad: +parseFloat(cs.paddingLeft).toFixed(1), contentEdge: +(contentEdge - tr.left).toFixed(1), first: +(first - tr.left).toFixed(1), nearContent: near(contentEdge), nearFirst: near(first), right: +(exr.right - tr.right).toFixed(1), gapTop: +(exr.top - rr.bottom).toFixed(1), nested: !!nested, nestedCols, rowCols, reps };
  }, m);
  if (!geo) return { 'LG-3': ['fail', `clicking the first row (${m.open || 'the row'}) opened no ${m.expansion} after it`] };
  // structural: widen the column before the one the expansion starts at; a shared grid moves the expansion with it
  const probe = await page.evaluate(({ m, j }) => {
    const g = window.__lg; const row = g.rows(m).find(r => r.nextElementSibling?.matches(m.expansion)); const ex = row.nextElementSibling;
    const h = g.heads(m)[j - 2]; if (!h) return { first: true };
    const c0 = ex.querySelector(':scope > *'); const edge = () => { const r = c0.getBoundingClientRect(), s = getComputedStyle(c0); return r.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft); };
    const col = () => g.cells(m, row)[j - 1].getBoundingClientRect().left;
    const e0 = edge(), k0 = col(), keep = h.getAttribute('style') || ''; const w = h.getBoundingClientRect().width + 24;
    for (const p of ['width', 'min-width', 'max-width']) h.style.setProperty(p, w + 'px', 'important');
    const e1 = edge(), k1 = col(); h.setAttribute('style', keep); return { col: j - 1, dcol: +(k1 - k0).toFixed(1), dex: +(e1 - e0).toFixed(1) };
  }, { m, j: geo.nearContent.j });
  // grounds: open row and expansion, at rest, row hovered, expansion hovered (after the transition)
  const look = () => page.evaluate(m => { const g = window.__lg; const row = g.rows(m).find(r => r.nextElementSibling?.matches(m.expansion)); const ex = row.nextElementSibling; const gr = e => { const own = g.ground(e); const c = e.querySelector(':scope > *'); return { bg: own.c, cell: c ? g.ground(c).c : own.c, op: g.opacityChain(e) }; }; return { row: gr(row), ex: gr(ex) }; }, m);
  const centre = sel => page.evaluate(({ m, sel }) => { const g = window.__lg; const row = g.rows(m).find(r => r.nextElementSibling?.matches(m.expansion)); const e = sel === 'row' ? row : row.nextElementSibling; const r = e.getBoundingClientRect(); return { x: r.left + Math.min(r.width / 2, 300), y: r.top + r.height / 2 }; }, { m, sel });
  const states = { rest: await look() };
  let c = await centre('row'); await page.mouse.move(c.x, c.y); await page.waitForTimeout(500); states['row hovered'] = await look();
  c = await centre('ex'); await page.mouse.move(c.x, c.y); await page.waitForTimeout(500); states['expansion hovered'] = await look();
  await page.mouse.move(1, 1);
  const same = Object.entries(states).map(([k, s]) => [k, s.row.bg === s.ex.bg && s.row.op === s.ex.op, s]);
  const startsOnColumn = Math.abs(geo.nearContent.d) <= 0.5;
  const follows = probe.first ? true : Math.abs(probe.dex - probe.dcol) <= 0.5;
  const toEdge = Math.abs(geo.right) <= 0.5;
  const reps = geo.reps.every(r => r.under);
  const ok = startsOnColumn && follows && toEdge && reps && same.every(([, s]) => s);
  const note = [`content edge ${geo.contentEdge} px from the table's left (cell padding-left ${geo.pad}); nearest parent column edge: col ${geo.nearContent.j} ${geo.nearContent.kind}, delta ${f1(geo.nearContent.d)} px; first content at ${geo.first} px (nearest col ${geo.nearFirst.j} ${geo.nearFirst.kind}, delta ${f1(geo.nearFirst.d)})`,
    probe.first ? 'starts at the first column' : `widening col ${probe.col} by 24 px moved col ${probe.col + 1} by ${probe.dcol} px and the expansion's content edge by ${probe.dex} px (${follows ? 'follows the grid' : 'does not follow: a set indent'})`,
    `right edge ${f1(geo.right)} px from the table's right`,
    geo.nested ? `content is a nested table with its own columns at ${geo.nestedCols.join('/')} px against the row's ${geo.rowCols.join('/')}` : 'no nested table',
    ...geo.reps.map(r => r.missing ? `repeat "${r.header}": ${r.missing} not found` : `"${r.value}" at ${r.at.join('–')} px, ${r.under ? 'under' : 'not under'} "${r.header}" (${r.col.join('–')})`),
    'ground ' + same.map(([k, s, v]) => `${k}: row ${v.row.bg} op ${v.row.op} / expansion ${v.ex.bg} op ${v.ex.op}${s ? ' (same)' : ' (DIFFER)'}`).join('; ')].join('; ');
  return { 'LG-3': [P(ok), note] };
}

// ---- LG-4 no clipping -------------------------------------------------------------------------------------------------
const CLIP = ({ m, atRest }) => {
  const g = window.__lg; const out = [], spills = []; let scanned = 0;
  const marked = e => { const cs = getComputedStyle(e); return cs.textOverflow === 'ellipsis' || (cs.webkitLineClamp && cs.webkitLineClamp !== 'none') || (m.truncate && e.closest(m.truncate)); };
  // full text another way: a title on it or an ancestor in the cell, or an aria-describedby whose text holds it
  const full = (e, cell, t) => { for (let n = e; n && n !== cell.parentElement; n = n.parentElement) { if ((n.getAttribute('title') || '').includes(t.slice(0, 20))) return 'title'; const ids = (n.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean); if (ids.some(id => g.text(document.getElementById(id) || document.createElement('i')).includes(t.slice(0, 20)))) return 'described'; } return null; };
  const keyOf = row => row.getAttribute('data-row-key') || g.text(g.cells(m, row)[0] || row).slice(0, 20);
  for (const row of g.rows(m)) for (const cell of g.cells(m, row)) {
    for (const e of [cell, ...cell.querySelectorAll('*')]) {
      if (e.clientWidth === 0 || g.srOnly(e) || e.tagName === 'svg' || e.closest('svg')) continue;
      scanned++;
      const cs = getComputedStyle(e); const clipsX = cs.overflowX !== 'visible', clipsY = cs.overflowY !== 'visible';
      const overX = e.scrollWidth > e.clientWidth + 1, overY = e.scrollHeight > e.clientHeight + 1 && (cs.webkitLineClamp && cs.webkitLineClamp !== 'none' || clipsY);
      if (!overX && !overY) continue;
      if (/(auto|scroll)/.test(cs.overflowX + cs.overflowY)) continue;   // a scroll box inside a cell isn't clipping
      const t = g.text(e); if (!t) continue;
      if (overX && !clipsX && !overY) {
        // spills past its box: is the overflow hidden under an opaque neighbour (clipped in effect) or drawn over it?
        const r = e.getBoundingClientRect(); const x = Math.min(r.left + e.scrollWidth - 2, innerWidth - 1), y = r.top + r.height / 2;
        const hit = x > r.right + 1 && y > 0 && y < innerHeight ? document.elementFromPoint(x, y) : null;
        const hidden = !!hit && !cell.contains(hit) && !!hit.closest(m.cell.replace(':scope > ', '')) && g.root(m).contains(hit) && (g.rgb(getComputedStyle(hit).backgroundColor)?.a || 0) > 0.99;
        if (atRest) spills.push({ text: t.slice(0, 40), el: g.desc(e).slice(0, 30), over: e.scrollWidth - e.clientWidth, hidden, under: hit ? g.desc(hit).slice(0, 24) : '', key: keyOf(row) });
        continue;
      }
      out.push({ text: t.slice(0, 40), el: g.desc(e).slice(0, 30), over: overX ? e.scrollWidth - e.clientWidth : e.scrollHeight - e.clientHeight, marked: !!marked(e), full: full(e, cell, t), key: keyOf(row) });
    }
  }
  return { scanned, out, spills };
};
// bring a row (by key) into the rendered window of a virtualised body, then a leaf with this text into view
async function reveal(page, m, x) {
  const find = () => page.evaluate(({ m, x }) => { const g = window.__lg; const row = g.rows(m).find(r => (r.getAttribute('data-row-key') || g.text(g.cells(m, r)[0] || r).slice(0, 20)) === x.key); if (!row) return null; for (const e of row.querySelectorAll('*')) if (e.children.length === 0 && g.text(e).startsWith(x.text.slice(0, 30))) { e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 }; } return null; }, { m, x });
  let at = await find();
  if (!at && m.virtualised) { const s = await scrollBy(page, m, 'y', 0); for (let y = 0; y <= s.max + 300 && !at; y += 300) { await scrollBy(page, m, 'y', y); await page.waitForTimeout(150); at = await find(); } }
  return at;
}
export async function checkClipping(page, m) {
  await install(page);
  const seen = new Map(), spilt = new Map(); let scanned = 0;
  const pass = async (atRest = true) => { const r = await page.evaluate(CLIP, { m, atRest }); scanned += r.scanned; for (const x of r.out) seen.set(x.key + '|' + x.text, x); for (const x of r.spills) { const k = x.key + '|' + x.text; if (!spilt.has(k) || x.hidden) spilt.set(k, x); } };
  await pass();
  if (m.virtualised) { const s = await scrollBy(page, m, 'y', 0); for (let y = 0; y <= s.max; y += 400) { await scrollBy(page, m, 'y', y); await page.waitForTimeout(150); await pass(); } await scrollBy(page, m, 'y', 0); }
  const sx = await scrollBy(page, m, 'x', 'max'); if (sx.after !== sx.before) { await page.waitForTimeout(250); await pass(false); await scrollBy(page, m, 'x', 0); await page.waitForTimeout(200); }
  const all = [...seen.values()];
  const bad = all.filter(x => !x.marked);
  // a marked, clipped cell with no title may still have a tooltip: bring each into view, hover it, look for a visible one
  let hovered = 0, unreached = 0;
  for (const x of all.filter(x => x.marked && !x.full)) {
    const at = await reveal(page, m, x); if (!at) { unreached++; x.full = 'unreached'; continue; } hovered++;
    await page.mouse.move(1, 1); await page.waitForTimeout(150); await page.mouse.move(at.x, at.y); await page.waitForTimeout(1000);
    const tip = await page.evaluate(() => [...document.querySelectorAll('[role=tooltip], :popover-open, [data-tooltip]')].filter(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && +cs.opacity > 0.1; }).map(e => window.__lg.text(e)).join(' | '));
    if (tip && tip.includes(x.text.replace(/…$/, '').slice(0, 20))) x.full = 'tooltip';
  }
  await page.mouse.move(1, 1);
  const noFull = all.filter(x => x.marked && !x.full);
  const sp = [...spilt.values()], hid = sp.filter(x => x.hidden);
  const ex = (xs, n = 3) => xs.slice(0, n).map(x => `"${x.text}" in ${x.el} (${x.over} px over)`).join(', ');
  return { 'LG-4': [P(!bad.length && !noFull.length && !hid.length), `${scanned} cell boxes scanned (${m.virtualised ? 'every row, scrolled through' : 'all rows'}${sx.after !== sx.before ? ', and scrolled sideways' : ''}); clipped and not marked to truncate: ${bad.length}${bad.length ? ` (${ex(bad)})` : ''}; marked to truncate and clipped: ${all.length - bad.length} (${all.filter(x => x.full === 'title').length} with a title, ${all.filter(x => x.full === 'described').length} described); the rest hovered one by one (${hovered} reached${unreached ? `, ${unreached} not found again and left out` : ''}): ${all.filter(x => x.full === 'tooltip').length} showed a tooltip with the text, ${noFull.length} gave the full text no other way${noFull.length ? ` (${ex(noFull)})` : ''}; text spilling past its box with overflow visible (at scrollLeft 0, so frozen columns don't count): ${sp.length}, of which hidden under an opaque neighbour: ${hid.length}${hid.length ? ` (${ex(hid)} under ${hid[0].under})` : ''}`] };
}

// ---- LG-5 declared height ---------------------------------------------------------------------------------------------
export async function checkRowHeight(page, m) {
  if (!m.rowHeight) return { 'LG-5': ['n/a', 'the product declares no row height for this ledger (rows size to content); not virtualised'] };
  await install(page);
  const declared = [].concat(m.rowHeight.declared);
  const recs = new Map();
  const grab = () => page.evaluate(m => { const g = window.__lg; return g.rows(m).filter(r => !r.nextElementSibling?.matches?.(m.expansion || '#none')).map(r => { const rr = r.getBoundingClientRect(); let over = 0; for (const e of r.querySelectorAll('*')) { const b = e.getBoundingClientRect(); if (b.height && !g.srOnly(e) && getComputedStyle(e).position !== 'absolute') over = Math.max(over, b.bottom - rr.bottom, rr.top - b.top); } return { key: r.getAttribute('data-row-key') || g.text(r).slice(0, 30), h: +rr.height.toFixed(2), top: +(rr.top + (g.box(m, 'y').scrollTop || 0)).toFixed(1), inline: r.style.height || '', scroll: r.scrollHeight - r.clientHeight, over: +over.toFixed(1) }; }); }, m);
  const add = xs => xs.forEach(x => recs.set(x.key, x));
  add(await grab());
  if (m.virtualised) { const s = await scrollBy(page, m, 'y', 0); for (let y = 0; y <= s.max; y += 400) { await scrollBy(page, m, 'y', y); await page.waitForTimeout(150); add(await grab()); } await scrollBy(page, m, 'y', 0); }
  const rs = [...recs.values()].sort((a, b) => a.top - b.top);
  const off = rs.filter(r => !declared.some(d => Math.abs(r.h - d) <= 0.5));
  const spill = rs.filter(r => r.over > 0.5);
  const gaps = m.virtualised ? rs.slice(1).map((r, i) => [r.top - rs[i].top, rs[i].h, rs[i].key]).filter(([gap, h]) => Math.abs(gap - h) > 0.5) : [];
  const hist = declared.map(d => `${d}: ${rs.filter(r => Math.abs(r.h - d) <= 0.5).length}`).join(', ');
  return { 'LG-5': [P(!off.length && !spill.length && !gaps.length), `${rs.length} closed rows measured; declared ${declared.join('/')} (${m.rowHeight.from}); rendered heights ${hist}${off.length ? `, other: ${off.slice(0, 3).map(r => `${r.key} ${r.h}`).join(', ')}` : ''}${rs.some(r => r.inline) ? ' (heights are also set inline by the virtualiser, so the rect check alone is circular)' : ''}; content past the row's box: ${spill.length}${spill.length ? ` (worst ${Math.max(...spill.map(r => r.over))} px, ${spill[0].key})` : ''}${m.virtualised ? `; slot gaps that differ from the row above's height: ${gaps.length}` : ''}`] };
}

// ---- LG-6 freeze ------------------------------------------------------------------------------------------------------
export async function checkFreeze(page, m) {
  if (!m.frozenCell) return { 'LG-6': ['n/a', 'no frozen columns on this ledger'] };
  await install(page);
  const pos = () => page.evaluate(m => { const g = window.__lg; const fs = [...g.q(m, m.frozenHead), ...g.q(m, m.frozenCell)].filter(g.shown); const v = g.view(g.box(m, 'x')); return fs.map(e => { const r = e.getBoundingClientRect(); return { x: +(r.left - v.left).toFixed(2), r: +(r.right - v.left).toFixed(2) }; }); }, m);
  const p0 = await pos(); const sx = await scrollBy(page, m, 'x', 'half'); await page.waitForTimeout(350); const p1 = await pos();
  const drift = Math.max(0, ...p0.map((p, i) => p1[i] ? Math.abs(p1[i].x - p.x) : 0));
  const wi = p0.findIndex((p, i) => p1[i] && Math.abs(p1[i].x - p.x) === drift);
  const xs = a => [...new Set(a.map(p => p.x))].join('/');
  // opaque: alpha of each frozen cell's own fill, and what the page shows at points inside it
  const cover = await page.evaluate(m => {
    const g = window.__lg; const v = g.view(g.box(m, 'x')), vy = g.view(g.box(m, 'y')); const hb = g.q(m, m.headRow)[0]?.getBoundingClientRect().bottom ?? -Infinity;
    const fs = g.q(m, m.frozenCell).filter(g.shown).slice(0, 60); let clear = 0, under = 0, pts = 0; const ex = [];
    for (const c of fs) { const fill = g.rgb(getComputedStyle(c).backgroundColor); if (!fill || fill.a < 0.99) { clear++; if (ex.length < 2) ex.push(`${g.desc(c)} fill ${getComputedStyle(c).backgroundColor}`); }
      const r = c.getBoundingClientRect(); for (const fx of [0.5, 0.92]) { const x = r.left + r.width * fx, y = r.top + r.height / 2; if (x <= Math.max(0, v.left) + 1 || x >= Math.min(innerWidth, v.right) - 1 || y <= Math.max(0, vy.top, hb) + 1 || y >= Math.min(innerHeight, vy.bottom) - 1) continue; pts++; const hit = document.elementFromPoint(x, y); if (hit && !c.contains(hit) && !hit.closest(m.frozenCell)) { under++; if (ex.length < 4) ex.push(`${g.desc(c)} shows ${g.desc(hit)}`); } } }
    const right = Math.max(...g.q(m, m.frozenHead).filter(g.shown).map(e => e.getBoundingClientRect().right), ...fs.map(e => e.getBoundingClientRect().right));
    return { n: fs.length, clear, under, pts, ex, right };
  }, m);
  // a control in a non-frozen cell that sits under the frozen columns: focus it and see where it ends up
  const foc = await page.evaluate(m => {
    const g = window.__lg; const v = g.view(g.box(m, 'x'));
    for (const row of g.rows(m)) for (const c of g.cells(m, row)) { if (c.matches(m.frozenCell)) continue; for (const b of g.focusables(c)) { const r = b.getBoundingClientRect(); const fr = Math.max(...g.q(m, m.frozenCell, row).map(e => e.getBoundingClientRect().right)); if (r.left < fr - 1 && r.right > v.left) { b.setAttribute('data-lg-probe', ''); return { was: [+(r.left - fr).toFixed(1)], what: g.desc(b) }; } } }
    return null;
  }, m);
  let fr = null;
  if (foc) {
    await page.locator('[data-lg-probe]').first().focus(); await page.waitForTimeout(400);
    fr = await page.evaluate(m => { const g = window.__lg; const b = document.querySelector('[data-lg-probe]'); const row = b.closest(m.row); const r = b.getBoundingClientRect(); const fRight = Math.max(...g.q(m, m.frozenCell, row).map(e => e.getBoundingClientRect().right)); const v = g.view(g.box(m, 'x')); const hit = document.elementFromPoint(r.left + 2, r.top + r.height / 2); b.removeAttribute('data-lg-probe'); return { left: +(r.left - fRight).toFixed(1), inView: r.right <= v.right + 0.5, top: !!hit && (b === hit || b.contains(hit)), focused: document.activeElement === b }; }, m);
  }
  await scrollBy(page, m, 'x', 0);
  const moved = sx.after !== sx.before;
  const ok = moved && drift <= 0.5 && !cover.clear && !cover.under && (!fr || (fr.left >= -0.5 && fr.inView && fr.top));
  return { 'LG-6': [moved ? P(ok) : 'n/a', moved ? `scrollLeft ${sx.before}→${sx.after}: ${p0.length} frozen cells drifted at most ${f1(drift)} px${drift > 0.5 ? ` (left edges ${xs(p0)} at rest, ${xs(p1)} after; worst ${p0[wi].x}→${p1[wi].x})` : ''}; ${cover.n} frozen body cells, ${cover.clear} with a see-through fill, ${cover.under}/${cover.pts} sample points showing a cell from behind${cover.ex.length ? ` (${cover.ex.join('; ')})` : ''}; ${foc ? `focusing ${foc.what} (${foc.was[0]} px from the frozen edge, under it) left it ${fr.left} px from the frozen edge, ${fr.inView ? 'inside' : 'outside'} the box, ${fr.top ? 'topmost' : 'covered'}` : 'no control was under the frozen columns after the scroll'}` : `frozen columns exist but the box has no sideways scroll at this width (max ${sx.max}), so freeze is untested`] };
}

// ---- LG-7 sticky head -------------------------------------------------------------------------------------------------
export async function checkStickyHead(page, m) {
  await install(page);
  let s = await scrollBy(page, m, 'y', 0);
  const headTop = () => page.evaluate(m => { const g = window.__lg; const b = g.box(m, 'y'); const v = g.view(b); const r = g.q(m, m.headRow)[0].getBoundingClientRect(); return r.top - v.top + (b.scrollTop || 0); }, m);
  let startTop = await headTop(), shortened = null;
  // a head can only be seen to stick if the box scrolls past it: shorten the viewport until it does, by a clear margin
  if (s.page) for (const h of [600, 480, 360, 280, 220]) { if (s.max >= startTop + 120) break; await page.setViewportSize({ width: page.viewportSize().width, height: h }); await page.waitForTimeout(400); s = await scrollBy(page, m, 'y', 0); startTop = await headTop(); shortened = h; }
  const pos = await page.evaluate(m => { const g = window.__lg; const hr = g.q(m, m.headRow)[0]; const th = g.q(m, m.head, hr)[0]; const grp = hr.parentElement; return [grp, hr, th].map(e => e ? `${e.tagName.toLowerCase()} ${getComputedStyle(e).position}` : '').filter(Boolean).join(', '); }, m);
  if (s.max < startTop + 40) { await scrollBy(page, m, 'y', 0); return { 'LG-7': ['n/a', `the scroll box can't scroll past the head (head ${f1(startTop)} px down, max scroll ${s.max}${shortened ? ` at a ${shortened} px tall viewport` : ''}), so sticking can't be seen; computed position: ${pos}`] }; }
  const to = Math.min(s.max, Math.round(startTop) + 240);
  s = await scrollBy(page, m, 'y', to); await page.waitForTimeout(350);
  const r = await page.evaluate(m => { const g = window.__lg; const b = g.box(m, 'y'); const v = g.view(b); const h = g.q(m, m.headRow)[0]; const hr = h.getBoundingClientRect(); const hit = document.elementFromPoint(hr.left + Math.min(40, hr.width / 2), Math.max(hr.top, 0) + hr.height / 2); return { box: g.isPage(b) ? 'the page' : g.desc(b).slice(0, 20), top: +(hr.top - v.top).toFixed(1), bottom: hr.bottom, covered: hit && !h.contains(hit) ? g.desc(hit) : '' }; }, m);
  // a row reached by keyboard: ArrowUp onto a row that starts under the head (interactive), else Tab to a control in it
  let kb = 'not tried';
  if (m.interactive) {
    const prep = await page.evaluate(({ m, hb }) => { const g = window.__lg; const rs = g.rows(m); const i = rs.findIndex(r => r.getBoundingClientRect().bottom > hb + 2); if (i < 1) return null; const target = rs[i - 1]; const from = rs[i]; if (from.tabIndex < 0 && !from.hasAttribute('tabindex')) return { no: true }; from.focus({ preventScroll: true }); return { under: +(target.getBoundingClientRect().top - hb).toFixed(1), key: target.getAttribute('data-row-key') || '' }; }, { m, hb: r.bottom });
    if (prep && !prep.no) {
      await page.keyboard.press('ArrowUp'); await page.waitForTimeout(300);
      const a = await page.evaluate(({ m }) => { const g = window.__lg; const e = document.activeElement; const row = e?.closest?.(m.row); const h = g.q(m, m.headRow)[0].getBoundingClientRect(); return row ? { gap: +(row.getBoundingClientRect().top - h.bottom).toFixed(1), key: row.getAttribute('data-row-key') || '' } : null; }, { m });
      kb = a ? `ArrowUp onto a row that started ${prep.under} px under the head's bottom: now ${a.gap} px below it` : 'ArrowUp moved focus out of the rows';
      r.kbOk = !!a && a.gap >= -0.5;
    } else kb = prep?.no ? 'rows take no focus, so a row cannot be reached by keyboard' : 'no row under the head to reach';
  }
  await scrollBy(page, m, 'y', 0);
  const ok = Math.abs(r.top) <= 0.5 && !r.covered && (r.kbOk !== false);
  return { 'LG-7': [P(ok), `scroll box: ${r.box}${shortened ? ` (viewport shortened to ${shortened} px tall so the page scrolls past the head)` : ''}; computed position: ${pos}; head started ${f1(startTop)} px down the scroll box's content; scrolled ${s.after} px: head top ${r.top} px from the box's top${Math.abs(r.top) > 0.5 ? (Math.abs(r.top - (startTop - s.after)) < 1 ? ' (it moved with the content: not sticky)' : '') : ''}${r.covered ? `, covered by ${r.covered}` : ''}; keyboard: ${kb}`] };
}

// ---- LG-8 row keyboard ------------------------------------------------------------------------------------------------
export async function checkRowKeyboard(page, m) {
  if (!m.interactive) return { 'LG-8': ['n/a', 'rows are read-only here (no click on a row does anything); exempt'] };
  await install(page);
  await page.evaluate(m => { window.__lgClicks = []; document.querySelector(m.root).addEventListener('click', e => { const row = e.target.closest?.(m.row); window.__lgClicks.push({ row: !!row && e.target === row, onRow: !!row, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, trusted: e.isTrusted }); }, true); }, m);
  const stops = await page.evaluate(m => { const g = window.__lg; const rs = g.rows(m); const rowStops = rs.filter(r => r.tabIndex >= 0 && r.hasAttribute('tabindex')).length; const inner = rs.reduce((a, r) => a + g.focusables(r).filter(e => e !== r).length, 0); return { rows: rs.length, rowStops, inner }; }, m);
  // a real Tab walk: from just before the ledger, count stops until focus leaves the body (up to 80)
  await page.evaluate(m => { const g = window.__lg; const b = document.createElement('button'); b.textContent = 'lg-before'; b.id = 'lg-before'; b.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; const r = g.root(m); r.parentElement.insertBefore(b, r); b.focus(); }, m);
  let inBody = 0, walked = 0, firstStop = '';
  for (; walked < 80; walked++) { await page.keyboard.press('Tab'); const w = await page.evaluate(m => { const a = document.activeElement; const row = a?.closest?.(m.row); return { inRow: !!row && document.querySelector(m.root).contains(row), isRow: !!row && a === row, d: window.__lg.desc(a).slice(0, 30) }; }, m); if (w.inRow) { inBody++; if (!firstStop) firstStop = (w.isRow ? 'row ' : '') + w.d; } else if (inBody) break; }
  await page.evaluate(() => document.getElementById('lg-before')?.remove());
  // arrows and Enter on the row stop
  const startRow = await page.evaluate(m => { const g = window.__lg; const rs = g.rows(m); const r = rs.find(r => r.getAttribute('tabindex') === '0') || rs[0]; r.focus(); return { focused: document.activeElement === r, i: rs.indexOf(r) }; }, m);
  const where = () => page.evaluate(m => { const g = window.__lg; const a = document.activeElement; return { i: g.rows(m).indexOf(a), d: g.desc(a).slice(0, 30) }; }, m);
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150); const down = await where();
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(150); const up = await where();
  await page.evaluate(() => { window.__lgClicks = []; });
  // Enter, Shift+Enter, Control+Enter, Space: each should click the row with its modifiers (only if the row has focus)
  const KEYS = [['Enter', 'plain'], ['Shift+Enter', 'shift'], ['Control+Enter', 'ctrl'], [' ', 'plain']];
  const clicks = [];
  for (const [k] of KEYS) { if (startRow.focused) await page.evaluate(m => { const g = window.__lg; const rs = g.rows(m); (rs.find(r => r.getAttribute('tabindex') === '0') || rs[0]).focus(); }, m); await page.evaluate(() => { window.__lgClicks = []; }); await page.keyboard.press(k === ' ' ? 'Space' : k); await page.waitForTimeout(250); clicks.push((await page.evaluate(() => window.__lgClicks.filter(c => c.onRow)))[0] || null); }
  const kind = c => !c ? 'none' : (c.shift ? 'shift' : c.ctrl ? 'ctrl' : 'plain') + (c.row ? '' : ' (inside)');
  const enterOk = KEYS.every(([, want], j) => clicks[j] && clicks[j].row && kind(clicks[j]) === want);
  // rows that take no focus: can any inner control open the row from the keyboard? (skips destructive-looking ones)
  let viaInner = '';
  if (!startRow.focused && m.expansion) {
    const n0 = await page.evaluate(m => document.querySelectorAll(m.expansion).length, m);
    const tried = await page.evaluate(m => { const g = window.__lg; const r = g.rows(m)[0]; return g.focusables(r).filter(e => e !== r && !/remove|delete|mark|clear/i.test((e.getAttribute('aria-label') || '') + g.text(e))).map((e, i) => { e.setAttribute('data-lg-try', i); return g.desc(e).slice(0, 24); }); }, m);
    let opened = '';
    for (let i = 0; i < tried.length && !opened; i++) { await page.locator(`[data-lg-try="${i}"]`).first().focus().catch(() => {}); await page.keyboard.press('Enter'); await page.waitForTimeout(300); if (await page.evaluate(m => document.querySelectorAll(m.expansion).length, m) > n0) opened = tried[i]; await page.keyboard.press('Escape'); }
    viaInner = `; Enter on the first row's ${tried.length} non-destructive inner controls (${tried.join(', ')}) → ${opened ? `${opened} opened the row` : 'none opened the row'}`;
  }
  // keys on an inner control belong to it
  const inner = await page.evaluate(m => { const g = window.__lg; for (const r of g.rows(m)) { const b = g.focusables(r).find(e => e !== r && e.tagName !== 'INPUT'); if (b) { b.setAttribute('data-lg-inner', ''); b.focus(); return g.desc(b).slice(0, 30); } } return null; }, m);
  let innerKept = null;
  if (inner) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150); innerKept = await page.evaluate(() => { const b = document.querySelector('[data-lg-inner]'); b?.removeAttribute('data-lg-inner'); return document.activeElement === b; }); }
  // scroll-out of a virtualised window: focus stays where it was (not moved to another row, no snap back)
  let scrollOut = 'not virtualised';
  if (m.virtualised && startRow.focused) {
    await page.evaluate(m => { const g = window.__lg; g.rows(m)[0].focus(); }, m);
    const s = await scrollBy(page, m, 'y', 'max'); await page.waitForTimeout(400);
    const after = await page.evaluate(m => { const g = window.__lg; const a = document.activeElement; return { onRow: !!a?.closest?.(m.row), body: a === document.body, top: g.box(m, 'y').scrollTop }; }, m);
    scrollOut = `scrolled ${s.after} px: focus ${after.onRow ? 'moved to another row' : after.body ? 'left with the unmounted row (on body), not moved' : 'elsewhere'}, scrollTop ${after.top} (${Math.abs(after.top - s.after) < 2 ? 'no snap back' : 'snapped back'})`;
    scrollOut = { ok: !after.onRow && Math.abs(after.top - s.after) < 2, note: scrollOut };
    await scrollBy(page, m, 'y', 0);
  }
  const arrows = startRow.focused && down.i === startRow.i + 1 && up.i === startRow.i;
  const ok = stops.rowStops === 1 && arrows && enterOk && innerKept !== false && (typeof scrollOut === 'string' || scrollOut.ok);
  return { 'LG-8': [P(ok), `${stops.rows} rendered rows, ${stops.rowStops} in the Tab order (tabindex ≥ 0)${stops.inner ? `; ${stops.inner} inner controls are Tab stops too, so the literal "the body is one Tab stop" is not met` : ''}; Tab walk: ${inBody} stops inside the rows${firstStop ? ` (first: ${firstStop})` : ''}; row focus ${startRow.focused ? 'taken' : 'not taken (rows are not focusable)'}${startRow.focused ? `; ArrowDown → row ${down.i + 1}, ArrowUp → row ${up.i + 1} (from row ${startRow.i + 1})` : ''}; Enter, Shift+Enter, Control+Enter, Space on the row → clicks: ${clicks.map(kind).join(', ')}${viaInner}; ArrowDown on an inner control ${inner ? `(${inner}) ${innerKept ? 'stayed on it' : 'moved focus away'}` : ': none found'}; ${typeof scrollOut === 'string' ? 'scroll-out: ' + scrollOut : scrollOut.note}; focused-row removal: not exercised (needs a product action)`] };
}

// ---- LG-9 states, not colour alone ------------------------------------------------------------------------------------
const SIG = ({ m, key, i }) => {
  const g = window.__lg; const row = (key && g.rows(m).find(r => r.getAttribute('data-row-key') === key)) || g.rows(m)[i]; if (!row) return null;
  const parts = [];
  for (const e of [row, ...row.querySelectorAll('*')]) {
    const cs = getComputedStyle(e);
    parts.push([cs.borderTopStyle !== 'none' ? cs.borderTopWidth + ' ' + cs.borderTopStyle : '', cs.borderLeftStyle !== 'none' ? cs.borderLeftWidth + ' ' + cs.borderLeftStyle : '', cs.outlineStyle !== 'none' ? 'outline ' + cs.outlineWidth : '', cs.boxShadow !== 'none' ? 'shadow' : '', e.tagName === 'svg' || e.closest('svg') ? (cs.transform !== 'none' ? 'transform ' + cs.transform : '') : '', e.checked ? 'checked' : '', e.getAttribute('aria-checked') ? 'aria-checked ' + e.getAttribute('aria-checked') : '', e.getAttribute('aria-pressed') ? 'aria-pressed ' + e.getAttribute('aria-pressed') : '', cs.forcedColorAdjust === 'none' ? 'unadjusted fill ' + cs.backgroundColor : '', cs.display === 'none' || cs.visibility === 'hidden' ? 'hidden' : ''].filter(Boolean).join(', '));
    for (const ps of ['::before', '::after']) { const p = getComputedStyle(e, ps); if (p.content && p.content !== 'none' && p.content !== 'normal') parts.push(ps + ' ' + p.content + (p.borderTopStyle !== 'none' ? ' border ' + p.borderTopWidth : '') + (p.outlineStyle !== 'none' ? ' outline ' + p.outlineWidth : '') + (p.boxShadow !== 'none' ? ' shadow' : '')); }
  }
  return { key: row.getAttribute('data-row-key'), sig: parts.join('#'), bg: getComputedStyle(row).backgroundColor };
};
// in forced colours, the same row before and after a state change, with focus and hover taken away: does anything
// other than its fill change? (comparing two different rows would count their different content as a cue)
const SETTLE = async page => { await page.evaluate(() => document.activeElement?.blur?.()); await page.mouse.move(1, 1); await page.waitForTimeout(350); };
const sigDelta = (a, b) => { if (!a || !b) return { differ: false, what: 'row not found' }; const pa = a.sig.split('#'), pb = b.sig.split('#'); const k = pa.findIndex((x, n) => x !== pb[n]); return { differ: a.sig !== b.sig, fill: a.bg !== b.bg, what: k >= 0 ? `"${pa[k] || 'nothing'}" before, "${pb[k] || 'nothing'}" after` : '' }; };
export async function checkStates(page, m) {
  await install(page);
  const out = []; let ok = true; let any = false;
  if (m.select) {
    any = true;
    const at = await page.evaluate(m => { const g = window.__lg; const row = g.rows(m)[1]; const c = g.cells(m, row).find(c => !g.focusables(c).length && c.getBoundingClientRect().right < innerWidth) || g.cells(m, row)[0]; c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, key: row.getAttribute('data-row-key') }; }, m);
    await page.emulateMedia({ forcedColors: 'active' }); await SETTLE(page);
    const before = await page.evaluate(SIG, { m, key: at.key, i: 1 });
    await page.mouse.click(at.x, at.y); await SETTLE(page);
    const after = await page.evaluate(SIG, { m, key: at.key, i: 1 });
    const aria = await page.evaluate(({ m, key }) => { const g = window.__lg; const r = g.rows(m).find(r => r.getAttribute('data-row-key') === key) || g.rows(m)[1]; return r.getAttribute('aria-selected'); }, { m, key: at.key });
    await page.emulateMedia({ forcedColors: 'none' });
    const d = sigDelta(before, after); const s = aria === 'true' && d.differ; ok = ok && s;
    out.push(`selected: a click on row 2 → aria-selected="${aria}"; in forced colours, the same row before and after selecting (focus and hover removed): ${d.differ ? `changes beyond fill (first change: ${d.what})` : 'nothing but the fill changes (forced colours replace fills, so selected is not distinguishable)'}`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  } else out.push('selected: rows do not select here');
  if (m.open != null && m.expansion) {
    any = true;
    const at = await openFirst(page, m); const key = await page.evaluate(m => window.__lg.rows(m)[0].getAttribute('data-row-key'), m);
    await page.emulateMedia({ forcedColors: 'active' }); await SETTLE(page);
    const before = await page.evaluate(SIG, { m, key, i: 0 });
    await page.mouse.click(at.x, at.y); await page.waitForTimeout(400); await SETTLE(page);
    const st = await page.evaluate(m => { const g = window.__lg; const rs = g.rows(m); const i = rs.findIndex(r => r.nextElementSibling?.matches(m.expansion)); if (i < 0) return null; const row = rs[i]; const ctl = [row, ...row.querySelectorAll('*')].find(e => e.hasAttribute('aria-expanded')); return { i, ctl: ctl ? `${g.desc(ctl).slice(0, 24)} aria-expanded="${ctl.getAttribute('aria-expanded')}"` : null, val: ctl?.getAttribute('aria-expanded') }; }, m);
    const after = st ? await page.evaluate(SIG, { m, key, i: st.i }) : null;
    await page.emulateMedia({ forcedColors: 'none' });
    if (!st) { ok = false; out.push('open: no row opened'); } else {
      const d = sigDelta(before, after); const s = st.val === 'true' && d.differ; ok = ok && s;
      out.push(`open: ${st.ctl ? st.ctl : 'no element in the open row has aria-expanded'}; in forced colours, the same row closed and open: ${d.differ ? `changes beyond fill (first change: ${d.what})` : 'nothing but the fill changes'}`);
    }
  } else out.push('open: no expansion here');
  if (m.unavailable) {
    // look through every row (a virtualised body puts unavailable rows wherever they sort)
    const find = () => page.evaluate(m => { const g = window.__lg; const r = g.q(m, m.unavailable).find(g.shown); if (!r) return null; const leaf = [...r.querySelectorAll('*')].find(e => e.children.length === 0 && g.text(e)); return { row: +getComputedStyle(r).opacity, content: leaf ? g.opacityChain(leaf) : null }; }, m);
    let u = await find();
    if (!u && m.virtualised) { const s0 = await scrollBy(page, m, 'y', 0); for (let y = 300; y <= s0.max + 300 && !u; y += 300) { await scrollBy(page, m, 'y', y); await page.waitForTimeout(150); u = await find(); } }
    if (u) { any = true; const s = u.content != null && u.content < 1; ok = ok && s; out.push(`unavailable: content opacity ${u.content} (row's own ${u.row}), ${s ? 'dimmed in content' : 'content not dimmed'}`); } else out.push(`unavailable: none in this data${m.virtualised ? ' (every row scrolled through)' : ''}`);
  } else out.push('unavailable: no unavailable rows here');
  return { 'LG-9': [any ? P(ok) : 'n/a', out.join('; ')] };
}

// ---- LG-10 light DOM --------------------------------------------------------------------------------------------------
export const lightDom = label => ({ 'LG-10': ['n/a', `${label}: no Ledger controller on main yet; LG-10 measures that controller under a re-render (the Phase 1 harness) once it exists`] });

// ---- LG-11 narrow screens ---------------------------------------------------------------------------------------------
// run on a page loaded fresh at 360 px wide
export async function checkNarrow(page, m) {
  await install(page);
  const r = await page.evaluate(m => {
    const g = window.__lg; const sw = document.documentElement.scrollWidth, vw = innerWidth;
    const root = g.root(m);
    if (!root || !g.shown(root)) {
      // the list layout: a row found by its text (m.list.text) or a selector (m.list), inside the viewport
      let list = null; if (typeof m.list === 'string') list = document.querySelector(m.list); else if (m.list?.text) { const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let t = tw.nextNode(); t; t = tw.nextNode()) if (t.textContent.trim() === m.list.text && g.shown(t.parentElement)) { list = t.parentElement; break; } }
      return { sw, vw, table: false, list: !!list && g.shown(list), listW: list ? Math.round(list.getBoundingClientRect().right) : null };
    }
    const tr = root.getBoundingClientRect();
    // the nearest ancestor that clips sideways, and whether it lets the ledger scroll
    let clipBy = null; for (let n = root.parentElement; n && n !== document.body; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.overflowX !== 'visible') { clipBy = { el: g.desc(n).slice(0, 24), scrolls: /(auto|scroll)/.test(cs.overflowX), sw: n.scrollWidth, cw: n.clientWidth }; break; } }
    const h0 = g.heads(m)[0]; const frozenFirst = h0 ? getComputedStyle(h0).position === 'sticky' : false;
    const cells = g.rows(m).slice(0, 8).flatMap(r => g.cells(m, r)); const narrowest = cells.length ? Math.min(...cells.map(c => c.getBoundingClientRect().width)) : null;
    return { sw, vw, table: true, right: Math.round(tr.right), width: Math.round(tr.width), clipBy, frozenFirst, narrowest: narrowest && Math.round(narrowest), cols: g.heads(m).length };
  }, m);
  const pageSide = r.sw > r.vw + 0.5;
  if (!r.table) return { 'LG-11': [P(!pageSide && r.list && r.listW <= r.vw + 0.5), `at 360 px the ledger is not rendered; ${r.list ? `the page shows a list layout instead (row "${m.list.text || m.list}" found, right edge ${r.listW} px)` : 'no list layout found either'}; page scrollWidth ${r.sw} against ${r.vw}; an open row's stacking in that list is not measured here (the phone lists are out of Ledger's first scope)`] };
  const ownBox = r.clipBy && r.clipBy.scrolls && r.clipBy.sw > r.clipBy.cw;
  const cut = r.right > r.vw + 0.5 && !(r.clipBy && r.clipBy.scrolls);
  const ok = !pageSide && !cut && (!ownBox || r.frozenFirst);
  return { 'LG-11': [P(ok), `at 360 px: page scrollWidth ${r.sw} against ${r.vw} (${pageSide ? 'page scrolls sideways' : 'no page sideways scroll'}); ledger ${r.cols} columns, ${r.width} px wide, right edge ${r.right}; ${r.clipBy ? `clipped by ${r.clipBy.el} (${r.clipBy.scrolls ? `scrolls inside its own box, ${r.clipBy.sw} in ${r.clipBy.cw}` : 'overflow hidden: cut off'})` : 'no clipping ancestor'}${ownBox ? `; first column ${r.frozenFirst ? 'frozen' : 'not frozen'}` : ''}; narrowest cell ${r.narrowest} px; no list layout or optional-column collapse`] };
}

// ---- LG-12 reduced motion ---------------------------------------------------------------------------------------------
// run once with reduced motion and once without, on fresh pages; returns raw motion; summarizeMotion grades it
export async function measureMotion(page, m) {
  await install(page);
  const anims = () => page.evaluate(m => { const root = document.querySelector(m.root); return document.getAnimations().filter(a => a.effect?.target && root.contains(a.effect.target) && a.playState === 'running').map(a => `${a.constructor.name.replace('CSS', '')}:${a.transitionProperty || a.animationName || ''}:${Math.round(a.effect.getComputedTiming().duration)}ms`); }, m);
  const at = await page.evaluate(m => { const g = window.__lg; const row = g.rows(m)[2] || g.rows(m)[0]; row.scrollIntoView({ block: 'center' }); const r = row.getBoundingClientRect(); const cs = getComputedStyle(row); return { x: r.left + Math.min(200, r.width / 2), y: r.top + r.height / 2, td: cs.transitionDuration, tp: cs.transitionProperty.slice(0, 60) }; }, m);
  await page.mouse.move(1, 1); await page.waitForTimeout(300);
  await page.mouse.move(at.x, at.y); await page.waitForTimeout(30); const hover = await anims();
  await page.mouse.move(1, 1); await page.waitForTimeout(400);
  let open = null, close = null;
  if (m.open != null && m.expansion) {
    const o = await openFirst(page, m); await page.mouse.click(o.x, o.y); await page.waitForTimeout(40); open = await anims();
    await page.waitForTimeout(600);
    await page.mouse.click(o.x, o.y); await page.waitForTimeout(40);
    close = await page.evaluate(m => { const g = window.__lg; const ex = g.q(m, m.expansion).filter(g.shown); return { left: ex.length, anims: document.getAnimations().filter(a => a.playState === 'running' && ex.some(e => e.contains(a.effect?.target))).length }; }, m);
  }
  return { rowTransition: `${at.tp} ${at.td}`, hover, open, close };
}
export function summarizeMotion(normal, reduced) {
  // a transition of 10 ms or less is instant (the usual reduced-motion rule sets 0.001s so transitionend still fires)
  const moving = xs => (xs || []).filter(a => +a.split(':').pop().replace('ms', '') > 10);
  const okHover = !moving(reduced.hover).length, okOpen = !moving(reduced.open).length;
  const okClose = [normal, reduced].every(x => !x.close || (x.close.left === 0 || x.close.anims === 0));
  const fmt = x => `row hover → ${x.hover.length ? x.hover.join(', ') : 'none'}${x.open ? `; open → ${x.open.length ? x.open.join(', ') : 'none'}; 40 ms after close: ${x.close.left} expansion rows left, ${x.close.anims} animating` : ''}`;
  return { 'LG-12': [P(okHover && okOpen && okClose), `(transitions of 10 ms or less count as instant) normal motion: ${fmt(normal)} (row transition: ${normal.rowTransition}); reduced: ${fmt(reduced)} (row transition: ${reduced.rowTransition})`] };
}

// parse contract/ledger.md for ids and titles (lib/conform.mjs's contractIds covers the Phase 1 contracts only)
export function ledgerIds(text) {
  const ids = {}; for (const mm of text.matchAll(/^- \*\*(LG-\d+) ([^*]+?)\.\*\*/gm)) ids[mm[1]] = { title: mm[2] }; return ids;
}
