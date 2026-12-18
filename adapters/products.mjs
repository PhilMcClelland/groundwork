// Read adapters: each product's token source → entries with exact offsets. `emit` turns entries into DTCG, and
// writers/ put the DTCG values back. Roots default to the main checkouts; set GW_ROOT_<PRODUCT> to read a worktree.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { scanCss } from '../lib/css.mjs';
import { scanLiteral, balanced } from '../lib/jslit.mjs';

const CODE = path.join(os.homedir(), 'Documents/Code');
export const ROOTS = {
  bookshelf: process.env.GW_ROOT_BOOKSHELF || path.join(CODE, 'bookshelf'),
  snowlands: process.env.GW_ROOT_SNOWLANDS || path.join(CODE, 'snowlands'),
  portfolio: process.env.GW_ROOT_PORTFOLIO || path.join(CODE, 'portfolio-art-log'),
  crittable: process.env.GW_ROOT_CRITTABLE || path.join(CODE, 'crittablejs'),
};
// every file an adapter (or `gw unread`) reads, so a committed snapshot can be taken without a checkout
export const FILES = {
  bookshelf: ['bookshelf/frontend/src/app.css'],
  snowlands: ['frontend-react/src/index.css', 'frontend-react/src/styles/theme.ts'],
  portfolio: ['portfolio-v3-local/tokens.css', 'portfolio-v3-local/site.css', 'portfolio-v3-local/pitch/base.css'],
  crittable: ['crittable/pinwall.js', 'design-system/project/tokens.json'],
};
export const read = (product, rel) => fs.readFileSync(path.join(ROOTS[product], rel), 'utf8');

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

function cssEntries(product, rel, pick) {
  const text = read(product, rel);
  const { decls } = scanCss(text);
  const out = [];
  for (const d of decls) {
    const p = pick(d);
    if (!p) continue;
    out.push({ file: rel, writer: 'css', name: d.name, css: d.value, start: d.start, end: d.end, line: d.line, comment: d.comment, scope: d.scope.join(' > '), ...p });
  }
  return out;
}

export const ADAPTERS = {
  bookshelf() {
    const rel = 'bookshelf/frontend/src/app.css';
    return cssEntries('bookshelf', rel, d => {
      const s = d.scope;
      if (d.name.endsWith('*')) return { set: 'light', kind: 'reset' };
      if (same(s, ['@theme'])) return { set: 'light', kind: 'role' };
      if (same(s, [':root'])) return d.name === 'shelf-cols' ? { set: 'light', kind: 'layout' } : { set: 'light', kind: 'role' };
      if (same(s, [':root[data-theme="dark"], .theme-dark'])) return { set: 'dark', kind: 'role' };
      return null;
    });
  },

  snowlands() {
    const css = 'frontend-react/src/index.css';
    const entries = cssEntries('snowlands', css, d => {
      const s = d.scope;
      if (same(s, ['@theme inline'])) return { set: 'tailwind', kind: 'alias' };
      if (same(s, ['@theme static'])) return { set: 'dark', kind: 'role' };
      if (same(s, [':root'])) return { set: 'dark', kind: 'role' };
      return null;
    });
    // theme.ts: Mantine colour tuples, radius, fontSizes, fontFamily
    const ts = 'frontend-react/src/styles/theme.ts';
    const text = read('snowlands', ts);
    const { lineAt } = scanCss(text);
    const add = (name, lit, kind, comment) => entries.push({ file: ts, writer: 'literal', name, css: lit.value, start: lit.start, end: lit.end, line: lit.line, comment: lit.comment || comment, scope: 'theme.ts', set: 'mantine', kind });
    for (const m of text.matchAll(/const (\w+): MantineColorsTuple = \[/g)) {
      const [a, b] = balanced(text, m.index + m[0].length - 1, '[');
      for (const lit of scanLiteral(text, a, b, lineAt)) add(`mantine-${m[1]}-${lit.path[lit.path.length - 1]}`, lit, 'role-scale');
    }
    for (const key of ['radius', 'fontSizes']) {
      const at = text.indexOf(`  ${key}: {`);
      const [a, b] = balanced(text, at, '{');
      for (const lit of scanLiteral(text, a, b, lineAt)) add(`mantine-${key}-${lit.path[lit.path.length - 1]}`, lit, 'role');
    }
    const ff = /fontFamily: '([^']*)'/.exec(text);
    const s = ff.index + ff[0].indexOf("'") + 1;
    add('mantine-fontFamily', { value: ff[1], start: s, end: s + ff[1].length, line: lineAt(ff.index) }, 'role');
    return entries;
  },

  portfolio() {
    const tok = cssEntries('portfolio', 'portfolio-v3-local/tokens.css', d => {
      if (same(d.scope, [':root'])) return { set: 'base', kind: 'role' };
      if (same(d.scope, ['@media (max-width:699px)', ':root'])) return { set: 'phone', kind: 'role' };
      return null;
    });
    // site.css: only its first :root block (the second role layer); classified, because it also holds layout
    // constants and the landing's scroll and sprite state, which are not design tokens
    const LAYOUT = new Set(['vw', 'pad', 'phone-min', 'rail', 'maxw', 'big', 'small', 'col', 'wide', 'nl']);
    const RUNTIME = new Set(['k', 'ph', 'base', 'lock', 'q', 'o-blurb', 'top0', 'top1', 'top']);
    const site = read('portfolio', 'portfolio-v3-local/site.css');
    const firstRootEnd = (() => { const a = site.indexOf(':root{'); return balanced(site, a, '{')[1]; })();
    const siteEntries = cssEntries('portfolio', 'portfolio-v3-local/site.css', d =>
      same(d.scope, [':root']) && d.end < firstRootEnd
        ? { set: 'night', kind: RUNTIME.has(d.name) ? 'runtime' : LAYOUT.has(d.name) ? 'layout' : 'role' }
        : null);
    // the paper ground: case pages redeclare the ground's inks on <html> (site.css, PAPER)
    const paper = cssEntries('portfolio', 'portfolio-v3-local/site.css', d =>
      same(d.scope, ['html:has(> body.case)']) ? { set: 'paper', kind: 'role' } : null);
    return tok.concat(siteEntries, paper);
  },

  crittable() {
    const rel = 'crittable/pinwall.js';
    const text = read('crittable', rel);
    const { lineAt } = scanCss(text);
    const usage = {};
    try {
      const ds = JSON.parse(read('crittable', 'design-system/project/tokens.json'));
      for (const g of Object.values(ds)) for (const t of (g && g.tokens) || []) usage[t.name] = t.usage;
    } catch { /* the generated file is optional */ }
    const out = [];
    for (const [nameDecl, setOf] of [['const TOKENS = ', p => p[0]], ['const SCALE = ', () => 'base']]) {
      const at = text.indexOf(nameDecl);
      const [a, b] = balanced(text, at, '{');
      for (const lit of scanLiteral(text, a, b, lineAt)) {
        const key = lit.path[lit.path.length - 1];
        const name = 'cm-' + key;
        out.push({ file: rel, writer: 'literal', name, css: lit.value, start: lit.start, end: lit.end, line: lit.line, comment: usage[name] || lit.comment, scope: nameDecl.slice(6, -3), set: setOf(lit.path), kind: 'role' });
      }
    }
    return out;
  },
};

export const PRODUCTS = Object.keys(ADAPTERS);
