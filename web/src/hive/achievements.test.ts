import { expect, test } from 'vitest';
import { hiveSource, type World } from './achievements';
import type { HiveLevel } from './levels';

const lv = (id: string, tier: number, w = 10, h = 7) => ({ id, tier, w, h, rows: [], marks: [], lines: [], stars: [1, 0], par: 60, label: 'easy' }) as HiveLevel;

test('progress counts campaign and Endless wins, Master, badges and the biggest comb', () => {
  const campaign = [lv('a', 1), lv('b', 5, 33, 17), lv('c', 3)];
  const world: World = {
    save: { snapshot: () => ({ best: { a: 0, b: 2, e: 1 }, flawless: { a: true }, swift: { a: true } }), starsOf: (l) => (l.id === 'a' ? 3 : 1) },
    campaign: () => campaign, endless: () => [lv('e', 5)], mine: () => [], owns: () => false, shared: () => [],
  };
  const v = hiveSource(world).values({ counter: () => 0, raise: () => {}, community: { solvers: 0, liked: 0, bubblesSolvers: 0, hiveSolvers: 4 } });
  expect(v['hive.campaign']).toBe(2);
  expect(v['hive.starry']).toBe(1);
  expect(v['hive.master']).toBe(2);
  expect(v['hive.flawless']).toBe(1);
  expect(v['hive.swift']).toBe(1);
  expect(v['hive.full-size']).toBe(1);
  expect(v['hive.endless-master']).toBe(1);
  expect(v['hive.first-comb']).toBe(3);
  expect(v['hive.favourite']).toBe(4);
});
