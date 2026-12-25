// Two tabs of the app on one storage: neither may take away what the other wrote. A tab learns of the other's change
// from the storage event (`tell`), and without it (not heard yet) before it writes itself.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createAchievements } from '../achievements/store';
import { createArcade } from '../bubbles/state/arcade';
import { createEndless as bubblesEndless } from '../bubbles/state/endless';
import { createMine as bubblesMine } from '../bubbles/state/mine';
import { createSave as bubblesSave } from '../bubbles/state/save';
import { createEndless as cratesEndless } from '../crates/state/endless';
import { createMine as cratesMine } from '../crates/state/mine';
import { createSave as cratesSave } from '../crates/state/save';
import { createEndless as escapeEndless } from '../escape/state/endless';
import { createMine as escapeMine } from '../escape/state/mine';
import { KEY as ESCAPE } from '../escape/state/save';
import { createEndless as hiveEndless } from '../hive/state/endless';
import { createMine as hiveMine } from '../hive/state/mine';
import { createProgress } from '../hive/state/progress';
import { createSave as hiveSave } from '../hive/state/save';
import { createEndless as jewelsEndless } from '../jewels/state/endless';
import { createMine as jewelsMine } from '../jewels/state/mine';
import { createSave as jewelsSave } from '../jewels/state/save';
import { createMyGames } from './my-games';
import { onSynced } from './synced';

beforeEach(() => localStorage.clear());
afterEach(() => { vi.restoreAllMocks(); });

/** What the browser tells every other tab after a change. */
const tell = (key: string) => window.dispatchEvent(new StorageEvent('storage', { key, storageArea: localStorage }));

const level = (id: string) => ({ id, n: 1, par: 5, stars: [1, 2, 3] }) as never;
const saves = [
  ['Crates', 'games.crates.v2', () => { const s = cratesSave(); return { s, win: (id: string) => void s.recordWin(level(id), 5, false) }; }],
  ['Bubbles', 'games.bubbles.v2', () => { const s = bubblesSave(); return { s, win: (id: string) => void s.recordWin(level(id), 5, 5, false) }; }],
  ['Hive', 'games.hive.v1', () => { const s = hiveSave(); return { s, win: (id: string) => void s.recordWin({ id, stars: [2, 1], par: 60 }, 0, 30) }; }],
  ['Jewels', 'games.jewels.v1', () => { const s = jewelsSave(); return { s, win: (id: string) => void s.recordWin(level(id), 5, 5, false) }; }],
  ['Escape', ESCAPE, () => { const s = cratesSave(undefined, ESCAPE); return { s, win: (id: string) => void s.recordWin(level(id), 5, false) }; }],
] as const;

describe.each(saves)('%s: results', (_, key, open) => {
  test('a win in each tab: both are kept', () => {
    const a = open(), b = open();
    a.win('one');
    b.win('two');
    const again = open().s;
    expect([again.best('one') != null, again.best('two') != null, again.flawless('one')]).toEqual([true, true, true]);
  });

  test("the other tab's win shows here at once, without writing anything back", () => {
    const a = open(), b = open(), heard = vi.fn(), off = onSynced(heard);
    a.win('one');
    const write = vi.spyOn(Storage.prototype, 'setItem');
    tell(key);
    expect(b.s.best('one')).toBeDefined();
    expect(heard).toHaveBeenCalled(); // so what it reaches comes without a second banner
    expect(write).not.toHaveBeenCalled();
    off();
  });
});

const made = { rows: ['1'], par: 3, tier: 2, label: 'Medium', score: 1, pushes: 1, used: [], exact: true, cols: 9, seed: 1, shots: 5, marks: [], lines: [] };
const worker = () => {
  const w = { terminate() {}, onmessage: null as any, onerror: null as any, postMessage() { setTimeout(() => w.onmessage?.({ data: { type: 'done', level: made } })); } };
  return w;
};
const endlesses = [
  ['Crates', 'games.crates.endless.v1', () => cratesEndless(undefined, worker, 1)],
  ['Bubbles', 'games.bubbles.endless.v1', () => bubblesEndless(undefined, worker, 1)],
  ['Hive', 'games.hive.endless.v1', () => hiveEndless(undefined, worker, 1)],
  ['Jewels', 'games.jewels.endless.v1', () => jewelsEndless(undefined, worker, 1)],
  ['Escape', 'games.escape.endless.v1', () => escapeEndless(undefined, worker, 1)],
] as const;

describe.each(endlesses)('%s: Endless', (_, key, open) => {
  const make = async (e: ReturnType<typeof open>) => (await e.generate(e.random() as never).promise)!;

  test('a level made in each tab: both are kept, each with a number of its own', async () => {
    const a = open(), b = open();
    const one = await make(a), two = await make(b);
    expect(open().list().map((l) => [l.id, l.n])).toEqual([[two.id, 2], [one.id, 1]]);
    tell(key);
    expect(a.list().map((l) => l.id)).toEqual([two.id, one.id]);
  });

  test("a level made here does not undo the other tab's choices", async () => {
    const a = open(), b = open();
    a.setRange([3, 3]);
    await make(b);
    expect(open().range()).toEqual([3, 3]);
  });
});

