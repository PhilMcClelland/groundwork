#!/usr/bin/env node
// The bench: a local sandbox for tuning the system against all four products. 127.0.0.1 only; nothing deploys.
//   node bench/server.mjs [--port 8870]
// Edits change tokens/<product>.tokens.json (the DTCG source); `gw` writes them back to a product on a branch.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADAPTERS, PRODUCTS } from '../adapters/products.mjs';
import { toDtcg, tokensOf, MODES } from '../lib/emit.mjs';
import { classify, coverage, roles } from '../lib/map.mjs';
import { contrastAll, roleValues } from '../lib/contrast.mjs';
import { modesOf } from '../lib/color.mjs';
import { typeOf, EXT } from '../lib/dtcg.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = +(process.argv[process.argv.indexOf('--port') + 1] || 0) || 8870;
const tokFile = p => path.join(ROOT, 'tokens', `${p}.tokens.json`);
const load = p => JSON.parse(fs.readFileSync(tokFile(p), 'utf8'));
const save = (p, doc) => fs.writeFileSync(tokFile(p), JSON.stringify(doc, null, 2) + '\n');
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
      rows: cov.rows.map(r => ({ key: r.key, set: r.set, name: r.name, kind: r.kind, role: r.role, onlyMode: r.onlyMode, ns: r.ns, reason: r.reason, css: r.x.css, description: r.token.$description || '', file: r.x.file, line: r.x.line, edited: !!r.x.edited })),
      roleValues: Object.fromEntries(modes.map(m => [m, roleValues(p, doc, m)])),
      roleSources: Object.fromEntries(modes.map(m => [m, sourcesFor(cov.rows, MODES[p][m], m)])),
      contrast: contrastAll(p, doc),
    };
  }
  return { roles: roles(), pairs: pairs(), products };
}

// role → the token key that supplies it in a mode (the latest set in the mode's order wins)
function sourcesFor(rows, sets, mode) {
  const out = {};
  for (const set of sets) for (const r of rows) if (r.kind === 'shared' && r.set === set && (!r.onlyMode || r.onlyMode === mode)) out[r.role] = r.key;
  return out;
}

function edit({ product, key, css }) {
  const doc = load(product);
  const t = tokensOf(doc).find(x => `${x.set}.${x.name}` === key || `${x.set}.${x.key}` === key);
  if (!t) throw new Error('no token ' + key);
  const x = t.token.$extensions[EXT];
  if (x.original === undefined) x.original = x.css;
  x.css = css; x.edited = css !== x.original;
  if (!x.edited) delete x.original;
  const ty = typeOf(css);
  if (ty.$type) t.token.$type = ty.$type; else delete t.token.$type;
  t.token.$value = ty.$value;
  save(product, doc);
}

function reset({ product }) {
  const doc = toDtcg(product, ADAPTERS[product]());
  save(product, doc);
}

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
    if (url.pathname === '/api/state') return send(res, 200, state());
    if (req.method === 'POST' && (url.pathname === '/api/edit' || url.pathname === '/api/reset')) {
      let body = ''; for await (const c of req) body += c;
      const data = JSON.parse(body || '{}');
      (url.pathname === '/api/edit' ? edit : reset)(data);
      return send(res, 200, state());
    }
    send(res, 404, { error: 'not found' });
  } catch (e) { send(res, 500, { error: String(e.message || e) }); }
}).listen(PORT, '127.0.0.1', () => console.log(`bench: http://127.0.0.1:${PORT}/`));
