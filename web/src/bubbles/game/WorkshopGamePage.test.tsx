import { fireEvent, render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { expect, test, vi } from 'vitest';
import { mine } from '../state/mine';
import { OwnGamePage } from './WorkshopGamePage';
import { Game } from './Game';
import { LEVELS } from '../levels';
import { save } from '../state/save';

test('an own level, played from the editor, leads back to its editor', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const ok = { status: 'ok' as const, par: 5, shots: 5, points: 100, stars: [100, 200], tier: 1, label: 'Easy', mech: [] };
  const l = mine.create('Back test', ['RRGG', 'GGRR'], 7, false, ok);
  window.history.replaceState(null, '', `/bubbles/mine/${l.id}`);
  render(() => <Router><Route path="/bubbles/mine/:id" component={OwnGamePage} /><Route path="*" component={() => null} /></Router>);
  expect(screen.getByRole('link', { name: /Level editor/ }).getAttribute('href')).toBe(`/bubbles/editor/${l.id}`);
});

test('a level, once won, opens a copy of its own in the editor (an own level does not: its editor is the way back)', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const lv = LEVELS[0];
  window.history.replaceState(null, '', '/bubbles/level/1');
  const page = () => <Game def={lv} kind="Level" num="1" />;
  const { unmount } = render(() => <Router><Route path="/bubbles/level/:n" component={page} /><Route path="*" component={() => null} /></Router>);
  save.markSeen('basic');
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  expect(screen.getByRole('button', { name: 'Restart' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Edit a copy' })).toBeNull(); // not won yet
  save.recordWin(lv, 1e6, 10, false);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit a copy' }));
  const copy = mine.list()[0];
  await vi.waitFor(() => expect(location.pathname).not.toBe('/bubbles/level/1'));
  expect([copy.name, copy.copied, location.pathname]).toEqual(['Level 1 (copy)', true, `/bubbles/editor/${copy.id}`]);
  unmount();
});

test('a sync that leaves the level as it is leaves the running game alone; a changed one starts anew', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const ok = { status: 'ok' as const, par: 5, shots: 5, points: 100, stars: [100, 200, 300], tier: 1, label: 'Easy', mech: [] };
  const l = mine.create('Sync test', ['RRGG', 'GGRR'], 7, false, ok);
  window.history.replaceState(null, '', `/bubbles/mine/${l.id}`);
  render(() => <Router><Route path="/bubbles/mine/:id" component={OwnGamePage} /><Route path="*" component={() => null} /></Router>);
  const game = document.querySelector('.ui-play');
  expect(game).not.toBeNull();
  expect(mine.absorb([{ ...l, name: 'Renamed elsewhere', updatedAt: l.updatedAt + 10 }])).toBe(true);
  mine.create('Another one', l.rows, 8);
  expect(document.querySelector('.ui-play')).toBe(game);
  mine.absorb([{ ...l, rows: ['GGRR', 'RRGG'], updatedAt: l.updatedAt + 20 }]);
  expect(document.querySelector('.ui-play')).not.toBeNull();
  expect(document.querySelector('.ui-play')).not.toBe(game);
});
