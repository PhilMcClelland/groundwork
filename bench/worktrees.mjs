// Bench worktrees: each product runs from its own git worktree on a fresh branch (gw/bench), and bench edits are
// written into it by planWriteBack, the same code a real write-back uses. The product's own server (static here; Vite
// with HMR for Snowlands and Bookshelf once their fixtures exist) shows exactly what write-back would produce.
// Nothing here commits. Worktrees live outside the product repos, in ~/Documents/Code/.gw-bench/<product>.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import { execFileSync, spawn } from 'node:child_process';
import { ROOTS } from '../adapters/products.mjs';
import { planWriteBack, loadEdits } from '../lib/edits.mjs';

const HOME = path.join(os.homedir(), 'Documents/Code/.gw-bench');
const ROOTS_MAIN = { ...ROOTS };   // the main checkouts, before the bench points ROOTS at its worktrees
// the files a product's adapter reads, from the generated tokens (relative to the repo root)
const tokenFiles = p => { try { return [...new Set(JSON.stringify(JSON.parse(fs.readFileSync(path.join(GW, 'tokens', `${p}.tokens.json`), 'utf8'))).match(/"file":"[^"]+"/g).map(m => m.slice(8, -1)))]; } catch { return []; } };
// files an adapter reads that aren't token files (Crittable's reasons come from tokens.json)
const SERVE_EXTRA = { crittable: ['design-system/project/tokens.json'] };
const rawShow = (wt, rel) => execFileSync('git', ['-C', wt, 'show', `HEAD:${rel}`], { encoding: 'utf8' });
const GW = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8' }).trim();

// A product's own UI stub, run from its pull-request branch until that merges (then from main's copy, or the fallback):
// the bench shows the stub's coverage before Phil merges it, without changing the product. git show, never a checkout.
const STUBS = {
  snowlands: { ref: 'origin/gw/stub-coverage', file: 'scripts/ui-stub-backend.py' },   // snowlands#1207
  bookshelf: { ref: 'origin/gw/ui-stub', file: 'bookshelf/scripts/ui-stub.mjs' },       // books#101
};
function stubFile(p, fallback) {
  const { ref, file } = STUBS[p], out = path.join(GW, 'out', 'stubs', p + path.extname(file));
  for (const r of [ref, 'origin/main']) {
    try { const text = execFileSync('git', ['-C', ROOTS_MAIN[p], 'show', `${r}:${file}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, text); return out; } catch {}
  }
  return fallback;
}

// how each product serves itself, and which pages the Surfaces view shows. Ports are scratch ports, never a product's own.
export const SERVE = {
  portfolio: { port: 8871, dir: 'portfolio-v3-local', mounts: { '/play/': 'play' }, pages: [['Night · landing', '/index.html'], ['Paper · case page (Flow)', '/flow.html'], ['Paper · writing', '/writing/']] },
  // Crittable's docs page is always light; the tool on it takes its own theme from storage. The page configures
  // storagePrefix 'crittable-site' and storage 'session' (index.html CRITTABLE_CONFIG), values JSON-encoded (store.js).
  crittable: { port: 8874, dir: '.', pages: [['Light tool · docs page', '/index.html', { 'session:crittable-site.theme': '"light"' }], ['Dark tool · docs page', '/index.html', { 'session:crittable-site.theme': '"dark"' }]] },
  // Vite with HMR against the repo's own UI stub backend (scripts/ui-stub-backend.py: made-up data, nothing saved, never
  // the real backend, which scrapes stores). node_modules is linked from the main checkout.
  snowlands: {
    port: 8872, deps: { 'frontend-react/node_modules': 'frontend-react/node_modules' },
    procs: wt => [
      ['python3', ['-I', stubFile('snowlands', path.join(wt, 'scripts/ui-stub-backend.py')), '--port', '8875'], { cwd: wt }],
      vite(wt, 'frontend-react', 8872, { SNOWLANDS_API_TARGET: 'http://127.0.0.1:8875' }, ROOTS_MAIN.snowlands),
    ],
    pages: [['Wishlist', '/'], ['Bargains', '/bargains'], ['Collection', '/collection'], ['Orders', '/orders'], ['Decks', '/decks'], ['League', '/league'], ['Community', '/community'], ['Dashboard', '/dashboard']],
  },
  // Vite + HMR against Bookshelf's own stub (STUBS; groundwork's fixtures/bookshelf-stub.mjs if neither ref has it), never the real server, which starts scrapers
  bookshelf: {
    port: 8873, deps: { 'bookshelf/frontend/node_modules': 'bookshelf/frontend/node_modules' },
    procs: wt => [
      [process.execPath, [stubFile('bookshelf', path.join(GW, 'fixtures/bookshelf-stub.mjs')), '--port', '8876'], {}],
      vite(wt, 'bookshelf/frontend', 8873, { API_TARGET: 'http://127.0.0.1:8876' }, ROOTS_MAIN.bookshelf),
    ],
    // Bookshelf reads its theme from localStorage "theme" before first paint (index.html).
    pages: [['Light · library', '/', { theme: 'light' }], ['Dark · library', '/', { theme: 'dark' }], ['Light · book', '/book/3', { theme: 'light' }], ['Dark · book', '/book/3', { theme: 'dark' }], ['Light · reading log', '/log', { theme: 'light' }]],
  },
};

export const benchRoot = p => path.join(HOME, p);

// A page's mode lives in the product's own storage (localStorage), which is per origin, so frames of one product that
// differ in mode can't share an origin: the first frame to load would set the mode for all of them. A page with a seed
// loads through /__gw/seed, which writes the seed into that origin's storage and then goes to the page (a key starting
// "session:" goes to sessionStorage, the rest to localStorage). Each distinct
// seed gets its own host: 127.0.0.1 for the first, localhost for the second (both loopback, so the same server answers).
const HOSTS = ['127.0.0.1', 'localhost'];
export function frameUrl(p, [, page, seed]) {
  const s = SERVE[p];
  if (!seed) return `http://127.0.0.1:${s.port}${page}`;
  const seeds = [...new Set(s.pages.filter(x => x[2]).map(x => JSON.stringify(x[2])))];
  const i = seeds.indexOf(JSON.stringify(seed));
  if (i >= HOSTS.length) throw new Error(`${p}: more modes than bench hosts`);
  return `http://${HOSTS[i]}:${s.port}/__gw/seed?kv=${encodeURIComponent(JSON.stringify(seed))}&next=${encodeURIComponent(page)}`;
}
export const SEED_JS = `function gwSeed(req, res, next) {
  const u = new URL(req.url, 'http://x'); if (u.pathname !== '/__gw/seed') return next();
  const to = u.searchParams.get('next') || '/'; let kv = {}; try { kv = JSON.parse(u.searchParams.get('kv') || '{}'); } catch {}
  if (!to.startsWith('/') || to.startsWith('//')) { res.statusCode = 400; return res.end('bad next'); }
  res.setHeader('Content-Type', 'text/html'); res.setHeader('Cache-Control', 'no-store');
  res.end('<!doctype html><script>' + Object.entries(kv).map(([k, v]) => (k.startsWith('session:') ? 'sessionStorage.setItem(' + JSON.stringify(k.slice(8)) : 'localStorage.setItem(' + JSON.stringify(String(k))) + ',' + JSON.stringify(String(v)) + ');').join('') + 'location.replace(' + JSON.stringify(to) + ')</script>');
}`;

// The product's own Vite config, through a generated wrapper that changes two things only: Vite may serve the linked
// node_modules (it refuses by default: 403), and its dependency cache is the bench's own, not the main checkout's
// node_modules/.vite, which a dev server there would swap out from under the bench. The wrapper imports the config
// statically, so Vite bundles it, TypeScript included.
function vite(wt, app, port, env, main) {
  const dir = path.join(wt, app);
  const config = fs.readdirSync(dir).find(f => /^vite\.config\.(m?[jt]s)$/.test(f));
  const name = path.basename(wt);
  const wrapper = path.join(HOME, `${name}.vite.config.mts`);
  fs.writeFileSync(wrapper, `// generated by groundwork/bench/worktrees.mjs: do not edit
import base from ${JSON.stringify(path.join(dir, config))};
const b: any = typeof base === 'function' ? await (base as any)({ command: 'serve', mode: 'development' }) : base;
${SEED_JS}
export default { ...b, plugins: [...(b.plugins || []), { name: 'gw-seed', configureServer: (srv: any) => { srv.middlewares.use(gwSeed); } }], root: ${JSON.stringify(dir)}, cacheDir: ${JSON.stringify(path.join(HOME, 'cache', name))},
  server: { ...b.server, fs: { ...b.server?.fs, allow: [...(b.server?.fs?.allow || [${JSON.stringify(dir)}]), ${JSON.stringify(path.join(main, app, 'node_modules'))}] } } };
`);
  return [path.join(dir, 'node_modules/.bin/vite'), ['--config', wrapper, '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: dir, env: { ...process.env, ...env } }];
}

export function ensureWorktree(p) {
  const wt = benchRoot(p);
  if (fs.existsSync(path.join(wt, '.git'))) return wt;
  fs.mkdirSync(HOME, { recursive: true });
  const main = ROOTS[p];
  const branch = `gw/bench-${p}`;
  const has = git(main, 'branch', '--list', branch);
  // detached from the main checkout's HEAD would follow its edits; a named branch from main is stable and inspectable
  git(main, 'worktree', 'add', ...(has ? [wt, branch] : ['-b', branch, wt, 'main']));
  return wt;
}

// Move the bench branch to main. It never has commits of its own, so this always fast-forwards; returns the short SHA.
export function advance(p) {
  const wt = benchRoot(p);
  git(wt, 'merge', '--ff-only', '-q', 'main');
  return git(wt, 'rev-parse', '--short', 'HEAD');
}

// Restore every file the bench changed to the branch's version.
export function restore(p) {
  const wt = benchRoot(p);
  for (const f of git(wt, 'diff', '--name-only').split('\n').filter(Boolean)) git(wt, 'checkout', '--', f);
}

// Put the overlay into the worktree: restore the token files to the branch's version, then write all edits.
export function sync(p) {
  const wt = benchRoot(p);
  if (!fs.existsSync(wt)) return { skipped: 'no worktree' };
  const dirty = git(wt, 'diff', '--name-only').split('\n').filter(Boolean);   // tracked files the bench changed
  // plan against the branch's own text (git show), so nothing is restored and rewritten: a dev server sees one change
  const files = new Set([...dirty, ...tokenFiles(p)]);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `gw-sync-${p}-`));
  try {
    for (const f of files) { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); fs.writeFileSync(path.join(tmp, f), rawShow(wt, f)); }
    for (const extra of SERVE_EXTRA[p] || []) { const src = path.join(wt, extra); if (fs.existsSync(src)) { fs.mkdirSync(path.dirname(path.join(tmp, extra)), { recursive: true }); fs.copyFileSync(src, path.join(tmp, extra)); } }
    const plan = planWriteBack(p, tmp, loadEdits(p));
    const written = [];
    for (const f of files) {
      const want = plan.files[f] ?? rawShow(wt, f);
      const at = path.join(wt, f);
      if (!fs.existsSync(at) || fs.readFileSync(at, 'utf8') !== want) { fs.writeFileSync(at, want); }
      if (plan.files[f] !== undefined) written.push(f);
    }
    return { files: written, conflicts: plan.conflicts };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

const servers = {};
export function serve(p) {
  const s = SERVE[p];
  if (!s || servers[p]) return;
  const wt = benchRoot(p);
  for (const [link, target] of Object.entries(s.deps || {})) {
    const at = path.join(wt, link);
    if (!fs.existsSync(at)) fs.symlinkSync(path.join(ROOTS_MAIN[p], target), at);
  }
  // static products: a no-cache server, so a reload after an edit always shows the new file
  const procs = s.procs ? s.procs(wt) : [['python3', ['-I', path.join(path.dirname(new URL(import.meta.url).pathname), 'nocache.py'), String(s.port), path.join(wt, s.dir), ...Object.entries(s.mounts || {}).map(([pre, d]) => `${pre}=${path.join(wt, d)}`)], {}]];
  fs.mkdirSync(path.join(HOME, 'logs'), { recursive: true });
  health[p] = { exited: [] };
  servers[p] = procs.map(([cmd, args, opts]) => {
    const log = fs.openSync(path.join(HOME, 'logs', `${p}-${path.basename(cmd)}.log`), 'w');
    const c = spawn(cmd, args, { stdio: ['ignore', log, log], ...opts });
    c.on('exit', code => { health[p].exited.push(`${path.basename(cmd)} exited ${code} (log: .gw-bench/logs/${p}-${path.basename(cmd)}.log)`); });
    return c;
  });
}

// every port a product's surface takes: its own, and any --port its helper processes are given
export const portsOf = p => { const s = SERVE[p]; const extra = (s.procs ? s.procs(benchRoot(p)) : []).flatMap(([, a]) => { const i = a.indexOf('--port'); return i >= 0 ? [+a[i + 1]] : []; }); return [...new Set([s.port, ...extra])]; };
// free = nothing listens there. Checked before serving, because a port another process already holds answers the
// health check too, and the bench would show that process's pages as ours (a 404 on 8877, 2026-12-18).
export const portFree = port => new Promise(done => { const srv = net.createServer(); srv.once('error', () => done(false)); srv.once('listening', () => srv.close(() => done(true))); srv.listen(port, '127.0.0.1'); });

// up only when the port answers and nothing has exited
const health = {};
export async function status(p) {
  const s = SERVE[p];
  if (!servers[p]) return { up: false, why: 'not started' };
  if (health[p].exited.length) return { up: false, why: health[p].exited.join('; ') };
  // a TCP connect, not fetch: an unread fetch body left in flight crashed the bench inside undici
  const ok = await new Promise(done => { const c = net.connect(s.port, '127.0.0.1'); c.setTimeout(2000); c.on('connect', () => { c.destroy(); done(true); }); c.on('error', () => done(false)); c.on('timeout', () => { c.destroy(); done(false); }); });
  return ok ? { up: true } : { up: false, why: `port ${s.port} not answering` };
}
export const stopAll = () => { for (const list of Object.values(servers)) for (const c of list) c.kill(); };
