// Smoke test for write-back planning: a real edit lands at one place; a stale `from` is refused. Writes nothing.
import fs from 'node:fs';
import path from 'node:path';
import { planWriteBack } from '../lib/edits.mjs';
import { ROOTS } from '../adapters/products.mjs';
const diffs = (p, files) => Object.entries(files).map(([f, t]) => { const o = fs.readFileSync(path.join(ROOTS[p], f), 'utf8'); let i = 0; while (o[i] === t[i]) i++; return `${f} @${i}: ${JSON.stringify(o.slice(i - 20, i + 12))} → ${JSON.stringify(t.slice(i - 20, i + 12))}`; });
const real = JSON.parse(fs.readFileSync('tokens/snowlands.tokens.json', 'utf8')).mantine['mantine-dark-7'].$extensions['dev.groundwork'].css;
const a = planWriteBack('snowlands', undefined, { 'mantine.mantine-dark-7': { from: real, to: '#0b0b0e' } });
console.log('edit:', a.conflicts, diffs('snowlands', a.files));
const b = planWriteBack('snowlands', undefined, { 'mantine.mantine-dark-7': { from: '#123456', to: '#0b0b0e' } });
console.log('stale:', b.conflicts, Object.keys(b.files));
const c = planWriteBack('portfolio', undefined, { 'base.a-mut': { from: JSON.parse(fs.readFileSync('tokens/portfolio.tokens.json','utf8')).base['a-mut'].$extensions['dev.groundwork'].css, to: '.7' } });
console.log('portfolio:', c.conflicts, diffs('portfolio', c.files));
