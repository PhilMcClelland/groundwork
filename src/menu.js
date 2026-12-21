// <gw-menu>: a menu of actions on a button (WAI-ARIA APG menu button pattern) on the native popover attribute.
// Contract: contract/overlay.md (POP-1..9, TL-4, TL-7). Docs: docs/components/menu.md.
//
//   <button type="button" id="more">More</button>                  the product's own trigger
//   <gw-menu for="more" popover="manual" placement="top-end">      role=menu is added; the items are the product's
//     <button type="button" role="menuitem">Edit</button>
//     <a role="menuitem" href="…" download>EPUB</a>
//     <div role="group" aria-label="Delete?">                       an inline confirm may sit inside (a group of items)
//       <button type="button" role="menuitem">Yes, delete</button> <button type="button" role="menuitem">Cancel</button>
//     </div>
//   </gw-menu>
//
// - The trigger gets aria-haspopup="menu", aria-controls, and aria-expanded (kept in step). A click, Enter, or Space
//   opens it with focus on the first item; ArrowDown opens on the first, ArrowUp on the last (POP-1, POP-3).
// - Highlight only from the keyboard: the item highlight is styled on :is(:focus-visible, :focus:hover), never bare
//   :focus. Browsers give script focus :focus-visible only when the last input was a key, so a menu opened by click
//   or tap shows no highlight until an arrow key or hover, and one opened by keyboard shows it on the first item.
// - In the menu: ArrowDown and ArrowUp move (wrapping), Home and End go to the ends, a printable key moves to the next
//   item starting with it (typeahead). Tab closes it and lets focus go on from the trigger (POP-4).
// - Escape closes it and puts focus back on the trigger, through the core's layer stack, so inside a dialog the menu
//   closes alone (POP-5, TL-7). A pointerdown outside the menu and the trigger closes it, without taking the click (POP-6).
// - Choosing an item closes it with focus back on the trigger (POP-7). An item with data-gw-keep-open leaves it open
//   (it opens an inline confirm in place, or changes in place).
// - popover="manual" in the top layer: inside a modal <dialog>, keep the element a DOM descendant of the dialog (no
//   portal), so it is above the dialog and not inert (TL-4). Placed by script against the trigger in the frame it is
//   shown (no first-frame jump, POP-8), flipped to the side with room, kept in the viewport, its height capped to the
//   room there (it scrolls past that), following the trigger while the page scrolls.
// - Open is uncontrolled unless the product sets `open`; gw-toggle reports every change.
import { GwElement, openLayer, closeLayer, ensureId, activeElement } from './core.js';

const ITEM = '[role=menuitem], [role=menuitemcheckbox], [role=menuitemradio]';

export class GwMenu extends GwElement {
  static tag = 'gw-menu';
  static observedAttributes = ['for'];
  static meta = {
    tag: 'gw-menu',
    summary: 'A menu of actions on a button (APG menu button): role=menu, arrow keys, Home/End, typeahead, Escape returns focus; native popover in the top layer.',
    attributes: {
      for: { type: 'string', doc: 'The id of the trigger button, looked up in the same root.' },
      placement: { type: "'top-start' | 'top-end' | 'bottom-start' | 'bottom-end' | 'manual'", doc: "Side and alignment against the trigger (default 'bottom-start'); flips to the other side when there is more room there. 'manual': the product places it." },
    },
    properties: {
      open: { type: 'boolean', doc: 'Open state. Uncontrolled unless the product sets it; setting it does not move focus.' },
      trigger: { type: 'HTMLElement | null', readonly: true, doc: 'The trigger button.' },
      items: { type: 'HTMLElement[]', readonly: true, doc: 'The enabled, visible menu items, in order.' },
    },
    methods: {
      show: { signature: "(focus?: 'first' | 'last' | 'none', reason?: string) => void", doc: 'Open it.' },
      hide: { signature: '(reason?: string, refocus?: boolean) => void', doc: 'Close it; refocus puts focus back on the trigger.' },
    },
    events: { 'gw-toggle': { detail: '{ open: boolean; reason: string }', doc: "After it opens or closes. reason: 'trigger', 'key', 'escape', 'outside', 'tab', 'item', 'product', 'disconnect'." } },
    parts: {},
    tokens: {
      '--gw-menu-bg': 'Canvas', '--gw-menu-fg': 'CanvasText', '--gw-menu-border': '1px solid CanvasText', '--gw-menu-radius': '0',
      '--gw-menu-shadow': 'none', '--gw-menu-padding': '0.25rem 0', '--gw-menu-offset': '4px', '--gw-menu-min-width': '10rem',
      '--gw-menu-max-width': 'min(20rem, 100vw - 16px)', '--gw-menu-viewport-margin': '8px', '--gw-menu-duration': '0s',
    },
  };

