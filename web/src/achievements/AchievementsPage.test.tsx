import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { createSignal, Show } from 'solid-js';
import { beforeEach, expect, test, vi } from 'vitest';
import * as account from '../shared/account';
import { watchLayout } from '../shared/layout';
import { myGames } from '../shared/my-games';
import { AchievementsPage } from './AchievementsPage';
import { Shelf, type ShelfGame } from './Shelf';
import { achievements, type Def } from './store';
import type { Collector, Collectors } from './sync';

const def = (name: string, goals: number[], hidden = false): Def => ({
  id: 'crates.' + name, game: 'crates', group: name === 'last' ? 'h' : 'g', icon: 'star', hidden,
  tiers: goals.map((goal, i) => ({ medal: (['bronze', 'silver', 'gold'] as const)[i], goal })),
  title: () => 'Title ' + name, text: (n) => `Do ${name} ${n} times`,
});
const player = (rank: number, me = false): Collector => ({ rank, username: `Player ${rank}`, achievements: 60 - rank, medals: { gold: 1, silver: 2, bronze: 3 }, ...(me ? { me } : {}) });
const board = (n: number, me: number): Collectors => {
  const entries = Array.from({ length: n }, (_, i) => player(i + 1, i + 1 === me));
  return { count: n, entries, me: entries[me - 1] ?? null };
};

let values: Record<string, number> = {};
let players: () => Response | Promise<Response>;
let registered = false;
beforeEach(async () => {
  values = { 'crates.wins': 7, 'crates.secret': 0, 'crates.last': 1 };
  players = () => Response.json(board(12, 8));
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/games.json') return Response.json([{ id: 'crates', title: 'Crates', icon: 'package' }]);
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return Response.json({ username: 'Player 8', identities: [{ provider: 'google', name: 'Ann', email: '' }] });
    if (url === '/api/achievements/stats') return Response.json({ players: { crates: 8, global: 10 }, earned: { 'crates.wins': [4, 1] } });
    if (url === '/api/achievements/players') return players();
    return new Response('no', { status: 404 });
  }));
  await account.refreshAccount();
  if (!registered) {
    achievements.register({
      game: 'crates', defs: [def('wins', [5, 10, 20]), def('secret', [1], true), def('last', [1])], counters: [],
      groups: [{ id: 'g', title: () => 'Group' }, { id: 'h', title: () => 'A long name', short: () => 'Short' }], ready: async () => {}, values: () => values,
    });
  }
  registered = true;
  await achievements.check();
});

function open(hash = '') {
  window.history.replaceState(null, '', '/achievements' + hash);
  render(() => <Router><Route path="/achievements" component={AchievementsPage} /></Router>);
}
const item = (id: string) => vi.waitFor(() => {
  const el = document.querySelector<HTMLElement>(`[data-id="${id}"]`);
  if (!el) throw new Error('not there yet');
  return el;
});
const names = (el: HTMLElement) => [...el.querySelectorAll('.ui-ach-player')].map((x) => x.querySelector('.ui-ach-name span')!.textContent);

const picker = () => document.querySelector<HTMLElement>('.ui-picker-button')!;

test("a game's page lists its achievements with their medal, progress and how many players have each one", async () => {
  open('#crates');
  const wins = await item('crates.wins');
  expect(wins.querySelector<HTMLElement>('.ui-medal')!.dataset.medal).toBe('bronze');
  expect(wins.textContent).toContain('Title wins');
  expect(wins.textContent).toContain('7 of 10');
  expect(wins.textContent).toContain('Do wins 10 times');
  await vi.waitFor(() => expect(wins.textContent).toContain('50%')); // 4 of 8 players have bronze
  expect(wins.textContent).toContain('13%');
  expect((await item('crates.last')).textContent).toContain('Complete');
});

