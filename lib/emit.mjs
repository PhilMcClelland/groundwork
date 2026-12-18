// Entries → a DTCG 2025.10 file per product, and back. Groups are the product's sets (light, dark, base, phone, …);
// the resolver that picks sets per mode lives beside it in tokens/<product>.resolver.json.
import { typeOf, EXT } from './dtcg.mjs';

export function toDtcg(product, entries) {
  const doc = { $description: `${product} tokens, read from source by groundwork adapters. Never edit by hand.`, $extensions: { [EXT]: { product, generated: true } } };
  for (const e of entries) {
    const set = (doc[e.set] ||= {});
    const t = typeOf(e.css, e.name.includes('font') ? 'fontFamily' : undefined);
    const tok = {};
    if (t.$type) tok.$type = t.$type;
    tok.$value = t.$value;
    if (e.comment) tok.$description = e.comment.replace(/\s+/g, ' ');
    tok.$extensions = { [EXT]: { css: e.css, file: e.file, line: e.line, start: e.start, end: e.end, scope: e.scope, kind: e.kind, writer: e.writer, ...(t.expression ? { expression: true } : {}) } };
    let key = e.name, k = 2;
    while (set[key]) key = `${e.name}~${k++}`; // a name declared twice in one set keeps both, in order
    set[key] = tok;
  }
  return doc;
}

// Flatten a DTCG doc back to entries: [{set, name, token}]
export function tokensOf(doc) {
  const out = [];
  for (const [set, group] of Object.entries(doc)) {
    if (set.startsWith('$')) continue;
    for (const [name, token] of Object.entries(group)) out.push({ set, name: name.replace(/~\d+$/, ''), key: name, token, x: token.$extensions[EXT] });
  }
  return out;
}

export function resolverFor(product, doc) {
  const sets = Object.keys(doc).filter(k => !k.startsWith('$'));
  return { $description: `${product}: which sets apply in which mode. Later sets win.`, sets, modes: MODES[product] };
}
export const MODES = {
  bookshelf: { light: ['light'], dark: ['light', 'dark'] },
  snowlands: { dark: ['mantine', 'tailwind', 'dark'] },
  portfolio: { night: ['base', 'night'], paper: ['base', 'night', 'paper'], 'night-phone': ['base', 'night', 'phone'] },
  crittable: { light: ['base', 'light'], dark: ['base', 'dark'] },
};
