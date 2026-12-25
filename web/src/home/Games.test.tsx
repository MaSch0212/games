import { fireEvent, screen, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { expect, test, vi } from 'vitest';
import { previewHoliday } from '../shared/holiday';
import { show, shownGames, view } from './fixtures';
import type { Today } from './game';
import { Games } from './Games';
import type { Shown } from './pick';

const many = (n: number) => shownGames(...Array<Today>(n).fill('open'));
const list = (games: Shown[], over: Partial<Parameters<typeof Games>[0]> = {}) => show(() => <Games favorites={[]} more={games} hidden={0} small={false} onEdit={() => {}} {...over} />);
/** The groups by name, with the games in them. */
const groups = (c: HTMLElement) => Object.fromEntries([...c.querySelectorAll('.home-group')].map((g) => [g.getAttribute('aria-label'), [...g.querySelectorAll('.home-tile, .home-icon-name')].map((x) => x.getAttribute('aria-label') ?? x.textContent)]));
const pick = (name: string) => fireEvent.click(screen.getByRole('radio', { name }));
const search = (text: string) => fireEvent.input(screen.getByRole('searchbox', { name: 'Find a game' }), { target: { value: text } });

test('the search comes with the ninth game', () => {
  const eight = list(many(8));
  expect(screen.queryByRole('searchbox')).toBeNull();
  eight.unmount();
  list(many(9));
  screen.getByRole('searchbox', { name: 'Find a game' });
});

test('one group without favorites, two with', () => {
  const [a, b, c] = many(3);
  const one = list([a, b, c]);
  expect(groups(one.container)).toEqual({ 'All games': ['Game 0', 'Game 1', 'Game 2'] });
  screen.getByRole('heading', { name: 'All games' });
  one.unmount();
  const { container } = list([a, c], { favorites: [b] });
  expect(groups(container)).toEqual({ Favorites: ['Game 1'], 'More games': ['Game 0', 'Game 2'] });
  expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Favorites', 'More games']);
});

test('"Open today" keeps what is solved meanwhile, and takes in at its end what answers later', () => {
  const states = ([null, 'open', 'solved', 'open'] as (Today | null)[]).map((d) => createSignal(d));
  const games = shownGames(...states.map(() => null)).map((g, i) => ({ ...g, get view() { const d = states[i][0](); return d && view(d); } }));
  const { container } = list(games);
  pick('Open today');
  expect(groups(container)).toEqual({ 'All games': ['Game 1', 'Game 3'] });
  states[1][1]('solved');
  states[0][1]('open');
  expect(groups(container)).toEqual({ 'All games': ['Game 1', 'Game 3', 'Game 0'] });
  pick('All');
  pick('Open today');
  expect(groups(container)).toEqual({ 'All games': ['Game 0', 'Game 3'] });
});

test('search and filter together; with nothing left it says so and leads back', () => {
  const { container } = list(shownGames('solved', ...Array<Today>(9).fill('open')));
  search('game 0');
  expect(groups(container)).toEqual({ 'All games': ['Game 0'] });
  pick('Open today');
  expect(groups(container)).toEqual({});
  expect(screen.getByRole('status').textContent).toBe('No game fits.');
  fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
  expect(groups(container)['All games']).toHaveLength(10);
  expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('');
  expect(screen.getByRole('radio', { name: 'All' }).getAttribute('aria-checked')).toBe('true');
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'All' })); // "Show all" is gone
});

test('the search stays where it is while it leaves only games further down', () => {
  const [first, ...rest] = many(10);
  list(rest, { favorites: [first] });
  const field = screen.getByRole('searchbox');
  search('game 7');
  expect(screen.getByRole('searchbox')).toBe(field);
  expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['More games']);
});

test.each([[1, '1 hidden game'], [2, '2 hidden games']])('%i hidden: the way to them', (hidden, name) => {
  const onEdit = vi.fn();
  list(many(2), { hidden, onEdit });
  fireEvent.click(screen.getByRole('button', { name }));
  expect(onEdit).toHaveBeenCalledOnce();
});
test('without hidden games there is no such button', () => {
  list(many(2));
  expect(screen.queryByRole('button', { name: /hidden/ })).toBeNull();
});

test('a tile leads to the game and to today’s challenge', () => {
  const [g] = shownGames('open');
  list([{ ...g, view: view('open', { done: 59, total: 710 }) }]);
  const tile = within(screen.getByRole('article', { name: 'Game 0' }));
  expect(tile.getByRole('link', { name: 'Game 0: 59 of 710 levels' }).getAttribute('href')).toBe('/g0');
  const today = tile.getByRole('link', { name: 'Game 0: today’s challenge, waiting. Hard. 2\u00a0days in a row' });
  expect(today.getAttribute('href')).toBe('/x/daily/2026-12-23');
  expect(today.textContent).toBe('!Hard2');
});

test('that a game is in beta is heard too', () => {
  const [g] = shownGames('open');
  list([{ ...g, game: { ...g.game, beta: true } }]);
  screen.getByRole('link', { name: 'Game 0, Beta' });
});

test('a game nothing is known of keeps its tile and both ways', () => {
  list(shownGames(null));
  expect(screen.getByRole('link', { name: 'Game 0' }).getAttribute('href')).toBe('/g0');
  expect(screen.getByRole('link', { name: 'Game 0: today’s challenge is not there yet' }).getAttribute('href')).toBe('/g0#daily');
});

test('an icon says how today stands and leads to the game', () => {
  const { container } = list(shownGames('solved', 'open', 'none'), { small: true });
  expect([...container.querySelectorAll('.home-icon')].map((a) => a.getAttribute('aria-label'))).toEqual(['Game 0: today’s challenge, solved', 'Game 1: today’s challenge, waiting', 'Game 2: today’s challenge is not there yet']);
  expect(screen.getByRole('link', { name: /^Game 1/ }).getAttribute('href')).toBe('/g1');
  expect([...container.querySelectorAll('.home-icon-face')].map((f) => f.querySelector<HTMLElement>('.home-sign')?.dataset.today)).toEqual(['solved', 'open', undefined]);
});

test('at Christmas there is snow on every tile', () => {
  try {
    previewHoliday('christmas');
    const { container } = list(many(3));
    expect(container.querySelectorAll('.home-tile > .ui-holiday-snow')).toHaveLength(3);
  } finally { previewHoliday(null); }
});
