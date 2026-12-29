// Two swipe-row models on one page, for contract/swiperow.md SW-1..4. ?neg=<key> breaks one outcome:
//   nolock  SW-1  no direction decision and touch-action none: a vertical drag moves the row and blocks the page's scroll
//   cancel  SW-2  a pointercancel is handled as a release
//   tapup   SW-3  the row's tap runs on every pointerup, swipe or not
//   noroute SW-4  no other way to the actions: the buttons behind are inert, and the More buttons are gone
//   covered SW-4  focusing a button behind the row doesn't open it, so it is focused while covered
const neg = new URLSearchParams(location.search).get('neg') || '';
const say = s => { document.getElementById('status').textContent = s; document.getElementById('log').textContent += s + '\n'; };
const TITLES = ['Middlemarch', 'Anna Karenina', 'The Woman in White', 'Bleak House'];

function swipe(li, { model, actionsWidth = 144, commit = 120, onLeft, onRight, onFull, onTap }) {
  const surface = li.querySelector('.surface'), behind = li.querySelector('.behind');
  let start = null, offset = 0, open = false, moved = false;
  const set = (x, settle) => { offset = x; surface.style.transition = settle ? 'transform 150ms ease-out' : 'none'; surface.style.transform = x ? `translateX(${x}px)` : ''; };
  if (neg === 'nolock') surface.style.touchAction = 'none';
  surface.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; start = { x: e.clientX, y: e.clientY, base: offset, decided: false, h: false }; moved = false; });
  surface.addEventListener('pointermove', e => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!start.decided) {
      if (neg === 'nolock') { if (Math.abs(dx) < 8) return; start.h = true; }
      else { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; start.h = Math.abs(dx) > Math.abs(dy); }
      start.decided = true;
      if (start.h) surface.setPointerCapture?.(e.pointerId);
    }
    if (!start.h) return;
    moved = true;
    let x = start.base + dx;
    if (model === 'reveal' || !onRight) x = Math.min(0, x);
    if (model !== 'reveal' && !onLeft) x = Math.max(0, x);
    set(x, false);
  });
  const end = cancelled => {
    const s = start; start = null;
    if (!s || !s.h) return;
    if (cancelled) { set(0, true); open = false; return; }
    if (model === 'reveal') {
      if (-offset > li.offsetWidth * 0.6 && onFull) { set(0, true); onFull(); }
      else if (-offset > actionsWidth / 2) { set(-actionsWidth, true); open = true; }
      else { set(0, true); open = false; }
    } else {
      const x = offset; set(0, true);
      if (x > commit && onRight) onRight(); else if (x < -commit && onLeft) onLeft();
    }
  };
  surface.addEventListener('pointerup', () => { end(false); if (neg === 'tapup') onTap(); });
  surface.addEventListener('pointercancel', () => end(neg !== 'cancel'));
  surface.addEventListener('click', e => {
    if (e.target.closest('button')) return;
    if (moved) { moved = false; e.preventDefault(); return; }
    if (open) { set(0, true); open = false; return; }
    if (neg !== 'tapup') onTap();
  });
  if (behind) {
    if (neg === 'noroute') behind.inert = true;
    behind.addEventListener('focusin', () => { if (neg !== 'covered') { set(-actionsWidth, true); open = true; } });
  }
}

const reveal = document.getElementById('reveal');
for (const t of TITLES) {
  const li = document.createElement('li');
  li.innerHTML = `<div class="behind" role="group" aria-label="Actions for ${t}"><button type="button" class="done">Done</button><button type="button" class="hide">Hide</button></div><div class="surface"><span class="title">${t}</span></div>`;
  const hide = () => { say(`hide: ${t}`); li.remove(); };
  li.querySelector('.done').addEventListener('click', () => say(`done: ${t}`));
  li.querySelector('.hide').addEventListener('click', hide);
  li.querySelector('.done').setAttribute('aria-label', `Done with ${t}`);
  li.querySelector('.hide').setAttribute('aria-label', `Hide ${t}`);
  reveal.append(li);
  swipe(li, { model: 'reveal', onFull: hide, onTap: () => say(`tap: ${t}`) });
}

const commit = document.getElementById('commit');
for (const t of TITLES) {
  const li = document.createElement('li');
  li.innerHTML = `<div class="surface"><span class="title">${t}</span>${neg === 'noroute' ? '' : `<button type="button" class="more" aria-expanded="false">More<span class="vh"> for ${t}</span></button>`}</div><div class="menu" hidden><button type="button" class="star">Star ${t}</button><button type="button" class="remove">Remove ${t}</button></div>`;
  const title = li.querySelector('.title'), menu = li.querySelector('.menu');
  const star = () => { title.textContent = title.textContent.startsWith('★') ? t : `★${t}`; say(`star: ${t}`); };
  const remove = () => { say(`remove: ${t}`); li.remove(); };
  li.querySelector('.star').addEventListener('click', star);
  li.querySelector('.remove').addEventListener('click', remove);
  li.querySelector('.more')?.addEventListener('click', e => { const b = e.currentTarget, on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(on)); menu.hidden = !on; });
  commit.append(li);
  swipe(li, { model: 'commit', onRight: star, onLeft: remove, onTap: () => say(`tap: ${t}`) });
}
