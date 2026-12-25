import { expect, test } from 'vitest';
import { registerGlobal } from '../achievements/global';
import { createAchievements } from '../achievements/store';
import { C, DEFS, jewelsSource, levelWon, moveDone, undone, type World } from './achievements';
import { cell, EMBER, PRISM } from './core/cells.js';
import type { JewelLevel } from './levels';

const level = (id: string, tier: number, features: string[] = []) => ({ id, tier, features }) as unknown as JewelLevel;

function world(over: Partial<World> = {}, best: Record<string, number> = {}, flawless: Record<string, boolean> = {}, optimal: Record<string, boolean> = {}): World {
  return {
    save: { snapshot: () => ({ best, flawless, optimal }), starsOf: (l) => (best[l.id] == null ? 0 : best[l.id]! >= 100 ? 3 : 1) },
    campaign: () => [], endless: () => [], mode: () => 0, mine: () => [], owns: () => false, shared: () => [],
    ...over,
  };
}
function storeWith(w: World) {
  const store = createAchievements(() => false);
  registerGlobal(store);
  store.register(jewelsSource(w));
  return { store, v: (name: string) => store.value('jewels.' + name) };
}

test('every achievement has a unique id, rising goals, texts and a value', async () => {
  const { store } = storeWith(world());
  await store.check();
  expect(new Set(DEFS.map((d) => d.id)).size).toBe(DEFS.length);
  for (const d of DEFS) {
    expect(d.id).toMatch(/^jewels\.[a-z0-9][a-z0-9-]*$/);
    for (let i = 1; i < d.tiers.length; i++) expect(d.tiers[i]!.goal).toBeGreaterThan(d.tiers[i - 1]!.goal);
    expect(d.title()).not.toMatch(/^ft\.|\.title$/);
    expect(d.text(d.tiers[0]!.goal)).not.toMatch(/^ftx?\.|\.text1?$/);
    expect(jewelsSource(world()).values({ counter: () => 0, community: {} } as never)[d.id], d.id).toBe(0);
  }
});

test('what was already won counts at once: levels, stars, badges, features, Endless and the modes', async () => {
  const campaign = [level('a', 1, ['collect', 'frost']), level('b', 5, ['frost']), level('c', 2, ['keys'])];
  const { store, v } = storeWith(world({ campaign: () => campaign, endless: () => [level('e1', 5, ['turn']), level('e2', 3)], mode: (m) => ({ classic: 12_000, zen: 60_000, rush: 100, whirl: 2500, lanterns: 15_000, dig: 9000 })[m] },
    { a: 120, b: 60, e1: 90 }, { a: true }, { a: true, b: true }));
  await store.check();
  expect(['first-line', 'campaign', 'starry', 'master', 'flawless', 'optimal'].map(v)).toEqual([3, 2, 1, 2, 1, 2]);
  expect(['ft-collect', 'ft-frost', 'ft-keys', 'ft-turn', 'endless', 'endless-master'].map(v)).toEqual([1, 2, 0, 1, 1, 1]);
  expect(['classic', 'zen', 'rush', 'whirl', 'lanterns', 'dig'].map(v)).toEqual([12_000, 60_000, 100, 2500, 15_000, 9000]);
  expect(['classic', 'zen', 'rush', 'whirl', 'lanterns', 'dig'].map((m) => store.earned('jewels.' + m))).toEqual([1, 1, 0, 1, 2, 0]);
});

test('a move and a win raise the counters: the longest cascade, the most cleared, special jewels, moves left, undos', async () => {
  const { store } = storeWith(world());
  const step = (cleared: number, made: number[] = [], chain = 1) => ({ chain, cleared: Array(cleared).fill(0), made: made.map((c) => ({ at: 0, cell: c })) });
  const did = (...steps: ReturnType<typeof step>[]) => moveDone({ steps } as never, 1, store);
  did(step(5, [cell(1, EMBER)]), step(3, [], 2), step(0, [], 3)); // the last only lets something fall
  did(step(3), step(3, [], 2), step(3), step(3, [], 2)); // a second cascade, after lanterns rose
  did(step(12, [cell(2, PRISM), cell(3, EMBER)]));
  did();
  moveDone({ steps: [step(40)] } as never, 2, store); // two moves together are no single one
  levelWon(7, store); levelWon(2, store); undone(store);
  await store.check();
  expect([C.cascade, C.sweep, C.maker, C.prism, C.spare, C.undo].map((c) => store.counter(c))).toEqual([2, 12, 3, 1, 7, 1]);
});

test("the Workshop: own levels that can be won, shared ones, other players winning them, wins of others' levels", async () => {
  const { store, v } = storeWith(world({
    mine: () => [
      { id: 'm1', check: { status: 'ok' }, publishedAt: 't' }, { id: 'm2', check: { status: 'unsolvable' } },
      { id: 'm3', check: { status: 'ok' } }, { id: 'm4', check: { status: 'ok' }, copied: true },
    ],
    owns: (id) => id.startsWith('m'),
    shared: () => [{ id: 'm1' }, { id: 'o1' }, { id: 'o2' }],
  }, { m1: 500, o1: 400 }, { m1: true, o1: true }));
  store.absorb({ community: { solvers: 0, liked: 0, bubblesSolvers: 0, jewelsSolvers: 4 } });
  await store.check();
  expect(['builder', 'on-display', 'favourite', 'explorer'].map(v)).toEqual([2, 1, 4, 1]);
  expect(['first-line', 'flawless'].map(v)).toEqual([0, 0]);
});
