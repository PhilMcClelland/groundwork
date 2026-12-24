// Groundwork core: the base class every gw- element extends, define(), and the layer stack that routes Escape.
// Plain ES module, vendored as-is (D3: no build step). Contracts: contract/interactive.md, contract/overlay.md.
//
// The light-DOM rule (docs/plan.md, "Why web components, and where they stop"): an element never creates, moves,
// removes, or reorders children a framework owns. It sets only `data-gw-*` and the ARIA attributes its contract lists.
// Hosts never take focus themselves; focus goes to the native controls inside them.

export const VERSION = '0.11.0';

// ── layer stack ─────────────────────────────────────────────────────────────────────────────────────────────────
// Every open gw layer (Dialog, Tooltip, Menu, Popover), in the order opened. One window-capture keydown
// listener, installed by define(), offers Escape to the topmost layer first (TL-7: one Escape closes only the
// innermost layer, whichever library owns it). A layer's escape(event) returns true when it took the key; it then
// calls preventDefault(), which also cancels a native dialog's close request for that key. It returns HELD instead when
// it kept the key from its own close for a layer inside it that another library owns (a Mantine or Bits UI dropdown
// in a dialog): that library's own handler must still hear the key, so a product adapter that stops propagation for a
// gw layer (Snowlands' Mantine adapter) stops it only on true, never on HELD. See took().
const layers = [];
let adapter = {};
const watchers = new Set();
export function openLayer(layer) {
  const i = layers.indexOf(layer); if (i >= 0) layers.splice(i, 1);
  layers.push(layer);
  adapter.onLayerOpen?.(layer.host, layer);
  for (const w of watchers) w();
}
export function closeLayer(layer) {
  const i = layers.indexOf(layer); if (i < 0) return;
  layers.splice(i, 1);
  adapter.onLayerClose?.(layer.host, layer);
  for (const w of watchers) w();
}
export const openLayers = () => layers.slice();
// What a layer's escape() returns when it held the key for another library's inner layer (see above).
export const HELD = 'held';
// Whether an escape() result means a gw layer closed for the key, so nothing else should hear it.
export const took = r => r === true;
// Called after any layer opens or closes (the toast region follows the topmost modal with it). Returns an unwatch.
export function watchLayers(fn) { watchers.add(fn); return () => watchers.delete(fn); }
// The <dialog> of the topmost open modal gw layer (a layer that carries `surface`), or null.
export function topModal() { for (let i = layers.length - 1; i >= 0; i--) if (layers[i].surface) return layers[i].surface; return null; }
// The layers open when the current press began (one window-capture pointerdown listener, ahead of every layer's own).
// A layer marked `press` (a menu) closes on a press outside it; pressedAbove(layer) says such a layer sat above
// `layer` then, so the same press must not also dismiss `layer` (a backdrop click under an open menu).
// A native select's list counts as a layer above too: the press that closes an open list (the browser's light dismiss
// of an in-page picker) doesn't also close the gw-dialog or gw-popover around it, as a press beside an OS-drawn list
// only closes the list (pressedPicker; gw-select).
// A gw-combobox's open list (a layer marked `list`) counts the same way for every layer under it: the press that closes
// the list closes nothing else, as with a select's list (CB-7, CB-10).
let pressed = [], picked = new Set();
function onPointerdown() { pressed = layers.slice(); picked = new Set(layers.filter((l, i) => openSelect(l.host) || layers.slice(i + 1).some(u => u.list))); }
export function pressedAbove(layer) { const i = pressed.indexOf(layer); return i >= 0 && pressed.slice(i + 1).some(l => l.press); }
export function pressedPicker(layer) { return picked.has(layer); }
function onKeydown(e) {
  if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented) return;
  for (let i = layers.length - 1; i >= 0; i--) if (layers[i].escape(e)) return;
}

