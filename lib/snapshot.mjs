// A committed snapshot of each product's token files: `git show <ref>:<file>` into a temp root. `gw` reads these by
// default, not the main checkouts' working copies, which other agents change without committing; numbers then come
// from a named commit. Returns { root, sha } and points ROOTS at the snapshot.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOTS, FILES } from '../adapters/products.mjs';

export function snapshot(product, ref = 'main') {
  const repo = ROOTS[product];
  const sha = execFileSync('git', ['-C', repo, 'rev-parse', '--short', ref], { encoding: 'utf8' }).trim();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `gw-${product}-${sha}-`));
  for (const rel of FILES[product]) {
    const text = execFileSync('git', ['-C', repo, 'show', `${sha}:${rel}`], { encoding: 'utf8', maxBuffer: 64 << 20 });
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
  ROOTS[product] = root;
  process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
  return { root, sha };
}
