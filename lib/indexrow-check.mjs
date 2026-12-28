// IndexRow checks (contract/indexrow.md, IR-1..9), on any page: Groundwork's fixtures or a product's list on its stub.
// Each takes a map of selectors, so a hand-made list (a product's main) can be measured with the same code:
//   { list, row, fixed, target, truncate, others }
//   list      the list elements (each measured on its own)
//   row       a row, relative to its list (':scope > li')
//   fixed     the identifying cell, relative to its row (the first match is the identifying column)
//   target    the row's target, relative to its row (rows without one are read-only)
//   truncate  a cell marked to truncate (matches the cell or an ancestor of the clipped element). The default is
//             Groundwork's data-gw-truncate; a product whose cells truncate another way passes its own selector
//   cell      optional: a row's cells, relative to its row (IR-2 looks for lines on these); default its element children
// Each check returns { 'IR-n': [result, note] } with result 'pass', 'fail', or 'n/a'.
export const IR_MAP = { list: '[data-gw-part=index-list]', row: ':scope > [data-gw-part=index-row]', fixed: ':scope > [data-gw-part=index-cell][data-gw-fixed]', target: '[data-gw-part=index-target]', truncate: '[data-gw-truncate]' };
const r1 = n => Math.round(n * 10) / 10;

// IR-1 in Chrome: the list's and its rows' computed roles (CDP), plus the explicit role a marker-less list needs for
// WebKit. In Firefox and WebKit, only the explicit role (Playwright can't read their own trees).
export async function checkSemantics(page, m, { cdp } = {}) {
  const lists = await page.evaluate(m => [...document.querySelectorAll(m.list)].map((ul, i) => { ul.dataset.irProbe = i; return { i, tag: ul.tagName.toLowerCase(), role: ul.getAttribute('role'), listStyle: getComputedStyle(ul).listStyleType, rows: ul.querySelectorAll(m.row).length }; }), m);
  if (!lists.length) return { 'IR-1': ['fail', 'no list found'] };
  const bad = [], seen = [];
  for (const l of lists) {
    let axList = null, axItems = null;
    if (cdp) {
      const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
      const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: `[data-ir-probe="${l.i}"]` });
      const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
      axList = nodes[0]?.role?.value;
      const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId, selector: ':scope > *' });
      axItems = 0; for (const id of nodeIds) { const r = await cdp.send('Accessibility.getPartialAXTree', { nodeId: id, fetchRelatives: false }); if (r.nodes[0]?.role?.value === 'listitem') axItems++; }
    }
    const explicitOk = l.listStyle !== 'none' || l.role === 'list' || (l.tag !== 'ul' && l.tag !== 'ol');
    seen.push(`list ${l.i}: ${l.tag}${l.role ? `[role=${l.role}]` : ''}, ${l.rows} rows${cdp ? `, Chrome reads ${axList} of ${axItems} listitem(s)` : ''}`);
    if (cdp && (axList !== 'list' || axItems !== l.rows)) bad.push(`list ${l.i}: Chrome reads ${axList} with ${axItems} listitem(s) for ${l.rows} rows`);
    if (!explicitOk) bad.push(`list ${l.i}: a <${l.tag}> with list-style none and no role="list" (WebKit drops its list role)`);
  }
  return { 'IR-1': [bad.length ? 'fail' : 'pass', bad.length ? bad.join('; ') : seen.join('; ')] };
}

