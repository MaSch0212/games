// Times Hive's generator: node tools/hive/bench.mjs [--tiling hex|oct|blocks] [--tier 5] [--w 33] [--h 17] [--n 3] [--seed 1]
// [--features a,b]. Sizes are in the tiling's own grid (default: the one standing in for hexagons' 33 × 17, see sizes.js).
// Prints each level's time, tier and solver stats, then the median. Exits 1 when a Master level at full size takes over
// 60 s (the design's limit).
import { FEATURES } from '../../web/src/hive/core/features.js';
import { generate } from '../../web/src/hive/core/generator.js';
import { sizeFor } from '../../web/src/hive/core/sizes.js';

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i < 0 ? def : process.argv[i + 1]; };
const tiling = arg('tiling', 'hex'), full = sizeFor(tiling, 33, 17);
const tier = +arg('tier', 5), w = +arg('w', full.w), h = +arg('h', full.h), n = +arg('n', 3), seed0 = +arg('seed', 1);
const features = arg('features', FEATURES.join(',')).split(',');

const times = [];
for (let i = 0; i < n; i++) {
  const t0 = performance.now();
  const g = generate({ w, h, tier, features, seed: seed0 + i, tiling });
  const ms = performance.now() - t0;
  times.push(ms);
  const s = g?.rating.stats;
  console.log(`seed ${seed0 + i}: ${(ms / 1000).toFixed(1)} s, tier ${g?.rating.tier ?? '-'} (asked ${tier}), score ${g?.rating.score ?? '-'}, cells ${s?.capped ?? '-'}, steps by grade ${s?.g.slice(1, 6).join('/')}${g?.rating.beyond ? ' (beyond the ladder)' : ''}, lines ${g?.level.lines.length ?? '-'}`);
}
times.sort((a, b) => a - b);
const median = times[Math.floor(times.length / 2)];
console.log(`median ${(median / 1000).toFixed(1)} s, max ${(times.at(-1) / 1000).toFixed(1)} s`);
if (tier === 5 && w === full.w && h === full.h && times.at(-1) > 60000) { console.log('over 60 s'); process.exit(1); }
