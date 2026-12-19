import { render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { expect, test, vi } from 'vitest';
import { mine } from '../state/mine';
import { OwnGamePage } from './WorkshopGamePage';

test('an own level, played from the editor, leads back to its editor', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const ok = { status: 'ok' as const, par: 5, shots: 5, points: 100, stars: [100, 200], tier: 1, label: 'Easy', mech: [] };
  const l = mine.create('Back test', ['RRGG', 'GGRR'], 7, false, ok);
  window.history.replaceState(null, '', `/bubbles/mine/${l.id}`);
  render(() => <Router><Route path="/bubbles/mine/:id" component={OwnGamePage} /><Route path="*" component={() => null} /></Router>);
  expect(screen.getByRole('link', { name: /Level editor/ }).getAttribute('href')).toBe(`/bubbles/editor/${l.id}`);
});
