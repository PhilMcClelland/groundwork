#!/usr/bin/env node
// gw: the groundwork CLI. Every command is deterministic; nothing here calls a model or touches a product's git.
//   gw read [product]        run the adapters, write tokens/<product>.tokens.json + .resolver.json
//   gw roundtrip [product]   prove write-back: identity, sentinel placement, typed fidelity
//   gw map [product]         coverage of the role contract (unmapped, namespaced share, missing reasons)
//   gw contrast [product]    contrast of the pairs declared in contract/pairs.<product>.json
//   gw tokens <product> [q]  list tokens (name, set, value, reason), filtered by q
//   gw check                 all of the above that can fail; exit 1 on any failure
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADAPTERS, PRODUCTS } from '../adapters/products.mjs';
import { toDtcg, tokensOf, resolverFor } from '../lib/emit.mjs';
import { roundtrip } from '../lib/roundtrip.mjs';
import { coverage } from '../lib/map.mjs';
import { contrastReport } from '../lib/contrast.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const tokFile = p => path.join(ROOT, 'tokens', `${p}.tokens.json`);
export const loadDoc = p => JSON.parse(fs.readFileSync(tokFile(p), 'utf8'));
const [cmd = 'help', arg, q] = process.argv.slice(2);
// every set each adapter must find: a renamed or missed block fails `gw read` instead of silently shrinking the product
const EXPECT = { bookshelf: ['light', 'dark'], snowlands: ['tailwind', 'dark', 'mantine'], portfolio: ['base', 'phone', 'night', 'paper'], crittable: ['light', 'dark', 'base'] };
const which = arg && PRODUCTS.includes(arg) ? [arg] : PRODUCTS;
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
      const r = roundtrip(p, loadDoc(p));
      console.log(`${p}: ${r.ok ? 'ok' : 'FAIL'}  identical=${r.identical} sentinels=${r.placed}/${r.total} typed-faithful=${r.typedOk}/${r.typed}`);
      for (const f of r.problems.slice(0, 15)) console.log('   ' + f);
      if (!r.ok) failed = true;
    }
  },
  map() {
    for (const p of which) {
      const c = coverage(p, loadDoc(p));
      console.log(`${p}: tokens=${c.total} shared=${c.shared} namespaced=${c.namespaced} excluded=${c.excluded} unmapped=${c.unmapped.length} namespaced-without-reason=${c.noReason.length}  shared-share=${c.share}`);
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
      if (r.failures.length) failed = true;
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
    for (const c of ['roundtrip', 'map', 'contrast']) { console.log(`— ${c}`); commands[c](); }
  },
  help() { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 9).join('\n')); },
};

(commands[cmd] || commands.help)();
process.exit(failed ? 1 : 0);