// ── one panel at a time (POP-15, POP-16) ────────────────────────────────────────────────────────────────────────
// gw-menu and gw-popover are one family: to a person both are a panel off a button, so one rule holds across them
// (Phil, r9-menupop). Opening one closes every other open one, menu or popover, except those it is nested in; closing
// one closes those nested in it. It lives here, once, and both components call it, so the rule can't drift between
// two copies. A layer joins the family with `panel: true` (like `press` and `surface`), not by class, since core
// can't import the components. It follows from one rule that a programmatic open of one menu closes another menu too.
// Nesting is HTML's popover-ancestor rule, the one popover="auto" uses ("topmost popover ancestor"): a panel is nested
// in an open one that contains it or its trigger (its invoker), in the flat tree, and in that one's ancestors in turn.
// Both halves, because each catches a case the other misses: a child kept as a DOM descendant of its parent (inside a
// modal <dialog> it must be, TL-4), and a child a framework renders elsewhere whose trigger sits inside the parent.
// The boring standard choice over anything cleverer (open order, an explicit parent attribute): it is what the
// platform already does for popover="auto", so a product moving between the two sees the same behaviour.
// A panel host has a `trigger` getter and hide(reason, refocus).
const flatParent = n => n.assignedSlot || (n.parentNode instanceof ShadowRoot ? n.parentNode.host : n.parentNode);
const within = (n, p) => { for (; n; n = flatParent(n)) if (n === p) return true; return false; };
const openPanels = () => layers.filter(l => l.panel).map(l => l.host);
// the open panels `host` is nested in, and theirs in turn
function panelAncestors(host, open) {
  const out = new Set(), todo = [host];
  while (todo.length) {
    const x = todo.pop();
    for (const p of open) if (p !== host && !out.has(p) && (within(flatParent(x), p) || (x.trigger && within(x.trigger, p)))) { out.add(p); todo.push(p); }
  }
  return out;
}
// Before `host` opens: close the other open panels it isn't nested in, topmost first, with reason 'other' (not
// cancelable, as auto popovers' light dismiss isn't). Call it before anything opens or moves focus, so a closing
// panel's "focus was inside" refocus can't land after the new panel's own.
export function closeOtherPanels(host) {
  const open = openPanels(), keep = panelAncestors(host, open);
  for (const p of open.reverse()) if (p !== host && !keep.has(p)) p.hide('other', false);
}
// Before `host` closes: close the open panels nested in it, innermost first, with the same reason (as hiding an auto
// popover hides those above it).
export function closeNestedPanels(host, reason) {
  const open = openPanels();
  for (const p of open.reverse()) if (p !== host && panelAncestors(p, open).has(host)) p.hide(reason, false);
}

// ── define ──────────────────────────────────────────────────────────────────────────────────────────────────────
// define([GwDialog, GwTooltip], { onLayerOpen, onLayerClose }): register the components a product adopted. Call it
// once, before the app mounts: React 19 and Svelte 5 decide at render whether to set a property or an attribute by
// whether the element is already defined. A late call still works (fixtures/components/late.html): attributes set
// before it are read on upgrade, and properties set before it are re-applied (upgradeProperty).
// The adapter hooks let a product keep its own overlay library out of a gw layer's way (Snowlands and Mantine,
// docs/plan.md L1); Groundwork knows nothing about any library.
let keyInstalled = false;
export function define(components = [], options = {}) {
  adapter = { ...adapter, ...options };
  if (!keyInstalled) { addEventListener('keydown', onKeydown, true); addEventListener('pointerdown', onPointerdown, true); keyInstalled = true; }
  for (const C of components) if (!customElements.get(C.tag)) customElements.define(C.tag, C);
}

// ── base element ────────────────────────────────────────────────────────────────────────────────────────────────
export class GwElement extends HTMLElement {
  // metadata: what typings (types/gw-elements.d.ts) and docs are generated from. Each component fills it in.
  static meta = { tag: '', summary: '', attributes: {}, properties: {}, events: {}, parts: {}, tokens: {} };

