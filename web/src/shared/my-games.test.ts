import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { arrange, createMyGames, type Lists } from './my-games';

const KEY = 'games.my-games';
const EMPTY: Lists = { favorites: [], hidden: [], at: 0, owner: '' };
const lists = (part: Partial<Lists>): Lists => ({ ...EMPTY, ...part });

beforeEach(() => localStorage.clear());
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('arrange', () => {
  const games = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));
  const ids = (l: { id: string }[]) => l.map((g) => g.id);

  test('favorites as starred, the rest and the hidden as listed; unknown ids are left out', () => {
    const a = arrange(games, { favorites: ['d', 'b', 'x'], hidden: ['e', 'b'] });
    expect([ids(a.favorites), ids(a.more), ids(a.hidden)]).toEqual([['d'], ['a', 'c'], ['b', 'e']]);
  });

  test('the order of the stars, not of the games', () => {
    expect(ids(arrange(games, { favorites: ['c', 'a'], hidden: [] }).favorites)).toEqual(['c', 'a']);
  });
});

describe('the store', () => {
  test('a star taken and given again goes to the end', () => {
    const m = createMyGames();
    m.toggleFavorite('a');
    m.toggleFavorite('b');
    m.toggleFavorite('a');
    expect(m.isFavorite('a')).toBe(false);
    m.toggleFavorite('a');
    expect(m.lists().favorites).toEqual(['b', 'a']);
    expect(createMyGames().lists()).toEqual(m.lists()); // and it is stored
  });

  test('hiding a favorite and showing it again leaves the favorites as they were', () => {
    const m = createMyGames();
    m.toggleFavorite('a');
    m.toggleFavorite('b');
    m.toggleHidden('a');
    expect([m.isHidden('a'), m.lists().favorites]).toEqual([true, ['a', 'b']]);
    m.toggleHidden('a');
    expect([m.isHidden('a'), m.lists().favorites]).toEqual([false, ['a', 'b']]);
  });

  test('an id this app does not know is kept', () => {
    localStorage.setItem(KEY, JSON.stringify(lists({ favorites: ['newer'], hidden: ['typo'], at: 5 })));
    const m = createMyGames();
    m.toggleFavorite('a');
    m.toggleHidden('b');
    expect([m.lists().favorites, m.lists().hidden]).toEqual([['newer', 'a'], ['typo', 'b']]);
  });

  test('edited only after an edit, and the listeners hear edits but no answers', () => {
    const m = createMyGames(), heard = vi.fn();
    m.onChange(heard);
    m.absorb(m.lists(), lists({ owner: 'me' }));
    expect([m.edited(), heard.mock.calls.length]).toEqual([false, 0]);
    m.toggleHidden('a');
    expect([m.edited(), heard.mock.calls.length]).toEqual([true, 1]);
  });

  test('the time grows within one millisecond and with the clock set back', () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1000);
    const m = createMyGames();
    m.toggleFavorite('a');
    m.toggleFavorite('b');
    expect(m.lists().at).toBe(1001);
    clock.mockReturnValue(10);
    m.toggleFavorite('c');
    expect(m.lists().at).toBe(1002);
  });

  test.each(['{"favorites":["a"', '{"favorites":["a"]}', '{"favorites":"a","hidden":[],"at":1,"owner":""}', 'null', '7'])('%s reads as empty lists', (stored) => {
    localStorage.setItem(KEY, stored);
    expect(createMyGames().lists()).toEqual(EMPTY);
  });
});

describe('absorb', () => {
  const answer = lists({ favorites: ['z'], hidden: ['y'], at: 3, owner: 'me' });

  test('takes the lists, the time and the owner', () => {
    const m = createMyGames();
    m.toggleFavorite('a');
    m.absorb(m.lists(), answer); // also an older time: the server took a time in the future as now
    expect(m.lists()).toEqual(answer);
    expect(createMyGames().lists()).toEqual(answer);
  });

  test.each(['', 'me'])('an edit made while "%s" lists were on their way stays, with the owner of the answer', (owner) => {
    const m = createMyGames();
    m.absorb(m.lists(), lists({ owner }));
    const sent = m.lists();
    m.toggleFavorite('a');
    const at = m.lists().at;
    m.absorb(sent, answer);
    expect(m.lists()).toEqual(lists({ favorites: ['a'], at, owner: 'me' }));
  });

  test("another account's lists are replaced all the same", () => {
    const m = createMyGames();
    m.absorb(m.lists(), lists({ favorites: ['theirs'], at: 1, owner: 'them' }));
    const sent = m.lists();
    m.toggleFavorite('a');
    m.absorb(sent, answer);
    expect(m.lists()).toEqual(answer);
  });
});

