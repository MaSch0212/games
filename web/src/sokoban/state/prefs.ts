// Settings of this device (not synced: a phone and a desktop want different controls).
import { createSignal } from 'solid-js';

const KEY = 'games.sokoban.prefs';
type Prefs = { dpad: boolean };

const read = (): Prefs => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)!);
    if (s && typeof s === 'object') return { dpad: s.dpad === true };
  } catch { /* ignore */ }
  return { dpad: false };
};
const [prefs, setPrefs] = createSignal<Prefs>(read());

export const dpadShown = () => prefs().dpad;
export function setDpadShown(on: boolean) {
  setPrefs({ ...prefs(), dpad: on });
  try { localStorage.setItem(KEY, JSON.stringify(prefs())); } catch { /* storage unavailable */ }
}

/** A touch screen is the main way to play: swipes instead of keys, and the arrow buttons can be shown. */
export const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** The tutorial that explains the controls of this device. */
export const controlsTutorial = () => (touchScreen() ? 'touch' : 'keys');
