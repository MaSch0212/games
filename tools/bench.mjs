// Benchmark for the Sokoban core (fast.js and what is built on it): solving, classifying, stuck checks and generating,
// on a fixed workload, so two versions of the code can be compared. Prints the time per section (median, min and max
// over the runs) and a fingerprint of every result: a speed-up must leave the fingerprint unchanged.
//   node tools/bench.mjs [--runs 3] [--only solve,classify,stuck,generate] [--quick] [--levels other-levels.json]
//   (--levels: a copy of an older levels.json, to time two versions of the code on the same levels)
//   solve     solve() for par on every shipped level (what build-levels and verify do), hardest ones listed separately
//   classify  measure() on every shipped level (the push graph and its analysis)
//   stuck     "can this still be solved?" searches that run dry: dead positions next to the solutions of the hard levels
//   propose   the generator's push graphs: rooms (layout) and the goals proposed for them (proposeGoals)
//   generate  endless generation (generateLevel) with fixed seeds and a fixed number of tries instead of a time budget
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseLevel, step, stateKey } from '../web/src/sokoban/core/engine.js';
import { search } from '../web/src/sokoban/core/solver.js';
import { solve, measure } from '../web/src/sokoban/core/analyze.js';
import { Search } from '../web/src/sokoban/core/fast.js';
import { makeRng, layout, proposeGoals } from '../web/src/sokoban/core/generator.js';
import { configFor, generateLevel, WANT, SIZE_CFG } from '../web/src/sokoban/core/endless-gen.js';

const argv = process.argv;
const arg = (name, def) => { const i = argv.indexOf('--' + name); return i > 0 ? argv[i + 1] : def; };
const quick = argv.includes('--quick');
const runs = Number(arg('runs', quick ? 1 : 3));
const only = arg('only', 'solve,classify,stuck,propose,generate').split(',');

const { levels } = JSON.parse(readFileSync(arg('levels') ?? new URL('../server/internal/catalog/data/levels.json', import.meta.url), 'utf8'));
const shipped = levels.map((l) => ({ id: l.id, L: parseLevel(l.rows) }));
// the slowest shipped levels to solve and measure (large Master/Expert levels with doors, holes, colours), by id so
// that levels added to the campaign do not change the workload
const HARD = [
  '602a9200-2267-4700-9f1b-e323c8225f8c', 'e83ed644-dc53-4884-b7bf-54e233b1fa21', '120d96b2-9f42-4b7c-9cfc-ebf2f9ad36d0',
  'aa5705cc-c7d6-4879-8133-7fe032382cc5', '16a0c997-d467-4b6e-bf6d-b01bc9dfbaae', '49dbc9d7-cf02-4b47-9164-419a71614bff',
  '766c0d1c-f02c-4148-9931-15cb76c49972', '87ee159a-141a-4f60-af69-5198b8f69fcf', '816545ae-7ad8-4895-83dd-45295e4ac08d',
  '91a4a68c-72b2-4516-84ef-2d3bddccfa3a',
].map((id) => shipped.find((l) => l.id === id));

// Dead positions: the children of positions along the solution of a hard level that lose it, but take a real search to
// prove so (more than the 2500 positions the game tries on the main thread). Derived once, outside the timing.
function deadPositions() {
  const out = [], seen = new Set();
  for (const { L } of HARD) {
    const r = search(L, L.start, { mode: 'pushes', maxStates: 2000000 });
    let S = L.start;
    const states = [S];
    for (const di of r.path) { const s = step(L, S, di); S = s.state; if (s.ev.push) states.push(S); }
    for (let k = 0; k < states.length - 1; k++) {
      const P = new Search(L, states[k], { exact: true });
      P.load(P.root);
      const np = P.walk(states[k].p);
      for (let j = 0; j < np; j++) {
        const id = P.tryPush(P.pushQ[j], P.pushD[j], P.pushN[j]);
        if (id < 0 || !P.isNew) continue;
        const st = P.stateOf(id), key = stateKey({ ...st, p: 0 }); // same boxes: usually the same search
        if (seen.has(key)) continue;
        seen.add(key);
        const c = search(L, st, { mode: 'any', maxStates: 1500000 });
        if (!c.solvable && c.exhausted && c.expanded > 2500) out.push({ L, st, expanded: c.expanded });
      }
    }
  }
  return out.sort((a, b) => b.expanded - a.expanded).slice(0, quick ? 6 : 24);
}

