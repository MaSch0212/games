import { expect, test } from 'vitest';
import { registerGlobal } from '../achievements/global';
import { createAchievements } from '../achievements/store';
import { bubblesSource, C, DEFS, levelWon, shotDone, SPECIALS, type World } from './achievements';
import type { BubbleLevel } from './levels';

const level = (id: string, tier: number, rows: string[] = ['1']): BubbleLevel =>
  ({ id, cols: 9, seed: 1, rows, shots: 10, par: 5, tier, label: '', solution: [], points: 100, stars: [50, 80] });

function world(over: Partial<World> = {}, best: Record<string, number> = {}, flawless: Record<string, boolean> = {}, optimal: Record<string, boolean> = {}): World {
  return {
    save: { snapshot: () => ({ best, flawless, optimal }), starsOf: (l) => (best[l.id] == null ? 0 : best[l.id] >= 100 ? 3 : 1) },
    campaign: () => [], endless: () => [], zenTotal: () => 0, rushBest: () => 0,
    mine: () => [], owns: () => false, shared: () => [],
    ...over,
  };
}
function storeWith(w: World) {
  const store = createAchievements(() => false);
  registerGlobal(store);
  store.register(bubblesSource(w));
  return store;
}

test('every achievement has a unique id, rising goals and texts', () => {
  const ids = DEFS.map((d) => d.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const d of DEFS) {
    expect(d.id).toMatch(/^bubbles\.[a-z0-9][a-z0-9-]*$/);
    for (let i = 1; i < d.tiers.length; i++) expect(d.tiers[i].goal).toBeGreaterThan(d.tiers[i - 1].goal);
    expect(d.title()).not.toMatch(/\.title$/);
    expect(d.text(d.tiers[0].goal)).not.toMatch(/\.text1?$/);
  }
  expect(SPECIALS.every((s) => ids.includes('bubbles.sp-' + s.feat))).toBe(true);
});

test('what was already won counts at once: levels, stars, badges, specials, Endless, Zen and Rush', async () => {
  const campaign = [level('a', 1, ['1S']), level('b', 5, ['B2']), level('c', 2)];
  const endless = [level('e1', 5), level('e2', 3)];
  const store = storeWith(world({ campaign: () => campaign, endless: () => endless, zenTotal: () => 260000, rushBest: () => 65400 },
    { a: 120, b: 60, e1: 90 }, { a: true }, { a: true }));
  await store.check();
  expect(store.value('bubbles.first-pop')).toBe(3);
  expect(store.value('bubbles.campaign')).toBe(2);
  expect(store.value('bubbles.starry')).toBe(1);
  expect(store.value('bubbles.master')).toBe(2); // b and the Endless e1
  expect([store.value('bubbles.flawless'), store.value('bubbles.optimal')]).toEqual([1, 1]);
  expect([store.value('bubbles.sp-stone'), store.value('bubbles.sp-blast'), store.value('bubbles.sp-wild')]).toEqual([1, 1, 0]);
  expect([store.value('bubbles.endless'), store.value('bubbles.endless-master')]).toEqual([1, 1]);
  expect([store.value('bubbles.zen'), store.value('bubbles.rush')]).toEqual([260000, 65]);
  expect(store.earned('bubbles.first-pop')).toBe(1);
  expect(store.earned('bubbles.zen')).toBe(1);
  expect(store.earned('bubbles.rush')).toBe(1);
});

test('a shot and a win raise the counters: the biggest drop, chain and pop, rows, bombs, shots left, no swap', async () => {
  const store = storeWith(world());
  shotDone({ popped: [1, 2, 3], dropped: Array(12).fill(0), blasts: [1, 2], rows: [4], bombs: [] }, store);
  shotDone({ popped: [1, 2, 3, 4], dropped: [1], rows: [1, 2] }, store);
  levelWon(4, false, store);
  levelWon(2, true, store);
  await store.check();
  expect(store.counter(C.avalanche)).toBe(12);
  expect(store.counter(C.chain)).toBe(2);
  expect(store.counter(C.bigGroup)).toBe(4);
  expect(store.counter(C.rows)).toBe(3);
  expect(store.counter(C.spare)).toBe(4);
  expect(store.counter(C.noSwap)).toBe(1);
  expect(store.earned('bubbles.avalanche')).toBe(1);
  expect(store.earned('bubbles.chain')).toBe(1);
  expect(store.earned('bubbles.spare')).toBe(1);
});

test('the Workshop: own levels that can be cleared, shared ones, other players winning them, wins of others\' levels', async () => {
  const w = world({
    mine: () => [
      { id: 'm1', check: { status: 'ok' }, publishedAt: 't' },
      { id: 'm2', check: { status: 'unsolvable' } },
      { id: 'm3', check: { status: 'ok' } },
      { id: 'm4', check: { status: 'ok' }, copied: true },
    ],
    owns: (id) => id.startsWith('m'),
    shared: () => [{ id: 'm1' }, { id: 'o1' }, { id: 'o2' }],
  }, { m1: 500, o1: 400 }, { m1: true, o1: true });
  const store = storeWith(w);
  store.absorb({ community: { solvers: 0, liked: 0, bubblesSolvers: 4 } });
  await store.check();
  const v = (name: string) => store.value('bubbles.' + name);
  expect([v('builder'), v('on-display'), v('favourite'), v('explorer')]).toEqual([2, 1, 4, 1]);
  // and for nothing else: the player levels won (m1, o1) are no campaign or endless wins
  expect([v('first-pop'), v('flawless')]).toEqual([0, 0]);
});
