// Choice control checks (contract/choice.md, CH-1..8, plus IE-10), on the fixture pages' `.choices` section
// (fixtures/components/fixture.js and its React and Svelte twins). Called by scripts/conformance-components.mjs for
// each page; returns rows as [component, instance, { id: [result, note] }]. Driven by keyboard and pointer, read back
// from each input's state and from what is drawn: the tick, dot, or thumb (::before) and the chosen segment's ground.
// Works in the shadow page too: Playwright's locators pierce open roots, and the in-page helper looks in the host's.
import { ringSweep, summarizeRings } from './conform.mjs';

const HELPERS = () => {
  const root = () => document.querySelector('fixture-host')?.shadowRoot || document;
  const el = id => root().getElementById(id);
  const rgb = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const contrast = (a, b) => { if (!a || !b) return 0; const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return +((x + 0.05) / (y + 0.05)).toFixed(2); };
  // the first opaque ground behind an element
  const ground = e => { for (let n = e.parentElement || e.getRootNode().host; n; n = n.parentElement || n.getRootNode().host) { const c = rgb(getComputedStyle(n).backgroundColor); if (c && c.a > 0.5) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
  const name = i => (i.getAttribute('aria-label') || [...(i.labels || [])].map(l => (l.querySelector('[data-gw-part=choice-label]') || l).textContent).join(' ')).trim();
  window.__chq = id => {
    const i = el(id); if (!i) return null;
    const cs = getComputedStyle(i), b = getComputedStyle(i, '::before'), r = i.getBoundingClientRect(), lab = i.labels?.[0], lr = (lab || i).getBoundingClientRect();
    const g = ground(i), edge = rgb(cs.borderTopColor), fill = rgb(cs.backgroundColor);
    const desc = i.getAttribute('aria-describedby'), dEl = desc && root().getElementById(desc);
    return {
      id, type: i.type, role: i.getAttribute('role'), checked: i.checked, mixed: !!i.indeterminate, disabled: i.disabled, name: name(i), desc: dEl ? dEl.textContent.trim() : desc ? 'MISSING' : '',
      app: cs.appearance, mark: { op: +b.opacity, display: b.display, left: parseFloat(b.borderLeftWidth) || 0, bottom: parseFloat(b.borderBottomWidth) || 0, bg: b.backgroundColor, x: b.insetInlineStart },
      thumbX: (() => { const s = getComputedStyle(i, '::before'); return i.dataset.gwPart === 'switch' ? Math.round(parseFloat(s.left)) : null; })(),
      w: Math.round(r.width), h: Math.round(r.height), target: [Math.round(lr.width), Math.round(lr.height)], center: [lr.left + lr.width / 2, lr.top + lr.height / 2],
      edgeC: Math.max(contrast(edge, g), contrast(fill, g)), outline: `${cs.outlineStyle} ${cs.outlineWidth}`, focusVisible: i.matches(':focus-visible'),
      focused: (i.getRootNode().activeElement || document.activeElement) === i,
    };
  };
  window.__chSeg = id => {
    const g = el(id), segs = [...g.querySelectorAll('[data-gw-part=segment]')], bar = rgb(getComputedStyle(g).backgroundColor);
    return {
      role: g.getAttribute('role'), name: g.getAttribute('aria-label') || '', n: segs.length,
      segs: segs.map(s => { const i = s.querySelector('input'), c = getComputedStyle(s), r = s.getBoundingClientRect(); return { v: i.value, checked: i.checked, disabled: i.disabled, bg: c.backgroundColor, weight: +c.fontWeight, fill: contrast(rgb(c.backgroundColor)?.a > 0.5 ? rgb(c.backgroundColor) : bar, bar), wh: [Math.round(r.width), Math.round(r.height)], focus: (i.getRootNode().activeElement || document.activeElement) === i, outline: `${getComputedStyle(i).outlineStyle} ${getComputedStyle(i).outlineWidth}`, covers: (() => { const ir = i.getBoundingClientRect(); return Math.abs(ir.width - r.width) < 1 && Math.abs(ir.height - r.height) < 1; })() }; }),
    };
  };
  window.__chActive = () => { const a = root().activeElement || document.activeElement; return a ? a.id || (a.name ? `${a.name}=${a.value}` : a.tagName) : 'none'; };
  // WCAG 2.5.8: a target under 24×24 passes if a 24 px circle on its centre touches no other target
  window.__chRoom = id => {
    const i = el(id), t = (i.labels?.[0] || i).getBoundingClientRect(), cx = t.left + t.width / 2, cy = t.top + t.height / 2;
    if (t.width >= 24 && t.height >= 24) return { ok: true, why: `${Math.round(t.width)}×${Math.round(t.height)}` };
    const others = [...root().querySelectorAll('.choices label, .choices button')].filter(o => o !== i.labels?.[0]).map(o => o.getBoundingClientRect());
    const hit = others.find(o => { const dx = Math.max(o.left - cx, 0, cx - o.right), dy = Math.max(o.top - cy, 0, cy - o.bottom); return Math.hypot(dx, dy) < 12; });
    return { ok: !hit, why: `${Math.round(t.width)}×${Math.round(t.height)}, ${hit ? 'another target within 12 px of its centre' : 'no other target within 12 px of its centre'}` };
  };
};

const P = ok => ok ? 'pass' : 'fail';
const j = x => JSON.stringify(x);
const IDS = ['ch-foil', 'ch-all', 'ch-mail', 'ch-off', 'sw-owned', 'sw-compact', 'rd-nm', 'rd-lp', 'rd-mp'];

export async function checkChoices(page, { touchPage } = {}) {
  const rows = [], rec = (instance, res) => rows.push(['choice', instance, res]);
  await page.evaluate(HELPERS);
  const q = id => page.evaluate(id => window.__chq(id), id);
  const seg = id => page.evaluate(id => window.__chSeg(id), id);
  const act = () => page.evaluate(() => window.__chActive());
  const key = async k => { await page.keyboard.press(k); await page.waitForTimeout(60); };
  await page.locator('#seg-view').scrollIntoViewIfNeeded(); await page.mouse.move(1, 1);

  // ---- CH-1 and CH-4: names, roles, and what is drawn for each state ------------------------------------------------
  const all0 = {}; for (const id of IDS) all0[id] = await q(id);
  const s0 = await seg('seg-view'), side0 = await seg('seg-side');
  // the label wraps the description too, so the name must come from the label text alone, not all of the label
  // (Playwright's accessible-name computation, not the helper's: the helper reads the label text and can't see this)
  const mailDesc = all0['ch-mail'].desc || '';
  const mailExact = await page.getByRole('checkbox', { name: 'Email me price drops', exact: true }).count();
  const named = IDS.every(id => all0[id].name) && mailDesc && mailDesc !== 'MISSING' && mailExact === 1 && all0['sw-owned'].role === 'switch' && all0['sw-compact'].role === 'switch' && s0.role === 'radiogroup' && s0.name && side0.name;
  rec('choice controls', { 'CH-1': [P(named), `names: ${IDS.map(id => `${id} "${all0[id].name}"`).join(', ')}; #ch-mail named exactly "Email me price drops" (${mailExact} match) and described by "${all0['ch-mail'].desc}"; switches role ${all0['sw-owned'].role}/${all0['sw-compact'].role}; segmented ${s0.role} "${s0.name}" and "${side0.name}"`] });
  // the mark shows exactly when the input is on (or mixed); the dash is a bottom border only; the switch's thumb is at the end when on
  const markOk = id => { const c = all0[id]; if (c.type === 'radio') return (c.mark.op > 0.5) === c.checked; return c.mixed ? c.mark.op > 0.5 && c.mark.left === 0 && c.mark.bottom > 0 : (c.mark.op > 0.5) === c.checked && (!c.checked || c.mark.left > 0); };
  const boxes = ['ch-foil', 'ch-all', 'ch-mail', 'ch-off', 'rd-nm', 'rd-lp', 'rd-mp'];
  const sw = all0['sw-owned'], swOff = all0['sw-compact'];
  const thumbOk = sw.checked && sw.thumbX > sw.w / 2 && !swOff.checked && swOff.thumbX < swOff.w / 2;
  const chosen = s0.segs.find(s => s.checked), others = s0.segs.filter(s => !s.checked && !s.disabled);
  const segOk = chosen && others.every(o => chosen.fill >= 3 || Math.abs(chosen.weight - o.weight) >= 100 || o.bg !== chosen.bg && chosen.fill >= 3);
  const segNote = chosen ? `chosen "${chosen.v}" ground ${chosen.fill}:1 against the bar, weight ${chosen.weight} vs ${others.map(o => o.weight).join('/')}` : 'nothing chosen';
  const edges = boxes.concat(['sw-owned', 'sw-compact']).filter(id => !all0[id].disabled).map(id => [id, all0[id].edgeC]);
  rec('choice controls', { 'CH-4': [P(boxes.every(markOk) && thumbOk && segOk && edges.every(([, c]) => c >= 3)), `marks match state: ${boxes.map(id => `${id} ${all0[id].mixed ? 'mixed' : all0[id].checked ? 'on' : 'off'}→${markOk(id) ? 'ok' : 'WRONG'}`).join(', ')}; switch thumb ${sw.thumbX}/${sw.w} on, ${swOff.thumbX}/${swOff.w} off; ${segNote}; edge contrast ${edges.map(([id, c]) => `${id} ${c}`).join(', ')}`] });

  // ---- CH-2: keyboard ----------------------------------------------------------------------------------------------
  await page.locator('#ch-foil').focus(); await key('Space'); const k1 = await q('ch-foil'); await key('Space'); const k2 = await q('ch-foil');
  await page.locator('#sw-compact').focus(); await key('Space'); const k3 = await q('sw-compact'); await key('Space');
  await page.locator('#rd-lp').focus(); await key('ArrowDown'); const k4 = await q('rd-mp'); const k4a = await act();
  await key('Tab'); const tab1 = await act(); await key('ArrowRight'); const sv1 = await seg('seg-view'); await key('ArrowRight'); const sv2 = await seg('seg-view'); const tab1b = await act();
  await key('Tab'); const tab2 = await act();
  await key('ArrowLeft'); await page.locator('#rd-lp').check(); // put things back
  const v1 = sv1.segs.find(s => s.checked)?.v, v2 = sv2.segs.find(s => s.checked)?.v;
  const offSkipped = !(await page.evaluate(() => { const r = document.querySelector('fixture-host')?.shadowRoot || document; return [...r.querySelectorAll('.choices input:disabled')].some(i => i === (r.activeElement || document.activeElement)); }));
  rec('choice controls', { 'CH-2': [P(!k1.checked && k2.checked && k3.checked && k4.checked && k4a === 'rd-mp' && tab1 === 'view=cards' && v1 === 'list' && v2 === 'table' && tab1b === 'view=table' && tab2 === 'side=back' && offSkipped), `Space on #ch-foil → ${k1.checked}, again → ${k2.checked}; Space on #sw-compact → ${k3.checked}; ArrowDown from #rd-lp → #rd-mp checked ${k4.checked}, focus ${k4a}; Tab → ${tab1} (one stop, on the chosen segment); ArrowRight → ${v1}, again → ${v2} (Grid is disabled and skipped), focus ${tab1b}; Tab → ${tab2}`] });
  await page.locator('#seg-view input[value=cards]').check();

  // ---- CH-3 and CH-6: pointer on the label text, a disabled label, target size, and no ring after a press -------------
  await page.locator('#ch-mail').evaluate(i => { i.checked = false; });
  await page.locator('#ch-mail').locator('xpath=..').locator('[data-gw-part=choice-label]').click(); const p1 = await q('ch-mail');
  await page.locator('#ch-off').locator('xpath=..').locator('[data-gw-part=choice-label]').click({ force: true }); const p2 = await q('ch-off');
  await page.locator('#seg-view label', { hasText: 'List' }).click(); const p3 = await seg('seg-view');
  const pressRing = p1.focusVisible || p1.outline.startsWith('solid');
  const rooms = []; for (const id of IDS) rooms.push([id, await page.evaluate(id => window.__chRoom(id), id)]);
  const segTargets = p3.segs.map(s => s.wh), segCover = p3.segs.every(s => s.covers);
  rec('choice controls', { 'CH-3': [P(p1.checked && p2.checked && p2.disabled && p3.segs.find(s => s.v === 'list').checked && rooms.every(([, r]) => r.ok) && segTargets.every(([w, h]) => w >= 24 && h >= 24) && segCover), `a press on "Email me price drops" text → ${p1.checked}; on the disabled label → still ${p2.checked}; on "List" → ${p3.segs.find(s => s.checked)?.v} (input covers its segment: ${segCover}); targets: ${rooms.map(([id, r]) => `${id} ${r.why}`).join('; ')}; segments ${segTargets.map(x => x.join('×')).join(', ')}`] });
  await page.locator('#seg-view input[value=cards]').check();
  // keyboard focus shows the ring on the input itself; a press showed none (above)
  await page.locator('#ch-foil').focus(); await key('Shift+Tab'); await key('Tab'); const f1 = await q('ch-foil');
  await page.locator('#sw-owned').focus(); await key('Shift+Tab'); await key('Tab'); const f2 = await q('sw-owned');
  await page.locator('#rd-lp').focus(); await key('Shift+Tab'); await key('Tab'); const f3 = await q('rd-lp');
  await page.locator('#seg-view input[value=cards]').focus(); await key('ArrowRight'); const f4 = await seg('seg-view'); await key('ArrowLeft');
  const fseg = f4.segs.find(s => s.focus);
  const rings = await ringSweep(page, '.choices');
  rec('choice controls', {
    'CH-6': [P([f1, f2, f3].every(f => f.focusVisible && f.outline.startsWith('solid')) && fseg && fseg.outline.startsWith('solid') && !pressRing), `from the keyboard: #ch-foil ${f1.outline}, #sw-owned ${f2.outline}, #rd-lp ${f3.outline}, segment "${fseg?.v}" ${fseg?.outline}; after a press on the label: ${pressRing ? 'RING SHOWN' : 'no ring'}`],
    'IE-10': summarizeRings(rings, 'choice controls: every control in .choices'),
  });

  // ---- CH-5: mixed, and a press the product ignores while busy ------------------------------------------------------
  const allLog = () => page.evaluate(() => (window.__gwChAll || []).slice());
  const m0 = await q('ch-all');
  await page.evaluate(() => { window.__gwChBusy = true; }); await page.locator('#ch-all').click(); await page.waitForTimeout(120); const m1 = await q('ch-all');
  await page.evaluate(() => { window.__gwChBusy = false; }); await page.locator('#ch-all').click(); await page.waitForTimeout(120); const m2 = await q('ch-all');
  await page.locator('#ch-all').click(); await page.waitForTimeout(120); const m3 = await q('ch-all');
  const ok5 = m0.mixed && m0.mark.left === 0 && m1.mixed && !m1.checked && m1.mark.left === 0 && m1.mark.op > 0.5 && !m2.mixed && m2.checked && m2.mark.left > 0 && !m3.mixed && !m3.checked && m3.mark.op < 0.5;
  rec('choice controls', { 'CH-5': [P(ok5), `mixed at rest: ${m0.mixed}, dash ${m0.mark.left === 0 && m0.mark.bottom > 0}; a press while busy → mixed ${m1.mixed}, checked ${m1.checked}, ${m1.mark.left === 0 ? 'dash' : 'TICK'}; then → checked ${m2.checked} (tick ${m2.mark.left > 0}); then → checked ${m3.checked}; product log ${j(await allLog())}`] });

  // ---- CH-7: forced colours --------------------------------------------------------------------------------------
  await page.emulateMedia({ forcedColors: 'active' });
  const fc = {}; for (const id of ['ch-foil', 'sw-owned', 'rd-lp']) fc[id] = await q(id); const fs = await seg('seg-view');
  await page.emulateMedia({ forcedColors: 'none' });
  const fchosen = fs.segs.find(s => s.checked), fother = fs.segs.find(s => !s.checked && !s.disabled);
  const ok7 = Object.values(fc).every(c => c.app !== 'none' && c.mark.display === 'none') && fchosen && fother && fchosen.bg !== fother.bg && fchosen.fill >= 3;
  rec('choice controls', { 'CH-7': [P(ok7), `forced colours: ${Object.values(fc).map(c => `${c.id} appearance ${c.app}, drawn mark ${c.mark.display}`).join('; ')}; chosen segment ${fchosen?.bg} (${fchosen?.fill}:1 against the bar), others ${fother?.bg}`] });

  // ---- CH-8: touch ------------------------------------------------------------------------------------------------
  if (touchPage) {
    await touchPage.evaluate(HELPERS);
    await touchPage.locator('#ch-mail').scrollIntoViewIfNeeded();
    const before = await touchPage.evaluate(() => window.__chq('ch-mail'));
    const box = await touchPage.locator('#ch-mail').locator('xpath=..').locator('[data-gw-part=choice-label]').boundingBox();
    const t0 = Date.now(); await touchPage.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await touchPage.waitForTimeout(80);
    const after = await touchPage.evaluate(() => window.__chq('ch-mail')); const ms = Date.now() - t0;
    const sbox = await touchPage.locator('#seg-side label', { hasText: 'Front' }).boundingBox(); await touchPage.touchscreen.tap(sbox.x + sbox.width / 2, sbox.y + sbox.height / 2); await touchPage.waitForTimeout(80);
    const sAfter = await touchPage.evaluate(() => window.__chSeg('seg-side'));
    const trooms = []; for (const id of IDS) trooms.push([id, await touchPage.evaluate(id => window.__chRoom(id), id)]);
    rec('choice controls', { 'CH-8': [P(after.checked !== before.checked && sAfter.segs.find(s => s.checked)?.v === 'front' && trooms.every(([, r]) => r.ok)), `a tap on "Email me price drops" text: ${before.checked} → ${after.checked} (${ms} ms); a tap on "Front" → ${sAfter.segs.find(s => s.checked)?.v}; targets on touch: ${trooms.filter(([, r]) => !r.ok).map(([id, r]) => `${id} ${r.why}`).join('; ') || 'all clear 24 px or have the room'}`] });
  }
  return rows;
}