describe('syncing', () => {
  const added: [EventTarget, string, EventListener][] = [];

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    // each test watches anew: the listeners of the one before must go
    for (const target of [window, document] as EventTarget[]) {
      const add = target.addEventListener.bind(target);
      vi.spyOn(target, 'addEventListener').mockImplementation((type: string, f: any) => { added.push([target, type, f]); add(type, f); });
    }
  });
  afterEach(() => { for (const [target, type, f] of added.splice(0)) target.removeEventListener(type, f); });

  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  const mine = lists({ owner: 'me' });

  async function start(fetch: (url: string, init?: RequestInit) => Promise<Response>, signedIn = true) {
    const stub = vi.fn(fetch);
    vi.stubGlobal('fetch', stub);
    localStorage.setItem('games.account.providers', '["google"]');
    if (signedIn) localStorage.setItem('games.account', '[{"provider":"google","name":"","email":""}]');
    const { myGames, watchMyGames } = await import('./my-games');
    watchMyGames();
    await vi.advanceTimersByTimeAsync(0);
    return { myGames, fetch: stub };
  }
  const posted = (fetch: { mock: { calls: unknown[][] } }) =>
    fetch.mock.calls.flatMap(([, init]) => ((init as RequestInit | undefined)?.method === 'POST' ? [JSON.parse((init as RequestInit).body as string)] : []));

  test('signed out, nothing is asked', async () => {
    const { myGames, fetch } = await start(async () => reply(mine), false);
    myGames.toggleFavorite('a');
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(5000);
    expect(fetch).not.toHaveBeenCalled();
  });

  test('a device never edited sends no lists and takes those of the account', async () => {
    const theirs = lists({ favorites: ['hive'], at: 7, owner: 'me' });
    const { myGames, fetch } = await start(async () => reply(theirs));
    expect(fetch.mock.calls.map(([url, init]) => [url, init?.method])).toEqual([['/api/account/games', undefined]]);
    await vi.waitFor(() => expect(myGames.lists()).toEqual(theirs));
  });

  test('edits go out together after the delay, with all four fields', async () => {
    const { myGames, fetch } = await start(async (_, init) => (init?.method ? new Response(init.body as string) : reply(mine)));
    await vi.waitFor(() => expect(myGames.lists().owner).toBe('me'));
    myGames.toggleFavorite('a');
    myGames.toggleHidden('b');
    await vi.advanceTimersByTimeAsync(1499);
    expect(posted(fetch)).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(posted(fetch)).toEqual([{ favorites: ['a'], hidden: ['b'], at: myGames.lists().at, owner: 'me' }]);
  });

  test('an edit while a sync is on its way survives the answer and goes out next', async () => {
    let answer!: (r: Response) => void;
    const { myGames, fetch } = await start(() => new Promise((done) => { answer = done; }));
    myGames.toggleFavorite('a');
    answer(reply(lists({ favorites: ['old'], at: 1, owner: 'me' })));
    await vi.advanceTimersByTimeAsync(1500);
    expect(myGames.lists().favorites).toEqual(['a']);
    expect(posted(fetch)).toMatchObject([{ favorites: ['a'], owner: 'me' }]);
  });

  test('offline keeps the lists, and they go out when the network is back', async () => {
    let online = false;
    const { myGames, fetch } = await start(async (_, init) => {
      if (!online) throw new TypeError('offline');
      return new Response(init!.body as string);
    });
    myGames.toggleFavorite('a');
    await vi.advanceTimersByTimeAsync(1500);
    expect(myGames.lists().favorites).toEqual(['a']);
    online = true;
    fetch.mockClear();
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(posted(fetch)).toMatchObject([{ favorites: ['a'] }]);
  });

  test.each([
    ['a login page', () => new Response('<html>')],
    ['another shape', () => reply({ favorites: [], hidden: [] })],
    ['an error', () => reply(mine, 500)],
  ])('%s changes nothing', async (_, respond) => {
    localStorage.setItem(KEY, JSON.stringify(lists({ favorites: ['a'], at: 2 })));
    const { myGames, fetch } = await start(async () => respond());
    expect(fetch).toHaveBeenCalled();
    expect(myGames.lists()).toEqual(lists({ favorites: ['a'], at: 2 }));
  });

  test('401: signed out elsewhere, the lists stay', async () => {
    localStorage.setItem(KEY, JSON.stringify(lists({ favorites: ['a'], at: 2, owner: 'me' })));
    const { myGames } = await start(async (url) =>
      (url === '/api/auth/providers' ? reply({ providers: ['google'] }) : new Response('', { status: 401 })));
    const { signedIn } = await import('./account');
    await vi.waitFor(() => expect(signedIn()).toBe(false));
    expect(myGames.lists().favorites).toEqual(['a']);
  });
});
