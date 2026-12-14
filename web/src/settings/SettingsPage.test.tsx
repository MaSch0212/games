import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import * as account from '../shared/account';

const setLang = vi.fn();
vi.mock('../shared/i18n', async (actual) => ({ ...(await actual<typeof import('../shared/i18n')>()), setLang: (code: string | null) => setLang(code) }));
const { SettingsPage } = await import('./SettingsPage');

beforeEach(() => {
  setLang.mockClear();
  vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === '/api/auth/providers' ? Response.json({ providers: [] }) : new Response('no', { status: 404 }))));
  account.reloadAccount();
});

const open = () => {
  window.history.replaceState(null, '', '/settings');
  render(() => <Router><Route path="/settings" component={SettingsPage} /></Router>);
};

test('without signing in the page offers the language alone', async () => {
  await account.refreshAccount();
  open();
  expect(screen.queryByRole('heading', { name: 'Account' })).toBeNull();
  const options = screen.getAllByRole('radio');
  expect(options.map((o) => [o.textContent, o.getAttribute('aria-checked')])).toEqual([
    ['Device language', 'true'], ['English', 'false'], ['Deutsch', 'false'],
  ]);
  fireEvent.click(screen.getByRole('radio', { name: 'Deutsch' }));
  expect(setLang).toHaveBeenCalledWith('de');
  fireEvent.click(screen.getByRole('radio', { name: 'Device language' })); // already chosen: nothing to do
  expect(setLang).toHaveBeenCalledTimes(1);
});

test('the chosen language is marked', () => {
  localStorage.setItem('games.lang', 'en');
  open();
  expect(screen.getByRole('radio', { name: 'English' }).getAttribute('aria-checked')).toBe('true');
  localStorage.removeItem('games.lang');
});
