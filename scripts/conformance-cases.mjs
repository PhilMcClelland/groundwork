// Per-product cases for scripts/conformance.mjs: which real surfaces to open, and how. Each case records results
// against the contract ids with the source location of the instance (bench worktree paths, which match main).
import { scanClickables, summarizeClickables, tabWalk, summarizeTabWalk, titleTooltips, titleNote, testDialog, testMenu, inspectToast, markLiveRegions, openBy, openByKey, hoverModes, testTooltip, startMotion, readMotion, paintOver, paintNote } from '../lib/conform.mjs';

const NA = (ids, note) => Object.fromEntries(ids.map(id => [id, ['n/a', note]]));
const DLG = ['DLG-1', 'DLG-2', 'DLG-3', 'DLG-4', 'DLG-5', 'DLG-6', 'DLG-7', 'DLG-8', 'DLG-9', 'DLG-13'];
const POP = ['POP-1', 'POP-2', 'POP-3', 'POP-4', 'POP-5', 'POP-6', 'POP-7'];

// Is the dialog (selector) still open?
const dialogOpen = (page, sel = '[role=dialog], dialog[open]') => page.evaluate(s => window.__gw.all().some(el => el.matches(s) && window.__gw.visible(el)), sel);

// Hover reveal: the computed opacity/visibility of `reveal` at rest, on hover of `trigger`, and on keyboard focus.
async function hoverReveal(page, trigger, reveal) {
  const look = () => page.evaluate(s => { const el = window.__gw.all().find(e => e.matches(s)); if (!el) return null; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { op: +cs.opacity, vis: cs.visibility, disp: cs.display, w: Math.round(r.width), shown: +cs.opacity > 0.3 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.width > 0 }; }, reveal);
  await page.mouse.move(1, 1); await page.waitForTimeout(250);
  const rest = await look();
  await trigger.hover(); await page.waitForTimeout(400);
  const hover = await look();
  await page.mouse.move(1, 1); await page.waitForTimeout(250);
  await trigger.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); await page.waitForTimeout(400);
  const focus = await look();
  const focusable = await trigger.evaluate(el => window.__gw.deepActive() === el || el.contains(window.__gw.deepActive()));
  return { rest, hover, focus, focusable };
}

