import { Route, Router, useLocation } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { beforeEach, expect, test, vi } from 'vitest';
import { createLevelFilters } from '../LevelFilters';
import type { TierRange } from '../tier-range';
import { endlessView, type EndlessGame } from './Endless';
import type { AnyLevel, Hub, HubGame } from './game';
import { askForOptions, optionsAsked, type EndlessOptions } from './options';

type Level = { id: string; n: number };
const start: EndlessOptions = { mode: 'mix', off: [], pick: [], size: [0, 1] };

function open(levels: Level[] = [], first: EndlessOptions = start) {
  const [options, setOptions] = createSignal(first), [range, setRange] = createSignal<TierRange>([1, 5]), [list, setList] = createSignal(levels);
  const generate = vi.fn((_how: { range: TierRange; mode: string }) => {
    const made = { id: 'new', n: 9 };
    setList([made, ...list()]);
    return { promise: Promise.resolve(made), cancel: () => {} };
  });
  const g: EndlessGame<{ range: TierRange; mode: string }> = {
    store: { range, setRange, options, setOptions, start, list, random: () => ({ range: range(), mode: options().mode }), generate },
    tiers: ['Easy', 'Medium', 'Hard', 'Expert', 'Master', 'Extreme'],
    hint: ([, to]) => (to > 5 ? 'Every kind of clue' : undefined),
    options: { features: { title: 'Features', items: [{ id: 'ice', name: 'Ice' }, { id: 'doors', name: 'Doors' }] }, sizes: ['Small', 'Large'], pictures: () => ({}) },
  };
  const game = {
    path: '/crates', badges: { first: 'Flawless', second: 'Optimal', notFirst: '', whyFirst: '', notSecond: '', whySecond: '', goSecond: '' },
    result: (l: Level) => (l.id === 'won' ? { stars: 3 } : null), tier: () => ({ tier: 1, name: 'Easy' }), done: (l: Level) => l.id === 'won',
  } as unknown as HubGame;
  let where = () => '';
  render(() => (
    <Router>
      <Route path="*" component={() => {
        const at = useLocation();
        where = () => at.pathname;
        const hub: Hub = { game, filters: createLevelFilters<AnyLevel>((_goal, l) => l.id !== 'won'), go: () => {}, returned: false };
        const v = endlessView('Endless', g).make(hub);
        return <>{v.aside!()}{v.main()}</>;
      }} />
    </Router>
  ));
  return { options, range, generate, where: () => where() };
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });

beforeEach(() => window.history.replaceState(null, '', '/crates'));

test('no level yet: what to do is said', async () => {
  open();
  expect(await screen.findByText('No levels yet')).toBeTruthy();
});

test('the levels made so far, newest first; the filter leaves out the solved ones', async () => {
  open([{ id: 'c', n: 3 }, { id: 'won', n: 2 }, { id: 'a', n: 1 }]);
  const hrefs = () => screen.getAllByRole('link').map((a) => a.getAttribute('href'));
  await screen.findByText('Your levels');
  expect(hrefs()).toEqual(['/crates/endless/c', '/crates/endless/won', '/crates/endless/a']);
  fireEvent.click(button('Filter: All levels'));
  fireEvent.click(await screen.findByRole('menuitemradio', { name: /^Fewer than 3 stars/ }));
  await vi.waitFor(() => expect(hrefs()).toEqual(['/crates/endless/c?filter=stars', '/crates/endless/a?filter=stars'])); // the way back shows the same
});

test('New level makes one as the range and the Options say, and opens it', async () => {
  const o = open([], { ...start, mode: 'pick' });
  fireEvent.click(await screen.findByRole('button', { name: 'New level' }));
  expect(o.generate).toHaveBeenCalledExactlyOnceWith({ range: [1, 5], mode: 'pick' });
  await vi.waitFor(() => expect(o.where()).toBe('/crates/endless/new'));
});

test('Options that differ from the start show, and Reset ends that at once', async () => {
  const o = open([], { ...start, size: [1, 1], off: ['ice'] });
  await screen.findByText('Large · without Ice');
  expect(within(button(/^Options/)).getByRole('img', { name: 'changed' })).toBeTruthy();
  fireEvent.click(button('Reset'));
  expect(o.options()).toEqual(start);
  expect(screen.queryByRole('img', { name: 'changed' })).toBeNull();
});

test('Options are saved from their dialog', async () => {
  const o = open();
  fireEvent.click(await screen.findByRole('button', { name: 'Options' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Ice' }));
  expect(o.options()).toEqual(start);
  fireEvent.click(button('Save'));
  expect(o.options()).toEqual({ ...start, off: ['ice'] });
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a difficulty past Master is on the bar, and Options say what it means', async () => {
  const o = open();
  fireEvent.input(await screen.findByRole('slider', { name: 'Hardest new level' }), { target: { value: '5' } });
  expect(o.range()).toEqual([1, 6]);
  fireEvent.click(button('Options'));
  expect(screen.getByText('Every kind of clue')).toBeTruthy();
});

test('from a level that found no next one the Options open at once, one time', async () => {
  askForOptions();
  open();
  expect(await screen.findByRole('dialog', { name: 'Options for new levels' })).toBeTruthy();
  expect(optionsAsked()).toBe(false);
});