test('a tap shows every medal of an achievement, another one hides them', async () => {
  open('#crates');
  const wins = await item('crates.wins'), button = within(wins).getByRole('button', { name: 'Title wins: every medal' });
  expect(button.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(button);
  expect(button.getAttribute('aria-expanded')).toBe('true');
  expect(wins.textContent).toContain('Gold: Do wins 20 times');
  expect(wins.textContent).toContain('Earned on');
  expect(wins.textContent).toContain('Not earned yet');
  fireEvent.click(button);
  expect(wins.textContent).not.toContain('Do wins 20 times');
});

test('a secret one says nothing until it is earned', async () => {
  open('#crates');
  const secret = await item('crates.secret');
  if (achievements.earned('crates.secret') === 0) {
    expect(secret.textContent).toContain('Secret achievement');
    expect(secret.textContent).not.toContain('Title secret');
    expect(within(secret).queryByRole('button')).toBeNull();
  }
  values['crates.secret'] = 1;
  await achievements.check();
  expect(secret.textContent).toContain('Title secret');
});

test('the buttons lead to a section and mark it', async () => {
  vi.stubGlobal('scrollBy', vi.fn());
  open('#crates');
  await item('crates.wins');
  const nav = within(screen.getAllByRole('navigation', { name: 'Sections' })[0]);
  const button = nav.getByRole('button', { name: 'A long name, 1 of 1' });
  expect(button.textContent).toBe('Short1/1');
  fireEvent.click(button);
  expect(button.getAttribute('aria-current')).toBe('true');
  expect(window.scrollBy).toHaveBeenCalled();
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'A long name' }));
});

test('the overview: all that is earned, a game on the shelf that opens it, what is almost there and what was earned last', async () => {
  open('#nosuchgame'); // an old link to a game there is not: all of them
  expect(await screen.findByRole('heading', { name: /^\d+ of \d+ earned$/ })).toBeTruthy();
  expect(picker().textContent).toBe('All games');
  expect(screen.getByRole('region', { name: 'Over all games' })).toBeTruthy();
  expect(within(screen.getByRole('region', { name: 'Almost there' })).getByText('Title wins')).toBeTruthy();
  const recent = screen.getByRole('region', { name: 'Recently earned' });
  expect(within(recent).getAllByRole('listitem').length).toBeGreaterThan(0);
  await vi.waitFor(() => expect(recent.textContent).toContain('Crates · today'));
  fireEvent.click(await screen.findByRole('button', { name: /^Crates, \d of 3$/ }));
  await vi.waitFor(() => expect(location.hash).toBe('#crates'));
  await item('crates.wins');
  expect(picker().textContent).toBe('Crates');
  expect(document.activeElement).toBe(picker());
});

test('the picker says how much of each game is earned', async () => {
  open('#crates');
  await item('crates.wins');
  await vi.waitFor(() => expect(picker().textContent).toBe('Crates'));
  fireEvent.click(picker());
  const list = within(screen.getByRole('dialog', { name: 'Choose a game' }));
  const earned = achievements.sources()[0].defs.filter((d) => achievements.earned(d.id)).length;
  expect(list.getByRole('button', { name: `Crates, ${earned} of 3` }).querySelector('.ui-pick-value')!.textContent).toBe(`${earned}/3`);
  fireEvent.click(list.getByRole('button', { name: /^All games/ }));
  await vi.waitFor(() => expect(location.hash).toBe(''));
  expect(screen.getByRole('region', { name: 'Almost there' })).toBeTruthy();
});

