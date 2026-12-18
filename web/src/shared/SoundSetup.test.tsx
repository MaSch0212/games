import { Route, Router } from '@solidjs/router';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test, vi } from 'vitest';
import * as account from './account';
import { AccountPrompt } from './account-ui';
import { audioPrefs, soundSetupDone } from './audio';
import { SoundSetup } from './SoundSetup';

test('the first start mutes both channels and asks about sound after the question about signing in', async () => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === '/api/auth/providers' ? Response.json({ providers: ['google'] }) : new Response('no', { status: 401 }))));
  account.reloadAccount();
  window.history.replaceState(null, '', '/');
  render(() => <Router><Route path="/" component={() => <><AccountPrompt /><SoundSetup /></>} /></Router>);
  expect(audioPrefs()).toEqual({ sfx: { on: false, volume: 0 }, music: { on: false, volume: 0 } });
  // the server has not answered yet: it may still ask to sign in, so the sound waits
  expect(screen.queryByRole('dialog', { name: 'Sound and music' })).toBeNull();
  await account.refreshAccount();
  expect(screen.getByRole('dialog', { name: 'Sync your progress?' })).toBeTruthy();
  expect(screen.queryByRole('dialog', { name: 'Sound and music' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Play without signing in' }));
  screen.getByRole('dialog', { name: 'Sound and music' });
  const sliders = screen.getAllByRole('slider') as HTMLInputElement[];
  expect(sliders.map((s) => s.value)).toEqual(['0', '0']);
  fireEvent.input(screen.getByRole('slider', { name: 'Volume: Music' }), { target: { value: '40' } }); // only the music
  expect(audioPrefs()).toEqual({ sfx: { on: false, volume: 0 }, music: { on: true, volume: 0.4 } });
  expect(soundSetupDone()).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('dialog', { name: 'Sound and music' })).toBeNull();
  expect(soundSetupDone()).toBe(true);
  expect(JSON.parse(localStorage.getItem('games.audio')!).music).toEqual({ on: true, volume: 0.4 });
});
