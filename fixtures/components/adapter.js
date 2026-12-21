// A product adapter for Escape, as Snowlands registers for Mantine (docs/plan.md, L1): a window-capture keydown
// listener, registered before define(), that offers Escape to the topmost gw layer and stops the key from reaching
// anything else when that layer took it. It must not stop a key a layer only HELD for another library's inner layer
// (the stand-in dropdown below, with its own document Escape handler), or that layer would never close (TL-7).
import { openLayers, took } from '../../src/core.js';
addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented) return;
  const layers = openLayers();
  for (let i = layers.length - 1; i >= 0; i--) { const r = layers[i].escape(e); if (r) { if (took(r)) e.stopImmediatePropagation(); return; } }
}, true);
