// <gw-dialog>: a modal dialog on the native <dialog> and showModal(), or with sheet="start|end|top|bottom" a sheet (a
// drawer: the same dialog against an edge, sliding from it; the motion is in dialog.css). Contract: contract/overlay.md
// (DLG-1..13, TL-4, TL-7). Docs: docs/components/dialog.md.
//
//   <gw-dialog>
//     <dialog data-gw-part="surface" aria-labelledby="t">             the product's own markup: the element never
//       <button type="button" data-gw-part="close" aria-label="Close">×</button>      creates children (light DOM)
//       <h2 id="t" data-gw-part="title">…</h2>
//       <div data-gw-part="body">…</div>
//     </dialog>
//   </gw-dialog>
//
// What the platform gives (showModal): the top layer, the rest of the page inert to pointer, Tab and assistive tech,
// and Escape as a close request. What this adds:
//   - open is the product's state. Set it to open or close. When the person closes it (Escape, the close control, a
//     click on the backdrop), the element closes and fires gw-toggle { open: false, reason } after the fact; the
//     product applies that to its own state. open may be set before the element is connected (React and Svelte set
//     properties before inserting); it acts on connect.
//   - focus in: an [autofocus] control if the product marked one, otherwise the dialog itself, so a pointer open draws
//     no focus ring on the first button.
//   - focus held: Tab and Shift+Tab wrap inside (Chrome lets a modal dialog's Tab fall out to the document).
//   - focus back: to the element that had focus when it opened, or `returnFocus` if that one is gone; never <body>.
//   - scroll lock: the page behind doesn't scroll, set on <html> through CSSOM (so a strict style-src is fine) and put
//     back on close; its scroll position is unchanged.
//   - aria-labelledby from [data-gw-part=title] when the product didn't name the dialog itself.
//   - Gate B fixes (docs/baseline/matrix.md): content may overflow the dialog instead of being clipped (anatomy CSS:
//     overflow is visible on the surface and the body scrolls), and Escape closes an open inner menu or dropdown first,
//     whichever library owns it, instead of the dialog.
import { GwElement, openLayer, closeLayer, pressedAbove, activeElement, tabbables, ensureId, HELD } from './core.js';

const locks = { n: 0, saved: null };
function lockScroll() {
  if (locks.n++ > 0) return;
  const de = document.documentElement, s = de.style;
  locks.saved = { overflow: s.overflow, gutter: s.scrollbarGutter, x: scrollX, y: scrollY };
  // a classic scrollbar would vanish with overflow: hidden and shift the page sideways; keep its gutter
  if (innerWidth - de.clientWidth > 0) s.scrollbarGutter = 'stable';
  s.overflow = 'hidden';
}
function unlockScroll() {
  if (locks.n === 0 || --locks.n > 0) return;
  const s = document.documentElement.style, v = locks.saved;
  s.overflow = v.overflow; s.scrollbarGutter = v.gutter;
  if (scrollX !== v.x || scrollY !== v.y) scrollTo(v.x, v.y);
}

// An open layer inside the dialog that this library doesn't own: a popup trigger inside (aria-haspopup, or a
// combobox) whose popup is showing (Mantine, Bits UI), or a showing popover that is not a gw layer. A trigger says
// it is open with aria-expanded="true" (Bits UI), or only by pointing aria-controls at a popup that is showing
// (Mantine's Select, MultiSelect, and Autocomplete set aria-controls while open and never aria-expanded: found in
// Snowlands' printing picker, where one Escape closed the dropdown and the dialog together). A disclosure
// (aria-expanded without aria-haspopup: an expanded section) is not a layer and never holds Escape (found in
// Bookshelf's filter sheet, where an open "All authors" list left Escape dead).
function innerLayerOpen(d) {
  for (const t of d.querySelectorAll(':is([aria-haspopup]:not([aria-haspopup="false"]), [role=combobox]):is([aria-expanded="true"], [aria-controls]):not([aria-expanded="false"])')) {
    const id = t.getAttribute('aria-controls'); const p = id && (t.getRootNode().getElementById?.(id) || document.getElementById(id));
    if (p ? p.checkVisibility?.() : t.getAttribute('aria-expanded') === 'true') return true;
  }
  for (const p of d.querySelectorAll('[popover]')) if (p.matches(':popover-open') && !p.closest('[data-gw-layer]')) return true;
  return false;
}