  #open = false; #trigger = null; #layer = null; #wired = false; #typed = ''; #typedAt = 0; #raf = 0;

  get open() { return this.#open; }
  set open(v) { if (!!v !== this.#open) v ? this.show('none', 'product') : this.hide('product', false); }
  get trigger() { return this.#trigger; }
  get items() {
    return [...this.querySelectorAll(ITEM)].filter(el => !el.disabled && el.getAttribute('aria-disabled') !== 'true' && !el.closest('[hidden]') && (el.checkVisibility ? el.checkVisibility() : el.getClientRects().length > 0));
  }

  attributeChangedCallback() { if (this.#wired) this.#fromFor(); }

  connected() {
    this.upgradeProperty('open');
    this.setAttribute('data-gw-layer', '');
    if (!this.hasAttribute('popover')) this.setAttribute('popover', 'manual');
    if (!this.hasAttribute('role')) this.setAttribute('role', 'menu');
    ensureId(this, 'gw-menu');
    if (!this.#wired) {
      this.#wired = true;
      this.addEventListener('keydown', this.#onMenuKey);
      this.addEventListener('click', this.#onItemClick);
      // hovering an item moves focus to it, as a menu does (focus follows the pointer; not :focus-visible, so it shows
      // through :focus:hover and its highlight leaves with the pointer)
      this.addEventListener('pointermove', e => { const it = e.target.closest?.(ITEM); if (it && this.contains(it) && activeElement() !== it && this.items.includes(it)) it.focus({ preventScroll: true }); });
    }
    this.#fromFor();
    if (this.#open) { this.#open = false; this.show('none', 'product'); }
  }
  disconnected() {
    document.removeEventListener('pointerdown', this.#outside, true);
    if (this.#open) this.hide('disconnect', false);
  }

  #fromFor() {
    const root = this.getRootNode(), id = this.getAttribute('for');
    const t = id ? (root.getElementById?.(id) || document.getElementById(id)) : null;
    if (t === this.#trigger) return;
    if (this.#trigger) { this.#trigger.removeEventListener('click', this.#onTriggerClick); this.#trigger.removeEventListener('keydown', this.#onTriggerKey); }
    this.#trigger = t;
    if (!t) return;
    t.setAttribute('aria-haspopup', 'menu');
    t.setAttribute('aria-controls', this.id);
    t.setAttribute('aria-expanded', String(this.#open));
    t.addEventListener('click', this.#onTriggerClick);
    t.addEventListener('keydown', this.#onTriggerKey);
  }

  #onTriggerClick = () => { if (this.#open) this.hide('trigger', true); else this.show('first', 'trigger'); };
  #onTriggerKey = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); this.show(e.key === 'ArrowUp' ? 'last' : 'first', 'key'); }
  };

  #onMenuKey = e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const items = this.items; if (!items.length) return;
    const i = items.indexOf(activeElement());
    const go = n => { e.preventDefault(); this.#focusItem(items[(n + items.length) % items.length]); };
    switch (e.key) {
      case 'ArrowDown': return go(i < 0 ? 0 : i + 1);
      case 'ArrowUp': return go(i < 0 ? items.length - 1 : i - 1);
      case 'Home': case 'PageUp': return go(0);
      case 'End': case 'PageDown': return go(items.length - 1);
      case 'Tab': this.hide('tab', true); return;   // focus is on the trigger now; the Tab goes on from there
    }
    if (e.key.length === 1 && e.key !== ' ' || (e.key === ' ' && this.#typed && performance.now() - this.#typedAt < 500)) {
      const now = performance.now();
      this.#typed = (now - this.#typedAt < 500 ? this.#typed : '') + e.key.toLowerCase(); this.#typedAt = now;
      const label = el => (el.getAttribute('aria-label') || el.textContent || '').trim().toLowerCase();
      const order = [...items.slice(i + (this.#typed.length > 1 ? 0 : 1)), ...items.slice(0, i + (this.#typed.length > 1 ? 0 : 1))];
      const hit = order.find(el => label(el).startsWith(this.#typed));
      if (hit) { e.preventDefault(); this.#focusItem(hit); }
    }
  };

  // Focus an item and keep it in view inside the menu, without letting the browser scroll anything else to it.
  #focusItem(el) {
    el.focus({ preventScroll: true });
    const top = el.offsetTop, bottom = top + el.offsetHeight;
    if (top < this.scrollTop) this.scrollTop = top;
    else if (bottom > this.scrollTop + this.clientHeight) this.scrollTop = bottom - this.clientHeight;
  }

  #onItemClick = e => {
    const it = e.target.closest?.(ITEM);
    if (!it || !this.contains(it) || it.hasAttribute('data-gw-keep-open') || it.disabled) return;
    this.hide('item', true);
  };

  #outside = e => {
    if (!this.#open) return;
    const path = e.composedPath();
    if (path.includes(this) || (this.#trigger && path.includes(this.#trigger))) return;
    this.hide('outside', false);
  };

  show(focus = 'first', reason = 'product') {
    if (this.#open || !this.isConnected) return;
    this.#open = true;
    if (!this.matches(':popover-open')) this.showPopover();
    if (this.getAttribute('placement') !== 'manual') {
      this.#place();
      addEventListener('scroll', this.#follow, { capture: true, passive: true }); addEventListener('resize', this.#follow, { passive: true });
    }
    this.#layer = { host: this, press: true, escape: ev => { if (!this.#open) return false; ev.preventDefault(); ev.stopPropagation(); this.hide('escape', true); return true; } };
    openLayer(this.#layer);
    document.addEventListener('pointerdown', this.#outside, true);   // only while open: a long list may hold many closed menus
    this.#trigger?.setAttribute('aria-expanded', 'true');
    this.setAttribute('data-gw-state', 'open');
    const items = this.items;
    if (focus === 'first' && items[0]) items[0].focus({ preventScroll: true });
    else if (focus === 'last' && items.length) items.at(-1).focus({ preventScroll: true });
    this.emit('gw-toggle', { open: true, reason });
  }

  hide(reason = 'product', refocus = false) {
    if (!this.#open) return;
    this.#open = false;
    const hadFocus = this.contains(activeElement());
    document.removeEventListener('pointerdown', this.#outside, true);
    if (this.#layer) { closeLayer(this.#layer); this.#layer = null; }
    if (this.matches(':popover-open')) this.hidePopover();
    removeEventListener('scroll', this.#follow, { capture: true }); removeEventListener('resize', this.#follow);
    this.#trigger?.setAttribute('aria-expanded', 'false');
    this.setAttribute('data-gw-state', 'closed');
    // focus back on the trigger when asked, or when focus was inside (it would otherwise fall to <body>)
    if ((refocus || hadFocus) && this.#trigger?.isConnected) this.#trigger.focus({ preventScroll: true });
    this.emit('gw-toggle', { open: false, reason });
  }

  #follow = () => { if (this.#raf) return; this.#raf = requestAnimationFrame(() => { this.#raf = 0; if (this.#open) this.#place(); }); };

  // Side and alignment from placement, flipped to the side with more room when the preferred one is short; the height
  // is capped to the room on the chosen side (--gw-menu-available-height), and x is kept in the viewport.
  #place() {
    const t = this.#trigger; if (!t) return;
    const [side, align] = (this.getAttribute('placement') || 'bottom-start').split('-');
    const cs = getComputedStyle(this);
    const off = parseFloat(cs.getPropertyValue('--gw-menu-offset')) || 4, pad = parseFloat(cs.getPropertyValue('--gw-menu-viewport-margin')) || 8;
    const r = t.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = innerHeight;
    this.style.removeProperty('--gw-menu-available-height');
    const w = this.offsetWidth, h = this.offsetHeight;
    const above = r.top - off - pad, below = vh - r.bottom - off - pad;
    let s = side === 'top' ? 'top' : 'bottom';
    if (s === 'top' && h > above && below > above) s = 'bottom'; else if (s === 'bottom' && h > below && above > below) s = 'top';
    const room = Math.max(0, s === 'top' ? above : below);
    if (h > room) this.style.setProperty('--gw-menu-available-height', `${Math.floor(room)}px`);
    const hh = Math.min(h, room);
    const y = s === 'top' ? r.top - off - hh : r.bottom + off;
    let x = align === 'end' ? r.right - w : r.left;
    x = Math.min(Math.max(pad, x), Math.max(pad, vw - w - pad));
    this.style.setProperty('--gw-menu-x', `${Math.round(x)}px`);
    this.style.setProperty('--gw-menu-y', `${Math.round(y)}px`);
    this.setAttribute('data-gw-side', s);
  }
}
