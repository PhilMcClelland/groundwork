// Text field checks (contract/textfield.md, TF-1..8, plus IE-10), on the fixture pages' `.textfields` section
// (fixtures/components/fixture.js and its React and Svelte twins). Called by scripts/conformance-components.mjs for
// each page; returns rows as [component, instance, { id: [result, note] }]. Names come from Playwright's accessible-name
// computation (not a helper's guess); sizes, colours, and focus are read back from the page.
// Works in the shadow page too: Playwright's locators pierce open roots, and the in-page helper looks in the host's.
import { ringSweep, summarizeRings } from './conform.mjs';

const HELPERS = () => {
  const root = () => document.querySelector('fixture-host')?.shadowRoot || document;
  const el = id => root().getElementById(id);
  const rgb = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const over = (f, b) => f.a >= 1 ? f : { r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 };
  const contrast = (a, b) => { if (!a || !b) return 0; const [x, y] = [lum(over(a, b)), lum(b)].sort((p, q) => q - p); return +((x + 0.05) / (y + 0.05)).toFixed(2); };
  const ground = e => { for (let n = e.parentElement || e.getRootNode().host; n; n = n.parentElement || n.getRootNode().host) { const c = rgb(getComputedStyle(n).backgroundColor); if (c && c.a > 0.5) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
  window.__tfq = id => {
    const i = el(id); if (!i) return null;
    const cs = getComputedStyle(i), r = i.getBoundingClientRect(), g = ground(i), fill = rgb(cs.backgroundColor), bg = fill && fill.a > 0.5 ? over(fill, g) : g;
    const ids = (i.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    const described = ids.map(d => { const e = root().getElementById(d); return e ? { id: d, text: e.textContent.trim(), part: e.dataset.gwPart, visible: e.getBoundingClientRect().height > 0, color: getComputedStyle(e).color } : { id: d, text: 'MISSING' }; });
    const ringColor = rgb(cs.outlineColor), shadow = cs.boxShadow, shadowColor = rgb(shadow);
    return {
      id, tag: i.tagName, value: i.value, invalid: i.getAttribute('aria-invalid'), disabled: i.disabled, described,
      h: +r.height.toFixed(1), w: Math.round(r.width), scroll: i.scrollHeight > i.clientHeight + 1,
      fontSize: parseFloat(cs.fontSize), edge: Math.max(contrast(rgb(cs.borderTopColor), g), contrast(fill, g)), border: `${cs.borderTopStyle} ${parseFloat(cs.borderTopWidth)}`,
      placeholder: contrast(rgb(getComputedStyle(i, '::placeholder').color), bg),
      outline: `${cs.outlineStyle} ${parseFloat(cs.outlineWidth)}`, ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && ringColor && ringColor.a > 0 ? contrast(ringColor, g) : 0,
      shadow: shadow !== 'none' && shadowColor ? contrast(shadowColor, g) : 0, borderFocus: contrast(rgb(cs.borderTopColor), g), borderLook: `${cs.borderTopColor} ${cs.borderTopWidth}`,
      focused: (i.getRootNode().activeElement || document.activeElement) === i,
    };
  };
  window.__tfBox = (sel) => { const e = root().querySelector(sel); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: Math.round(r.width), h: Math.round(r.height) }; };
  window.__tfType = (id, text) => { const i = el(id); i.focus(); i.value = text; i.dispatchEvent(new Event('input', { bubbles: true })); };
};

const P = ok => ok ? 'pass' : 'fail';
const ENABLED = ['tf-search', 'tf-name', 'tf-price', 'tf-notes'];

export async function checkTextFields(page, { touchPage } = {}) {
  const rows = [], rec = (instance, res) => rows.push(['textfield', instance, res]);
  await page.evaluate(HELPERS);
  const q = id => page.evaluate(id => window.__tfq(id), id);
  const box = sel => page.evaluate(sel => window.__tfBox(sel), sel);
  await page.locator('.textfields').scrollIntoViewIfNeeded(); await page.mouse.move(1, 1);

  // ---- TF-1 and TF-8: names, descriptions, the error ----------------------------------------------------------------
  const names = [['tf-search', 'searchbox', 'Search cards'], ['tf-name', 'textbox', 'Tracker name'], ['tf-price', 'textbox', 'Max price'], ['tf-off', 'textbox', 'Moxfield link'], ['tf-notes', 'textbox', 'Notes']];
  const named = []; for (const [id, role, name] of names) named.push([id, name, await page.getByRole(role, { name, exact: true }).count(), await page.locator('#' + id).count()]);
  const n = await q('tf-name'), pr = await q('tf-price');
  const err = pr.described.find(d => d.part === 'textfield-error');
  rec('text fields', {
    'TF-1': [P(named.every(([, , c]) => c === 1) && n.described[0]?.text === 'Up to 60 letters' && pr.invalid === 'true' && !!err), `named exactly: ${named.map(([id, nm, c]) => `${id} "${nm}" ×${c}`).join(', ')}; #tf-name described by "${n.described.map(d => d.text).join(' ')}"; #tf-price aria-invalid=${pr.invalid}, described by ${pr.described.map(d => `${d.part} "${d.text}"`).join(', ') || 'nothing'}`],
    'TF-8': [P(!!err && err.visible && /\w+\s+\w+/.test(err.text) && /enter|use|type|choose/i.test(err.text)), err ? `error beside the field in words: "${err.text}" (visible ${err.visible}), tied by aria-describedby` : 'no error text tied to the field in error'],
  });

  // ---- TF-4: edge and placeholder; TF-7: forced colours (while the price field is still in error) ----------------------
  const at = []; for (const id of ENABLED) at.push(await q(id));
  rec('text fields', { 'TF-4': [P(at.every(f => f.edge >= 3) && at.filter(f => f.id !== 'tf-price').every(f => f.placeholder >= 4.5)), at.map(f => `${f.id} edge ${f.edge}:1, placeholder ${f.placeholder}:1`).join('; ')] });
  await page.emulateMedia({ forcedColors: 'active' });
  const fcN = await q('tf-name'), fcP = await q('tf-price'); await page.locator('#tf-name').focus(); const fcF = await q('tf-name');
  await page.emulateMedia({ forcedColors: 'none' }); await page.locator('#tf-name').blur();
  const bw = s => parseFloat(s.split(' ')[1]);
  rec('text fields', { 'TF-7': [P(fcN.border.startsWith('solid') && bw(fcN.border) >= 1 && fcF.outline.startsWith('solid') && bw(fcF.outline) >= 1 && bw(fcP.border) > bw(fcN.border)), `forced colours: edge ${fcN.border}; focused outline ${fcF.outline}; in error ${fcP.border} (thicker than ${fcN.border})`] });

  // ---- TF-2: presses on the frame, the icons, the label, and the clear button ---------------------------------------
  const press = async sel => { await page.locator(sel).first().scrollIntoViewIfNeeded(); const b = await box(sel); await page.mouse.click(b.x, b.y); await page.waitForTimeout(60); return b; };
  const blur = () => page.evaluate(() => { const r = document.querySelector('fixture-host')?.shadowRoot || document; (r.activeElement || document.activeElement)?.blur?.(); });
  await blur();
  await press('[data-gw-part=textfield-control]:has(#tf-search) > [data-gw-part=textfield-start]'); const p1 = await q('tf-search');
  await blur();
  await press('[data-gw-part=textfield-control]:has(#tf-price) > [data-gw-part=textfield-start]'); const p2 = await q('tf-price');
  await blur();
  await press('label[for=tf-name]'); const p3 = await q('tf-name');
  const cb = await press('#tf-price-clear'); const p4 = await q('tf-price');
  rec('text fields', { 'TF-2': [P(p1.focused && p2.focused && p3.focused && p4.focused && p4.value === '' && cb.w >= 24 && cb.h >= 24), `a press on the search icon → focus in the field ${p1.focused}; on "$" → ${p2.focused}; on the label → ${p3.focused}; the clear button (${cb.w}×${cb.h}) → value "${p4.value}", focus back in the field ${p4.focused}`] });

  // ---- TF-3: focus shows, from a press and from the keyboard; IE-10 ---------------------------------------------------
  await blur(); const r1 = await q('tf-name'), r2 = await q('tf-notes');
  await press('#tf-name'); await page.waitForTimeout(40); const f1 = await q('tf-name');
  await page.locator('#tf-notes').focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); await page.waitForTimeout(80); const f2 = await q('tf-notes');
  // focus has to change something from rest: an outline or a shadow at 3:1, or a border that changed and is 3:1
  const shows = (f, rest) => f.ring >= 3 || f.shadow >= 3 || (f.borderLook !== rest.borderLook && f.borderFocus >= 3);
  const rings = await ringSweep(page, '.textfields');
  rec('text fields', {
    'TF-3': [P(f1.focused && shows(f1, r1) && f2.focused && shows(f2, r2)), `after a press: #tf-name outline ${f1.outline} (${f1.ring}:1), shadow ${f1.shadow}:1, border ${f1.borderLook === r1.borderLook ? 'unchanged' : `changed, ${f1.borderFocus}:1`}; from the keyboard: #tf-notes outline ${f2.outline} (${f2.ring}:1)`],
    'IE-10': summarizeRings(rings, 'text fields: every control in .textfields'),
  });

  // ---- TF-5: the growing textarea ------------------------------------------------------------------------------------
  const type = async t => { await page.evaluate(([id, t]) => window.__tfType(id, t), ['tf-notes', t]); await page.waitForTimeout(60); return q('tf-notes'); };
  const g0 = await type(''), g1 = await type('a'), g3 = await type('one\ntwo\nthree'), g4 = await type('1\n2\n3\n4'), g6 = await type('1\n2\n3\n4\n5\n6'), gBack = await type('');
  const ok5 = g1.h === g0.h && g3.h > g0.h && g4.h > g3.h && g6.h === g4.h && g6.scroll && !g4.scroll && gBack.h === g0.h;
  rec('text fields', { 'TF-5': [P(ok5), `#tf-notes (2 to 4 lines): empty ${g0.h}px, one letter ${g1.h}px, 3 lines ${g3.h}px, 4 lines ${g4.h}px, 6 lines ${g6.h}px (scrolls ${g6.scroll}), emptied ${gBack.h}px`] });

  // ---- TF-6: touch ------------------------------------------------------------------------------------------------
  if (touchPage) {
    await touchPage.evaluate(HELPERS);
    await touchPage.locator('.textfields').scrollIntoViewIfNeeded();
    const t = []; for (const id of ENABLED) t.push(await touchPage.evaluate(id => window.__tfq(id), id));
    const b = await touchPage.evaluate(() => window.__tfBox('[data-gw-part=textfield-control]:has(#tf-search) > [data-gw-part=textfield-start]'));
    // what a tap on the icon reaches (hit testing: the slot lets it through to the input), then the tap itself
    const under = await touchPage.evaluate(([x, y]) => { const r = document.querySelector('fixture-host')?.shadowRoot || document; return r.elementFromPoint(x, y)?.id || ''; }, [b.x, b.y]);
    await touchPage.touchscreen.tap(b.x, b.y); await touchPage.waitForTimeout(80); const tapped = await touchPage.evaluate(() => window.__tfq('tf-search'));
    // some emulated engines (headless WebKit) don't focus a text field on any tap, even one on the field itself; then the
    // hit test is the evidence, and the note says so
    let tapNote = `focus in the field ${tapped.focused}`;
    if (!tapped.focused) { const ib = await touchPage.evaluate(() => window.__tfBox('#tf-search')); await touchPage.touchscreen.tap(ib.x, ib.y); await touchPage.waitForTimeout(80); const direct = await touchPage.evaluate(() => window.__tfq('tf-search')); if (!direct.focused) tapNote = 'this engine focuses no text field on a tap, not even a tap on the field itself, so the hit test decides'; }
    const tapOk = under === 'tf-search' && (tapped.focused || tapNote.startsWith('this engine'));
    rec('text fields', { 'TF-6': [P(t.every(f => f.fontSize >= 16 && f.h >= 24) && tapOk), `on touch: ${t.map(f => `${f.id} ${f.fontSize}px text, ${f.h}px tall`).join('; ')}; a tap on the search icon reaches #${under || 'nothing'}, ${tapNote}`] });
  }
  return rows;
}