export class GwDialog extends GwElement {
  static tag = 'gw-dialog';
  static observedAttributes = ['open'];
  static meta = {
    tag: 'gw-dialog',
    summary: 'A modal dialog on the native <dialog>: top layer, inert page, focus in, held, and returned, scroll lock, Escape, a real close control.',
    attributes: {
      open: { type: 'boolean', doc: 'Open state, as an attribute (removed when the person closes it). Prefer the property.' },
      'light-dismiss': { type: "'on' | 'off'", doc: "A click on the backdrop closes it (default 'on')." },
      sheet: { type: "'start' | 'end' | 'top' | 'bottom'", doc: 'A sheet: the dialog against that edge, full length along it, sliding in from it (a drawer). Same behaviour as a dialog.' },
    },
    properties: {
      open: { type: 'boolean', doc: 'Open state, owned by the product. Settable before the element is connected.' },
      returnFocus: { type: 'HTMLElement | null', doc: 'Where focus goes on close if the opener is gone.' },
      surface: { type: 'HTMLDialogElement | null', readonly: true, doc: 'The <dialog> child.' },
    },
    methods: { requestClose: { signature: '(reason?: string) => void', doc: 'Close as if the person did: fires gw-toggle.' } },
    events: { 'gw-beforetoggle': { detail: '{ open: false; reason: string }', doc: 'Before a close the person asked for (Escape, the close control, the backdrop), while the dialog still shows. preventDefault() keeps it open (unsaved input, DLG-6); not cancelable for a native close that already happened.' }, 'gw-toggle': { detail: '{ open: boolean; reason: string }', doc: "After the dialog opens or closes. reason: 'product' (open was set), 'escape', 'close-control', 'backdrop', 'native' (a close request the platform made, or <form method=dialog>), 'disconnect'." } },
    parts: { surface: 'the <dialog>', close: 'a close button (required: DLG-9)', title: 'the heading that names it', body: 'the content; it scrolls when the content is taller than the viewport' },
    tokens: {
      '--gw-dialog-bg': 'Canvas', '--gw-dialog-fg': 'CanvasText', '--gw-dialog-border': '1px solid CanvasText', '--gw-dialog-radius': '0',
      '--gw-dialog-shadow': 'none', '--gw-dialog-padding': '1rem', '--gw-dialog-width': 'min(40rem, 100% - 2rem)', '--gw-dialog-max-height': 'calc(100% - 2rem)',
      '--gw-dialog-scrim': 'rgb(0 0 0 / 0.5)', '--gw-dialog-scrim-filter': 'none', '--gw-dialog-duration': '0s', '--gw-dialog-exit-duration': 'var(--gw-dialog-duration)',
      '--gw-dialog-easing': 'ease', '--gw-dialog-exit-easing': 'var(--gw-dialog-easing)', '--gw-dialog-scale': '1', '--gw-dialog-close-size': '2.75rem',
      '--gw-sheet-size': 'min(24rem, 100%) across; 85% for top and bottom', '--gw-sheet-radius': '0',
    },
  };

  #open = false; #layer = null; #opener = null; #wired = null;
  returnFocus = null;

