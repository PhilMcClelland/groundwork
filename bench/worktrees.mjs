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
const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8' }).trim();

// how each product serves itself, and which pages the Surfaces view shows. Ports are scratch ports, never a product's own.
export const SERVE = {
  portfolio: { port: 8871, dir: 'portfolio-v3-local', mounts: { '/play/': 'play' }, pages: [['Landing', '/index.html'], ['Writing', '/writing/']] },
  crittable: { port: 8874, dir: '.', pages: [['Docs page', '/index.html'], ['Sample', '/sample/']] },
};

export const benchRoot = p => path.join(HOME, p);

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
  const dir = path.join(benchRoot(p), s.dir);
  // no-cache so a reload after an edit always shows the new file
  servers[p] = spawn('python3', ['-I', path.join(path.dirname(new URL(import.meta.url).pathname), 'nocache.py'), String(s.port), dir, ...Object.entries(s.mounts || {}).map(([pre, d]) => `${pre}=${path.join(benchRoot(p), d)}`)], { stdio: 'ignore' });
  servers[p].on('exit', () => { delete servers[p]; });
}
export const stopAll = () => { for (const c of Object.values(servers)) c.kill(); };