  connectedCallback() {
    if (!this.hasAttribute('data-gw-root')) this.setAttribute('data-gw-root', '');
    this.connected?.();
  }
  disconnectedCallback() { this.disconnected?.(); }
  // A property set on the element before it was upgraded is an own property that hides the class's accessor;
  // take it off and set it again through the accessor.
  upgradeProperty(name) {
    if (Object.prototype.hasOwnProperty.call(this, name)) { const v = this[name]; delete this[name]; this[name] = v; }
  }
  // Events don't bubble, like the platform's own toggle: a gw-toggle from a tooltip inside a dialog must not reach a
  // handler the product put on the dialog (found by the React and Svelte fixtures, where it closed the dialog).
  emit(type, detail) { return this.dispatchEvent(new CustomEvent(type, { detail, bubbles: false, composed: false })); }
}

// ── helpers ─────────────────────────────────────────────────────────────────────────────────────────────────────
let n = 0;
export const uid = prefix => `${prefix}-${Date.now().toString(36)}${(n++).toString(36)}`;
export function ensureId(el, prefix) { if (!el.id) el.id = uid(prefix); return el.id; }

// The element that has focus, through open shadow roots.
export function activeElement(root = document) {
  let a = root.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; return a;
}

// Tab stops inside root, in order: native controls and tabindex >= 0, visible, enabled, not inert.
const TABBABLE = 'a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable]:not([contenteditable=false]), [tabindex]';
export function tabbables(root) {
  return [...root.querySelectorAll(TABBABLE)].filter(el => {
    if (el.disabled || el.tabIndex < 0 || el.closest('[inert]')) return false;
    if (el.tagName === 'INPUT' && el.type === 'hidden') return false;
    return el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0;
  });
}

// An open layer inside root that Groundwork doesn't own: a popup trigger inside (aria-haspopup, or a combobox) whose
// popup is showing (Mantine, Bits UI), or a showing popover that is not itself a gw layer. A trigger says it is open
// with aria-expanded="true" (Bits UI), or only by pointing aria-controls at a popup that is showing (Mantine's Select,
// MultiSelect, and Autocomplete set aria-controls while open and never aria-expanded: found in Snowlands' printing
// picker, where one Escape closed the dropdown and the dialog together). A disclosure (aria-expanded without
// aria-haspopup: an expanded section) is not a layer and never holds Escape (found in Bookshelf's filter sheet, where an
// open "All authors" list left Escape dead). gw-dialog and gw-popover hold Escape for one (HELD) so it closes first.
// A foreign popover is skipped only when it is a gw layer itself, not when it sits inside one: a library's popover
// inside a gw-popover still holds that gw-popover's Escape.
// A native <select> inside root with its picker showing (:open): a gw layer around it holds Escape (HELD) so only the
// list closes (TL-7; gw-select, docs/components/select.md). gw-dialog and gw-popover call this first in escape().
// - In-page picker (appearance: base-select, Chrome 135+, Safari 27): focus is on its options and the browser closes
//   it as its close request. No preventDefault(), which would cancel that close request too and leave the list open
//   (measured in Chrome 159 and WebKit: the dialog stayed, the list stayed).
// - OS-drawn picker that still sends the key to the page (Firefox): the browser closes the list AND takes the key as a
//   modal dialog's close request, so both went at once, even with a bare <dialog>. preventDefault() keeps the dialog,
//   but also keeps the list; moving focus off the select and back closes it. A workaround: there is no API to close a
//   picker (showPicker() only opens one). Chrome's OS-drawn picker: not measured (headless Chrome doesn't keep it open).
// A browser without :open has no in-page picker either (base-select came after it), so there it does nothing.
function openSelect(root) {
  try { return [...root.querySelectorAll('select')].find(x => x.matches(':open')) || null; } catch { return null; }
}
export function holdForSelect(root, e) {
  const s = openSelect(root);
  if (!s) return null;
  if (getComputedStyle(s).appearance !== 'base-select') { e.preventDefault(); s.blur(); s.focus({ preventScroll: true }); }
  return HELD;
}
export function innerLayerOpen(root) {
  for (const t of root.querySelectorAll(':is([aria-haspopup]:not([aria-haspopup="false"]), [role=combobox]):is([aria-expanded="true"], [aria-controls]):not([aria-expanded="false"])')) {
    const id = t.getAttribute('aria-controls'); const p = id && (t.getRootNode().getElementById?.(id) || document.getElementById(id));
    if (p ? p.checkVisibility?.() : t.getAttribute('aria-expanded') === 'true') return true;
  }
  for (const p of root.querySelectorAll('[popover]')) if (p.matches(':popover-open') && !p.matches('[data-gw-layer]')) return true;
  return false;
}

