// The write-back proof, per product:
//  1. identity: writing every DTCG value back unchanged reproduces each source file byte for byte;
//  2. placement: writing a unique sentinel into every token, then re-reading the result with the same adapter, finds
//     each sentinel exactly once, under the same token name and set, and changes nothing outside the values. This is
//     what shows a bench edit lands in exactly one place;
//  3. typed fidelity: where $value is typed (hex, dimension, duration, curve, number), serializing it gives the source.
import { writeBack } from './write.mjs';
import { tokensOf } from './emit.mjs';
import { toCss, normCss, EXT } from './dtcg.mjs';
import { read, ADAPTERS, ROOTS } from '../adapters/products.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function roundtrip(product, doc) {
  const problems = [];
  // 1. identity
  const files = writeBack(product, doc);
  let identical = true;
  for (const [f, text] of Object.entries(files)) if (text !== read(product, f)) { identical = false; problems.push(`identity: ${f} differs`); }

  // 2. sentinels, re-read through the adapter from a scratch copy of the product root's token files
  const toks = tokensOf(doc);
  const clone = structuredClone(doc);
  const cl = tokensOf(clone);
  cl.forEach((t, i) => { t.x.css = sentinel(i, t.x); });
  const mutated = writeBack(product, clone);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `gw-${product}-`));
  for (const [f, text] of Object.entries(mutated)) { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.writeFileSync(path.join(tmp, f), text); }
  // adapters may read companion files (Crittable's tokens.json for reasons); copy any that exist
  for (const extra of ['design-system/project/tokens.json']) {
    const src = path.join(ROOTS[product], extra);
    if (fs.existsSync(src) && !mutated[extra]) { fs.mkdirSync(path.dirname(path.join(tmp, extra)), { recursive: true }); fs.copyFileSync(src, path.join(tmp, extra)); }
  }
  const saved = ROOTS[product];
  ROOTS[product] = tmp;
  let reread;
  try { reread = ADAPTERS[product](); } finally { ROOTS[product] = saved; fs.rmSync(tmp, { recursive: true, force: true }); }
  let placed = 0;
  const seen = new Map();
  for (const e of reread) { const m = /GW(\d+)X/.exec(e.css); if (m) seen.set(+m[1], (seen.get(+m[1]) || []).concat([e])); }
  toks.forEach((t, i) => {
    const hits = seen.get(i) || [];
    if (hits.length === 1 && hits[0].name === t.name && hits[0].set === t.set) placed++;
    else problems.push(`placement: ${t.set}.${t.name} found ${hits.length}x${hits[0] ? ' as ' + hits[0].set + '.' + hits[0].name : ''}`);
  });
  if (reread.length !== toks.length) problems.push(`placement: re-read found ${reread.length} tokens, expected ${toks.length}`);

  // 3. typed fidelity
  let typed = 0, typedOk = 0;
  for (const t of toks) {
    const css = toCss(t.token);
    if (css === null) continue;
    typed++;
    if (normCss(css) === normCss(t.x.css) || +normCss(css) === +normCss(t.x.css)) typedOk++;
    else problems.push(`typed: ${t.set}.${t.name} ${t.x.css} → ${css}`);
  }
  return { ok: identical && placed === toks.length && typedOk === typed, identical, placed, total: toks.length, typed, typedOk, problems };
}

// A sentinel that stays a valid token in its own syntax: inside a JS string anything goes; in CSS keep it an ident.
function sentinel(i, x) { return x.writer === 'literal' ? `GW${i}X` : `gw GW${i}X`; }
