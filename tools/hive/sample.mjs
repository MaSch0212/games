// A sample of Hive levels for judging the generator (docs/hive-generator.md): every tier, several sizes and feature
// mixes, and one level teaching each feature. Runs at below-normal priority.
//
//   node tools/hive/sample.mjs <out dir> [--seed 1] [--png] [--set patch] [--tiling hex|oct|blocks]
//
// Sizes are hexagon boards; another tiling takes the board standing in for each (sizes.js), and its levels get no html
// or png (show.mjs draws hexagons: play them on the dev Try page).
//
// Writes <out>/levels.json, <out>/stats.md (per level: time, tier, solver steps, clue counts) and, per level,
// <out>/<n>.html (the start and the solution with the solver's steps) and with --png <out>/<n>.png (headless Edge or
// Chrome: EDGE=<path> picks one).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { rate } from '../../web/src/hive/core/classify.js';
import { generate, limitsFor, needed, uncovered, unused } from '../../web/src/hive/core/generator.js';
import { sizeFor } from '../../web/src/hive/core/sizes.js';
import { solve } from '../../web/src/hive/core/solver.js';
import { RADIUS, TOGETHER, APART, HIDDEN, clueValue, parse } from '../../web/src/hive/core/rules.js';

try { os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* not allowed: run as is */ }

const args = process.argv.slice(2);
const out = path.resolve(args[0] ?? 'hive-sample');
const seed0 = args.includes('--seed') ? +args[args.indexOf('--seed') + 1] : 1;
const png = args.includes('--png');
const tiling = args.includes('--tiling') ? args[args.indexOf('--tiling') + 1] : 'hex';
mkdirSync(out, { recursive: true });

const ALL = ['count', 'together', 'apart', 'hidden', 'radius', 'line', 'lineRun', 'hole'];
export const SAMPLE = [
  [1, 7, 5, ['count']], [1, 10, 7, ['count', 'line']], [1, 12, 8, ['count', 'radius']],
  [2, 10, 7, ['count', 'radius']], [2, 12, 8, ['count', 'together']], [2, 14, 9, ['count', 'line', 'hole']],
  [3, 12, 8, ['count', 'apart', 'hidden']], [3, 14, 9, ['count', 'line', 'lineRun']], [3, 16, 10, ALL],
  [4, 18, 10, ALL], [4, 22, 12, ['count', 'line', 'radius']], [4, 33, 17, ALL],
  [5, 14, 9, ALL], [5, 22, 12, ALL], [5, 33, 17, ALL], [5, 33, 17, ['count', 'line', 'together', 'apart']],
  // levels that teach one feature (generate's `teach`)
  [1, 8, 6, ['count', 'together'], 'together'], [1, 8, 6, ['count', 'apart'], 'apart'], [2, 8, 6, ['count', 'hidden'], 'hidden'], [1, 8, 6, ['count', 'radius'], 'radius'],
  [1, 8, 6, ['count', 'line'], 'line'], [2, 9, 7, ['count', 'line', 'lineRun'], 'lineRun'], [2, 9, 7, ['count', 'line', 'hole'], 'hole'],
];

