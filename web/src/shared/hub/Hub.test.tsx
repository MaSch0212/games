import { Route, Router } from '@solidjs/router';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../layout';
import type { HubGame, LevelResult, LoadState } from './game';
import { HubPage } from './Hub';

type L = { id: string; tier: number };
const LEVELS: L[] = Array.from({ length: 12 }, (_, i) => ({ id: `l${i + 1}`, tier: (i % 5) + 1 }));
const was = [innerWidth, innerHeight];
const size = (w: number, h: number) => { Object.assign(window, { innerWidth: w, innerHeight: h }); window.dispatchEvent(new Event('resize')); };

/** A game of twelve levels, of which `results` are solved, in order. */
function game(results: Record<string, LevelResult>, more: Partial<HubGame> = {}, state: () => LoadState = () => 'ok', retry = () => {}): HubGame {
  const next = LEVELS.findIndex((l) => !results[l.id]);
  return {
    id: 'crates', title: 'Crates', path: '/crates',
    badges: { first: 'Flawless', second: 'Optimal', notFirst: 'Not flawless yet', whyFirst: 'solved, but with an undo', notSecond: 'Not optimal yet', whySecond: 'solved, but not in the fewest moves', goSecond: 'Go for Optimal' },
    done: (l) => !!results[l.id], result: (l) => results[l.id] ?? null, tier: (l) => ({ tier: l.tier, name: `Tier ${l.tier}` }), picture: () => '',
    missing: (goal, l) => { const r = results[l.id]; return goal === 'stars' ? (r?.stars ?? 0) < 3 : goal === 'flawless' ? !r?.first : !r?.second; },
    levels: () => ({ list: () => (state() === 'ok' ? LEVELS : []), state, retry, playable: (i) => i <= (next < 0 ? 99 : next), next: () => (next < 0 ? LEVELS.length : next) }),
    today: () => ({ waiting: true, solved: false, days: 0 }), refresh: vi.fn(),
    challenges: [{ id: 'daily', name: 'Daily', make: () => ({ main: () => <p>the days</p> }) }, { id: 'rush', name: 'Rush', make: () => ({ main: () => <p>the rush</p> }) }],
    endless: [{ id: 'endless', name: 'Endless', make: () => ({ main: () => <p>endless</p> }) }],
    workshop: [{ id: 'workshop', name: 'Workshop', make: () => ({ main: () => <p>workshop</p> }) }],
    help: () => <p>the help</p>, ...more,
  };
}
const open = async (g: HubGame, url = '/crates') => {
  window.history.replaceState(null, '', url);
  render(() => <Router><Route path="/crates" component={() => <HubPage game={g} />} /><Route path="*" component={() => null} /></Router>);
  await screen.findByRole('heading', { level: 1 });
};
const tiles = () => [...document.querySelectorAll('.ui-level')].map((e) => e.getAttribute('data-state'));
const ok: LevelResult = { stars: 3, first: true, second: true };

beforeEach(() => { watchLayout(); size(390, 844); vi.spyOn(window, 'scrollTo').mockImplementation(() => {}); vi.spyOn(window, 'scrollBy').mockImplementation(() => {}); });
afterEach(() => size(was[0], was[1]));

