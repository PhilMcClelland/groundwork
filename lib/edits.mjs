// Bench edits live in an overlay, tokens/<product>.edits.json: { "set.name": { from, to } }. The generated
// tokens/<product>.tokens.json is never edited, so re-reading a product can't wipe tuning.
// Write-back re-reads the target checkout (a worktree, via GW_ROOT_<PRODUCT>) and splices each edit at the fresh
// offsets of the token with the same set.name, refusing when the source no longer says `from`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADAPTERS, ROOTS } from '../adapters/products.mjs';
import { toDtcg, tokensOf } from './emit.mjs';
import { typeOf, EXT } from './dtcg.mjs';
import { writeAt } from './css.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const editsFile = p => path.join(ROOT, 'tokens', `${p}.edits.json`);
export const loadEdits = p => { try { return JSON.parse(fs.readFileSync(editsFile(p), 'utf8')); } catch { return {}; } };
export const saveEdits = (p, e) => {
  if (Object.keys(e).length) fs.writeFileSync(editsFile(p), JSON.stringify(e, null, 2) + '\n');
  else fs.rmSync(editsFile(p), { force: true });
};

// The generated doc with the overlay applied, for display and checks. Each edited token is marked.
export function withEdits(p, doc) {
  const edits = loadEdits(p);
  const out = structuredClone(doc);
  for (const t of tokensOf(out)) {
    const e = edits[`${t.set}.${t.key}`];
    if (!e) continue;
    const x = t.token.$extensions[EXT];
    const source = x.css;   // what the product says now; t.x is this same object, so read it before overwriting
    x.css = e.to; x.edited = true; x.from = e.from; x.source = source; x.stale = e.from !== source;
    const ty = typeOf(e.to);
    if (ty.$type) t.token.$type = ty.$type; else delete t.token.$type;
    t.token.$value = ty.$value;
  }
  return out;
}

export function setEdit(p, key, css, currentCss) {
  const edits = loadEdits(p);
  const from = edits[key]?.from ?? currentCss;
  if (css === from) delete edits[key]; else edits[key] = { from, to: css };
  saveEdits(p, edits);
}

// Write the overlay into a checkout. Returns { files: {rel: text}, conflicts: [] }; writes nothing itself.
export function planWriteBack(p, root = ROOTS[p], edits = loadEdits(p)) {
  const saved = ROOTS[p];
  ROOTS[p] = root;
  let entries;
  try { entries = ADAPTERS[p](); } finally { ROOTS[p] = saved; }
  const fresh = tokensOf(toDtcg(p, entries));
  const byFile = {}, conflicts = [];
  for (const [key, e] of Object.entries(edits)) {
    const t = fresh.find(x => `${x.set}.${x.key}` === key);
    if (!t) { conflicts.push(`${key}: no such token in ${root}`); continue; }
    if (t.x.css !== e.from) { conflicts.push(`${key}: source says ${t.x.css}, edit was made from ${e.from}`); continue; }
    (byFile[t.x.file] ||= []).push({ start: t.x.start, end: t.x.end, value: e.to });
  }
  const files = {};
  for (const [rel, list] of Object.entries(byFile)) files[rel] = writeAt(fs.readFileSync(path.join(root, rel), 'utf8'), list);
  return { files, conflicts };
}
