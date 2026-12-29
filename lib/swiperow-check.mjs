// SwipeRow checks (contract/swiperow.md, SW-1..4), on any page: Groundwork's fixture or a product's phone list on its
// stub. Chrome only: touch drags and touch cancels go through the DevTools protocol (Input.dispatchTouchEvent).
//
// A page map says where a row is and how to see what happened; the checks never edit the page. Each gesture runs on a
// fresh page (open() is called again), since actions change state.
//   { open: () => Promise<page>,                    a fresh page at 390, touch enabled, ready
//     row: page => Locator,                          the row to swipe (its box is where the finger goes)
//     surface?: page => Locator,                     the part that slides (for "is it home"); default: the row
//     tapped: page => Promise<string>,               a snapshot that a plain tap on the row changes
//     tapX?: number,                                 where a plain tap lands, as a fraction of the row's width (0.5)
//     actions: [{ name, dx,                          the swipe that runs or reveals it (px, signed)
//                 snap: page => Promise<string>,     a snapshot that the action changes
//                 routes: [page => Promise<Locator|null>] | [],  each way to it without a gesture
//                 behind?: true }] }                 its route is a button behind the row (must be uncovered when focused)

export const SW_IDS = ['SW-1', 'SW-2', 'SW-3', 'SW-4'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function touch(page) { return page.context().newCDPSession(page); }
const pt = (x, y) => [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }];
async function drag(page, cdp, path, end) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(...path[0]) });
  for (const p of path.slice(1)) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(...p) }); await sleep(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] });
}
const line = (x0, y0, x1, y1, n = 12) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
async function geometry(map, page) {
  const row = map.row(page); await row.scrollIntoViewIfNeeded(); await sleep(150);
  const b = await row.boundingBox(); return { row, b, y: b.y + Math.min(b.height / 2, 28) };
}
const startX = (b, dx) => dx < 0 ? b.x + b.width * 0.75 : b.x + b.width * 0.25;
const transformOf = async (map, page) => (map.surface ? map.surface(page) : map.row(page)).first().evaluate(e => { const t = getComputedStyle(e).transform; return t === 'none' ? 0 : Math.round(new DOMMatrix(t).m41); }).catch(() => 0);

// one gesture on a fresh page: before → act → after (snapshots from `snap`)
async function trial(map, snap, act) {
  const page = await map.open();
  try {
    const s0 = await snap(page); const g = await geometry(map, page); const cdp = await touch(page);
    const extra = await act(page, cdp, g);
    await sleep(700);
    const s1 = await snap(page); return { changed: s0 !== s1, s0, s1, home: (await transformOf(map, page)) === 0, ...extra };
  } finally { await page.context().close(); }
}

