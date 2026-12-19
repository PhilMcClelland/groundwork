#!/usr/bin/env node
// gw: the groundwork CLI. Every command is deterministic; nothing here calls a model or touches a product's git.
//   gw read [product]        run the adapters, write tokens/<product>.tokens.json + .resolver.json
//   gw roundtrip [product]   prove write-back: identity, sentinel placement, typed fidelity
//   gw map [product]         coverage of the role contract (unmapped, namespaced share, missing reasons)
//   gw contrast [product]    contrast of the pairs declared in contract/pairs.<product>.json
//   gw tokens <product> [q]  list tokens (name, set, value, reason), filtered by q
//   gw check                 all of the above that can fail; exit 1 on any failure
//   gw vendor <p> --root <w> copy the components <p> adopted (contract/adoption.json) into worktree <w>, with a
//                            sha256 manifest and check.mjs; --audit checks a vendored copy against groundwork
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADAPTERS, PRODUCTS } from '../adapters/products.mjs';
import { toDtcg, tokensOf, resolverFor } from '../lib/emit.mjs';
import { roundtrip } from '../lib/roundtrip.mjs';
import { snapshot } from '../lib/snapshot.mjs';
import { coverage, binders } from '../lib/map.mjs';
import { unread } from '../lib/unread.mjs';
import { withEdits } from '../lib/edits.mjs';
import { varsFor, resolve } from '../lib/color.mjs';
import { contrastReport } from '../lib/contrast.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tokFile = p => path.join(ROOT, 'tokens', `${p}.tokens.json`);
export const loadDoc = p => withEdits(p, JSON.parse(fs.readFileSync(tokFile(p), 'utf8')));
const [cmd = 'help', arg, q] = process.argv.slice(2);
// gw vendor <product> --root <worktree> [--audit]: copy adopted components into a product (lib/vendor.mjs)
if (cmd === 'vendor') { (await import('../lib/vendor.mjs')).main(process.argv.slice(3)); process.exit(0); }
// every set each adapter must find: a renamed or missed block fails `gw read` instead of silently shrinking the product
const EXPECT = { bookshelf: ['light', 'dark'], snowlands: ['tailwind', 'dark', 'mantine'], portfolio: ['base', 'phone', 'night', 'paper'], crittable: ['light', 'dark', 'base'] };
const which = arg && PRODUCTS.includes(arg) ? [arg] : PRODUCTS;
// read committed main unless told otherwise (--working: the checkouts as they are; GW_ROOT_<P>: a given root)
const WORKING = process.argv.includes('--working');
const SHAS = {};
if (!WORKING) for (const p of PRODUCTS) if (!process.env[`GW_ROOT_${p.toUpperCase()}`]) SHAS[p] = snapshot(p, process.env.GW_REF || 'main').sha;
if (['read', 'check', 'roundtrip', 'map', 'contrast', 'unread', 'invariants'].includes(cmd)) console.log(`reading: ${WORKING ? 'working copies' : PRODUCTS.map(p => `${p}@${SHAS[p] || 'GW_ROOT'}`).join('  ')}`);
let failed = false;

