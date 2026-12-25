import { afterEach, expect, test, vi } from 'vitest';
import bubbles from '../bubbles/home';
import { LEVELS as BUBBLES } from '../bubbles/levels';
import { save as bubblesSave } from '../bubbles/state/save';
import crates from '../crates/home';
import { localToday } from '../crates/state/daily';
import { checkForUpdate } from '../crates/state/levels';
import escape from '../escape/home';
import { LEVELS as ESCAPE } from '../escape/levels';
import { save as escapeSave } from '../escape/state/save';
import hive from '../hive/home';
import { LEVELS as HIVE } from '../hive/levels';
import { save as hiveSave } from '../hive/state/save';
import jewels from '../jewels/home';
import { LEVELS as JEWELS } from '../jewels/levels';
import { save as jewelsSave } from '../jewels/state/save';
import { answered, gameHome, openHome, viewOf, type GameHome } from './game';

afterEach(() => vi.unstubAllGlobals());

type L = { id: string };
const levels: L[] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
/** A game whose player has done `done`, with today's challenge `daily`. */
const game = (done: string[], daily: string | null = null, missing: string[] = []) => gameHome<L, L & { date: string }>({
  path: '/game', levels: () => levels,
  save: { isDone: (l) => done.includes(l.id), onTime: () => false, nextUp: (list) => list.findIndex((l) => !done.includes(l.id)) },
  missing: (goal, l) => goal === 'stars' && missing.includes(l.id),
  daily: { refresh: () => {}, of: (date) => (daily ? { id: daily, date } : null), streak: () => 4, tier: () => 'Hard' },
});

test('continues with the next level, then with what is still missing, then nothing', () => {
  expect(viewOf(game(['a']))).toMatchObject({ next: { href: '/game/level/2', text: '2' }, done: 1, total: 3 });
  expect(viewOf(game(['a', 'b', 'c'], null, ['c']))!.next).toEqual({ href: '/game/level/3', text: '3' });
  expect(viewOf(game(['a', 'b', 'c']))!.next).toBeNull();
});

test('today is open, solved or not there', () => {
  expect(viewOf(game([], 'x'))).toMatchObject({ today: 'open', todayHref: `/game/daily/${localToday()}`, tier: 'Hard', streak: 4 });
  expect(viewOf(game(['x'], 'x'))!.today).toBe('solved');
  expect(viewOf(game([]))).toMatchObject({ today: 'none', todayHref: '/game#daily', tier: null });
});

test('a game that fails takes nothing with it', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(viewOf({ ...game([]), ready: () => { throw new Error('broken'); } })).toBeNull();
  expect(await openHome('x', { '../x/home.ts': async () => { throw new Error('did not load'); } })).toBeNull();
  expect(await openHome('unknown', {})).toBeNull();
  expect(await openHome('hive')).toBe(hive);
});

test('a game has answered once its levels and the word about today are there, or when it failed', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  let ready = false, today: string | null = null, arrive = () => {};
  const home = gameHome<L, L & { date: string }>({
    path: '/game', levels: () => levels, ready: () => ready, missing: () => false,
    save: { isDone: () => false, onTime: () => false, nextUp: () => 0 },
    daily: { refresh: () => new Promise<void>((done) => { arrive = done; }), of: (date) => (today ? { id: today, date } : null), streak: () => 0, tier: () => 'Hard' },
  });
  const said = (h: GameHome | null | undefined) => answered(h, viewOf(h));
  home.load();
  expect(said(home)).toBe(false);
  ready = true;
  expect(said(home)).toBe(false); // the server may still have one for today
  today = 'x';
  expect(said(home)).toBe(true); // the copy on the device has it: no need to wait for the server
  today = null;
  arrive();
  await vi.waitFor(() => expect(said(home)).toBe(true)); // there is none

  expect(said(undefined)).toBe(false);
  expect(said(null)).toBe(true);
  expect(said({ ...home, next: () => { throw new Error('broken'); } })).toBe(true);
});

test.each([
  { name: 'Bubbles', home: bubbles, path: '/bubbles', url: '/api/bubbles/daily', list: BUBBLES, win: () => bubblesSave.recordWin(BUBBLES[0], 1e6, 1, false) },
  { name: 'Hive', home: hive, path: '/hive', url: '/api/hive/daily', list: HIVE, win: () => hiveSave.recordWin(HIVE[0], 0, 10) },
  { name: 'Jewels', home: jewels, path: '/jewels', url: '/api/jewels/daily', list: JEWELS, win: () => jewelsSave.recordWin(JEWELS[0]!, 1e6, 1, false) },
  { name: 'Escape', home: escape, path: '/escape', url: '/api/escape/daily', list: ESCAPE, win: () => escapeSave.recordWin(ESCAPE[0], 3, false, false, false) },
])('$name tells its progress and today\'s challenge', async ({ home, path, url, list, win }) => {
  const date = localToday();
  vi.stubGlobal('fetch', vi.fn(async (u: string) => (u === url ? Response.json({ levels: [{ solution: [], ...list[1], id: 'today', date, theme: 'plain' }] }) : new Response('no', { status: 404 }))));
  expect(viewOf(home)).toMatchObject({ ready: true, done: 0, total: list.length, today: 'none', next: { href: `${path}/level/1`, text: '1' } });
  home.load();
  await vi.waitFor(() => expect(viewOf(home)).toMatchObject({ today: 'open', todayHref: `${path}/daily/${date}`, streak: 0 }));
  expect(home.todayTier()).toBeTruthy();
  win();
  expect(viewOf(home)).toMatchObject({ done: 1, next: { href: `${path}/level/2`, text: '2' } });
});

test('Crates has its levels once the server sent them', async () => {
  const campaign = ['c1', 'c2'].map((id) => ({ id, rows: ['####', '#@$.#'], par: 1, score: 1, tier: 1, label: 'Easy', mech: [] }));
  vi.stubGlobal('fetch', vi.fn(async (u: string) => (u === '/api/catalog' ? Response.json({ version: 'v1', campaign })
    : u === '/api/catalog/version' ? Response.json({ version: 'v1' }) : new Response('no', { status: 404 }))));
  await vi.waitFor(() => expect(crates.ready()).toBe(true));
  await checkForUpdate(); // whatever the first try found, the levels are there now
  crates.load();
  await vi.waitFor(() => expect(viewOf(crates)).toMatchObject({ done: 0, total: 2, next: { href: '/crates/level/1', text: '1' } }));
});