const cells = { w: 3, h: 2, rows: ['heE', 'eeh'], marks: ['.nn', 'nn.'], lines: [] };
const field = { rows: ['####', '#..1', '####'], blocks: ['....', '.A..', '....'], kinds: ['A1'], exits: [] };
const mines = [
  ['Crates', 'games.crates.mine.v1', () => { const m = cratesMine(); return { m, make: (n: string) => m.create(n, ['###']), edit: (id: string, n: string) => m.update(id, n, ['###']) }; }],
  ['Bubbles', 'games.bubbles.mine.v1', () => { const m = bubblesMine(); return { m, make: (n: string) => m.create(n, ['1'], 1), edit: (id: string, n: string) => m.update(id, n, ['1'], 1, false) }; }],
  ['Hive', 'games.hive.mine.v1', () => { const m = hiveMine(); return { m, make: (n: string) => m.create(n, cells as never), edit: (id: string, n: string) => m.update(id, n, cells as never) }; }],
  ['Jewels', 'games.jewels.mine.v1', () => { const m = jewelsMine(), made = { rows: ['ab'], colors: 5, seed: 1, goals: {} } as never; return { m, make: (n: string) => m.create(n, made), edit: (id: string, n: string) => m.update(id, n, made) }; }],
  ['Escape', 'games.escape.mine.v1', () => { const m = escapeMine(); return { m, make: (n: string) => m.create(n, field), edit: (id: string, n: string) => m.update(id, n, field) }; }],
] as const;

describe.each(mines)('%s: own levels', (_, key, open) => {
  const names = (t: ReturnType<typeof open>) => t.m.list().map((l) => l.name).sort();

  test('a level made in each tab: both are kept', () => {
    const a = open(), b = open();
    a.make('one');
    b.make('two');
    expect(names(open())).toEqual(['one', 'two']);
    tell(key);
    expect(names(a)).toEqual(['one', 'two']);
  });

  test('a level deleted in one tab stays deleted, whatever the other does', () => {
    const a = open(), l = a.make('one'), b = open();
    a.m.remove(l.id);
    expect(b.edit(l.id, 'renamed')).toBe(false);
    b.make('two');
    expect(names(open())).toEqual(['two']);
  });
});

test('Hive: a level in play is kept beside the one of the other tab, and stays away once cleared', () => {
  const lv = (id: string) => ({ id, rows: ['h'], marks: ['.'], lines: [] }), play = { open: Uint8Array.from([1]), mistakes: 0 };
  const a = createProgress(), b = createProgress();
  a.store(lv('one'), play, 1);
  b.store(lv('two'), play, 1);
  expect([createProgress().inProgress('one'), createProgress().inProgress('two')]).toEqual([true, true]);
  a.clear('one');
  tell('games.hive.progress');
  expect(b.inProgress('one')).toBe(false);
  b.store(lv('two'), play, 2);
  expect(createProgress().inProgress('one')).toBe(false);
});

test('Bubbles: Zen points and Rush runs of both tabs add up; a board started over does not come back', () => {
  const board = { rows: ['1'], rng: 1, seg: 2, cur: 1, next: 1, shots: 1, points: 0, tier: 1 };
  const send = vi.fn(), a = createArcade(undefined, send), b = createArcade(undefined, send);
  a.addZen(30, board);
  b.addZen(50, board);
  a.recordRush(40_000);
  expect(b.recordRush(20_000)).toBe(false);
  expect([createArcade().zenTotal(), createArcade().rushBest()]).toEqual([80, 40_000]);
  a.clearZenBoard();
  tell('games.bubbles.arcade.v1');
  expect(b.zenBoard()).toBeNull();
  b.recordRush(50_000);
  expect(createArcade().zenBoard()).toBeNull();
});

test('achievements: what both tabs count adds up, and a streak that ended stays ended', () => {
  const a = createAchievements(() => false);
  a.setLocal('streak', 4);
  const b = createAchievements(() => false);
  a.bump('x.moves', 3);
  a.setLocal('streak', 0);
  b.bump('x.moves', 2);
  const again = createAchievements(() => false);
  expect([again.counter('x.moves'), again.local('streak')]).toEqual([5, 0]);
  const write = vi.spyOn(Storage.prototype, 'setItem');
  tell('games.achievements.v1');
  expect(a.counter('x.moves')).toBe(5);
  expect(write).not.toHaveBeenCalled(); // no tab answers the other
});

test('my games: a favorite in each tab, both are there', () => {
  const a = createMyGames(), b = createMyGames();
  a.toggleFavorite('crates');
  b.toggleFavorite('hive');
  expect(createMyGames().lists().favorites).toEqual(['crates', 'hive']);
  tell('games.my-games');
  expect(a.lists().favorites).toEqual(['crates', 'hive']);
});

test('testing mode: starting its achievements over holds', () => {
  const a = createAchievements(() => true);
  a.bump('x.moves', 3);
  a.resetTest(true);
  expect(createAchievements(() => true).counter('x.moves')).toBe(0);
});

test('a full storage: what could not be written stays in this tab', () => {
  const s = bubblesSave(), e = bubblesEndless(undefined, worker, 1);
  e.setRange([1, 2]);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
  e.setRange([4, 4]);
  e.setOptions(e.options());
  s.recordWin(level('one'), 5, 5, false);
  expect([e.range(), s.best('one')]).toEqual([[4, 4], 5]);
});
