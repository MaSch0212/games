import { expect, test, vi } from 'vitest';
import type { Achievements } from '../achievements/store';
import { C, marblesSource, moveDone, undone, type World } from './achievements';
import type { MarblesLevel } from './levels';

const lv = (id: string, tier: number, features: string[] = []) => ({ id, tier, features, rows: [], blocks: [], kinds: [], exits: [], par: 5, label: 'Easy' }) as MarblesLevel;
const nothing = { best: {}, assisted: {}, flawless: {}, optimal: {}, onTime: {} };
const world = (w: Partial<World>, save: Partial<typeof nothing> = {}): World => ({
  save: { snapshot: () => ({ ...nothing, ...save }), starsOf: (l) => (l.id === 'a' ? 3 : 1) },
  campaign: () => [], endless: () => [], mine: () => [], owns: () => false, shared: () => [], ...w,
});
const values = (w: World) => marblesSource(w).values({ counter: (n: string) => (n === C.undo ? 7 : 0), raise: () => {}, community: { solvers: 0, liked: 0, bubblesSolvers: 0, hiveSolvers: 0, marblesSolvers: 4 } });

test('wins count for the campaign and the extras, with a tip too; stars, Master and badges only without', () => {
  const v = values(world(
    { campaign: () => [lv('a', 1, ['ice']), lv('b', 5, ['ice', 'mat']), lv('c', 3), lv('d', 5)], endless: () => [lv('e', 5, ['fuse'])] },
    { best: { a: 4, d: 9 }, assisted: { b: 9, e: 5 }, flawless: { a: true, d: true }, optimal: { d: true } },
  ));
  expect(v).toMatchObject({
    'marbles.campaign': 3, 'marbles.starry': 1, 'marbles.master': 1, 'marbles.flawless': 1, 'marbles.optimal': 1,
    'marbles.x-ice': 2, 'marbles.x-mat': 1, 'marbles.x-fuse': 1, 'marbles.x-stone': 0, 'marbles.all-extras': 3,
    'marbles.endless': 1, 'marbles.endless-master': 1, 'marbles.first-out': 4, 'marbles.favourite': 4, 'marbles.rethink': 7,
  });
});

test('daily challenges count by their ids, one on time even before its result came in', () => {
  const v = values(world({}, { best: { 'mdaily-2026-12-21': 9 }, assisted: { 'mdaily-2026-12-22': 9 }, onTime: { 'mdaily-2026-12-21': true, 'mdaily-2026-12-23': true } }));
  expect([v['marbles.regular'], v['marbles.punctual'], v['marbles.first-out']]).toEqual([3, 2, 3]);
});

test('the Workshop counts what the player built, not copies, and others’ levels solved, not own ones', () => {
  const v = values(world({
    mine: () => [{ id: 'm1', check: { status: 'ok' }, publishedAt: 'x' }, { id: 'm2', check: { status: 'ok' }, copied: true }, { id: 'm3', check: { status: 'unsolvable' } }],
    shared: () => [{ id: 's1' }, { id: 'm1' }], owns: (id) => id === 'm1',
  }, { best: { s1: 3, m1: 2 } }));
  expect([v['marbles.builder'], v['marbles.on-display'], v['marbles.explorer'], v['marbles.campaign']]).toEqual([1, 1, 1, 0]);
});

test('a move raises the longest way and the blocks out in a row, and counts a bomb’s last moment', () => {
  const store = { raise: vi.fn(), bump: vi.fn() } as unknown as Achievements;
  moveDone({ ev: { left: 1 } as never, cells: 9, row: 3, last: true }, store);
  moveDone({ ev: {}, cells: 1, row: 0, last: false }, store);
  undone(3, store);
  expect(vi.mocked(store.raise).mock.calls).toEqual([[C.longWay, 9], [C.rush, 3]]);
  expect(vi.mocked(store.bump).mock.calls).toEqual([[C.lastSecond], [C.undo, 3]]);
});
