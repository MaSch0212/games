import { expect, test, vi } from 'vitest';
import type { Achievements } from '../achievements/store';
import { C, escapeSource, moveDone, undone, type World } from './achievements';
import type { EscapeLevel } from './levels';

const lv = (id: string, tier: number, features: string[] = []) => ({ id, tier, features, rows: [], blocks: [], kinds: [], exits: [], par: 5, label: 'Easy' }) as EscapeLevel;
const nothing = { best: {}, assisted: {}, flawless: {}, optimal: {}, onTime: {} };
const world = (w: Partial<World>, save: Partial<typeof nothing> = {}): World => ({
  save: { snapshot: () => ({ ...nothing, ...save }), starsOf: (l) => (l.id === 'a' ? 3 : 1) },
  campaign: () => [], endless: () => [], mine: () => [], owns: () => false, shared: () => [], ...w,
});
const values = (w: World) => escapeSource(w).values({ counter: (n: string) => (n === C.undo ? 7 : 0), raise: () => {}, community: { solvers: 0, liked: 0, bubblesSolvers: 0, hiveSolvers: 0, escapeSolvers: 4 } });

test('wins count for the campaign and the extras, with a tip too; stars, Master and badges only without', () => {
  const v = values(world(
    { campaign: () => [lv('a', 1, ['ice']), lv('b', 5, ['ice', 'mat']), lv('c', 3), lv('d', 5)], endless: () => [lv('e', 5, ['fuse'])] },
    { best: { a: 4, d: 9 }, assisted: { b: 9, e: 5 }, flawless: { a: true, d: true }, optimal: { d: true } },
  ));
  expect(v).toMatchObject({
    'escape.campaign': 3, 'escape.starry': 1, 'escape.master': 1, 'escape.flawless': 1, 'escape.optimal': 1,
    'escape.x-ice': 2, 'escape.x-mat': 1, 'escape.x-fuse': 1, 'escape.x-stone': 0, 'escape.all-extras': 3,
    'escape.endless': 1, 'escape.endless-master': 1, 'escape.first-out': 4, 'escape.favourite': 4, 'escape.rethink': 7,
  });
});

test('daily challenges count by their ids, one on time even before its result came in', () => {
  const v = values(world({}, { best: { 'edaily-2026-12-21': 9 }, assisted: { 'edaily-2026-12-22': 9 }, onTime: { 'edaily-2026-12-21': true, 'edaily-2026-12-23': true } }));
  expect([v['escape.regular'], v['escape.punctual'], v['escape.first-out']]).toEqual([3, 2, 3]);
});

test('the Workshop counts what the player built, not copies, and others’ levels solved, not own ones', () => {
  const v = values(world({
    mine: () => [{ id: 'm1', check: { status: 'ok' }, publishedAt: 'x' }, { id: 'm2', check: { status: 'ok' }, copied: true }, { id: 'm3', check: { status: 'unsolvable' } }],
    shared: () => [{ id: 's1' }, { id: 'm1' }], owns: (id) => id === 'm1',
  }, { best: { s1: 3, m1: 2 } }));
  expect([v['escape.builder'], v['escape.on-display'], v['escape.explorer'], v['escape.campaign']]).toEqual([1, 1, 1, 0]);
});

test('a move raises the longest way and the blocks out in a row, and counts a bomb’s last moment', () => {
  const store = { raise: vi.fn(), bump: vi.fn() } as unknown as Achievements;
  moveDone({ ev: { left: 1 } as never, cells: 9, row: 3, last: true }, store);
  moveDone({ ev: {}, cells: 1, row: 0, last: false }, store);
  undone(3, store);
  expect(vi.mocked(store.raise).mock.calls).toEqual([[C.longWay, 9], [C.rush, 3]]);
  expect(vi.mocked(store.bump).mock.calls).toEqual([[C.lastSecond], [C.undo, 3]]);
});
