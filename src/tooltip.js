// <gw-tooltip>: supplementary text on hover, keyboard focus, and tap. Contract: contract/interactive.md (HT-1..9).
// Docs: docs/components/tooltip.md. WAI-ARIA APG Tooltip pattern, plus the touch path and WCAG 1.4.13.
//
//   <a href="…" id="src">Source</a>
//   <gw-tooltip for="src" popover="manual">Shopify earnings call transcript</gw-tooltip>
//
// popover="manual" in the markup keeps the text hidden before the script runs (the element adds it if missing).
// - Opens on a resting pointer (after `delay`), on keyboard focus (:focus-visible, at once), and on a tap. On a link,
//   tap-link="preview" makes the first tap only show it and a second tap follow the link (the product's call).
// - Stays while the pointer is on the trigger or the tooltip, or focus is on the trigger; never times out (HT-6).
// - The pointer can move onto it: leaving the trigger starts a short `grace`, which entering the tooltip cancels (HT-4).
// - Escape hides it without moving focus and without closing anything else (HT-3, TL-7: the core's layer stack).
// - The trigger's aria-describedby gets the tooltip's id (HT-5), next to any ids the product put there.
// - Native popover="manual" in the top layer, so no z-index fight; placed by a few lines of script that keep it in the
//   viewport and follow the trigger while the page scrolls.
//
// presentation="product": the element runs the same open state (hover intent, focus, tap, Escape, persistence) but
// draws nothing; the product renders its own content from gw-toggle. For content that is a product object (the
// portfolio's speech bubble is a canvas above Phil's head, not next to the trigger).
import { GwElement, openLayer, closeLayer, ensureId, idList } from './core.js';

// Placed by script, not by CSS anchor positioning with an implicit anchor: showPopover({ source }) also makes the
// trigger the popover's invoker, which changes the page's Tab order (Chrome walks from the trigger into the popover
// and on to other top-layer content; found on the portfolio, where Tab went citation -> Crittable's launcher -> next
// citation). An explicit anchor-name would mean writing styles onto product-owned triggers.

export class GwTooltip extends GwElement {
  static tag = 'gw-tooltip';
  static observedAttributes = ['for'];
  static meta = {
    tag: 'gw-tooltip',
    summary: 'Supplementary text for a trigger, on hover, keyboard focus, and tap; Escape hides it; it stays while hovered or focused.',
    attributes: {
      for: { type: 'string', doc: 'Space-separated ids of the trigger(s), looked up in the same root.' },
      placement: { type: "'top' | 'bottom' | 'manual'", doc: "Where it sits against its trigger (default 'top', flipping when there's no room). 'manual': the product places it." },
      presentation: { type: "'popover' | 'product'", doc: "'product': draws nothing; the product renders from gw-toggle." },
      delay: { type: 'number', doc: 'Milliseconds of pointer rest before it opens (default 300).' },
      grace: { type: 'number', doc: 'Milliseconds it waits after the pointer leaves, so the pointer can reach it (default 150).' },
      describe: { type: "'on' | 'off'", doc: "Add its id to each trigger's aria-describedby (default 'on'). 'off' when the product announces the content another way." },
      tap: { type: "'on' | 'off'", doc: "A tap on a touch screen toggles it (default 'on')." },
      'tap-link': { type: "'follow' | 'preview'", doc: "A tap on a trigger that is a link (default 'follow': it shows and the link is followed). 'preview': the first tap only shows it, a tap while it is open follows the link. Mouse clicks, Enter, and assistive tech follow at once either way." },
    },
    properties: {
      open: { type: 'boolean', doc: 'Open state. Uncontrolled unless the product sets it.' },
      trigger: { type: 'Element | null', readonly: true, doc: 'The trigger it is open for.' },
      holdUntil: { type: 'number', doc: 'A performance.now() time before which leaving the trigger does not close it (Escape still does).' },
      shouldOpen: { type: '((trigger: Element, reason: string) => boolean) | null', doc: 'Product filter, asked before a hover, focus, or tap opens it.' },
    },
    methods: {
      attach: { signature: '(trigger: Element) => void', doc: 'Add a trigger.' },
      detach: { signature: '(trigger: Element) => void', doc: 'Remove a trigger.' },
      show: { signature: '(trigger?: Element | null, reason?: string) => void', doc: 'Open it for a trigger.' },
      hide: { signature: '(reason?: string) => void', doc: 'Close it.' },
    },
    events: { 'gw-toggle': { detail: '{ open: boolean; reason: string; trigger: Element | null }', doc: "After it opens or closes. reason: 'hover', 'focus', 'tap', 'leave', 'blur', 'escape', 'outside', 'product'." } },
    parts: {},
    tokens: {
      '--gw-tooltip-bg': 'Canvas', '--gw-tooltip-fg': 'CanvasText', '--gw-tooltip-border-color': 'CanvasText', '--gw-tooltip-radius': '0.25rem',
      '--gw-tooltip-padding': '0.25rem 0.5rem', '--gw-tooltip-font': 'inherit', '--gw-tooltip-shadow': 'none', '--gw-tooltip-offset': '6px',
      '--gw-tooltip-max-width': 'min(20rem, 100vw - 16px)', '--gw-tooltip-duration': '0s', '--gw-tooltip-arrow-size': '0px',
    },
  };