export async function checkRow(map) {
  const out = Object.fromEntries(SW_IDS.map(id => [id, []]));
  const add = (id, result, note) => out[id].push([result, note]);
  // positive control for the tap
  const tap = await trial(map, map.tapped, async (page, cdp, g) => { const x = g.b.x + g.b.width * (map.tapX ?? 0.5); await drag(page, cdp, [[x, g.y]], 'touchEnd'); });
  for (const a of map.actions) {
    const swipePath = g => line(startX(g.b, a.dx), g.y, startX(g.b, a.dx) + a.dx, g.y);
    const rel = await trial(map, a.snap, (page, cdp, g) => drag(page, cdp, swipePath(g), 'touchEnd'));
    const ctl = rel.changed ? '' : ' (n/a: a release past the commit distance changed nothing the check can see)';
    // SW-2: cancel past the commit distance
    const can = await trial(map, a.snap, (page, cdp, g) => drag(page, cdp, swipePath(g), 'touchCancel'));
    add('SW-2', !rel.changed ? 'n/a' : !can.changed && can.home ? 'pass' : 'fail', `${a.name}: released ${rel.changed ? 'acts' : 'no change'}; cancelled ${can.changed ? 'ACTS' : 'no action'}, ${can.home ? 'home' : 'not home'}${ctl}`);
    // SW-1: up 140px (the page scrolls on), then sideways past the commit distance, released
    const ver = await trial(map, a.snap, async (page, cdp, g) => {
      const x0 = startX(g.b, a.dx), down = line(x0, g.y, x0, g.y - 140, 10).slice(0, -1);
      const room = await page.evaluate(() => { const d = document.scrollingElement; return d.scrollHeight - innerHeight - scrollY; });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(...down[0]) });
      let maxShift = 0;
      for (const p of down.slice(1)) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(...p) }); await sleep(16); maxShift = Math.max(maxShift, Math.abs(await transformOf(map, page))); }
      const yAfterDown = (await g.row.boundingBox().catch(() => null))?.y;
      for (const p of line(x0, g.y - 140, x0 + a.dx, g.y - 140).slice(1)) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(...p) }); await sleep(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      return { maxShift, room, scrolled: yAfterDown != null && Math.abs(yAfterDown - g.b.y) > 20 };
    });
    add('SW-1', !rel.changed ? 'n/a' : !ver.changed && ver.maxShift === 0 && (ver.scrolled || ver.room < 60) ? 'pass' : 'fail', `${a.name}: vertical then sideways → ${ver.changed ? 'ACTS' : 'no action'}; row moved ${ver.maxShift}px while vertical; page ${ver.scrolled ? 'scrolled' : ver.room < 60 ? `had no room to scroll (${Math.round(ver.room)}px left)` : 'DID NOT scroll'}${ctl}`);
    // SW-3: short and full swipes, touch and mouse; the row's tap must not happen
    const short = await trial(map, map.tapped, (page, cdp, g) => drag(page, cdp, line(startX(g.b, a.dx), g.y, startX(g.b, a.dx) + a.dx * 0.4, g.y), 'touchEnd'));
    const full = await trial(map, map.tapped, (page, cdp, g) => drag(page, cdp, swipePath(g), 'touchEnd'));
    const mouse = await trial(map, map.tapped, async (page, cdp, g) => { const [[x0, y]] = swipePath(g); await page.mouse.move(x0, y); await page.mouse.down(); for (const [x] of swipePath(g).slice(1)) await page.mouse.move(x, y); await page.mouse.up(); });
    const tapNote = tap.changed ? '' : ' (n/a: a plain tap changed nothing the check can see)';
    add('SW-3', !tap.changed ? 'n/a' : [short, full, mouse].some(t => t.changed) ? 'fail' : 'pass', `${a.name}: plain tap ${tap.changed ? 'taps' : 'no change'}; short swipe ${short.changed ? 'TAPS' : 'no tap'}, full ${full.changed ? 'TAPS' : 'no tap'}, mouse ${mouse.changed ? 'TAPS' : 'no tap'}${tapNote}`);
    // SW-4: each route without a gesture
    if (!a.routes.length) { add('SW-4', 'fail', `${a.name}: no route without a gesture`); continue; }
    for (const route of a.routes) {
      const page = await map.open();
      try {
        const loc = await route(page);
        if (!loc || !(await loc.count())) { add('SW-4', 'fail', `${a.name}: its route found no control`); continue; }
        const el = loc.first();
        const info = await el.evaluate(e => ({ name: (e.getAttribute('aria-label') || e.labels?.[0]?.innerText || e.innerText || '').trim().replace(/\s+/g, ' '), inert: !!e.closest('[inert]'), hidden: !!e.closest('[aria-hidden=true]') || !e.getClientRects().length, tab: e.tabIndex >= 0 && !e.disabled }));
        await el.focus(); await sleep(450);
        const cover = await el.evaluate(e => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y); return document.activeElement === e && !!h && (h === e || e.contains(h) || (e.labels && [...e.labels].some(l => l.contains(h)))); });
        const ok = info.name && !info.inert && !info.hidden && info.tab && (!a.behind || cover);
        add('SW-4', ok ? 'pass' : 'fail', `${a.name}: "${info.name.slice(0, 40)}"${info.inert ? ' INERT' : ''}${info.hidden ? ' HIDDEN' : ''}${info.tab ? '' : ' NOT TABBABLE'}${a.behind ? (cover ? ', uncovered when focused' : ', COVERED when focused') : ''}`);
      } finally { await page.context().close(); }
    }
  }
  const roll = rs => rs.some(r => r[0] === 'fail') ? 'fail' : rs.every(r => r[0] === 'n/a') ? 'n/a' : 'pass';
  return Object.fromEntries(SW_IDS.map(id => [id, [roll(out[id]), out[id].map(r => r[1]).join('; ')]]));
}
