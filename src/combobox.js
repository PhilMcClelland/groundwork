// <gw-combobox>: type to filter, then pick one or several, or type free text with suggestions (WAI-ARIA APG editable
// combobox, listbox popup, list autocomplete). Contract: contract/combobox.md (CB-1..12). Docs: docs/components/combobox.md.
//
//   <gw-combobox [multiple] [free-text] [open-on-focus] [max="10"]>    behaviour only; every child is the product's
//     <div data-gw-part="field">                                  optional: what the list lines up with (chips + input)
//       <span data-gw-chip data-value="lrw">Lorwyn <button type="button" aria-label="Remove Lorwyn">×</button></span>
//       <input aria-label="Sets">                                  role=combobox and the ARIA are added
//     </div>
//     <div role="listbox" aria-label="Sets" popover="manual">     the product renders only the options that match
//       <div role="option" data-value="lrw" aria-selected="true">Lorwyn</div>
//       <p data-gw-part="empty">No matching sets</p>               shown by the product when nothing matches; not an option
//     </div>
//     <div data-gw-part="status" role="status"></div>             empty; the element writes counts and removals into it
//   </gw-combobox>
//
// Ownership (the light-DOM rule, core.js): the product renders the input, the options, the chips, and the empty text,
// and does the filtering, any limit, and any async search. The element adds roles, keyboard, the active option
// (aria-activedescendant), the list's layer and placement, and announcements. It never adds or removes the product's
// children; it sets ids, ARIA, and data-gw-* only, and writes text into the empty status part it is given.
// It tells the product what happened by events (none bubble, core.js emit):
//   gw-pick    { value, label }  an option was chosen (click, or Enter on the active one). The product applies it: for
//                                pick one it sets the value and shows the label in the input; for pick several it adds a
//                                chip and empties the input.
//   gw-remove  { value, label }  Backspace in an empty input asked to remove the last chip (pick several).
//   gw-leave   {}                focus left the combobox (pick one): the product puts back the chosen label, or empties
//                                the input if nothing is chosen, so the box never shows a value that isn't set (CB-8).
//   gw-toggle  { open, reason }  the list opened or closed.
// - Focus stays in the input. Options are never Tab stops; the active one is marked data-gw-active and named by
//   aria-activedescendant (an id in the same root, so it works inside a shadow root).
// - Keys (CB-3, CB-4): closed, ArrowDown opens on the chosen option or the first, ArrowUp on the last, Alt+ArrowDown with
//   none active; typing opens it. Open, ArrowDown and ArrowUp move (wrapping), Enter picks the active option and doesn't
//   submit the form, Tab closes it. Text keys (Home, End, arrows across the text) stay native. Nothing moves or picks while
//   an input method is composing.
// - Escape (CB-6): through the core's layer stack, so with the list open it closes only the list, inside a gw-dialog or a
//   gw-popover too; with the list closed the element has no layer, and the key goes to the layer around it.
// - Pointer (CB-7): a press on an option keeps focus in the input (pointerdown is prevented), and the pick happens on
//   click, so a touch that scrolls the list doesn't pick. A press outside the input and the list closes the list, and
//   nothing else: its layer is marked `press` and `list`, so a gw-dialog (pressedAbove) or gw-popover (pressedPicker)
//   under it doesn't close on the same press.
// - The list is popover="manual", kept a DOM descendant (no portal), so inside a modal <dialog> it is above the dialog and
//   not inert (CB-10, TL-4). It isn't a panel (core.js closeOtherPanels): opening it never closes the popover it sits in.
// - Placement (CB-11): against the field, or the input, in the frame it is shown; the side with room is chosen once per
//   opening and kept while it is open, though its height changes with typing; height capped to the room there.
// - Options change while it is open (the product filters, or async results arrive): the active option is kept by value
//   when it is still there; after typing it resets to the first match (none in free text). The count is announced once
//   typing pauses (CB-5).
import { GwElement, openLayer, closeLayer, ensureId, activeElement, placeAgainst } from './core.js';

const OPTION = '[role=option]';
const enabled = o => o.getAttribute('aria-disabled') !== 'true' && !o.hasAttribute('disabled');
const labelOf = o => (o.getAttribute('aria-label') || o.textContent || '').trim();
// a chip's label: its data-label, or its text without its own buttons (the remove button's ×)
const chipLabel = c => c.getAttribute('data-label') || [...c.childNodes].filter(n => !(n.nodeType === 1 && n.matches('button, [role=button]'))).map(n => n.textContent).join('').trim();
const fill = (t, vars) => t.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

