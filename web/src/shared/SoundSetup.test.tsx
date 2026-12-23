import { fireEvent, render, screen } from '@solidjs/testing-library';
import { expect, test } from 'vitest';
import { audioPrefs, setVolume, soundSetupDone } from './audio';
import { SoundSetup } from './SoundSetup';
import { VolumeRow } from './VolumeRow';

const button = (name: string) => screen.getByRole('button', { name });
const slider = (name: string) => screen.getByRole('slider', { name }) as HTMLInputElement;

test('the first start mutes both channels at their usual volumes; a speaker or a slider turns one on, Done keeps it', () => {
  render(() => <SoundSetup />);
  const muted = { sfx: { on: false, volume: 0.5 }, music: { on: false, volume: 0.25 } };
  expect(audioPrefs()).toEqual(muted);
  const dialog = screen.getByRole('dialog', { name: 'Sound and music' });
  expect([slider('Volume: Sound effects').value, slider('Volume: Music').value]).toEqual(['50', '25']);
  expect(slider('Volume: Music').getAttribute('aria-valuetext')).toBe('25 %, muted');
  expect(dialog.querySelectorAll('.ui-slider-muted').length).toBe(2);
  // the speaker does something at once, at the volume shown
  fireEvent.click(button('Turn on: Sound effects'));
  expect(audioPrefs()).toEqual({ ...muted, sfx: { on: true, volume: 0.5 } });
  expect(dialog.querySelectorAll('.ui-slider-muted').length).toBe(1);
  fireEvent.click(button('Mute: Sound effects'));
  expect(audioPrefs()).toEqual(muted);
  // so does the slider
  fireEvent.input(slider('Volume: Music'), { target: { value: '40' } });
  expect(audioPrefs()).toEqual({ ...muted, music: { on: true, volume: 0.4 } });
  expect(slider('Volume: Music').getAttribute('aria-valuetext')).toBe('40 %');
  expect(soundSetupDone()).toBe(false);
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull(); // one button
  fireEvent.click(button('Done'));
  expect(screen.queryByRole('dialog', { name: 'Sound and music' })).toBeNull();
  expect(soundSetupDone()).toBe(true);
  expect(JSON.parse(localStorage.getItem('games.audio')!)).toEqual({ ...muted, music: { on: true, volume: 0.4 } });
});

test('a channel whose slider was drawn to 0 comes back at its usual volume', () => {
  setVolume('music', 0.4);
  setVolume('music', 0);
  render(() => <VolumeRow channel="music" icon="music" label="Music" />);
  expect(screen.getByText('Muted')).toBeTruthy();
  fireEvent.click(button('Turn on: Music'));
  expect(audioPrefs().music).toEqual({ on: true, volume: 0.25 });
  expect(screen.getByText('25 %')).toBeTruthy();
});
