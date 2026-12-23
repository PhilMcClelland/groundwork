// gw-combobox checks (contract/combobox.md, CB-1..12, plus TL-4 and TL-7 inside a gw-dialog and a gw-popover), on the
// fixture pages (fixtures/components/, combo-product.js and its React and Svelte twins). Called by
// scripts/conformance-components.mjs for each page; returns rows as [component, instance, { id: [result, note] }].
// Everything is driven by keyboard and pointer, as a person would, and read back from the DOM, the accessibility
// attributes, and the status part's text. Works the same in a shadow root (the fixture host's), so ids resolve per root.

const HELPERS = () => {
  const host = id => document.getElementById(id) || document.querySelector('fixture-host')?.shadowRoot?.getElementById(id);
  const vis = el => !!el && (el.checkVisibility ? el.checkVisibility() : el.getClientRects().length > 0);
  window.__cbq = id => {
    const h = host(id); if (!h) return null;
    const i = h.querySelector('input'), l = h.querySelector('[role=listbox]'), root = i.getRootNode();
    const adId = i.getAttribute('aria-activedescendant'), act = adId ? root.getElementById(adId) : null;
    const opts = [...l.querySelectorAll('[role=option]')];
    const ar = act?.getBoundingClientRect(), lr = l.getBoundingClientRect();
    const actStyle = act ? getComputedStyle(act) : null;
    const lab = i.id && root.querySelector(`label[for="${i.id}"]`);
    const dlg = h.closest('gw-dialog')?.querySelector('dialog'), pop = h.closest('gw-popover');
    return {
      val: i.value, role: i.getAttribute('role'), auto: i.getAttribute('aria-autocomplete'), exp: i.getAttribute('aria-expanded'),
      controls: i.getAttribute('aria-controls'), listId: l.id, listRole: l.getAttribute('role'), listName: l.getAttribute('aria-label') || '',
      name: (i.getAttribute('aria-label') || lab?.textContent || '').trim(), multi: l.getAttribute('aria-multiselectable'),
      open: l.matches(':popover-open'), n: opts.length, optRoles: opts.every(o => o.getAttribute('role') === 'option'),
      tabbableOpts: opts.filter(o => o.tabIndex >= 0).length, adId, act: act?.textContent?.trim() ?? null, actInRoot: !adId || !!act,
      actInView: !!ar && ar.top >= lr.top - 1 && ar.bottom <= lr.bottom + 1, actOutline: actStyle ? `${actStyle.outlineStyle} ${actStyle.outlineWidth}` : '',
      selected: opts.filter(o => o.getAttribute('aria-selected') === 'true').map(o => o.textContent.trim()),
      disabled: opts.filter(o => o.getAttribute('aria-disabled') === 'true').length,
      emptyText: l.querySelector('[data-gw-part=empty]')?.textContent || '', emptyIsOption: l.querySelector('[data-gw-part=empty]')?.getAttribute('role') === 'option',
      status: h.querySelector('[data-gw-part=status]')?.textContent || '',
      chips: [...h.querySelectorAll('[data-gw-chip]')].map(c => c.dataset.value),
      chipNames: [...h.querySelectorAll('[data-gw-chip] button')].map(b => b.getAttribute('aria-label')),
      focus: (root.activeElement || document.activeElement)?.id || (root.activeElement || document.activeElement)?.tagName,
      side: l.getAttribute('data-gw-side'), rect: [Math.round(lr.left), Math.round(lr.top), Math.round(lr.width), Math.round(lr.height)],
      inputRect: (() => { const r = i.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; })(),
      scroll: [l.scrollHeight, l.clientHeight], vw: document.documentElement.clientWidth, vh: innerHeight,
      dlg: !!dlg?.open, pop: pop ? pop.matches(':popover-open') : null, inert: !!h.closest('[inert]'),
      border: getComputedStyle(l).borderTopStyle + ' ' + getComputedStyle(l).borderTopWidth, trans: getComputedStyle(l).transitionDuration,
      log: window.__gwCb || {}, submits: window.__gwCbSubmits || 0,
    };
  };
  // what is drawn at the centre of the active (or first) option: the option, or something over it (CB-10, TL-4)
  window.__cbHit = id => {
    const h = host(id), l = h.querySelector('[role=listbox]'), o = h.querySelector('[data-gw-active]') || l.querySelector('[role=option]');
    if (!o) return 'no option'; const r = o.getBoundingClientRect(), root = o.getRootNode();
    const at = (root.elementFromPoint ? root : document).elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return at === o || o.contains(at) ? 'option' : (at?.id || at?.tagName || 'nothing');
  };
  window.__cbFocus = id => { const i = host(id).querySelector('input'); i.focus(); return true; };
  window.__cbScrollTo = (id, where) => { const h = host(id); const r = h.getBoundingClientRect(); scrollBy(0, where === 'bottom' ? r.bottom - innerHeight + 140 : r.top - 80); };
};

