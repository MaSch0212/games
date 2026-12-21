// Whether the generator reaches Hard and Expert when those tiers are bound like hexcells.net's (the solver's `local`
// option, no trials). An experiment, not a mode of the generator: it copies web/src/hive/core (and the Crates core it
// imports) to a temporary folder, binds tiers 3 and 4 there and makes 48 levels with the copy and 48 with the real
// generator. docs/hive-generator.md, "Local limit".
//
//   node tools/hive/local-probe.mjs [--time 30000]
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const at = process.argv.indexOf('--time');
const timeMs = at > 0 ? Number(process.argv[at + 1]) : 30000;

const tmp = mkdtempSync(path.join(os.tmpdir(), 'hive-local-'));
cpSync(path.join(root, 'web/src/hive/core'), path.join(tmp, 'web/src/hive/core'), { recursive: true });
cpSync(path.join(root, 'web/src/crates/core'), path.join(tmp, 'web/src/crates/core'), { recursive: true });
const core = path.join(tmp, 'web/src/hive/core');
const patch = (file, from, to) => {
  const f = path.join(core, file), s = readFileSync(f, 'utf8');
  if (!s.includes(from)) throw new Error(`${file}: "${from}" not found`);
  writeFileSync(f, s.replace(from, to));
};
patch('generator.js', '  if (tier <= 4) return { maxLevel: 3, maxDepth: 1 };',
  '  if (tier === 3) return { maxLevel: 3, maxDepth: 1, local: { clues: 3, cells: 14, totalAt: 16 } };\n' +
  '  if (tier === 4) return { maxLevel: 3, maxDepth: 1, local: { clues: 3, cells: 20, totalAt: 24 } };');
// every solve of a Hard or Expert level is bound too (the rating's and the checks' own solves)
patch('generator.js', '  const rng = makeRng(seed);',
  '  globalThis.__hiveLocal = tier === 3 || tier === 4 ? limitsFor(tier).local : null;\n  const rng = makeRng(seed);');
patch('solver.js', 'export function solve(board, opts = {}) {',
  'export function solve(board, opts = {}) {\n  if (globalThis.__hiveLocal && opts.local === undefined && opts.useTotal !== false) opts = { maxDepth: 1, ...opts, local: globalThis.__hiveLocal };');

const SIZES = [[10, 7], [14, 9], [18, 10], [22, 12]];
const FEATS = [['count'], ['count', 'together', 'apart', 'line'], ['count', 'together', 'apart', 'hidden', 'radius', 'line', 'lineRun', 'hole']];
const TIERS = ['', 'Easy', 'Medium', 'Hard', 'Expert', 'Master'];

async function run(dir) {
  const { generate } = await import(pathToFileURL(path.join(dir, 'generator.js')).href);
  const { solve } = await import(pathToFileURL(path.join(dir, 'solver.js')).href);
  const { parse } = await import(pathToFileURL(path.join(dir, 'rules.js')).href);
  const out = [];
  for (const tier of [3, 4]) for (const [w, h] of SIZES) for (let f = 0; f < FEATS.length; f++) for (const seed of [1, 2]) {
    const t0 = performance.now();
    const g = generate({ w, h, tier, features: FEATS[f], seed: seed * 7919 + f, timeMs });
    const ms = performance.now() - t0;
    if (!g) { out.push({ tier, w, h, f, fail: true, ms }); continue; }
    const steps = solve(parse(g.level)).steps;
    out.push({ tier, w, h, f, hit: g.off === 0, got: g.level.tier, score: g.rating.score, hard: g.rating.stats.hard, trials: steps.filter((s) => s.level === 3 && !s.group).length, groups: steps.filter((s) => s.group).length, ms });
  }
  globalThis.__hiveLocal = null;
  return out;
}

function report(name, d) {
  console.log(`== ${name}`);
  for (const tier of [3, 4]) {
    const x = d.filter((r) => r.tier === tier), ok = x.filter((r) => r.hit);
    const got = {};
    for (const r of x) { const k = r.fail ? 'none' : TIERS[r.got]; got[k] = (got[k] ?? 0) + 1; }
    const ms = x.map((r) => r.ms).sort((a, b) => a - b);
    const avg = (k, a) => (a.length ? (a.reduce((s, r) => s + r[k], 0) / a.length).toFixed(1) : '-');
    console.log(`${TIERS[tier]}: on its tier ${ok.length}/${x.length} | rated ${JSON.stringify(got)} | time median ${(ms[ms.length >> 1] / 1000).toFixed(1)} s, at most ${(ms.at(-1) / 1000).toFixed(1)} s` +
      ` | all: score ${avg('score', x)}, hard steps ${avg('hard', x)}, trials ${avg('trials', x)}, groups ${avg('groups', x)}`);
  }
}

report('now', await run(path.join(root, 'web/src/hive/core')));
report('bound like hexcells.net', await run(core));
