// Resolve a product's CSS values per mode (var() chains, Mantine's variables) and read colours, enough for contrast.
// Supported: hex, rgb()/rgba() in comma or space syntax with alpha, color-mix(in srgb|oklab, …), transparent.
import { tokensOf, MODES } from './emit.mjs';


export const modesOf = p => Object.keys(MODES[p]);

// name → css for one mode (later sets win). Mantine tuples are also published as --mantine-color-<name>-<i>.
export function varsFor(product, doc, mode) {
  const vars = {};
  const toks = tokensOf(doc);
  for (const set of MODES[product][mode]) for (const t of toks) if (t.set === set) {
    vars[t.name] = t.x.css;
    const m = /^mantine-(\w+)-(\d)$/.exec(t.name);
    if (m) vars[`mantine-color-${m[1]}-${m[2]}`] = t.x.css;
    if (product === 'crittable') vars[t.name] = t.x.css; // cm- names are already the variable names
  }
  return vars;
}

export function resolve(css, vars, depth = 0) {
  if (depth > 12) return css;
  return css.replace(/var\(--([A-Za-z0-9_-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g, (all, name, fb) =>
    vars[name] !== undefined ? resolve(vars[name], vars, depth + 1) : (fb !== undefined ? resolve(fb.trim(), vars, depth + 1) : all));
}

// → [r,g,b,a] in 0..1, or null
export function parseColor(s) {
  s = s.trim().toLowerCase();
  if (s === 'transparent') return [0, 0, 0, 0];
  let m;
  if ((m = /^#([0-9a-f]{3,8})$/.exec(s))) {
    let h = m[1]; if (h.length <= 4) h = [...h].map(c => c + c).join('');
    const v = [0, 2, 4, 6].map(k => (k < h.length ? parseInt(h.slice(k, k + 2), 16) / 255 : 1));
    return v;
  }
  if ((m = /^rgba?\((.*)\)$/.exec(s))) {
    const parts = m[1].replace('/', ' / ').split(/[\s,]+/).filter(Boolean);
    const slash = parts.indexOf('/');
    const nums = (slash >= 0 ? parts.slice(0, slash) : parts.slice(0, 3)).map(x => +x / 255);
    let a = slash >= 0 ? parts[slash + 1] : parts[3];
    a = a === undefined ? 1 : a.endsWith('%') ? +a.slice(0, -1) / 100 : +a;
    return nums.length === 3 && nums.every(n => !isNaN(n)) ? [...nums, a] : null;
  }
  if ((m = /^color-mix\(\s*in\s+(srgb|oklab)\s*,(.*)\)$/.exec(s))) {
    const [a, b] = splitTop(m[2]);
    const pa = pct(a), pb = pct(b);
    const ca = parseColor(pa.color), cb = parseColor(pb.color);
    if (!ca || !cb) return null;
    let wa = pa.p, wb = pb.p;
    if (wa === null && wb === null) { wa = wb = 0.5; } else if (wa === null) wa = 1 - wb; else if (wb === null) wb = 1 - wa;
    return m[1] === 'srgb' ? mix(ca, cb, wa / (wa + wb)) : mixOklab(ca, cb, wa / (wa + wb));
  }
  return null;
}
function splitTop(s) { let d = 0; for (let i = 0; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')') d--; else if (s[i] === ',' && d === 0) return [s.slice(0, i), s.slice(i + 1)]; } return [s, '']; }
function pct(s) { const m = /^(.*?)\s+(\d*\.?\d+)%\s*$/.exec(s.trim()); return m ? { color: m[1], p: +m[2] / 100 } : { color: s.trim(), p: null }; }
const mix = (a, b, w) => a.map((x, i) => x * w + b[i] * (1 - w));
const lin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function toOklab([r, g, b]) {
  [r, g, b] = [r, g, b].map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function fromOklab([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(x => Math.min(1, Math.max(0, gam(x))));
}
function mixOklab(a, b, w) { const A = toOklab(a), B = toOklab(b); return [...fromOklab(A.map((x, i) => x * w + B[i] * (1 - w))), a[3] * w + b[3] * (1 - w)]; }

export const over = (top, under) => { const a = top[3]; return [0, 1, 2].map(i => top[i] * a + under[i] * (1 - a)).concat(1); };
const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
export function ratio(fg, bg) { const a = lum(fg) + 0.05, b = lum(bg) + 0.05; return Math.max(a, b) / Math.min(a, b); }
export const hex = c => '#' + c.slice(0, 3).map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
