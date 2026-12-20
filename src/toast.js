// <gw-toast-region>: where a product's toasts live. Contracts: contract/feedback.md (FB-1..8) and the top-layer policy
// in contract/overlay.md (TL-1, TL-2, TL-5, TL-6). Docs: docs/components/toast.md.
//
// A modal <dialog> makes everything outside it inert, a toast in the top layer beside it included (visible, but no
// click and no Tab). So the region follows the topmost open modal gw-dialog: it moves to the end of that <dialog>
// when the dialog opens, and back to <body> when it closes, toasts and all. Inside, the toasts are in the dialog's focus
// and outside-click boundaries: Tab reaches their buttons and a click on one doesn't close the dialog.
//
// Only a node no framework rendered may move (the light-DOM rule), so the product creates the region with script and
// renders its toasts INTO it (Svelte mount(), React createRoot(), or plain DOM); the framework owns the toasts, the
// region owns only itself:
//
//   const region = document.createElement('gw-toast-region'); document.body.append(region);
//   mount(Toaster, { target: region });            // the product's own toaster, rendered inside
//   region.addEventListener('gw-dismiss', e => dismiss(e.detail.id));
//   region.addEventListener('gw-hold', e => e.detail.held ? holdTimers() : releaseTimers());
//
// The product's markup inside: a persistent live region (role=status; role=alert for errors) that exists before any
// toast (FB-1), and per toast an element with data-gw-toast="<id>", holding an optional close button
// [data-gw-part=close] (FB-6). What the region adds:
//   - follows the topmost modal (above); moves with moveBefore where the browser has it, which keeps focus and state;
//     otherwise remove-and-append, putting focus back where it was (TL-6)
//   - gw-hold { held } while the pointer is on a toast or focus is in the region, so the product pauses its timers
//     (FB-5, WCAG 2.2.1); or, for a toast that carries data-gw-duration="<ms>", it keeps that timer itself, paused the
//     same way, and fires gw-dismiss { reason: 'timeout' } when it runs out
//   - Escape with focus in a toast dismisses that toast and nothing else (through the core's layer stack: the region
//     is the topmost layer exactly while it holds focus, so the dialog behind stays open)
//   - a click on [data-gw-part=close] fires gw-dismiss { reason: 'close-control' }
//   - after a dismissal from inside, focus goes to the next toast's close control, or back to where it was before it
//     entered the region, or to the dialog; never to <body> (FB-6)
//   - it never takes focus when a toast appears (FB-4)
import { GwElement, openLayer, closeLayer, watchLayers, topModal, activeElement } from './core.js';

export class GwToastRegion extends GwElement {
  static tag = 'gw-toast-region';
  static meta = {
    tag: 'gw-toast-region',
    summary: 'The home of a product\'s toasts: follows the topmost modal dialog so toasts stay readable and reachable, pauses on hover and focus, dismisses on Escape and its close control.',
    attributes: {},
    properties: {
      held: { type: 'boolean', readonly: true, doc: 'True while the pointer is on a toast or focus is in the region.' },
      home: { type: 'Element | null', readonly: true, doc: 'Where it lives now: <body>, or the <dialog> of the topmost open modal gw-dialog.' },
    },
    methods: { dismiss: { signature: '(toast: Element, reason?: string) => void', doc: 'Ask the product to remove a toast (fires gw-dismiss), moving focus first if it was inside.' } },
    events: {
      'gw-dismiss': { detail: "{ id: string; reason: 'close-control' | 'escape' | 'timeout' | 'product' }", doc: 'The person (or a data-gw-duration timer) dismissed the toast whose data-gw-toast is id. The product removes it.' },
      'gw-hold': { detail: '{ held: boolean }', doc: 'The pointer entered a toast or focus entered the region (held), or both left. Pause and resume timers.' },
    },
    parts: { toast: '[data-gw-toast="<id>"]: one toast (optional data-gw-duration="<ms>")', close: '[data-gw-part=close]: a toast\'s dismiss button' },
    tokens: {},
  };

  #wired = false; #held = false; #pointer = false; #focus = false; #returnTo = null; #layer = null; #rehome = false;
  #timers = new Map();   // toast element -> { left, since, t }

