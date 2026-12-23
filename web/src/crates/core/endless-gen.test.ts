import { expect, test } from 'vitest';
import { FEATURES, generateLevel } from './endless-gen.js';

const make = (params: object, seed: number, maxTries = 12) => generateLevel({ size: 'small', difficulty: 'easy', ...params }, { seed, maxTries, budgetMs: 1e12 });
const on = (f: string[]) => Array.from({ length: 14 }, (_, seed) => make({ allow: f }, seed + 1)).filter((l) => !!l);

test('with everything allowed the same seed gives the same level as without a list', () => {
  for (const seed of [3, 4, 5]) expect(make({ allow: FEATURES }, seed)).toEqual(make({}, seed));
});

test('Surprise me: what is switched off never comes', () => {
  const all = on(['ice', 'hole']);
  expect(all.length).toBeGreaterThan(5);
  for (const l of all) for (const f of l!.used) expect(['ice', 'hole']).toContain(f);
  expect(all.some((l) => l!.used.length > 0)).toBe(true);
});

test('Surprise me with nothing on gives plain rooms', () => {
  for (const l of on([])) expect(l!.used).toEqual([]);
});

test('Only my pick: at least one of them, and nothing else', () => {
  let made = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const l = make({ pick: ['ice', 'arrow', 'hole'] }, seed, 25);
    if (!l) continue;
    made++;
    expect(l.used.length).toBeGreaterThan(0);
    for (const f of l.used) expect(['ice', 'arrow', 'hole']).toContain(f);
  }
  expect(made).toBeGreaterThan(3);
});

test('Only my pick with nothing picked gives plain rooms', () => {
  for (const seed of [1, 2, 3]) expect(make({ pick: [] }, seed)?.used ?? []).toEqual([]);
});
