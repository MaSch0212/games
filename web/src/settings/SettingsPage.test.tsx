import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen, within } from '@solidjs/testing-library';
import { beforeEach, expect, test, vi } from 'vitest';
import * as account from '../shared/account';
import { save } from '../crates/state/save';
import { setVolume } from '../shared/audio';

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

test('without signing in the page offers the statistics, sound, the controls, the appearance, the wardrobe and the language alone', async () => {
  await account.refreshAccount();
  open();
  expect(screen.queryByRole('heading', { name: 'Account' })).toBeNull();
  expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent?.trim())).toEqual(['Your statistics', 'Sound', 'Controls', 'Appearance', "Pim's wardrobe", 'Language']);
  expect(screen.getByText(/Nothing played yet/)).toBeTruthy();
  expect(screen.queryByRole('link', { name: /Statistics of all players/ })).toBeNull();
  const options = within(screen.getByRole('radiogroup', { name: 'Language' })).getAllByRole('radio');
  expect(options.map((o) => [o.textContent, o.getAttribute('aria-checked')])).toEqual([
    ['Device language', 'true'], ['English', 'false'], ['Deutsch', 'false'],
  ]);
  fireEvent.click(screen.getByRole('radio', { name: 'Deutsch' }));
  expect(setLang).toHaveBeenCalledWith('de');
  fireEvent.click(screen.getByRole('radio', { name: 'Device language' })); // already chosen: nothing to do
  expect(setLang).toHaveBeenCalledTimes(1);
});

test('sound effects and music can be muted and their volume set', () => {
  open();
  const sfxVolume = screen.getByRole('slider', { name: 'Volume: Sound effects' }) as HTMLInputElement;
  const musicVolume = screen.getByRole('slider', { name: 'Volume: Music' }) as HTMLInputElement;
  expect([sfxVolume.value, musicVolume.value]).toEqual(['50', '25']);
  fireEvent.click(screen.getByRole('button', { name: 'Mute: Music' }));
  expect(screen.getByRole('button', { name: 'Turn on: Music' }).getAttribute('aria-pressed')).toBe('true');
  expect(JSON.parse(localStorage.getItem('games.audio')!).music).toEqual({ on: false, volume: 0.25 });
  fireEvent.input(musicVolume, { target: { value: '40' } }); // raising it turns it on again
  expect(JSON.parse(localStorage.getItem('games.audio')!).music).toEqual({ on: true, volume: 0.4 });
  expect(screen.getByRole('button', { name: 'Mute: Music' })).toBeTruthy();
  setVolume('music', 0.25);
});

test('the holiday decorations can be switched off and on', () => {
  open();
  const group = screen.getByRole('radiogroup', { name: 'Holiday decorations' });
  expect(within(group).getByRole('radio', { name: 'On' }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(within(group).getByRole('radio', { name: 'Off' }));
  expect(localStorage.getItem('games.holidays')).toBe('off');
  expect(within(group).getByRole('radio', { name: 'Off' }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(within(group).getByRole('radio', { name: 'On' }));
  expect(localStorage.getItem('games.holidays')).toBe(null);
});

test('the wardrobe offers the holiday outfit, nothing, and only the outfits won', () => {
  save.markSeen(['outfit-santa']);
  open();
  const group = screen.getByRole('radiogroup', { name: 'Wardrobe' });
  const santa = within(group).getByRole('radio', { name: 'Santa hat' });
  expect((santa as HTMLButtonElement).disabled).toBe(false);
  expect((within(group).getByRole('radio', { name: /Not yet: win a level on Easter/ }) as HTMLButtonElement).disabled).toBe(true);
  expect(within(group).getByRole('radio', { name: 'Holiday outfit' }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(santa);
  expect(localStorage.getItem('games.crates.outfit')).toBe('santa');
  fireEvent.click(within(group).getByRole('radio', { name: 'Holiday outfit' }));
  expect(localStorage.getItem('games.crates.outfit')).toBe(null);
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

test('in testing mode a holiday can be picked to see its decorations; back to the real date after', async () => {
  const { setTesting } = await import('../crates/state/testing');
  const { holiday } = await import('../shared/holiday');
  open();
  expect(screen.queryByRole('combobox', { name: 'Show the decorations of' })).toBeNull();
  setTesting(true);
  const pick = await screen.findByRole('combobox', { name: 'Show the decorations of' }) as HTMLSelectElement;
  fireEvent.change(pick, { target: { value: 'halloween' } });
  expect(holiday()).toBe('halloween');
  expect(document.documentElement.dataset.holiday).toBe('halloween');
  fireEvent.change(pick, { target: { value: 'christmaseve' } });
  expect(holiday()).toBe('christmas');
  expect(document.documentElement.classList.contains('christmas-days')).toBe(true);
  fireEvent.change(pick, { target: { value: '' } });
  expect(localStorage.getItem('games.clockShift')).toBeNull();
  setTesting(false);
});

test('signed in, the statistics come from the account, and an admin finds the way to everyone\'s', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/auth/providers') return Response.json({ providers: ['google'] });
    if (url === '/api/account') return Response.json({ identities: [{ provider: 'google', name: 'Me', email: '' }], username: 'Me', admin: true });
    if (url.startsWith('/api/account/stats')) {
      return Response.json({ seconds: 7500, days: 3, first: '2026-12-01', streak: 2, bestStreak: 2, achievements: 0, recent: [],
        games: [{ id: 'crates', seconds: 7500, days: 3, solved: 12, daily: 2, onTime: 1, flawless: 4, built: 0, shared: 0 }] });
    }
    return new Response(null, { status: 204 });
  }));
  await account.refreshAccount();
  open();
  expect((await screen.findAllByText('2 h 05 min')).length).toBe(2); // in all, and Crates' bar
  expect(screen.getByText('12')).toBeTruthy(); // Crates levels solved
  expect(screen.getByRole('link', { name: /Statistics of all players/ }).getAttribute('href')).toBe('/admin/stats');
});
