// Measures Hive's patches: node tools/hive/patches.mjs [--n 6] [--seed 1] [--sizes 8x6,14x9,20x12,33x17] [--tiers 1,2,3,4,5] [--features count,patch] [--teach patch]
// Per size and tier: how often a level of the asked tier comes out, its time, and its patches (how many, their cells
// against the caps and the comb, sizes, straight ones, touching pairs, whether the solution uses them).
import { generate, patchCaps } from '../../web/src/hive/core/generator.js';
import { parse } from '../../web/src/hive/core/rules.js';
import { solve } from '../../web/src/hive/core/solver.js';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const n = +arg('n', 6), seed0 = +arg('seed', 1), teach = arg('teach', undefined);
const sizes = arg('sizes', '8x6,14x9,20x12,33x17').split(',').map((s) => s.split('x').map(Number));
const tiers = arg('tiers', '1,2,3,4,5').split(',').map(Number);
const features = arg('features', 'count,patch').split(',');
const straight = (b, cells) => {
  const cube = cells.map((c) => { const [x, y] = b.pos[c]; const r = y - (x - (x & 1)) / 2; return [x, r, -x - r]; });
  return [0, 1, 2].some((k) => cube.every((v) => v[k] === cube[0][k]));
};
for (const [w, h] of sizes) for (const tier of tiers) {
  const row = { hit: 0, ms: [], count: [], share: [], capShare: [], sizes: [], straight: 0, touch: 0, used: 0, levels: 0 };
  for (let i = 0; i < n; i++) {
    const t0 = performance.now();
    const g = generate({ w, h, tier, features, seed: seed0 + i, teach, timeMs: 30000 });
    row.ms.push(performance.now() - t0);
    if (!g) continue;
    row.levels++;
    if (g.rating.tier === tier) row.hit++;
    const b = parse(g.level);
    const others = features.filter((f) => f !== 'count' && f !== 'patch').length;
    const caps = patchCaps(b.n, others, teach === 'patch');
    const k = b.patches.reduce((a, p) => a + p.cells.length, 0);
    row.count.push(b.patches.length); row.share.push(k / b.n); row.capShare.push(k / caps.cells);
    for (const p of b.patches) { row.sizes.push(p.cells.length); if (straight(b, p.cells)) row.straight++; }
    const of = new Map(); b.patches.forEach((p, j) => p.cells.forEach((c) => of.set(c, j)));
    if (b.patches.some((p, j) => p.cells.some((c) => b.rings[c].some((v) => v >= 0 && of.has(v) && of.get(v) !== j)))) row.touch++;
    if (solve(b).steps.some((s) => s.kinds?.includes('patch'))) row.used++;
  }
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const med = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0);
  console.log(`${w}x${h} T${tier}: tier hit ${row.hit}/${n}, median ${(med(row.ms) / 1000).toFixed(1)} s, patches ${avg(row.count).toFixed(1)} (${Math.min(...row.count)}-${Math.max(...row.count)}), cells ${(avg(row.share) * 100).toFixed(0)} % of comb, ${(avg(row.capShare) * 100).toFixed(0)} % of cap, sizes ${Math.min(...row.sizes)}-${Math.max(...row.sizes)} (median ${med(row.sizes)}), straight ${row.straight}, touching ${row.touch}/${row.levels}, used ${row.used}/${row.levels}`);
}
