// Role-level contrast, per product and mode. Each failure is either allowlisted (an accepted miss with its source,
// in contract/contrast-allow.json) or reported. The test changes no values; it only says what is true.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { classify } from './map.mjs';
import { varsFor, resolve, parseColor, over, ratio, modesOf, hex } from './color.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PAIRS = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'contract/pairs.json'), 'utf8')).pairs;
const ALLOW = () => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'contract/contrast-allow.json'), 'utf8')); } catch { return {}; } };

// role → css for a mode: the shared token in the latest set of the mode that binds it
export function roleValues(product, doc, mode) {
  const vars = varsFor(product, doc, mode);
  const rows = classify(product, doc).filter(r => r.kind === 'shared');
  const out = {};
  for (const r of rows) if ((!r.onlyMode || r.onlyMode === mode) && vars[r.name] !== undefined && (out[r.role] === undefined || r.x.css === vars[r.name])) out[r.role] = resolve(vars[r.name], vars);
  return out;
}

export function contrastAll(product, doc) {
  const allow = ALLOW()[product] || [];
  const results = [];
  for (const mode of modesOf(product)) {
    const rv = roleValues(product, doc, mode);
    const page = parseColor(rv['surface.page'] || '') || [1, 1, 1, 1];
    for (const [fgR, bgR, min, note] of PAIRS()) {
      if (!rv[fgR] || !rv[bgR]) continue;
      let bg = parseColor(rv[bgR]), fg = parseColor(rv[fgR]);
      if (!bg || !fg) { results.push({ mode, fgR, bgR, min, unreadable: true, fgCss: rv[fgR], bgCss: rv[bgR] }); continue; }
      bg = bg[3] < 1 ? over(bg, page[3] < 1 ? over(page, [0, 0, 0, 1]) : page) : bg;
      fg = fg[3] < 1 ? over(fg, bg) : fg;
      const r = ratio(fg, bg);
      const allowed = allow.find(a => a.fg === fgR && a.bg === bgR && (!a.mode || a.mode === mode));
      results.push({ mode, fgR, bgR, min, ratio: +r.toFixed(2), pass: r >= min, allowed: allowed && allowed.source, fg: hex(fg), bg: hex(bg), note });
    }
  }
  return results;
}

export function contrastReport(product, doc) {
  const rs = contrastAll(product, doc).filter(r => !r.unreadable);
  if (!rs.length) return null;
  const fails = rs.filter(r => !r.pass);
  return {
    total: rs.length, pass: rs.length - fails.length, allowed: fails.filter(f => f.allowed).length,
    failures: fails.filter(f => !f.allowed).map(f => `${f.mode}: ${f.fgR} on ${f.bgR} = ${f.ratio} < ${f.min}  (${f.fg} on ${f.bg})`),
    unreadable: contrastAll(product, doc).filter(r => r.unreadable).length,
  };
}