// IR-2: a top rule at least as heavy as the hairlines, a hairline under every row across the full width, and no other
// lines between cells (borders on the row's cells, m.cell or its element children, and the row's side/top borders).
// Borders inside a cell are content (a framed cover image), not lines between cells.
export async function checkRules(page, m) {
  const r = await page.evaluate(m => {
    const w = (cs, side) => cs[`border${side}Style`] === 'none' || cs[`border${side}Style`] === 'hidden' ? 0 : parseFloat(cs[`border${side}Width`]);
    return [...document.querySelectorAll(m.list)].map((ul, i) => {
      const lc = getComputedStyle(ul), top = w(lc, 'Top'), lr = ul.getBoundingClientRect();
      const rows = [...ul.querySelectorAll(m.row)], bad = [];
      let hair = Infinity;
      rows.forEach((row, j) => {
        const cs = getComputedStyle(row), rr = row.getBoundingClientRect(), b = w(cs, 'Bottom');
        if (!b) bad.push(`row ${j} has no hairline under it`); else hair = Math.min(hair, b);
        if (w(cs, 'Top') || w(cs, 'Left') || w(cs, 'Right')) bad.push(`row ${j} has a border besides its hairline`);
        if (Math.abs(rr.left - lr.left - parseFloat(lc.borderLeftWidth || 0)) > 0.5 || Math.abs(rr.width - ul.clientWidth) > 0.5) bad.push(`row ${j} is ${Math.round(rr.width)} px wide in a ${ul.clientWidth} px list`);
        // lines between cells are borders on the cells themselves: what a cell holds (a framed cover, a badge, a button)
        // is content, not a rule, and replaced elements and controls are skipped even as direct children
        for (const c of row.querySelectorAll(m.cell || ':scope > *')) { const cc = getComputedStyle(c); if (c.matches('img, picture, video, canvas, svg, iframe, object, embed, button, a, input, select, textarea, [role=button]')) continue; if (['Top', 'Right', 'Bottom', 'Left'].some(s => w(cc, s))) { bad.push(`row ${j}: a cell (${c.tagName.toLowerCase()}) draws a border`); break; } }
      });
      if (!top) bad.unshift('no rule above the first row');
      else if (hair !== Infinity && top < hair) bad.unshift(`top rule ${top} px is lighter than the ${hair} px hairlines`);
      return { i, top, hair: hair === Infinity ? 0 : hair, rows: rows.length, bad };
    });
  }, m);
  const bad = r.flatMap(l => l.bad.slice(0, 3).map(b => `list ${l.i}: ${b}`));
  return { 'IR-2': [bad.length ? 'fail' : 'pass', bad.length ? bad.join('; ') : r.map(l => `list ${l.i}: top rule ${l.top} px, hairline ${l.hair} px under all ${l.rows} rows, no other lines`).join('; ')] };
}

// IR-3: the identifying cell's left and right edges are the same in every row (±0.5 px).
export async function checkFixed(page, m) {
  const r = await page.evaluate(m => [...document.querySelectorAll(m.list)].map((ul, i) => {
    const cells = [...ul.querySelectorAll(m.row)].map(row => row.querySelector(m.fixed)).filter(Boolean).map(c => c.getBoundingClientRect());
    if (cells.length < 2) return { i, n: cells.length };
    const span = k => Math.max(...cells.map(c => c[k])) - Math.min(...cells.map(c => c[k]));
    return { i, n: cells.length, dl: span('left'), dr: span('right'), w: cells[0].width };
  }), m);
  const graded = r.filter(l => l.n >= 2);
  if (!graded.length) return { 'IR-3': ['n/a', 'no list with an identifying cell in two or more rows'] };
  const bad = graded.filter(l => l.dl > 0.5 || l.dr > 0.5);
  return { 'IR-3': [bad.length ? 'fail' : 'pass', graded.map(l => `list ${l.i}: ${l.n} identifying cells, left edges within ${r1(l.dl)} px, right edges within ${r1(l.dr)} px (${r1(l.w)} px wide)`).join('; ')] };
}

