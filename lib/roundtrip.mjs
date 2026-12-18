// The write-back proof, per product, through the same path a real write-back takes (planWriteBack: fresh read of the
// checkout, match by set.name, refuse when the source changed):
//  1. identity: an edit to every token that writes its own value back reproduces each file byte for byte;
//  2. placement: an edit to every token that writes a unique sentinel, re-read with the same adapter, finds each
//     sentinel exactly once under the same set.name, and the token count is unchanged;
//  3. typed fidelity: where $value is typed (hex, dimension, duration, curve, number), serializing it gives the source.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { planWriteBack } from './edits.mjs';
import { toDtcg, tokensOf } from './emit.mjs';
import { toCss, normCss } from './dtcg.mjs';
import { read, ADAPTERS, ROOTS } from '../adapters/products.mjs';

export function roundtrip(product, root = ROOTS[product]) {
  const problems = [];
  const saved = ROOTS[product];
  ROOTS[product] = root;
  let toks;
  try { toks = tokensOf(toDtcg(product, ADAPTERS[product]())); } finally { ROOTS[product] = saved; }
  const keyOf = t => `${t.set}.${t.key}`;

  // 1. identity
  const same = planWriteBack(product, root, Object.fromEntries(toks.map(t => [keyOf(t), { from: t.x.css, to: t.x.css }])));
  problems.push(...same.conflicts.map(c => 'identity conflict: ' + c));
  let identical = same.conflicts.length === 0;
  for (const [f, text] of Object.entries(same.files)) if (text !== fs.readFileSync(path.join(root, f), 'utf8')) { identical = false; problems.push(`identity: ${f} differs`); }

  // 2. sentinels through planWriteBack, re-read from a scratch copy
  const sentinel = (i, t) => (t.x.writer === 'literal' ? `GW${i}X` : `gw GW${i}X`);
  const plan = planWriteBack(product, root, Object.fromEntries(toks.map((t, i) => [keyOf(t), { from: t.x.css, to: sentinel(i, t) }])));
  problems.push(...plan.conflicts.map(c => 'placement conflict: ' + c));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `gw-${product}-`));
  const copy = rel => { const src = path.join(root, rel); if (fs.existsSync(src)) { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.copyFileSync(src, path.join(tmp, rel)); } };
  for (const t of toks) copy(t.x.file);
  copy('design-system/project/tokens.json');
  for (const [f, text] of Object.entries(plan.files)) fs.writeFileSync(path.join(tmp, f), text);
  ROOTS[product] = tmp;
  let reread;
  try { reread = ADAPTERS[product](); } finally { ROOTS[product] = saved; fs.rmSync(tmp, { recursive: true, force: true }); }
  const seen = new Map();
  for (const e of reread) { const m = /GW(\d+)X/.exec(e.css); if (m) seen.set(+m[1], (seen.get(+m[1]) || []).concat([e])); }
  let placed = 0;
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
  return { ok: identical && placed === toks.length && typedOk === typed && !plan.conflicts.length, identical, placed, total: toks.length, typed, typedOk, problems };
}
