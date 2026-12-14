import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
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

test('without signing in the page offers the appearance and the language alone', async () => {
  await account.refreshAccount();
  open();
  expect(screen.queryByRole('heading', { name: 'Account' })).toBeNull();
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent?.trim())).toEqual(['Appearance', 'Language']);
  const options = within(screen.getByRole('radiogroup', { name: 'Language' })).getAllByRole('radio');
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

test('the appearance follows the device until one is chosen, and changes at once', () => {
  open();
  const group = within(screen.getByRole('radiogroup', { name: 'Appearance' }));
  expect(group.getAllByRole('radio').map((o) => [o.textContent, o.getAttribute('aria-checked')])).toEqual([
    ['Like the device', 'true'], ['Light', 'false'], ['Dark', 'false'],
  ]);
  fireEvent.click(group.getByRole('radio', { name: 'Light' }));
  expect(document.documentElement.dataset.theme).toBe('light');
  expect(localStorage.getItem('games.theme')).toBe('light');
  expect(group.getByRole('radio', { name: 'Light' }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(group.getByRole('radio', { name: 'Like the device' }));
  expect(localStorage.getItem('games.theme')).toBeNull();
  expect(document.documentElement.dataset.theme).toBe('dark'); // jsdom's device has no light setting
});
