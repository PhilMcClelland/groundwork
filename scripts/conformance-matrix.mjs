// Builds docs/baseline/matrix.json and the generated part of docs/baseline/matrix.md from out/conformance/<product>.json.
// Everything above the GENERATED marker in matrix.md is hand-written (the summary) and kept as it is.
// Aggregation: per product and outcome, worst of all instances measured (any fail → fail; else any pass → pass;
// else n/a). Gate B fixture rows are kept out of Snowlands' baseline and shown in their own table.
import fs from 'node:fs';
import path from 'node:path';

const MARK = '<!-- GENERATED: node scripts/conformance.mjs --matrix; edit above this line only -->';
const FAMILY = { IE: 'Interactive element', HT: 'Hover target', DLG: 'Dialog and Sheet', POP: 'Popover and Menu', TL: 'Top layer', FB: 'Toast region', IC: 'Inline confirm' };
const esc = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function writeMatrix({ GW, OUT, IDS, ORDER, DECLARED }) {
  const runs = {};
  for (const p of ORDER) { const f = path.join(OUT, `${p}.json`); if (fs.existsSync(f)) runs[p] = JSON.parse(fs.readFileSync(f, 'utf8')); }
  // declared n/a entries missing from a run (added after it was made)
  for (const p of Object.keys(runs)) for (const [component, instance, ids, note] of DECLARED?.[p] || []) for (const id of ids) if (!runs[p].rows.some(r => r.instance === instance && r.outcome === id)) runs[p].rows.push({ product: p, component, instance, outcome: id, result: 'n/a', note, where: '' });
  const isGateB = r => r.instance.startsWith('Gate B fixture');
  const cell = (p, id) => {
    const rs = (runs[p]?.rows || []).filter(r => r.outcome === id && !isGateB(r));
    const n = k => rs.filter(r => r.result === k).length;
    if (!rs.length) return { result: 'not run', fail: 0, pass: 0, na: 0 };
    return { result: n('fail') ? 'fail' : n('pass') ? 'pass' : 'n/a', fail: n('fail'), pass: n('pass'), na: n('n/a') };
  };
  const agg = {};
  for (const id of Object.keys(IDS)) { agg[id] = {}; for (const p of ORDER) agg[id][p] = cell(p, id); }
  const dir = path.join(GW, 'docs', 'baseline'); fs.mkdirSync(dir, { recursive: true });
  const json = { generated: new Date().toISOString(), aggregation: 'worst of instances: any fail → fail, else any pass → pass, else n/a', outcomes: IDS, runs: Object.fromEntries(Object.entries(runs).map(([p, r]) => [p, { when: r.when, secs: r.secs, errors: r.errors }])), matrix: agg, rows: ORDER.flatMap(p => runs[p]?.rows || []) };
  fs.writeFileSync(path.join(dir, 'matrix.json'), JSON.stringify(json, null, 1) + '\n');

  const L = [MARK, '', '## Matrix', '', `Generated ${json.generated.slice(0, 16).replace('T', ' ')} UTC from runs at ${Object.entries(runs).map(([p, r]) => `${p} ${r.when.slice(11, 16)}`).join(', ')}. A cell is the worst result over every instance measured (any fail is a fail); the counts are fail/pass/n/a instances. Per-instance rows, with notes and source locations, are below and in \`matrix.json\`.`, ''];
  L.push(`| Outcome | ${ORDER.join(' | ')} |`, `|---|${ORDER.map(() => '---').join('|')}|`);
  let fam = '';
  for (const [id, { title }] of Object.entries(IDS)) {
    const f = id.split('-')[0];
    if (f !== fam) { fam = f; L.push(`| **${FAMILY[f] || f}** | ${ORDER.map(() => '').join(' | ')} |`); }
    L.push(`| ${id} ${esc(title)} | ${ORDER.map(p => { const c = agg[id][p]; return c.result === 'fail' ? `**fail** ${c.fail}/${c.pass}/${c.na}` : c.result === 'pass' ? `pass ${c.fail}/${c.pass}/${c.na}` : c.result; }).join(' | ')} |`);
  }
  const totals = p => { const r = (runs[p]?.rows || []).filter(x => !isGateB(x)); return `${r.filter(x => x.result === 'fail').length} fail, ${r.filter(x => x.result === 'pass').length} pass, ${r.filter(x => x.result === 'n/a').length} n/a`; };
  L.push('', `Instance results: ${ORDER.map(p => `${p} ${totals(p)}`).join('; ')}.`, '');
  const gb = (runs.snowlands?.rows || []).filter(isGateB);
  if (gb.length) {
    L.push('## Gate B fixture (Snowlands page, injected)', '', '| Arm | Outcome | Result | Observed |', '|---|---|---|---|');
    for (const r of gb) L.push(`| ${esc(r.instance.replace('Gate B fixture, ', ''))} | ${r.outcome} | ${r.result === 'fail' ? '**fail**' : r.result} | ${esc(r.note)} |`);
    L.push('');
  }
  for (const p of ORDER) {
    const rs = (runs[p]?.rows || []).filter(r => !isGateB(r)); if (!rs.length) continue;
    L.push(`## ${p}: per instance`, '', '| Component | Instance | Outcome | Result | Observed | Source |', '|---|---|---|---|---|---|');
    for (const r of rs) L.push(`| ${r.component} | ${esc(r.instance)} | ${r.outcome} | ${r.result === 'fail' ? '**fail**' : r.result} | ${esc(r.note)} | ${esc(r.where)} |`);
    if (runs[p].errors?.length) L.push('', `Run errors: ${runs[p].errors.map(esc).join('; ')}`);
    L.push('');
  }
  const md = path.join(dir, 'matrix.md');
  const head = fs.existsSync(md) ? fs.readFileSync(md, 'utf8').split(MARK)[0] : '# Phase 1 baseline: conformance matrix\n\n(summary to write)\n\n';
  fs.writeFileSync(md, head + L.join('\n') + '\n');
  console.log(`wrote ${path.relative(GW, md)} and matrix.json`);
}
