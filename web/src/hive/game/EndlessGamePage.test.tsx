import { fireEvent, render, screen } from '@solidjs/testing-library';
import { Route, Router } from '@solidjs/router';
import { expect, test, vi } from 'vitest';
import { reloadAccount } from '../../shared/account';
import { LEVELS } from '../levels';
import { endless } from '../state/endless';
import { save } from '../state/save';
import { EndlessGamePage } from './EndlessGamePage';

test('an Endless level is only on this device: More has no line for how others did, and nothing asks for it', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const asked = vi.fn(async (_url: string) => new Response('{}', { status: 404 }));
  vi.stubGlobal('fetch', asked);
  localStorage.setItem('games.account.providers', '["google"]');
  reloadAccount();
  save.markSeen('basic'); localStorage.setItem('games.hive.intro', 'seen');
  const def = { ...LEVELS[0], id: 'made-here', n: 3 };
  vi.spyOn(endless, 'find').mockImplementation((id) => (id === def.id ? def : null));
  window.history.replaceState(null, '', `/hive/endless/${def.id}`);
  render(() => <Router><Route path="/hive/endless/:id" component={EndlessGamePage} /><Route path="*" component={() => null} /></Router>);
  fireEvent.click(screen.getByRole('button', { name: 'More' }));
  await screen.findByRole('button', { name: 'Settings' });
  expect(screen.queryByRole('button', { name: /How others did/ })).toBeNull();
  expect(asked.mock.calls.filter(([url]) => String(url).includes('/results'))).toEqual([]);
});
