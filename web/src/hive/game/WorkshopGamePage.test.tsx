import { render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { expect, test, vi } from 'vitest';
import { mine } from '../state/mine';
import { OwnGamePage } from './WorkshopGamePage';

test('an own level, played from the editor, leads back to its editor', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.setItem('games.hive.intro', 'seen');
  const ok = { status: 'ok' as const, tier: 2, label: 'Medium', stars: [1, 0], par: 60, features: ['count'] };
  const l = mine.create('Back test', { w: 3, h: 2, rows: ['eEh', '.e.'], marks: ['nn.', '.n.'], lines: [] }, ok);
  window.history.replaceState(null, '', `/hive/mine/${l.id}`);
  render(() => <Router><Route path="/hive/mine/:id" component={OwnGamePage} /><Route path="*" component={() => null} /></Router>);
  expect(screen.getByRole('link', { name: /Level editor/ }).getAttribute('href')).toBe(`/hive/editor/${l.id}`);
});