// ================================================================================================================
// Bookshelf: Svelte 5 + Bits UI, stub server (admin user, 36 books). Paths under bookshelf/frontend/src.
// GW_BOOKSHELF_URL: a branch served on another port (an adoption branch, before/after runs)
const BS = process.env.GW_BOOKSHELF_URL || 'http://127.0.0.1:8873';
const bookshelf = {
  async 'library: interactive elements and title tooltips'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, BS + '/');
    const cands = await scanClickables(page, cdp);
    t.record('interactive', 'Library page (/)', summarizeClickables(cands, 'library'), 'pages/Library.svelte, components/BookCard.svelte');
    const stops = await tabWalk(page, cdp, { max: 45 });
    t.record('interactive', 'Library page (/)', summarizeTabWalk(stops, 'library'), 'pages/Library.svelte');
    const titles = await titleTooltips(page);
    t.record('hover', 'title= tooltips (library)', { 'HT-2': [titles.length ? 'fail' : 'pass', titleNote(titles, 'visible elements')] }, 'StatusDot.svelte:23,33; CurrentlyReading.svelte:141,160,167');
  },

  async 'book card action slip (hover reveal)'(t) {
    const ctx = await t.mkctx();
    const { page } = await t.open(ctx, BS + '/');
    const card = page.locator('div[data-book-id="3"]');
    const slip = await card.evaluate(el => { const b = el.querySelector('button[aria-label^="Read "], button[aria-label^="Find EPUB"], button[aria-label^="Listen"]'); if (!b) return null; b.dataset.gwSlip = '1'; return b.getAttribute('aria-label'); });
    if (!slip) { t.record('hover', 'BookCard action slip', NA(['HT-1', 'HT-2'], 'no slip button on book 3'), 'components/BookCard.svelte:167-198'); return; }
    // the slip's visibility is a translate behind the cover, so check whether the button's centre is the topmost element
    const onTop = () => page.evaluate(() => { const b = document.querySelector('[data-gw-slip]'); const r = b.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!h && (h === b || b.contains(h)); });
    await page.mouse.move(1, 1); await page.waitForTimeout(300); const rest = await onTop();
    await card.hover(); await page.waitForTimeout(400); const hov = await onTop();
    await page.mouse.move(1, 1); await page.locator('[data-gw-slip]').focus(); await page.waitForTimeout(400); const foc = await onTop();
    const tctx = await t.mkctx('touch');
    const { page: tp } = await t.open(tctx, BS + '/');
    const touchShown = await tp.evaluate(() => { const b = document.querySelector('div[data-book-id="3"] button[aria-label^="Read "], div[data-book-id="3"] button[aria-label^="Listen"]'); return b ? window.__gw.visible(b) : false; });
    t.record('hover', 'BookCard action slip', {
      'HT-1': [foc ? 'pass' : 'fail', `"${slip}": on top at rest ${rest}, on card hover ${hov}, on keyboard focus ${foc}`],
      'HT-2': ['pass', `hidden on touch (${touchShown ? 'shown' : 'not shown'}, sm:pointer-fine only); the same actions are in the book dialog a tap away`],
    }, 'components/BookCard.svelte:167-198');
  },

  async 'book dialog'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, BS + '/');
    const trig = page.locator('button[aria-label="Open The Count of Monte Cristo"]');
    const R = await testDialog(page, cdp, { open: openBy(page, trig), sel: '[role=dialog][data-dialog-content], gw-dialog > dialog[open]', label: 'book dialog' });
    t.record('overlay', 'Book dialog (BookDetailModal on ui/Dialog)', R, 'components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40');
    const stops = await tabWalk(page, cdp, { max: 30, start: async () => { await trig.click(); await page.waitForTimeout(800); } });
    t.record('interactive', 'Book dialog controls', summarizeTabWalk(stops, 'book dialog'), 'components/BookDetailModal.svelte');
    if (!(await dialogOpen(page, '[role=dialog][data-dialog-content], gw-dialog > dialog[open]'))) { await trig.click(); await page.waitForTimeout(800); }
    const titles = await titleTooltips(page, '[role=dialog][data-dialog-content], gw-dialog > dialog[open]');
    t.record('hover', 'title= tooltips (book dialog)', { 'HT-2': [titles.length ? 'fail' : 'pass', titleNote(titles, 'visible elements')] }, 'BookDetailModal.svelte:310,329');
  },

  async 'admin menu in the book dialog (+ TL-4, TL-7, inline confirm)'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, BS + '/book/3', { wait: 2000 });
    const trig = page.locator(':is([role=dialog], dialog[open]) button[aria-label="More actions"]');
    const R = await testMenu(page, cdp, {
      trigger: trig, label: 'More actions', isMenu: true,
      after: async () => {
        await trig.click(); await page.waitForTimeout(400);
        await page.locator(':is([data-popover-content], gw-menu:popover-open) button', { hasText: /^\s*Edit\s*$/ }).click(); await page.waitForTimeout(500);
        const s = await page.evaluate(() => { const g = window.__gw; return { menu: g.all().some(e => e.matches('[data-popover-content], gw-menu:popover-open') && g.visible(e)), a: g.desc(g.deepActive()) }; });
        const ok = !s.menu;
        await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        return [ok ? 'pass' : 'fail', `More actions: "Edit" ${ok ? 'closed the menu' : 'left the menu open'}; focus moved to ${s.a} (Edit opens the form, so focus there is right)`];
      },
    });
    t.record('overlay', 'BookAdminMenu (ui/Popover)', R, 'components/BookAdminMenu.svelte:175-291; ui/Popover.svelte:29-42');
    // TL-4: the menu is portalled to body while a Bits (non-top-layer) modal is open
    await page.goto(BS + '/book/3'); await page.waitForTimeout(2000);
    await trig.click(); await page.waitForTimeout(400);
    const hit = await page.evaluate(() => { const g = window.__gw; const items = g.all().filter(e => e.matches(':is([data-popover-content], gw-menu:popover-open) button') && g.visible(e)); const last = items[items.length - 1]; const r = last.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { n: items.length, on: !!h && (h === last || last.contains(h)), at: g.desc(h), bottom: Math.round(r.bottom), ih: innerHeight }; });
    await page.locator(':is([data-popover-content], gw-menu:popover-open) button', { hasText: /Populate metadata/ }).click().catch(() => {}); await page.waitForTimeout(600);
    const still = await dialogOpen(page, '[role=dialog][data-dialog-content], gw-dialog > dialog[open]');
    t.record('overlay', 'BookAdminMenu (ui/Popover)', { 'TL-4': [hit.on && still ? 'pass' : 'fail', `menu inside the book dialog: last item topmost at its centre ${hit.on} (${hit.at}); choosing "Populate metadata" ${still ? 'kept' : 'closed'} the dialog`] }, 'BookAdminMenu.svelte:175');
    // TL-7: Escape with the menu open inside the dialog
    if (!still) { await page.goto(BS + '/book/3'); await page.waitForTimeout(2000); }
    await trig.click(); await page.waitForTimeout(400);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    const m1 = await page.evaluate(() => window.__gw.all().some(e => e.matches('[data-popover-content], gw-menu:popover-open') && window.__gw.visible(e)));
    const d1 = await dialogOpen(page, '[role=dialog][data-dialog-content], gw-dialog > dialog[open]');
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    const d2 = await dialogOpen(page, '[role=dialog][data-dialog-content], gw-dialog > dialog[open]');
    t.record('overlay', 'BookAdminMenu (ui/Popover)', { 'TL-7': [!m1 && d1 && !d2 ? 'pass' : 'fail', `Escape 1: menu ${m1 ? 'open' : 'closed'}, dialog ${d1 ? 'open' : 'closed'}; Escape 2: dialog ${d2 ? 'open' : 'closed'}`] }, 'BookAdminMenu.svelte:175');
    // Inline confirm: Delete inside the menu (hand-rolled; ConfirmButton is used in BulkActionBar)
    await page.goto(BS + '/book/3'); await page.waitForTimeout(2000);
    const writes = []; page.on('request', r => { if (r.method() !== 'GET') writes.push(r.method() + ' ' + new URL(r.url()).pathname); });
    let browserDialog = false; page.on('dialog', () => { browserDialog = true; });
    await trig.click(); await page.waitForTimeout(400);
    const del = page.locator(':is([data-popover-content], gw-menu:popover-open) button', { hasText: /^\s*Delete\s*$/ });
    await del.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    const s = await page.evaluate(() => { const g = window.__gw; const c = g.all().find(e => e.matches('[data-popover-content], gw-menu:popover-open') && g.visible(e)); const a = g.deepActive(); const isLive = n => n.getAttribute && (n.getAttribute('aria-live') || /status|alert/.test(n.getAttribute('role') || '')); let live = false; for (let n = c; n; n = g.up(n)) if (isLive(n)) live = 'the menu is in a live region'; const q = /sure|delete\?/i; if (!live && c) { const r = g.all(c).find(e => isLive(e) && q.test(e.textContent || '')); if (r) live = 'the question is in a live region inside the menu (' + g.desc(r) + ')'; } if (!live && a) { const named = (a.getAttribute('aria-label') || '') + ' ' + (a.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean).map(id => (document.getElementById(id) || {}).textContent || '').join(' '); if (q.test(named)) live = 'the focused control carries the question in its name or description'; } return { text: c ? c.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) : '', a: g.desc(a), aIn: c && g.within(a, c), live }; });
    const asks = /sure|delete\?/i.test(s.text);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    const afterEsc = await page.evaluate(() => ({ menu: window.__gw.all().some(e => e.matches('[data-popover-content], gw-menu:popover-open') && window.__gw.visible(e)), a: window.__gw.desc(window.__gw.deepActive()) }));
    t.record('feedback', 'Delete confirm in BookAdminMenu', {
      'IC-1': [browserDialog ? 'fail' : 'pass', browserDialog ? 'a browser dialog opened' : 'no window.confirm/alert'],
      'IC-2': [asks ? 'pass' : 'fail', `after Delete the menu reads "${s.text.slice(0, 70)}"`],
      'IC-3': [/Yes, delete|Cancel/.test(s.a) && !afterEsc.menu ? 'pass' : 'fail', `focus after first activation on ${s.a}${/Yes, delete|Cancel/.test(s.a) ? '' : ' (not the confirm control)'}; Escape ${afterEsc.menu ? 'kept the menu' : 'closed the menu (backs out)'}, focus on ${afterEsc.a}`],
      'IC-4': [s.live ? 'pass' : 'fail', s.live ? s.live : 'the confirm question is not in a live region and the focused control\'s name doesn\'t carry it'],
      'IC-5': [writes.length ? 'fail' : 'pass', `${writes.length} write requests before confirming${writes.length ? ': ' + writes.join(', ') : ''}`],
    }, 'components/BookAdminMenu.svelte:51-57, Delete');
  },

  async 'download popover (formats routed)'(t) {
    const ctx = await t.mkctx();
    await ctx.route('**/api/books/3/formats', r => r.fulfill({ json: { formats: ['epub', 'pdf'] } }));
    const { page, cdp } = await t.open(ctx, BS + '/book/3', { wait: 2000 });
    const trig = page.locator(':is([role=dialog], dialog[open]) button[aria-label="Download"]');
    const R = await testMenu(page, cdp, { trigger: trig, label: 'Download', isMenu: true });
    t.record('overlay', 'Download menu (ui/Popover)', R, 'components/BookDetailModal.svelte:453-491 (stub formats [] hides it; /api/books/3/formats routed to epub+pdf)');
  },

  async 'toasts from inside the book dialog (TL-1, TL-5, FB)'(t) {
    const ctx = await t.mkctx();
    await ctx.route('**/api/books/3/send**', r => r.fulfill({ status: 500, json: { error: 'stub refused' } }));
    const { page, cdp } = await t.open(ctx, BS + '/book/3', { wait: 2000 });
    await markLiveRegions(page);
    const send = page.locator(':is([role=dialog], dialog[open]) button', { hasText: /Send to eReader/ });
    if (!(await send.count())) { t.record('overlay', 'Error toast from the book dialog', NA(['TL-1'], 'Send to eReader not shown'), 'BookDetailModal.svelte:153'); return; }
    await send.focus();
    await send.click(); await page.waitForTimeout(800);
    const info = await inspectToast(page, cdp, { textRe: /Send failed/ });
    if (!info) { t.record('feedback', 'Toaster', NA(['FB-1', 'FB-2'], 'no toast appeared after a failed send'), 'ui/Toaster.svelte'); return; }
    const before = info.active;
    t.record('feedback', 'Toaster (error toast, role=alert)', {
      'FB-1': [info.live && info.live.born === 'before' ? 'pass' : 'fail', `text in ${info.live ? info.live.desc : 'no live region'}${info.live && info.live.born !== 'before' ? ', which was inserted with the message (no persistent region)' : ''}`],
      'FB-2': [info.onTop && info.inView ? 'pass' : 'fail', `topmost at its centre: ${info.onTop} (${info.topAt}); in view ${info.inView}`],
    }, 'ui/Toaster.svelte:17-44; lib/toast.js');
    // FB-4 with focus parked on the dialog's Close control, toast fired through the product's own toast module
    await page.locator(':is([role=dialog], dialog[open]) button[aria-label="Close"]').first().focus();
    await page.evaluate(() => import('/src/lib/toast.js').then(m => m.toast.notice('Conformance focus check')));
    await page.waitForTimeout(500);
    const f4 = await page.evaluate(() => window.__gw.desc(window.__gw.deepActive()));
    t.record('feedback', 'Toaster (error toast, role=alert)', { 'FB-4': [/Close/.test(f4) ? 'pass' : 'fail', `focus on the dialog's Close stayed on ${f4} when a toast appeared (fired via /src/lib/toast.js). After the failed send itself focus fell to ${before}: the Send button disables while sending`] }, 'lib/toast.js');
    // TL-1 / FB-6: readable, and its Dismiss reachable by keyboard and by pointer without dismissing the dialog
    let reachedByTab = false;
    for (let k = 0; k < 30 && !reachedByTab; k++) { await page.keyboard.press('Tab'); reachedByTab = await page.evaluate(() => window.__gw.within(window.__gw.deepActive(), window.__gw.toast)); }
    const DSEL = '[role=dialog][data-dialog-content], gw-dialog > dialog[open]';
    // Escape with focus inside the toast: FB-6 allows it as the keyboard dismissal; it must not close the dialog
    let esc = null;
    if (reachedByTab) {
      await page.keyboard.press('Escape'); await page.waitForTimeout(500);
      esc = { gone: !(await inspectToast(page, cdp, { textRe: /Send failed/ })), dlg: await dialogOpen(page, DSEL), a: await page.evaluate(() => window.__gw.desc(window.__gw.deepActive())) };
      if (!esc.dlg) { await page.goto(BS + '/book/3'); await page.waitForTimeout(2000); }
      if (esc.gone || !esc.dlg) { await page.evaluate(() => import('/src/lib/toast.js').then(m => m.toast.error('Send failed: stub refused'))); await page.waitForTimeout(500); }
    }
    // pointer: the Dismiss of the "Send failed" toast itself (the FB-4 notice may be showing too)
    const again = await inspectToast(page, cdp, { textRe: /Send failed/ });
    if (again) await page.evaluate(() => { const b = window.__gw.toastBtns.at(-1); if (b) b.dataset.gwDismiss = '1'; });
    await page.locator('[data-gw-dismiss]').click({ timeout: 3000 }).catch(e => t.errors.push('dismiss click: ' + String(e).slice(0, 120)));
    await page.waitForTimeout(500);
    const dlg = await dialogOpen(page, DSEL);
    const gone = !(await inspectToast(page, cdp, { textRe: /Send failed/ }));
    // Bookshelf toasts carry no action, so TL-1 is "readable"; Dismiss is a close control and its keyboard reach is FB-6.
    t.record('overlay', 'Error toast from the book dialog', { 'TL-1': [info.onTop && dlg ? 'pass' : 'fail', `readable: on top ${info.onTop} over the open dialog; no action on the toast; clicking its Dismiss ${dlg ? 'kept' : 'closed'} the dialog`] }, 'BookDetailModal.svelte:153');
    const escNote = !reachedByTab ? 'unreachable by Tab while the dialog holds focus' : esc.gone && esc.dlg ? `reachable by Tab, and Escape inside it dismissed it with the dialog still open (focus then on ${esc.a})` : `reachable by Tab; Escape inside it ${esc.dlg ? 'left the toast up' : 'closed the dialog'}`;
    t.record('feedback', 'Toaster (error toast, role=alert)', {
      'FB-3': ['n/a', 'Bookshelf toasts carry no action (no Undo, by its toast-plus-inline-confirm decision); Dismiss is a close control'],
      'FB-5': ['n/a', 'no action toasts'],
      'FB-6': [gone && reachedByTab ? 'pass' : 'fail', `Dismiss message ${gone ? 'removes' : 'did not remove'} the toast by pointer; by keyboard it is ${escNote}`],
    }, 'ui/Toaster.svelte');
    // TL-5: toast fired while the dialog is animating open (from a library tile, motion on), through the product's toast module
    const ctx2 = await t.mkctx('desktop', { reducedMotion: 'no-preference' });
    const { page: p2, cdp: c2 } = await t.open(ctx2, BS + '/');
    await p2.locator('button[aria-label="Open The Count of Monte Cristo"]').click();
    await p2.evaluate(() => import('/src/lib/toast.js').then(m => m.toast.error('Conformance toast while opening')));
    await p2.waitForTimeout(1500);
    const i2 = await inspectToast(p2, c2, { textRe: /Conformance toast while opening/ });
    let ok2 = false, still2 = false;
    if (i2) { await p2.locator('button[aria-label="Dismiss message"]').last().click({ timeout: 3000 }).then(() => { ok2 = true; }).catch(() => {}); await p2.waitForTimeout(500); still2 = await dialogOpen(p2, '[role=dialog][data-dialog-content], gw-dialog > dialog[open]'); }
    t.record('overlay', 'Toast fired while the book dialog opens', { 'TL-5': [i2 && i2.onTop && ok2 && still2 ? 'pass' : 'fail', i2 ? `on top ${i2.onTop} (${i2.topAt}); Dismiss clickable ${ok2}; dialog ${still2 ? 'stayed open' : 'closed'} after the click. Fired via /src/lib/toast.js in the page` : 'toast not found'] }, 'lib/toast.js; ui/Toaster.svelte');
    t.record('overlay', 'Undo', NA(['TL-2', 'TL-6'], 'Bookshelf has no Undo toasts and its toaster never moves (ui/Toaster.svelte mounted once in App.svelte:181)'), 'App.svelte:181');
  },

  async 'cover flight over the dialog (TL-3)'(t) {
    // Judged by paint (lib/conform.mjs paintOver), not by hit testing: on a native modal the clone is outside the
    // dialog, so it is inert and elementFromPoint skips it even where it is drawn on top. The flight's animations are
    // paused and set to 25%, 50%, and 75% of their length, so the samples don't depend on timing.
    const ctx = await t.mkctx('desktop', { reducedMotion: 'no-preference' });
    const { page, cdp } = await t.open(ctx, BS + '/');
    await page.locator('button[aria-label="Open The Count of Monte Cristo"]').click();
    const seen = await page.waitForFunction(() => {
      const g = window.__gw;
      const c = [...document.body.children].find(e => e.matches('div.fixed[aria-hidden=true]') && e.querySelector('img') && e.className.includes('pointer-events-none'));
      const d = document.querySelector('[role=dialog][data-dialog-content], gw-dialog > dialog[open]');
      if (!c || !d || !c.getAnimations().length) return false;
      for (const a of c.getAnimations()) a.pause();
      g.flightEl = c; g.dlg = d; return true;
    }, null, { polling: 'raf', timeout: 4000 }).then(() => true).catch(() => false);
    if (!seen) { t.record('overlay', 'Cover flight (lib/coverFlight.js)', NA(['TL-3'], 'no flight seen with the dialog open'), 'lib/coverFlight.js:61'); return; }
    const samples = [];
    for (const f of [0.25, 0.5, 0.75]) {
      const at = await page.evaluate(async f => {
        const g = window.__gw, c = g.flightEl;
        for (const a of c.getAnimations()) a.currentTime = f * a.effect.getComputedTiming().endTime;
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const r = c.getBoundingClientRect(), d = g.dlg.getBoundingClientRect();
        const ix = Math.max(0, Math.min(r.right, d.right) - Math.max(r.left, d.left)), iy = Math.max(0, Math.min(r.bottom, d.bottom) - Math.max(r.top, d.top));
        return { over: Math.round(100 * ix * iy / (r.width * r.height)), top: c.matches(':popover-open') ? 'top layer' : 'z-index ' + getComputedStyle(c).zIndex };
      }, f);
      const po = await paintOver(page, cdp, { target: 'window.__gw.flightEl' });
      samples.push({ f, ...at, ok: !!po && !po.covers.length, note: paintNote(po) });
    }
    await page.evaluate(() => { for (const a of window.__gw.flightEl.getAnimations()) a.play(); });
    const on = samples.filter(s => s.ok).length;
    t.record('overlay', 'Cover flight (lib/coverFlight.js)', { 'TL-3': [on === samples.length ? 'pass' : 'fail', `clone painted on top in ${on}/${samples.length} paused samples while the dialog was open (clone in the ${samples[0].top}; ${samples.map(s => `${s.f * 100}%: ${s.over}% of it over the dialog's box, ${s.ok ? 'on top' : s.note}`).join('; ')}). Paint order, not hit testing: outside a native modal the clone is inert, and a hit test skips it`] }, 'lib/coverFlight.js:61');
  },

  async 'edit form cover button (hover-only camera)'(t) {
    const ctx = await t.mkctx();
    const { page } = await t.open(ctx, BS + '/book/3', { wait: 2000 });
    await page.locator(':is([role=dialog], dialog[open]) button[aria-label="More actions"]').click(); await page.waitForTimeout(300);
    await page.locator(':is([data-popover-content], gw-menu:popover-open) button', { hasText: /^\s*Edit\s*$/ }).click(); await page.waitForTimeout(800);
    const btn = page.locator(':is([role=dialog], dialog[open]) button[title="Change cover"]');
    if (!(await btn.count())) { t.record('hover', 'Edit form: change-cover camera', NA(['HT-1', 'HT-2'], 'cover button not found'), 'components/BookEditForm.svelte:207-229'); return; }
    await btn.evaluate(b => { const o = [...b.querySelectorAll('*')].find(e => /group-hover:opacity-100/.test(e.getAttribute('class') || '')); if (o) o.dataset.gwReveal = '1'; });
    const r = await hoverReveal(page, btn, '[data-gw-reveal]');
    const tctx = await t.mkctx('touch');
    const { page: tp } = await t.open(tctx, BS + '/book/3', { wait: 2000 });
    await tp.locator(':is([role=dialog], dialog[open]) button[aria-label="More actions"]').tap(); await tp.waitForTimeout(300);
    await tp.locator(':is([data-popover-content], gw-menu:popover-open) button', { hasText: /^\s*Edit\s*$/ }).tap(); await tp.waitForTimeout(800);
    const touch = await tp.evaluate(() => { const o = [...document.querySelectorAll(':is([role=dialog], dialog[open]) button[title="Change cover"] *')].find(e => /group-hover:opacity-100/.test(e.getAttribute('class') || '')); return o ? +getComputedStyle(o).opacity : null; });
    t.record('hover', 'Edit form: change-cover camera', {
      'HT-1': [r.focus?.shown ? 'pass' : 'fail', `camera opacity at rest ${r.rest?.op}, on hover ${r.hover?.op}, on keyboard focus ${r.focus?.op}`],
      'HT-2': [touch > 0.3 ? 'pass' : 'fail', `camera opacity on a touch phone ${touch} (the button still works on tap, but the cue that it changes the cover never shows)`],
    }, 'components/BookEditForm.svelte:207-229');
  },

  async 'filter sheet and More drawer (phone)'(t) {
    const ctx = await t.mkctx('touch');
    const { page, cdp } = await t.open(ctx, BS + '/');
    const R = await testDialog(page, cdp, { open: openBy(page, page.locator('button[aria-label="Open filters"]')), sel: '[role=dialog][data-dialog-content], gw-dialog > dialog[open]', label: 'filter sheet' });
    t.record('overlay', 'Filter sheet (ui/Sheet, bottom)', R, 'components/FilterBottomSheet.svelte:12; ui/Sheet.svelte');
    const { page: p2, cdp: c2 } = await t.open(ctx, BS + '/');
    const R2 = await testDialog(p2, c2, { open: openBy(p2, p2.locator('nav[aria-label="Sections"] button[aria-haspopup="dialog"]')), sel: '[role=dialog][data-dialog-content], gw-dialog > dialog[open]', label: 'More drawer' });
    t.record('overlay', 'More drawer (ui/Sheet, left)', R2, 'components/FilterDrawer.svelte:28; TabBar.svelte:35-45');
  },

  async 'wishlist tiles and sheet (wishlist routed)'(t) {
    const ctx = await t.mkctx();
    const books = Array.from({ length: 6 }, (_, i) => ({ id: 900 + i, title: `Wishlist book ${i + 1}`, author: 'Public Domain', cover_url: null, isbn: null }));
    await ctx.route('**/api/wishlist', r => r.fulfill({ json: { books } }));
    const { page, cdp } = await t.open(ctx, BS + '/wishlist');
    const cands = await scanClickables(page, cdp, { scope: 'main' });
    t.record('interactive', 'Wishlist page (/wishlist)', summarizeClickables(cands, 'wishlist'), 'pages/Wishlist.svelte:39-57 (/api/wishlist routed: the stub answers {})');
    const tile = page.locator(':is(div[role=button], button)', { hasText: 'Wishlist book 1' }).first();
    if (!(await tile.count())) { t.record('interactive', 'Wishlist tile', NA(['IE-2'], 'no tile rendered'), 'pages/Wishlist.svelte:51'); return; }
    const sheetOpen = () => dialogOpen(page, '[role=dialog][data-dialog-content], gw-dialog > dialog[open]');
    await tile.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(600); const byEnter = await sheetOpen();
    if (byEnter) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    await tile.focus(); await page.keyboard.press(' '); await page.waitForTimeout(600); const bySpace = await sheetOpen();
    if (bySpace) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    t.record('interactive', 'Wishlist tile (div role=button)', { 'IE-2': [byEnter && bySpace ? 'pass' : 'fail', `Enter opens the sheet: ${byEnter}; Space: ${bySpace}`] }, 'pages/Wishlist.svelte:51-57');
    const R = await testDialog(page, cdp, { open: openBy(page, tile), sel: '[role=dialog][data-dialog-content], gw-dialog > dialog[open]', label: 'wishlist sheet' });
    t.record('overlay', 'Wishlist detail sheet (ui/Sheet)', R, 'pages/Wishlist.svelte:80');
  },

  async 'bulk delete inline confirm (ConfirmButton)'(t) {
    const ctx = await t.mkctx();
    const { page } = await t.open(ctx, BS + '/');
    const writes = []; page.on('request', r => { if (r.method() !== 'GET') writes.push(r.method() + ' ' + new URL(r.url()).pathname); });
    await page.locator('button[aria-label="Open The Count of Monte Cristo"]').click({ modifiers: ['Shift'] }); await page.waitForTimeout(600);
    const del = page.locator('button', { hasText: /^\s*Delete\s*$/ }).last();
    if (!(await del.count())) { t.record('feedback', 'ConfirmButton (bulk delete)', NA(['IC-2', 'IC-3', 'IC-4', 'IC-5'], 'selection bar did not show Delete after Shift+click'), 'components/BulkActionBar.svelte:157'); return; }
    await del.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    const s = await page.evaluate(() => { const g = window.__gw; const a = g.deepActive(); const q = g.all().find(e => /Delete \d+\?/.test(e.textContent || '') && e.children.length === 0); let live = false; for (let n = q; n; n = g.up(n)) if (n.getAttribute && (n.getAttribute('aria-live') || /status|alert/.test(n.getAttribute('role') || ''))) live = true; return { q: q ? q.textContent.trim() : '', a: g.desc(a), live }; });
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    const esc = await page.evaluate(() => ({ q: window.__gw.all().some(e => /Delete \d+\?/.test(e.textContent || '') && e.children.length === 0 && window.__gw.visible(e)), a: window.__gw.desc(window.__gw.deepActive()) }));
    t.record('feedback', 'ConfirmButton (bulk delete)', {
      'IC-2': [s.q ? 'pass' : 'fail', `asks "${s.q}"`],
      'IC-3': [/Confirm|Delete/.test(s.a) && !esc.q ? 'pass' : 'fail', `focus after first activation on ${s.a}; Escape ${esc.q ? 'left the confirm up' : 'backed out'}, focus on ${esc.a}`],
      'IC-4': [s.live ? 'pass' : 'fail', s.live ? 'question in a live region' : 'question not announced (no live region; focus not moved to it)'],
      'IC-5': [writes.length ? 'fail' : 'pass', `${writes.length} write requests before confirming`],
    }, 'ui/ConfirmButton.svelte; components/BulkActionBar.svelte:157');
  },
};


// ================================================================================================================
// Snowlands: React 19 + Mantine 7.17, the repo's UI stub backend (admin user). Paths under frontend-react/src.
// GW_SNOWLANDS_URL: a branch served on another port (an adoption branch, before/after runs)
const SL = process.env.GW_SNOWLANDS_URL || 'http://127.0.0.1:8872';
// The exact pre-bundled module URLs the page already loaded (the bench's own Vite cache), so an in-page import gets
// the app's instance of React, Mantine, and the notifications store, not a second copy.
const depUrl = (page, name) => page.evaluate(n => performance.getEntriesByType('resource').map(e => e.name).find(u => u.includes('/deps/' + n + '.js')), name);
async function mantineNotify(page, message) {
  const u = await depUrl(page, '@mantine_notifications');
  await page.evaluate(([u, m]) => import(u).then(mod => mod.notifications.show({ message: m, autoClose: 8000 })), [u, message]);
}
// IE-1's composite exemption, proved by keyboard: the grid's one Tab stop is a row; ArrowDown moves focus to the next
// row, and Enter selects it (aria-selected). Returns { ok, note } for summarizeClickables.
async function proveRowGrid(page) {
  const start = await page.evaluate(() => { const r = document.querySelector('[role=grid] :is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row])[tabindex="0"]'); if (!r) return null; r.scrollIntoView({ block: 'center' }); r.focus(); return document.activeElement === r; });
  if (!start) return { ok: false, note: 'no row of a grid is in the Tab order' };
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150);
  const moved = await page.evaluate(() => { const a = document.activeElement; return a?.matches?.('[role=grid] :is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row])') && a.tabIndex === 0 && a.previousElementSibling ? a.querySelector('.card-name-link')?.textContent?.trim() || 'a row' : null; });
  await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  const sel = await page.evaluate(() => document.activeElement?.getAttribute('aria-selected'));
  const ok = !!moved && sel === 'true';
  return { ok, note: `focus a row, ArrowDown → ${moved ? `"${moved}"` : 'focus did not move to the next row'}; Enter → aria-selected ${sel}` };
}
// The same for a combobox with a listbox (APG): focus stays in the input; ArrowDown moves aria-activedescendant to the
// next option, and Enter acts on it (the palette closes).
async function proveListbox(page, scope) {
  const read = () => page.evaluate(sc => { const i = document.querySelector(sc + ' [role=combobox]'); const id = i?.getAttribute('aria-activedescendant'); const o = id && document.getElementById(id); return { focused: document.activeElement === i, id, opt: o?.getAttribute('role') === 'option' && o.closest('[role=listbox]')?.id === i.getAttribute('aria-controls'), sel: o?.getAttribute('aria-selected'), text: o?.textContent?.trim().slice(0, 30) }; }, scope);
  const a = await read();
  if (!a.focused) return { ok: false, note: 'focus is not on a combobox' };
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150);
  const b = await read();
  await page.keyboard.press('Enter'); await page.waitForTimeout(600);
  const closed = !(await page.evaluate(sc => !!document.querySelector(sc), scope));
  const ok = !!(a.opt && b.opt && a.id !== b.id && b.sel === 'true' && closed);
  return { ok, note: `active option "${a.text}" → ArrowDown → "${b.text}" (aria-selected ${b.sel}); Enter → palette ${closed ? 'closed (acted)' : 'still open'}` };
}
const MODAL = '.mantine-Modal-content[role=dialog], section[role=dialog].mantine-Modal-content, [role=dialog].mantine-Modal-content';
// Mantine's modal and drawer before Gate B; a native <dialog> (gw-dialog) after (snowlands gw/overlays)
const anyModal = '.mantine-Modal-content, .mantine-Drawer-content, gw-dialog > dialog[open]';
const SL_DLG = ':is(.mantine-Modal-content, gw-dialog > dialog[open])';
// Mantine's popover before; gw-popover after (snowlands gw/overlays-grid)
// not a Mantine input's own list inside a gw-popover (its Combobox is a Mantine Popover too): that is the popover's content, not it
const SL_POP = '.mantine-Popover-dropdown:not(gw-popover *), gw-popover:popover-open';
const snowlands = {
  async 'wishlist page: interactive elements and title tooltips'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, SL + '/', { wait: 2500 });
    const wl = await scanClickables(page, cdp);
    t.record('interactive', 'Wishlist page (/)', summarizeClickables(wl, 'wishlist', { composite: await proveRowGrid(page) }), 'pages/ShoppingPage.tsx, components/shopping/*');
    await page.reload(); await page.waitForTimeout(2500);
    t.record('interactive', 'Wishlist page (/)', summarizeTabWalk(await tabWalk(page, cdp, { max: 45 }), 'wishlist'), 'components/Layout.tsx, shopping/*');
    const titles = await titleTooltips(page);
    t.record('hover', 'title= tooltips (wishlist)', { 'HT-2': [titles.length ? 'fail' : 'pass', titleNote(titles, 'visible elements')] }, 'shopping/column-headers.tsx:19,40; cells/star-cell.tsx:49; cells/alert-cell.tsx:79');
  },

  async 'row actions: hover-revealed control and menu'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, SL + '/', { wait: 2500 });
    const row = page.locator(':is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row])').first();
    const btn = row.locator('button[aria-label="Card actions"]');
    const op = () => btn.evaluate(b => +getComputedStyle(b.closest('.row-action-idle') || b).opacity);
    await page.mouse.move(1, 1); await page.waitForTimeout(300); const rest = await op();
    await row.hover(); await page.waitForTimeout(400); const hov = await op();
    await page.mouse.move(1, 1); await page.waitForTimeout(300);
    await btn.focus(); await page.waitForTimeout(300); const foc = await op();
    const r = { rest: { op: rest }, hover: { op: hov } };
    const tctx = await t.mkctx('touch');
    const { page: tp } = await t.open(tctx, SL + '/', { wait: 2500 });
    const touch = await tp.evaluate(() => { const b = document.querySelector('button[aria-label="Card actions"], button[aria-label="More actions"]'); return b ? `${b.getAttribute('aria-label')} visible ${window.__gw.visible(b)}` : 'no row-action button in the phone layout'; });
    t.record('hover', 'Row "Card actions" (shown on row hover)', {
      'HT-1': [foc > 0.3 ? 'pass' : 'fail', `opacity at rest ${r.rest?.op}, on row hover ${r.hover?.op}, on keyboard focus ${foc} (index.css:663-670 has :focus-within)`],
      'HT-2': [/visible true/.test(touch) ? 'pass' : 'fail', `phone layout (390 px, touch): ${touch}`],
    }, 'shopping/cells/card-name-cell.tsx:236; index.css:663-670');
    await row.hover();
    const R = await testMenu(page, cdp, { trigger: btn, label: 'Card actions', isMenu: true });
    t.record('overlay', 'Row actions menu (Mantine Menu)', R, 'shopping/cells/card-name-cell.tsx:236');
  },

  async 'account menu'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, SL + '/', { wait: 2500 });
    const R = await testMenu(page, cdp, { trigger: page.locator('button[aria-label="Account menu"]'), label: 'Account menu', isMenu: true });
    t.record('overlay', 'Account menu (Mantine Menu)', R, 'components/UserMenu.tsx:38');
  },

  async 'store filter popover'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, SL + '/', { wait: 2500 });
    const R = await testMenu(page, cdp, { trigger: page.locator('button', { hasText: /All stores|of \d+ stores/ }).first(), label: 'Store filter', isMenu: false, contentSel: SL_POP });
    t.record('overlay', 'Store filter (Mantine Popover)', R, 'shopping/filters/StoreFilterPopover.tsx:115');
  },

  // The price grid's second overlay family (snowlands gw/overlays-grid): a popover in a row, a pick-one filter, the
  // phone filter sheet, the paste-a-list dialog, and the grid's shortcut keys behind a dialog. Each case matches the
  // Mantine overlay and the gw one, so both sides of an adoption run the same rows.
  async 'tag editor popover in a row'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, SL + '/', { wait: 2500 });
    const TAG = ':is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row]) button:is([aria-label^="Tags"], [aria-label="Add tags"])';
    const trig = page.locator(TAG).first();
    const R = await testMenu(page, cdp, { trigger: trig, label: 'Tag editor', isMenu: false, contentSel: SL_POP });
    t.record('overlay', 'Tag editor popover (row)', R, 'TagEditPopover.tsx:288; common/TagsCell.tsx:123');
    // POP-11: Tab goes on from its last control to the control after the trigger and it stays open (no trap, no close
    // on blur); Escape from there closes it with focus left in place. A click and keys inside it never select the row.
    // a fresh page: testMenu's modes (320 px reflow, forced colours) leave the first one changed
    { const { page } = await t.open(await t.mkctx(), SL + '/', { wait: 2500 }); const trig = page.locator(TAG).first();
    const st = () => page.evaluate(sel => { const g = window.__gw; const pop = g.all().filter(e => e.matches(sel) && g.visible(e)).pop(); const a = g.deepActive(); return { open: !!pop, inPop: !!(pop && a && g.within(a, pop)), a: a ? g.desc(a).slice(0, 40) : 'none', sel: document.querySelectorAll(':is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row])[aria-selected=true]').length }; }, SL_POP);
    await page.mouse.move(1, 1); await trig.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    const s0 = await st();
    await page.keyboard.type('zz s'); await page.waitForTimeout(200);
    await page.evaluate(sel => { const g = window.__gw; const pop = g.all().filter(e => e.matches(sel) && g.visible(e)).pop(); pop?.querySelector('input')?.click(); }, SL_POP);
    await page.waitForTimeout(200); const s1 = await st();
    let out = null, n = 0; for (; n < 30 && !out; n++) { await page.keyboard.press('Tab'); await page.waitForTimeout(60); const x = await st(); if (!x.inPop) out = x; }
    let esc = null; if (out && out.open) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); esc = await st(); }
    const ok = s0.inPop && s1.sel === 0 && out && out.open && !/body/i.test(out.a) && esc && !esc.open && esc.a === out.a;
    t.record('overlay', 'Tag editor popover (row)', { 'POP-11': [ok ? 'pass' : 'fail', `Enter → focus ${s0.inPop ? 'inside' : 'outside'}; typing "zz s" and a click inside → ${s1.sel} rows selected; Tab ×${n} → ${out ? out.a : 'never left (trapped)'}, popover ${out ? (out.open ? 'still open' : 'closed') : '-'}; Escape there → ${esc ? (esc.open ? 'open' : 'closed') + ', focus on ' + esc.a : '-'}`] }, 'TagEditPopover.tsx:288'); }
  },

  async 'pick-one filter (Orders)'(t) {
    const ctx = await t.mkctx('desktop', { viewport: { width: 1440, height: 900 } });
    const { page, cdp } = await t.open(ctx, SL + '/', { wait: 2500 });
    const R = await testMenu(page, cdp, { trigger: page.getByRole('button', { name: 'Orders', exact: true }).first(), label: 'Orders filter', isMenu: true });
    t.record('overlay', 'Orders filter (pick-one)', R, 'shopping/filters/FilterBar.tsx:80 (FilterButton)');
  },

  async 'phone filter sheet'(t) {
    const ctx = await t.mkctx('touch');
    const { page, cdp } = await t.open(ctx, SL + '/', { wait: 2500 });
    const R = await testDialog(page, cdp, { open: openBy(page, page.getByRole('button', { name: 'Filters', exact: true }).first()), sel: anyModal, label: 'Filters sheet' });
    t.record('overlay', 'Filters sheet (phone)', R, 'shopping/filters/MobileFilterSheet.tsx:102');
  },

  async 'paste-a-list dialog and the grid shortcuts behind it'(t) {
    const ctx = await t.mkctx('desktop', { viewport: { width: 1440, height: 900 } });
    const { page, cdp } = await t.open(ctx, SL + '/', { wait: 2500 });
    const btn = page.getByRole('button', { name: 'Paste a list' }).first();
    const R = await testDialog(page, cdp, { open: openBy(page, btn), sel: anyModal, label: 'Paste a list' });
    t.record('overlay', 'Paste a list (BulkEdit)', R, 'BulkEditModal.tsx:329');
    // DLG-2 for keys: with rows selected and the dialog open, the grid's shortcuts (s stars, Delete removes) must not
    // act on the rows behind it
    // a fresh page: testDialog's modes leave the first one changed
    { const { page } = await t.open(await t.mkctx('desktop', { viewport: { width: 1440, height: 900 } }), SL + '/', { wait: 2500 }); const btn = page.getByRole('button', { name: 'Paste a list' }).first();
    const rows = () => page.evaluate(() => document.querySelectorAll(':is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row])').length);
    const n0 = await rows();
    const r1 = page.locator(':is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row])').nth(1);
    const pt = await r1.evaluate(row => { for (const td of row.querySelectorAll(':scope > td, :scope > [data-gw-part=ledger-cell]')) { const b = td.getBoundingClientRect(); if (b.right > innerWidth) continue; const x = b.left + b.width / 2, y = b.top + b.height / 2; if (document.elementFromPoint(x, y) === td) return [x, y]; } return null; });
    if (pt) await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(300);
    const selected = await page.evaluate(() => document.querySelectorAll(':is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row])[aria-selected=true]').length);
    // the shortcuts dialog (?): with a row selected the toolbar becomes the bulk bar, so Paste a list isn't there
    void btn; await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('?'); await page.waitForTimeout(800);
    const up = await dialogOpen(page, anyModal);
    const toasts = () => page.evaluate(() => [...document.querySelectorAll('.mantine-Notification-root')].map(e => e.textContent.trim().slice(0, 40)));
    const before = await toasts();
    await page.keyboard.press('s'); await page.waitForTimeout(500); await page.keyboard.press('Delete'); await page.waitForTimeout(700);
    const after = (await toasts()).filter(x => !before.includes(x));
    const n1 = await rows();
    const ok = selected > 0 && up && !after.some(x => /^(Starred|Unstarred|Removed)/.test(x)) && n1 === n0;
    t.record('overlay', 'Grid shortcuts behind a dialog', { 'DLG-2': [up && selected ? (ok ? 'pass' : 'fail') : 'n/a', `${selected} row selected; shortcuts dialog (?) ${up ? 'open' : 'did not open'}; s then Delete inside it → new toasts: ${after.length ? after.join(' | ') : 'none'}; rows ${n0} → ${n1}`] }, 'shopping/use-keyboard-shortcuts.tsx:96-108; ui/KeyboardHelpModal.tsx'); }
  },

  // Decks and Collection, each as one family (snowlands gw/decks-collection). Mantine and gw selectors both match, so
  // main and the branch run the same rows.
  async 'deck card menu'(t) {
    const ctx = await t.mkctx('desktop', { viewport: { width: 1440, height: 900 } });
    const { page, cdp } = await t.open(ctx, SL + '/decks', { wait: 2500 });
    const R = await testMenu(page, cdp, { trigger: page.getByRole('button', { name: 'Deck options menu' }).first(), label: 'Deck options', isMenu: true });
    t.record('overlay', 'Deck card menu (Decks)', R, 'decks/DeckCard.tsx:209');
    // choosing an item from the keyboard must not also open the deck (the menu sits on a clickable tile)
    { const { page } = await t.open(await t.mkctx('desktop', { viewport: { width: 1440, height: 900 } }), SL + '/decks', { wait: 2500 });
    const trig = page.getByRole('button', { name: 'Deck options menu' }).first();
    await trig.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    const item = page.getByRole('menuitem', { name: 'Copy mainboard' });
    const had = await item.count();
    if (had) { await item.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(800); }
    const path = new URL(page.url()).pathname;
    t.record('overlay', 'Deck card menu (Decks)', { 'POP-6': [had ? (path === '/decks' ? 'pass' : 'fail') : 'n/a', `Enter on "Copy mainboard" → page ${path}`] }, 'decks/DeckCard.tsx:209'); }
  },

  async 'sim analysis dialog and swaps over it'(t) {
    // the dialog opens from a badge on a clickable deck tile: a press on its backdrop must not reach the tile (on main
    // the Mantine Modal sat inside the tile, and React bubbled the overlay's click to it, which opened the deck)
    { const { page } = await t.open(await t.mkctx('desktop', { viewport: { width: 1440, height: 900 } }), SL + '/decks', { wait: 2500 });
    await page.getByText(/^sim: 2 open$/i).first().click(); await page.waitForTimeout(800);
    const up = await dialogOpen(page, anyModal);
    await page.mouse.click(6, 6); await page.waitForTimeout(1000);
    const path = new URL(page.url()).pathname;
    t.record('overlay', 'Sim analysis (Decks)', { 'DLG-2': [up ? (path === '/decks' ? 'pass' : 'fail') : 'n/a', `opened ${up}; a press on the backdrop → page ${path}`] }, 'decks/SimAnalysis.tsx:218; decks/DeckCard.tsx'); }
    const ctx = await t.mkctx('desktop', { viewport: { width: 1440, height: 900 } });
    const { page, cdp } = await t.open(ctx, SL + '/decks', { wait: 2500 });
    // the badge is a button on the branch (the opener DLG-7 returns to), text in a Mantine Badge on main
    const badge = page.getByRole('button', { name: /^sim: 2 open$/i }).or(page.getByText(/^sim: 2 open$/i)).first();
    const R = await testDialog(page, cdp, { open: openBy(page, badge), sel: anyModal, label: 'Sim analysis' });
    t.record('overlay', 'Sim analysis (Decks)', R, 'decks/SimAnalysis.tsx:218');
    // TL-7: a dialog over a dialog; one Escape closes only the top one
    { const { page } = await t.open(await t.mkctx('desktop', { viewport: { width: 1440, height: 900 } }), SL + '/decks', { wait: 2500 });
    const n = () => page.evaluate(sel => window.__gw.all().filter(e => e.matches(sel) && window.__gw.visible(e)).length, anyModal);
    await page.getByText(/^sim: 2 open$/i).first().click(); await page.waitForTimeout(700);
    await page.getByRole('button', { name: 'Review swaps' }).click(); await page.waitForTimeout(900);
    const n0 = await n(); await page.keyboard.press('Escape'); await page.waitForTimeout(500); const n1 = await n();
    const err = await page.evaluate(() => !!document.body.textContent.match(/Something went wrong/));
    t.record('overlay', 'Sim analysis (Decks)', { 'TL-7': [n0 === 2 && n1 === 1 && !err ? 'pass' : 'fail', `swaps over the analysis: ${n0} dialogs open; Escape → ${n1}${err ? '; the page crashed' : ''}`] }, 'decks/SimAnalysis.tsx:174; decks/SimSwapsModal.tsx:27'); }
  },

  async 'deck view: archetype popover and bracket pick-one'(t) {
    const ctx = await t.mkctx('desktop', { viewport: { width: 1440, height: 900 } });
    const { page, cdp } = await t.open(ctx, SL + '/decks/stubAtraxa01', { wait: 2500 });
    const R = await testMenu(page, cdp, { trigger: page.getByRole('button', { name: 'Counters', exact: true }).or(page.getByText('Counters', { exact: true })).first(), label: 'Archetype', isMenu: false, contentSel: SL_POP });
    t.record('overlay', 'Archetype popover (deck view)', R, 'deck-view/DeckViewHeader.tsx:146');
    { const { page, cdp } = await t.open(await t.mkctx('desktop', { viewport: { width: 1440, height: 900 } }), SL + '/decks/stubAtraxa01', { wait: 2500 });
    const R = await testMenu(page, cdp, { trigger: page.getByRole('button', { name: /^Bracket \d$/ }).or(page.getByText(/^Bracket \d$/)).first(), label: 'Bracket', isMenu: true });
    t.record('overlay', 'Bracket pick-one (deck view)', R, 'deck-view/DeckViewHeader.tsx:185'); }
  },

  async 'collection: upload, add tracker, and delete tracker dialogs'(t) {
    const mk = () => t.mkctx('desktop', { viewport: { width: 1440, height: 900 } });
    { const { page, cdp } = await t.open(await mk(), SL + '/collection', { wait: 2500 });
    const R = await testDialog(page, cdp, { open: openBy(page, page.getByRole('button', { name: 'Upload CSV' }).first()), sel: anyModal, label: 'Upload CSV' });
    t.record('overlay', 'Upload CSV (Collection)', R, 'CollectionPage.tsx:567'); }
    { const { page, cdp } = await t.open(await mk(), SL + '/collection', { wait: 2500 });
    const R = await testDialog(page, cdp, { open: openBy(page, page.getByText('Add tracker', { exact: true }).first()), sel: anyModal, label: 'Add tracker' });
    t.record('overlay', 'Add tracker (Collection)', R, 'collection/AddTrackerModal.tsx:172'); }
    { const { page, cdp } = await t.open(await mk(), SL + '/collection', { wait: 2500 });
    await page.getByRole('tab', { name: 'Aetherdrift' }).click(); await page.waitForTimeout(1500);
    const R = await testDialog(page, cdp, { open: openBy(page, page.getByRole('button', { name: 'Delete tracker' }).first()), sel: anyModal, label: 'Delete tracker' });
    t.record('overlay', 'Delete tracker confirm (Collection)', R, 'collection/TrackerView.tsx:233'); }
  },

  async 'tracker: card menu and tag popover'(t) {
    const mk = () => t.mkctx('desktop', { viewport: { width: 1440, height: 900 } });
    { const { page, cdp } = await t.open(await mk(), SL + '/collection', { wait: 2500 });
    await page.getByRole('tab', { name: 'Aetherdrift' }).click(); await page.waitForTimeout(1500);
    const R = await testMenu(page, cdp, { trigger: page.getByRole('button', { name: /^More actions for/ }).first(), label: 'Tracker card menu', isMenu: true });
    t.record('overlay', 'Tracker card menu (Collection)', R, 'collection/TrackerSpoilerGrid.tsx:405'); }
    { const { page, cdp } = await t.open(await mk(), SL + '/collection', { wait: 2500 });
    await page.getByRole('tab', { name: 'Aetherdrift' }).click(); await page.waitForTimeout(1500);
    await page.getByRole('button', { name: /^Select$/ }).click(); await page.waitForTimeout(300);
    await page.getByRole('button', { name: /Select all shown/ }).click(); await page.waitForTimeout(300);
    const R = await testMenu(page, cdp, { trigger: page.getByRole('button', { name: 'Tag', exact: true }), label: 'Tracker tag', isMenu: false, contentSel: SL_POP });
    t.record('overlay', 'Tracker tag popover (Collection)', R, 'collection/TrackerBulkBar.tsx:87'); }
  },

  async 'tooltips: Mantine Tooltip on the store header and pinned-printings badge'(t) {
    const ctx = await t.mkctx();
    const { page } = await t.open(ctx, SL + '/', { wait: 2500 });
    const tip = () => page.evaluate(() => { const g = window.__gw; const el = g.all().find(e => e.getAttribute('role') === 'tooltip' && g.visible(e)); return el ? { text: el.textContent.trim().slice(0, 40), id: el.id } : null; });
    // the store column sort buttons carry a Tooltip with the full store name
    const head = page.locator(':is(th, [data-gw-part=ledger-head] [role=columnheader]) button').filter({ hasNot: page.locator('svg') }).first();
    const cand = await page.evaluate(() => [...document.querySelectorAll(':is(th, [data-gw-part=ledger-head] [role=columnheader]) button')].map((b, i) => [i, b.textContent.trim()]).slice(0, 30));
    let trig = null, idx = -1;
    for (const [i] of cand) { const b = page.locator(':is(th, [data-gw-part=ledger-head] [role=columnheader]) button').nth(i); await b.hover({ timeout: 1500 }).catch(() => {}); await page.waitForTimeout(450); const tt = await tip(); if (tt) { trig = b; idx = i; break; } }
    if (!trig) { t.record('hover', 'Store header Tooltip', NA(['HT-1', 'HT-2', 'HT-3', 'HT-4', 'HT-5', 'HT-6'], 'no header button showed a tooltip on hover'), 'shopping/headers/store-header.tsx:78'); }
    else {
      const onHover = await tip();
      const desc = await trig.evaluate(b => { const id = b.getAttribute('aria-describedby'); return id ? (document.getElementById(id)?.textContent || 'dangling') : null; });
      // HT-4: move onto the tooltip
      const box = await page.evaluate(() => { const el = window.__gw.all().find(e => e.getAttribute('role') === 'tooltip' && window.__gw.visible(e)); const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await page.mouse.move(box[0], box[1], { steps: 4 }); await page.waitForTimeout(400);
      const hoverable = !!(await tip());
      await trig.hover(); await page.waitForTimeout(450);
      await page.waitForTimeout(3000); const persists = !!(await tip());
      await page.keyboard.press('Escape'); await page.waitForTimeout(300); const escHidden = !(await tip());
      await page.mouse.move(1, 1); await page.waitForTimeout(400);
      await trig.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); await page.waitForTimeout(500);
      const onFocus = await tip();
      const tctx = await t.mkctx('desktop', { hasTouch: true, isMobile: true });
      const { page: tp } = await t.open(tctx, SL + '/', { wait: 2500 });
      await tp.locator(':is(th, [data-gw-part=ledger-head] [role=columnheader]) button').nth(idx).tap({ timeout: 3000 }).catch(() => {}); await tp.waitForTimeout(500);
      const onTap = await tp.evaluate(() => !!window.__gw.all().find(e => e.getAttribute('role') === 'tooltip' && window.__gw.visible(e)));
      t.record('hover', 'Store header Tooltip (Mantine)', {
        'HT-1': [onFocus ? 'pass' : 'fail', `"${onHover.text}" shows on hover; on keyboard focus: ${onFocus ? 'shown' : 'not shown'} (Mantine Tooltip events default focus:false)`],
        'HT-2': [onTap ? 'pass' : 'fail', `on a touch tap (1280 px, coarse pointer): ${onTap ? 'shown' : 'not shown'}`],
        'HT-3': [escHidden ? 'pass' : 'fail', `Escape ${escHidden ? 'hid' : 'did not hide'} it`],
        'HT-4': [hoverable ? 'pass' : 'fail', `pointer moved onto the tooltip: ${hoverable ? 'stayed' : 'disappeared'} (plain label repeating a truncated name)`],
        'HT-5': [desc ? 'pass' : 'fail', `trigger aria-describedby while open → ${desc ? '"' + desc.slice(0, 30) + '"' : 'none'}`],
        'HT-6': [persists ? 'pass' : 'fail', `still shown after 3 s of hover: ${persists}`],
      }, 'shopping/headers/store-header.tsx:78');
      t.record('hover', 'Store header Tooltip (Mantine)', await hoverModes(page, { show: async () => { await page.locator(':is(th, [data-gw-part=ledger-head] [role=columnheader]) button').nth(idx).hover({ timeout: 3000 }).catch(() => {}); }, hide: async () => { await page.mouse.move(1, 1); await page.keyboard.press('Escape'); await page.waitForTimeout(400); }, sel: '[role=tooltip]', label: 'store header Tooltip' }), 'shopping/headers/store-header.tsx:78');
    }
    // pinned-printings badge: a Tooltip on a non-focusable span
    await page.mouse.move(1, 1);
    const badge = page.locator('span[aria-label$="pinned printings"], span[aria-label$="pinned printing"]').first();
    if (await badge.count()) {
      const focusable = await badge.evaluate(e => e.tabIndex >= 0);
      t.record('hover', 'Pinned-printings badge Tooltip (Mantine)', { 'HT-1': [focusable ? 'pass' : 'fail', `trigger is a span, tabIndex ${focusable ? '≥0' : '-1'}: the tooltip has no keyboard path`] }, 'shopping/cells/extra-printings-badge.tsx:53');
    }
  },

  async 'CardNameLink and CardInfoPopup (bargains)'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, SL + '/bargains', { wait: 2500 });
    const link = page.locator('.card-name-link').first();
    if (!(await link.count())) { t.record('interactive', 'CardNameLink', NA(['IE-1', 'IE-2'], 'no .card-name-link on /bargains'), 'common/CardNameLink.tsx:43-53'); return; }
    const name = await link.textContent();
    const info = await link.evaluate(e => ({ tab: e.tabIndex, role: e.getAttribute('role') || (e.tagName === 'BUTTON' ? 'button (native)' : null) }));
    const popupOpen = () => dialogOpen(page, anyModal);
    await link.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(700); const byEnter = await popupOpen();
    if (byEnter) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    await link.focus(); await page.keyboard.press(' '); await page.waitForTimeout(700); const bySpace = await popupOpen();
    if (bySpace) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    await link.click(); await page.waitForTimeout(700); const byClick = await popupOpen();
    if (byClick) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    t.record('interactive', 'CardNameLink (/bargains)', {
      'IE-1': [info.tab >= 0 ? 'pass' : 'fail', `"${name.trim()}": role=${info.role}, tabIndex ${info.tab}`],
      'IE-2': [byEnter && bySpace ? 'pass' : 'fail', `click opens CardInfoPopup: ${byClick}; Enter: ${byEnter}; Space: ${bySpace}`],
      'IE-5': [/^button/.test(info.role || '') ? 'pass' : 'fail', `role ${info.role}; it opens a dialog in place, so button is right`],
    }, 'common/CardNameLink.tsx:43-53; shopping/cells/card-info-sheet.tsx:21');
    const R = await testDialog(page, cdp, { open: openBy(page, link), sel: anyModal, label: 'CardInfoPopup' });
    t.record('overlay', 'CardInfoPopup (Mantine Modal)', R, 'common/CardInfoPopup.tsx:238');
    const bg = await scanClickables(page, cdp);
    t.record('interactive', 'Bargains page (/bargains)', summarizeClickables(bg, 'bargains', { composite: await proveRowGrid(page) }), 'pages/BargainHunterPage.tsx');
  },

  async 'keyboard help modal'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, SL + '/', { wait: 2500 });
    await page.evaluate(() => document.activeElement?.blur());
    const R = await testDialog(page, cdp, { open: openByKey(page, '?'), sel: anyModal, label: 'Keyboard shortcuts' });
    t.record('overlay', 'KeyboardHelpModal (Mantine Modal)', R, 'components/ui/KeyboardHelpModal.tsx:66-130');
  },

  async 'command palette (clickable rows)'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, SL + '/orders', { wait: 2500 });
    await page.keyboard.press('Control+k'); await page.waitForTimeout(700);
    if (!(await dialogOpen(page, anyModal))) { t.record('interactive', 'CommandPalette rows', NA(['IE-1'], 'palette did not open on Ctrl+K'), 'components/CommandPalette.tsx:332-357'); return; }
    const pc = await scanClickables(page, cdp, { scope: SL_DLG });
    const ax = await page.evaluate(sc => { const i = document.querySelector(sc + ' input'); return { label: i?.getAttribute('aria-label'), labelledby: i?.getAttribute('aria-labelledby'), role: i?.getAttribute('role'), ad: i?.getAttribute('aria-activedescendant') }; }, SL_DLG);
    const proof = await proveListbox(page, SL_DLG);
    t.record('interactive', 'CommandPalette result rows', summarizeClickables(pc, 'command palette', { composite: proof }), 'components/CommandPalette.tsx:332-357');
    if (await dialogOpen(page, anyModal)) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
    else { await page.goto(SL + '/orders'); await page.waitForTimeout(2500); }
    const R = await testDialog(page, cdp, { open: openByKey(page, 'Control+k'), sel: anyModal, label: 'Command palette' });
    R['DLG-1'][1] += `; its input: aria-label ${ax.label}, role ${ax.role}, aria-activedescendant ${ax.ad}`;
    t.record('overlay', 'CommandPalette (Mantine Modal)', R, 'components/CommandPalette.tsx:191');
  },

  async 'league standings (clickable div)'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, SL + '/league', { wait: 2500 });
    t.record('interactive', 'League page (/league)', summarizeClickables(await scanClickables(page, cdp), 'league'), 'pages/LeaguePage.tsx:147 (StandingRow), :180 (Back)');
  },

  async 'undo toast from inside a modal (TL-1, TL-2, FB)'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, SL + '/', { wait: 2500 });
    await markLiveRegions(page);
    const row = page.locator(':is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row])').nth(1);
    const label = (await row.locator('.card-name-link').first().textContent().catch(() => '')).trim();
    // select a row (click its empty price area), open the shortcuts modal, press Delete: the Undo toast fires with the modal open
    // a row selects on a click on a plain cell (not its name, price link, or controls)
    const selectRow = async (r) => { const pt = await r.evaluate(row => { for (const td of row.querySelectorAll(':scope > td, :scope > [data-gw-part=ledger-cell]')) { const b = td.getBoundingClientRect(); if (b.right > innerWidth) continue; const x = b.left + b.width / 2, y = b.top + b.height / 2; if (document.elementFromPoint(x, y) === td) return [x, y]; } return null; }); if (pt) await page.mouse.click(pt[0], pt[1]); await page.waitForTimeout(300); };
    // Delete, then ? within the toast's 5 s: the toast is up when the modal opens over it. (Delete pressed inside the
    // modal used to raise it, but the grid's shortcuts must not act behind a dialog: DLG-2, 'Grid shortcuts behind a
    // dialog', so this no longer depends on that.)
    await selectRow(row);
    await page.keyboard.press('Delete'); await page.waitForTimeout(300);
    await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('?'); await page.waitForTimeout(700);
    const modalUp = await dialogOpen(page, anyModal);
    const info = await inspectToast(page, cdp, { textRe: /^Removed\b/ });
    if (!modalUp || !info) { t.record('overlay', 'Undo toast from a modal', NA(['TL-1', 'TL-2'], `modal up ${modalUp}; toast ${!!info}: could not raise the Undo toast with the modal open`), 'hooks/useWishlistApi.ts:138-238'); return; }
    let tab = false; for (let k = 0; k < 30 && !tab; k++) { await page.keyboard.press('Tab'); tab = await page.evaluate(() => window.__gw.within(window.__gw.deepActive(), window.__gw.toast)); }
    const undo = page.locator('.mantine-Notifications-root button', { hasText: 'Undo' }).last();
    let clicked = true; await undo.click({ timeout: 3000 }).catch(() => { clicked = false; });
    await page.waitForTimeout(600);
    const still = await dialogOpen(page, anyModal);
    const restored = await page.evaluate(l => [...document.querySelectorAll(':is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row]) .card-name-link')].some(e => e.textContent.trim() === l), label);
    t.record('overlay', 'Undo toast from the shortcuts modal', { 'TL-1': [info.onTop && clicked && tab && still ? 'pass' : 'fail', `toast raised just before the modal opened; on top ${info.onTop} (${info.topAt}); Undo clicked ${clicked}, row back ${restored}, modal ${still ? 'stayed open' : 'closed'}; Undo reached by Tab ${tab} (Mantine traps Tab in the modal)`] }, 'hooks/useWishlistApi.ts:138-238; common/UndoMessage.tsx; App.tsx:88');
    t.record('feedback', 'Mantine Notifications (Undo toast)', {
      'FB-1': [info.live && info.live.born === 'before' ? 'pass' : 'fail', `text in ${info.live ? info.live.desc : 'no live region'}${info.live && info.live.born !== 'before' ? ' (role=alert born with the message; the container has no live region)' : ''}`],
      'FB-2': [info.onTop && info.inView ? 'pass' : 'fail', `topmost at its centre ${info.onTop}; in view ${info.inView}`],
    }, 'App.tsx:88; common/UndoMessage.tsx:9-15');
    // TL-2: Undo after the modal closes
    if (still) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    const row2 = page.locator(':is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row])').nth(2);
    const label2 = (await row2.locator('.card-name-link').first().textContent().catch(() => '')).trim();
    await selectRow(row2); await page.keyboard.press('Delete'); await page.waitForTimeout(300);
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('?'); await page.waitForTimeout(600);
    await page.keyboard.press('Escape'); await page.waitForTimeout(600);
    const closed = !(await dialogOpen(page, anyModal));
    let c2 = true; await page.locator('.mantine-Notifications-root button', { hasText: 'Undo' }).last().click({ timeout: 3000 }).catch(() => { c2 = false; });
    await page.waitForTimeout(600);
    const back2 = await page.evaluate(l => [...document.querySelectorAll(':is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row]) .card-name-link')].some(e => e.textContent.trim() === l), label2);
    t.record('overlay', 'Undo toast after its modal closes', { 'TL-2': [closed && c2 && back2 ? 'pass' : 'fail', `modal closed ${closed}; Undo clicked ${c2}; "${label2}" back ${back2}`] }, 'hooks/useWishlistApi.ts');
    // FB-3, FB-4, FB-5, FB-6 outside a modal
    const row3 = page.locator(':is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row])').nth(3);
    await selectRow(row3);
    const focusBefore = await page.evaluate(() => { window.__gw.f4 = window.__gw.deepActive(); return window.__gw.desc(window.__gw.f4); });
    await page.keyboard.press('Delete'); await page.waitForTimeout(500);
    const t3 = await inspectToast(page, cdp, { textRe: /^Removed\b/ });
    const focusAfter = await page.evaluate(() => window.__gw.desc(window.__gw.deepActive()));
    // When the focused element is the row Delete removed, where focus goes is the removal's doing, not the toast's:
    // then FB-4 asks only that the toast didn't take it.
    const removed = await page.evaluate(() => { const g = window.__gw; return g.f4 !== document.body && !g.f4.isConnected ? { inToast: g.within(g.deepActive(), g.toast) } : null; });
    const tabbable = await page.evaluate(() => { const g = window.__gw; const b = g.all().filter(e => e.tagName === 'BUTTON' && /Undo/.test(e.textContent) && g.visible(e)).pop(); if (!b) return 'no Undo button'; let hidden = false; for (let n = b; n; n = g.up(n)) if (n.inert || (n.getAttribute && n.getAttribute('aria-hidden') === 'true')) hidden = true; return `tabIndex ${b.tabIndex}, ${hidden ? 'inside inert/aria-hidden' : 'not hidden'}`; });
    // Tab forward from the top of the page, as fast as keys go, while the 5 s toast is up
    let reach = false, presses = 0; const t0 = Date.now(); await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
    while (!reach && presses < 400 && Date.now() - t0 < 4500) { await page.keyboard.press('Tab'); presses++; reach = await page.evaluate(() => /Undo/.test(window.__gw.deepActive()?.textContent || '')); }
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    const toastBox = await page.locator('.mantine-Notification-root').last().boundingBox({ timeout: 1500 }).catch(() => null);
    if (toastBox) await page.mouse.move(toastBox.x + 10, toastBox.y + 10);
    await page.waitForTimeout(6500);
    const lasted = !!(await inspectToast(page, cdp, { textRe: /^Removed\b/ }));
    const close = await page.evaluate(() => !!document.querySelector('.mantine-Notification-root .mantine-Notification-closeButton'));
    t.record('feedback', 'Mantine Notifications (Undo toast)', {
      'FB-3': [t3 && t3.buttons.some(b => /Undo/.test(b)) && reach ? 'pass' : 'fail', `Undo is a named button: ${t3 ? t3.buttons.join(', ') : 'no toast'} (${tabbable}); Tab from the top of the page ${reach ? `reached it after ${presses} presses (${secs} s at machine speed)` : `didn't reach it in ${presses} presses before the toast's 5 s ran out`}`],
      'FB-4': [(removed ? !removed.inToast : focusBefore === focusAfter || /body/.test(focusAfter) && /body/.test(focusBefore)) ? 'pass' : 'fail', `focus before ${focusBefore}, after ${focusAfter}${removed ? ` (the focused row was the one removed; focus ${removed.inToast ? 'went into' : 'did not go to'} the toast)` : ''}`],
      'FB-5': [lasted ? 'pass' : 'fail', `autoClose 5000; with the pointer on it for 6.5 s it ${lasted ? 'stayed' : 'went'}${lasted ? '' : ' (useWishlistApi.ts:190 runs its own 5 s timer that hides the toast and commits, so hover cannot pause it)'}`],
      'FB-6': [close ? 'pass' : 'fail', close ? 'close control present' : 'withCloseButton: false; no close control, and Escape doesn\'t reach it'],
    }, 'hooks/useWishlistApi.ts:138-238');
    t.record('overlay', 'Toast region', NA(['TL-6'], 'Mantine\'s Notifications container never moves'), 'App.tsx:88');
    t.record('overlay', 'Flights', NA(['TL-3'], 'Snowlands has no element flown across the page over a dialog'), '');
  },

  async 'toast over CardInfoPopup and while a modal opens (TL-1, TL-5)'(t) {
    const ctx = await t.mkctx('desktop', { reducedMotion: 'no-preference' });
    const { page, cdp } = await t.open(ctx, SL + '/bargains', { wait: 2500 });
    await page.locator('.card-name-link').first().click(); await page.waitForTimeout(800);
    await mantineNotify(page, 'Conformance toast over the card popup');
    await page.waitForTimeout(700);
    const i1 = await inspectToast(page, cdp, { textRe: /Conformance toast over the card popup/ });
    t.record('overlay', 'Toast over CardInfoPopup (zIndex 1000)', { 'TL-1': [i1 && i1.onTop ? 'pass' : 'fail', i1 ? `toast on top ${i1.onTop}; topmost at its centre: ${i1.topAt} (fired via the app's @mantine/notifications instance)` : 'toast not found'] }, 'common/CardInfoPopup.tsx:238 (zIndex 1000) vs Notifications z 400');
    await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('?');
    await mantineNotify(page, 'Conformance toast while opening');
    await page.waitForTimeout(1200);
    const i2 = await inspectToast(page, cdp, { textRe: /Conformance toast while opening/ });
    let click = false;
    if (i2) { const b = await page.locator('.mantine-Notification-root', { hasText: 'Conformance toast while opening' }).boundingBox(); if (b) { await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); click = true; } }
    await page.waitForTimeout(500);
    const still = await dialogOpen(page, anyModal);
    t.record('overlay', 'Toast fired while the shortcuts modal opens', { 'TL-5': [i2 && i2.onTop && still ? 'pass' : 'fail', i2 ? `on top ${i2.onTop}; a click on the toast ${still ? 'kept' : 'closed'} the modal (no action on this toast)` : 'toast not found'] }, 'KeyboardHelpModal.tsx; App.tsx:88');
  },

  async 'Select inside PreferencesModal (TL-4, TL-7)'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, SL + '/', { wait: 2500 });
    const row = page.locator(':is([data-table-row], [data-gw-part=ledger-body] [data-gw-part=ledger-row])').first();
    await row.hover(); await row.locator('button[aria-label="Card actions"]').click(); await page.waitForTimeout(400);
    await page.locator('[role=menuitem]:visible', { hasText: 'Choose printing' }).click(); await page.waitForTimeout(900);
    if (!(await dialogOpen(page, anyModal))) { t.record('overlay', 'Select in PreferencesModal', NA(['TL-4', 'TL-7'], 'PreferencesModal did not open'), 'components/PreferencesModal.tsx:360'); return; }
    // a native select (gw-select, through Snowlands' ui/Select) where there is one: Condition moved on 2026-12-22
    const nat = page.locator(SL_DLG + ' select[data-gw-part=select]').first();
    if (await nat.count()) {
      const label = await nat.evaluate(s => s.labels?.[0]?.textContent || s.getAttribute('aria-label'));
      const base = await nat.evaluate(s => getComputedStyle(s).appearance === 'base-select');
      const isOpen = () => nat.evaluate(s => { try { return s.matches(':open'); } catch { return false; } });
      if (!base) { t.record('overlay', `Select "${label}" in PreferencesModal`, NA(['TL-4', 'TL-7'], 'native select without base-select: the OS draws the list, which headless Chrome does not keep open (Groundwork fixtures cover the OS list)'), 'components/PreferencesModal.tsx'); return; }
      await nat.click(); await page.waitForTimeout(400);
      const o = await nat.evaluate(s => { const opts = [...s.options].filter(x => !x.hidden && !x.disabled); const last = opts[opts.length - 1]; const r = last.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { n: opts.length, text: last.textContent.trim(), value: last.value, on: !!h && (h === last || last.contains(h)), x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      const opened = await isOpen();
      await page.mouse.click(o.x, o.y); await page.waitForTimeout(400);
      const val = await nat.inputValue(); const still = await dialogOpen(page, anyModal);
      t.record('overlay', `Select "${label}" in PreferencesModal`, { 'TL-4': [opened && o.on && val === o.value && still ? 'pass' : 'fail', `native select (base-select): list open ${opened}; ${o.n} options; last option topmost ${o.on}; chose "${o.text}" → value "${val}"; modal ${still ? 'stayed open' : 'closed'}`] }, 'components/PreferencesModal.tsx');
      await nat.click(); await page.waitForTimeout(400);
      const open1 = await isOpen();
      await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      const lb = await isOpen(); const m1 = await dialogOpen(page, anyModal);
      await page.keyboard.press('Escape'); await page.waitForTimeout(500);
      const m2 = await dialogOpen(page, anyModal);
      t.record('overlay', `Select "${label}" in PreferencesModal`, { 'TL-7': [open1 && !lb && m1 && !m2 ? 'pass' : 'fail', `native select: list open ${open1}; Escape 1: list ${lb ? 'open' : 'closed'}, modal ${m1 ? 'open' : 'closed'}; Escape 2: modal ${m2 ? 'open' : 'closed'}`] }, 'components/PreferencesModal.tsx');
      return;
    }
    const sel = page.locator(SL_DLG + ' input.mantine-Select-input').nth(1);
    const label = await sel.evaluate(i => i.closest('.mantine-InputWrapper-root')?.querySelector('label')?.textContent || i.getAttribute('aria-label'));
    await sel.click(); await page.waitForTimeout(400);
    const hit = await page.evaluate(() => { const g = window.__gw; const o = g.all().filter(e => e.getAttribute('role') === 'option' && g.visible(e)); const last = o[o.length - 1]; if (!last) return null; const r = last.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { n: o.length, on: !!h && last.contains(h) || h === last, text: last.textContent.trim(), inModal: !!last.closest('.mantine-Modal-content, gw-dialog > dialog') }; });
    if (hit) await page.locator('[role=option]', { hasText: hit.text }).last().click(); await page.waitForTimeout(400);
    const val = await sel.inputValue(); const still = await dialogOpen(page, anyModal);
    t.record('overlay', `Select "${label}" in PreferencesModal`, { 'TL-4': [hit && hit.on && val === hit.text && still ? 'pass' : 'fail', hit ? `${hit.n} options, portalled ${hit.inModal ? 'inside' : 'outside'} the modal; last option topmost ${hit.on}; chose "${hit.text}" → value "${val}"; modal ${still ? 'stayed open' : 'closed'}` : 'dropdown did not open'] }, 'components/PreferencesModal.tsx:360');
    await sel.click(); await page.waitForTimeout(400);
    const open1 = await page.evaluate(() => window.__gw.all().some(e => e.getAttribute('role') === 'listbox' && window.__gw.visible(e)));
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    const lb = await page.evaluate(() => window.__gw.all().some(e => e.getAttribute('role') === 'listbox' && window.__gw.visible(e)));
    const m1 = await dialogOpen(page, anyModal);
    await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    const m2 = await dialogOpen(page, anyModal);
    t.record('overlay', `Select "${label}" in PreferencesModal`, { 'TL-7': [open1 && !lb && m1 && !m2 ? 'pass' : 'fail', `dropdown open ${open1}; Escape 1: dropdown ${lb ? 'open' : 'closed'}, modal ${m1 ? 'open' : 'closed'}; Escape 2: modal ${m2 ? 'open' : 'closed'}`] }, 'components/PreferencesModal.tsx:360');
  },
};

// Gate B, option 3: Mantine dropdowns with Portal target pointed inside a shared (native, top-layer) dialog. Injected
// into the running Snowlands page: a <dialog> shown with showModal() stands in for gw-dialog, and Select and Menu are
// rendered into it with the app's own React, Mantine, and theme (same module URLs), under a second MantineProvider that
// writes no CSS variables or global classes, so the app's :root is untouched. Three arms:
//   body   — default portal (to <body>), today's Mantine behaviour inside a top-layer dialog
//   target — portalProps.target = the dialog (option 3), the dialog with its UA style (overflow:auto on :modal)
//   target+visible — the same, with overflow:visible on the dialog, as a shared Dialog could set
const GATEB_MOUNT = async ([urls, arm]) => {
  const [R0, RDC0, M, TH] = await Promise.all([import(urls.react), import(urls.rdc), import(urls.core), import('/src/styles/theme.ts')]);
  const React = R0.createElement ? R0 : R0.default, RDC = RDC0.createRoot ? RDC0 : RDC0.default;   // CJS interop in Vite deps
  const h = React.createElement;
  document.getElementById('gw-gateb')?.remove();
  const d = document.createElement('dialog'); d.id = 'gw-gateb'; d.setAttribute('aria-label', 'Gate B fixture');
  d.style.cssText = 'width:420px;height:260px;padding:16px;background:#18181b;color:#fafafa;border:1px solid #3f3f46' + (arm.startsWith('target+visible') ? ';overflow:visible' : '');
  const before = document.createElement('button'); before.textContent = 'First in dialog'; before.id = 'gw-first';
  const mount = document.createElement('div');
  const after = document.createElement('button'); after.textContent = 'Last in dialog'; after.id = 'gw-last'; after.style.marginTop = '8px';
  d.append(before, mount, after); document.body.append(d); d.showModal();
  // guard arm: what a shared Dialog controller could own. While a layer that lives inside the dialog is open (a
  // listbox or menu), Escape's default action (the dialog's close request) is prevented; the inner layer still closes.
  if (arm === 'target+visible+guard') d.addEventListener('keydown', e => { if (e.key === 'Escape' && [...d.querySelectorAll('[role=listbox], [role=menu]')].some(x => x.checkVisibility())) e.preventDefault(); }, true);
  const target = arm === 'body' ? undefined : d;
  const portalProps = target ? { target } : undefined;
  const data = ['Near Mint', 'Lightly Played', 'Moderately Played', 'Heavily Played', 'Damaged', 'Any condition'];
  window.__gwGateB = { closed: 0 }; d.addEventListener('close', () => { window.__gwGateB.closed++; });
  const App = () => h(M.MantineProvider, { theme: TH.theme, forceColorScheme: 'dark', withCssVariables: false, withGlobalClasses: false },
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: 12, marginTop: 80 } },
      h(M.Menu, { portalProps, withinPortal: true },
        h(M.Menu.Target, null, h(M.Button, { 'data-gw': 'menu-trigger', size: 'xs' }, 'Card actions')),
        h(M.Menu.Dropdown, null, h(M.Menu.Item, { id: 'gw-item-1', onClick: () => { window.__gwGateB.item = 1; } }, 'Refresh prices'), h(M.Menu.Item, { onClick: () => { window.__gwGateB.item = 2; } }, 'Choose printing'), h(M.Menu.Item, { onClick: () => { window.__gwGateB.item = 3; } }, 'Remove from list'))),
      h(M.Select, { id: 'gw-select', label: 'Condition', data, comboboxProps: { portalProps, withinPortal: true } })));
  RDC.createRoot(mount).render(h(App));
  await new Promise(r => setTimeout(r, 400));
  return true;
};

