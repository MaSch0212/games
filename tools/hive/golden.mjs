// The golden file for hexagon levels: what generate and shape make for fixed arguments. Written once from the generator
// before it learned other tilings; generator-golden.test.ts checks hexagon output never changes.
//
//   node tools/hive/golden.mjs           (rewrites web/src/hive/core/generator.golden.json: only when hexagons may change)
import { writeFileSync } from 'node:fs';
import { generate } from '../../web/src/hive/core/generator.js';
import { makeRng } from '../../web/src/hive/core/random.js';
import { STYLES, shape } from '../../web/src/hive/core/shapes.js';

const ALL = ['count', 'together', 'apart', 'hidden', 'radius', 'line', 'lineRun', 'hole'];
export const CASES = [
  [1, 8, 6, ['count']], [2, 10, 7, ['count', 'line', 'hole']], [3, 12, 8, ALL], [4, 14, 9, [...ALL, 'patch']],
  [2, 9, 7, ['count', 'line', 'lineRun'], 'lineRun'],
];
export const goldenLevels = () => CASES.flatMap(([tier, w, h, features, teach]) => [1, 2].map((seed) => generate({ w, h, tier, features, seed, teach, timeMs: Infinity })?.level ?? null));
export const goldenShapes = () => STYLES.map((style) => { const m = shape(makeRng(3), 15, 9, { style, holes: 1, air: 0.5 }); return Array.from({ length: 9 }, (_, y) => Array.from({ length: 15 }, (_, x) => (m[y * 15 + x] ? '#' : '.')).join('')); });

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('golden.mjs')) {
  writeFileSync(new URL('../../web/src/hive/core/generator.golden.json', import.meta.url), JSON.stringify({ levels: goldenLevels(), shapes: goldenShapes() }) + '\n');
  console.log('wrote generator.golden.json');
}
