// No capture of a locked portfolio page (Flow, App Platform, the Dev Dashboard tour) is ever
// tracked here. Why: this repo is going public, and locked case material is for Phil only
// (DECISIONS 2026-12-21). Probe and bench images write to out/ (ignored); copying one into
// docs/ is the step this test guards. Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const GW = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const MEDIA = /\.(png|jpe?g|webp|gif|avif|mp4|webm|mov)$/i;
const LOCKED = /(case-page|flow|app-platform|dd-tour|dev-dash|pitch)/i;
test('no tracked capture of a locked page', () => {
  const files = execFileSync('git', ['ls-files'], { cwd: GW, encoding: 'utf8' }).split('\n');
  const bad = files.filter(f => MEDIA.test(f) && LOCKED.test(path.basename(f)));
  assert.deepEqual(bad, [], 'captures of locked pages must stay in out/, never committed');
});
