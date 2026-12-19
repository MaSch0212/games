// Settings of this device for every game (not synced: a phone and a desktop want different controls). The key keeps
// its first game's name, so a setting made before stays.
import { createSignal } from 'solid-js';

const KEY = 'games.sokoban.prefs';
/** dpad: the arrow buttons shown; leftHanded: the most used buttons and the arrows on the left (else the right). */
type Prefs = { dpad: boolean; leftHanded: boolean };

const read = (): Prefs => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)!);
    if (s && typeof s === 'object') return { dpad: s.dpad === true, leftHanded: s.leftHanded === true };
  } catch { /* ignore */ }
  return { dpad: false, leftHanded: false };
};
const [prefs, setPrefs] = createSignal<Prefs>(read());

function set(next: Partial<Prefs>) {
  setPrefs({ ...prefs(), ...next });
  try { localStorage.setItem(KEY, JSON.stringify(prefs())); } catch { /* storage unavailable */ }
}

export const dpadShown = () => prefs().dpad;
export const setDpadShown = (on: boolean) => set({ dpad: on });
/**
 * Left-handed: the most used controls on the left (Sokoban's Undo, Restart and arrows; Bubbles' buttons; Hive's
 * Honey/Empty switch, Pim moving to the right). Set in the settings and in each game's help.
 */
export const leftHanded = () => prefs().leftHanded;
export const setLeftHanded = (on: boolean) => set({ leftHanded: on });

/** A touch screen is the main way to play: swipes instead of keys, and the arrow buttons can be shown. */
export const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** The tutorial that explains the controls of this device. */
export const controlsTutorial = () => (touchScreen() ? 'touch' : 'keys');
