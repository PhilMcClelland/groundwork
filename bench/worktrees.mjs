// Bench worktrees: each product runs from its own git worktree on a fresh branch (gw/bench), and bench edits are
// written into it by planWriteBack, the same code a real write-back uses. The product's own server (static here; Vite
// with HMR for Snowlands and Bookshelf once their fixtures exist) shows exactly what write-back would produce.
// Nothing here commits. Worktrees live outside the product repos, in ~/Documents/Code/.gw-bench/<product>.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawn } from 'node:child_process';
import { ROOTS } from '../adapters/products.mjs';
import { planWriteBack, loadEdits } from '../lib/edits.mjs';

const HOME = path.join(os.homedir(), 'Documents/Code/.gw-bench');
const ROOTS_MAIN = { ...ROOTS };   // the main checkouts, before the bench points ROOTS at its worktrees
const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8' }).trim();

// how each product serves itself, and which pages the Surfaces view shows. Ports are scratch ports, never a product's own.
export const SERVE = {
  portfolio: { port: 8871, dir: 'portfolio-v3-local', mounts: { '/play/': 'play' }, pages: [['Landing', '/index.html'], ['Writing', '/writing/']] },
  crittable: { port: 8874, dir: '.', pages: [['Docs page', '/index.html'], ['Sample', '/sample/']] },
  // Vite with HMR against the repo's own UI stub backend (scripts/ui-stub-backend.py: made-up data, nothing saved, never
  // the real backend, which scrapes stores). node_modules is linked from the main checkout.
  snowlands: {
    port: 8872, deps: { 'frontend-react/node_modules': 'frontend-react/node_modules' },
    procs: wt => [
      ['python3', ['-I', path.join(wt, 'scripts/ui-stub-backend.py'), '--port', '8875'], { cwd: wt }],
      vite(wt, 'frontend-react', 8872, { SNOWLANDS_API_TARGET: 'http://127.0.0.1:8875' }, ROOTS_MAIN.snowlands),
    ],
    pages: [['Wishlist', '/'], ['Bargains', '/bargains'], ['Collection', '/collection'], ['Orders', '/orders']],
  },
  // Vite + HMR against groundwork's own stub (fixtures/bookshelf-stub.mjs), never the real server, which starts scrapers
  bookshelf: {
    port: 8873, deps: { 'bookshelf/frontend/node_modules': 'bookshelf/frontend/node_modules' },
    procs: wt => [
      [process.execPath, [path.join(path.dirname(path.dirname(new URL(import.meta.url).pathname)), 'fixtures/bookshelf-stub.mjs'), '--port', '8876'], {}],
      vite(wt, 'bookshelf/frontend', 8873, { API_TARGET: 'http://127.0.0.1:8876' }, ROOTS_MAIN.bookshelf),
    ],
    pages: [['Library', '/'], ['Book', '/book/3'], ['Reading log', '/log'], ['Tags', '/tags']],
  },
};

export const benchRoot = p => path.join(HOME, p);

// the product's own Vite config, through a wrapper that only allows serving the linked node_modules
function vite(wt, app, port, env, main) {
  const dir = path.join(wt, app);
  const config = fs.readdirSync(dir).find(f => /^vite\.config\.(m?[jt]s)$/.test(f));
  // a TypeScript config can't be imported by the wrapper; those products run their config as is
  const wrap = /\.m?js$/.test(config) ? ['--config', path.join(path.dirname(new URL(import.meta.url).pathname), 'vite-wrap.config.mjs')] : [];
  return [path.join(dir, 'node_modules/.bin/vite'), [...wrap, '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    { cwd: dir, env: { ...process.env, ...env, GW_VITE_CONFIG: path.join(dir, config), GW_FS_ALLOW: path.join(main, app, 'node_modules') } }];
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
  const plan = planWriteBack(p, wt, loadEdits(p));
  const touched = new Set([...dirty, ...Object.keys(plan.files)]);
  for (const f of touched) if (git(wt, 'ls-files', '--', f)) git(wt, 'checkout', '--', f);
  // re-plan against the restored files, so `from` is checked against the branch, not a half-written file
  const fresh = planWriteBack(p, wt, loadEdits(p));
  for (const [f, text] of Object.entries(fresh.files)) fs.writeFileSync(path.join(wt, f), text);
  return { files: Object.keys(fresh.files), conflicts: fresh.conflicts };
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
  servers[p] = procs.map(([cmd, args, opts]) => {
    const c = spawn(cmd, args, { stdio: 'ignore', ...opts });
    c.on('exit', code => { if (code) console.log(`${p}: ${path.basename(cmd)} exited ${code}`); });
    return c;
  });
}
export const stopAll = () => { for (const list of Object.values(servers)) for (const c of list) c.kill(); };
