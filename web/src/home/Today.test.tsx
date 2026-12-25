import { screen } from '@solidjs/testing-library';
import { afterEach, expect, test, vi } from 'vitest';
import { show, shownGames } from './fixtures';
import type { Today as State } from './game';
import { todayOf, type TodayNumbers } from './pick';
import { Today } from './Today';

// Pim is drawn on a canvas, which jsdom has not: what he is asked to look like is what counts here
vi.mock('../shared/ui/Pim', () => ({ Pim: (p: { mood: string; motion?: string }) => <i data-testid="pim" data-mood={p.mood} data-motion={p.motion} /> }));
vi.mock('../shared/Festive', async (all) => ({ ...(await all<object>()), useGreeting: () => () => greeting }));
let greeting: { title: string; short: string; sub?: string } | null = null;
afterEach(() => { greeting = null; });

function card(days: (State | null)[], over: Partial<TodayNumbers> = {}, small = false) {
  const games = shownGames(...days);
  return show(() => <Today games={games} today={{ ...todayOf(games), ...over }} small={small} />);
}
const marks = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('.home-marks > i')].map((m) => m.dataset.today);
const next = (c: HTMLElement) => [...c.querySelectorAll('.home-next a')].map((a) => a.getAttribute('aria-label'));

test('a mark for every game, the solved ones first, and what waits as the way on', () => {
  const { container } = card(['none', 'open', 'solved', 'open']);
  screen.getByText('1 of 4');
  expect(marks(container)).toEqual(['solved', 'open', 'open', 'none']);
  const link = screen.getByRole('link', { name: 'Next: Game 1: today’s challenge, waiting. Hard' });
  expect(link.getAttribute('href')).toBe('/x/daily/2026-12-23');
  expect(link.textContent).toContain('Next: Game 1');
  expect(next(container)).toHaveLength(1);
});

test('up to three to play next on phones', () => {
  expect(next(card(['open', 'open', 'open', 'open'], {}, true).container)).toHaveLength(3);
});

test('30 games have a mark each, 31 one bar', () => {
  const first = card(Array<State>(30).fill('open'));
  expect(marks(first.container)).toHaveLength(30);
  expect(screen.queryByRole('progressbar')).toBeNull();
  first.unmount();
  const { container } = card(['solved', ...Array<State>(30).fill('open')]);
  expect(marks(container)).toHaveLength(0);
  expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('1');
  screen.getByText('1 of 31');
});

test.each([
  [['solved', 'solved'], /^All solved\. New ones come tomorrow\.$/],
  [['none', null], /^Not there yet/],
] as [(State | null)[], RegExp][])('%j: a line in place of the buttons', (days, line) => {
  const { container } = card(days);
  screen.getByText(line);
  expect(next(container)).toHaveLength(0);
});

test('one solved since the page settled keeps its place and says so', () => {
  const { container } = card(['solved', 'open'], { next: ['g0', 'g1'] }, true);
  expect(next(container)).toEqual(['Game 0: today’s challenge, solved', 'Game 1: today’s challenge, waiting. Hard']);
});

test.each([['none', false], [null, false], ['none', true]] as [State | null, boolean][])('all solved but one that is %s: it says so (phone: %s)', (last, small) => {
  const { container } = card(['solved', 'solved', last], {}, small);
  expect(container.querySelector('.home-next')!.textContent).toBe('The rest is not there yet.');
});

test.each([
  [['open', 'open'], 'idle bob'],
  [['solved', 'open'], 'happy bob'],
  [['solved', 'solved'], 'happy hop'],
  [['solved', null], 'happy bob'],
] as [(State | null)[], string][])('Pim with %j: %s', (days, look) => {
  card(days);
  const { mood, motion } = screen.getByTestId('pim').dataset;
  expect(`${mood} ${motion}`).toBe(look);
});

const titles = (c: HTMLElement) => [...c.querySelectorAll('h2, p')].map((x) => x.textContent);
test('a holiday’s greeting still says what the card is', () => {
  greeting = { title: 'Merry Christmas, everyone!', short: 'Merry Christmas!' };
  expect(titles(card(['open']).container)).toEqual(['Merry Christmas, everyone!', 'Today’s challenges']);
});
test('without a holiday it is said once', () => {
  expect(titles(card(['open']).container)).toEqual(['Today’s challenges']);
});
