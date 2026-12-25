import { Route, Router } from '@solidjs/router';
import { cleanup, fireEvent, render, screen, within } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import * as account from '../shared/account';
import { QuestionHost } from '../shared/ui/Question';
import { short } from './boards';
import { fmtTime, LeaderboardPage, type Board, type Entry } from './LeaderboardPage';

const entry = (rank: number, username: string, score: number, me = false): Entry => ({ rank, username, score, stars: 3, badges: 1, solved: 2, ...(me ? { me } : {}) });
const value = (rank: number, username: string, score: number, me = false): Entry => ({ ...entry(rank, username, score, me), stars: 0, badges: 0, solved: 0 });
/** The own entry as the server sends it: with the next player ahead. */
const own = (e: Entry, rank: number, username: string, behind: number): Entry => ({ ...e, next: { rank, username, behind } });
const none = (game: string, mode?: string, unit?: 'points' | 'ms'): Board => ({ game, mode, unit, levels: 3, entries: [], me: null });

type Server = { boards?: Board[] | (() => Board[] | Response | Promise<Board[]>); providers?: string[]; profile?: object | null; /** there is no list of games */ noGames?: boolean };
/** `profile`: whose account it is; null or none: nobody is signed in. */
async function serve(s: Server) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/leaderboard') {
      const got = await (typeof s.boards === 'function' ? s.boards() : s.boards ?? []);
      return got instanceof Response ? got : Response.json({ boards: got });
    }
    if (url === '/games.json' && !s.noGames) return Response.json(['crates', 'bubbles', 'hive', 'jewels'].map((id) => ({ id, title: id[0].toUpperCase() + id.slice(1), path: `/${id}`, icon: 'gem' })));
    if (url === '/api/auth/providers') return Response.json({ providers: s.providers ?? ['google'] });
    if (url === '/api/account') return s.profile ? Response.json({ identities: [{ provider: 'google', name: 'Ann', email: '' }], ...s.profile }) : new Response('{}', { status: 401 });
    if (url === '/api/account/username') return Response.json({ username: JSON.parse(String(init?.body)).username });
    return new Response('no', { status: 404 });
  }));
  await account.refreshAccount();
}

function page(path = '/leaderboard') {
  window.history.replaceState(null, '', path);
  render(() => <Router><Route path="/leaderboard" component={LeaderboardPage} /></Router>);
}
const over = vi.fn();
function overLevel(start: string) {
  window.history.replaceState(null, '', '/bubbles/rush');
  render(() => <><Router><Route path="*" component={() => <LeaderboardPage over={over} start={start} />} /></Router><QuestionHost /></>);
}
const podium = () => screen.findByRole('list', { name: 'The top three' });
const rows = () => within(screen.getByRole('list', { name: 'Everyone else' })).getAllByRole('listitem');
/** The picker's button, and the second one for the boards of a game. */
const picker = () => within(screen.getByRole('group', { name: 'Choose a game' })).getByRole('button');
const boardButton = () => screen.queryByRole('button', { name: /^Boards: / });
/** Opens the picker: its entries as [name, place, place in words]. */
function entries() {
  fireEvent.click(picker());
  return [...screen.getByRole('dialog', { name: 'Choose a game' }).querySelectorAll('.ui-pick')]
    .map((e) => [e.querySelector('.ui-fit')!.textContent, e.querySelector('.ui-pick-value')?.textContent ?? '', e.getAttribute('aria-label') ?? '']);
}
function choose(name: string) {
  fireEvent.click(picker());
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Choose a game' })).getByRole('button', { name: new RegExp(`^${name}\\b`) }));
}
function chooseBoard(name: string) {
  fireEvent.click(boardButton()!);
  fireEvent.click(screen.getByRole('menuitemradio', { name: new RegExp(`^${name}\\b`) }));
}
const jewels = ['classic', 'zen', 'rush', 'whirl', 'lanterns', 'dig'].map((mode): Board => ({ ...none('jewels', mode, 'points'), entries: [value(1, 'Ann', 9)], me: mode === 'zen' ? value(3, 'Bob', 5, true) : null }));

beforeEach(() => { over.mockClear(); vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); Element.prototype.scrollTo = vi.fn() as never; });