// Place a fixed-position layer against its trigger (gw-menu, gw-popover): side and alignment from `placement`
// ('top' | 'bottom', then '-start' | '-end', or centred with neither), flipped to the other side when the preferred one
// is short and the other has more room; its height capped to the room on the chosen side (--gw-<p>-available-height,
// so it scrolls past that); x kept inside the viewport. Writes --gw-<p>-x and --gw-<p>-y and data-gw-side. Reads
// --gw-<p>-offset (gap to the trigger) and --gw-<p>-viewport-margin. CSSOM only, so a strict style-src is fine.
// Why not CSS anchor positioning (Chrome 159, tried for gw-popover): with position-try-fallbacks, a box taller than the
// room on both sides at 320x256 was shifted over its own trigger by the default overflow alignment instead of taking a
// height-capped fallback, which hides the trigger and fails reflow.
// opts.keepSide: keep the side asked for even when it is short (gw-combobox keeps the side it opened on while open).
export function placeAgainst(el, t, placement, p, opts = {}) {
  const [side, align] = (placement || 'bottom-start').split('-');
  const cs = getComputedStyle(el);
  const off = parseFloat(cs.getPropertyValue(`--gw-${p}-offset`)) || 4, pad = parseFloat(cs.getPropertyValue(`--gw-${p}-viewport-margin`)) || 8;
  const r = t.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = innerHeight;
  el.style.removeProperty(`--gw-${p}-available-height`);
  const w = el.offsetWidth, h = el.offsetHeight;
  const above = r.top - off - pad, below = vh - r.bottom - off - pad;
  let s = side === 'top' ? 'top' : 'bottom';
  if (!opts.keepSide) { if (s === 'top' && h > above && below > above) s = 'bottom'; else if (s === 'bottom' && h > below && above > below) s = 'top'; }
  const room = Math.max(0, s === 'top' ? above : below);
  if (h > room) el.style.setProperty(`--gw-${p}-available-height`, `${Math.floor(room)}px`);
  const hh = Math.min(h, room);
  const y = s === 'top' ? r.top - off - hh : r.bottom + off;
  let x = align === 'end' ? r.right - w : align === 'start' ? r.left : r.left + r.width / 2 - w / 2;
  x = Math.min(Math.max(pad, x), Math.max(pad, vw - w - pad));
  el.style.setProperty(`--gw-${p}-x`, `${Math.round(x)}px`);
  el.style.setProperty(`--gw-${p}-y`, `${Math.round(y)}px`);
  el.setAttribute('data-gw-side', s);
}

// Add or remove one id in an ID-list attribute (aria-describedby), leaving the product's own ids in place.
export function idList(el, attr, id, on) {
  const ids = (el.getAttribute(attr) || '').split(/\s+/).filter(Boolean);
  const has = ids.includes(id);
  if (on && !has) ids.push(id); else if (!on && has) ids.splice(ids.indexOf(id), 1); else return;
  if (ids.length) el.setAttribute(attr, ids.join(' ')); else el.removeAttribute(attr);
}
