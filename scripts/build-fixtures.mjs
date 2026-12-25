// Builds the React 19 and Svelte 5 fixture harnesses into out/fixtures/ (gitignored). This is test scaffolding, not
// Groundwork: D3 (no build step) governs what ships, and the gw modules stay external here (imported as /src/*.js),
// so the pages run the real, unbuilt files. Uses the esbuild, React, and Svelte the products already have installed
// (read only); nothing is installed.
//   node scripts/build-fixtures.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const GW = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const CODE = path.dirname(GW);
const SL = process.env.GW_REACT_MODULES || path.join(CODE, 'snowlands/frontend-react/node_modules');
const BS = process.env.GW_SVELTE_MODULES || path.join(CODE, 'bookshelf/bookshelf/frontend/node_modules');
const req = createRequire(path.join(SL, 'x.js'));
const esbuild = req('esbuild');
const OUT = path.join(GW, 'out', 'fixtures'); fs.mkdirSync(OUT, { recursive: true });
const FX = path.join(GW, 'fixtures', 'components');
const external = ['/src/*'];
await esbuild.build({ entryPoints: [path.join(FX, 'react-app.jsx')], bundle: true, format: 'esm', jsx: 'automatic', outfile: path.join(OUT, 'react.js'), nodePaths: [SL], external, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'warning' });
const { compile, compileModule } = await import(path.join(BS, 'svelte/src/compiler/index.js'));
const svelte = { name: 'svelte', setup(b) { b.onLoad({ filter: /\.svelte$/ }, a => ({ contents: compile(fs.readFileSync(a.path, 'utf8'), { filename: a.path, generate: 'client', dev: false }).js.code, loader: 'js' })); b.onLoad({ filter: /\.svelte\.js$/ }, a => ({ contents: compileModule(fs.readFileSync(a.path, 'utf8'), { filename: a.path, generate: 'client', dev: false }).js.code, loader: 'js' })); } };
await esbuild.build({ entryPoints: [path.join(FX, 'svelte-main.js')], bundle: true, format: 'esm', outfile: path.join(OUT, 'svelte.js'), nodePaths: [BS], external, conditions: ['svelte', 'browser'], mainFields: ['svelte', 'browser', 'module', 'main'], plugins: [svelte], logLevel: 'warning' });
// the Ledger's virtualised fixtures (fixtures/ledger/): TanStack Virtual from Snowlands' install (react-virtual for React,
// the framework-free virtual-core for Svelte)
const LX = path.join(GW, 'fixtures', 'ledger');
await esbuild.build({ entryPoints: [path.join(LX, 'virtual-react.jsx')], bundle: true, format: 'esm', jsx: 'automatic', outfile: path.join(OUT, 'ledger-react.js'), nodePaths: [SL], external, define: { 'process.env.NODE_ENV': '"development"' }, logLevel: 'warning' });
await esbuild.build({ entryPoints: [path.join(LX, 'virtual-svelte-main.js')], bundle: true, format: 'esm', outfile: path.join(OUT, 'ledger-svelte.js'), nodePaths: [BS, SL], external, conditions: ['svelte', 'browser'], mainFields: ['svelte', 'browser', 'module', 'main'], plugins: [svelte], logLevel: 'warning' });
const v = p => JSON.parse(fs.readFileSync(path.join(p, 'package.json'), 'utf8')).version;
console.log(`built out/fixtures/react.js, ledger-react.js (react ${v(path.join(SL, 'react'))}, @tanstack/react-virtual ${v(path.join(SL, '@tanstack/react-virtual'))}) and svelte.js, ledger-svelte.js (svelte ${v(path.join(BS, 'svelte'))}, @tanstack/virtual-core ${v(path.join(SL, '@tanstack/virtual-core'))})`);