// IR-4: on each row with a target, presses at the identifying cell, the middle, the far end, and the row's padding reach
// the target; another control keeps its own press; the row has one Tab stop per control; hovering the row's start
// changes the whole row's ground. Works in any engine.
export async function checkTarget(page, m, { maxRows = 6 } = {}) {
  const lists = await page.evaluate(m => [...document.querySelectorAll(m.list)].map(ul => [...ul.querySelectorAll(m.row)].filter(r => r.querySelector(m.target)).length), m);
  const total = lists.reduce((a, b) => a + b, 0);
  if (!total) return { 'IR-4': ['n/a', 'no row has a target'] };
  const bad = [], ok = [];
  for (let li = 0; li < lists.length; li++) for (let j = 0; j < Math.min(lists[li], maxRows); j++) {
    const probe = await page.evaluate(({ m, li, j }) => {
      const row = [...[...document.querySelectorAll(m.list)][li].querySelectorAll(m.row)].filter(r => r.querySelector(m.target))[j];
      row.scrollIntoView({ block: 'center', inline: 'nearest' });
      const t = row.querySelector(m.target), rr = row.getBoundingClientRect(), y = rr.top + rr.height / 2;
      const fx = row.querySelector(m.fixed)?.getBoundingClientRect();
      const others = [...row.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')].filter(e => e !== t && !t.contains(e));
      const pts = { start: [fx ? fx.left + Math.min(8, fx.width / 2) : rr.left + 12, y], padding: [rr.left + 1.5, rr.top + 2], middle: [rr.left + rr.width * 0.6, y], end: [rr.right - 18, y] };   // 18 px in: clear of an overlay scrollbar a scroll box shows while it scrolls
      const hit = {};
      for (const [k, [x, yy]] of Object.entries(pts)) { const e = document.elementFromPoint(x, yy); hit[k] = !e ? 'nothing' : e === t || t.contains(e) ? 'target' : others.some(o => o === e || o.contains(e)) ? 'other control' : `${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''}`; }
      const own = others.map(o => { const b = o.getBoundingClientRect(); const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return e === o || o.contains(e); });
      const tabbables = [...row.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]')].filter(e => e.tabIndex >= 0 && !e.disabled).length + (row.tabIndex >= 0 ? 1 : 0);
      return { hit, own, others: others.length, tabbables, start: pts.start };
    }, { m, li, j });
    // hover: the row's ground with the pointer at its start, against the pointer away
    const bg = () => page.evaluate(({ m, li, j }) => getComputedStyle([...[...document.querySelectorAll(m.list)][li].querySelectorAll(m.row)].filter(r => r.querySelector(m.target))[j]).backgroundColor, { m, li, j });
    await page.mouse.move(1, 1); await page.waitForTimeout(260); const rest = await bg();
    await page.mouse.move(probe.start[0], probe.start[1]); await page.waitForTimeout(260); const hov = await bg();
    await page.mouse.move(1, 1);
    const where = `list ${li} row ${j}`;
    const missed = Object.entries(probe.hit).filter(([, v]) => v !== 'target');
    if (missed.length) bad.push(`${where}: a press at ${missed.map(([k, v]) => `the ${k} lands on ${v}`).join(', ')}`);
    if (probe.own.some(x => !x)) bad.push(`${where}: another control in the row doesn't get its own press`);
    if (probe.tabbables !== 1 + probe.others) bad.push(`${where}: ${probe.tabbables} Tab stops for ${1 + probe.others} control(s)`);
    if (rest === hov) bad.push(`${where}: hovering the row's start leaves its ground at ${rest}`);
    if (!missed.length) ok.push(`${where}${probe.others ? ` (+${probe.others} control)` : ''}: hover ${rest} → ${hov}`);
  }
  return { 'IR-4': [bad.length ? 'fail' : 'pass', bad.length ? bad.slice(0, 4).join('; ') : `${ok.length} rows with a target: presses at the identifying cell, padding, middle, and end reach it; ${ok.slice(0, 2).join('; ')}`] };
}

// IR-5 (and IR-9's text rule): any element in a row whose text overflows its box must sit in (or be) a cell marked to
// truncate, or be cut by a line clamp, and that cell (or the element) must hold the full text in a title (the same words
// in the same order; symbols and punctuation between them may differ), or be an <abbr> with a title.
export async function checkClipping(page, m) {
  const r = await page.evaluate(m => {
    const norm = s => (s || '').replace(/\s+/g, ' ').trim();
    const out = { clipped: 0, bad: [] };
    for (const ul of document.querySelectorAll(m.list)) for (const row of ul.querySelectorAll(m.row)) for (const el of [row, ...row.querySelectorAll('*')]) {
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      // cut sideways (an ellipsis on one line), or cut below by a line clamp: -webkit-line-clamp hides whole lines,
      // which scrollWidth never shows, so a clamped box is cut when its content runs more than half a line past its
      // height (a smaller overrun is a descender, not a hidden line). The clamp is itself the mark to truncate
      const sideways = el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && cs.overflowX !== 'visible';
      const clamp = cs.webkitLineClamp && cs.webkitLineClamp !== 'none' && cs.overflowY !== 'visible';
      const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2 || 16;
      const below = clamp && el.clientHeight > 0 && el.scrollHeight > el.clientHeight + line / 2;
      if (!sideways && !below) continue;
      out.clipped++;
      const cell = el.closest(m.truncate) || (el.matches(m.truncate) ? el : null) || (below ? el : null);
      const text = norm(el.textContent);
      // the title must hold the visible words in order; symbols and punctuation between them don't count (a title
      // "Author: Old → New" holds the visible "Author: Old New"). textContent glues neighbouring elements ("OldNew"),
      // so the text nodes joined with spaces are tried too. Visible text with no words is compared as it is
      const words = t => (t || '').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
      const spaced = (() => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const parts = []; while (w.nextNode()) parts.push(w.currentNode.nodeValue); return parts.join(' '); })();
      const holds = (t, v) => { const tw = words(t), vw = words(v); if (!vw.length) return norm(t).includes(norm(v)); const a = ` ${tw.join(' ')} `; return a.includes(` ${vw.join(' ')} `); };
      const titled = [el, cell, el.closest('[title]')].filter(Boolean).some(x => { const t = norm(x.getAttribute('title')); return t && (t === text || t.includes(text) || x.tagName === 'ABBR' || holds(t, text) || holds(t, spaced)); });
      if (!cell || !row.contains(cell)) out.bad.push(`"${text.slice(0, 40)}" is cut off in a ${el.tagName.toLowerCase()} not marked to truncate`);
      else if (!titled) out.bad.push(`"${text.slice(0, 40)}" is truncated with no title holding its full text`);
    }
    return out;
  }, m);
  return { 'IR-5': [r.bad.length ? 'fail' : 'pass', r.bad.length ? r.bad.slice(0, 4).join('; ') + (r.bad.length > 4 ? ` (+${r.bad.length - 4} more)` : '') : `${r.clipped} truncated box(es), each marked and titled with its full text`] };
}