  get open() { return this.#open; }
  set open(v) { this.#set(!!v, 'product', false); }
  get surface() { return this.querySelector(':scope > dialog'); }
  attributeChangedCallback(name, _old, v) { if (name === 'open' && (v !== null) !== this.#open) this.#set(v !== null, 'product', false); }
  requestClose(reason = 'product') { this.#set(false, reason, true); }

  connected() {
    this.upgradeProperty('open'); this.upgradeProperty('returnFocus');
    if (!this.#wired) {
      this.#wired = true;
      this.addEventListener('click', e => this.#onClick(e));
      this.addEventListener('keydown', e => this.#onKeydown(e));
      // a close the platform made (a close request we didn't take, <form method=dialog>): sync the state
      this.addEventListener('close', e => { if (e.target === this.surface && this.#open) this.#set(false, 'native', true, true); }, true);
    }
    if (this.#open) this.#show();
  }
  disconnected() { if (this.#open) { this.#hide('disconnect', true); } }

  #set(open, reason, emit, already = false) {
    if (open === this.#open) return;
    // a close the person asked for is announced first, while the dialog is still showing, so the product can measure
    // or save from it (Bookshelf's cover flies back from the dialog's cover). Cancelable, unless it already happened.
    if (!open && emit && this.isConnected) {
      const ok = this.dispatchEvent(new CustomEvent('gw-beforetoggle', { detail: { open: false, reason }, bubbles: false, composed: false, cancelable: !already }));
      if (!ok && !already) return;
    }
    this.#open = open;
    if (!this.isConnected) return;   // acted on in connected()
    if (open) this.#show(); else this.#hide(reason, emit, already);
    if (!open && this.hasAttribute('open')) this.removeAttribute('open');
    if (open || emit) this.emit('gw-toggle', { open, reason });
  }

  #show() {
    const d = this.surface; if (!d) { console.warn('gw-dialog: needs a <dialog> child'); return; }
    if (!d.hasAttribute('aria-label') && !d.hasAttribute('aria-labelledby')) { const t = d.querySelector('[data-gw-part=title]'); if (t) d.setAttribute('aria-labelledby', ensureId(t, 'gw-dialog-title')); }
    // checked after the current render: a framework may set open before it renders the dialog's contents
    queueMicrotask(() => { if (this.#open && !d.querySelector('[data-gw-part=close], [data-gw-close]')) console.warn('gw-dialog: no close control ([data-gw-part=close]); DLG-9 needs one'); });
    this.#opener = activeElement();
    if (!d.open) d.showModal();
    // focus in: the product's [autofocus], else the dialog itself (showModal may have picked the first button)
    if (!d.querySelector('[autofocus]')) { if (!d.hasAttribute('tabindex')) d.tabIndex = -1; d.focus({ preventScroll: true }); }
    lockScroll();
    this.setAttribute('data-gw-state', 'open');
    this.#layer = { host: this, surface: d, escape: e => this.#escape(e) };
    openLayer(this.#layer);
  }

  #hide(reason, emit, already = false) {
    const d = this.surface;
    if (this.#layer) { closeLayer(this.#layer); this.#layer = null; }
    if (d && d.open && !already) d.close();
    unlockScroll();
    this.setAttribute('data-gw-state', 'closed');
    // focus back: the opener if it's still in the page and focusable, else returnFocus; never <body>
    const to = [this.#opener, this.returnFocus].find(el => el && el.isConnected && el !== document.body && typeof el.focus === 'function');
    this.#opener = null;
    if (to) to.focus({ preventScroll: true });
  }

  #escape(e) {
    const d = this.surface; if (!d) return false;
    e.preventDefault();   // cancels the dialog's own close request for this key either way
    if (innerLayerOpen(d)) return HELD;   // an inner menu or dropdown closes first, by its own handler (Gate B)
    this.#set(false, 'escape', true);
    return true;
  }

  #onClick(e) {
    const d = this.surface; if (!d || !this.#open) return;
    // its own close control: not one that belongs to a gw component inside it (a toast's Dismiss, in a moved toast region)
    const c = e.target.closest?.('[data-gw-part=close], [data-gw-close]');
    if (c && d.contains(c) && c.closest('[data-gw-root]') === this) { this.#set(false, 'close-control', true); return; }
    // the backdrop: a click whose target is the <dialog> itself, outside its box
    // not when the press began with a menu open above it: that press was the menu's outside click (one press closes one layer)
    if (e.target === d && !pressedAbove(this.#layer) && this.getAttribute('light-dismiss') !== 'off') {
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) this.#set(false, 'backdrop', true);
    }
  }

  // focus held: wrap Tab at the ends (and from the dialog itself)
  #onKeydown(e) {
    if (e.key !== 'Tab' || !this.#open || e.defaultPrevented) return;
    const d = this.surface; const t = tabbables(d);
    const a = activeElement();
    if (!t.length) { e.preventDefault(); d.focus({ preventScroll: true }); return; }
    const first = t[0], last = t[t.length - 1];
    if (e.shiftKey && (a === first || a === d)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }
}
