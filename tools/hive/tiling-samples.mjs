// Six levels to try the new tilings in the real game: octagons and blocks, Easy, Medium and Hard, made by the generator
// on the boards that stand in for hexagon boards of 10 × 7, 12 × 8 and 14 × 9 (sizes.js), written to
// web/src/hive/dev/tiling-samples.json (played at /hive/try/1..6 in dev).
//
//   node tools/hive/tiling-samples.mjs
import { writeFileSync } from 'node:fs';
import { generate } from '../../web/src/hive/core/generator.js';
import { parSeconds } from '../../web/src/hive/core/par.js';
import { parse } from '../../web/src/hive/core/rules.js';
import { sizeFor } from '../../web/src/hive/core/sizes.js';

const ALL = ['count', 'together', 'apart', 'hidden', 'radius', 'line', 'lineRun', 'hole'];
/** Per tier: the hexagon board it stands in for, and the features. */
const TIERS = [
  { size: [10, 7], features: ['count', 'line'] },
  { size: [12, 8], features: ['count', 'line', 'together', 'apart', 'radius'] },
  { size: [14, 9], features: ALL },
];

const out = [];
for (const tiling of ['oct', 'blocks']) TIERS.forEach(({ size, features }, k) => {
  const tier = k + 1, t0 = Date.now(), { w, h } = sizeFor(tiling, size[0], size[1]);
  // (the first seed whose level hits the tier)
  let g = null, seed = 1;
  for (; seed <= 20 && !(g && g.off === 0); seed++) g = generate({ w, h, tier, features, seed, tiling, timeMs: 20000 });
  if (!g || g.level.tier !== tier) throw new Error(`no ${tiling} level of tier ${tier}`);
  const level = { id: `try-${tiling}-${tier}`, ...g.level, par: parSeconds(parse(g.level)) };
  console.log(`${tiling} tier ${tier}: ${w}×${h}, seed ${seed - 1}, ${parse(level).n} cells, ${level.lines.length} lines, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  out.push(level);
});
writeFileSync(new URL('../../web/src/hive/dev/tiling-samples.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
