import { fireEvent, screen } from '@solidjs/testing-library';
import { afterEach, expect, test } from 'vitest';
import { myGames } from '../shared/my-games';
import { EditGames } from './EditGames';
import { clearMyGames, show, shownGames } from './fixtures';

afterEach(clearMyGames);

const games = shownGames('open', 'open', 'open').map((g) => g.game);
const groups = (c: HTMLElement) => Object.fromEntries([...c.querySelectorAll('.home-group')].map((g) => [g.getAttribute('aria-label'), [...g.querySelectorAll('.home-star')].map((b) => b.getAttribute('aria-label')!.replace('Favorite: ', ''))]));
const button = (name: string) => screen.getByRole('button', { name });

test.each([false, true])('a tap counts at once, and no game changes its place (phone: %s)', (small) => {
  const { container } = show(() => <EditGames games={games} small={small} focus={false} onDone={() => {}} />);
  const before = { 'All games': ['Game 0', 'Game 1', 'Game 2'] };
  expect(groups(container)).toEqual(before);
  expect(button('Favorite: Game 2').getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(button('Favorite: Game 2'));
  fireEvent.click(button('Hide Game 0'));
  expect(button('Favorite: Game 2').getAttribute('aria-pressed')).toBe('true');
  expect(button('Hide Game 0').getAttribute('aria-pressed')).toBe('true');
  expect(container.querySelectorAll('[data-hidden]')).toHaveLength(1);
  expect(myGames.lists()).toMatchObject({ favorites: ['g2'], hidden: ['g0'] });
  expect(groups(container)).toEqual(before);
});

test('hidden games come last, a favorite among them keeps its star', () => {
  myGames.toggleFavorite('g1');
  myGames.toggleFavorite('g0');
  myGames.toggleHidden('g0');
  const { container } = show(() => <EditGames games={games} small={false} focus={false} onDone={() => {}} />);
  expect(groups(container)).toEqual({ Favorites: ['Game 1'], 'More games': ['Game 2'], Hidden: ['Game 0'] });
  expect(button('Favorite: Game 0').getAttribute('aria-pressed')).toBe('true');
});