  get held() { return this.#held; }
  get home() { return this.parentElement; }

  connected() {
    if (this.#wired) { this.#follow(); return; }
    this.#wired = true;
    this.addEventListener('pointerover', e => { if (e.target.closest?.('[data-gw-toast]')) this.#setPointer(true); });
    this.addEventListener('pointerout', e => { const to = e.relatedTarget; if (!to || !to.closest?.('[data-gw-toast]') || !this.contains(to)) this.#setPointer(false); });
    // a toast removed under the pointer may fire no pointerout: when toasts go, let go unless one is still hovered
    new MutationObserver(() => { if (this.#pointer && !this.querySelector('[data-gw-toast]:hover')) this.#setPointer(false); }).observe(this, { childList: true, subtree: true });
    this.addEventListener('focusin', e => {
      if (!this.#focus && e.relatedTarget && !this.contains(e.relatedTarget)) this.#returnTo = e.relatedTarget;
      this.#focus = true; this.#hold();
      if (!this.#layer) { this.#layer = { host: this, escape: ev => this.#escape(ev) }; openLayer(this.#layer); }
    });
    this.addEventListener('focusout', e => {
      if (e.relatedTarget && this.contains(e.relatedTarget)) return;
      // focus may be leaving because its toast is being removed; check once things settle
      setTimeout(() => { if (this.contains(activeElement())) return; this.#focus = false; this.#hold(); if (this.#layer) { closeLayer(this.#layer); this.#layer = null; } }, 0);
    });
    this.addEventListener('click', e => {
      const c = e.target.closest?.('[data-gw-part=close]'); const t = c?.closest('[data-gw-toast]');
      if (t && this.contains(t)) this.dismiss(t, 'close-control');
    });
    new MutationObserver(() => this.#sync()).observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-gw-duration'] });
    watchLayers(() => this.#follow());
    this.#follow(); this.#sync();
  }
  // moved by moveBefore: nothing to tear down or set up
  connectedMoveCallback() {}
  disconnected() {
    // removed together with the dialog it lived in (the dialog's own element went): come home to <body>
    if (this.#rehome) queueMicrotask(() => { if (!this.isConnected) { this.#rehome = false; document.body.append(this); } });
  }

  #follow() {
    const to = topModal() || document.body;
    if (this.parentElement === to) return;
    const had = this.contains(activeElement()) ? activeElement() : null;
    try {
      if (typeof to.moveBefore === 'function' && this.isConnected && to.isConnected) to.moveBefore(this, null); else to.append(this);
    } catch { to.append(this); }
    if (had && activeElement() !== had && had.isConnected) had.focus({ preventScroll: true });
    this.#rehome = to !== document.body;
  }

  #setPointer(on) { if (on !== this.#pointer) { this.#pointer = on; this.#hold(); } }
  #hold() {
    const held = this.#pointer || this.#focus;
    if (held === this.#held) return;
    this.#held = held;
    const now = performance.now();
    for (const [el, s] of this.#timers) {
      if (held) { clearTimeout(s.t); s.t = 0; s.left -= now - s.since; }
      else { s.since = now; s.t = setTimeout(() => this.#expire(el), Math.max(s.left, 1000)); }   // at least 1 s more after a hold
    }
    this.emit('gw-hold', { held });
  }

  // toasts that carry data-gw-duration are timed here
  #sync() {
    const now = performance.now(), seen = new Set();
    for (const el of this.querySelectorAll('[data-gw-toast][data-gw-duration]')) {
      seen.add(el);
      if (this.#timers.has(el)) continue;
      const ms = parseFloat(el.getAttribute('data-gw-duration'));
      if (!(ms > 0)) continue;
      const s = { left: ms, since: now, t: 0 };
      if (!this.#held) s.t = setTimeout(() => this.#expire(el), ms);
      this.#timers.set(el, s);
    }
    for (const [el, s] of this.#timers) if (!seen.has(el) || !el.isConnected) { clearTimeout(s.t); this.#timers.delete(el); }
  }
  #expire(el) { this.#timers.delete(el); if (el.isConnected) this.dismiss(el, 'timeout'); }

  #escape(e) {
    const t = activeElement()?.closest?.('[data-gw-toast]');
    if (!t || !this.contains(t)) return false;
    e.preventDefault(); e.stopPropagation();
    this.dismiss(t, 'escape');
    return true;
  }

  dismiss(toast, reason = 'product') {
    const s = this.#timers.get(toast); if (s) { clearTimeout(s.t); this.#timers.delete(toast); }
    if (toast.contains(activeElement())) this.#refocus(toast);
    this.emit('gw-dismiss', { id: toast.getAttribute('data-gw-toast'), reason });
  }

  // focus leaves a toast that is going: the next toast's close control, the previous one's, where it came from, the
  // dialog; never <body>
  #refocus(toast) {
    const toasts = [...this.querySelectorAll('[data-gw-toast]')], i = toasts.indexOf(toast);
    const close = t => t && t.querySelector('[data-gw-part=close]');
    const usable = el => el && el.isConnected && !el.closest('[inert]') && !el.disabled && (el.checkVisibility ? el.checkVisibility() : true) && (!topModal() || topModal().contains(el));
    const to = [close(toasts[i + 1]), close(toasts[i - 1]), this.#returnTo, topModal()].find(usable);
    if (to === this.#returnTo || to === topModal()) { this.#focus = false; if (this.#layer) { closeLayer(this.#layer); this.#layer = null; } }
    if (to) { if (to === topModal() && !to.hasAttribute('tabindex')) to.tabIndex = -1; to.focus({ preventScroll: true }); }
  }
}
