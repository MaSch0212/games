import { cleanup, render, screen, fireEvent } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { createRoot } from 'solid-js';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { usePageClass } from '../../shared/page';
import { save } from '../state/save';
import { HubPage } from './HubPage';

const level = (date: string) => ({ id: `daily-${date}`, date, theme: 'ice', rows: ['#####', '#@$.#', '#####'], par: 10, score: 40, tier: 3, label: 'Hard', mech: [] });
const campaign = [{ id: 'a', rows: ['#'], par: 3, score: 1, tier: 1, label: 'Easy', mech: [] }];
// Thursday the 17th has begun at UTC+14, so the server already serves it; here it is still Wednesday
// and the first week of the server: two weeks ago, then a week the server was off
const dailies = ['2026-12-17', '2026-12-16', '2026-12-15', '2026-12-14', '2026-12-06', '2026-12-05', '2026-12-04', '2026-12-03', '2026-12-02', '2026-12-01', '2026-11-30'].map(level);

// one save for the whole file: the tests run in order and add to it
async function open(hash = '') {
  window.history.replaceState(null, '', '/sokoban' + hash);
  render(() => (<Router><Route path="/sokoban" component={HubPage} /></Router>));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 16, 20, 0));
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(
    String(url).startsWith('/api/daily') ? { levels: dailies } : { version: 'v', campaign },
  ))));
});
afterEach(() => vi.useRealTimers());

test('the week is a plan of seven rooms: played days are links, days to come are locked', async () => {
  save.absorb({ best: { 'daily-2026-12-14': 10, 'daily-2026-12-15': 30 }, onTime: { 'daily-2026-12-14': true } });
  await open('#daily');
  await vi.waitFor(() => expect(document.querySelectorAll('.week-map .room').length).toBe(7));
  const rooms = [...document.querySelectorAll<HTMLElement>('.week-map .room')];
  expect(rooms.map((r) => r.getAttribute('href'))).toEqual(['/sokoban/daily/2026-12-14', '/sokoban/daily/2026-12-15', '/sokoban/daily/2026-12-16', null, null, null, null]);
  expect(rooms.map((r) => r.classList.contains('solved'))).toEqual([true, true, false, false, false, false, false]);
  expect(rooms[0].getAttribute('aria-label')).toMatch(/Solved on the day$/);
  expect(rooms[1].getAttribute('aria-label')).toMatch(/Solved later$/);
  expect(rooms[3].getAttribute('aria-label')).toMatch(/^Thursday, December 17: Opens on/); // served already, but not yet here
  expect(rooms[2].classList.contains('today')).toBe(true);
  // every playable day shows its difficulty, as today's card does; days to come don't give it away
  expect(rooms[0].getAttribute('aria-label')).toMatch(/^Monday, December 14 · Hard: /);
  expect(rooms.map((r) => r.querySelectorAll('.pip.on').length)).toEqual([3, 3, 3, 0, 0, 0, 0]);
  // the doors: lit behind each solved day
  expect([...document.querySelectorAll('.week-map .door')].map((d) => d.classList.contains('open'))).toEqual([true, true, false, false, false, false]);
  expect(document.querySelector('.daily-card')?.getAttribute('href')).toBe('/sokoban/daily/2026-12-16');
  expect(screen.queryByText("Today's daily challenge is waiting.")).toBeNull(); // not on its own tab
  expect(screen.getByText('Solve today\'s level to start a streak')).toBeTruthy();
  fireEvent.click(screen.getByRole('tab', { name: 'Levels' }));
  expect(await screen.findByText("Today's daily challenge is waiting.")).toBeTruthy();
});

test("the reminder goes once today's challenge is solved", async () => {
  await open();
  expect(await screen.findByText("Today's daily challenge is waiting.")).toBeTruthy();
  document.body.innerHTML = '';
  save.absorb({ best: { 'daily-2026-12-16': 10 }, onTime: { 'daily-2026-12-16': true } });
  await open();
  await vi.waitFor(() => expect(document.querySelectorAll('#level-list .lvl').length).toBe(1));
  expect(screen.queryByText("Today's daily challenge is waiting.")).toBeNull();
});

test('earlier weeks are picked with the arrows or from the list; the pick is kept only for coming back from a level', async () => {
  await open('#daily');
  await vi.waitFor(() => expect(document.querySelectorAll('.week-map .room').length).toBe(7));
  const select = screen.getByRole('combobox', { name: 'Choose a week' }) as HTMLSelectElement;
  // only weeks with levels: this one and the first, not the week without any
  expect([...select.options].map((o) => o.value)).toEqual(['2026-12-14', '2026-11-30']);
  expect(select.value).toBe('2026-12-14');
  expect((screen.getByRole('button', { name: 'Week after' }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Week before' }));
  const hrefs = () => [...document.querySelectorAll('.week-map .room')].map((r) => r.getAttribute('href'));
  expect(hrefs()[0]).toBe('/sokoban/daily/2026-11-30');
  expect(hrefs().every(Boolean)).toBe(true); // every day of that week can still be played
  expect((screen.getByRole('button', { name: 'Week before' }) as HTMLButtonElement).disabled).toBe(true);
  const reopen = async (from: 'game' | null) => {
    cleanup();
    if (from) createRoot(() => usePageClass(from)); // the page shown before the overview
    await open('#daily');
    await vi.waitFor(() => expect(document.querySelectorAll('.week-map .room').length).toBe(7));
  };
  // a day opened, then back from its level: the same week
  fireEvent.click(document.querySelector('.week-map .room')!);
  await vi.waitFor(() => expect(location.pathname).toBe('/sokoban/daily/2026-11-30'));
  await reopen('game');
  expect(hrefs()[0]).toBe('/sokoban/daily/2026-11-30');
  // another tab and back: this week again
  fireEvent.click(screen.getByRole('tab', { name: 'Levels' }));
  await vi.waitFor(() => expect(document.querySelector('.week-map')).toBeNull());
  fireEvent.click(screen.getByRole('tab', { name: 'Challenges' }));
  await vi.waitFor(() => expect(hrefs()[0]).toBe('/sokoban/daily/2026-12-14'));
  // the week picked, then the overview opened again without a level in between (a reload): this week
  fireEvent.click(screen.getByRole('button', { name: 'Week before' }));
  await reopen(null);
  expect(hrefs()[0]).toBe('/sokoban/daily/2026-12-14');
});

test('the tabs are Levels, Challenges, Endless, Workshop', async () => {
  await open();
  expect(screen.getAllByRole('tab').map((x) => x.getAttribute('aria-label'))).toEqual(['Levels', 'Challenges', 'Endless', 'Workshop']);
});

test('#daily opens Challenges with Daily; the switch shows the holidays and back', async () => {
  await open('#daily');
  await vi.waitFor(() => expect(document.querySelectorAll('.week-map .room').length).toBe(7));
  expect(screen.getByRole('tab', { name: 'Challenges' }).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByRole('button', { name: 'Daily' }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Holidays' }));
  await vi.waitFor(() => expect(location.hash).toBe('#holidays'));
  expect(document.querySelector('.week-map')).toBeNull();
  expect(screen.getByRole('button', { name: 'Holidays' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText('Holiday levels appear here from the first holiday on.')).toBeTruthy();
  expect(screen.getByRole('tab', { name: 'Challenges' }).getAttribute('aria-selected')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Daily' }));
  await vi.waitFor(() => expect(location.hash).toBe('#daily'));
  await vi.waitFor(() => expect(document.querySelectorAll('.week-map .room').length).toBe(7));
});
