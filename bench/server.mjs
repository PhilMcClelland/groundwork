#!/usr/bin/env node
// The bench: a local sandbox for tuning the system against all four products. 127.0.0.1 only; nothing deploys.
//   node bench/server.mjs [--port 8870]
// Edits go to tokens/<product>.edits.json (an overlay; the generated DTCG never changes); `gw` writes them back on a branch.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRODUCTS, ADAPTERS, ROOTS } from '../adapters/products.mjs';
import { toDtcg } from '../lib/emit.mjs';
import { MODES } from '../lib/emit.mjs';
import { classify, coverage, roles } from '../lib/map.mjs';
import { contrastAll, roleValues } from '../lib/contrast.mjs';
import { modesOf } from '../lib/color.mjs';
import { withEdits, setEdit, loadEdits, saveEdits } from '../lib/edits.mjs';
import { chainOf } from '../lib/chain.mjs';
import { SERVE, ensureWorktree, sync, serve, stopAll, restore, status, advance, frameUrl, portsOf, portFree } from './worktrees.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = +(process.argv[process.argv.indexOf('--port') + 1] || 0) || 8870;
const tokFile = p => path.join(ROOT, 'tokens', `${p}.tokens.json`);
// A product with a bench worktree is read from it (the branch being previewed), never from the main checkout, whose
// working copy other agents change without committing. The rest read the snapshot `gw read` wrote.
const BASE = {};
const base = p => BASE[p] ? structuredClone(BASE[p]) : JSON.parse(fs.readFileSync(tokFile(p), 'utf8'));
const load = p => withEdits(p, base(p));
const pairs = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'contract/pairs.json'), 'utf8')).pairs;

function state() {
  const products = {};
  for (const p of PRODUCTS) {
    const doc = load(p);
    const cov = coverage(p, doc);
    const modes = modesOf(p);
    products[p] = {
      modes,
      coverage: { total: cov.total, shared: cov.shared, namespaced: cov.namespaced, excluded: cov.excluded, unmapped: cov.unmapped, share: cov.share },
      rows: cov.rows.map(r => ({ key: r.key, set: r.set, name: r.name, kind: r.kind, role: r.role, onlyMode: r.onlyMode, ns: r.ns, reason: r.reason, css: r.x.css, from: r.x.from, stale: !!r.x.stale, description: r.token.$description || '', file: r.x.file, line: r.x.line, edited: !!r.x.edited })),
      roleValues: Object.fromEntries(modes.map(m => [m, roleValues(p, doc, m)])),
      roleSources: Object.fromEntries(modes.map(m => [m, sourcesFor(cov.rows, MODES[p][m], m)])),
      contrast: contrastAll(p, doc),
    };
  }
  return { roles: roles(), pairs: pairs(), products, surfaces: Object.fromEntries(Object.entries(SERVE).map(([p, v]) => [p, { port: v.port, pages: v.pages.map(x => [x[0], frameUrl(p, x)]), sync: lastSync[p] }])) };
}

// role → the token key that supplies it in a mode (the latest set in the mode's order wins)
function sourcesFor(rows, sets, mode) {
  const out = {};
  for (const set of sets) for (const r of rows) if (r.kind === 'shared' && r.set === set && (!r.onlyMode || r.onlyMode === mode)) out[r.role] = r.key;
  return out;
}

// The bench edits where a value is really set: the end of the var() chain. An expression's inputs are its controls.
function edit({ product, key, css }) {
  const row = base(product);
  const t = Object.entries(row).filter(([k]) => !k.startsWith('$')).flatMap(([set, g]) => Object.entries(g).map(([n, tok]) => [`${set}.${n}`, tok])).find(([k]) => k === key);
  if (!t) throw new Error('no token ' + key);
  setEdit(product, key, css, t[1].$extensions['dev.groundwork'].css);
}
function chain({ product, mode, key }) { return chainOf(product, load(product), mode, key); }
function revert({ product, key }) { const e = loadEdits(product); delete e[key]; saveEdits(product, e); }

const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
const STATIC = { '/': 'index.html', '/bench.js': 'bench.js', '/bench.css': 'bench.css' };
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css' };

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET' && STATIC[url.pathname]) {
      const f = STATIC[url.pathname];
      return send(res, 200, fs.readFileSync(path.join(ROOT, 'bench', f), 'utf8'), TYPES[f.split('.').pop()]);
    }
    if (url.pathname === '/favicon.ico') { res.writeHead(204); return res.end(); }
    // the bench's own API sits under /__gw/ so it can never collide with a proxied product's /api/
    if (url.pathname === '/__gw/state') return send(res, 200, await withHealth(state()));
    if (url.pathname === '/__gw/chain') return send(res, 200, chain(Object.fromEntries(url.searchParams)));
    const POST = { '/__gw/edit': edit, '/__gw/revert': revert };
    if (req.method === 'POST' && POST[url.pathname]) {
      let body = ''; for await (const c of req) body += c;
      const data = JSON.parse(body || '{}');
      POST[url.pathname](data);
      if (SERVE[data.product]) lastSync[data.product] = sync(data.product);
      return send(res, 200, await withHealth(state()));
    }
    send(res, 404, { error: 'not found' });
  } catch (e) { send(res, 500, { error: String(e.message || e) }); }
}).listen(PORT, '127.0.0.1', () => console.log(`bench: http://127.0.0.1:${PORT}/`));

// bench worktrees for the products that serve statically; Snowlands and Bookshelf join once their fixtures exist
const lastSync = {}, heads = {};
async function withHealth(st) {
  for (const p of Object.keys(st.surfaces)) Object.assign(st.surfaces[p], { health: await status(p), head: heads[p] });
  return st;
}
if (!process.argv.includes('--no-surfaces')) for (const p of Object.keys(SERVE)) {
  try {
    const held = []; for (const port of portsOf(p)) if (!await portFree(port)) held.push(port);
    if (held.length) throw new Error(`port ${held.join(', ')} is held by another process; free it or change SERVE.${p}`);
    ROOTS[p] = ensureWorktree(p); restore(p); heads[p] = advance(p); BASE[p] = toDtcg(p, ADAPTERS[p]()); lastSync[p] = sync(p); serve(p); console.log(`${p}: http://127.0.0.1:${SERVE[p].port}/ at ${heads[p]} ${JSON.stringify(lastSync[p])}`); }
  catch (e) { lastSync[p] = { error: String(e.message || e).split('\n')[0] }; console.log(`${p}: surfaces off: ${lastSync[p].error}`); }
}
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { stopAll(); process.exit(0); });
