import { createRoot, createSignal } from 'solid-js';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Game } from '../shared/games';
import { myGames, type Lists } from '../shared/my-games';
import type { GameHome, GameView, Today } from './game';
import { carryOn, todayOf, useHome, type Shown } from './pick';

const mocks = vi.hoisted(() => ({ openHome: vi.fn(), played: {} as Record<string, number> }));
vi.mock('./game', async (original) => ({ ...(await original<object>()), openHome: mocks.openHome }));
vi.mock('../shared/last-played', () => ({ lastPlayed: () => mocks.played }));

const game = (id: string): Game => ({ id, title: id.toUpperCase(), path: `/${id}` });
const GAMES = ['a', 'b', 'c', 'd'].map(game);

describe('the choices', () => {
  const view = (today: Today, done = 0): GameView => ({ ready: true, next: null, done, total: 9, today, todayHref: '', tier: null, streak: 0 });
  const shown = (...views: (GameView | null)[]): Shown[] => views.map((v, i) => ({ game: GAMES[i]!, id: GAMES[i]!.id, title: '', path: '', view: v }));

  test('today: how many are solved, the marks with the solved first, and what waits', () => {
    expect(todayOf(shown(view('solved'), view('open'), view('none'), null))).toEqual({ solved: 1, total: 4, none: false, marks: ['solved', 'open', 'none', 'none'], next: ['b'] });
    expect(todayOf(shown(null, view('open'), view('solved'), view('open')))).toMatchObject({ marks: ['solved', 'open', 'open', 'none'], next: ['b', 'd'] });
    expect(todayOf(shown(view('none'), null))).toMatchObject({ solved: 0, none: true, next: [] });
    expect(todayOf(shown(view('solved')))).toMatchObject({ none: false, next: [] });
  });

  test('carry on: played last first, then what has progress, else the first game', () => {
    const games = shown(view('none'), view('none'), view('none'), view('none', 3));
    expect(carryOn(games, { c: 5, a: 9 }, 3)).toEqual(['a', 'c', 'd']);
    expect(carryOn(games, { c: 5, a: 9 }, 1)).toEqual(['a']);
    expect(carryOn(shown(view('none'), null), {}, 3)).toEqual(['a']);
    expect(carryOn(games, { hidden: 20, c: 5 }, 3)).toEqual(['c', 'd']); // a hidden game is not among those shown
    expect(carryOn([], { a: 1 }, 3)).toEqual([]);
  });
});