test('top collectors: the first three and the player between the two beside them; everyone in a dialog', async () => {
  open();
  const card = await screen.findByRole('region', { name: 'Top collectors' });
  expect(names(card)).toEqual(['Player 1', 'Player 2', 'Player 3', 'Player 7', 'Player 8', 'Player 9']);
  expect(card.textContent).toContain('You are 8th');
  expect(card.querySelector('[aria-current]')!.textContent).toContain('(you)');
  fireEvent.click(within(card).getByRole('button', { name: 'Show all players' }));
  const dialog = screen.getByRole('dialog', { name: 'Top collectors' });
  expect(names(dialog)).toHaveLength(12);
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('an older server has no such list: the card is left out', async () => {
  const asked = vi.fn();
  players = () => { asked(); return new Response('no', { status: 404 }); };
  open();
  await vi.waitFor(() => expect(asked).toHaveBeenCalled());
  await screen.findByRole('heading', { name: /of \d+ earned$/ });
  expect(screen.queryByRole('region', { name: 'Top collectors' })).toBeNull();
  expect(screen.queryByText('No connection')).toBeNull();
});

test('without a connection a line says so, and asks again', async () => {
  players = () => Promise.reject(new TypeError('offline'));
  open();
  await screen.findByText('No connection');
  players = () => Response.json(board(3, 1));
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(names(await screen.findByRole('region', { name: 'Top collectors' }))).toEqual(['Player 1', 'Player 2', 'Player 3']);
  expect(screen.queryByRole('button', { name: 'Show all players' })).toBeNull(); // they all stand there
});

test('over a level everyone takes the place of the overview; Escape goes back a step, then closes', async () => {
  window.history.replaceState(null, '', '/level');
  const Level = () => {
    const [shown, setShown] = createSignal(true);
    return <Show when={shown()} fallback="the level"><AchievementsPage over={() => setShown(false)} /></Show>;
  };
  render(() => <Router><Route path="/level" component={Level} /></Router>);
  fireEvent.click(await screen.findByRole('button', { name: 'Show all players' }));
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(names(await screen.findByRole('group', { name: 'Top collectors' }))).toHaveLength(12);
  expect(screen.queryByRole('region', { name: 'Almost there' })).toBeNull();
  expect(screen.queryAllByRole('link')).toHaveLength(0); // nothing leads away from the level
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  await vi.waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Show all players' })));
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(screen.getByText('the level')).toBeTruthy();
});

/** The shelf alone, with more games than there are. */
function shelf(n: number, width: number, height: number) {
  Object.assign(window, { innerWidth: width, innerHeight: height });
  watchLayout();
  const games: ShelfGame[] = Array.from({ length: n }, (_, i) => ({
    id: i ? `game-${i + 1}` : 'crates', name: i ? `Game ${i + 1}` : 'Crates', icon: 'gem',
    defs: [1, 2, 3].map((k) => def(i ? `${i}-${k}` : ['wins', 'b', 'c'][k - 1], [1])),
  }));
  const onGame = vi.fn();
  render(() => <Shelf games={games} onGame={onGame} />);
  return { onGame, tiles: () => [...document.querySelectorAll<HTMLElement>('.ui-ach-tile')] };
}

test.each([['desktop', 1440, 900, 12], ['phone', 390, 844, 9]])('the shelf of 24 games on a %s shows the first ones until all are asked for', (_, width, height, few) => {
  const { tiles } = shelf(24, width, height);
  expect(tiles()).toHaveLength(few);
  fireEvent.click(screen.getByRole('button', { name: 'Show all 24 games' }));
  expect(tiles()).toHaveLength(24);
  expect(screen.queryByRole('button', { name: 'Show all 24 games' })).toBeNull();
  expect(document.activeElement).toBe(tiles()[few]);
});

test('with 12 games there is nothing to unfold', () => {
  expect(shelf(12, 1440, 900).tiles()).toHaveLength(12);
  expect(screen.queryByRole('button', { name: /^Show all/ })).toBeNull();
});

test('a card says how much of its game is earned, and opens it', () => {
  const earned = vi.spyOn(achievements, 'earned').mockImplementation((id) => (id === 'crates.wins' ? 1 : 0));
  const { onGame } = shelf(5, 1440, 900);
  fireEvent.click(screen.getByRole('button', { name: 'Crates, 1 of 3' }));
  expect(onGame.mock.calls).toEqual([['crates']]);
  earned.mockRestore();
});

test('favorites stand first on the shelf, hidden games last', () => {
  const none = { favorites: [], hidden: [], at: 0, owner: '' };
  myGames.absorb(myGames.lists(), { ...none, favorites: ['game-3'], hidden: ['crates', 'nosuchgame'] });
  const { tiles } = shelf(4, 1440, 900);
  expect(tiles().map((x) => x.querySelector('strong')!.textContent)).toEqual(['Game 3', 'Game 2', 'Game 4', 'Crates']);
  myGames.absorb(myGames.lists(), none);
});
