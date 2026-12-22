import { expect, test } from 'vitest';
import campaign from '../../../../server/internal/catalog/data/hive.json';
import legacy from '../../../../server/internal/catalog/data/hive-legacy.json';
import { labelOf, levelId, rerated } from './legacy.js';

type Level = { id: string; tier: number; stars: number[]; par: number; unfair?: boolean; extreme?: boolean; rows: string[]; marks: string[]; lines: unknown[] };
const LEGACY = legacy as unknown as Level[];

test('the legacy campaign is the released one: 710 levels, each the comb its id stands for, none of them in the new campaign', () => {
  expect(LEGACY).toHaveLength(710);
  expect(new Set(LEGACY.map((l) => l.id)).size).toBe(710);
  // an id is the hash of its comb, so a level that changed would no longer carry its id
  for (const l of LEGACY) expect(levelId(l), l.id).toBe(l.id);
  // (the first and the last id as released with v1.9.0)
  expect([LEGACY[0].id, LEGACY[709].id]).toEqual(['hg4hwn6', 'hqjy9yx']);
  const ids = new Set(LEGACY.map((l) => l.id));
  expect((campaign as { id: string }[]).filter((l) => ids.has(l.id))).toEqual([]);
});

test('every legacy level carries today\'s rating (after a change to the classifier: node tools/hive/build-legacy.mjs)', () => {
  for (const l of LEGACY) expect(rerated(l), l.id).toEqual(l);
}, 120_000);

test('a level beyond Master is marked: unfair when it needs a trial, extreme when it holds what an Extreme holds', () => {
  const count = (f: (l: Level) => unknown) => LEGACY.filter(f).length;
  // both marks are Masters, and no level has both
  for (const l of LEGACY) if (l.unfair || l.extreme) { expect(l.tier).toBe(5); expect(!!l.unfair && !!l.extreme).toBe(false); }
  expect(count((l) => l.unfair)).toBeGreaterThan(200);
  expect(count((l) => l.extreme)).toBeGreaterThan(0);
  expect(labelOf({ tier: 5, unfair: true })).toBe('unfair');
  expect(labelOf({ tier: 5, extreme: true })).toBe('extreme');
  expect(labelOf({ tier: 5 })).toBe('master');
  expect(labelOf({ tier: 2 })).toBe('medium');
  // a level on the ladder gets no mark, and a mark that no longer holds goes
  const easy = LEGACY.find((l) => l.tier === 1)!;
  expect(rerated({ ...easy, unfair: true })).toEqual(easy);
});
