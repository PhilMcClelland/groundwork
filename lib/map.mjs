// Apply contract/map.<product>.json to a product's tokens: every token resolves to a shared role, a declared
// namespace (with a reason), or an exclusion (with a reason). Anything else is unmapped, and `gw map` fails on it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tokensOf } from './emit.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const roles = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'contract/roles.json'), 'utf8')).roles;
export const mapFile = p => JSON.parse(fs.readFileSync(path.join(ROOT, `contract/map.${p}.json`), 'utf8'));

export function classify(product, doc) {
  const m = mapFile(product), R = roles();
  const rename = m.rename || {};
  const rules = m.rules.map(([re, target, reason, special]) => ({ re: new RegExp(re), target, reason, special }));
  return tokensOf(doc).map(t => {
    const key = `${t.set}.${t.name}`;
    for (const r of rules) {
      const hit = r.re.exec(key);
      if (!hit) continue;
      let target = r.target.replace(/\$(\d)/g, (_, k) => rename[hit[+k]] || hit[+k]);
      if (r.special === 'face') target = target.replace('N', String(+hit[1] + 1));
      if (target === 'exclude') return { ...t, key, kind: 'excluded', reason: r.reason };
      if (target.startsWith('ns:')) return { ...t, key, kind: 'namespaced', ns: target.slice(3), reason: r.reason };
      const [role, onlyMode] = target.slice(5).split('@');
      if (!R[role]) return { ...t, key, kind: 'unmapped', why: `rule names unknown role ${role}` };
      return { ...t, key, kind: 'shared', role, ...(onlyMode ? { onlyMode } : {}) };
    }
    return { ...t, key, kind: 'unmapped' };
  });
}

export function coverage(product, doc) {
  const c = classify(product, doc);
  const n = k => c.filter(x => x.kind === k).length;
  const counted = c.length - n('excluded');
  return {
    total: c.length, shared: n('shared'), namespaced: n('namespaced'), excluded: n('excluded'),
    unmapped: c.filter(x => x.kind === 'unmapped').map(x => x.key + (x.why ? `  (${x.why})` : '')),
    noReason: c.filter(x => (x.kind === 'namespaced' || x.kind === 'excluded') && !x.reason).map(x => x.key),
    share: counted ? Math.round(100 * n('shared') / counted) + '%' : 'n/a',
    rows: c,
  };
}

// role → { product: [{set, css}] }, for the bench's role matrix
export function roleMatrix(products, load) {
  const R = roles(), out = {};
  for (const r of Object.keys(R)) out[r] = {};
  for (const p of products) for (const x of classify(p, load(p))) if (x.kind === 'shared') (out[x.role][p] ||= []).push({ set: x.set, css: x.x.css, name: x.name });
  return out;
}

// role → Set of products that bind it
export function binders(products, load) {
  const out = {};
  for (const r of Object.keys(roles())) out[r] = new Set();
  for (const p of products) for (const x of classify(p, load(p))) if (x.kind === 'shared') out[x.role].add(p);
  return out;
}
