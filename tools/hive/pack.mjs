// The test pack: 50 levels made by the generator to judge its difficulty by playing: every tier, small boards to the
// largest, plain counts to every clue, on hexagons, octagons and blocks. Written to web/src/hive/dev/pack.json and
// played at /hive/try in dev (web/src/hive/dev/TryPage.tsx). Each level takes the first seed that hits what was asked
// (its tier, its features in use, not lean: off 0); its seed, the features asked and its steps by grade are kept.
// ROUND numbers the pack: a pack made anew after the owner's verdicts gets the next one, so the verdicts and results
// kept in the browser by id never land on other levels. An 'all' on Easy or Medium keeps the clues its tier carries
// (features.js featuresFor).
//
//   node tools/hive/pack.mjs
import { writeFileSync } from 'node:fs';
import { featuresFor } from '../../web/src/hive/core/features.js';
import { generate } from '../../web/src/hive/core/generator.js';
import { parSeconds } from '../../web/src/hive/core/par.js';
import { makeRng } from '../../web/src/hive/core/random.js';
import { parse } from '../../web/src/hive/core/rules.js';
import { sizeFor } from '../../web/src/hive/core/sizes.js';

const ROUND = 2;
const ALL = ['count', 'together', 'apart', 'hidden', 'radius', 'line', 'lineRun', 'hole', 'patch'];
const f = (s) => (s === 'all' ? ALL : ['count', ...s.split(' ').filter(Boolean)]);
/** [tier, tiling, the hexagon board it stands in for, features] */
export const PACK = [
  // Easy
  [1, 'hex', 8, 6, ''], [1, 'hex', 10, 7, 'line'], [1, 'oct', 10, 7, 'line'], [1, 'blocks', 10, 7, ''],
  [1, 'hex', 12, 8, 'together apart'], [1, 'oct', 12, 8, ''],
  // Medium
  [2, 'hex', 10, 7, ''], [2, 'hex', 12, 8, 'line'], [2, 'hex', 12, 8, 'together apart'], [2, 'oct', 12, 8, 'line radius'],
  [2, 'blocks', 12, 8, 'line'], [2, 'hex', 14, 9, 'radius hidden'], [2, 'hex', 14, 9, 'line patch'],
  [2, 'hex', 16, 10, 'line lineRun hole'], [2, 'oct', 14, 9, 'all'], [2, 'blocks', 14, 9, 'together apart patch'],
  // Hard
  [3, 'hex', 12, 8, ''], [3, 'hex', 14, 9, 'line'], [3, 'hex', 14, 9, 'together apart hidden'], [3, 'hex', 16, 10, 'radius line'],
  [3, 'hex', 18, 10, 'line lineRun hole'], [3, 'hex', 18, 10, 'patch hidden'], [3, 'hex', 20, 11, 'all'], [3, 'oct', 14, 9, 'line'],
  [3, 'oct', 18, 10, 'all'], [3, 'blocks', 14, 9, 'radius'], [3, 'blocks', 18, 10, 'all'], [3, 'hex', 24, 13, 'line together apart'],
  // Expert
  [4, 'hex', 14, 9, ''], [4, 'hex', 16, 10, 'line radius'], [4, 'hex', 18, 10, 'together apart hidden'], [4, 'hex', 20, 11, 'line lineRun hole'],
  [4, 'hex', 22, 12, 'all'], [4, 'hex', 22, 12, 'patch line'], [4, 'hex', 26, 14, 'all'], [4, 'oct', 18, 10, 'line radius'],
  [4, 'oct', 22, 12, 'all'], [4, 'blocks', 18, 10, 'line'], [4, 'blocks', 22, 12, 'all'], [4, 'hex', 30, 16, 'all'],
  // Master
  [5, 'hex', 16, 10, 'line'], [5, 'hex', 18, 10, 'together apart hidden radius'], [5, 'hex', 22, 12, 'all'], [5, 'hex', 22, 12, 'line lineRun hole patch'],
  [5, 'hex', 26, 14, 'all'], [5, 'hex', 33, 17, 'all'], [5, 'oct', 22, 12, 'all'], [5, 'oct', 26, 14, 'line radius hidden'],
  [5, 'blocks', 22, 12, 'all'], [5, 'blocks', 26, 14, 'all'],
];

const SEEDS = 12;
const out = [];
PACK.forEach(([tier, tiling, hw, hh, feats], k) => {
  const features = featuresFor(tier, f(feats), makeRng(k + 1)), { w, h } = sizeFor(tiling, hw, hh), t0 = Date.now();
  let best = null, at = 0;
  for (let seed = 1; seed <= SEEDS && !(best && best.off === 0); seed++) {
    const g = generate({ w, h, tier, features, seed: 1000 * (k + 1) + seed, tiling, timeMs: 30000 });
    if (g && g.rating.tier === tier && (!best || g.off < best.off)) { best = g; at = 1000 * (k + 1) + seed; }
  }
  if (!best) throw new Error(`no level for ${k + 1}: tier ${tier} ${tiling} ${hw}×${hh} ${feats}`);
  const id = `pack${ROUND}-${String(k + 1).padStart(2, '0')}`;
  const board = parse(best.level), g = best.rating.stats.g;
  out.push({ id, ...best.level, par: parSeconds(board), features, hex: [hw, hh], seed: at, grades: g.slice(2, 6), off: best.off });
  console.log(`${id} tier ${tier} ${tiling.padEnd(6)} ${hw}×${hh} ${(features.slice(1).join(' ') || 'counts').padEnd(30)} seed ${at} cells ${String(board.n).padStart(3)} grades ${g.slice(2, 6).join('/')} off ${best.off} par ${parSeconds(board)} s, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
});
writeFileSync(new URL('../../web/src/hive/dev/pack.json', import.meta.url), JSON.stringify(out) + '\n');
