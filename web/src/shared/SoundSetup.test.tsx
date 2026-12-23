import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test } from 'vitest';
import { audioPrefs, soundSetupDone } from './audio';
import { SoundSetup } from './SoundSetup';

test('the first start mutes both channels and asks about sound', () => {
  render(() => <SoundSetup />);
  expect(audioPrefs()).toEqual({ sfx: { on: false, volume: 0 }, music: { on: false, volume: 0 } });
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
