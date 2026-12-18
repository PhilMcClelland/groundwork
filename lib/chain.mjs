// Follow a token's value to where it is really set. `--background: var(--mantine-color-dark-7)` is edited at the
// Mantine shade, not by replacing the var() with a hex (which would split the page colour from Mantine's body).
// For an expression (`rgb(var(--i) / var(--a-mut))`), its inputs are the controls.
import fs from 'node:fs';
import path from 'node:path';
import { tokensOf, MODES } from './emit.mjs';
import { ROOTS } from '../adapters/products.mjs';

// where each product's UI source lives, for counting call sites of a variable
const SRC = { snowlands: ['frontend-react/src'], bookshelf: ['bookshelf/frontend/src'], portfolio: ['portfolio-v3-local'], crittable: ['crittable'] };
const SKIP = /node_modules|site-dist|\.git|dist|out/;
function* walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.test(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (/\.(css|tsx?|jsx?|mjs|html|svelte)$/.test(e.name)) yield p;
  }
}
// call sites of a variable (and, for a Mantine shade, its theme path) in the product's source
export function callSites(product, name) {
  const m = /^mantine-(\w+)-(\d)$/.exec(name);
  const res = [new RegExp(`var\\(--${m ? `mantine-color-${m[1]}-${m[2]}` : name.replace(/-/g, '\\-')}[\\s,)]`, 'g')];
  if (m) res.push(new RegExp(`['"\`]${m[1]}\\.${m[2]}['"\`]|\\.${m[1]}\\[${m[2]}\\]`, 'g'));
  const out = [];
  for (const rel of SRC[product] || []) {
    const root = path.join(ROOTS[product], rel);
    if (!fs.existsSync(root)) continue;
    for (const f of walk(root)) {
      let text;
      try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }   // a dangling link (an uninitialised submodule in a worktree)
      const n = res.reduce((k, re) => k + (text.match(re) || []).length, 0);
      if (n) out.push({ file: path.relative(ROOTS[product], f), n });
    }
  }
  return { files: out.length, uses: out.reduce((k, x) => k + x.n, 0), top: out.sort((a, b) => b.n - a.n).slice(0, 5), mantineInternal: !!m };
}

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
  return { chain, target, inputs, usedBy, sites: tname ? callSites(product, tname) : null };
}
