// What the adapters did not read. The round trip proves that what was read can be written back; it can't see what
// was skipped. This lists every custom-property declaration in each product's token files (and known copies of them)
// that no adapter entry covers, grouped by scope, and requires a reason for each group in contract/unread.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanCss } from './css.mjs';
import { ADAPTERS, ROOTS } from '../adapters/products.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const LITERAL_COLOR = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|oklch|oklab|lab|lch)\(\s*[\d.]|\b(white|black)\b/i;
const conf = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'contract/unread.json'), 'utf8'));

export function unread(product) {
  const c = conf()[product] || { watch: [], reasons: [] };
  const entries = ADAPTERS[product]();
  const files = [...new Set(entries.filter(e => e.writer === 'css').map(e => e.file).concat(c.watch || []))];
  // names the product binds to a role or reads at :root: redeclaring one elsewhere changes what a role shows, so it
  // needs a stated reason; any other unread custom property is a component's own variable
  const roleNames = new Set(entries.map(e => e.name));
  const groups = {};
  for (const f of files) {
    const p = path.join(ROOTS[product], f);
    if (!fs.existsSync(p)) continue;
    const read = new Set(entries.filter(e => e.file === f).map(e => e.start));
    for (const d of scanCss(fs.readFileSync(p, 'utf8')).decls) {
      if (read.has(d.start)) continue;
      const scope = `${f} :: ${d.scope.join(' > ')}`;
      const g = (groups[scope] ||= { decls: [], significant: false });
      g.decls.push(`${d.name}@${d.line}`);
      if (roleNames.has(d.name) || /^:root$|^html$/.test(d.scope[d.scope.length - 1] || '')) g.significant = true;
      // a literal colour won't follow a role edit: it needs a reason or becomes a token candidate
      if (LITERAL_COLOR.test(d.value.replace(/var\([^)]*\)/g, ''))) { g.significant = true; (g.literals ||= []).push(`${d.name}: ${d.value.trim().slice(0, 40)}`); }
    }
  }
  return Object.entries(groups).map(([scope, { decls, significant, literals }]) => {
    const hit = (c.reasons || []).find(([re]) => new RegExp(re).test(scope));
    const reason = hit ? hit[1] : significant ? null : 'component-local: a variable a component sets for its own parts';
    return { scope, count: decls.length, sample: (literals || decls).slice(0, 6), significant, reason, open: !!hit && /^open:/.test(hit[1]) };
  });
}