// --set patch: levels with patches (docs/hive-generator.md, Patches): two lessons, then every tier, sizes and mixes
const ALLP = [...ALL, 'patch'];
const PATCH = [
  [1, 8, 6, ['count', 'patch'], 'patch'], [1, 9, 7, ['count', 'patch'], 'patch'],
  [1, 10, 7, ['count', 'patch']], [2, 12, 8, ['count', 'patch']], [2, 14, 9, ['count', 'line', 'patch']], [2, 10, 7, ALLP],
  [3, 14, 9, ['count', 'radius', 'patch']], [3, 16, 10, ALLP], [3, 18, 10, ['count', 'together', 'apart', 'patch']],
  [4, 18, 10, ALLP], [4, 22, 12, ['count', 'line', 'hidden', 'patch']], [4, 33, 17, ALLP],
  [5, 22, 12, ALLP], [5, 26, 14, ['count', 'patch']], [5, 33, 17, ALLP], [5, 33, 17, ['count', 'line', 'radius', 'patch']],
];
const LIST = args.includes('--set') && args[args.indexOf('--set') + 1] === 'patch' ? PATCH : SAMPLE;
const browser = process.env.EDGE ?? ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/chromium'].find(existsSync);
const levels = [];
let md = '| # | asked | size | features | time | tier | score | peak | steps 1/2/3 (nested) | lead % | stretch % | uncovered | unused | cells | box fill % | honey % | open % | lines | radius | {} - | ? % of empty | zeros % | patches (cells) |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n';
LIST.forEach(([tier, hw, hh, features, teach], i) => {
  const { w, h } = sizeFor(tiling, hw, hh);
  const t0 = performance.now();
  const g = generate({ w, h, tier, features, seed: seed0 * 1000 + i, teach, tiling });
  const ms = performance.now() - t0;
  if (!g) { md += `| ${i + 1} | ${tier} | ${w}×${h} | ${features.join(' ')} | ${(ms / 1000).toFixed(1)} s | none | | | | | | | | | | | | | | | | |\n`; return; }
  const level = { ...g.level, id: `sample-${i + 1}` };
  levels.push(level);
  const b = parse(level), r = rate(b);
  let honey = 0, open = 0, radius = 0, run = 0, hidden = 0, zeros = 0, empties = 0;
  for (let c = 0; c < b.n; c++) {
    honey += b.honey[c]; open += b.open[c];
    if (b.mark[c] === RADIUS) radius++;
    if (b.mark[c] === TOGETHER || b.mark[c] === APART) run++;
    if (b.mark[c] === HIDDEN) hidden++;
    if (!b.honey[c]) { empties++; if (clueValue(b, { kind: 'cell', cell: c }) === 0) zeros++; }
  }
  run += b.lines.filter((l) => l.mod === TOGETHER || l.mod === APART).length;
  md += `| ${i + 1} | ${tier} | ${w}×${h} | ${features.join(' ')}${teach ? ` (teach ${teach}: ${needed(b, teach, limitsFor(tier, b.n)) ? 'needed' : 'NOT needed'})` : ''} | ${(ms / 1000).toFixed(1)} s | ${r.tier} | ${r.score} | ${r.peak} | ${r.stats.l1}/${r.stats.l2}/${r.stats.l3} (${r.stats.l3d2}) | ${Math.round(r.stats.lead * 100)} | ${Math.round(r.stats.stretch * 100)} | ${uncovered(b)} | ${unused(b, new Set(features), solve(b)).join(' ') || '-'} | ${b.n} | ${boxFill(b)} | ${Math.round((100 * honey) / b.n)} | ${Math.round((100 * open) / b.n)} | ${b.lines.length} | ${radius} | ${run} | ${Math.round((100 * hidden) / Math.max(1, empties))} | ${Math.round((100 * zeros) / Math.max(1, empties))} | ${b.patches.length ? `${b.patches.length} (${b.patches.map((p) => p.cells.length).join(', ')})` : '-'} |\n`;
  const file = path.join(out, `${i + 1}.json`);
  writeFileSync(file, JSON.stringify(level));
  const html = path.join(out, `${i + 1}.html`);
  if (tiling === 'hex') execFileSync(process.execPath, [path.join(import.meta.dirname, 'show.mjs'), file, '--solution', '--out', html]);
  if (png && browser && tiling === 'hex') {
    const width = Math.round((w * 1.5 + 4) * 20 * 2 + 60), height = Math.round((h + 3) * 35 + 90);
    execFileSync(browser, ['--headless', '--disable-gpu', `--user-data-dir=${path.join(os.tmpdir(), 'hive-sample-browser')}`, `--screenshot=${path.join(out, `${i + 1}.png`)}`, `--window-size=${width},${height}`, 'file:///' + html.replace(/\\/g, '/')], { stdio: 'ignore' });
  }
  process.stdout.write(`${i + 1} `);
});
writeFileSync(path.join(out, 'levels.json'), JSON.stringify(levels, null, 1));
writeFileSync(path.join(out, 'stats.md'), md);
console.log(`\n${levels.length} levels -> ${out}`);

/** The share of the comb's bounding box that is cells (as measured on other generators). */
function boxFill(b) {
  const xs = b.pos.map((p) => p[0]), ys = b.pos.map((p) => p[1]);
  return Math.round((100 * b.n) / ((Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1)));
}
