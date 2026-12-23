import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { createSignal } from 'solid-js';
import { afterEach, expect, test, vi } from 'vitest';
import type { HolidayId } from '../holiday';
import type { HubGame, LevelResult } from './game';
import { DOOR_ORDER, HolidayBoard, nextOf, placeOf, type BoardSet, type HubHolidays } from './HolidayBoard';

const set = (holiday: HolidayId, from: string, n = 4): BoardSet => ({
  holiday, year: 2026, from, to: from,
  levels: Array.from({ length: n }, (_, i) => ({ id: `${holiday}-${i + 1}`, n: i + 1, day: holiday === 'christmas' ? `2026-12-${String(i + 1).padStart(2, '0')}` : from })),
});
const game = (results: Record<string, LevelResult> = {}) => ({
  id: 'x', path: '/x', badges: { first: 'Flawless', second: 'Swift' }, done: (l: { id: string }) => l.id in results,
  result: (l: { id: string }) => results[l.id] ?? null, tier: () => ({ tier: 3, name: 'Hard' }), picture: () => '',
}) as unknown as HubGame;
const holidays: HubHolidays = { sets: () => [], state: () => 'ok', refresh: () => {}, open: (l, today) => l.day <= today, href: (l) => `/x/holiday/${l.id}`, text: () => '' };
const show = (s: () => BoardSet, today: string, g = game()) =>
  render(() => <Router><Route path="*" component={() => <HolidayBoard set={s()} today={today} game={g} holidays={holidays} />} /></Router>);

afterEach(() => { vi.useRealTimers(); window.history.replaceState(null, '', '/'); });

test('switching from one holiday to another draws the new one: its pieces and its four-piece layout', () => {
  const [s, setS] = createSignal(set('aprilfools', '2026-04-01'));
  show(s, '2026-12-16');
  // a joke box is a box (rect), a heart a path
  const pieces = () => [...document.querySelectorAll('.ui-hb-piece')].map((p) => (p.querySelector('rect') ? 'box' : 'heart'));
  expect(document.querySelector('.ui-hb-few')).toBeTruthy();
  expect(pieces()).toEqual(['box', 'box', 'box', 'box']);
  setS(set('valentine', '2026-02-14'));
  expect(document.querySelector<HTMLElement>('.ui-holiday-board')!.dataset.holiday).toBe('valentine');
  expect(pieces()).toEqual(['heart', 'heart', 'heart', 'heart']);
});

test('each piece says its result, and that it is the next one', () => {
  show(() => set('easter', '2026-03-29'), '2026-04-01', game({ 'easter-1': { stars: 3, first: true, second: true }, 'easter-2': { stars: 2, tip: true } }));
  screen.getByRole('link', { name: 'Egg 1, Hard, solved, 3 of 3 stars, Flawless, Swift' });
  screen.getByRole('link', { name: 'Egg 2, Hard, solved, 2 of 3 stars, with a tip' });
  expect(screen.getByRole('link', { name: 'Egg 3, Hard, Next up' }).dataset.state).toBe('next');
  expect(screen.getByRole('link', { name: 'Egg 4, Hard' }).dataset.state).toBe('open');
  screen.getByRole('img', { name: 'Egg 5: still being prepared' });
  screen.getByText('2 of 24 painted');
});

test('doors open on their day, today’s glows, and one swings open before its level starts', async () => {
  vi.useFakeTimers();
  show(() => set('christmas', '2026-12-01', 23), '2026-12-23', game({ 'christmas-1': { stars: 1 } }));
  expect(screen.getByRole('img', { name: 'Door 24 opens on 24 December' }).dataset.state).toBe('locked');
  const door = screen.getByRole('link', { name: 'Door 23, Hard, Next up' });
  fireEvent.click(door);
  expect(door.className).toContain('ui-hb-opening');
  expect(location.pathname).toBe('/');
  vi.advanceTimersByTime(700);
  await vi.waitFor(() => expect(location.pathname).toBe('/x/holiday/christmas-23'));
});

test('leaving while a door opens starts no level', () => {
  vi.useFakeTimers();
  show(() => set('christmas', '2026-12-01', 3), '2026-12-03');
  fireEvent.click(screen.getByRole('link', { name: /^Door 3,/ }));
  cleanup();
  vi.advanceTimersByTime(700);
  expect(location.pathname).toBe('/');
});

test('next is today’s door, then the first one still shut; nothing when all are solved', () => {
  const s = set('christmas', '2026-12-01', 5), r = { stars: 3 };
  expect(nextOf(game(), holidays, s, '2026-12-04')?.n).toBe(4);
  expect(nextOf(game({ 'christmas-4': r }), holidays, s, '2026-12-04')?.n).toBe(1);
  expect(nextOf(game({ 'christmas-1': r }), holidays, s, '2026-12-01')).toBeNull();
  expect(nextOf(game({ 'easter-1': r }), holidays, set('easter', '2026-03-29'), '2026-03-29')?.n).toBe(2);
});

test('24 doors, each once, and every piece has a place of its own on the board', () => {
  expect([...DOOR_ORDER].sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
  for (const h of ['easter', 'halloween', 'newyear', 'carnival'] as HolidayId[]) {
    for (const [on, w, hgt] of [[{ cols: 4, rows: 6 }, 304, 516], [{ cols: 8, rows: 3 }, 776, 426]] as const) {
      const at = Array.from({ length: 24 }, (_, i) => placeOf(h, i + 1, on)).map(([x, y]) => [(x / 100) * w, (y / 100) * hgt]);
      for (const [i, a] of at.entries()) {
        expect(a[0]).toBeGreaterThan(25); expect(a[0]).toBeLessThan(w - 25); expect(a[1]).toBeGreaterThan(25); expect(a[1]).toBeLessThan(hgt - 25);
        for (const b of at.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(56);
      }
    }
  }
});
