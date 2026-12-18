// Put DTCG values back into a product's own source files, in place, at the offsets the adapter recorded.
// The verbatim CSS in $extensions is what gets written; a bench edit changes it (and $value) together.
import { tokensOf } from './emit.mjs';
import { writeAt } from './css.mjs';
import { read } from '../adapters/products.mjs';

export function writeBack(product, doc) {
  const byFile = {};
  for (const { x } of tokensOf(doc)) (byFile[x.file] ||= []).push({ start: x.start, end: x.end, value: x.css });
  const out = {};
  for (const [file, edits] of Object.entries(byFile)) out[file] = writeAt(read(product, file), edits);
  return out; // { relPath: newText }
}
