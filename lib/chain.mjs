// Follow a token's value to where it is really set. `--background: var(--mantine-color-dark-7)` is edited at the
// Mantine shade, not by replacing the var() with a hex (which would split the page colour from Mantine's body).
// For an expression (`rgb(var(--i) / var(--a-mut))`), its inputs are the controls.
import { tokensOf, MODES } from './emit.mjs';

// var name → token key ("set.name"), per mode; later sets win. Mantine shades also answer to --mantine-color-*.
export function varKeys(product, doc, mode) {
  const out = {};
  for (const set of MODES[product][mode]) for (const t of tokensOf(doc)) if (t.set === set) {
    out[t.name] = `${t.set}.${t.key}`;
    const m = /^mantine-(\w+)-(\d)$/.exec(t.name);
    if (m) out[`mantine-color-${m[1]}-${m[2]}`] = `${t.set}.${t.key}`;
  }
  return out;
}

const VAR = /var\(--([A-Za-z0-9_-]+)/g;

export function chainOf(product, doc, mode, key) {
  const vk = varKeys(product, doc, mode);
  const byKey = Object.fromEntries(tokensOf(doc).map(t => [`${t.set}.${t.key}`, t]));
  const follow = k => {
    const c = [k];
    let cur = byKey[k];
    for (let i = 0; i < 10 && cur; i++) {
      const m = /^var\(--([A-Za-z0-9_-]+)\)$/.exec(cur.x.css.trim());
      if (!m || !vk[m[1]] || c.includes(vk[m[1]])) break;
      c.push(vk[m[1]]); cur = byKey[vk[m[1]]];
    }
    return c;
  };
  const chain = follow(key);
  const target = chain[chain.length - 1];
  const tcss = byKey[target]?.x.css || '';
  // each input of an expression is itself followed to where it is set
  const inputs = [...new Set([...tcss.matchAll(VAR)].map(m => vk[m[1]]).filter(Boolean).map(k => follow(k).at(-1)))];
  // what else reads the target's variable
  const tname = byKey[target]?.name;
  const usedBy = tname ? tokensOf(doc).filter(t => new RegExp(`var\\(--${tname.replace(/[-]/g, '\\-')}[\\s,)]`).test(t.x.css) || (/^mantine-/.test(tname) && t.x.css.includes('mantine-color-' + tname.slice(8)))).map(t => `${t.set}.${t.key}`) : [];
  return { chain, target, inputs, usedBy };
}