test('the first three stand on the podium, everyone else in the list, the own place comes first', async () => {
  const me = entry(4, 'Dee', 10, true);
  await serve({ boards: [{ game: 'overall', levels: 3, entries: [entry(1, 'Ann', 90), entry(2, 'Bob', 50), entry(2, 'Cid', 50), me], me: own(me, 2, 'Cid', 40) }], profile: { username: 'Dee' } });
  page();
  const steps = within(await podium()).getAllByRole('listitem');
  // second left, first in the middle; a shared second place leaves no third
  expect(steps.map((s) => s.getAttribute('aria-label'))).toEqual(['Place 2: Bob', 'Place 1: Ann', 'Place 2: Cid']);
  expect(steps.map((s) => s.dataset.rank)).toEqual(['2', '1', '2']);
  expect(rows()).toHaveLength(1);
  expect(rows()[0].getAttribute('aria-current')).toBe('true');
  expect(rows()[0].textContent).toContain('(you)');
  expect(within(rows()[0]).getByRole('img', { name: '3 stars' })).toBeTruthy();
  expect(within(rows()[0]).getByRole('img', { name: '1 badge' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'You are 4th' })).toBeTruthy();
  expect(screen.getByText('40 points to overtake Cid')).toBeTruthy();
  expect(screen.queryByText('Want to be on it?')).toBeNull();
});

