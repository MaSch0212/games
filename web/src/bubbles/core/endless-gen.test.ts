import { expect, test } from 'vitest';
import { CUSTOM, ENDLESS, lightCandidate } from './endless-gen.js';

/** The board of a seed (a narrow search: it is about what comes, not how good it is). */
const level = (seed: number, opts: object) => (lightCandidate(3, seed, { tests: false, collect: true, cfg: { ...ENDLESS, beam: 12 }, ...opts }) as unknown as { level?: { rows: string[] } }).level?.rows;
const same = (a: object, b: object) => {
  const seeds = [11, 12, 13], got = seeds.map((x) => level(x, a));
  expect(got.some((x) => !!x)).toBe(true);
  expect(got).toEqual(seeds.map((x) => level(x, b)));
};

test('with everything allowed the same seed gives the same level as without a list', () => same({ allow: CUSTOM }, {}));
test('Surprise me with nothing on is a board of plain bubbles', () => same({ allow: [] }, { choice: [] }));
test('Only my pick with one thing is a level with it, with nothing plain bubbles', () => { same({ pick: ['ice'] }, { choice: ['ice'] }); same({ pick: [] }, { choice: [] }); same({ pick: ['bomb'] }, { choice: ['bomb'] }); }, 30000);
test('bombs do not come in every level when there is more to pick from', () => {
  let bombs = 0;
  const seeds = Array.from({ length: 12 }, (_, i) => i + 1);
  for (const seed of seeds) if (JSON.stringify(level(seed, { pick: ['ice', 'bomb'] })) === JSON.stringify(level(seed, { choice: ['ice', 'bomb'] }))) bombs++;
  expect(bombs).toBeGreaterThan(1);
  expect(bombs).toBeLessThan(11);
}, 30000); // 24 searches: more than five seconds while everything runs at once
