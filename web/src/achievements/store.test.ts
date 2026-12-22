import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { createAchievements, type Def, type Source } from './store';

const def = (name: string, ...goals: number[]): Def => ({
  id: 'game.' + name, game: 'game', group: 'all', icon: 'star',
  tiers: goals.map((goal, i) => ({ medal: (['bronze', 'silver', 'gold'] as const)[i], goal })),
  title: () => name, text: (n) => `${name} ${n}`,
});

function setup(values: Record<string, number> = {}, testing = () => false) {
  const v = { ...values };
  const store = createAchievements(testing);
  const source: Source = {
    game: 'game', defs: [def('wins', 1, 5, 10), def('streak', 2, 4), def('moves', 100)],
    counters: [{ name: 'game.moves', kind: 'sum' }, { name: 'game.streak', kind: 'max' }],
    groups: [{ id: 'all', title: () => 'All' }],
    ready: async () => {},
    values: (ctx) => ({ 'game.wins': v.wins ?? 0, 'game.streak': ctx.counter('game.streak'), 'game.moves': ctx.counter('game.moves') }),
  };
  store.register(source);
  return { store, v };
}

test('what was earned before the first check comes as one welcome, later tiers one by one', async () => {
  const { store, v } = setup({ wins: 6 });
  await store.check();
  expect(store.earned('game.wins')).toBe(2);
  expect(store.queue()).toEqual([{ welcome: 1 }]);
  store.shift();
  v.wins = 12;
  await store.check();
  expect(store.earned('game.wins')).toBe(3);
  expect(store.queue()).toMatchObject([{ def: { id: 'game.wins' }, tier: 2 }]);
  expect(store.value('game.wins')).toBe(12);
});

test('a tier is never taken away', async () => {
  const { store, v } = setup({ wins: 5 });
  await store.check();
  v.wins = 0;
  await store.check();
  expect(store.earned('game.wins')).toBe(2);
  expect(store.earnedAt('game.wins')).toHaveLength(2);
});

test('counters add up over devices, or take the largest, and stay per device', async () => {
  const { store } = setup();
  await store.check();
  store.bump('game.moves', 60);
  store.raise('game.streak', 3);
  store.raise('game.streak', 1); // lower: kept at 3
  await store.check();
  expect([store.counter('game.moves'), store.counter('game.streak')]).toEqual([60, 3]);
  store.absorb({ devices: { other: { 'game.moves': 50, 'game.streak': 2 }, [store.snapshot().device]: { 'game.moves': 70 } } });
  await store.check();
  // this device: 70 as the server knew it (more than here); the other device adds 50; the streak is the largest
  expect([store.counter('game.moves'), store.counter('game.streak')]).toEqual([120, 3]);
  expect(store.earned('game.moves')).toBe(1);
  expect(store.snapshot().counters).toEqual({ 'game.moves': 70, 'game.streak': 3 });
});

test('tiers from the account come in quietly, with the earlier time', async () => {
  const { store } = setup({ wins: 1 });
  await store.check();
  store.shift();
  const [mine] = store.earnedAt('game.wins');
  store.absorb({ earned: { 'game.wins': [mine - 1000, 2000, 3000], nonsense: 'x' }, community: { solvers: 4 } });
  await store.check();
  expect(store.earnedAt('game.wins')).toEqual([mine - 1000, 2000, 3000]);
  expect(store.queue()).toEqual([]);
});

test('what progress from other devices reaches comes without a banner; what is played after it has one', async () => {
  const { store, v } = setup();
  await store.check(); // a new device: nothing yet
  v.wins = 6; // the account's results arrive, before its achievements do
  store.settle();
  await store.check();
  expect(store.earned('game.wins')).toBe(2);
  expect(store.queue()).toEqual([]);
  v.wins = 10; // a win here
  await store.check();
  expect(store.queue()).toMatchObject([{ def: { id: 'game.wins' }, tier: 2 }]);
});

test('progress from other devices stays quiet when the check has to wait for a game\'s data, over a restart too', async () => {
  let ready = false;
  const make = () => {
    const store = createAchievements(() => false);
    store.register({
      game: 'game', defs: [def('wins', 1, 5)], counters: [], groups: [],
      ready: () => (ready ? Promise.resolve() : Promise.reject(new Error('no catalog'))),
      values: () => ({ 'game.wins': 6 }),
    });
    return store;
  };
  const first = make();
  first.settle();
  await first.check();
  expect(first.earned('game.wins')).toBe(0);
  ready = true;
  const next = make();
  await next.check();
  expect(next.earned('game.wins')).toBe(2);
  expect(next.queue()).toEqual([]); // no welcome either
});

test('changes are announced for syncing, but never in testing mode', async () => {
  const [testing, setTesting] = createSignal(false);
  const { store, v } = setup({ wins: 1 }, testing);
  let changes = 0;
  store.onChange(() => changes++);
  await store.check();
  expect(changes).toBeGreaterThan(0);

  setTesting(true);
  changes = 0;
  // testing mode starts empty: what was done before does not count, what is done from now on does
  await store.check();
  expect(store.earned('game.wins')).toBe(0);
  expect(store.value('game.wins')).toBe(0);
  v.wins = 6;
  store.bump('game.moves', 500);
  await store.check();
  expect(store.earned('game.wins')).toBe(2); // 5 more wins: bronze and silver
  expect(store.earned('game.moves')).toBe(1);
  expect(store.queue()).toEqual(expect.arrayContaining([
    expect.objectContaining({ tier: 1, def: expect.objectContaining({ id: 'game.wins' }) }),
    expect.objectContaining({ tier: 0, def: expect.objectContaining({ id: 'game.moves' }) }),
  ]));
  expect(changes).toBe(0);
  // started over as a copy of the real store: what the real one earned, and the full values
  store.resetTest();
  await store.check();
  expect(store.earned('game.wins')).toBe(2);
  expect(store.value('game.wins')).toBe(6);
  // and empty again
  store.resetTest(true);
  await store.check();
  expect([store.earned('game.wins'), store.earned('game.moves')]).toEqual([0, 0]);

  setTesting(false);
  expect(store.earned('game.wins')).toBe(1);
  expect(store.snapshot().counters['game.moves']).toBeUndefined();
});

test('survives stored garbage', async () => {
  localStorage.setItem('games.achievements.v1', '{"device":"d","earned":5,"counters":null}');
  const { store } = setup({ wins: 1 });
  await store.check();
  expect(store.earned('game.wins')).toBe(1);
});