test('a tap on one of the first three shows their stars, badges and levels', async () => {
  await serve({ boards: [{ game: 'overall', levels: 580, entries: [entry(1, 'Ann', 90)], me: null }] });
  page();
  fireEvent.click(within(await podium()).getByRole('button', { name: /^Ann, 90 points/ }));
  const about = screen.getByRole('dialog', { name: 'Ann' });
  expect(about.textContent).toContain('3 stars');
  expect(about.textContent).toContain('1 badge');
  expect(about.textContent).toContain('2 of 580 levels solved');
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('one player alone: the free steps say nothing, and there is no list', async () => {
  const me = entry(1, 'Ann', 90, true);
  await serve({ boards: [{ game: 'overall', levels: 3, entries: [me], me }], profile: { username: 'Ann' } });
  page();
  expect(within(await podium()).getAllByRole('listitem')).toHaveLength(1);
  expect(screen.getByRole('heading', { name: 'You are 1st' })).toBeTruthy();
  expect(screen.getByText('Nobody is ahead of you.')).toBeTruthy();
  expect(screen.queryByRole('list', { name: 'Everyone else' })).toBeNull();
  expect(screen.getAllByRole('button', { name: 'How points are counted' })).toHaveLength(1);
});

test('who is further down than the list goes stands at its end, after the dots', async () => {
  const top = Array.from({ length: 5 }, (_, i) => entry(i + 1, 'P' + i, 100 - i));
  await serve({ boards: [{ game: 'overall', levels: 1, entries: top, me: own(entry(150, 'Me', 1, true), 149, 'Zoe', 1) }], profile: { username: 'Me' } });
  page();
  await podium();
  expect(rows()).toHaveLength(3); // the dots are not read out
  expect(rows()[2].textContent).toContain('150');
  expect(document.querySelector('.board-gap')).toBeTruthy();
  // the next player is not in the list; the server names them
  expect(screen.getByText('1 point to overtake Zoe')).toBeTruthy();
});

test('an older server does not say who is ahead: a word in its place', async () => {
  await serve({ boards: [{ game: 'overall', levels: 1, entries: [entry(1, 'Ann', 9), entry(2, 'Me', 1, true)], me: entry(2, 'Me', 1, true) }], profile: { username: 'Me' } });
  page();
  expect(await screen.findByText('Every solved level takes you further up.')).toBeTruthy();
});

test('how points are counted is folded away', async () => {
  await serve({ boards: [{ game: 'overall', levels: 1, entries: [entry(1, 'Ann', 9)], me: null }] });
  page();
  const how = await screen.findByRole('button', { name: 'How points are counted' });
  expect(how.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByText(/adds up the scores/)).toBeNull();
  fireEvent.click(how);
  expect(how.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByText(/adds up the scores/)).toBeTruthy();
});

test("Bubbles' boards are chosen at a second button: Zen has points, Rush times, neither stars", async () => {
  const bob = value(2, 'Bob', 5000, true), cid = value(2, 'Cid', 95_500, true);
  await serve({
    boards: [none('overall'), none('crates'), none('bubbles'),
      { game: 'bubbles', mode: 'zen', unit: 'points', levels: 0, entries: [value(1, 'Ann', 1234567), bob], me: own(bob, 1, 'Ann', 1229567) },
      { game: 'bubbles', mode: 'rush', unit: 'ms', levels: 0, entries: [value(1, 'Ann', 3_725_000), cid], me: own(cid, 1, 'Ann', 5_100) }],
    profile: { username: 'Bob' },
  });
  page('/leaderboard#bubbles-zen');
  expect((await podium()).textContent).toContain('1,234,567');
  expect(within(await podium()).queryByRole('button')).toBeNull(); // nothing more to tell
  expect(screen.getByText('1,229,567 points to overtake Ann')).toBeTruthy();
  await vi.waitFor(() => expect(picker().textContent).toBe('Bubbles'));
  expect(boardButton()!.textContent).toBe('Zen');

  chooseBoard('Rush');
  await vi.waitFor(async () => expect((await podium()).textContent).toContain('1:02:05'));
  expect(location.hash).toBe('#bubbles-rush');
  expect(screen.getByText('0:06 more to overtake Ann')).toBeTruthy(); // rounded up: never "0:00 more"
  fireEvent.click(screen.getByRole('button', { name: 'How points are counted' }));
  expect(screen.getByText('The longest a player survived in Rush mode.')).toBeTruthy();

  choose('Crates');
  await vi.waitFor(() => expect(boardButton()).toBeNull()); // one board alone needs no button
});

test('the picker has everything and the games with a board, each with the own place on its main board', async () => {
  const me = entry(4, 'Bob', 10, true);
  await serve({ boards: [{ ...none('overall'), me: entry(7, 'Bob', 10, true) }, { ...none('crates'), me }, none('bubbles'), { ...none('bubbles', 'zen', 'points'), me: value(2, 'Bob', 5, true) }], profile: { username: 'Bob' } });
  page();
  await screen.findByText('Nobody is here yet');
  expect(entries()).toEqual([['Overall', '#7', 'Overall, place 7'], ['Crates', '#4', 'Crates, place 4'], ['Bubbles', '', '']]);
});

test('without a list of games the picker offers those of the boards', async () => {
  await serve({ boards: [none('overall'), none('crates'), none('bubbles'), none('bubbles', 'zen', 'points')], noGames: true });
  page();
  await screen.findByText('Nobody is here yet');
  expect(entries().map(([name]) => name)).toEqual(['Overall', 'crates', 'bubbles']);
});

test('choosing a game leads to its address; an address of a board opens it', async () => {
  await serve({ boards: [none('overall'), none('bubbles'), none('bubbles', 'rush', 'ms')] });
  page();
  await screen.findByText('Nobody is here yet');
  choose('Bubbles');
  await vi.waitFor(() => expect(picker().textContent).toBe('Bubbles'));
  expect(location.hash).toBe('#bubbles');
  expect(boardButton()!.textContent).toBe('Levels');

  cleanup();
  page('/leaderboard#bubbles-rush');
  await vi.waitFor(() => expect(boardButton()?.textContent).toBe('Rush'));
  expect(picker().textContent).toBe('Bubbles');
});

test("the list of a game's boards has each with the own place, the open one checked", async () => {
  await serve({ boards: [none('overall'), { ...none('jewels'), me: entry(12, 'Bob', 1, true) }, ...jewels], profile: { username: 'Bob' } });
  page('/leaderboard#jewels');
  await vi.waitFor(() => expect(boardButton()).toBeTruthy());
  fireEvent.click(boardButton()!);
  const items = within(screen.getByRole('menu', { name: 'Boards' })).getAllByRole('menuitemradio');
  expect(items.map((i) => i.textContent)).toEqual(['Levels #12', 'Classic', 'Zen #3', 'Rush', 'Whirl', 'Lanterns', 'Dig']);
  expect(items.map((i) => i.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false', 'false', 'false', 'false', 'false']);
  fireEvent.click(items[2]);
  expect(screen.queryByRole('menu')).toBeNull();
  await vi.waitFor(() => expect(boardButton()!.textContent).toBe('Zen'));
  expect(location.hash).toBe('#jewels-zen');
});

test('another game opens on its main board', async () => {
  await serve({ boards: [none('overall'), none('bubbles'), none('bubbles', 'zen', 'points'), none('jewels'), ...jewels] });
  page('/leaderboard#jewels-zen');
  await vi.waitFor(() => expect(boardButton()?.textContent).toBe('Zen'));
  choose('Bubbles');
  await vi.waitFor(() => expect(boardButton()!.textContent).toBe('Levels'));
  expect(location.hash).toBe('#bubbles');
});

test('over a level it starts on the board it is given, and choosing leaves the address alone', async () => {
  await serve({ boards: [none('overall'), none('crates'), none('bubbles'), none('bubbles', 'zen', 'points')] });
  overLevel('bubbles-zen');
  await vi.waitFor(() => expect(boardButton()?.textContent).toBe('Zen'));
  chooseBoard('Levels');
  await vi.waitFor(() => expect(boardButton()!.textContent).toBe('Levels'));
  choose('Crates');
  await vi.waitFor(() => expect(picker().textContent).toBe('Crates'));
  expect(location.pathname + location.hash).toBe('/bubbles/rush');
});

test("Hive's Legacy is a board of levels: with stars, badges and levels solved", async () => {
  const me = entry(2, 'Bob', 120, true);
  await serve({ boards: [none('overall'), none('hive'), { game: 'hive', mode: 'legacy', levels: 730, entries: [entry(1, 'Ann', 9000), me], me: own(me, 1, 'Ann', 8880) }], profile: { username: 'Bob' } });
  page('/leaderboard#hive-legacy');
  expect(within(await podium()).getAllByRole('button')).toHaveLength(2);
  expect(screen.getByText('8,880 points to overtake Ann')).toBeTruthy();
  expect(boardButton()!.textContent).toBe('Legacy');
});

test.each([['#nosuchgame', 'Ann', 'Overall'], ['#crates-blitz', 'Cid', 'Crates']])('a board in the address that does not exist (%s): the nearest one there is', async (hash, name, game) => {
  await serve({ boards: [{ game: 'overall', levels: 1, entries: [entry(1, 'Ann', 9)], me: null }, { game: 'crates', levels: 1, entries: [entry(1, 'Cid', 9)], me: null }] });
  page(`/leaderboard${hash}`);
  expect((await podium()).textContent).toContain(name);
  await vi.waitFor(() => expect(picker().textContent).toBe(game));
});

const others: Board = { game: 'overall', levels: 1, entries: [entry(1, 'Ann', 9)], me: null };

test('not signed in: one way to sign in is a link, several are a menu, and both come back here', async () => {
  await serve({ boards: [others] });
  page();
  expect(await screen.findByText('Want to be on it?')).toBeTruthy();
  const link = screen.getByRole('link', { name: 'Continue with Google' });
  expect(link.getAttribute('href')).toBe(`/api/auth/google/login?return=${encodeURIComponent('/leaderboard')}`);
  await serve({ boards: [others], providers: ['google', 'github'] });
  fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
  expect(screen.getAllByRole('menuitem').map((m) => m.getAttribute('aria-label'))).toEqual(['Continue with Google', 'Continue with GitHub']);
});

test('no username: it is chosen in the card, which then turns into the own place', async () => {
  let named = false;
  const me = entry(2, 'Bob', 4, true);
  await serve({ boards: () => [named ? { ...others, entries: [...others.entries, me], me: own(me, 1, 'Ann', 5) } : others], profile: {} });
  page();
  fireEvent.click(await screen.findByRole('button', { name: 'Choose a username' }));
  expect(screen.getByText('Your real name is never shown.')).toBeTruthy();
  // the cross closes it again without a name
  fireEvent.click(screen.getByRole('button', { name: 'Close, stay without a username' }));
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Choose a username' }));

  fireEvent.click(screen.getByRole('button', { name: 'Choose a username' }));
  fireEvent.input(screen.getByRole('textbox', { name: 'Username' }), { target: { value: 'Bob' } });
  named = true;
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('heading', { name: 'You are 2nd' })).toBeTruthy();
  expect(screen.queryByText('Want to be on it?')).toBeNull();
  expect((await podium()).textContent).toContain('(you)');
});

test('a username, but nothing solved yet: what it takes', async () => {
  await serve({ boards: [others, none('bubbles'), { ...none('bubbles', 'rush', 'ms'), entries: [value(1, 'Ann', 9000)] }], profile: { username: 'Bob' } });
  page();
  expect(await screen.findByText('Solve a level and you are on it.')).toBeTruthy();
  choose('Bubbles');
  await vi.waitFor(() => expect(boardButton()).toBeTruthy());
  chooseBoard('Rush');
  expect(await screen.findByText('Play Bubbles Rush and you are on it.')).toBeTruthy();
});

test('an empty board: one card, with the way to its game', async () => {
  await serve({ boards: [none('overall'), none('crates'), none('bubbles'), none('bubbles', 'zen', 'points')], profile: { username: 'Bob' } });
  page('/leaderboard#bubbles-zen');
  expect(await screen.findByText('Nobody is here yet')).toBeTruthy();
  expect(screen.getByText('Play Bubbles Zen and take the top step.')).toBeTruthy();
  await vi.waitFor(() => expect(screen.getByRole('link', { name: 'Play' }).getAttribute('href')).toBe('/bubbles#zen'));
  expect(screen.queryByText('Want to be on it?')).toBeNull();
});

test('an empty board, not signed in: only the card that asks to sign in has a button', async () => {
  await serve({ boards: [none('overall')] });
  page();
  expect(await screen.findByText('Want to be on it?')).toBeTruthy();
  expect(screen.getByText('Nobody is here yet')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Play' })).toBeNull();
});

test('no connection: the page says so, keeps its picker, and tries again', async () => {
  let online = false;
  await serve({ boards: () => { if (!online) throw new TypeError('Failed to fetch'); return [others]; } });
  page();
  expect((await screen.findByRole('alert')).textContent).toContain('No connection');
  await vi.waitFor(() => expect(picker().textContent).toBe('Overall'));
  expect(entries().map(([name]) => name)).toEqual(['Overall', 'Crates', 'Bubbles', 'Hive', 'Jewels']);
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  online = true;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect((await podium()).textContent).toContain('Ann');
});

test('a server that answers with an error is not a missing connection', async () => {
  await serve({ boards: () => new Response('no', { status: 500 }) });
  page();
  expect((await screen.findByRole('alert')).textContent).toContain('The leaderboard didn’t load');
});

test('a slow answer: shapes in the place of the board', async () => {
  let answer!: (b: Board[]) => void;
  await serve({ boards: () => new Promise<Board[]>((r) => { answer = r; }) });
  page();
  expect(await screen.findByText('Loading the leaderboard')).toBeTruthy();
  expect(document.querySelectorAll('.board-shape-steps > span')).toHaveLength(3);
  expect(document.querySelector('.board-shape-row')).toBeTruthy();
  answer([others]);
  await podium();
  expect(screen.queryByText('Loading the leaderboard')).toBeNull();
});

test('over a run of Rush: it starts on its board, and signing in asks first, as the run is not saved', async () => {
  const rush: Board = { ...none('bubbles', 'rush', 'ms'), entries: [value(1, 'Ann', 9000)] };
  await serve({ boards: [others, none('bubbles'), rush] });
  overLevel('bubbles-rush');
  await vi.waitFor(() => expect(boardButton()?.textContent).toBe('Rush'));
  expect(fireEvent.click(screen.getByRole('link', { name: 'Continue with Google' }))).toBe(false); // not followed
  expect(screen.getByRole('alertdialog', { name: 'End this run?' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Keep playing' }));
  expect(over).not.toHaveBeenCalled();
  expect(location.pathname + location.hash).toBe('/bubbles/rush');
});

test('over a level, Play on an empty board leads back to it', async () => {
  await serve({ boards: [none('overall'), none('crates')], profile: { username: 'Bob' } });
  overLevel('crates');
  fireEvent.click(await screen.findByRole('button', { name: 'Play' }));
  expect(over).toHaveBeenCalledOnce();
});

test('times read m:ss, and h:mm:ss from an hour on', () => {
  expect([0, 999, 61_000, 599_999, 3_600_000, 36_061_000].map(fmtTime)).toEqual(['0:00', '0:00', '1:01', '9:59', '1:00:00', '10:01:01']);
});

test('a large number in fewer letters, rounded down; in full where that saves none', () => {
  expect([999, 1000, 12_399, 999_999, 1_290_000].map((n) => short(n, 'en'))).toEqual(['999', '1k', '12.3k', '999.9k', '1.2M']);
  expect([12_399, 1_290_000].map((n) => short(n, 'de'))).toEqual(['12.399', '1,2\u00A0Mio.']);
});

test('a row has its large counts in full and short (the list\'s width decides), and says them in full', async () => {
  await serve({ boards: [{ game: 'overall', levels: 1, entries: [1, 2, 3, 4].map((r) => ({ ...entry(r, 'P' + r, 82_915), stars: 12_345 })), me: null }] });
  page();
  await podium();
  const stars = within(rows()[0]).getByRole('img', { name: '12,345 stars' });
  expect([stars.querySelector('.board-full')?.textContent, stars.querySelector('.board-short')?.textContent, stars.querySelector('[title]')?.getAttribute('title')]).toEqual(['12,345', '12.3k', '12,345']);
  expect(rows()[0].querySelector('.board-value')?.textContent).toBe('82,915'); // the points only from a million on
});
