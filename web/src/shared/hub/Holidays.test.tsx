import { cleanup, fireEvent, render, screen, within } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { createSignal } from 'solid-js';
import { beforeEach, expect, test, vi } from 'vitest';
import type { Layout } from '../layout';
import type { ListState } from '../server-list';
import type { Hub, HubGame } from './game';
import type { BoardSet, HubHolidays } from './HolidayBoard';

const env = vi.hoisted(() => ({ layout: 'desktop', previous: 'home' as string | null, day: '2026-12-23' }));
vi.mock('../layout', async (real) => ({ ...(await real<object>()), layout: () => env.layout as Layout }));
vi.mock('../page', async (real) => ({ ...(await real<object>()), previousPage: () => env.previous }));
vi.mock('../holiday', async (real) => ({ ...(await real<object>()), now: () => new Date(`${env.day}T12:00:00`) }));
const { HolidayCard, holidaysView } = await import('./Holidays');

const set = (holiday: BoardSet['holiday'], from: string, to: string, n = 24): BoardSet => ({
  holiday, year: +from.slice(0, 4), from, to,
  levels: Array.from({ length: n }, (_, i) => ({ id: `${holiday}-${i + 1}`, n: i + 1, day: holiday === 'christmas' ? `2026-12-${String(i + 1).padStart(2, '0')}` : from })),
});
const CHRISTMAS = set('christmas', '2026-12-01', '2026-12-26', 23), HALLOWEEN = set('halloween', '2026-10-20', '2026-11-02'), EASTER = set('easter', '2026-03-29', '2026-04-12');
const game = {
  id: 'x', path: '/x', badges: { first: 'Flawless', second: 'Optimal' }, done: (l: { id: string }) => /^halloween|^christmas-\d$/.test(l.id),
  result: (l: { id: string }) => (/^halloween|^christmas-\d$/.test(l.id) ? { stars: 3 } : null), tier: () => ({ tier: 5, name: 'Master' }), picture: () => '',
} as unknown as HubGame;

function open(sets: BoardSet[], state: ListState = 'ok') {
  const refresh = vi.fn(), [list, setList] = createSignal(sets), [now, setNow] = createSignal(state);
  const source: HubHolidays = { sets: list, state: now, refresh, open: (l, today) => l.day <= today, href: (l) => `/x/holiday/${l.id}`, text: (h) => `About ${h}.` };
  render(() => <Router><Route path="*" component={() => { const v = holidaysView('Holidays', source).make({ game } as Hub); return <><aside data-testid="aside">{v.aside?.()}</aside><main>{v.main()}</main></>; }} /></Router>);
  return { refresh, setList, setNow };
}
const board = () => document.querySelector<HTMLElement>('.ui-holiday-board')!.dataset.holiday;
const items = (within_: HTMLElement = document.body) => [...within_.querySelectorAll('button.ui-season strong')].map((x) => x.textContent);

beforeEach(() => { env.layout = 'desktop'; env.previous = 'home'; env.day = '2026-12-23'; vi.stubGlobal('requestAnimationFrame', (f: () => void) => { f(); return 0; }); });

test.each(['desktop', 'tablet-side', 'phone-side'])('%s: today’s door and the list on the left, the one that is on first; the chosen one opens on the right', (layout) => {
  env.layout = layout;
  const { refresh } = open([CHRISTMAS, HALLOWEEN, EASTER]);
  expect(refresh).toHaveBeenCalled();
  const aside = screen.getByTestId('aside');
  expect(within(aside).getByRole('link').getAttribute('href')).toBe('/x/holiday/christmas-23');
  within(aside).getByRole('link', { name: /Today · Wednesday: Door 23, Master/ });
  expect(items(aside)).toEqual(['Advent calendar 2026', 'Halloween 2026', 'Easter 2026']);
  expect(board()).toBe('christmas');
  fireEvent.click(within(aside).getByRole('button', { name: /Easter 2026/ }));
  expect(board()).toBe('easter');
  expect(within(aside).getByRole('button', { name: /Easter 2026/ }).getAttribute('aria-pressed')).toBe('true');
  expect(items(aside)).toEqual(['Advent calendar 2026', 'Halloween 2026', 'Easter 2026']); // nothing moves
});

test('phone: the board first, past ones below; the one that is on joins the list while another is shown', () => {
  env.layout = 'phone';
  open([CHRISTMAS, HALLOWEEN, EASTER]);
  expect(screen.getByTestId('aside').textContent).toBe('');
  expect(items()).toEqual(['Halloween 2026', 'Easter 2026']);
  fireEvent.click(screen.getByRole('button', { name: /Halloween 2026/ }));
  expect(board()).toBe('halloween');
  expect(items()).toEqual(['Advent calendar 2026', 'Halloween 2026', 'Easter 2026']);
  fireEvent.click(screen.getByRole('button', { name: /Advent calendar/ }));
  expect(board()).toBe('christmas');
});

test('coming back from a level shows the same holiday, coming from the home page the one that is on', () => {
  open([CHRISTMAS, HALLOWEEN, EASTER]);
  fireEvent.click(screen.getByRole('button', { name: /Easter 2026/ }));
  cleanup();
  env.previous = 'game';
  open([CHRISTMAS, HALLOWEEN, EASTER]);
  expect(board()).toBe('easter');
  cleanup();
  env.previous = 'home';
  open([CHRISTMAS, HALLOWEEN, EASTER]);
  expect(board()).toBe('christmas');
});

test('between holidays the last one is shown, without a next level', () => {
  env.day = '2026-11-20';
  open([HALLOWEEN, EASTER]);
  expect(board()).toBe('halloween');
  expect(within(screen.getByTestId('aside')).queryByRole('link')).toBeNull();
});

test('no holiday yet, no connection, and a list from the last visit', () => {
  open([]);
  screen.getByText('No holiday yet');
  cleanup();
  const { refresh } = open([], 'offline');
  refresh.mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(refresh).toHaveBeenCalledTimes(1);
  cleanup();
  open([EASTER], 'offline');
  screen.getByText('The list from your last visit.');
  expect(board()).toBe('easter');
});

test('the card on Levels: only while a holiday is on, in its own words', () => {
  const card = (sets: BoardSet[]) => render(() => <Router><Route path="*" component={() => <HolidayCard game={game} holidays={{ sets: () => sets, state: () => 'ok', refresh: () => {}, open: (l, today) => l.day <= today, href: () => '', text: () => '' }} />} /></Router>);
  card([CHRISTMAS]);
  expect(screen.getByRole('link').getAttribute('href')).toBe('/x#holidays');
  screen.getByText('Door 23 is open · 9 of 24 solved');
  cleanup();
  env.day = '2026-04-01';
  card([EASTER]);
  screen.getByText('Easter levels');
  screen.getByText('0 of 24 painted');
  cleanup();
  env.day = '2026-05-01';
  card([EASTER]);
  expect(screen.queryByRole('link')).toBeNull();
});
