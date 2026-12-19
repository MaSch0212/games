import { render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { expect, test, vi } from 'vitest';
import { createLevelFilters } from '../../shared/LevelFilters';
import type { HiveLevel } from '../levels';
import { missing } from '../state/filters';
import { mine } from '../state/mine';
import { WorkshopTab } from './WorkshopTab';

const COMB = { w: 3, h: 2, rows: ['eEh', '.e.'], marks: ['nn.', '.n.'], lines: [] as [number, number, string, string][] };
const OK = { status: 'ok' as const, tier: 2, label: 'Medium', stars: [1, 0], par: 60, features: ['count'] };
const shared = (id: string, name: string) => ({ id, name, author: 'Tester', ...COMB, tier: 2, label: 'Medium', stars: [1, 0], par: 60, features: ['count'], publishedAt: '2026-12-19T20:00:00Z' });

function open() {
  window.history.replaceState(null, '', '/hive');
  render(() => <Router><Route path="*" component={() => <WorkshopTab filters={createLevelFilters<HiveLevel>(missing)} />} /></Router>);
}

// first: the own levels stay in the store's memory for the rest of the file
test('with no own level and the server out of reach, the Workshop says so', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
  open();
  expect(screen.getByText('You have not built a level yet. Start a new one.')).toBeTruthy();
  expect(await screen.findByText(/could not be loaded/)).toBeTruthy();
});

test('the Workshop lists the own levels and those others shared (not the own ones twice), each opening to play', async () => {
  const own = mine.create('My comb', COMB, OK);
  const levels = [shared('other-1', 'From a friend'), shared(own.id, 'My comb')];
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ levels }), { status: 200 })));
  open();
  expect(screen.getByText('My comb')).toBeTruthy();
  const friend = await screen.findByText('From a friend');
  expect(friend.closest('a')!.getAttribute('href')).toBe('/hive/shared/other-1');
  expect(screen.getByText('by Tester')).toBeTruthy();
  expect(screen.getAllByText('My comb')).toHaveLength(1);
});
