// gw vendor: copy the components a product adopted (contract/adoption.json) into the product's own tree, with a
// manifest (version, the groundwork commit, a sha256 per file) and a standalone checker the product's gate runs
// (docs/plan.md, "Distribution: self-contained vendored copies"). No product build, CI, or doc needs this repo.
//   gw vendor <product> --root <checkout>          write <root>/<vendorDir>/ (refuses a main checkout: use a worktree)
//   gw vendor <product> --root <checkout> --audit  the vendored files match the groundwork commit in their manifest
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const GW = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const git = (...a) => execFileSync('git', ['-C', GW, ...a], { encoding: 'utf8' }).trim();

// what each component needs, beside the core (always)
const FILES = {
  core: ['src/core.js'],
  'gw-dialog': ['src/dialog.js', 'src/dialog.css', 'docs/components/dialog.md'],
  'gw-tooltip': ['src/tooltip.js', 'src/tooltip.css', 'docs/components/tooltip.md'],
  'gw-menu': ['src/menu.js', 'src/menu.css', 'docs/components/menu.md'],
  'gw-toast-region': ['src/toast.js', 'src/toast.css', 'docs/components/toast.md'],
  'gw-popover': ['src/popover.js', 'src/popover.css', 'docs/components/popover.md'],
  'gw-select': ['src/select.css', 'docs/components/select.md'],   // CSS only: the native <select> needs no element
  'gw-combobox': ['src/combobox.js', 'src/combobox.css', 'docs/components/combobox.md'],
  'gw-choice': ['src/choice.css', 'docs/components/choice.md'],   // CSS only: checkbox, switch, radio, segmented control
  'gw-textfield': ['src/textfield.css', 'docs/components/textfield.md'],   // CSS only: text, search, and multi-line fields
  'gw-ledger': ['src/ledger.css', 'src/ledger.js', 'docs/components/ledger.md', 'types/ledger.d.ts'],   // CSS parts + a framework-free controller (no element)
  'gw-indexrow': ['src/indexrow.css', 'docs/components/indexrow.md'],   // CSS only: the ruled list (no element, no controller)
  types: ['types/gw-elements.d.ts', 'types/react.d.ts', 'types/svelte.d.ts'],
};
// a component's own .d.ts (types/ledger.d.ts) lands beside its module (ledger.js), where TypeScript finds it for an
// import of './vendor/groundwork/ledger.js'; the element typings stay in types/
const dest = f => f.startsWith('src/') ? f.slice(4) : f.startsWith('docs/components/') ? 'docs/' + path.basename(f) : f.startsWith('types/') && !FILES.types.includes(f) ? path.basename(f) : f;

const CHECKER = `#!/usr/bin/env node
// Groundwork vendored-copy checker (written by gw vendor; no dependencies). Fails when any file here differs from
// manifest.json, or a file is here that the manifest doesn't list. The product's gate runs it:
//   node <vendorDir>/check.mjs
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
const bad = [];
for (const [f, h] of Object.entries(m.files)) { const p = path.join(dir, f); if (!fs.existsSync(p)) { bad.push(\`missing: \${f}\`); continue; } const s = crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'); if (s !== h) bad.push(\`changed: \${f} (sha256 \${s.slice(0, 12)}, manifest \${h.slice(0, 12)})\`); }
(function walk(d, rel) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = rel + e.name; if (e.isDirectory()) walk(path.join(d, e.name), r + '/'); else if (!['manifest.json', 'check.mjs'].includes(r) && !(r in m.files)) bad.push(\`not in the manifest: \${r}\`); } })(dir, '');
if (bad.length) { console.error(\`groundwork vendor check: \${bad.length} problem(s) in \${path.relative(process.cwd(), dir) || '.'} (vendored files are never edited here; change Groundwork and run gw vendor)\\n  \` + bad.join('\\n  ')); process.exit(1); }
console.log(\`groundwork vendor check: \${Object.keys(m.files).length} files match groundwork \${m.version} (\${m.commit.slice(0, 8)})\`);
`;