// IR-6: each row's target, focused from the keyboard, draws a ring (a ::after border or inset shadow over the row, or
// the target's own outline), and no ancestor that clips (overflow other than visible, or the viewport) cuts any side.
export async function checkRing(page, m, { maxRows = 8, id = 'IR-6' } = {}) {
  const n = await page.evaluate(m => [...document.querySelectorAll(m.list)].flatMap(ul => [...ul.querySelectorAll(m.row)].filter(r => r.querySelector(m.target))).length, m);
  if (!n) return { [id]: ['n/a', 'no row has a target'] };
  const bad = [], seen = [];
  await page.locator('body').click({ position: { x: 1, y: 1 } }).catch(() => {});
  for (let k = 0; k < Math.min(n, maxRows); k++) {
    // focus from the keyboard: a key press sets keyboard modality, then the target is focused (Tab from the control
    // before it isn't portable: Firefox puts a scroll box in the Tab order, and WebKit skips buttons and links by default)
    await page.keyboard.press('Shift');
    await page.evaluate(({ m, k }) => {
      const t = [...document.querySelectorAll(m.list)].flatMap(ul => [...ul.querySelectorAll(m.row)].filter(r => r.querySelector(m.target))).map(r => r.querySelector(m.target))[k];
      t.scrollIntoView({ block: 'center' }); t.focus({ preventScroll: true }); window.__irWant = t;
    }, { m, k });
    await page.waitForTimeout(60);
    const r = await page.evaluate(({ m }) => {
      const t = window.__irWant; if (document.activeElement !== t) return { miss: `focus went to ${document.activeElement?.tagName.toLowerCase()}` };
      if (!t.matches(':focus-visible')) return { miss: 'focused, but not :focus-visible' };
      const row = t.closest(m.row.replace(':scope > ', '')) || t.parentElement;
      t.scrollIntoView({ block: 'nearest', inline: 'nearest' }); row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const a = getComputedStyle(t, '::after'), cs = getComputedStyle(t);
      const bw = ['Top', 'Right', 'Bottom', 'Left'].map(s => a.borderTopStyle !== 'none' && a.content !== 'none' ? parseFloat(a[`border${s}Width`]) : 0);
      const inset = a.content !== 'none' && /inset/.test(a.boxShadow) && a.boxShadow !== 'none';
      let ring = null, how = '', from = t;
      if (a.content !== 'none' && a.position === 'absolute' && (bw.some(Boolean) || inset)) {
        // the ::after's box: its containing block is the nearest positioned ancestor
        let cb = t.parentElement; while (cb && getComputedStyle(cb).position === 'static') cb = cb.parentElement;
        const c = cb.getBoundingClientRect(), cc = getComputedStyle(cb);
        ring = { left: c.left + parseFloat(cc.borderLeftWidth), top: c.top + parseFloat(cc.borderTopWidth), right: c.right - parseFloat(cc.borderRightWidth), bottom: c.bottom - parseFloat(cc.borderBottomWidth) };
        how = `an inset frame over the row (${bw.some(Boolean) ? `border ${Math.max(...bw)} px` : 'inset shadow'})`; from = cb;
      } else if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) {
        const b = t.getBoundingClientRect(), o = parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset || 0);
        ring = { left: b.left - o, top: b.top - o, right: b.right + o, bottom: b.bottom + o }; how = `the target's outline (${cs.outlineWidth})`;
      } else if (cs.boxShadow !== 'none') {
        const b = t.getBoundingClientRect(); ring = { left: b.left, top: b.top, right: b.right, bottom: b.bottom }; how = 'the target\'s shadow';
      }
      if (!ring) return { none: true };
      // every clipping ancestor of the ring's box, and the viewport
      const cut = [];
      for (let e = from.parentElement; e; e = e.parentElement) {
        const s = getComputedStyle(e); if (s.overflowX === 'visible' && s.overflowY === 'visible' && s.contain === 'none' && s.clipPath === 'none') continue;
        if (e === document.documentElement || e === document.body) continue;
        const b = e.getBoundingClientRect();
        const clip = { left: b.left + e.clientLeft, top: b.top + e.clientTop, right: b.left + e.clientLeft + e.clientWidth, bottom: b.top + e.clientTop + e.clientHeight };
        const sides = ['left', 'top'].filter(k => ring[k] < clip[k] - 0.5).concat(['right', 'bottom'].filter(k => ring[k] > clip[k] + 0.5));
        if (sides.length) cut.push(`${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} cuts its ${sides.join(', ')}`);
      }
      const vs = ['left', 'top'].filter(k => ring[k] < -0.5).concat(ring.right > innerWidth + 0.5 ? ['right'] : []).concat(ring.bottom > innerHeight + 0.5 ? ['bottom'] : []);
      if (vs.length) cut.push(`the viewport cuts its ${vs.join(', ')}`);
      return { how, cut };
    }, { m });
    const where = `target ${k}`;
    if (r.miss) bad.push(`${where}: ${r.miss}`);
    else if (r.none) bad.push(`${where}: no focus ring drawn`);
    else if (r.cut.length) bad.push(`${where} (${r.how}): ${r.cut.join('; ')}`);
    else seen.push(r.how);
  }
  return { [id]: [bad.length ? 'fail' : 'pass', bad.length ? bad.slice(0, 3).join('; ') : `${seen.length} targets focused from the keyboard, each ringed by ${[...new Set(seen)].join(' / ')}, nothing clips it`] };
}

