// Turn a raw CSS value into a DTCG 2025.10 token. The verbatim CSS is always kept in
// $extensions["dev.groundwork"].css, which is what writers put back; $value is the typed reading for tools,
// filled where the value is plain (a hex colour, a dimension, a duration, a curve, a number) or a single alias.

export const EXT = 'dev.groundwork';

const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const DIM = /^(-?\d*\.?\d+)(px|rem)$/;
const DUR = /^(\d*\.?\d+)(ms|s)$/;
const BEZ = /^cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)$/;
const ALIAS = /^var\(--([A-Za-z0-9_-]+)\)$/;

export function hexToColor(hex) {
  let h = hex.slice(1);
  if (h.length <= 4) h = [...h].map(c => c + c).join('');
  const comps = [0, 2, 4].map(k => +(parseInt(h.slice(k, k + 2), 16) / 255).toFixed(4));
  const v = { colorSpace: 'srgb', components: comps, hex: '#' + h.slice(0, 6).toLowerCase() };
  if (h.length === 8) v.alpha = +(parseInt(h.slice(6, 8), 16) / 255).toFixed(4);
  return v;
}

export function typeOf(css, hint) {
  const v = css.trim();
  if (HEX.test(v)) return { $type: 'color', $value: hexToColor(v) };
  if (/^(rgba?|hsla?|oklch|oklab|color-mix|light-dark)\(/i.test(v) || v === 'transparent') return { $type: 'color', $value: v, expression: true };
  let m;
  if ((m = ALIAS.exec(v))) return { $value: '{' + m[1] + '}', alias: m[1] };
  if ((m = DIM.exec(v))) return { $type: 'dimension', $value: { value: +m[1], unit: m[2] } };
  if ((m = DUR.exec(v))) return { $type: 'duration', $value: { value: +m[1], unit: m[2] } };
  if ((m = BEZ.exec(v))) return { $type: 'cubicBezier', $value: m.slice(1, 5).map(Number) };
  if (/^-?\d*\.?\d+$/.test(v)) return { $type: 'number', $value: +v };
  if (/^\d+%$/.test(v)) return { $value: v, expression: true }; // DTCG has no percentage type
  if (hint === 'fontFamily' || /(sans-serif|serif|monospace|cursive)\s*$/.test(v)) return { $type: 'fontFamily', $value: v, expression: true };
  if (/\d+px\s+\S+\s+0|\brgba?\(.*\)\s*,|^0 \d/.test(v)) return { $type: 'shadow', $value: v, expression: true };
  return { $value: v, expression: true };
}

// Serialize a typed $value back to CSS, for the "typed reading is faithful" check. Returns null when not typed.
export function toCss(tok) {
  const t = tok.$type, v = tok.$value;
  if (typeof v === 'string') return null;
  if (t === 'color' && v.hex) return v.hex + (v.alpha !== undefined ? Math.round(v.alpha * 255).toString(16).padStart(2, '0') : '');
  if (t === 'dimension' || t === 'duration') return String(v.value) + v.unit;
  if (t === 'cubicBezier') return 'cubic-bezier(' + v.join(', ') + ')';
  if (t === 'number') return String(v);
  return null;
}

// Normalise CSS text for comparing a typed reading with the source: case, spaces, short hex, leading zeros.
export function normCss(s) {
  let v = s.trim().toLowerCase().replace(/\s+/g, '').replace(/(^|[^\d])0\./g, '$1.');
  const m = /^#([0-9a-f]{3,4})$/.exec(v);
  if (m) v = '#' + [...m[1]].map(c => c + c).join('');
  if (/^#[0-9a-f]{8}$/.test(v) && v.endsWith('ff')) v = v.slice(0, 7);
  return v;
}
