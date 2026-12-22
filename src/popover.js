// <gw-popover>: non-modal content on a button (a small form, filters, a picker with more than one control, an info
// panel), on the native popover attribute. Contract: contract/overlay.md (POP-1..3, 5, 6, 8..15, TL-4, TL-7).
// Docs: docs/components/popover.md. Not for a list of actions or a single choice: that is gw-menu (menuitemradio for a
// pick-one); not for text on hover: that is gw-tooltip; not for content that must block the page: that is gw-dialog.
//
//   <button type="button" id="alert-btn">Price alert</button>          the product's own trigger
//   <gw-popover for="alert-btn" popover="manual" aria-label="Price alert" placement="bottom-start">
//     <div data-gw-part="body">…the product's form…</div>               optional: the part that scrolls when it is capped
//     <button type="button" data-gw-part="close">Cancel</button>        optional: a control that closes it
//   </gw-popover>
//
// - role="dialog" (not modal) unless the product set a role; named by aria-label, a [data-gw-part=title], or else its
//   trigger. The trigger gets aria-haspopup="dialog", aria-controls, and aria-expanded, kept in step (POP-1, POP-2).
// - A click, Enter, or Space on the trigger toggles it. Opening moves focus in: to an [autofocus] control, else the
//   first control; content with no control leaves focus on the trigger (POP-3).
// - Shown with showPopover({ source: trigger }), so the browser makes the content the next thing after the trigger in
//   Tab order and reading order, wherever it sits in the DOM: Tab from its last control goes on to the control after the
//   trigger, Shift+Tab from its first goes back to the trigger. Not a trap, and focus leaving doesn't close it: it
//   stays open until it is dismissed (Escape, an outside press, its close part, the trigger), and Escape works from
//   anywhere, so the person can uncover the focused control without moving focus (POP-11; WCAG 2.4.11).
// - One at a time (POP-15): opening it closes every other open gw-popover except those it is nested in, as the
//   browser's popover="auto" does. Nested means HTML's popover-ancestor rule: an open popover that contains this one,
//   or contains its trigger, through shadow hosts, and that one's own ancestors in turn. So a popover opened from
//   inside another keeps its parent open, and Tab on to the next toolbar button and Enter swaps panels instead of
//   stacking them. Closing one closes the popovers nested in it, with its reason. Neither is cancelable (no
//   gw-beforetoggle for the popovers closed this way), as auto popovers' light dismiss isn't.
// - Escape closes it, through the core's layer stack, so inside a dialog it closes alone. Focus goes to the trigger if
//   it was inside; from outside (Tab went on past it), focus stays where it is.
//   If a layer another library owns is open inside it (a Select's dropdown), it holds the key for that one (HELD), as
//   gw-dialog does (POP-5, TL-7).
// - A press outside it and the trigger closes it and leaves focus where the press put it (POP-6, POP-12). A press in a
//   layer opened from inside it (a dropdown that sits elsewhere but is controlled from inside, a later gw layer) doesn't
//   (POP-13). Inside a gw-dialog, that press doesn't also close the dialog (core's pressedAbove).
// - A close control inside ([data-gw-part=close] or [data-gw-close]), or the product setting open = false while focus
//   is inside, closes it with focus on the trigger (POP-12). gw-beforetoggle, cancelable, comes first for a close the
//   person asked for (unsaved input, a request still running).
// - popover="manual" in the top layer: inside a modal <dialog>, keep the element a DOM descendant of the dialog (no
//   portal), so it is above the dialog and not inert (TL-4). A foreign dropdown inside it must be a DOM descendant of
//   it for the same reason. Placed by script against the trigger (core's placeAgainst, the same as gw-menu): preferred
//   side, flipped when the other side has more room, height capped to the room there, kept in the viewport, following
//   the trigger while the page scrolls (POP-10).
// - Open is uncontrolled unless the product sets `open`; setting it to true moves focus in as a person's open does (a
//   keyboard shortcut that opens it is the product's), and gw-toggle reports every change.
import { GwElement, openLayer, closeLayer, openLayers, ensureId, activeElement, tabbables, innerLayerOpen, placeAgainst, HELD } from './core.js';

// One at a time (POP-15). Nesting is HTML's popover-ancestor rule, the one popover="auto" uses ("topmost popover
// ancestor"): a popover is nested in an open one that contains it or its trigger (its invoker), in the flat tree. Both
// halves, because each catches a case the other misses: a child kept as a DOM descendant of its parent (inside a modal
// <dialog> it must be, TL-4), and a child a framework renders elsewhere whose trigger sits inside the parent. The
// boring standard choice over anything cleverer (open order, an explicit parent attribute): it is what the platform
// already does for popover="auto", so a product moving between the two sees the same behaviour.
const flatParent = n => n.assignedSlot || (n.parentNode instanceof ShadowRoot ? n.parentNode.host : n.parentNode);
const within = (n, p) => { for (; n; n = flatParent(n)) if (n === p) return true; return false; };
const openPopovers = () => openLayers().map(l => l.host).filter(h => h instanceof GwPopover);

