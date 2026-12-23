import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, waitFor, within } from '@solidjs/testing-library';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { watchLayout } from '../../shared/layout';
import type { LegacyLevel } from '../state/legacy';

const { list, daily, holidays } = vi.hoisted(() => {
  const level = (id: string, label: string, tier: number, more: object = {}) => ({ id, rows: ['aA'], marks: ['  '], lines: [], stars: [0, 1], par: 60, tier, label, ...more });
  return {
    list: [level('c1', 'easy', 1), level('c2', 'hard', 3), level('c3', 'extreme', 5, { extreme: true }), level('c4', 'unfair', 5, { unfair: true }), level('c5', 'hard', 3)].map((l, i) => ({ ...l, group: 'campaign', no: i + 1 })),
    daily: [level('d1', 'hard', 3, { date: '2025-12-30' }), level('d2', 'hard', 3, { date: '2026-11-30' }), level('d3', 'expert', 4, { date: '2026-12-01' }), level('d4', 'hard', 3, { date: '2026-12-02' })].map((l, i) => ({ ...l, group: 'daily', no: i + 1 })),
    holidays: [
      { holiday: 'halloween', year: 2026, levels: [{ ...level('h1', 'medium', 2), group: 'holiday', no: 1 }] },
      { holiday: 'christmas', year: 2026, levels: [{ ...level('x1', 'medium', 2), group: 'holiday', no: 1 }, { ...level('x2', 'hard', 3), group: 'holiday', no: 2 }] },
    ],
  };
});
const load = vi.hoisted(() => ({ fails: false }));
vi.mock('../state/legacy', async () => {
  const { createSignal } = await import('solid-js');
  const [campaign, setCampaign] = createSignal<unknown[]>([]);
  return {
    legacyCampaign: campaign, legacyDaily: () => daily, legacyHolidays: () => holidays, refreshLegacy: async () => {},
    loadLegacyCampaign: async () => { if (load.fails) { setCampaign([]); throw new Error('offline'); } setCampaign(list); },
  };
});

const was = [innerWidth, innerHeight];
const size = (w: number, h: number) => { Object.assign(window, { innerWidth: w, innerHeight: h }); window.dispatchEvent(new Event('resize')); };
beforeEach(() => {
  watchLayout();
  sessionStorage.clear();
  load.fails = false;
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })));
  window.history.replaceState(null, '', '/hive#legacy');
});
afterEach(() => size(was[0], was[1]));
async function open() {
  const { HubPage } = await import('../hub/HubPage');
  return render(() => <Router><Route path="/hive" component={HubPage} /></Router>);
}
const tiles = () => screen.getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('/hive/legacy/'));

test('a phone: the campaign, and its levels lead into the old ones', async () => {
  size(390, 844);
  await open();
  await screen.findByRole('link', { name: 'Level 1, Easy' });
  expect(tiles().map((a) => a.getAttribute('href'))).toEqual(list.map((l) => `/hive/legacy/${l.id}`));
  screen.getByRole('link', { name: 'Level 3, Extreme' });
  screen.getByRole('link', { name: 'Level 4, Unfair' });
  expect(tiles().map((a) => a.querySelector('[data-mark]')?.getAttribute('data-mark') ?? '')).toEqual(['', '', 'extreme', 'unfair', '']);
});

test('the filter tells how many there are of each, shows that it is on, and can be reset', async () => {
  size(390, 844);
  await open();
  fireEvent.click(await screen.findByRole('button', { name: 'Filter' }));
  const menu = await screen.findByRole('dialog', { name: 'Difficulty' });
  expect(within(menu).getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(['All, 5 levels', 'Easy, 1 level', 'Hard, 2 levels', 'Extreme, 1 level', 'Unfair, 1 level']);
  fireEvent.click(within(menu).getByRole('radio', { name: 'Hard, 2 levels' }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Difficulty' })).toBeNull());
  expect(tiles()).toHaveLength(2);
  screen.getByRole('button', { name: 'Filter, on' });
  screen.getByText('Hard · 2 levels');
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  expect(tiles()).toHaveLength(5);
  screen.getByRole('button', { name: 'Filter' });
});

test('the wide button opens the collections; months and holidays are headings, the newest first', async () => {
  size(390, 844);
  await open();
  fireEvent.click(await screen.findByRole('button', { name: 'Campaign, 0 of 5: choose another collection' }));
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Collections' })).getByRole('button', { name: /Daily challenges/ }));
  expect(await screen.findAllByRole('heading', { name: /^December/ })).toHaveLength(2); // this year's, and the one of 2025
  expect(screen.queryByRole('button', { name: 'Filter' })).toBeNull();
  expect(tiles().map((a) => a.getAttribute('href'))).toEqual(['/hive/legacy/d4', '/hive/legacy/d3', '/hive/legacy/d2', '/hive/legacy/d1']);

  fireEvent.click(screen.getByRole('button', { name: /^Daily challenges, 0 of 4/ }));
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Collections' })).getByRole('button', { name: /Holidays/ }));
  await screen.findByRole('heading', { name: /Christmas 2026/ });
  expect(tiles().map((a) => a.getAttribute('href'))).toEqual(['/hive/legacy/x1', '/hive/legacy/x2', '/hive/legacy/h1']);
});

test('coming back shows the same collection and filter', async () => {
  size(390, 844);
  sessionStorage.setItem('hive.legacy.group', 'campaign');
  sessionStorage.setItem('hive.legacy.pick', 'extreme');
  await open();
  await screen.findByRole('link', { name: 'Level 3, Extreme' });
  expect(tiles()).toHaveLength(1);
});

test('on a desktop the collections and the difficulties are open on the left', async () => {
  size(1440, 900);
  await open();
  const groups = await screen.findByRole('group', { name: 'Collections' });
  expect(within(groups).getAllByRole('button')).toHaveLength(3);
  fireEvent.click(await screen.findByRole('radio', { name: 'Unfair, 1 level' }));
  expect(tiles()).toHaveLength(1);
  fireEvent.click(within(groups).getByRole('button', { name: /Holidays/ }));
  expect(screen.queryByRole('radiogroup', { name: 'Difficulty' })).toBeNull();
});

test('a campaign that does not load says so and can be asked for again', async () => {
  size(390, 844);
  load.fails = true;
  await open();
  const again = await screen.findByRole('button', { name: 'Try again' });
  load.fails = false;
  fireEvent.click(again);
  await screen.findByRole('link', { name: 'Level 1, Easy' });
});

test('months name their year when it is not this one', async () => {
  const { byMonth } = await import('./Legacy');
  expect(byMonth(daily as unknown as LegacyLevel[], 2026).map((p) => [p.title, p.levels.map((l) => l.id)])).toEqual([['December', ['d4', 'd3']], ['November', ['d2']], ['December 2025', ['d1']]]);
});