describe('the page', () => {
  /** A game's part whose answers the test gives. */
  function part(today: Today = 'none', done = 0, asking = false) {
    const [state, setState] = createSignal({ today, done, asking });
    const home: GameHome = {
      load: () => {}, ready: () => true, next: () => null, get done() { return state().done; }, total: 9, today: () => state().today,
      todayHref: '', todayTier: () => null, streak: () => 0, asking: () => state().asking,
    };
    return { home, set: (change: Partial<ReturnType<typeof state>>) => setState((s) => ({ ...s, ...change })) };
  }

  let answer: Record<string, (home: GameHome | null) => Promise<void>>;
  let dispose = () => {};
  const flush = async () => { await vi.advanceTimersByTimeAsync(0); };
  function open(games: () => Game[] = () => GAMES) {
    return createRoot((end) => { dispose = end; return useHome(games); });
  }
  const ids = (l: Shown[]) => l.map((g) => g.id);
  const grouped = (h: ReturnType<typeof useHome>) => { const g = h.groups(); return [ids(g.favorites), ids(g.more), ids(g.hidden)]; };
  const fromAccount = async (part: Partial<Lists>) => { myGames.absorb(myGames.lists(), { favorites: [], hidden: [], at: 0, owner: '', ...part }); await flush(); };

  beforeEach(async () => {
    vi.useFakeTimers();
    mocks.played = {};
    answer = {};
    mocks.openHome.mockReset().mockImplementation((id: string) => new Promise((done) => { answer[id] = async (home) => { done(home); await flush(); }; }));
    await fromAccount({}); // the app's one store, as on a device never edited
  });
  afterEach(() => { dispose(); vi.useRealTimers(); });

  test('settles once all have answered, a failed one too', async () => {
    const h = open();
    expect([h.settled(), h.shown().map((g) => g.view)]).toEqual([false, [null, null, null, null]]);
    await answer.a!(part('open').home);
    await answer.b!(null);
    await answer.c!(part('solved').home);
    expect(h.settled()).toBe(false);
    const late = part('none', 0, true); // loaded, but the server has yet to say whether there is a challenge
    await answer.d!(late.home);
    expect(h.settled()).toBe(false);
    late.set({ today: 'open', asking: false });
    expect(h.settled()).toBe(true);
    expect(h.today()).toEqual({ solved: 1, total: 4, none: false, marks: ['solved', 'open', 'open', 'none'], next: ['a', 'd'] });
  });

  test('settles after two seconds, counted from the list of games and not from an answer', async () => {
    const [games, setGames] = createSignal<Game[]>([]);
    const h = open(games);
    await vi.advanceTimersByTimeAsync(5000);
    expect(h.settled()).toBe(false);
    setGames(GAMES);
    await vi.advanceTimersByTimeAsync(1500);
    await answer.a!(part('open').home);
    await vi.advanceTimersByTimeAsync(499);
    expect(h.settled()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect([h.settled(), h.today().next]).toEqual([true, ['a']]);
  });

  test('a game that answers after that fills in, and nothing changes its place', async () => {
    const h = open();
    const b = part('open', 2);
    await answer.b!(b.home);
    await vi.advanceTimersByTimeAsync(2000);
    const groups = grouped(h);
    expect([h.today().marks, h.today().next, h.carry()]).toEqual([['open', 'none', 'none', 'none'], ['b'], ['b']]);

    mocks.played = { d: 7 };
    await answer.a!(part('solved', 5).home);
    await answer.c!(part('open', 5).home);
    expect(h.shown()[0]).toMatchObject({ id: 'a', view: { today: 'solved', done: 5 } });
    expect(h.today()).toEqual({ solved: 1, total: 4, none: false, marks: ['open', 'solved', 'open', 'none'], next: ['b'] });
    expect([h.carry(), grouped(h)]).toEqual([['b'], groups]);

    b.set({ today: 'solved' });
    expect([h.today().solved, h.today().next]).toEqual([2, ['b']]);
  });

  test('nothing waited when it settled: the first late one that does is offered, and that stays', async () => {
    const h = open();
    await vi.advanceTimersByTimeAsync(2000);
    expect(h.today()).toMatchObject({ solved: 0, none: true, next: [] });
    await answer.b!(part('solved').home);
    expect(h.today()).toMatchObject({ solved: 1, none: false, next: [] });
    const c = part('open');
    await answer.c!(c.home);
    expect(h.today().next).toEqual(['c']);
    await answer.a!(part('open').home);
    c.set({ today: 'solved' });
    expect(h.today().next).toEqual(['c']);
  });

  test('a game that never answers holds nothing up twice, one shown again is waited for', async () => {
    myGames.toggleHidden('b');
    const h = open();
    await vi.advanceTimersByTimeAsync(2000);
    h.rearrange();
    expect(h.settled()).toBe(true);
    myGames.toggleHidden('b');
    h.rearrange();
    expect(h.settled()).toBe(false);
    await answer.b!(part('open').home); // the others still say nothing
    expect([h.settled(), h.today().next]).toEqual([true, ['b']]);
  });

  test('one game\'s answer does not work out the others again', async () => {
    const h = open();
    const a = part('open'), today = vi.fn(a.home.today);
    await answer.a!({ ...a.home, today });
    const reads = today.mock.calls.length;
    expect(reads).toBeGreaterThan(0);
    await answer.b!(part('solved').home);
    await vi.advanceTimersByTimeAsync(2000);
    await answer.c!(part('open').home);
    expect([h.today().solved, h.today().next]).toEqual([1, ['a']]);
    expect(today).toHaveBeenCalledTimes(reads);
  });

  test('a hidden game is not loaded and does not count until it is shown again', async () => {
    myGames.toggleHidden('b');
    const h = open();
    expect(mocks.openHome.mock.calls.flat()).toEqual(['a', 'c', 'd']);
    expect(h.groups().hidden[0]).toMatchObject({ id: 'b', view: null });
    for (const id of ['a', 'c', 'd']) await answer[id]!(part('open').home);
    expect([h.settled(), h.today().total]).toEqual([true, 3]);

    myGames.toggleHidden('b');
    await flush();
    expect([h.today().total, mocks.openHome.mock.calls.length]).toEqual([3, 3]);
    h.rearrange();
    expect(mocks.openHome.mock.calls.flat()).toEqual(['a', 'c', 'd', 'b']);
    expect([h.settled(), h.today().total]).toEqual([false, 4]);
    await answer.b!(part('open').home);
    expect([h.settled(), h.today().next]).toEqual([true, ['a', 'b', 'c', 'd']]);
  });

  test('with all games hidden there is nothing to wait for', async () => {
    for (const g of GAMES) myGames.toggleHidden(g.id);
    const h = open();
    expect([h.settled(), h.shown(), h.carry(), h.today().total]).toEqual([true, [], [], 0]);
  });

  test('the lists of the player signed in before give way to the account\'s, also when they were edited', async () => {
    await fromAccount({ owner: 'one', at: 5, hidden: ['a'] });
    const h = open();
    expect(h.groups().hidden.map((g) => g.id)).toEqual(['a']);
    await fromAccount({ owner: 'two', at: 3, favorites: ['c'] });
    expect([h.groups().hidden, h.groups().favorites.map((g) => g.id)]).toEqual([[], ['c']]);
  });

  test('lists from the account that come after settling wait for rearrange()', async () => {
    const h = open();
    for (const g of GAMES) await answer[g.id]!(part('open').home);
    await fromAccount({ favorites: ['c'], hidden: ['a'], at: 5, owner: 'me' });
    expect([grouped(h), h.today().next]).toEqual([[[], ['a', 'b', 'c', 'd'], []], ['a', 'b', 'c', 'd']]);
    h.rearrange();
    expect([grouped(h), h.today().next, h.settled()]).toEqual([[['c'], ['b', 'd'], ['a']], ['c', 'b', 'd'], true]);
  });

  test('before settling they are used at once, but only on a device never edited', async () => {
    const h = open();
    await fromAccount({ favorites: ['c'], at: 5, owner: 'me' });
    expect(grouped(h)).toEqual([['c'], ['a', 'b', 'd'], []]);
    dispose();

    const edited = open();
    await fromAccount({ favorites: ['d'], at: 9, owner: 'me' });
    expect([edited.settled(), grouped(edited)]).toEqual([false, [['c'], ['a', 'b', 'd'], []]]);
  });

  test('an edit made before settling moves nothing, nor does the account\'s answer to it', async () => {
    const h = open();
    myGames.toggleFavorite('d');
    await flush();
    await fromAccount({ ...myGames.lists(), owner: 'me' });
    expect(grouped(h)).toEqual([[], ['a', 'b', 'c', 'd'], []]);
    h.rearrange();
    expect(grouped(h)).toEqual([['d'], ['a', 'b', 'c'], []]);
  });
});