async function gateBArm(page, cdp, arm) {
  const urls = { react: await depUrl(page, 'react'), rdc: await depUrl(page, 'react-dom_client'), core: await depUrl(page, '@mantine_core') };
  await page.evaluate(GATEB_MOUNT, [urls, arm]);
  const st = () => page.evaluate(() => { const g = window.__gw; const d = document.getElementById('gw-gateb'); return { dlg: !!d?.open, listbox: g.all().some(e => e.getAttribute('role') === 'listbox' && g.visible(e)), menu: g.all().some(e => e.getAttribute('role') === 'menu' && g.visible(e)), val: document.getElementById('gw-select')?.value, a: g.desc(g.deepActive()), item: window.__gwGateB.item }; });
  // geometry and hit test of a dropdown's options
  const geom = (role) => page.evaluate(role => {
    const g = window.__gw; const d = document.getElementById('gw-gateb');
    const box = g.all().filter(e => e.getAttribute('role') === role && g.visible(e)).pop(); if (!box) return null;
    const opts = g.all(box).filter(e => /^(option|menuitem)$/.test(e.getAttribute('role') || ''));
    const res = opts.map(o => { const r = o.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!h && (h === o || o.contains(h)); });
    const trig = role === 'listbox' ? document.getElementById('gw-select') : document.querySelector('[data-gw=menu-trigger]');
    const br = box.getBoundingClientRect(), tr = trig.getBoundingClientRect();
    return { n: opts.length, hit: res.filter(Boolean).length, inDialog: d.contains(box), gap: Math.round(Math.min(Math.abs(br.top - tr.bottom), Math.abs(tr.top - br.bottom))), dx: Math.round(br.left - tr.left), firstText: opts[0]?.textContent.trim(), lastText: opts[opts.length - 1]?.textContent.trim(), dialogScroll: d.contains(box) && getComputedStyle(d).overflowY !== 'visible' && d.scrollHeight > d.clientHeight + 2 };
  }, role);
  const remount = () => page.evaluate(GATEB_MOUNT, [urls, arm]);
  const R = {}; const errs = []; const noteErr = e => errs.push(String(e).split('\n')[0].slice(0, 90));
  // Select by pointer
  await page.locator('#gw-select').click({ timeout: 2000 }).catch(noteErr); await page.waitForTimeout(400);
  const gs = await geom('listbox');
  if (gs) { const last = page.locator('[role=option]', { hasText: gs.lastText }).last(); await last.click({ timeout: 2000, force: false }).catch(() => {}); await page.waitForTimeout(300); }
  const s1 = await st();
  R.selectPointer = { ok: !!gs && gs.hit === gs.n && s1.val === gs.lastText && s1.dlg, note: gs ? `${gs.hit}/${gs.n} options topmost at their centre; dropdown ${gs.inDialog ? 'inside' : 'outside'} the dialog${gs.dialogScroll ? ', clipped: the dialog (UA overflow:auto) scrolls to hold it' : ''}; ${gs.gap}px from its input, dx ${gs.dx}; clicked "${gs.lastText}" → "${s1.val}"; dialog ${s1.dlg ? 'open' : 'closed'}` : 'dropdown did not open' };
  if (!s1.dlg) { await page.evaluate(() => document.getElementById('gw-gateb').showModal()); }
  // Select by keyboard
  await page.locator('#gw-select').focus({ timeout: 2000 }).catch(noteErr); await page.keyboard.press('Escape').catch(() => {}); await page.waitForTimeout(150);
  const s1b = await st(); if (!s1b.dlg) await page.evaluate(() => document.getElementById('gw-gateb').showModal());
  await page.locator('#gw-select').focus({ timeout: 2000 }).catch(noteErr); await page.keyboard.press('ArrowDown'); await page.waitForTimeout(250); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const s2 = await st();
  R.selectKeyboard = { ok: s2.val && s2.val !== s1.val && s2.dlg, note: `ArrowDown, ArrowDown, Enter → "${s2.val}"; dialog ${s2.dlg ? 'open' : 'closed'}` };
  // Escape: dropdown only
  await page.locator('#gw-select').click({ timeout: 2000 }).catch(noteErr); await page.waitForTimeout(300);
  const s3a = await st();
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  const s3 = await st();
  let s3b = s3; if (s3.dlg && !s3.listbox) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); s3b = await st(); }
  R.selectEscape = { ok: s3a.listbox && !s3.listbox && s3.dlg && !s3b.dlg, note: `dropdown open ${s3a.listbox}; one Escape → dropdown ${s3.listbox ? 'open' : 'closed'}, dialog ${s3.dlg ? 'open' : 'closed'}${s3.dlg ? `; second Escape → dialog ${s3b.dlg ? 'open' : 'closed'}` : ''}` };
  if (!s3b.dlg) await page.evaluate(() => document.getElementById('gw-gateb').showModal());
  // outside click inside the dialog
  await remount();
  await page.locator('#gw-select').click({ timeout: 2000 }).catch(noteErr); await page.waitForTimeout(300);
  await page.locator('#gw-first').click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(300);
  const s4 = await st();
  R.selectOutside = { ok: !s4.listbox && s4.dlg, note: `click elsewhere in the dialog → dropdown ${s4.listbox ? 'open' : 'closed'}, dialog ${s4.dlg ? 'open' : 'closed'}` };
  if (!s4.dlg) await page.evaluate(() => document.getElementById('gw-gateb').showModal());
  // each menu sub-check starts from a fresh fixture, so a dropdown left open or a scrolled dialog can't cascade
  if (arm === 'target+visible+guard') {
    // two guarded Escapes with no user activation between: the dropdown is opened by a script click each time
    const seq = [];
    // programmatic focus() and click() are not user activation; the dropdown needs focus on its input to hear Escape
    await remount();
    for (let k = 0; k < 2; k++) { await page.evaluate(() => { const i = document.getElementById('gw-select'); i.focus(); if (!document.querySelector('#gw-gateb [role=listbox]')?.checkVisibility()) i.click(); }); await page.waitForTimeout(300); const o = await st(); await page.keyboard.press('Escape'); await page.waitForTimeout(300); const a = await st(); seq.push(`open ${o.listbox} → Escape → dropdown ${a.listbox ? 'open' : 'closed'}, dialog ${a.dlg ? 'open' : 'closed'}`); if (!a.dlg) break; }
    R.guardTwice = { ok: seq.length === 2 && seq.every(x => /dialog open$/.test(x)), note: seq.join('; ') };
  }
  // Menu: keyboard open, arrows, item hit, Escape returns focus, Tab stays in the dialog
  await remount();
  await page.locator('[data-gw=menu-trigger]').focus({ timeout: 2000 }).catch(noteErr); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  const m0 = await st(); const gm = await geom('menu');
  const inMenu = await page.evaluate(() => !!window.__gw.deepActive()?.closest('[role=menu]'));
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(100);
  const moved = await page.evaluate(() => window.__gw.desc(window.__gw.deepActive()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  const m1 = await st();
  R.menuOpen = { ok: m0.menu && inMenu, note: `Enter opened ${m0.menu}, focus in menu ${inMenu}, ArrowDown → ${moved}` };
  R.menuKeyboard = { ok: m0.menu && inMenu && m1.dlg && !m1.menu && /Card actions/.test(m1.a), note: `Enter opened ${m0.menu}, focus in menu ${inMenu}, ArrowDown → ${moved}; Escape → menu ${m1.menu ? 'open' : 'closed'}, dialog ${m1.dlg ? 'open' : 'closed'}, focus on ${m1.a}` };
  await remount();
  await page.locator('[data-gw=menu-trigger]').click({ timeout: 2000 }).catch(noteErr); await page.waitForTimeout(400);
  const gm2 = await geom('menu');
  await page.locator('[role=menuitem]:visible', { hasText: 'Choose printing' }).click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(300);
  const m2 = await st();
  R.menuPointer = { ok: !!gm2 && gm2.hit === gm2.n && m2.item === 2 && m2.dlg, note: gm2 ? `${gm2.hit}/${gm2.n} items topmost; menu ${gm2.inDialog ? 'inside' : 'outside'} the dialog, ${gm2.gap}px from its trigger; clicked "Choose printing" → handler ran ${m2.item === 2}; dialog ${m2.dlg ? 'open' : 'closed'}` : 'menu did not open' };
  // Tab containment with the menu open
  await remount();
  await page.locator('[data-gw=menu-trigger]').click({ timeout: 2000 }).catch(noteErr); await page.waitForTimeout(300);
  let out = null; for (let k = 0; k < 8 && !out; k++) { await page.keyboard.press('Tab'); out = await page.evaluate(() => { const a = window.__gw.deepActive(); return a && !document.getElementById('gw-gateb').contains(a) && a !== document.body ? window.__gw.desc(a) : null; }); }
  R.tab = { ok: !out, note: out ? `Tab left the dialog to ${out}` : 'Tab stayed inside the dialog' };
  if (errs.length) R.errors = { ok: true, note: errs.join(' / ') };
  await page.evaluate(() => { const d = document.getElementById('gw-gateb'); d.close(); d.remove(); });
  return R;
}

snowlands['Gate B: Mantine Portal target inside a native modal dialog'] = async (t) => {
  const ctx = await t.mkctx();
  const out = {};
  for (const arm of ['body', 'target', 'target+visible', 'target+visible+guard']) {
    const { page, cdp } = await t.open(ctx, SL + '/orders', { wait: 2500 });
    out[arm] = await gateBArm(page, cdp, arm);
    await page.close();
  }
  t.gateB = out;
  const rf = (arm, keys) => keys.every(k => out[arm][k].ok);
  const note = (arm, keys) => keys.map(k => `${k}: ${out[arm][k].note}`).join(' | ');
  for (const arm of Object.keys(out)) {
    const inst = `Gate B fixture, arm "${arm}" (${{ body: 'default portal to <body>', target: 'portalProps.target = dialog, UA dialog style', 'target+visible': 'target = dialog, dialog overflow:visible', 'target+visible+guard': 'as before, plus an Escape guard on the dialog' }[arm]})`;
    t.record('overlay', inst, {
      'TL-4': [rf(arm, ['selectPointer', 'menuPointer']) ? 'pass' : 'fail', note(arm, ['selectPointer', 'menuPointer'])],
      'TL-7': [rf(arm, ['selectEscape', 'menuKeyboard']) && (!out[arm].guardTwice || out[arm].guardTwice.ok) ? 'pass' : 'fail', note(arm, ['selectEscape', 'menuKeyboard']) + (out[arm].guardTwice ? ` | two guarded Escapes, no user activation between: ${out[arm].guardTwice.note}` : '')],
      'POP-3': [out[arm].menuOpen.ok ? 'pass' : 'fail', note(arm, ['menuOpen'])],
      'POP-5': [out[arm].menuKeyboard.ok ? 'pass' : 'fail', note(arm, ['menuKeyboard'])],
      'POP-6': [out[arm].selectOutside.ok ? 'pass' : 'fail', note(arm, ['selectOutside'])],
      'DLG-4': [out[arm].tab.ok ? 'pass' : 'fail', note(arm, ['tab', 'selectKeyboard']) + (out[arm].errors ? ` | actions that failed: ${out[arm].errors.note}` : '')],
    }, 'injected fixture; Mantine 7.17.8 Portal target (esm/components/Portal/Portal.mjs:26-34)');
  }
};

// ================================================================================================================
// Portfolio: static pages (no framework), served from the bench worktree. Paths under portfolio-v3-local.
// GW_PORTFOLIO=http://127.0.0.1:8881/portfolio GW_PORTFOLIO_BUILT=1: a local build (site-dist) served like the Worker
// serves it, under its real Content-Security-Policy, where pages have clean addresses (/ and /flow).
const PF = process.env.GW_PORTFOLIO || 'http://127.0.0.1:8871';
const PFU = p => PF + (process.env.GW_PORTFOLIO_BUILT ? ({ '/index.html': '/', '/flow.html': '/flow' })[p] || p : p);
// the lightbox: a div[role=dialog] before Groundwork, a native <dialog> after
const LB = '.lightbox:is([role=dialog], dialog[open])';
// Start a Tab walk from the top without clicking the page (a click on the night landing can land on a link).
const fromTop = page => async () => { await page.evaluate(() => { scrollTo(0, 0); document.body.tabIndex = -1; document.body.focus(); document.body.removeAttribute('tabindex'); }); };
// the side projects' lightbox set on the landing (public; no locked material)
const toSide = async page => { await page.evaluate(() => document.querySelector('#side-projects, .side-grid')?.scrollIntoView({ block: 'center' })); await page.waitForTimeout(1500); };
const portfolio = {
  async 'landing: interactive elements and title tooltips'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, PFU('/index.html'), { wait: 3500 });
    t.record('interactive', 'Landing (/index.html)', summarizeClickables(await scanClickables(page, cdp, { vanilla: true }), 'landing'), 'index.html; site.js; lightbox.js; sign/*');
    t.record('interactive', 'Landing (/index.html)', summarizeTabWalk(await tabWalk(page, cdp, { max: 45, start: fromTop(page) }), 'landing'), 'index.html; site.css:95 (focus ring)');
    const titles = await titleTooltips(page);
    t.record('hover', 'title= tooltips (landing)', { 'HT-2': [titles.length ? 'fail' : 'pass', titleNote(titles, 'visible elements')] }, 'index.html:209,239-241 (a.cite); site.js:194 (.mail-a)');
  },

  async 'case page (Flow): interactive elements'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, PFU('/flow.html'), { wait: 2500 });
    t.record('interactive', 'Case page (/flow.html)', summarizeClickables(await scanClickables(page, cdp, { vanilla: true }), 'flow'), 'flow.html; lightbox.js:188-200');
    t.record('interactive', 'Case page (/flow.html)', summarizeTabWalk(await tabWalk(page, cdp, { max: 45, start: fromTop(page) }), 'flow'), 'flow.html; site.css');
    const titles = await titleTooltips(page);
    t.record('hover', 'title= tooltips (Flow)', { 'HT-2': [titles.length ? 'fail' : 'pass', titleNote(titles, 'visible elements')] }, 'flow.html:73,218,226,239 (a.cite)');
  },

  async 'lightbox (Flow)'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, PFU('/flow.html'), { wait: 2500 });
    const trig = page.locator('[role=button].zoomable').first();
    await trig.scrollIntoViewIfNeeded();
    const R = await testDialog(page, cdp, { open: openBy(page, trig), sel: LB, label: 'lightbox' });
    t.record('overlay', 'Lightbox (lightbox.js)', R, 'lightbox.js:17-71; site.css:848-860');
    // trigger keyboard path
    await trig.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(500); const e1 = await dialogOpen(page, LB);
    if (e1) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
    await trig.focus(); await page.keyboard.press(' '); await page.waitForTimeout(500); const e2 = await dialogOpen(page, LB);
    if (e2) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
    t.record('interactive', 'Lightbox trigger (figure role=button)', { 'IE-2': [e1 && e2 ? 'pass' : 'fail', `Enter opens ${e1}; Space opens ${e2}`] }, 'lightbox.js:82,118');
    t.record('overlay', 'Toasts and menus', NA(['POP-1', 'POP-2', 'POP-3', 'POP-4', 'POP-5', 'POP-6', 'POP-7', 'POP-8', 'POP-9', 'TL-1', 'TL-2', 'TL-3', 'TL-4', 'TL-5', 'TL-6', 'TL-7'], 'the portfolio has no menus, popovers, toasts, or nested layers; its Crittable embed is measured under Crittable'), '');
  },

  async 'lightbox (landing, side projects)'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, PFU('/index.html'), { wait: 3500 });
    await toSide(page);
    const trig = page.locator('.side-grid figure.zoomable').first();
    if (!(await trig.count())) { t.record('overlay', 'Lightbox on the landing (side projects)', NA(DLG, 'no zoomable side-project figure'), 'lightbox.js'); return; }
    const R = await testDialog(page, cdp, { open: async () => { await toSide(page); await openBy(page, trig.locator('img, video').first())(); await page.evaluate(() => { window.__gw.triggerEl = document.querySelector('.side-grid figure.zoomable'); }); }, sel: LB, label: 'landing lightbox' });
    t.record('overlay', 'Lightbox on the landing (side projects)', R, 'lightbox.js; site.css (LIGHTBOX)');
  },

  async "Phil's lines and the gutter index (hover reveals)"(t) {
    const ctx = await t.mkctx();
    const { page } = await t.open(ctx, PFU('/index.html'), { wait: 4000 });
    // speech: the polite live region phil-look.js fills when a line is said
    const said = () => page.evaluate(() => [...document.querySelectorAll('div[aria-live=polite]')].map(d => d.textContent.trim()).filter(Boolean).join(' | '));
    await page.evaluate(() => scrollTo(0, innerHeight * 1.2)); await page.waitForTimeout(1200);
    const target = page.locator('[data-say]').filter({ has: page.locator('xpath=self::a') }).first();
    const any = (await target.count()) ? target : page.locator('a[data-say], [data-say]').first();
    const box = await any.boundingBox().catch(() => null);
    let hover = '';
    // the bubble: a canvas phil-look.js shows while a line is up; mark the canvases already visible
    await page.evaluate(() => document.querySelectorAll('canvas').forEach(c => { if (c.checkVisibility({ opacityProperty: true })) c.dataset.gwOld = '1'; }));
    const bubble = () => page.evaluate(() => { const c = [...document.querySelectorAll('canvas[aria-hidden=true]')].find(c => !c.dataset.gwOld && c.checkVisibility({ opacityProperty: true }) && c.getBoundingClientRect().width > 0); if (!c) return null; const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    // other speech links, so each check raises a fresh line (a line isn't repeated on the same rest)
    const others = [];
    for (const h of await page.locator('[data-say]').all()) { const b = await h.boundingBox().catch(() => null); if (b && b.y > 0 && b.y < 790 && b.width > 4 && (!box || Math.abs(b.x - box.x) + Math.abs(b.y - box.y) > 20)) others.push(b); }
    const nudgeAt = async bx => { await page.mouse.move(2, 2); await page.waitForTimeout(700); await page.mouse.move(bx.x + 5, bx.y + 5); await page.waitForTimeout(100); for (let k = 0; k < 6; k++) { await page.mouse.move(bx.x + 8 + k * 2, bx.y + 6 + k); await page.waitForTimeout(80); } await page.waitForTimeout(900); };
    const nudge = async () => { await page.mouse.move(box.x + 5, box.y + 5); await page.waitForTimeout(100); for (let k = 0; k < 6; k++) { await page.mouse.move(box.x + 8 + k * 2, box.y + 6 + k); await page.waitForTimeout(80); } await page.waitForTimeout(900); };
    let ht3 = ['n/a', 'no bubble seen'], ht4 = ['n/a', 'no bubble seen'], ht6 = ['n/a', 'no bubble seen'];
    if (box) {
      await nudge(); hover = await said();
      const b0 = await bubble();
      if (b0) {
        await page.waitForTimeout(3000); const b6 = await bubble();
        ht6 = [b6 ? 'pass' : 'fail', `bubble with the pointer resting on the link: ${b6 ? 'still up' : 'gone'} after 3 s`];
        let b1 = null; for (const o of others.slice(0, 4)) { await nudgeAt(o); b1 = await bubble(); if (b1) { others.splice(others.indexOf(o), 1); break; } }
        if (b1) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); const b3 = await bubble(); ht3 = [!b3 ? 'pass' : 'fail', `Escape ${b3 ? 'left the bubble up' : 'hid it'}`]; } else ht3 = ['n/a', 'could not raise a second line to test Escape on (tried 4 other speech links)'];
        let b2 = null; for (const o of others.slice(0, 4)) { await nudgeAt(o); b2 = await bubble(); if (b2) break; }
        if (b2) { await page.mouse.move(b2[0], b2[1], { steps: 5 }); await page.waitForTimeout(500); const b4 = await bubble(); ht4 = [b4 ? 'pass' : 'fail', `pointer moved onto the bubble: ${b4 ? 'stayed' : 'went'}`]; } else ht4 = ['n/a', 'could not raise a third line to move onto'];
      }
    }
    await page.mouse.move(2, 2); await page.waitForTimeout(1500);
    const before = await said();
    await any.focus().catch(() => {}); await page.waitForTimeout(1200);
    const focusSaid = await said();
    // touch: tap a speech trigger whose key has lines and that isn't a control (a tap on a link goes there, on the email mark copies)
    const tctx = await t.mkctx('touch');
    const { page: tp } = await t.open(tctx, PFU('/index.html'), { wait: 4000 });
    await tp.evaluate(() => scrollTo(0, innerHeight * 1.2)); await tp.waitForTimeout(1000);
    const tkey = await tp.evaluate(() => { const L = window.PHIL_LINES || {}; const c = [...document.querySelectorAll('[data-say]')].filter(el => L[el.dataset.say] && !el.closest('a[href], button, [role=button]') && el.checkVisibility() && el.getBoundingClientRect().width > 0); c.sort((a, b) => Math.abs(a.getBoundingClientRect().top) - Math.abs(b.getBoundingClientRect().top)); if (!c[0]) return null; c[0].dataset.gwTap = '1'; return c[0].dataset.say; });
    if (tkey) { await tp.locator('[data-gw-tap]').scrollIntoViewIfNeeded().catch(() => {}); await tp.waitForTimeout(800); await tp.locator('[data-gw-tap]').tap({ timeout: 3000 }).catch(() => {}); await tp.waitForTimeout(1200); }
    const touchSaid = await tp.evaluate(() => [...document.querySelectorAll('div[aria-live=polite]')].map(d => d.textContent.trim()).filter(Boolean).join(' | '));
    const sayKey = await any.getAttribute('data-say');
    // HT-5: a tooltip referenced from the trigger, or the polite live region
    const desc = await any.evaluate(el => { const id = el.getAttribute('aria-describedby'); const d = id && document.getElementById(id); return d ? (d.getAttribute('role') || d.tagName.toLowerCase()) : null; });
    // HT-7/8/9: raise a line by keyboard focus (the path HT-1 needs) or, before Groundwork, by a pointer rest
    // the bubble canvas (phil-look.js): fixed, z-index 60, aria-hidden; data-phil-say once Groundwork names it
    const SAY = 'canvas[data-phil-say], canvas[aria-hidden=true][style*="z-index: 60"]';
    const show = async () => { await page.mouse.move(2, 2); await page.evaluate(() => { document.activeElement?.blur?.(); }); await page.waitForTimeout(300); const b = await any.boundingBox().catch(() => null); if (focusSaid && focusSaid !== before) { await any.focus(); } else if (b) { await page.mouse.move(b.x + 5, b.y + 5); for (let k = 0; k < 6; k++) { await page.mouse.move(b.x + 8 + k * 2, b.y + 6 + k); await page.waitForTimeout(80); } } };
    const hide = async () => { await page.keyboard.press('Escape'); await page.evaluate(() => document.activeElement?.blur?.()); await page.mouse.move(2, 2); await page.waitForTimeout(4500); };
    const HM = await hoverModes(page, { show, hide, sel: SAY, label: `[data-say=${sayKey}]` });
    // phil-look.js reads prefers-reduced-motion once, at load: HT-7 is measured on a page loaded under it
    const rctx = await t.mkctx('desktop', { reducedMotion: 'reduce' });
    const { page: rp } = await t.open(rctx, PFU('/index.html'), { wait: 4000 });
    await rp.evaluate(() => scrollTo(0, innerHeight * 1.2)); await rp.waitForTimeout(1000);
    const rt = rp.locator(`[data-say="${sayKey}"]`).first();
    await startMotion(rp, SAY, 2500); await rt.focus().catch(() => {}); const rb = await rt.boundingBox().catch(() => null); if (rb) { await rp.mouse.move(rb.x + 5, rb.y + 5); for (let k = 0; k < 6; k++) { await rp.mouse.move(rb.x + 8 + k * 2, rb.y + 6 + k); await rp.waitForTimeout(80); } }
    await rp.waitForTimeout(1500); const rm = await readMotion(rp); const rsaid = await rp.evaluate(() => [...document.querySelectorAll('div[aria-live=polite]')].map(d => d.textContent.trim()).filter(Boolean).join(' | '));
    HM['HT-7'] = rm.seen ? [rm.moved ? 'fail' : 'pass', `[data-say=${sayKey}], page loaded under reduced motion: ${rm.note}`] : ['n/a', `[data-say=${sayKey}], page loaded under reduced motion: no line shown${rsaid ? ' (live region: "' + rsaid.slice(0, 30) + '")' : ''}; phil-look.js returns before drawing anything there (no lines, no eye tracking), so there is no motion to measure and no content either`];
    t.record('hover', "Phil's speech lines ([data-say])", {
      'HT-1': [focusSaid && focusSaid !== before ? 'pass' : 'fail', `[data-say=${sayKey}]: pointer rest said "${hover.slice(0, 50)}"; keyboard focus said ${focusSaid && focusSaid !== before ? '"' + focusSaid.slice(0, 40) + '"' : 'nothing (no focus path)'}`],
      'HT-2': [touchSaid ? 'pass' : 'fail', `touch tap on [data-say=${tkey}]: ${touchSaid ? 'said "' + touchSaid.slice(0, 40) + '"' : 'nothing (phil-look.js skips touch)'}`],
      'HT-5': [desc === 'tooltip' || hover ? 'pass' : 'fail', desc === 'tooltip' ? 'aria-describedby → role=tooltip holding the line; the canvas bubble is aria-hidden' : hover ? 'the line is mirrored into a polite live region; the canvas bubble is aria-hidden' : 'no line observed on hover'],
      'HT-3': ht3, 'HT-4': ht4, 'HT-6': ht6, ...HM,
    }, 'phil-look.js:188-273; phil-lines.js');
    // gutter section index (landing cards): rows fade in on :hover or [aria-current]
    const ix = await page.evaluate(() => { const ul = document.querySelector('ul[aria-label=Sections]'); if (!ul) return null; const li = [...ul.querySelectorAll('li')].find(l => !l.hasAttribute('aria-current') && !l.querySelector('[aria-current]')); if (!li) return null; li.dataset.gwIx = '1'; return li.textContent.trim().slice(0, 30); });
    if (ix) {
      const row = page.locator('[data-gw-ix]'); const link = row.locator('a').first();
      const op = () => row.evaluate(l => +getComputedStyle(l).opacity);
      await page.mouse.move(2, 2); await page.waitForTimeout(300); const rest = await op();
      await row.hover({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(300); const hov = await op();
      await page.mouse.move(2, 2); await link.focus().catch(() => {}); await page.waitForTimeout(300); const foc = await op();
      t.record('hover', 'Gutter section index (.gut-ix)', { 'HT-1': [foc >= hov - 0.05 ? 'pass' : 'fail', `"${ix}": opacity at rest ${rest}, hover ${hov}, keyboard focus ${foc}`] }, 'sign/cards.js:133; site.css:1881');
    } else t.record('hover', 'Gutter section index (.gut-ix)', NA(['HT-1'], 'no section index on the landing as served (cards layout off)'), 'sign/cards.js:133');
  },

  async 'citation hover text (a.cite)'(t) {
    const ctx = await t.mkctx();
    const { page } = await t.open(ctx, PFU('/index.html'), { wait: 3500 });
    const tctx = await t.mkctx('touch');
    const { page: tp } = await t.open(tctx, PFU('/index.html'), { wait: 3500 });
    // the side projects' first citation (the earnings-call one sits in a tile that is itself a link target on phones)
    await toSide(page); await toSide(tp);
    const trig = page.locator('.side-grid a.cite').first(), ttrig = tp.locator('.side-grid a.cite').first();
    if (!(await trig.count())) { t.record('hover', 'Citation hover text (a.cite)', NA(['HT-1', 'HT-2', 'HT-3', 'HT-4', 'HT-5', 'HT-6'], 'no citation in the side projects'), 'index.html:239-241'); return; }
    // a plain link, with no title= and no tooltip, has no supplementary text to test (Phil, 2026-12-21: "The link doesn't
    // need a tooltip. It's just a link"): its words say what it is
    if (!(await trig.evaluate(el => el.hasAttribute('title') || el.hasAttribute('aria-describedby')))) { t.record('hover', 'Citation hover text (a.cite)', NA(['HT-1', 'HT-2', 'HT-3', 'HT-4', 'HT-5', 'HT-6', 'HT-7', 'HT-8', 'HT-9'], 'a plain link: no title= and no tooltip, so no hover text (Phil, 2026-12-21)'), 'index.html:239-241'); return; }
    const R = await testTooltip(page, { trigger: trig, label: 'a.cite', touchPage: tp, touchTrigger: ttrig });
    if (await page.locator('.side-grid a.cite[aria-describedby]').count()) {
      const id = await trig.getAttribute('aria-describedby');
      const sel = `#${id.split(/\s+/)[0]}`;
      Object.assign(R, await hoverModes(page, { show: async () => { await toSide(page); await trig.focus(); }, hide: async () => { await page.keyboard.press('Escape'); await trig.evaluate(el => el.blur()); await page.mouse.move(1, 1); await page.waitForTimeout(300); }, sel, label: 'a.cite tooltip' }));
    } else Object.assign(R, NA(['HT-7', 'HT-8', 'HT-9'], 'native title= text: drawn by the browser outside the page, never in it'));
    t.record('hover', 'Citation hover text (a.cite)', R, 'index.html:209,239-241');
  },

  async 'email copy status (feedback)'(t) {
    const ctx = await t.mkctx();
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(PF).origin });
    const { page, cdp } = await t.open(ctx, PFU('/index.html'), { wait: 3500 });
    await markLiveRegions(page);
    const btn = page.locator('.mail-a[role=button]:visible, .mail button:visible').first();
    if (!(await btn.count())) { t.record('feedback', 'Email copy status', NA(['FB-1', 'FB-2', 'FB-4', 'FB-7', 'FB-8'], 'no copy control found'), 'site.js:194-215'); return; }
    await btn.scrollIntoViewIfNeeded(); await btn.focus(); const f0 = await page.evaluate(() => window.__gw.desc(window.__gw.deepActive()));
    await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    const info = await inspectToast(page, cdp, { textRe: /copied|Couldn.t copy/i });
    // FB-7: the same status under reduced motion, once the first has gone
    await page.waitForTimeout(3500);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startMotion(page, '.mail-ok', 900); await btn.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(1000);
    const m = await readMotion(page); await page.emulateMedia({ reducedMotion: 'no-preference' });
    t.record('feedback', 'Email copy status (role=status)', info ? {
      'FB-1': [info.live && info.live.born === 'before' ? 'pass' : 'fail', `"${info.text}" in ${info.live ? info.live.desc + (info.live.born === 'before' ? ' (present before)' : ' (new)') : 'no live region'}`],
      'FB-2': [info.onTop && info.inView ? 'pass' : 'fail', `visible on top ${info.onTop}; in view ${info.inView}`],
      'FB-4': [info.active === f0 ? 'pass' : 'fail', `focus ${f0} → ${info.active}`],
      'FB-7': m.seen ? [m.moved ? 'fail' : 'pass', `reduced motion: ${m.note}`] : ['n/a', 'status not seen under reduced motion'],
      'FB-8': ['pass', `the result is in words ("${info.text}"; the failure reads "Couldn't copy"), not a colour`],
    } : NA(['FB-1', 'FB-2', 'FB-4', 'FB-7', 'FB-8'], 'no status text appeared'), 'index.html:167,277; site.js:199-215; site.css:361-364');
    t.record('feedback', 'Toasts and inline confirms', NA(['FB-3', 'FB-5', 'FB-6', 'IC-1', 'IC-2', 'IC-3', 'IC-4', 'IC-5'], 'no toasts with actions and no destructive actions on the portfolio'), '');
  },
};

