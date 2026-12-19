// Per-product cases for scripts/conformance.mjs: which real surfaces to open, and how. Each case records results
// against the contract ids with the source location of the instance (bench worktree paths, which match main).
import { scanClickables, summarizeClickables, tabWalk, summarizeTabWalk, titleTooltips, testDialog, testMenu, inspectToast, markLiveRegions, openBy, openByKey } from '../lib/conform.mjs';

const NA = (ids, note) => Object.fromEntries(ids.map(id => [id, ['n/a', note]]));
const DLG = ['DLG-1', 'DLG-2', 'DLG-3', 'DLG-4', 'DLG-5', 'DLG-6', 'DLG-7', 'DLG-8', 'DLG-9'];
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
const BS = 'http://127.0.0.1:8873';
const bookshelf = {
  async 'library: interactive elements and title tooltips'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, BS + '/');
    const cands = await scanClickables(page, cdp);
    t.record('interactive', 'Library page (/)', summarizeClickables(cands, 'library'), 'pages/Library.svelte, components/BookCard.svelte');
    const stops = await tabWalk(page, cdp, { max: 45 });
    t.record('interactive', 'Library page (/)', summarizeTabWalk(stops, 'library'), 'pages/Library.svelte');
    const titles = await titleTooltips(page);
    t.record('hover', 'title= tooltips (library)', { 'HT-2': [titles.length ? 'fail' : 'pass', `${titles.length} native title= on visible elements${titles.length ? ': ' + titles.slice(0, 3).join('; ') : ''}`] }, 'StatusDot.svelte:23,33; CurrentlyReading.svelte:141,160,167');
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
    const R = await testDialog(page, cdp, { open: openBy(page, trig), sel: '[role=dialog][data-dialog-content]', label: 'book dialog' });
    t.record('overlay', 'Book dialog (BookDetailModal on ui/Dialog)', R, 'components/BookDetailModal.svelte:233; ui/Dialog.svelte:25-40');
    const stops = await tabWalk(page, cdp, { max: 30, start: async () => { await trig.click(); await page.waitForTimeout(800); } });
    t.record('interactive', 'Book dialog controls', summarizeTabWalk(stops, 'book dialog'), 'components/BookDetailModal.svelte');
    const titles = await titleTooltips(page);
    t.record('hover', 'title= tooltips (book dialog)', { 'HT-2': [titles.length ? 'fail' : 'pass', `${titles.length} native title= in the open dialog${titles.length ? ': ' + titles.slice(0, 3).join('; ') : ''}`] }, 'BookDetailModal.svelte:310,329');
  },

  async 'admin menu in the book dialog (+ TL-4, TL-7, inline confirm)'(t) {
    const ctx = await t.mkctx();
    const { page, cdp } = await t.open(ctx, BS + '/book/3', { wait: 2000 });
    const trig = page.locator('[role=dialog] button[aria-label="More actions"]');
    const R = await testMenu(page, cdp, {
      trigger: trig, label: 'More actions', isMenu: true,
      after: async () => {
        await trig.click(); await page.waitForTimeout(400);
        await page.locator('[data-popover-content] button', { hasText: /^\s*Edit\s*$/ }).click(); await page.waitForTimeout(500);
        const s = await page.evaluate(() => { const g = window.__gw; return { menu: g.all().some(e => e.matches('[data-popover-content]') && g.visible(e)), a: g.desc(g.deepActive()) }; });
        const ok = !s.menu;
        await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        return [ok ? 'pass' : 'fail', `More actions: "Edit" ${ok ? 'closed the menu' : 'left the menu open'}; focus moved to ${s.a} (Edit opens the form, so focus there is right)`];
      },
    });
    t.record('overlay', 'BookAdminMenu (ui/Popover)', R, 'components/BookAdminMenu.svelte:175-291; ui/Popover.svelte:29-42');
    // TL-4: the menu is portalled to body while a Bits (non-top-layer) modal is open
    await page.goto(BS + '/book/3'); await page.waitForTimeout(2000);
    await trig.click(); await page.waitForTimeout(400);
    const hit = await page.evaluate(() => { const g = window.__gw; const items = g.all().filter(e => e.matches('[data-popover-content] button') && g.visible(e)); const last = items[items.length - 1]; const r = last.getBoundingClientRect(); const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { n: items.length, on: !!h && (h === last || last.contains(h)), at: g.desc(h), bottom: Math.round(r.bottom), ih: innerHeight }; });
    await page.locator('[data-popover-content] button', { hasText: /Populate metadata/ }).click().catch(() => {}); await page.waitForTimeout(600);
    const still = await dialogOpen(page, '[role=dialog][data-dialog-content]');
    t.record('overlay', 'BookAdminMenu (ui/Popover)', { 'TL-4': [hit.on && still ? 'pass' : 'fail', `menu inside the book dialog: last item topmost at its centre ${hit.on} (${hit.at}); choosing "Populate metadata" ${still ? 'kept' : 'closed'} the dialog`] }, 'BookAdminMenu.svelte:175');
    // TL-7: Escape with the menu open inside the dialog
    if (!still) { await page.goto(BS + '/book/3'); await page.waitForTimeout(2000); }
    await trig.click(); await page.waitForTimeout(400);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    const m1 = await page.evaluate(() => window.__gw.all().some(e => e.matches('[data-popover-content]') && window.__gw.visible(e)));
    const d1 = await dialogOpen(page, '[role=dialog][data-dialog-content]');
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    const d2 = await dialogOpen(page, '[role=dialog][data-dialog-content]');
    t.record('overlay', 'BookAdminMenu (ui/Popover)', { 'TL-7': [!m1 && d1 && !d2 ? 'pass' : 'fail', `Escape 1: menu ${m1 ? 'open' : 'closed'}, dialog ${d1 ? 'open' : 'closed'}; Escape 2: dialog ${d2 ? 'open' : 'closed'}`] }, 'BookAdminMenu.svelte:175');
    // Inline confirm: Delete inside the menu (hand-rolled; ConfirmButton is used in BulkActionBar)
    await page.goto(BS + '/book/3'); await page.waitForTimeout(2000);
    const writes = []; page.on('request', r => { if (r.method() !== 'GET') writes.push(r.method() + ' ' + new URL(r.url()).pathname); });
    let browserDialog = false; page.on('dialog', () => { browserDialog = true; });
    await trig.click(); await page.waitForTimeout(400);
    const del = page.locator('[data-popover-content] button', { hasText: /^\s*Delete\s*$/ });
    await del.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
    const s = await page.evaluate(() => { const g = window.__gw; const c = g.all().find(e => e.matches('[data-popover-content]') && g.visible(e)); const a = g.deepActive(); let live = false; for (let n = c; n; n = g.up(n)) if (n.getAttribute && (n.getAttribute('aria-live') || /status|alert/.test(n.getAttribute('role') || ''))) live = true; return { text: c ? c.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) : '', a: g.desc(a), aIn: c && g.within(a, c), live }; });
    const asks = /sure|delete\?/i.test(s.text);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    const afterEsc = await page.evaluate(() => ({ menu: window.__gw.all().some(e => e.matches('[data-popover-content]') && window.__gw.visible(e)), a: window.__gw.desc(window.__gw.deepActive()) }));
    t.record('feedback', 'Delete confirm in BookAdminMenu', {
      'IC-1': [browserDialog ? 'fail' : 'pass', browserDialog ? 'a browser dialog opened' : 'no window.confirm/alert'],
      'IC-2': [asks ? 'pass' : 'fail', `after Delete the menu reads "${s.text.slice(0, 70)}"`],
      'IC-3': [/Yes, delete|Cancel/.test(s.a) && !afterEsc.menu ? 'pass' : 'fail', `focus after first activation on ${s.a}${/Yes, delete|Cancel/.test(s.a) ? '' : ' (not the confirm control)'}; Escape ${afterEsc.menu ? 'kept the menu' : 'closed the menu (backs out)'}, focus on ${afterEsc.a}`],
      'IC-4': [s.live ? 'pass' : 'fail', s.live ? 'confirm text is in a live region' : 'the confirm question is not in a live region and the focused control\'s name doesn\'t carry it'],
      'IC-5': [writes.length ? 'fail' : 'pass', `${writes.length} write requests before confirming${writes.length ? ': ' + writes.join(', ') : ''}`],
    }, 'components/BookAdminMenu.svelte:51-57, Delete');
  },

  async 'download popover (formats routed)'(t) {
    const ctx = await t.mkctx();
    await ctx.route('**/api/books/3/formats', r => r.fulfill({ json: { formats: ['epub', 'pdf'] } }));
    const { page, cdp } = await t.open(ctx, BS + '/book/3', { wait: 2000 });
    const trig = page.locator('[role=dialog] button[aria-label="Download"]');
    const R = await testMenu(page, cdp, { trigger: trig, label: 'Download', isMenu: true });
    t.record('overlay', 'Download menu (ui/Popover)', R, 'components/BookDetailModal.svelte:453-491 (stub formats [] hides it; /api/books/3/formats routed to epub+pdf)');
  },

  async 'toasts from inside the book dialog (TL-1, TL-5, FB)'(t) {
    const ctx = await t.mkctx();
    await ctx.route('**/api/books/3/send**', r => r.fulfill({ status: 500, json: { error: 'stub refused' } }));
    const { page, cdp } = await t.open(ctx, BS + '/book/3', { wait: 2000 });
    await markLiveRegions(page);
    const send = page.locator('[role=dialog] button', { hasText: /Send to eReader/ });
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
    await page.locator('[role=dialog] button[aria-label="Close"]').first().focus();
    await page.evaluate(() => import('/src/lib/toast.js').then(m => m.toast.notice('Conformance focus check')));
    await page.waitForTimeout(500);
    const f4 = await page.evaluate(() => window.__gw.desc(window.__gw.deepActive()));
    t.record('feedback', 'Toaster (error toast, role=alert)', { 'FB-4': [/Close/.test(f4) ? 'pass' : 'fail', `focus on the dialog's Close stayed on ${f4} when a toast appeared (fired via /src/lib/toast.js). After the failed send itself focus fell to ${before}: the Send button disables while sending`] }, 'lib/toast.js');
    // TL-1: readable + its button by pointer and keyboard without dismissing the dialog
    let reachedByTab = false;
    for (let k = 0; k < 30 && !reachedByTab; k++) { await page.keyboard.press('Tab'); reachedByTab = await page.evaluate(() => window.__gw.within(window.__gw.deepActive(), window.__gw.toast)); }
    await page.locator('button[aria-label="Dismiss message"]').last().click({ timeout: 3000 }).catch(e => t.errors.push('dismiss click: ' + String(e).slice(0, 120)));
    await page.waitForTimeout(500);
    const dlg = await dialogOpen(page, '[role=dialog][data-dialog-content]');
    const gone = !(await inspectToast(page, cdp, { textRe: /Send failed/ }));
    t.record('overlay', 'Error toast from the book dialog', { 'TL-1': [info.onTop && reachedByTab && dlg ? 'pass' : 'fail', `toast visible on top ${info.onTop}; its Dismiss reached by Tab ${reachedByTab} (focus trap); clicking Dismiss ${dlg ? 'kept' : 'closed'} the dialog`] }, 'BookDetailModal.svelte:153');
    t.record('feedback', 'Toaster (error toast, role=alert)', {
      'FB-3': ['n/a', 'Bookshelf toasts carry no action (no Undo, by its toast-plus-inline-confirm decision); Dismiss is a close control'],
      'FB-5': ['n/a', 'no action toasts'],
      'FB-6': [gone ? 'pass' : 'fail', `Dismiss message ${gone ? 'removed' : 'did not remove'} the toast`],
    }, 'ui/Toaster.svelte');
    // TL-5: toast fired while the dialog is animating open (from a library tile, motion on), through the product's toast module
    const ctx2 = await t.mkctx('desktop', { reducedMotion: 'no-preference' });
    const { page: p2, cdp: c2 } = await t.open(ctx2, BS + '/');
    await p2.locator('button[aria-label="Open The Count of Monte Cristo"]').click();
    await p2.evaluate(() => import('/src/lib/toast.js').then(m => m.toast.error('Conformance toast while opening')));
    await p2.waitForTimeout(1500);
    const i2 = await inspectToast(p2, c2, { textRe: /Conformance toast while opening/ });
    let ok2 = false, still2 = false;
    if (i2) { await p2.locator('button[aria-label="Dismiss message"]').last().click({ timeout: 3000 }).then(() => { ok2 = true; }).catch(() => {}); await p2.waitForTimeout(500); still2 = await dialogOpen(p2, '[role=dialog][data-dialog-content]'); }
    t.record('overlay', 'Toast fired while the book dialog opens', { 'TL-5': [i2 && i2.onTop && ok2 && still2 ? 'pass' : 'fail', i2 ? `on top ${i2.onTop} (${i2.topAt}); Dismiss clickable ${ok2}; dialog ${still2 ? 'stayed open' : 'closed'} after the click. Fired via /src/lib/toast.js in the page` : 'toast not found'] }, 'lib/toast.js; ui/Toaster.svelte');
    t.record('overlay', 'Undo', NA(['TL-2', 'TL-6'], 'Bookshelf has no Undo toasts and its toaster never moves (ui/Toaster.svelte mounted once in App.svelte:181)'), 'App.svelte:181');
  },

  async 'cover flight over the dialog (TL-3)'(t) {
    const ctx = await t.mkctx('desktop', { reducedMotion: 'no-preference' });
    const { page } = await t.open(ctx, BS + '/');
    await page.evaluate(() => {
      const g = window.__gw; g.flight = [];
      const tick = () => {
        const c = [...document.body.children].find(e => e.matches('div.fixed[aria-hidden=true]') && e.querySelector('img') && e.className.includes('pointer-events-none'));
        const d = document.querySelector('[role=dialog][data-dialog-content]');
        if (c && d) { const r = c.getBoundingClientRect(); c.style.pointerEvents = 'auto'; const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); c.style.pointerEvents = ''; g.flight.push(!!h && (h === c || c.contains(h))); }
        if (g.flight.length < 400) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.locator('button[aria-label="Open The Count of Monte Cristo"]').click();
    await page.waitForTimeout(1500);
    const f = await page.evaluate(() => window.__gw.flight);
    const on = f.filter(Boolean).length;
    t.record('overlay', 'Cover flight (lib/coverFlight.js)', { 'TL-3': [f.length ? (on === f.length ? 'pass' : 'fail') : 'n/a', f.length ? `clone topmost at its centre in ${on}/${f.length} frames while the dialog was open (clone z-toast on <body>; Bits dialog is not in the top layer)` : 'no flight frames seen with the dialog open'] }, 'lib/coverFlight.js:61');
  },

  async 'edit form cover button (hover-only camera)'(t) {
    const ctx = await t.mkctx();
    const { page } = await t.open(ctx, BS + '/book/3', { wait: 2000 });
    await page.locator('[role=dialog] button[aria-label="More actions"]').click(); await page.waitForTimeout(300);
    await page.locator('[data-popover-content] button', { hasText: /^\s*Edit\s*$/ }).click(); await page.waitForTimeout(800);
    const btn = page.locator('[role=dialog] button[title="Change cover"]');
    if (!(await btn.count())) { t.record('hover', 'Edit form: change-cover camera', NA(['HT-1', 'HT-2'], 'cover button not found'), 'components/BookEditForm.svelte:207-229'); return; }
    await btn.evaluate(b => { const o = [...b.querySelectorAll('*')].find(e => /group-hover:opacity-100/.test(e.getAttribute('class') || '')); if (o) o.dataset.gwReveal = '1'; });
    const r = await hoverReveal(page, btn, '[data-gw-reveal]');
    const tctx = await t.mkctx('touch');
    const { page: tp } = await t.open(tctx, BS + '/book/3', { wait: 2000 });
    await tp.locator('[role=dialog] button[aria-label="More actions"]').tap(); await tp.waitForTimeout(300);
    await tp.locator('[data-popover-content] button', { hasText: /^\s*Edit\s*$/ }).tap(); await tp.waitForTimeout(800);
    const touch = await tp.evaluate(() => { const o = [...document.querySelectorAll('[role=dialog] button[title="Change cover"] *')].find(e => /group-hover:opacity-100/.test(e.getAttribute('class') || '')); return o ? +getComputedStyle(o).opacity : null; });
    t.record('hover', 'Edit form: change-cover camera', {
      'HT-1': [r.focus?.shown ? 'pass' : 'fail', `camera opacity at rest ${r.rest?.op}, on hover ${r.hover?.op}, on keyboard focus ${r.focus?.op}`],
      'HT-2': [touch > 0.3 ? 'pass' : 'fail', `camera opacity on a touch phone ${touch} (the button still works on tap, but the cue that it changes the cover never shows)`],
    }, 'components/BookEditForm.svelte:207-229');
  },

  async 'filter sheet and More drawer (phone)'(t) {
    const ctx = await t.mkctx('touch');
    const { page, cdp } = await t.open(ctx, BS + '/');
    const R = await testDialog(page, cdp, { open: openBy(page, page.locator('button[aria-label="Open filters"]')), sel: '[role=dialog][data-dialog-content]', label: 'filter sheet' });
    t.record('overlay', 'Filter sheet (ui/Sheet, bottom)', R, 'components/FilterBottomSheet.svelte:12; ui/Sheet.svelte');
    const { page: p2, cdp: c2 } = await t.open(ctx, BS + '/');
    const R2 = await testDialog(p2, c2, { open: openBy(p2, p2.locator('nav[aria-label="Sections"] button[aria-haspopup="dialog"]')), sel: '[role=dialog][data-dialog-content]', label: 'More drawer' });
    t.record('overlay', 'More drawer (ui/Sheet, left)', R2, 'components/FilterDrawer.svelte:28; TabBar.svelte:35-45');
  },

  async 'wishlist tiles and sheet (wishlist routed)'(t) {
    const ctx = await t.mkctx();
    const books = Array.from({ length: 6 }, (_, i) => ({ id: 900 + i, title: `Wishlist book ${i + 1}`, author: 'Public Domain', cover_url: null, isbn: null }));
    await ctx.route('**/api/wishlist', r => r.fulfill({ json: { books } }));
    const { page, cdp } = await t.open(ctx, BS + '/wishlist');
    const cands = await scanClickables(page, cdp, { scope: 'main' });
    t.record('interactive', 'Wishlist page (/wishlist)', summarizeClickables(cands, 'wishlist'), 'pages/Wishlist.svelte:39-57 (/api/wishlist routed: the stub answers {})');
    const tile = page.locator('div[role=button]', { hasText: 'Wishlist book 1' }).first();
    if (!(await tile.count())) { t.record('interactive', 'Wishlist tile', NA(['IE-2'], 'no tile rendered'), 'pages/Wishlist.svelte:51'); return; }
    const sheetOpen = () => dialogOpen(page, '[role=dialog][data-dialog-content]');
    await tile.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(600); const byEnter = await sheetOpen();
    if (byEnter) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    await tile.focus(); await page.keyboard.press(' '); await page.waitForTimeout(600); const bySpace = await sheetOpen();
    if (bySpace) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
    t.record('interactive', 'Wishlist tile (div role=button)', { 'IE-2': [byEnter && bySpace ? 'pass' : 'fail', `Enter opens the sheet: ${byEnter}; Space: ${bySpace}`] }, 'pages/Wishlist.svelte:51-57');
    const R = await testDialog(page, cdp, { open: openBy(page, tile), sel: '[role=dialog][data-dialog-content]', label: 'wishlist sheet' });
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

export const CASES = { bookshelf, snowlands: {}, portfolio: {}, crittable: {} };