const commands = {
  read() {
    for (const p of which) {
      const entries = ADAPTERS[p]();
      const doc = toDtcg(p, entries);
      const missing = (EXPECT[p] || []).filter(set => !entries.some(e => e.set === set));
      if (missing.length) { console.log(`${p}: FAIL missing sets ${missing.join(', ')} (a block the adapter should read was not found)`); failed = true; continue; }
      fs.writeFileSync(tokFile(p), JSON.stringify(doc, null, 2) + '\n');
      fs.writeFileSync(path.join(ROOT, 'tokens', `${p}.resolver.json`), JSON.stringify(resolverFor(p, doc), null, 2) + '\n');
      const kinds = {};
      for (const e of entries) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
      console.log(`${p}: ${entries.length} tokens  ${JSON.stringify(kinds)}`);
    }
  },
  roundtrip() {
    for (const p of which) {
      const r = roundtrip(p);
      console.log(`${p}: ${r.ok ? 'ok' : 'FAIL'}  identical=${r.identical} sentinels=${r.placed}/${r.total} typed-faithful=${r.typedOk}/${r.typed}`);
      for (const f of r.problems.slice(0, 15)) console.log('   ' + f);
      if (!r.ok) failed = true;
    }
  },
  map() {
    const B = binders(PRODUCTS, loadDoc);
    const multi = Object.values(B).filter(s => s.size >= 2).length, single = Object.entries(B).filter(([, s]) => s.size === 1);
    console.log(`roles: ${Object.keys(B).length}  bound by 2+ products: ${multi}  by one (awaiting a second binder): ${single.length}  by none: ${Object.values(B).filter(s => !s.size).length}`);
    for (const p of which) {
      const c = coverage(p, loadDoc(p));
      const counted = c.rows.filter(r => r.kind !== 'excluded');
      const cross = counted.filter(r => r.kind === 'shared' && B[r.role].size >= 2).length;
      const noScale = counted.filter(r => r.x.kind !== 'role-scale');
      const pc = (a, b) => b ? Math.round(100 * a / b) + '%' : 'n/a';
      console.log(`${p}: tokens=${c.total} shared=${c.shared} namespaced=${c.namespaced} excluded=${c.excluded} unmapped=${c.unmapped.length} no-reason=${c.noReason.length}  shared=${c.share}  cross-product=${pc(cross, counted.length)}${noScale.length !== counted.length ? `  (Mantine shades collapsed: shared ${pc(noScale.filter(r => r.kind === 'shared').length, noScale.length)})` : ''}`);
      for (const u of c.unmapped.slice(0, 40)) console.log('   unmapped  ' + u);
      for (const u of c.noReason.slice(0, 20)) console.log('   no reason ' + u);
      if (c.unmapped.length || c.noReason.length) failed = true;
    }
  },
  contrast() {
    for (const p of which) {
      const r = contrastReport(p, loadDoc(p));
      if (!r) { console.log(`${p}: no pairs declared yet`); continue; }
      console.log(`${p}: ${r.pass}/${r.total} pairs pass  (${r.allowed} allowlisted misses)`);
      for (const f of r.failures) console.log('   FAIL ' + f);
      for (const d of r.decisions) console.log('   DECIDE ' + d);
      if (r.failures.length) failed = true;
    }
  },
  unread() {
    for (const p of which) {
      const groups = unread(p);
      const missing = groups.filter(g => !g.reason);
      console.log(`${p}: ${groups.reduce((n, g) => n + g.count, 0)} declarations not read, in ${groups.length} scopes, ${missing.length} without a reason`);
      const local = groups.filter(g => !g.significant && !g.open && g.reason?.startsWith('component-local'));
      console.log(`   component-local: ${local.reduce((n, g) => n + g.count, 0)} in ${local.length} scopes`);
      for (const g of groups.filter(g => !local.includes(g))) console.log(`   ${g.open ? 'OPEN' : g.reason ? 'ok  ' : 'NO REASON'} ${g.scope} (${g.count}: ${g.sample.join(' ')})${g.reason ? ' : ' + g.reason : ''}`);
      if (missing.length) failed = true;
    }
  },
  invariants() {
    const inv = JSON.parse(fs.readFileSync(path.join(ROOT, 'contract/invariants.json'), 'utf8'));
    for (const p of which) for (const [a, b, why] of inv[p] || []) {
      const doc = loadDoc(p), all = Object.fromEntries(Object.entries(doc).filter(([k]) => !k.startsWith('$')).flatMap(([set, g]) => Object.entries(g).map(([n, t]) => [`${set}.${n}`, t])));
      const vars = varsFor(p, doc, Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'tokens', p + '.resolver.json'))).modes)[0]);
      const va = resolve(all[a].$extensions['dev.groundwork'].css, vars).toLowerCase(), vb = resolve(all[b].$extensions['dev.groundwork'].css, vars).toLowerCase();
      const ok = va === vb;
      console.log(`${p}: ${ok ? 'ok  ' : 'FAIL'} ${a} = ${va}  ${b} = ${vb}  (${why})`);
      if (!ok) failed = true;
    }
  },
  tokens() {
    const p = arg;
    for (const { set, name, token } of tokensOf(loadDoc(p))) {
      const line = `${set.padEnd(9)} ${name.padEnd(28)} ${String(token.$extensions['dev.groundwork'].css).slice(0, 44).padEnd(44)} ${token.$description || ''}`;
      if (!q || line.toLowerCase().includes(q.toLowerCase())) console.log(line.slice(0, 200));
    }
  },
  check() {
    for (const c of ['roundtrip', 'map', 'contrast', 'unread', 'invariants']) { console.log(`— ${c}`); commands[c](); }
  },
  help() { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 9).join('\n')); },
};

(commands[cmd] || commands.help)();
process.exit(failed ? 1 : 0);