// ================================================================================================================
// Crittable.js docs page: the tool in an open shadow root on <pin-note-board>; two sample notes. Paths under crittable/.
const CR = 'http://127.0.0.1:8874/index.html';
const THREAD = '.thread[role=dialog]';
const crittable = {
  async 'tool: interactive elements'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, CR, { wait: 2500 });
    t.record('interactive', 'Tool on the docs page (panel, pins, launcher)', summarizeClickables(await scanClickables(page, cdp, { vanilla: true, scope: 'pin-note-board' }), 'tool'), 'pinwall.js');
    const stops = await tabWalk(page, cdp, { max: 40, start: async () => { await page.locator('pin-note-board button[aria-label="Notes"]').focus(); await page.keyboard.press('Shift+Tab'); } });
    t.record('interactive', 'Tool on the docs page (panel, pins, launcher)', summarizeTabWalk(stops, 'tool (from the launcher on)'), 'pinwall.js');
    const titles = await titleTooltips(page, 'pin-note-board');
    t.record('hover', 'title= in the tool', { 'HT-2': [titles.length ? 'fail' : 'pass', titleNote(titles, 'visible elements')] }, 'pinwall.js:2913 (row status), :2764');
  },

  async 'thread card (non-modal dialog)'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, CR, { wait: 2500 });
    const R = await testDialog(page, cdp, { open: openBy(page, page.locator('pin-note-board li button.pick').first()), sel: THREAD, label: 'thread card', modal: false });
    t.record('overlay', 'Thread card (opened from the list)', R, 'pinwall.js:2111-2125, :1820-1842');
    const { page: p2, cdp: c2 } = await t.open(ctx, CR, { wait: 2500 });
    const R2 = await testDialog(p2, c2, { open: openBy(p2, p2.locator('pin-note-board button.pin').first()), sel: THREAD, label: 'thread card from its pin', modal: false });
    t.record('overlay', 'Thread card (opened from its pin)', R2, 'pinwall.js:2204-2236');
  },

  async 'adrift note (modal dialog)'(t) {
    const ctx = await t.mkctx();
    await ctx.addInitScript(() => { try { const now = Date.now(); sessionStorage.setItem('crittable-site.threads', JSON.stringify([{ v: 1, id: 'gw-lost', text: 'A note whose anchor is gone.', created: now - 6e4, updated: now - 6e4, route: '/', resolved: false, anchor: { k: 'css', v: '#gw-nope', dx: 0, dy: 0 }, replies: [], authorId: 'sample-rowan', authorName: 'Rowan Vale' }])); } catch {} });
    const { page, cdp } = await t.open(ctx, CR, { wait: 3500 });
    const R = await testDialog(page, cdp, { open: openBy(page, page.locator('pin-note-board li button.pick').first()), sel: '.thread.adrift[role=dialog]', label: 'adrift note' });
    t.record('overlay', 'Adrift note (thread card, modal)', R, 'pinwall.js:2020-2036, :2507-2512 (seeded with a missing anchor)');
  },

  async 'menus: list "More options" and note options'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, CR, { wait: 2500 });
    const trig = page.locator('pin-note-board aside button[aria-label="More options"]');
    const R = await testMenu(page, cdp, { trigger: trig, label: 'List More options', isMenu: true, contentSel: '[role=menu]', after: async () => {
      await trig.click(); await page.waitForTimeout(300);
      await page.locator('pin-note-board [role=menuitem]', { hasText: /Move list/ }).click(); await page.waitForTimeout(400);
      const s = await page.evaluate(() => ({ menu: window.__gw.all().some(e => e.getAttribute('role') === 'menu' && window.__gw.visible(e)), a: window.__gw.desc(window.__gw.deepActive()) }));
      return [!s.menu && /More options/.test(s.a) ? 'pass' : 'fail', `"Move list to other side": menu ${s.menu ? 'open' : 'closed'}; focus on ${s.a}`];
    } });
    t.record('overlay', 'List "More options" menu', R, 'pinwall.js:2721-2751');
    const { page: p2, cdp: c2 } = await t.open(ctx, CR, { wait: 2500 });
    await p2.locator('pin-note-board li button.pick').first().click(); await p2.waitForTimeout(700);
    const R2 = await testMenu(p2, c2, { trigger: p2.locator('pin-note-board .thread button[aria-label="More options"]'), label: 'Note options', isMenu: true, contentSel: '[role=menu]' });
    t.record('overlay', 'Note options menu (thread card)', R2, 'pinwall.js:2100-2109, :2127');
    // TL-7 inside the tool: menu in the thread card, then the card
    const { page: p3 } = await t.open(ctx, CR, { wait: 2500 });
    await p3.locator('pin-note-board li button.pick').first().click(); await p3.waitForTimeout(700);
    await p3.locator('pin-note-board .thread button[aria-label="More options"]').click(); await p3.waitForTimeout(300);
    const st = () => p3.evaluate(() => ({ menu: window.__gw.all().some(e => e.getAttribute('role') === 'menu' && window.__gw.visible(e)), card: window.__gw.all().some(e => e.matches('.thread[role=dialog]') && window.__gw.visible(e)) }));
    const s0 = await st(); await p3.keyboard.press('Escape'); await p3.waitForTimeout(300); const s1 = await st(); await p3.keyboard.press('Escape'); await p3.waitForTimeout(400); const s2 = await st();
    t.record('overlay', 'Note options menu (thread card)', { 'TL-7': [s0.menu && !s1.menu && s1.card && !s2.card ? 'pass' : 'fail', `menu+card open ${s0.menu && s0.card}; Escape 1: menu ${s1.menu ? 'open' : 'closed'}, card ${s1.card ? 'open' : 'closed'}; Escape 2: card ${s2.card ? 'open' : 'closed'}`] }, 'pinwall.js:2497-2577');
  },

  async 'pin hover preview (peek)'(t) {
    const ctx = await t.mkctx();
    const { page } = await t.open(ctx, CR, { wait: 2500 });
    const pin = page.locator('pin-note-board button.pin').first();
    const peek = () => page.evaluate(() => { const el = window.__gw.all().find(e => e.matches('.peek[role=tooltip]') && window.__gw.visible(e)); return el ? el.textContent.trim().slice(0, 40) : null; });
    await pin.hover(); await page.waitForTimeout(400); const onHover = await peek();
    const box = await page.evaluate(() => { const el = window.__gw.all().find(e => e.matches('.peek[role=tooltip]') && window.__gw.visible(e)); if (!el) return null; const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    let hoverable = false; if (box) { await page.mouse.move(box[0], box[1], { steps: 5 }); await page.waitForTimeout(400); hoverable = !!(await peek()); }
    await pin.hover(); await page.waitForTimeout(3200); const persists = !!(await peek());
    await page.keyboard.press('Escape'); await page.waitForTimeout(300); const escHidden = !(await peek());
    const threadAfterEsc = await page.evaluate(() => window.__gw.all().some(e => e.matches('.thread[role=dialog]') && window.__gw.visible(e)));
    await page.mouse.move(2, 2); await page.waitForTimeout(500);
    await pin.focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); await page.waitForTimeout(400);
    const onFocus = await peek();
    const desc = await pin.evaluate(b => b.getAttribute('aria-describedby'));
    const tctx = await t.mkctx('touch');
    const { page: tp } = await t.open(tctx, CR, { wait: 2500 });
    await tp.locator('pin-note-board button.pin').first().tap({ timeout: 3000 }).catch(() => {}); await tp.waitForTimeout(700);
    const touch = await tp.evaluate(() => { const g = window.__gw; return { peek: g.all().some(e => e.matches('.peek[role=tooltip]') && g.visible(e)), thread: g.all().some(e => e.matches('.thread[role=dialog], .bubble') && g.visible(e)), text: (g.all().find(e => e.matches('.thread .msgs')) || {}).textContent?.trim().slice(0, 30) }; });
    t.record('hover', 'Pin hover preview (.peek role=tooltip)', {
      'HT-1': [onFocus ? 'pass' : 'fail', `hover shows "${(onHover || '').slice(0, 30)}"; keyboard focus ${onFocus ? 'shows it' : 'does not'}`],
      'HT-2': [touch.thread ? 'pass' : 'fail', `touch tap: preview ${touch.peek ? 'shown' : 'skipped'}, ${touch.thread ? 'the note opens with the same text' : 'nothing opens'} (${touch.text || ''})`],
      'HT-3': [escHidden && !threadAfterEsc ? 'pass' : 'fail', `Escape ${escHidden ? 'hid' : 'did not hide'} the preview`],
      'HT-4': [hoverable ? 'pass' : 'fail', `pointer onto the preview: ${hoverable ? 'stayed' : 'disappeared'}`],
      'HT-5': [desc ? 'pass' : 'fail', `pin aria-describedby ${desc || 'none'}; the pin's name ("Note 1 by …, unread") doesn't carry the note text`],
      'HT-6': [persists ? 'pass' : 'fail', `still shown after 3 s of hover: ${persists}`],
    }, 'pinwall.js:1783-1817, :2213-2221');
    t.record('hover', 'Pin hover preview (.peek role=tooltip)', await hoverModes(page, { show: async () => { await pin.hover().catch(() => {}); }, hide: async () => { await page.mouse.move(2, 2); await page.keyboard.press('Escape'); await page.waitForTimeout(500); }, sel: '.peek[role=tooltip]', label: 'pin preview' }), 'pinwall.js:1783-1817');
  },

  async 'undo toast (resolve) and announcements'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, CR, { wait: 2500 });
    await markLiveRegions(page);
    await page.locator('pin-note-board li button.pick').first().click(); await page.waitForTimeout(700);
    const resolve = page.locator('pin-note-board .thread button.resolve');
    await resolve.focus(); const f0 = await page.evaluate(() => window.__gw.desc(window.__gw.deepActive()));
    await resolve.click(); await page.waitForTimeout(500);
    const info = await inspectToast(page, cdp, { textRe: /resolved$/ });
    const sr = await page.evaluate(() => { const g = window.__gw; const r = g.all().find(e => e.matches('div.sr[role=status]')); return r ? { text: r.textContent, born: r.dataset.gwBorn } : null; });
    if (!info) { t.record('feedback', 'Undo toast', NA(['FB-1', 'FB-2', 'FB-3'], 'no toast after Resolve'), 'pinwall.js:1847-1855'); return; }
    let tab = false; for (let k = 0; k < 15 && !tab; k++) { await page.keyboard.press('Tab'); tab = await page.evaluate(() => /Undo/.test(window.__gw.deepActive()?.textContent || '')); }
    const tb = await page.evaluate(() => { const r = window.__gw.toast.getBoundingClientRect(); return [r.left + 8, r.top + r.height / 2]; });
    await page.mouse.move(tb[0], tb[1]); await page.waitForTimeout(6000);
    const lasted = !!(await inspectToast(page, cdp, { textRe: /resolved$/ }));
    t.record('feedback', 'Undo toast (Resolve)', {
      'FB-1': [(info.live && info.live.born === 'before') || (sr && sr.born === 'before' && /resolved/i.test(sr.text)) ? 'pass' : 'fail', `toast is ${info.live ? info.live.desc + (info.live.born === 'before' ? '' : ' (born with the message)') : 'not in a live region'}; the tool's persistent region says "${sr ? sr.text : ''}"`],
      'FB-2': [info.onTop && info.inView ? 'pass' : 'fail', `on top ${info.onTop} (${info.topAt}); in view ${info.inView}`],
      'FB-3': [info.buttons.some(b => /Undo/.test(b)) && tab ? 'pass' : 'fail', `buttons ${info.buttons.join(', ')}; Undo reached by Tab ${tab}`],
      'FB-4': [!(await page.evaluate(() => window.__gw.within(window.__gw.deepActive(), window.__gw.toast))) ? 'pass' : 'fail', `focus did not go to the toast: ${f0} → ${info.active} (Resolve hands focus to the reply box itself)`],
      'FB-5': [lasted ? 'pass' : 'fail', `5 s toast; with the pointer on it for 6 s it ${lasted ? 'stayed' : 'went'}`],
      'FB-6': [info.buttons.length > 1 ? 'pass' : 'fail', info.buttons.length > 1 ? 'has a close control' : 'only Undo: no way to dismiss it early except waiting (Escape closes the note, not the toast)'],
    }, 'pinwall.js:1847-1855, :1134');
  },

  async 'delete inline confirm (own note)'(t) {
    const ctx = await t.mkctx();
    const { page } = await t.open(ctx, CR, { wait: 2500 });
    const writes = []; let browserDialog = false; page.on('dialog', () => { browserDialog = true; });
    await page.evaluate(() => document.body.focus());
    await page.locator('pin-note-board aside button.add').click(); await page.waitForTimeout(300);
    await page.locator('h1, main p').first().click(); await page.waitForTimeout(600);
    await page.keyboard.type('Conformance note'); await page.keyboard.press('Enter'); await page.waitForTimeout(900);
    const count0 = await page.evaluate(() => JSON.parse(sessionStorage.getItem('crittable-site.threads') || '[]').length);
    // open the new note from the list (newest first)
    const row = page.locator('pin-note-board li button.pick', { hasText: 'Conformance note' }).first();
    if (!(await row.count())) { t.record('feedback', 'Delete confirm (thread card)', NA(['IC-1', 'IC-2', 'IC-3', 'IC-4', 'IC-5'], 'could not create an own note'), 'pinwall.js:2076-2080'); return; }
    if (!(await page.evaluate(() => window.__gw.all().some(e => e.matches('.thread[role=dialog]') && window.__gw.visible(e))))) { await row.click(); await page.waitForTimeout(600); }
    await page.locator('pin-note-board .thread button[aria-label="More options"]').click(); await page.waitForTimeout(300);
    await page.locator('pin-note-board .thread [role=menuitem]', { hasText: /^Delete/ }).focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    const s = await page.evaluate(() => { const g = window.__gw; const c = g.all().find(e => e.matches('.confirm[role=group]') && g.visible(e)); return { q: c ? (c.getAttribute('aria-label') + ': ' + c.textContent.trim()).slice(0, 80) : '', a: g.desc(g.deepActive()), inC: !!c && g.within(g.deepActive(), c) }; });
    const count1 = await page.evaluate(() => JSON.parse(sessionStorage.getItem('crittable-site.threads') || '[]').length);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    const esc = await page.evaluate(() => ({ c: window.__gw.all().some(e => e.matches('.confirm[role=group]') && window.__gw.visible(e)), a: window.__gw.desc(window.__gw.deepActive()) }));
    t.record('feedback', 'Delete confirm (thread card)', {
      'IC-1': [browserDialog ? 'fail' : 'pass', browserDialog ? 'a browser dialog opened' : 'no window.confirm/alert'],
      'IC-2': [s.q ? 'pass' : 'fail', `asks "${s.q}"`],
      'IC-3': [s.inC && !esc.c && /More options|Delete/.test(esc.a) ? 'pass' : 'fail', `focus after Delete on ${s.a}; Escape ${esc.c ? 'left the confirm up' : 'backed out'}, focus on ${esc.a}`],
      'IC-4': [s.inC && /Confirm delete/.test(s.q) ? 'pass' : 'fail', 'focus moves into a group named "Confirm delete", so the question is announced'],
      'IC-5': [count1 === count0 ? 'pass' : 'fail', `notes before confirming ${count0} → ${count1}`],
    }, 'pinwall.js:2076-2080, :2518');
  },

  async 'host modal dialog: toast, Undo, focus across the move (TL-1, TL-2, TL-5, TL-6)'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, CR, { wait: 2500 });
    // a host page's own modal <dialog>, as any site embedding Crittable might open
    const addDialog = () => page.evaluate(() => { const d = document.createElement('dialog'); d.id = 'gw-host'; d.innerHTML = '<h2>Host dialog</h2><p>A host page modal.</p><button id="gw-host-close">Close</button>'; document.body.append(d); d.querySelector('button').onclick = () => d.close(); d.showModal(); });
    const hostIn = () => page.evaluate(() => !!document.querySelector('#gw-host pin-note-board'));
    await addDialog(); await page.waitForTimeout(700);
    const moved = await hostIn();
    await page.locator('pin-note-board li button.pick').first().click({ timeout: 3000 }).catch(e => t.errors.push('pick in dialog: ' + String(e).slice(0, 100)));
    await page.waitForTimeout(700);
    await page.locator('pin-note-board .thread button.resolve').click({ timeout: 3000 }).catch(e => t.errors.push('resolve in dialog: ' + String(e).slice(0, 100)));
    await page.waitForTimeout(500);
    const info = await inspectToast(page, cdp, { textRe: /resolved$/ });
    let tab = false; for (let k = 0; k < 20 && !tab; k++) { await page.keyboard.press('Tab'); tab = await page.evaluate(() => /Undo/.test(window.__gw.deepActive()?.textContent || '')); }
    const dlgOpen = () => page.evaluate(() => !!document.getElementById('gw-host')?.open);
    t.record('overlay', 'Undo toast inside a host modal <dialog>', { 'TL-1': [moved && info && info.onTop && tab && (await dlgOpen()) ? 'pass' : 'fail', `host moved into the dialog ${moved}; toast ${info ? `on top ${info.onTop}` : 'not shown'}; Undo reached by Tab ${tab}; dialog ${(await dlgOpen()) ? 'open' : 'closed'} (host dialog injected into the docs page)`] }, 'pinwall.js:1095-1132, :1847-1855');
    // TL-6 + TL-2: focus on Undo, the host closes its dialog, Crittable moves back to <body>
    const focused = tab;
    await page.evaluate(() => document.getElementById('gw-host').close()); await page.waitForTimeout(600);
    const back = !(await hostIn());
    const where = await page.evaluate(() => window.__gw.desc(window.__gw.deepActive()));
    const still = /Undo/.test(where);
    t.record('overlay', 'Undo toast inside a host modal <dialog>', { 'TL-6': [focused && back && still ? 'pass' : 'fail', `focus on Undo before the host closed its dialog ${focused}; host moved back to <body> ${back}; focus then on ${where} (likely the closing <dialog>'s own focus restore: focus was on <body> before showModal)`] }, 'pinwall.js:1100-1126 (moveBefore)');
    let undone = false;
    const undo = page.locator('pin-note-board .toast button', { hasText: 'Undo' });
    if (await undo.count()) { await undo.click({ timeout: 2000 }).then(() => { undone = true; }).catch(() => {}); await page.waitForTimeout(400); }
    const reopened = await page.evaluate(() => !JSON.parse(sessionStorage.getItem('crittable-site.threads') || '[]').find(n => n.id === 'sample-1')?.resolved);
    t.record('overlay', 'Undo toast inside a host modal <dialog>', { 'TL-2': [undone && reopened ? 'pass' : 'fail', `after the dialog closed: Undo clicked ${undone}; note reopened ${reopened}`] }, 'pinwall.js:1847-1855');
    // TL-5: resolve immediately after the host opens its dialog (before Crittable's 250 ms poll has moved it)
    const { page: p2, cdp: c2 } = await t.open(ctx, CR, { wait: 2500 });
    await p2.locator('pin-note-board li button.pick').nth(1).click(); await p2.waitForTimeout(600);
    await p2.evaluate(() => { const d = document.createElement('dialog'); d.id = 'gw-host'; d.innerHTML = '<p>Host dialog</p>'; document.body.append(d); d.showModal(); window.__gw.thread = window.__gw.all().find(e => e.matches('.thread button.resolve')); window.__gw.thread?.click(); });
    await p2.waitForTimeout(1200);
    const i2 = await inspectToast(p2, c2, { textRe: /resolved$/ });
    let c5 = false; if (i2) await p2.locator('pin-note-board .toast button', { hasText: 'Undo' }).click({ timeout: 2000 }).then(() => { c5 = true; }).catch(() => {});
    t.record('overlay', 'Toast while a host dialog opens', { 'TL-5': [i2 && i2.onTop && c5 ? 'pass' : 'fail', i2 ? `toast on top ${i2.onTop} (${i2.topAt}); Undo clickable ${c5}` : 'no toast seen'] }, 'pinwall.js:1095-1132');
    // TL-7 with the note open inside the host dialog: Escape closes the note, not the host dialog
    const { page: p3 } = await t.open(ctx, CR, { wait: 2500 });
    await p3.evaluate(() => { const d = document.createElement('dialog'); d.id = 'gw-host'; d.innerHTML = '<p>Host dialog</p><button>Host button</button>'; document.body.append(d); d.showModal(); });
    await p3.waitForTimeout(700);
    await p3.locator('pin-note-board li button.pick').first().click({ timeout: 3000 }).catch(() => {}); await p3.waitForTimeout(700);
    const st = () => p3.evaluate(() => ({ card: window.__gw.all().some(e => e.matches('.thread[role=dialog]') && window.__gw.visible(e)), dlg: !!document.getElementById('gw-host')?.open }));
    const s0 = await st(); await p3.keyboard.press('Escape'); await p3.waitForTimeout(400); const s1 = await st();
    t.record('overlay', 'Note open inside a host modal <dialog>', { 'TL-7': [s0.card && !s1.card && s1.dlg ? 'pass' : 'fail', `note open ${s0.card} inside the dialog; Escape → note ${s1.card ? 'open' : 'closed'}, host dialog ${s1.dlg ? 'open' : 'closed'}`] }, 'pinwall.js:2497-2577 (0.9.0 "Escape in dialogs")');
    t.record('overlay', 'Flights and nested menus', NA(['TL-3', 'TL-4'], 'Crittable flies nothing across the page; its menus open inside its own (moved) host, covered by the menu cases'), '');
  },
};