test('solved levels, the next one and the locked ones look different, and only the first two are links', async () => {
  await open(game({ l1: ok, l2: { stars: 1, tip: true } }));
  expect(tiles().slice(0, 5)).toEqual(['done', 'done', 'next', 'locked', 'locked']);
  expect(screen.getByRole('link', { name: 'Level 1, Tier 1, 3 of 3 stars, Flawless, Optimal' }).getAttribute('href')).toBe('/crates/level/1');
  expect(screen.getByRole('link', { name: 'Level 2, Tier 2, 1 of 3 stars, with a tip' })).toBeTruthy();
  expect((screen.getByRole('button', { name: 'Level 4, locked' }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole('link', { name: /^Next up: Level 3/ }).getAttribute('href')).toBe('/crates/level/3');
});

const filter = async (now: string | RegExp, to: RegExp) => { fireEvent.click(screen.getByRole('button', { name: now })); fireEvent.click(await screen.findByRole('menuitemradio', { name: to })); };

test('the filter says in words what each choice shows and how many levels that is', async () => {
  await open(game({ l1: ok, l2: { stars: 2 }, l3: { stars: 3, first: true } }));
  fireEvent.click(screen.getByRole('button', { name: 'Filter: All levels' }));
  await screen.findByRole('menu');
  const rows = screen.getAllByRole('menuitemradio').map((r) => [r.querySelector('strong')!.textContent, r.querySelector('small')!.textContent, r.querySelector('.ui-menu-hint')!.textContent]);
  expect(rows).toEqual([
    ['All levels', 'every level of the campaign', '12'],
    ['Fewer than 3 stars', 'of those you have solved', '1'],
    ['Not flawless yet', 'solved, but with an undo', '1'],
    ['Not optimal yet', 'solved, but not in the fewest moves', '2'],
  ]);
});

test('a filter shows only the solved levels it asks for, stays in the address, and the cards stay', async () => {
  await open(game({ l1: ok, l2: { stars: 2 } }));
  await filter('Filter: All levels', /^Not optimal yet/);
  await waitFor(() => expect(tiles()).toEqual(['done']));
  expect(window.location.search).toBe('?filter=optimal');
  expect(screen.getByText('1 level')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Filter: Not optimal yet' })).toBeTruthy();
  expect(document.querySelector('.ui-level-card')).not.toBeNull();
  expect(document.querySelector<HTMLAnchorElement>('.ui-level')!.getAttribute('href')).toBe('/crates/level/2?filter=optimal');
});

test('a filter with nothing left offers all levels', async () => {
  await open(game(Object.fromEntries(LEVELS.map((l) => [l.id, ok]))), '/crates?filter=stars');
  fireEvent.click(screen.getByRole('button', { name: 'Show all levels' }));
  await waitFor(() => expect(tiles()).toHaveLength(12));
});

test('with every level solved, Next up asks for what is still missing, then goes', async () => {
  const all = Object.fromEntries(LEVELS.map((l) => [l.id, ok]));
  await open(game({ ...all, l5: { stars: 3, first: true } }));
  expect(screen.getByRole('link', { name: /^Go for Optimal: Level 5/ })).toBeTruthy();
  cleanup();
  await open(game(all));
  expect(document.querySelector('.ui-level-card')).toBeNull();
});

test('a level that was begun is resumed', async () => {
  await open(game({ l1: ok }, { inPlay: (l) => l.id === 'l2' }));
  expect(screen.getByRole('link', { name: /^In play: Level 2.*Resume$/ })).toBeTruthy();
});

test('Challenges says that today’s waits, opens its first view, and the address keeps the chosen one', async () => {
  await open(game({}));
  fireEvent.click(screen.getByRole('tab', { name: /challenge is waiting/ }));
  await screen.findByText('the days');
  expect(screen.getByRole('tab', { name: 'Challenges' }).querySelector('.ui-tab-dot')).toBeNull(); // it is open: nothing to point at
  fireEvent.click(within(document.querySelector<HTMLElement>('.ui-hub-views')!).getByText('Rush'));
  await screen.findByText('the rush');
  expect(window.location.hash).toBe('#rush');
});

test('the levels that did not load can be asked for again', async () => {
  const [state, setState] = createSignal<LoadState>('failed');
  await open(game({}, {}, state, () => setState('ok')));
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(tiles()).toHaveLength(12));
});

test('the help opens from More', async () => {
  await open(game({}));
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  fireEvent.click(await screen.findByText('Help'));
  await screen.findByText('the help');
});

test('the introduction ends with a line, which a filter takes away', async () => {
  const g = game({ l1: ok });
  const made = g.levels();
  await open({ ...g, levels: () => ({ ...made, intro: { until: 4, text: 'All clues taught' } }) });
  expect(screen.getByText('All clues taught')).toBeTruthy();
  await filter('Filter: All levels', /^Not optimal yet/);
  await waitFor(() => expect(screen.queryByText('All clues taught')).toBeNull());
});

test('large numbers have their thousands apart', async () => {
  const g = game({}), list = Array.from({ length: 2130 }, (_, i) => ({ id: `n${i}`, tier: 1 }));
  await open({ ...g, levels: () => ({ ...g.levels(), list: () => list }) });
  expect(screen.getByTitle('0 of 2,130 levels solved').textContent).toBe('0 of 2,130');
});