export class GwPopover extends GwElement {
  static tag = 'gw-popover';
  static observedAttributes = ['for'];
  static meta = {
    tag: 'gw-popover',
    summary: 'Non-modal content on a button (a form, filters, a picker): focus moves in, Tab goes on after the trigger with no trap, and it stays open until Escape, an outside press, its close part, or the trigger closes it; native popover in the top layer.',
    attributes: {
      for: { type: 'string', doc: 'The id of the trigger button, looked up in the same root.' },
      placement: { type: "'top' | 'top-start' | 'top-end' | 'bottom' | 'bottom-start' | 'bottom-end' | 'manual'", doc: "Side and alignment against the trigger (default 'bottom-start'; no -start or -end centres it); flips to the other side when there is more room there. 'manual': the product places it." },
    },
    properties: {
      open: { type: 'boolean', doc: 'Open state. Uncontrolled unless the product sets it; setting it to true moves focus in, false puts focus on the trigger if it was inside.' },
      trigger: { type: 'HTMLElement | null', readonly: true, doc: 'The trigger button.' },
    },
    methods: {
      show: { signature: "(focus?: 'auto' | 'none', reason?: string) => void", doc: "Open it. 'auto' (default): focus to [autofocus] or the first control." },
      hide: { signature: '(reason?: string, refocus?: boolean) => void', doc: 'Close it; refocus puts focus on the trigger (it goes there anyway if it was inside).' },
    },
    events: {
      'gw-beforetoggle': { detail: '{ open: false; reason: string }', doc: 'Before a close the person asked for (Escape, an outside press, the trigger, a close control), while it still shows. preventDefault() keeps it open.' },
      'gw-toggle': { detail: '{ open: boolean; reason: string }', doc: "After it opens or closes. reason: 'trigger', 'escape', 'outside', 'close-control', 'product', 'disconnect', 'other' (another gw-popover opened that isn't nested in it)." },
    },
    parts: { body: 'optional: the part that scrolls when its height is capped (the box then lets an inner dropdown overflow it)', title: 'optional: a heading that names it', close: 'optional: a control that closes it, with focus on the trigger' },
    tokens: {
      '--gw-popover-bg': 'Canvas', '--gw-popover-fg': 'CanvasText', '--gw-popover-border': '1px solid CanvasText', '--gw-popover-radius': '0',
      '--gw-popover-shadow': 'none', '--gw-popover-padding': '0.75rem', '--gw-popover-width': 'auto', '--gw-popover-min-width': '10rem',
      '--gw-popover-max-width': 'min(24rem, 100vw - 16px)', '--gw-popover-offset': '4px', '--gw-popover-viewport-margin': '8px', '--gw-popover-duration': '0s',
      '--gw-popover-ring-room': '4px',
    },
  };

  #open = false; #trigger = null; #layer = null; #wired = false; #raf = 0;