// IR-7: in forced colours (the page is opened with forcedColors: 'active'), the rules and the focus ring are borders or
// outlines that are still drawn.
export async function checkForced(page, m) {
  const rules = await checkRules(page, m);
  const ring = await checkRing(page, m, { maxRows: 3, id: 'ring' });
  const fc = await page.evaluate(() => matchMedia('(forced-colors: active)').matches);
  const bad = [];
  if (!fc) bad.push('forced colours not active');
  if (rules['IR-2'][0] === 'fail' && /no rule|no hairline/.test(rules['IR-2'][1])) bad.push(rules['IR-2'][1]);
  // a ring that is drawn but cut is IR-6's failure, not this one: here it only has to survive forced colours
  if (ring.ring[0] === 'fail' && /no focus ring drawn/.test(ring.ring[1])) bad.push(`ring: ${ring.ring[1]}`);
  return { 'IR-7': [bad.length ? 'fail' : 'pass', bad.length ? bad.join('; ') : `forced colours: ${rules['IR-2'][1].split(';')[0]}; ring: ${ring.ring[0] === 'n/a' ? 'no targets' : ring.ring[1]}`] };
}

// IR-8: animations on a row with a target as the pointer comes on, with and without reduced motion.
export async function measureMotion(page, m) {
  const pt = await page.evaluate(m => { const row = [...document.querySelectorAll(m.list)].flatMap(ul => [...ul.querySelectorAll(m.row)]).find(r => r.querySelector(m.target)); if (!row) return null; row.scrollIntoView({ block: 'center' }); row.dataset.irMotion = '1'; const b = row.getBoundingClientRect(); return [b.left + 6, b.top + b.height / 2]; }, m);
  if (!pt) return null;
  await page.mouse.move(1, 1); await page.waitForTimeout(300);
  await page.mouse.move(pt[0], pt[1]); await page.waitForTimeout(16);
  return page.evaluate(() => { const row = document.querySelector('[data-ir-motion]'); return { n: row.getAnimations({ subtree: false }).length, duration: getComputedStyle(row).transitionDuration }; });
}
export function summarizeMotion(normal, reduced) {
  if (!normal || !reduced) return { 'IR-8': ['n/a', 'no row has a target, so no row changes on hover'] };
  return { 'IR-8': [reduced.n ? 'fail' : 'pass', `hover: ${normal.n} animation(s) (transition ${normal.duration}); under reduced motion ${reduced.n} (transition ${reduced.duration})`] };
}

