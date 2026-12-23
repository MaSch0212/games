import { expect, test } from 'vitest';
import { registerGlobal } from '../achievements/global';
import { createAchievements } from '../achievements/store';
import { createAttemptTracker, C, dailyValues, DEFS, cratesSource, TILES, type World } from './achievements';
import { addDays } from './core/dates.js';
import { DIR_LIST, parseLevel, step } from './core/engine.js';
import { createSave } from './state/save';
import type { LevelDef } from './state/types';

const level = (id: string, par: number, tier: number, mech: string[] = []): LevelDef =>
  ({ id, rows: [], par, score: 0, tier, label: '', mech });

function world(over: Partial<World> = {}): World {
  return {
    save: createSave(localStorage),
    campaign: async () => [],
    endless: () => [],
    mine: () => [],
    owns: () => false,
    shared: () => [],
    rated: () => 0,
    ...over,
  };
}

function storeWith(w: World) {
  const store = createAchievements(() => false);
  registerGlobal(store);
  store.register(cratesSource(w));
  return store;
}

test('every achievement has a unique id, rising goals and medals in order', () => {
  const ids = DEFS.map((d) => d.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const d of DEFS) {
    expect(d.id).toMatch(/^crates\.[a-z0-9][a-z0-9-]*$/);
    expect(d.tiers.length).toBeGreaterThan(0);
    for (let i = 1; i < d.tiers.length; i++) expect(d.tiers[i].goal).toBeGreaterThan(d.tiers[i - 1].goal);
    expect(d.title()).not.toContain('.title');
    expect(d.text(d.tiers[0].goal)).not.toMatch(/\.text|\{/);
  }
  expect(TILES).toHaveLength(20);
});

test('the saved progress counts at once: campaign, badges, tiles, endless, workshop; levels players built only for the workshop', async () => {
  const w = world();
  const campaign = [level('c1', 4, 5, ['ice', 'door']), level('c2', 4, 2, ['ice']), level('c3', 4, 1)];
  const endless = [{ ...level('e1', 6, 5, ['ice', 'hole', 'key']) }, level('e2', 6, 1, ['tele'])];
  w.campaign = async () => campaign;
  w.endless = () => endless;
  w.shared = () => [{ id: 's1', par: 5, tier: 2, mech: ['paint'] }, { id: 's2', par: 5, tier: 2, mech: [] }];
  w.owns = (id) => id === 's2';
  w.mine = () => [
    { id: 's2', check: { status: 'ok' }, publishedAt: 't' },
    { id: 'm2', check: { status: 'unsolvable' } },
    { id: 'm3', check: { status: 'ok' }, copied: true },
  ];
  w.rated = () => 4;
  w.save.recordWin(campaign[0], 4, false); // Master, 3 stars, Flawless, Optimal
  w.save.recordWin(campaign[1], 9, false, true); // with a tip
  w.save.recordWin(campaign[2], 4, false); // Easy, Flawless and Optimal: only The Impossible counts it
  w.save.recordWin(endless[0], 3, false); // fewer than the best possible
  w.save.recordWin({ ...level('s1', 5, 2) }, 5, true);
  w.save.recordWin({ ...level('s2', 5, 2) }, 5, false); // the own shared level: no tourist
  const store = storeWith(w);
  await store.check();
  const v = (name: string) => store.value('crates.' + name);
  // the shared levels s1 and s2 (built by players) count for none of these
  expect([v('first-push'), v('career'), v('master-class'), v('starry-night')]).toEqual([4, 3, 1, 2]);
  expect(v('all-tiles')).toBe(4); // ice, door, hole, key (endless tele is not solved, the shared level's paint does not count)
  expect([v('tile-ice'), v('tile-door'), v('tile-paint'), v('tile-tele')]).toEqual([3, 1, 0, 0]);
  expect([v('steady-hands'), v('perfectionist'), v('impossible'), v('outsmarted')]).toEqual([2, 2, 3, 1]);
  expect([v('infinite'), v('endless-master'), v('kitchen-sink')]).toEqual([1, 1, 3]);
  expect([v('architect'), v('published'), v('tourist'), v('critic')]).toEqual([1, 1, 1, 4]);
  expect(['punctual', 'daily-habit', 'perfect-week', 'regular', 'week-complete', 'sunday-best'].map(v)).toEqual([0, 0, 0, 0, 0, 0]);
  // the facts of this device are kept as its counters, for the other devices
  expect(store.snapshot().counters).toMatchObject({ [C.endless]: 1, [C.endlessMaster]: 1, [C.endlessTiles]: 3, [C.rated]: 4 });
  expect(store.earned('crates.outsmarted')).toBe(1);
  expect(store.earned('crates.kitchen-sink')).toBe(2);
  // medals of the games count for the Achievement Hunter
  const medals = DEFS.reduce((n, d) => n + store.earned(d.id), 0);
  expect(store.value('global.hunter')).toBe(medals);
  expect(store.queue()).toEqual([{ welcome: expect.any(Number) }]);
});

test('the daily challenges count on time, streaks, whole weeks and Sundays', () => {
  const ids = (from: string, n: number) => Array.from({ length: n }, (_, i) => 'daily-' + addDays(from, i));
  const best: Record<string, number> = {}, onTime: Record<string, boolean> = {};
  for (const id of ids('2026-12-07', 7)) { best[id] = 10; onTime[id] = true; } // a whole week on time
  for (const id of ids('2026-12-14', 7)) best[id] = 10; // a whole week, caught up
  for (const id of ids('2026-12-28', 8)) onTime[id] = true; // over the year's end, no best (not synced yet)
  const v = dailyValues({ best, assisted: { 'daily-2026-12-20': 9, 'campaign-2026-12-21': 3, 'daily-x': 1, 'daily-2026-02-30': 1 }, onTime });
  expect(v).toEqual({
    'crates.punctual': 15, 'crates.daily-habit': 8, 'crates.perfect-week': 2,
    'crates.regular': 22, 'crates.week-complete': 3, 'crates.sunday-best': 3,
  });
});

test('the shared levels count the ratings and solvers the server reports', async () => {
  const store = storeWith(world());
  store.absorb({ community: { solvers: 11, liked: 3 } });
  await store.check();
  expect(store.earned('crates.crowd-pleaser')).toBe(2);
  expect(store.earned('crates.critics-choice')).toBe(1);
});

function play(rows: string[], moves: string, store = storeWith(world())) {
  const L = parseLevel(rows);
  const tracker = createAttemptTracker(L, store);
  tracker.start();
  let S = L.start;
  const states = [S];
  for (const m of moves) {
    if (m === 'u') { states.pop(); S = states[states.length - 1]; tracker.undo(); continue; }
    const r = step(L, S, DIR_LIST.indexOf({ r: 'right', l: 'left', u: 'up', d: 'down' }[m as 'r'] ?? m));
    if (!r) throw new Error('blocked: ' + m);
    tracker.move(r.ev);
    S = r.state;
    states.push(S);
  }
  return { store, tracker };
}

test('moves count teleports, filled holes, locks, doors and the longest slide', () => {
  const store = storeWith(world());
  play(['#########', '#@ 1  1 #', '#########'], 'rr', store); // onto the teleporter, then one more
  play(['#######', '#@$O .#', '#######'], 'r', store);
  play(['#######', '#@k H .#', '#######'], 'rrr', store);
  play(['#######', '#@xX .#', '#######'], 'rr', store);
  play(['#########', '#@$~~~ .#', '#########'], 'r', store);
  expect([store.counter(C.teleport), store.counter(C.fill), store.counter(C.lock), store.counter(C.door)]).toEqual([1, 1, 1, 1]);
  expect(store.counter(C.slide)).toBe(4);
});

test('repainting counts per box and attempt, and undo takes a paint back', () => {
  const { store } = play(['########', '#@$pq .#', '########'], 'rrur');
  expect(store.counter(C.repaint)).toBe(2);
  expect(store.counter(C.undo)).toBe(1);
  const again = play(['#########', '#@$pqp .#', '#########'], 'rrr');
  expect(again.store.counter(C.repaint)).toBe(3);
});

test('a level left in the middle keeps how often its boxes were painted, and counts nothing twice', () => {
  const rows = ['#########', '#@$pqp .#', '#########'];
  const L = parseLevel(rows), right = DIR_LIST.indexOf('right');
  const evs: any[] = [];
  let S = L.start;
  for (let i = 0; i < 3; i++) { const r = step(L, S, right)!; evs.push(r.ev); S = r.state; }
  const store = storeWith(world());
  const t = createAttemptTracker(L, store);
  t.start();
  t.resume(false, evs.slice(0, 2)); // painted twice before the level was left
  expect([store.counter(C.repaint), store.counter(C.slide)]).toEqual([0, 0]); // (counted back then)
  t.move(evs[2]);
  expect(store.counter(C.repaint)).toBe(3);
  t.undo(2); // back to before the second one
  t.move(evs[1]);
  t.move(evs[2]);
  expect(store.counter(C.repaint)).toBe(3);
});

test('wins count streaks, restarts, the stuck warning and the time of day', () => {
  const store = storeWith(world());
  const t = createAttemptTracker(parseLevel(['#####', '#@$.#', '#####']), store);
  const hard = level('h', 10, 3), master = level('m', 10, 5);
  const win = (over: object = {}) => t.win({ def: hard, moves: 10, usedUndo: false, usedTip: false, flawless: true, hour: 12, ...over });
  t.start();
  win();
  win();
  expect([store.counter(C.flawlessStreak), store.counter(C.noHelpStreak)]).toEqual([2, 2]);
  win({ flawless: false, usedTip: true });
  win();
  expect([store.counter(C.flawlessStreak), store.counter(C.noHelpStreak)]).toEqual([2, 2]);
  expect([store.local(C.flawlessStreak), store.local(C.noHelpStreak)]).toEqual([1, 1]);
  win({ def: level('e', 10, 1), usedTip: true }); // an easy level leaves the run without tips alone
  expect(store.local(C.noHelpStreak)).toBe(1);

  // restarts only count when moves were given up on, and a win after them counts for Stubborn
  t.start();
  for (let i = 0; i < 3; i++) { t.move({ path: [] }); t.start(); }
  t.start();
  t.stuck();
  win({ def: master, moves: 36, hour: 2 }); // three times the 12 moves for 3 stars
  expect([store.counter(C.stubborn), store.counter(C.dontPanic), store.counter(C.cleanMaster)]).toEqual([3, 1, 0]);
  expect([store.counter(C.scenic), store.counter(C.night)]).toEqual([1, 1]);
  t.start();
  win({ def: master });
  expect(store.counter(C.cleanMaster)).toBe(1);
});
