import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createSignal, Show } from 'solid-js';
import { expect, test, vi } from 'vitest';
import { closesHelp } from './dialog-keys';
import { MuchNew } from './MuchNew';
import { SoundSetup, soundSetupOpen } from './SoundSetup';

test('Escape goes to the dialog on top, and one held down never reaches the cards that come next', () => {
  // as a game has it: the question first, then the cards, which Escape closes (and so marks as seen)
  const seen = vi.fn();
  const [asked, setAsked] = createSignal(true);
  const game = (e: KeyboardEvent) => { if (closesHelp(e)) seen(); };
  window.addEventListener('keydown', game);
  render(() => <><Show when={asked()}><MuchNew much={{ what: '3 features', leave: () => {} }} onStay={() => setAsked(false)} /></Show><SoundSetup /></>);
  expect(soundSetupOpen()).toBe(true);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect([soundSetupOpen(), asked(), seen.mock.calls.length]).toEqual([false, true, 0]); // the sound's dialog only
  fireEvent.keyDown(document.body, { key: 'Escape', repeat: true });
  expect(asked()).toBe(true);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect([asked(), seen.mock.calls.length]).toEqual([false, 0]);
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.keyDown(document.body, { key: 'Escape', repeat: true });
  expect(seen).not.toHaveBeenCalled();
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(seen).toHaveBeenCalledOnce();
  window.removeEventListener('keydown', game);
});