const P = ok => ok ? 'pass' : 'fail';
const j = x => JSON.stringify(x);

export async function checkComboboxes(page, { touchPage } = {}) {
  const rows = [];
  const rec = (instance, res) => rows.push(['combobox', instance, res]);
  await page.evaluate(HELPERS);
  const q = id => page.evaluate(id => window.__cbq(id), id);
  const k = async (key, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(key); await page.waitForTimeout(60); };
  const type = async s => { await page.keyboard.type(s, { delay: 30 }); await page.waitForTimeout(250); };
  const settle = () => page.waitForTimeout(650);   // past the 500 ms count announcement and the free-text search's 120 ms
  const focusIn = async id => { await page.mouse.move(1, 1); await page.evaluate(id => window.__cbScrollTo(id, 'top'), id); await page.locator(`#${id}-in`).focus(); await page.waitForTimeout(60); };
  const clickIn = async id => { await page.evaluate(id => window.__cbScrollTo(id, 'top'), id); await page.locator(`#${id}-in`).click(); await page.waitForTimeout(80); };

  // ---- pick one on the page: #cb-set -----------------------------------------------------------------------------
  {
    await focusIn('cb-set');
    const f0 = await q('cb-set');                                     // focus by keyboard: stays closed (open-on-focus is off)
    await k('ArrowDown'); const a1 = await q('cb-set');                // opens on the first (nothing chosen)
    await k('ArrowDown'); const a2 = await q('cb-set');                // moves
    await k('ArrowUp', 2); const a3 = await q('cb-set');               // wraps to the last, kept in view
    await k('Escape'); const e1 = await q('cb-set');
    await k('ArrowUp'); const u1 = await q('cb-set'); await k('Escape');   // closed: ArrowUp opens on the last
    await page.keyboard.down('Alt'); await k('ArrowDown'); await page.keyboard.up('Alt'); const al = await q('cb-set'); await k('Escape');
    await type('urz'); const t1 = await q('cb-set'); await settle(); const t2 = await q('cb-set');
    // composition: a keydown while composing neither moves nor picks
    await page.evaluate(id => { const i = window.__cbq && (document.getElementById(id) || document.querySelector('fixture-host').shadowRoot.getElementById(id)).querySelector('input'); for (const key of ['ArrowDown', 'Enter']) i.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, composed: true, cancelable: true, isComposing: true })); }, 'cb-set');
    const c1 = await q('cb-set');
    await k('ArrowDown'); const pickName = (await q('cb-set')).act;
    const subs0 = (await q('cb-set')).submits;
    await k('Enter'); const p1 = await q('cb-set');
    await k('ArrowDown'); const r1 = await q('cb-set'); await k('Escape');   // reopens on the chosen one
    await type('zzz'); await settle(); const z1 = await q('cb-set');
    await k('Tab'); const b1 = await q('cb-set');                       // leaving with unmatched text puts the label back
    rec('gw-combobox pick one (page)', {
      'CB-1': [P(a1.role === 'combobox' && a1.name === 'Set' && a1.auto === 'list' && a1.exp === 'true' && e1.exp === 'false' && a1.controls === a1.listId && a1.listRole === 'listbox' && a1.listName && a1.optRoles && a1.multi === null && j(r1.selected) === j([p1.val])),
        `role ${a1.role}, name "${a1.name}", aria-autocomplete ${a1.auto}, aria-expanded ${a1.exp} open / ${e1.exp} closed, aria-controls ${a1.controls === a1.listId ? 'the list' : a1.controls}, list ${a1.listRole} "${a1.listName}", options all role=option ${a1.optRoles}, aria-multiselectable ${a1.multi}, aria-selected after the pick ${j(r1.selected)}`],
      'CB-2': [P(a1.focus === 'cb-set-in' && a2.focus === 'cb-set-in' && a1.act === 'Alpha' && a2.act === 'Beta' && a3.act === 'Lorwyn' && a3.actInView && a3.actInRoot && /solid|dashed|dotted|double/.test(a3.actOutline) && a1.tabbableOpts === 0),
        `ArrowDown → ${a1.act}, ArrowDown → ${a2.act}, ArrowUp ×2 → ${a3.act} (wraps; in view ${a3.actInView}; id in the same root ${a3.actInRoot}); focus stays on #${a2.focus}; active marked by outline "${a3.actOutline}" as well as colour; options that are Tab stops: ${a1.tabbableOpts}`],
      'CB-3': [P(!f0.open && a1.open && a1.act === 'Alpha' && u1.open && u1.act === 'Lorwyn' && al.open && al.act === null && t1.open && r1.act === p1.val),
        `focus by keyboard → ${f0.open ? 'OPEN' : 'closed'} (open-on-focus off); closed ArrowDown → first (${a1.act}); closed ArrowUp → last (${u1.act}); Alt+ArrowDown → open with ${al.act ?? 'none'} active; typing → ${t1.open ? 'open' : 'CLOSED'}; reopened on the chosen one: ${r1.act}`],
      'CB-4': [P(!p1.open && p1.val === pickName && p1.submits === subs0),
        `Enter on "${pickName}" → value "${p1.val}", list ${p1.open ? 'OPEN' : 'closed'}, form submits ${subs0} → ${p1.submits}`],
      'CB-5': [P(t2.n === 3 && t2.act === "Urza's Saga" && /3 results/.test(t2.status) && z1.n === 0 && z1.emptyText === 'No matching sets' && !z1.emptyIsOption && /No matching sets/.test(z1.status) && c1.act === t2.act && c1.val === t2.val),
        `"urz" → ${t2.n} options, first active (${t2.act}), said "${t2.status}"; "zzz" → ${z1.n} options, text "${z1.emptyText}" (an option: ${z1.emptyIsOption}), said "${z1.status}"; ArrowDown and Enter while composing → active ${c1.act === t2.act ? 'unchanged' : `MOVED to ${c1.act}`}, value ${c1.val === t2.val ? 'unchanged' : 'CHANGED'}`],
      'CB-6': [P(a3.open && !e1.open && e1.focus === 'cb-set-in'), `Escape with the list open → list ${e1.open ? 'OPEN' : 'closed'}, focus on #${e1.focus}`],
      'CB-8': [P(p1.val === pickName && !p1.open && z1.val.endsWith('zzz') && b1.val === pickName && !b1.open),
        `pick → "${p1.val}" shown, list closed; typed "${z1.val}" then Tab → "${b1.val}" (${b1.val === pickName ? 'the chosen label back' : 'NOT the chosen label'})`],
    });
  }

  // ---- pointer on the page: #cb-set (CB-7) ------------------------------------------------------------------------
  {
    await clickIn('cb-set'); const o0 = await q('cb-set');
    const opt = page.locator('#cb-set [role=option]').nth(3); const name = (await opt.textContent()).trim();
    await opt.hover(); const hv = await q('cb-set');
    await page.evaluate(() => { const h = document.getElementById('cb-set') || document.querySelector('fixture-host').shadowRoot.getElementById('cb-set'); window.__cbBlurs = 0; h.querySelector('input').addEventListener('blur', () => window.__cbBlurs++); });
    await opt.click(); await page.waitForTimeout(80); const o1 = await q('cb-set'); const blurs = await page.evaluate(() => window.__cbBlurs);
    await clickIn('cb-set'); const o2 = await q('cb-set');
    await page.evaluate(() => { const b = (document.getElementById('cb-after') || document.querySelector('fixture-host').shadowRoot.getElementById('cb-after')); window.__cbAfter = 0; b.addEventListener('click', () => window.__cbAfter++); });
    await page.locator('#cb-after').click(); await page.waitForTimeout(80); const o3 = await q('cb-set'); const through = await page.evaluate(() => window.__cbAfter);
    let touch = ['n/a', 'no touch page'];
    if (touchPage) {
      await touchPage.evaluate(HELPERS);
      const tq = id => touchPage.evaluate(id => window.__cbq(id), id);
      await touchPage.evaluate(() => window.__cbScrollTo('cb-set', 'top'));
      await touchPage.locator('#cb-set-in').tap(); await touchPage.waitForTimeout(150);
      const before = await tq('cb-set');
      const box = await touchPage.locator('#cb-set [role=listbox]').boundingBox();
      const cdp = await touchPage.context().newCDPSession(touchPage);
      await cdp.send('Input.synthesizeScrollGesture', { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height * 0.7), yDistance: -Math.round(box.height * 0.5), gestureSourceType: 'touch', speed: 800 });
      await touchPage.waitForTimeout(250);
      const after = await tq('cb-set'), sc = await touchPage.locator('#cb-set [role=listbox]').evaluate(l => l.scrollTop);
      touch = [P(before.open && after.open && sc > 0 && j(after.log['cb-set:pick'] || []) === j(before.log['cb-set:pick'] || [])), `touch scroll of the list by ${sc}px → picks ${(after.log['cb-set:pick'] || []).length - (before.log['cb-set:pick'] || []).length}, list ${after.open ? 'open' : 'CLOSED'}`];
    }
    rec('gw-combobox pointer (page)', {
      'CB-7': [P(o0.open && hv.act === name && o1.val === name && o1.focus === 'cb-set-in' && blurs === 0 && !o1.open && o2.open && !o3.open && through === 1 && touch[0] !== 'fail'),
        `click on the input → ${o0.open ? 'open' : 'CLOSED'}; hover → active ${hv.act}; click "${name}" → value "${o1.val}", focus on #${o1.focus} (the input blurred ${blurs} times), list ${o1.open ? 'OPEN' : 'closed'}; with it open, a press on #cb-after → list ${o3.open ? 'OPEN' : 'closed'}, the button got ${through} click (focus on #${o3.focus}: WebKit doesn't focus a clicked button). ${touch[1]}`],
    });
  }

  // ---- pick several on the page: #cb-arch, max 3 (CB-9) -----------------------------------------------------------
  {
    await focusIn('cb-arch');
    await type('co'); await settle(); const m0 = await q('cb-arch');
    await k('Enter'); const m1 = await q('cb-arch');
    await k('ArrowDown'); await k('Enter'); const m2 = await q('cb-arch');
    await k('ArrowDown'); await k('ArrowDown'); await k('Enter'); await page.waitForTimeout(150); const m3 = await q('cb-arch');
    await k('Backspace'); await page.waitForTimeout(150); const m4 = await q('cb-arch');
    const btn = page.locator('#cb-arch [data-gw-chip] button').first(); const btnName = await btn.getAttribute('aria-label');
    await btn.click(); await page.waitForTimeout(150); const m5 = await q('cb-arch');
    await k('Escape');
    // reach max again and read the announcement
    await k('ArrowDown'); await k('Enter'); await k('ArrowDown'); await k('Enter'); await page.waitForTimeout(50);
    const before = (await q('cb-arch')).chips.length;
    for (let i = before; i < 3; i++) { await k('ArrowDown'); await k('Enter'); }
    await page.waitForTimeout(200); const mx = await q('cb-arch'); await k('Escape');
    rec('gw-combobox pick several (page)', {
      'CB-1': [P(m1.multi === 'true' && m1.selected.includes('Combo')), `aria-multiselectable ${m1.multi}; aria-selected after picking Combo: ${j(m1.selected)}`],
      'CB-9': [P(m1.chips.includes('combo') && m1.val === '' && m1.open && m1.act === 'Combo' && m2.chips.length === 2 && m4.chips.length === m3.chips.length - 1 && /removed/.test(m4.status) && m3.chipNames.every(n => /^Remove /.test(n)) && m5.focus === 'cb-arch-in' && mx.chips.length === 3 && mx.disabled === mx.n - 3 && /Maximum of 3/.test(mx.status)),
        `"co", Enter → chips ${j(m1.chips)}, text "${m1.val}", list ${m1.open ? 'open' : 'CLOSED'} on ${m1.act}; then ${j(m2.chips)}, ${j(m3.chips)}; Backspace → ${j(m4.chips)}, said "${m4.status}"; chip buttons ${j(m3.chipNames)}; "${btnName}" clicked → focus on #${m5.focus}; at max 3: ${mx.disabled} of ${mx.n} options aria-disabled, said "${mx.status}"`],
    });
  }

  // ---- free text with async suggestions: #cb-card ----------------------------------------------------------------
  {
    await focusIn('cb-card');
    await type('light'); await settle(); const f1 = await q('cb-card');
    const subs0 = f1.submits;
    await k('Enter'); await page.waitForTimeout(80); const f2 = await q('cb-card');
    await k('ArrowDown'); const f3 = await q('cb-card'); await k('Enter'); await page.waitForTimeout(80); const f4 = await q('cb-card');
    await page.keyboard.press('ControlOrMeta+a'); await k('Backspace'); await type('qqq'); await settle(); const f5 = await q('cb-card'); await k('Escape');
    rec('gw-combobox free text (page)', {
      'CB-4': [P(f1.open && f1.act === null && (f2.log['cb-card:search'] || []).includes('light') && f2.submits === subs0 && f3.act && f4.val === f3.act && (f4.log['cb-card:search'] || []).length === (f2.log['cb-card:search'] || []).length),
        `"light" → ${f1.n} suggestions, none active; Enter → the product's search ran with "${(f2.log['cb-card:search'] || []).at(-1)}", form submits ${subs0} → ${f2.submits}; ArrowDown → ${f3.act}, Enter → value "${f4.val}", searches ${(f2.log['cb-card:search'] || []).length} → ${(f4.log['cb-card:search'] || []).length} (a pick isn't a search)"`],
      'CB-5': [P(f1.n === 4 && /4 results/.test(f1.status) && f5.n === 0 && /No cards found/.test(f5.status)), `async results: "light" → ${f1.n}, said "${f1.status}"; "qqq" → ${f5.n}, said "${f5.status}"`],
    });
  }

  // ---- placement: #cb-set near the bottom of the viewport (CB-11) ------------------------------------------------
  {
    await page.evaluate(() => window.__cbScrollTo('cb-set', 'bottom')); await page.waitForTimeout(100);
    await page.locator('#cb-set-in').focus();
    await page.keyboard.press('ControlOrMeta+a'); await k('Backspace'); await settle(); await k('Escape');   // empty text: the whole list
    // the frame it is shown in, against two frames later (no jump)
    const first = await page.evaluate(() => new Promise(res => { const h = document.getElementById('cb-set') || document.querySelector('fixture-host').shadowRoot.getElementById('cb-set'); const l = h.querySelector('[role=listbox]'); h.querySelector('input').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true, cancelable: true })); const r0 = l.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => { const r1 = l.getBoundingClientRect(); res({ r0: [r0.left, r0.top], r1: [r1.left, r1.top] }); })); }));
    const s1 = await q('cb-set');
    await type('a'); await settle(); const s2 = await q('cb-set');
    await type('ntiq'); await settle(); const s3 = await q('cb-set'); await k('Escape'); await k('Tab');
    // 320×256
    const vp = page.viewportSize(); await page.setViewportSize({ width: 320, height: 256 }); await page.waitForTimeout(150);
    await focusIn('cb-set'); await k('ArrowDown'); await k('ArrowUp'); const n1 = await q('cb-set'); await k('Escape');
    await page.setViewportSize(vp); await page.waitForTimeout(150);
    // the preferred side: with a short list both sides have room, so placement="top" opens it above, and none below
    const setPlacement = v => page.evaluate(v => { const h = document.getElementById('cb-set') || document.querySelector('fixture-host').shadowRoot.getElementById('cb-set'); h.scrollIntoView({ block: 'center' }); if (v === undefined) { h.removeAttribute('placement'); h.style.removeProperty('--gw-combobox-max-height'); return; } h.style.setProperty('--gw-combobox-max-height', '120px'); if (v) h.setAttribute('placement', v); else h.removeAttribute('placement'); }, v);
    await setPlacement('top'); await page.waitForTimeout(100); await focusIn('cb-set'); await k('ArrowDown'); const pt = await q('cb-set'); await k('Escape');
    await setPlacement(null); await page.waitForTimeout(100); await k('ArrowDown'); const pb = await q('cb-set'); await k('Escape'); await k('Tab');
    await setPlacement(undefined);
    const inVw = n1.rect[0] >= 0 && n1.rect[0] + n1.rect[2] <= n1.vw && n1.rect[1] >= 0 && n1.rect[1] + n1.rect[3] <= n1.vh;
    rec('gw-combobox placement (page)', {
      'CB-11': [P(Math.abs(first.r0[0] - first.r1[0]) < 1 && Math.abs(first.r0[1] - first.r1[1]) < 1 && s1.side === 'top' && s2.side === 'top' && s3.side === 'top' && s3.n < s1.n && n1.open && inVw && n1.actInView && n1.scroll[0] > n1.scroll[1] && pt.side === 'top' && pb.side === 'bottom'),
        `first frame at ${j(first.r0.map(Math.round))}, two frames later ${j(first.r1.map(Math.round))}; near the bottom it opened ${s1.side} with ${s1.n} options and stayed ${s2.side}/${s3.side} as typing cut it to ${s2.n} then ${s3.n}; at 320×256 the list ${j(n1.rect)} ${inVw ? 'fits' : 'DOES NOT FIT'} the viewport, scrolls (${n1.scroll[0]} > ${n1.scroll[1]}), active option in view ${n1.actInView}; a 120px list with room both sides: placement="top" → ${pt.side}, none → ${pb.side}`],
    });
  }

  // ---- forced colours and reduced motion (CB-12) ------------------------------------------------------------------
  {
    await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
    await focusIn('cb-set'); await k('ArrowDown'); await k('ArrowDown'); const fc = await q('cb-set'); await k('Escape'); await k('Tab');
    await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'no-preference' });
    rec('gw-combobox forced colours, reduced motion (page)', {
      'CB-12': [P(/solid/.test(fc.border) && !/ 0px/.test(fc.border) && /solid/.test(fc.actOutline) && !/ 0px/.test(fc.actOutline) && fc.trans.split(',').every(t => parseFloat(t) === 0)),
        `forced colours: list border "${fc.border}", active option outline "${fc.actOutline}"; reduced motion: transition ${fc.trans}`],
    });
  }

  // ---- in a gw-dialog: #cb-dset (CB-10, TL-4, TL-7) ---------------------------------------------------------------
  {
    await page.mouse.move(1, 1);
    await page.locator('#cb-dlg-btn').evaluate(el => el.scrollIntoView({ block: 'center' }));
    await page.locator('#cb-dlg-btn').click(); await page.waitForTimeout(250);
    await page.evaluate(() => window.__cbFocus('cb-dset')); await page.waitForTimeout(60);
    await k('ArrowDown'); await k('ArrowDown'); const d1 = await q('cb-dset'); const hit = await page.evaluate(() => window.__cbHit('cb-dset'));
    await k('Escape'); const d2 = await q('cb-dset');
    await k('ArrowDown'); await page.mouse.click(4, 4); await page.waitForTimeout(150); const d3 = await q('cb-dset');   // a press on the backdrop with the list open
    await page.evaluate(() => window.__cbFocus('cb-dset')); await k('Escape'); await page.waitForTimeout(150); const d4 = await q('cb-dset');   // list closed: Escape closes the dialog
    const r = { 'TL-4': [P(d1.open && d1.dlg && hit === 'option' && !d1.inert), `list open over the dialog: drawn at the active option's centre → ${hit}; inside an inert subtree ${d1.inert}`],
      'TL-7': [P(!d2.open && d2.dlg && d2.focus === 'cb-dset-in' && !d4.dlg), `Escape 1 → list ${d2.open ? 'OPEN' : 'closed'}, dialog ${d2.dlg ? 'open' : 'CLOSED'}, focus on #${d2.focus}; with the list closed, Escape → dialog ${d4.dlg ? 'OPEN' : 'closed'}`],
      'CB-10': [P(d1.open && d1.dlg && hit === 'option' && !d2.open && d2.dlg && !d3.open && d3.dlg), `in a modal gw-dialog: list drawn above it (${hit}); Escape closes only the list; a press on the backdrop with the list open → list ${d3.open ? 'OPEN' : 'closed'}, dialog ${d3.dlg ? 'open (one press, one layer)' : 'CLOSED too'}`],
      'CB-6': [P(!d2.open && d2.dlg && !d4.dlg), `in a dialog: Escape with the list open closes the list only; with it closed the dialog closes (${d4.dlg ? 'it DID NOT' : 'it did'})`] };
    if (d4.dlg) { await k('Escape'); await page.waitForTimeout(150); }
    rec('gw-combobox in gw-dialog', r);
  }

  // ---- in a gw-popover, open on focus, pick several: #cb-parch (CB-3, CB-10, TL-7) --------------------------------
  {
    await page.mouse.move(1, 1);
    await page.locator('#cb-pop-btn').evaluate(el => el.scrollIntoView({ block: 'center' }));
    await page.locator('#cb-pop-btn').click(); await page.waitForTimeout(200);
    const g0 = await q('cb-parch');   // gw-popover moves focus to its first control, the input, which opens on focus
    await k('Enter'); const g0e = await q('cb-parch');   // a stray Enter: nothing active, so nothing picked
    await k('ArrowDown'); await k('Enter'); const g1 = await q('cb-parch');
    const box = await page.locator('#cb-pop').boundingBox();   // the popover's own padding, top right: inside it, on no control
    await page.mouse.click(box.x + box.width - 4, box.y + 4); await page.waitForTimeout(120); const g2 = await q('cb-parch');   // a press inside the popover, outside the list
    await page.evaluate(() => window.__cbFocus('cb-parch')); await page.waitForTimeout(60);
    await page.mouse.click(4, 4); await page.waitForTimeout(120); const gx = await q('cb-parch');   // a press outside the popover too
    await page.evaluate(() => window.__cbFocus('cb-parch')); await page.waitForTimeout(60); const g3 = await q('cb-parch');
    await k('Escape'); const g4 = await q('cb-parch'); await k('Escape'); await page.waitForTimeout(120); const g5 = await q('cb-parch');
    rec('gw-combobox in gw-popover', {
      'CB-3': [P(g0.focus === 'cb-parch-in' && g0.open && g0.act === null && g0e.chips.length === 0 && g0e.open), `open-on-focus: opening the popover put focus on #${g0.focus}, and the list ${g0.open ? 'opened' : 'DID NOT open'} with ${g0.act === null ? 'no option' : g0.act + ' (SHOULD BE NONE)'} active; a stray Enter → chips ${j(g0e.chips)}`],
      'CB-10': [P(g1.pop && g1.open && g1.chips.length === 1 && !g2.open && g2.pop && !gx.open && gx.pop), `in a gw-popover: picking keeps the popover ${g1.pop ? 'open' : 'CLOSED'} (chips ${j(g1.chips)}); a press inside the popover beside the list → list ${g2.open ? 'OPEN' : 'closed'}, popover ${g2.pop ? 'open' : 'CLOSED'}; a press outside both with the list open → list ${gx.open ? 'OPEN' : 'closed'}, popover ${gx.pop ? 'open (one press, one layer)' : 'CLOSED too'}`],
      'TL-7': [P(g3.open && !g4.open && g4.pop && g4.focus === 'cb-parch-in' && !g5.pop), `Escape 1 → list ${g4.open ? 'OPEN' : 'closed'}, popover ${g4.pop ? 'open' : 'CLOSED'}, focus on #${g4.focus}; Escape 2 → popover ${g5.pop ? 'OPEN' : 'closed'}`],
    });
  }
  return rows;
}