// generateLevel() with fixed seeds and at most `tries` rooms each instead of a time budget, so every run does the same work
const GEN = [ // size, difficulty, required features, seeds, tries
  ['xlarge', 'master', [], [1, 2, 3, 4], 15],
  ['xlarge', 'expert', [], [5, 6], 15],
  ['large', 'master', ['door'], [7, 8], 15],
  ['large', 'mixed', ['color'], [9, 10], 15],
  ['medium', 'hard', ['ice', 'hole'], [11, 12], 15],
];
function generate(record) {
  for (const [size, difficulty, feats, seeds, maxTries] of GEN) {
    for (const seed of quick ? seeds.slice(0, 1) : seeds) {
      const r = generateLevel({ size, difficulty, feats }, { seed, maxTries, budgetMs: Infinity });
      record(r && [r.rows, r.par, r.score, r.label, r.exact, r.tries]);
    }
  }
}
// the generator's own search: rooms and their push graphs (layout and proposeGoals)
function propose(record) {
  for (const [size, target, seed] of quick ? [['xlarge', 5, 1]] : [['xlarge', 5, 1], ['xlarge', 4, 2], ['large', 5, 3]]) {
    const rng = makeRng(seed);
    for (let t = 0; t < 12; t++) {
      const base = layout(rng, configFor(rng, { size, feats: [] }, target));
      record(base && proposeGoals(rng, base, WANT[target - 1], { count: 2, maxStates: SIZE_CFG[size].maxStates }));
    }
  }
}

const sections = {
  solve: (record) => {
    for (const { L } of shipped) { const r = solve(L); record([r.moves, r.pushes, r.states, r.expanded]); }
  },
  'solve (hard)': (record) => {
    for (const { L } of HARD) { const r = solve(L); record([r.moves, r.states]); }
  },
  classify: (record) => {
    for (const { L } of shipped) record(measure(L, { maxStates: 1500000 }));
  },
  'classify (hard)': (record) => {
    for (const { L } of HARD) record(measure(L, { maxStates: 1500000 }));
  },
  stuck: null, // filled in below, after the dead positions are known
  propose,
  generate,
};
if (only.includes('stuck')) {
  const t = performance.now();
  const dead = deadPositions();
  console.log(`(stuck: ${dead.length} dead positions, ${dead.map((d) => d.expanded).join(' ')} expansions; found in ${((performance.now() - t) / 1000).toFixed(1)} s)`);
  sections.stuck = (record) => {
    for (const { L, st } of dead) { const r = search(L, st, { mode: 'any', maxStates: 1500000 }); record([r.solvable, r.exhausted, r.expanded]); }
  };
}

console.log(`node ${process.version}, ${runs} run(s)`);
const results = [];
for (const [name, fn] of Object.entries(sections)) {
  if (!fn || !only.includes(name.split(' ')[0])) continue;
  const times = [];
  let print = '';
  for (let k = 0; k < runs; k++) {
    const hash = createHash('sha256');
    const t = performance.now();
    fn((v) => hash.update(JSON.stringify(v) + '\n'));
    times.push(performance.now() - t);
    const fp = hash.digest('hex').slice(0, 12);
    if (print && fp !== print) throw new Error(`${name}: results differ between runs`);
    print = fp;
  }
  times.sort((a, b) => a - b);
  const med = times[times.length >> 1];
  results.push({ name, med, min: times[0], max: times[times.length - 1], print });
  console.log(`${name.padEnd(16)} median ${med.toFixed(0).padStart(6)} ms   min ${times[0].toFixed(0).padStart(6)}   max ${times[times.length - 1].toFixed(0).padStart(6)}   fingerprint ${print}`);
}