  get open() { return this.#open; }
  set open(v) { if (!this.isConnected) { this.#open = !!v; return; } if (!!v !== this.#open) v ? this.show('auto', 'product') : this.hide('product', false); }   // before connect (React, Svelte): acted on in connected()
  get trigger() { return this.#trigger; }

  attributeChangedCallback() { if (this.#wired) this.#fromFor(); }

  connected() {
    this.upgradeProperty('open');
    this.setAttribute('data-gw-layer', '');
    if (!this.hasAttribute('popover')) this.setAttribute('popover', 'manual');
    if (!this.hasAttribute('role')) this.setAttribute('role', 'dialog');
    ensureId(this, 'gw-popover');
    if (!this.#wired) {
      this.#wired = true;
      this.addEventListener('click', e => {
        const c = e.target.closest?.('[data-gw-part=close], [data-gw-close]');
        if (c && this.#open && c.closest('[data-gw-root]') === this) this.#ask('close-control', true);
      });
    }
    this.#fromFor();
    if (this.#open) { this.#open = false; this.show('none', 'product'); }
  }
  disconnected() { if (this.#open) this.hide('disconnect', false); }

  #fromFor() {
    const root = this.getRootNode(), id = this.getAttribute('for');
    const t = id ? (root.getElementById?.(id) || document.getElementById(id)) : null;
    if (t === this.#trigger) return;
    if (this.#trigger) this.#trigger.removeEventListener('click', this.#onTriggerClick);
    this.#trigger = t;
    if (!t) return;
    if (this.getAttribute('role') === 'dialog') t.setAttribute('aria-haspopup', 'dialog');
    t.setAttribute('aria-controls', this.id);
    t.setAttribute('aria-expanded', String(this.#open));
    t.addEventListener('click', this.#onTriggerClick);
  }

  #onTriggerClick = () => { if (this.#open) this.#ask('trigger', false); else this.show('auto', 'trigger'); };

  // a close the person asked for: announced first, cancelable
  #ask(reason, refocus) {
    const ok = this.dispatchEvent(new CustomEvent('gw-beforetoggle', { detail: { open: false, reason }, bubbles: false, composed: false, cancelable: true }));
    if (ok) this.hide(reason, refocus);
  }

  // a press inside something opened from inside it: a later gw layer (a tooltip, a menu, a nested popover), or
  // a popup that a control inside it points at with aria-controls (another library's dropdown, wherever it sits)
  #nested(path) {
    const ls = openLayers(), i = ls.indexOf(this.#layer);
    if (i >= 0 && ls.slice(i + 1).some(l => path.includes(l.host))) return true;
    for (const c of this.querySelectorAll('[aria-controls]')) {
      const id = c.getAttribute('aria-controls'), p = id && (c.getRootNode().getElementById?.(id) || document.getElementById(id));
      if (p && !this.contains(p) && path.includes(p)) return true;
    }
    return false;
  }
  #mine(path) { return path.includes(this) || (this.#trigger && path.includes(this.#trigger)) || this.#nested(path); }
  #outside = e => { if (this.#open && !this.#mine(e.composedPath())) this.#ask('outside', false); };

  // the open gw-popovers this one is nested in (see flatParent above), and theirs in turn
  #ancestors(open) {
    const out = new Set(), todo = [this];
    while (todo.length) {
      const x = todo.pop();
      for (const p of open) if (p !== this && !out.has(p) && (within(flatParent(x), p) || (x.trigger && within(x.trigger, p)))) { out.add(p); todo.push(p); }
    }
    return out;
  }

  show(focus = 'auto', reason = 'product') {
    if (this.#open || !this.isConnected) return;
    // close the others first (topmost first), so their "focus was inside" refocus can't land after ours
    const open = openPopovers(), keep = this.#ancestors(open);
    for (const p of open.reverse()) if (p !== this && !keep.has(p)) p.hide('other', false);
    this.#open = true;
    if (!this.matches(':popover-open')) {
      // the trigger as the popover's source: Tab order and reading order go from the trigger into it and on from it
      try { this.showPopover(this.#trigger ? { source: this.#trigger } : undefined); } catch { this.showPopover(); }
    }
    if (!this.hasAttribute('aria-label') && !this.hasAttribute('aria-labelledby')) {
      const t = this.querySelector('[data-gw-part=title]') || this.#trigger;
      if (t) this.setAttribute('aria-labelledby', ensureId(t, 'gw-popover-name'));
    }
    if (this.getAttribute('placement') !== 'manual') {
      this.#place();
      addEventListener('scroll', this.#follow, { capture: true, passive: true }); addEventListener('resize', this.#follow, { passive: true });
    }
    this.#layer = { host: this, press: true, escape: ev => {
      if (!this.#open) return false;
      ev.preventDefault();   // a native dialog under it must not take this key as its close request
      if (innerLayerOpen(this)) return HELD;   // another library's dropdown inside closes first, by its own handler
      // focus on the trigger only if it was inside (hide does that); from the page beside it, focus stays put
      ev.stopPropagation(); this.#ask('escape', false); return true;
    } };
    openLayer(this.#layer);
    document.addEventListener('pointerdown', this.#outside, true);
    this.#trigger?.setAttribute('aria-expanded', 'true');
    this.setAttribute('data-gw-state', 'open');
    if (focus === 'auto') { const to = this.querySelector('[autofocus]') || tabbables(this)[0]; if (to) to.focus({ preventScroll: true }); }
    this.emit('gw-toggle', { open: true, reason });
  }

  hide(reason = 'product', refocus = false) {
    if (!this.#open) return;
    // the popovers nested in this one close with it, innermost first (as hiding an auto popover hides those above it)
    const open = openPopovers();
    for (const p of open.reverse()) if (p !== this && p.#ancestors(open).has(this)) p.hide(reason, false);
    this.#open = false;
    const hadFocus = this.contains(activeElement());
    document.removeEventListener('pointerdown', this.#outside, true);
    if (this.#layer) { closeLayer(this.#layer); this.#layer = null; }
    if (this.matches(':popover-open')) this.hidePopover();
    removeEventListener('scroll', this.#follow, { capture: true }); removeEventListener('resize', this.#follow);
    this.#trigger?.setAttribute('aria-expanded', 'false');
    this.setAttribute('data-gw-state', 'closed');
    // focus on the trigger when asked, or when focus was inside (it would otherwise fall to <body>)
    if ((refocus || hadFocus) && this.#trigger?.isConnected) this.#trigger.focus({ preventScroll: true });
    this.emit('gw-toggle', { open: false, reason });
  }

  #follow = () => { if (this.#raf) return; this.#raf = requestAnimationFrame(() => { this.#raf = 0; if (this.#open) this.#place(); }); };
  #place() { if (this.#trigger) placeAgainst(this, this.#trigger, this.getAttribute('placement') || 'bottom-start', 'popover'); }
}