export const CASES = { bookshelf, snowlands, portfolio, crittable };

// Outcomes a product has no instance of, with the reason. Recorded on every run (and merged by --matrix into runs
// made before an entry was added), so "not run" in the matrix always means a gap in the runner, never a silent n/a.
// FB-7 on the toast products: the toasts are fired once per case today; firing each again under reduced motion is a
// runner gap, recorded as such rather than left as "not run". FB-8 needs both states side by side: checked by hand.
const FB78 = ['feedback', 'Toast motion and colour', ['FB-7', 'FB-8'], 'not measured yet: FB-7 needs each toast fired again under reduced motion (a runner gap); FB-8 is checked by hand (the runner sees one state at a time)'];
export const DECLARED = {
  portfolio: [],
  snowlands: [
    ['feedback', 'Inline confirm', ['IC-1', 'IC-2', 'IC-3', 'IC-4', 'IC-5'], 'Snowlands confirms removals with Undo toasts and asks with modal confirms (modals.openConfirmModal: Replace wishlist, Delete tag); it has no inline confirm'],
    FB78,
  ],
  bookshelf: [
    ['hover', 'Hover reveals (CSS)', ['HT-3', 'HT-4', 'HT-5', 'HT-6', 'HT-7', 'HT-8', 'HT-9'], 'Bookshelf has no tooltip component: its hover content is title= (HT-2) and CSS reveals of controls that stay while hovered; nothing to dismiss, hover onto, or describe'],
    FB78,
  ],
  crittable: [FB78],
};