  #open = false; #trigger = null; #triggers = new Map(); #byFor = new Set(); #layer = null;   // trigger -> its handlers (per tooltip: a trigger may carry two)
  #tOpen = 0; #tClose = 0; #over = false; #down = null; #wired = false; #swallow = null;
  holdUntil = 0; shouldOpen = null;

  get open() { return this.#open; }
  set open(v) { v ? this.show(this.#trigger || [...this.#triggers.keys()][0] || null, 'product') : this.hide('product'); }
  get trigger() { return this.#trigger; }
  get #product() { return this.getAttribute('presentation') === 'product'; }
  #num(attr, d) { const v = parseFloat(this.getAttribute(attr)); return Number.isFinite(v) ? v : d; }

  attributeChangedCallback() { if (this.#wired) this.#fromFor(); }   // on upgrade this runs before connected(); connected() reads for= itself

  connected() {
    this.upgradeProperty('open'); this.upgradeProperty('holdUntil'); this.upgradeProperty('shouldOpen');
    this.setAttribute('data-gw-layer', '');
    if (!this.#product) {
      if (!this.hasAttribute('popover')) this.setAttribute('popover', 'manual');
      if (!this.hasAttribute('role')) this.setAttribute('role', 'tooltip');
      ensureId(this, 'gw-tip');
    }
    if (!this.#wired) {
      this.#wired = true;
      this.addEventListener('pointerenter', () => { this.#over = true; clearTimeout(this.#tClose); });
      this.addEventListener('pointerleave', e => { this.#over = false; if (e.pointerType !== 'touch') this.#later('leave'); });
    }
    this.#fromFor();
    document.addEventListener('pointerdown', this.#outside, true);
  }
  disconnected() {
    document.removeEventListener('pointerdown', this.#outside, true);
    if (this.#open) this.hide('disconnect');
  }

  #fromFor() {
    const root = this.getRootNode();
    const want = (this.getAttribute('for') || '').split(/\s+/).filter(Boolean).map(id => root.getElementById?.(id) || document.getElementById(id)).filter(Boolean);
    for (const t of [...this.#byFor]) if (!want.includes(t)) this.detach(t);
    for (const t of want) { this.attach(t); this.#byFor.add(t); }
  }

  attach(t) {
    if (this.#triggers.has(t)) return;
    if (this.getAttribute('describe') !== 'off' && !this.#product) idList(t, 'aria-describedby', ensureId(this, 'gw-tip'), true);
    const h = {
      enter: e => { if (e.pointerType === 'touch') return; clearTimeout(this.#tClose); if (this.#open && this.#trigger === t) return; clearTimeout(this.#tOpen); if (this.#open) this.#want(t, 'hover'); else this.#tOpen = setTimeout(() => this.#want(t, 'hover'), this.#num('delay', 300)); },
      leave: e => { if (e.pointerType === 'touch') return; clearTimeout(this.#tOpen); if (this.#open && this.#trigger === t && !this.#focused(t)) this.#later('leave'); },
      focus: () => { if (t.matches(':focus-visible')) { clearTimeout(this.#tOpen); this.#want(t, 'focus'); } },
      blur: () => { if (this.#open && this.#trigger === t && !t.matches(':hover') && !this.#over) this.#later('blur'); },
      down: e => { this.#down = e.pointerType === 'touch' ? [e.pointerId, e.clientX, e.clientY, e.timeStamp] : null; },
      cancel: () => { this.#down = null; },
      up: e => {
        const d = this.#down; this.#down = null; if (!d || d[0] !== e.pointerId || this.getAttribute('tap') === 'off') return; if (Math.hypot(e.clientX - d[1], e.clientY - d[2]) > 10 || e.timeStamp - d[3] > 600) return;
        const preview = this.getAttribute('tap-link') === 'preview';
        if (this.#open && this.#trigger === t) { if (!preview) this.hide('tap'); return; }   // preview: the second tap's click goes through, and it stays open
        this.#want(t, 'tap');
        if (preview && this.#open && this.#trigger === t) this.#swallow = [t, e.timeStamp];   // only a tap that opened it holds back its click
      },
      // the click a preview tap makes (it follows pointerup at once) is held back; nothing else sets #swallow, so a
      // mouse click, Enter (a click with detail 0), or an assistive-tech activation follows the link at once
      click: e => { const s = this.#swallow; this.#swallow = null; if (s && s[0] === t && e.timeStamp - s[1] < 1000) e.preventDefault(); },
    };
    this.#triggers.set(t, h);
    t.addEventListener('pointerenter', h.enter); t.addEventListener('pointerleave', h.leave);
    t.addEventListener('focus', h.focus); t.addEventListener('blur', h.blur);
    t.addEventListener('pointerdown', h.down); t.addEventListener('pointercancel', h.cancel); t.addEventListener('pointerup', h.up);
    t.addEventListener('click', h.click);
  }
  detach(t) {
    const h = this.#triggers.get(t); if (!h) return;
    t.removeEventListener('pointerenter', h.enter); t.removeEventListener('pointerleave', h.leave);
    t.removeEventListener('focus', h.focus); t.removeEventListener('blur', h.blur);
    t.removeEventListener('pointerdown', h.down); t.removeEventListener('pointercancel', h.cancel); t.removeEventListener('pointerup', h.up);
    t.removeEventListener('click', h.click);
    if (!this.#product) idList(t, 'aria-describedby', this.id, false);
    this.#byFor.delete(t); this.#triggers.delete(t);
    if (this.#trigger === t) this.hide('product');
  }

  #focused(t) { return t.matches(':focus-visible'); }
  // a trigger behind an open modal dialog is inert: its tooltip would sit under the dialog and take the next Escape
  #behindModal(t) { const m = document.querySelector('dialog:modal'); return !!m && !m.contains(t) && !(t.getRootNode() !== document && m.contains(t.getRootNode().host)); }
  #want(t, reason) { if (this.#behindModal(t)) return; if (this.shouldOpen && !this.shouldOpen(t, reason)) return; this.show(t, reason); }
  #later(reason) {
    clearTimeout(this.#tClose);
    const wait = Math.max(this.#num('grace', 150), this.holdUntil - performance.now());
    this.#tClose = setTimeout(() => { const t = this.#trigger; if (this.#over || (t && (t.matches(':hover') || this.#focused(t)))) return; this.hide(reason); }, wait);
  }
  #outside = e => {
    if (!this.#open) return;
    const t = this.#trigger, path = e.composedPath();   // composedPath: a click inside a shadow root is retargeted at document
    if ((t && path.includes(t)) || path.includes(this)) return;
    if (e.pointerType === 'touch' || !t || !t.matches(':hover')) this.hide('outside');
  };

  show(t = null, reason = 'product') {
    clearTimeout(this.#tOpen); clearTimeout(this.#tClose);
    if (!this.isConnected) return;
    const switched = this.#open && t !== this.#trigger;
    this.#trigger = t;
    if (!this.#open) {
      this.#open = true;
      this.#layer = { host: this, escape: e => { if (!this.#open) return false; e.preventDefault(); e.stopPropagation(); this.hide('escape'); return true; } };
      openLayer(this.#layer);
    } else if (!switched) return;
    if (!this.#product) this.#place(t);
    this.setAttribute('data-gw-state', 'open');
    this.emit('gw-toggle', { open: true, reason, trigger: t });
  }

  hide(reason = 'product') {
    clearTimeout(this.#tOpen); clearTimeout(this.#tClose);
    if (!this.#open) return;
    this.#open = false; const t = this.#trigger;
    if (this.#layer) { closeLayer(this.#layer); this.#layer = null; }
    if (!this.#product && this.matches(':popover-open')) this.hidePopover();
    removeEventListener('scroll', this.#follow, { capture: true }); removeEventListener('resize', this.#follow);
    this.setAttribute('data-gw-state', 'closed');
    this.holdUntil = 0;
    this.emit('gw-toggle', { open: false, reason, trigger: t });
  }

  // Place it against the trigger: CSS anchor positioning with an implicit anchor where the browser has both,
  // otherwise measured here and clamped to the viewport (HT-9).
  #place(t) {
    const manual = this.getAttribute('placement') === 'manual';
    if (!this.matches(':popover-open')) this.showPopover();
    this.setAttribute('data-gw-anchor', manual ? 'manual' : 'js');
    if (!manual && t) { this.#measure(t); addEventListener('scroll', this.#follow, { capture: true, passive: true }); addEventListener('resize', this.#follow, { passive: true }); }
  }
  #raf = 0;
  #follow = () => { if (this.#raf) return; this.#raf = requestAnimationFrame(() => { this.#raf = 0; if (this.#open && this.#trigger && !this.#product && this.getAttribute('placement') !== 'manual') this.#measure(this.#trigger); }); };
  #measure(t) {
    const r = t.getBoundingClientRect(), off = parseFloat(getComputedStyle(this).getPropertyValue('--gw-tooltip-offset')) || 6;
    const w = this.offsetWidth, h = this.offsetHeight, vw = document.documentElement.clientWidth, vh = innerHeight;
    const below = this.getAttribute('placement') === 'bottom';
    let y = below ? r.bottom + off : r.top - off - h;
    if (!below && y < 4) y = r.bottom + off; else if (below && y + h > vh - 4) y = r.top - off - h;
    const x = Math.min(Math.max(4, r.left + r.width / 2 - w / 2), Math.max(4, vw - w - 4));
    this.style.setProperty('--gw-tooltip-x', `${Math.round(x)}px`);
    this.style.setProperty('--gw-tooltip-y', `${Math.round(y)}px`);
    // the side it ended up on, and the trigger's centre along its edge, for the optional arrow (--gw-tooltip-arrow-size)
    this.setAttribute('data-gw-side', y >= r.bottom ? 'bottom' : 'top');
    this.style.setProperty('--gw-tooltip-arrow-x', `${Math.round(Math.min(Math.max(r.left + r.width / 2 - x, 10), w - 10))}px`);
  }
}