// IR-9: the page is opened wide, the identifying cells are measured, then the viewport goes to 360 px: no sideways
// scroll of the page, and each identifying cell keeps the width it had (flex doesn't squeeze it). Text that truncates
// or wraps is IR-5, which the runner also runs at 360 px.
export async function checkNarrow(page, m, { width = 360 } = {}) {
  // a list marked data-gw-release lets its identifying column take its natural width on narrow screens (the product
  // chooses where): its cells are reported, not held to their wide width. data-gw-release="narrow" keeps the column
  // fixed but lets it be narrower there: its cells must still share one width, row to row
  const widths = () => page.evaluate(m => [...document.querySelectorAll(m.list)].flatMap((ul, li) => [...ul.querySelectorAll(m.row)].map(row => row.querySelector(m.fixed)).filter(Boolean).map(c => { const r = c.closest('[data-gw-release]'); return [c.textContent.trim().slice(0, 20), c.getBoundingClientRect().width, r ? (r.getAttribute('data-gw-release') === 'narrow' ? 'narrow' : 'natural') : '', li]; })), m);
  const wide = await widths();
  const vp = page.viewportSize(); await page.setViewportSize({ width, height: vp.height }); await page.waitForTimeout(200);
  const narrow = await widths();
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth }));
  const squeezed = narrow.map((c, i) => [...c, i]).filter(([, w, rel, , i]) => !rel && wide[i] && w < wide[i][1] - 0.5).map(([t, w, , , i]) => `"${t}" ${Math.round(wide[i][1])} → ${Math.round(w)} px`);
  const natural = narrow.filter(c => c[2] === 'natural').length;
  const narrowed = narrow.filter(c => c[2] === 'narrow');
  const drift = [], lists = new Map();
  for (const c of narrowed) { if (!lists.has(c[3])) lists.set(c[3], []); lists.get(c[3]).push(c); }
  for (const cs of lists.values()) { const w0 = cs[0][1]; for (const c of cs) if (Math.abs(c[1] - w0) > 0.5) drift.push(`"${c[0]}" ${Math.round(c[1])} px against "${cs[0][0]}" ${Math.round(w0)} px`); }
  const bad = [];
  if (r.sw > r.w + 0.5) bad.push(`the page scrolls sideways (${r.sw} px wide in ${r.w})`);
  if (squeezed.length) bad.push(`identifying cells squeezed: ${squeezed.slice(0, 3).join(', ')}`);
  if (drift.length) bad.push(`identifying cells in a list marked data-gw-release="narrow" differ in width: ${drift.slice(0, 3).join(', ')}`);
  const kept = narrow.length - natural - narrowed.length;
  const narrowNote = narrowed.length ? `; ${narrowed.length} in lists marked data-gw-release="narrow" share one width per list (${[...lists.values()].map(cs => `${Math.round(wide[narrow.indexOf(cs[0])]?.[1] ?? 0)} → ${Math.round(cs[0][1])} px`).join(', ')})` : '';
  return { 'IR-9': [bad.length ? 'fail' : 'pass', bad.length ? bad.join('; ') : `${r.w} px: no sideways scroll; ${kept} identifying cells keep their width${natural ? `; ${natural} in lists marked data-gw-release take their natural width` : ''}${narrowNote}`] };
}
