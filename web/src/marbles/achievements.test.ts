import { expect, test, vi } from 'vitest';
import type { Achievements } from '../achievements/store';
import sprite from '../shared/icons.svg?raw';
import { C, DEFS, marblesSource, petted, tapDone, undone, type World } from './achievements';
import type { MarblesLevel } from './levels';

const lv = (id: string, tier: number, features: string[] = []) => ({ id, tier, features, rows: [], parts: [], covers: [], lanes: [], room: 6, par: 5, label: 'Easy' }) as MarblesLevel;
const nothing = { best: {}, assisted: {}, flawless: {}, optimal: {}, onTime: {} };
const world = (w: Partial<World>, save: Partial<typeof nothing> = {}): World => ({
  save: { snapshot: () => ({ ...nothing, ...save }), starsOf: (l) => (l.id === 'a' ? 3 : 1) },
  campaign: () => [], endless: () => [], mine: () => [], owns: () => false, shared: () => [], ...w,
});
const values = (w: World) => marblesSource(w).values({ counter: (n: string) => (n === C.undo ? 7 : n === C.pets ? 2 : 0), raise: () => {}, community: { solvers: 0, liked: 0, bubblesSolvers: 0, hiveSolvers: 0, marblesSolvers: 4 } });

test('wins count for the campaign and the extras, with a tip too; stars, Master and badges only without', () => {
  const v = values(world(
    { campaign: () => [lv('a', 1, ['plate']), lv('b', 5, ['plate', 'chain']), lv('c', 3), lv('d', 5)], endless: () => [lv('e', 5, ['geode'])] },
    { best: { a: 4, d: 9 }, assisted: { b: 9, e: 5 }, flawless: { a: true, d: true }, optimal: { d: true } },
  ));
  expect(v).toMatchObject({
    'marbles.campaign': 3, 'marbles.starry': 1, 'marbles.master': 1, 'marbles.flawless': 1, 'marbles.optimal': 1,
    'marbles.x-plate': 2, 'marbles.x-chain': 1, 'marbles.x-geode': 1, 'marbles.x-tube': 0, 'marbles.all-extras': 3,
    'marbles.endless': 1, 'marbles.endless-master': 1, 'marbles.first-box': 4, 'marbles.favourite': 4, 'marbles.rethink': 7, 'marbles.cat-person': 2,
  });
});

test('daily challenges count by their ids, one on time even before its result came in', () => {
  const v = values(world({}, { best: { 'mdaily-2026-12-21': 9 }, assisted: { 'mdaily-2026-12-22': 9 }, onTime: { 'mdaily-2026-12-21': true, 'mdaily-2026-12-23': true } }));
  expect([v['marbles.regular'], v['marbles.punctual'], v['marbles.first-box']]).toEqual([3, 2, 3]);
});

test('the Workshop counts what the player built, not copies, and others’ levels solved, not own ones', () => {
  const v = values(world({
    mine: () => [{ id: 'm1', check: { status: 'ok' }, publishedAt: 'x' }, { id: 'm2', check: { status: 'ok' }, copied: true }, { id: 'm3', check: { status: 'unsolvable' } }],
    shared: () => [{ id: 's1' }, { id: 'm1' }], owns: (id) => id === 'm1',
  }, { best: { s1: 3, m1: 2 } }));
  expect([v['marbles.builder'], v['marbles.on-display'], v['marbles.explorer'], v['marbles.campaign']]).toEqual([1, 1, 1, 0]);
});

test('a tap raises the most trays filled by one box, and counts a belt emptied or filled to the last place', () => {
  const store = { raise: vi.fn(), bump: vi.fn() } as unknown as Achievements;
  tapDone({ trays: 6, emptied: true, full: false }, store);
  tapDone({ trays: 1, emptied: false, full: true }, store);
  undone(3, store);
  petted(store);
  expect(vi.mocked(store.raise).mock.calls).toEqual([[C.cascade, 6]]);
  expect(vi.mocked(store.bump).mock.calls).toEqual([[C.sweep], [C.brink], [C.undo, 3], [C.pets]]);
});

test('every achievement has an icon that is in the sprite', () => {
  expect(DEFS.filter((d) => !sprite.includes(`<symbol id="${d.icon}"`)).map((d) => d.id)).toEqual([]);
});