export class GwCombobox extends GwElement {
  static tag = 'gw-combobox';
  static meta = {
    tag: 'gw-combobox',
    summary: 'Type to filter, then pick one or several, or free text with suggestions (APG editable combobox, listbox popup): focus stays in the input, aria-activedescendant, Escape closes only the list.',
    attributes: {
      multiple: { type: 'boolean', doc: 'Pick several: a pick leaves the list open, chips are [data-gw-chip] with data-value, Backspace in an empty input asks to remove the last.' },
      'free-text': { type: 'boolean', doc: 'What is typed is the value; options are suggestions. No option is active until an arrow key moves to one, so Enter stays the product\'s.' },
      'open-on-focus': { type: 'boolean', doc: 'Open the list when the input takes focus (default: only on typing, a click, or an arrow key).' },
      max: { type: 'number', doc: 'Pick several: reaching this many chips is announced (the product marks the rest aria-disabled).' },
      'results-text': { type: 'string', doc: "Announcement for n results (default '{n} results'; '{n}' is replaced)." },
      'one-result-text': { type: 'string', doc: "Announcement for one result (default '1 result')." },
      'removed-text': { type: 'string', doc: "Announcement after a chip is removed (default '{label} removed')." },
      'placement': { type: "'top' | 'bottom'", doc: "The side the list opens on when both have room (default 'bottom'); it takes the other if this one has none, and keeps the side it opened on while open." },
      'max-text': { type: 'string', doc: "Announcement when max is reached (default 'Maximum of {max} chosen')." },
    },
    properties: {
      open: { type: 'boolean', doc: 'Whether the list is open.' },
      input: { type: 'HTMLInputElement | null', readonly: true, doc: 'The text box.' },
      list: { type: 'HTMLElement | null', readonly: true, doc: 'The [role=listbox] element.' },
      options: { type: 'HTMLElement[]', readonly: true, doc: 'The rendered options, in order.' },
      active: { type: 'HTMLElement | null', readonly: true, doc: 'The active option, or null.' },
    },
    methods: {
      show: { signature: "(active?: 'chosen' | 'first' | 'last' | 'none', reason?: string) => void", doc: 'Open the list.' },
      hide: { signature: '(reason?: string) => void', doc: 'Close the list.' },
      announce: { signature: '(text: string) => void', doc: 'Say something through the status part (a removal by a chip\'s own button, for example).' },
    },
    events: {
      'gw-pick': { detail: '{ value: string; label: string }', doc: 'An option was chosen. The product applies it.' },
      'gw-remove': { detail: '{ value: string; label: string }', doc: 'Backspace in an empty input: remove the last chip (pick several).' },
      'gw-leave': { detail: 'Record<string, never>', doc: 'Focus left the combobox (pick one): put back the chosen label, or empty the input.' },
      'gw-toggle': { detail: '{ open: boolean; reason: string }', doc: "After the list opens or closes. reason: 'type', 'key', 'click', 'focus', 'pick', 'escape', 'outside', 'tab', 'leave', 'product', 'disconnect'." },
    },
    parts: {
      field: 'Optional wrapper the list lines up with (chips and the input together).',
      empty: 'Text shown in the list when nothing matches (the product shows or removes it). Not an option.',
      status: 'An empty role=status element the element writes announcements into.',
    },
    tokens: {
      '--gw-combobox-bg': 'Canvas', '--gw-combobox-fg': 'CanvasText', '--gw-combobox-border': '1px solid CanvasText', '--gw-combobox-radius': '0',
      '--gw-combobox-shadow': 'none', '--gw-combobox-padding': '0.25rem 0', '--gw-combobox-offset': '4px', '--gw-combobox-viewport-margin': '8px',
      '--gw-combobox-max-height': '20rem', '--gw-combobox-active-bg': 'Highlight', '--gw-combobox-active-fg': 'HighlightText', '--gw-combobox-duration': '0s',
    },
  };

  #input = null; #list = null; #status = null; #open = false; #wired = false; #layer = null; #mo = null;
  #active = null; #activeValue = null; #side = null; #chips = null; #typed = false; #raf = 0; #countTimer = 0; #lastCount = null;

