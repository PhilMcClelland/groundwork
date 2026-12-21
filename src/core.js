// Groundwork core: the base class every gw- element extends, define(), and the layer stack that routes Escape.
// Plain ES module, vendored as-is (D3: no build step). Contracts: contract/interactive.md, contract/overlay.md.
//
// The light-DOM rule (docs/plan.md, "Why web components, and where they stop"): an element never creates, moves,
// removes, or reorders children a framework owns. It sets only `data-gw-*` and the ARIA attributes its contract lists.
// Hosts never take focus themselves; focus goes to the native controls inside them.

export const VERSION = '0.3.0';

// ── layer stack ─────────────────────────────────────────────────────────────────────────────────────────────────
// Every open gw layer (Dialog, Tooltip; later Menu and Popover), in the order opened. One window-capture keydown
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
let pressed = [];
function onPointerdown() { pressed = layers.slice(); }
export function pressedAbove(layer) { const i = pressed.indexOf(layer); return i >= 0 && pressed.slice(i + 1).some(l => l.press); }
function onKeydown(e) {
  if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented) return;
  for (let i = layers.length - 1; i >= 0; i--) if (layers[i].escape(e)) return;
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

// Add or remove one id in an ID-list attribute (aria-describedby), leaving the product's own ids in place.
export function idList(el, attr, id, on) {
  const ids = (el.getAttribute(attr) || '').split(/\s+/).filter(Boolean);
  const has = ids.includes(id);
  if (on && !has) ids.push(id); else if (!on && has) ids.splice(ids.indexOf(id), 1); else return;
  if (ids.length) el.setAttribute(attr, ids.join(' ')); else el.removeAttribute(attr);
}