export function main(argv) {
  const product = argv.find(a => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--root');
  const root = argv.includes('--root') ? path.resolve(argv[argv.indexOf('--root') + 1]) : null;
  const adoption = JSON.parse(fs.readFileSync(path.join(GW, 'contract', 'adoption.json'), 'utf8'));
  const a = adoption[product];
  if (!a || !a.vendorDir) { console.error(`gw vendor: no vendorDir for "${product}" in contract/adoption.json`); process.exit(1); }
  if (!root) { console.error('gw vendor: --root <checkout> is required (a worktree of the product, never its main checkout)'); process.exit(1); }
  const dir = path.join(root, a.vendorDir);
  if (argv.includes('--audit')) return audit(dir);
  // a main checkout has a .git directory; a worktree has a .git file (TRACKER: never commit in a main checkout)
  if (fs.existsSync(path.join(root, '.git')) && fs.statSync(path.join(root, '.git')).isDirectory() && !argv.includes('--allow-main')) { console.error(`gw vendor: ${root} is a main checkout; vendor into a worktree on a branch`); process.exit(1); }
  if (git('status', '--porcelain', '--', 'src', 'docs/components', 'types')) { console.error('gw vendor: src/, docs/components/ or types/ has uncommitted changes; commit them first so the manifest names a real commit'); process.exit(1); }
  const adopted = Object.entries(a.components).filter(([, c]) => c.status === 'adopted').map(([k]) => k);
  const files = [...FILES.core, ...adopted.flatMap(k => FILES[k] || []), ...(a.types ? FILES.types : [])];
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const m = { groundwork: 'https://github.com/PhilMcClelland/groundwork', version: (fs.readFileSync(path.join(GW, 'src/core.js'), 'utf8').match(/VERSION = '([^']+)'/) || [])[1], commit: git('rev-parse', 'HEAD'), components: adopted, files: {} };
  for (const f of files) { const b = fs.readFileSync(path.join(GW, f)); const d = dest(f); fs.mkdirSync(path.dirname(path.join(dir, d)), { recursive: true }); fs.writeFileSync(path.join(dir, d), b); m.files[d] = sha(b); }
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(m, null, 1) + '\n');
  fs.writeFileSync(path.join(dir, 'check.mjs'), CHECKER);
  console.log(`gw vendor ${product}: ${files.length} files + manifest.json + check.mjs → ${path.relative(root, dir)} (groundwork ${m.version}, ${m.commit.slice(0, 8)}; ${adopted.join(', ')})`);
}

function audit(dir) {
  const mf = path.join(dir, 'manifest.json');
  if (!fs.existsSync(mf)) { console.error(`gw vendor --audit: no manifest at ${mf}`); process.exit(1); }
  const m = JSON.parse(fs.readFileSync(mf, 'utf8')); const bad = [];
  try { git('cat-file', '-e', `${m.commit}^{commit}`); } catch { console.error(`gw vendor --audit: commit ${m.commit} is not in groundwork`); process.exit(1); }
  const src = Object.fromEntries(Object.entries(FILES).flat(2).filter(x => typeof x === 'string' && x.includes('/')).map(f => [dest(f), f]));
  for (const [d, h] of Object.entries(m.files)) {
    const f = src[d]; if (!f) { bad.push(`${d}: not a groundwork file`); continue; }
    let b; try { b = execFileSync('git', ['-C', GW, 'show', `${m.commit}:${f}`]); } catch { bad.push(`${d}: ${f} is not in ${m.commit.slice(0, 8)}`); continue; }
    if (sha(b) !== h) bad.push(`${d}: manifest sha256 differs from groundwork ${m.commit.slice(0, 8)}:${f}`);
    const here = fs.existsSync(path.join(dir, d)) ? sha(fs.readFileSync(path.join(dir, d))) : null;
    if (here !== h) bad.push(`${d}: the product's copy differs from its manifest`);
  }
  const tags = execFileSync('git', ['-C', GW, 'tag', '--points-at', m.commit], { encoding: 'utf8' }).trim();
  const behind = git('rev-list', '--count', `${m.commit}..HEAD`, '--', ...Object.values(src).filter(f => Object.keys(m.files).includes(dest(f))));
  if (bad.length) { console.error(`gw vendor --audit: ${bad.length} problem(s)\n  ${bad.join('\n  ')}`); process.exit(1); }
  console.log(`gw vendor --audit: ${Object.keys(m.files).length} files match groundwork ${m.version} at ${m.commit.slice(0, 8)}${tags ? ` (tag ${tags})` : ' (no release tag yet: Groundwork has none before its first cut)'}; ${behind === '0' ? 'up to date with HEAD' : `${behind} later groundwork commit(s) touch these files`}`);
}