  get open() { return this.#open; }
  set open(v) { if (!!v !== this.#open) v ? this.show('chosen', 'product') : this.hide('product'); }
  get input() { return this.#input; }
  get list() { return this.#list; }
  get options() { return this.#list ? [...this.#list.querySelectorAll(OPTION)] : []; }
  get active() { return this.#active?.isConnected ? this.#active : null; }
  get #free() { return this.hasAttribute('free-text'); }
  get #multi() { return this.hasAttribute('multiple'); }

  connected() {
    this.upgradeProperty('open');
    if (!this.#wired) {
      this.#wired = true;
      // capture: the element hears a key before any product listener (on the input, or React's and Svelte's at the
      // root), so an Enter that picks is already defaultPrevented when the product's own Enter handler runs (CB-4)
      this.addEventListener('keydown', this.#onKey, true);
      this.addEventListener('input', this.#onInput);
      this.addEventListener('focusin', this.#onFocusIn);
      this.addEventListener('focusout', this.#onFocusOut);
      this.addEventListener('pointerdown', this.#onPress);
      this.addEventListener('click', this.#onClick);
      this.addEventListener('pointermove', this.#onHover);
      this.addEventListener('compositionend', () => this.#syncActive());
    }
    // the product may render its parts after the element connects (React and Svelte), or swap them; follow the subtree
    this.#mo = new MutationObserver(() => this.#refresh());
    this.#mo.observe(this, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-disabled', 'aria-selected', 'hidden', 'data-value'] });
    this.#refresh();
  }
  disconnected() {
    this.#mo?.disconnect(); this.#mo = null;
    if (this.#open) this.hide('disconnect');
  }

  // Find the parts and keep the ARIA on them current; after the options change, keep the active one valid and re-place.
  #refresh() {
    const input = this.querySelector('input, textarea'), list = this.querySelector('[role=listbox]');
    if (input !== this.#input) this.#input = input;
    if (list !== this.#list) { this.#list = list; this.#side = null; }
    this.#status = this.querySelector('[data-gw-part=status]');
    if (input) {
      input.setAttribute('role', 'combobox');
      input.setAttribute('aria-autocomplete', 'list');
      if (!input.hasAttribute('autocomplete')) input.setAttribute('autocomplete', 'off');
      input.setAttribute('aria-expanded', String(this.#open && this.#showing()));
    }
    if (list) {
      ensureId(list, 'gw-combobox-list');
      input?.setAttribute('aria-controls', list.id);
      if (!list.hasAttribute('popover')) list.setAttribute('popover', 'manual');
      list.setAttribute('data-gw-layer', '');
      if (this.#multi) list.setAttribute('aria-multiselectable', 'true'); else list.removeAttribute('aria-multiselectable');
      for (const o of this.options) { ensureId(o, 'gw-option'); o.tabIndex = -1; }
    }
    // reaching max is said when the product's chips reach it, whenever the framework renders them (CB-9)
    const chips = this.#multi ? this.querySelectorAll('[data-gw-chip]').length : 0, max = +this.getAttribute('max');
    if (max && this.#chips != null && this.#chips < max && chips >= max) this.announce(fill(this.getAttribute('max-text') || 'Maximum of {max} chosen', { max }));
    this.#chips = chips;
    if (this.#open) { this.#syncVisible(); this.#syncActive(); this.#schedulePlace(); this.#scheduleCount(); }
  }

  #showing() {
    if (!this.#list) return false;
    if (this.options.length) return true;
    const empty = this.#list.querySelector('[data-gw-part=empty]');
    return !!empty && !empty.hidden && empty.textContent.trim() !== '';
  }

  // Shown only while there is something in it: async results that haven't arrived yet keep it closed but wanted open.
  #syncVisible() {
    const l = this.#list; if (!l) return;
    const on = this.#open && this.#showing();
    if (on && !l.matches(':popover-open')) { l.showPopover(); this.#place(); }
    else if (!on && l.matches(':popover-open')) { l.hidePopover(); this.#side = null; }
    this.#input?.setAttribute('aria-expanded', String(on));
  }

  #setActive(o, scroll = true) {
    if (this.#active && this.#active !== o) this.#active.removeAttribute('data-gw-active');
    this.#active = o || null;
    this.#activeValue = o ? (o.dataset.value ?? labelOf(o)) : null;
    if (o) {
      o.setAttribute('data-gw-active', '');
      this.#input?.setAttribute('aria-activedescendant', o.id);
      if (scroll && this.#list) {
        const l = this.#list, top = o.offsetTop, bottom = top + o.offsetHeight;
        if (top < l.scrollTop) l.scrollTop = top; else if (bottom > l.scrollTop + l.clientHeight) l.scrollTop = bottom - l.clientHeight;
      }
    } else this.#input?.removeAttribute('aria-activedescendant');
  }

  // After the options change: typing resets to the first match (none in free text); otherwise keep the same value.
  #syncActive() {
    const opts = this.options.filter(enabled);
    if (this.#typed) { this.#typed = false; return this.#setActive(this.#free ? null : opts[0]); }
    if (this.#active?.isConnected && opts.includes(this.#active)) return;
    const same = this.#activeValue != null && opts.find(o => (o.dataset.value ?? labelOf(o)) === this.#activeValue);
    this.#setActive(same || (this.#free || this.#activeValue == null ? null : opts[0]) || null, false);
  }

  #move(step) {
    const opts = this.options.filter(enabled); if (!opts.length) return;
    const i = opts.indexOf(this.active);
    this.#setActive(opts[i < 0 ? (step > 0 ? 0 : opts.length - 1) : (i + step + opts.length) % opts.length]);
  }

  #onKey = e => {
    const input = this.#input;
    if (!input || e.target !== input || e.defaultPrevented) return;
    if (e.isComposing || e.keyCode === 229) return;   // an input method is composing (CB-5)
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!this.#open) return this.show(e.altKey ? 'none' : 'chosen', 'key');
        if (!e.altKey) this.#move(1);
        return;
      case 'ArrowUp':
        e.preventDefault();
        if (!this.#open) return this.show('last', 'key');
        if (e.altKey) return this.hide('key');
        return this.#move(-1);
      case 'Enter': {
        const a = this.active;
        if (this.#open && a && enabled(a)) { e.preventDefault(); this.#pick(a); }
        return;
      }
      case 'Tab': if (this.#open) this.hide('tab'); return;
      case 'Backspace':
        if (this.#multi && input.value === '' && input.selectionStart === 0 && input.selectionEnd === 0) {
          const chip = [...this.querySelectorAll('[data-gw-chip]')].at(-1);
          if (chip) { e.preventDefault(); const label = chipLabel(chip); this.emit('gw-remove', { value: chip.dataset.value ?? label, label }); this.announce(fill(this.getAttribute('removed-text') || '{label} removed', { label })); }
        }
    }
  };

  #onInput = e => {
    if (e.target !== this.#input || e.isComposing) return;
    this.#typed = true;
    if (!this.#open) this.show('none', 'type'); else queueMicrotask(() => { if (this.#typed) this.#syncActive(); });
    this.#lastCount = null; this.#scheduleCount();
  };

  #focusFromPick = false;
  #onFocusIn = e => {
    if (e.target !== this.#input || this.#focusFromPick) { this.#focusFromPick = false; return; }
    // no option active: focus alone isn't a choice, so a stray Enter picks nothing (CB-3); an arrow key or typing sets one
    if (this.hasAttribute('open-on-focus') && !this.#open) this.show('none', 'focus');
  };
  #onFocusOut = e => {
    const to = e.relatedTarget;
    if (to && this.contains(to)) return;
    if (this.#open) this.hide('leave');
    if (!this.#multi && !this.#free) this.emit('gw-leave', {});
  };

  #onPress = e => {
    if (!this.#list || !e.composedPath().includes(this.#list)) return;
    e.preventDefault();   // focus stays in the input (CB-7)
  };
  #onClick = e => {
    if (e.target === this.#input) { if (!this.#open) this.show('chosen', 'click'); return; }
    const o = e.target.closest?.(OPTION);
    if (o && this.#list?.contains(o) && enabled(o)) this.#pick(o);
  };
  #onHover = e => {
    const o = e.target.closest?.(OPTION);
    if (o && this.#list?.contains(o) && enabled(o) && o !== this.#active) this.#setActive(o, false);
  };

  #pick(o) {
    const value = o.dataset.value ?? labelOf(o), label = labelOf(o);
    this.emit('gw-pick', { value, label });
    if (!this.#multi) this.hide('pick');
    if (activeElement() !== this.#input) { this.#focusFromPick = true; this.#input?.focus({ preventScroll: true }); }
  }

  #outside = e => {
    if (!this.#open) return;
    const path = e.composedPath();
    if (path.includes(this)) return;
    this.hide('outside');
  };

  show(active = 'chosen', reason = 'product') {
    if (this.#open || !this.isConnected || !this.#list) return;
    this.#open = true;
    this.#side = null;
    this.#syncVisible();
    // press: a press outside closes only this, not a gw-dialog or gw-popover around it (core.js pressedAbove)
    // with nothing shown yet (async results pending) Escape isn't taken: it closes this quietly and goes on outward
    this.#layer = { host: this, press: true, list: true, escape: ev => { if (!this.#open) return false; const shown = !!this.#list?.matches(':popover-open'); this.hide('escape'); if (!shown) return false; ev.preventDefault(); ev.stopPropagation(); return true; } };
    openLayer(this.#layer);
    document.addEventListener('pointerdown', this.#outside, true);
    addEventListener('scroll', this.#follow, { capture: true, passive: true }); addEventListener('resize', this.#follow, { passive: true });
    this.setAttribute('data-gw-state', 'open');
    const opts = this.options.filter(enabled);
    const chosen = opts.find(o => o.getAttribute('aria-selected') === 'true');
    this.#typed = reason === 'type';
    if (reason === 'type') queueMicrotask(() => { if (this.#typed) this.#syncActive(); });
    else this.#setActive(active === 'last' ? opts.at(-1) : active === 'first' ? opts[0] : active === 'chosen' ? (chosen || (this.#free ? null : opts[0])) : null);
    this.emit('gw-toggle', { open: true, reason });
  }

  hide(reason = 'product') {
    if (!this.#open) return;
    this.#open = false;
    document.removeEventListener('pointerdown', this.#outside, true);
    removeEventListener('scroll', this.#follow, { capture: true }); removeEventListener('resize', this.#follow);
    if (this.#layer) { closeLayer(this.#layer); this.#layer = null; }
    this.#syncVisible();
    this.#setActive(null, false); this.#activeValue = null;
    clearTimeout(this.#countTimer);
    this.setAttribute('data-gw-state', 'closed');
    this.emit('gw-toggle', { open: false, reason });
  }

  // Polite announcements through the product's empty status part (CB-5, CB-9). Cleared first, so the same text twice
  // is said twice.
  announce(text) {
    const s = this.#status; if (!s) return;
    s.textContent = '';
    setTimeout(() => { s.textContent = text; }, 50);
  }
  #scheduleCount() {
    clearTimeout(this.#countTimer);
    this.#countTimer = setTimeout(() => {
      if (!this.#open) return;
      const n = this.options.length;
      if (n === this.#lastCount) return;
      this.#lastCount = n;
      const empty = this.#list?.querySelector('[data-gw-part=empty]');
      this.announce(n === 0 ? (empty ? labelOf(empty) : 'No results') : n === 1 ? (this.getAttribute('one-result-text') || '1 result') : fill(this.getAttribute('results-text') || '{n} results', { n }));
    }, 500);
  }

  #anchor() { return this.querySelector('[data-gw-part=field]') || this.#input; }
  #schedulePlace() { if (!this.#raf) this.#raf = requestAnimationFrame(() => { this.#raf = 0; this.#place(); }); }
  #follow = () => { if (this.#open) this.#schedulePlace(); };
  // The side with room is chosen once per opening and kept while open (CB-11): the list's height changes as the person
  // types, and a list that jumped from below the input to above it mid-word would move the option they were reading.
  #place() {
    const l = this.#list, a = this.#anchor();
    if (!l || !a || !l.matches(':popover-open')) return;
    l.style.setProperty('--gw-combobox-anchor-width', `${Math.round(a.getBoundingClientRect().width)}px`);
    // the side it opened on while open; else the preferred side (placement="top" for a field low on the screen, such as
    // a phone's bottom bar, where the on-screen keyboard covers what is below), and the other one if that has no room
    placeAgainst(l, a, `${this.#side || (this.getAttribute('placement') === 'top' ? 'top' : 'bottom')}-start`, 'combobox', { keepSide: !!this.#side });
    this.#side = l.getAttribute('data-gw-side');
  }
}
