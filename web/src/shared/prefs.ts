// Settings of this device for every game (not synced: a phone and a desktop want different controls). The key keeps
// its first game's name, so a setting made before stays.
import { createSignal } from 'solid-js';

const KEY = 'games.crates.prefs';
/**
 * dpad: the arrow buttons shown; leftHanded: the most used buttons and the arrows on the left (else the right); shapes: each
 * colour has a shape as well; swapClicks: Hive's left and right mouse button trade places;
 * touchSwitch: Hive's Honey/Empty switch also beside a mouse, where there is a touch screen (on until it is turned off).
 */
type Prefs = { dpad: boolean; leftHanded: boolean; shapes: boolean; swapClicks: boolean; touchSwitch: boolean };

const read = (): Prefs => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY)!);
    if (s && typeof s === 'object') return { dpad: s.dpad === true, leftHanded: s.leftHanded === true, shapes: s.shapes === true, swapClicks: s.swapClicks === true, touchSwitch: s.touchSwitch !== false };
  } catch { /* ignore */ }
  return { dpad: false, leftHanded: false, shapes: false, swapClicks: false, touchSwitch: true };
};
const [prefs, setPrefs] = createSignal<Prefs>(read());

function set(next: Partial<Prefs>) {
  setPrefs({ ...prefs(), ...next });
  try { localStorage.setItem(KEY, JSON.stringify(prefs())); } catch { /* storage unavailable */ }
}

export const dpadShown = () => prefs().dpad;
export const setDpadShown = (on: boolean) => set({ dpad: on });
/**
 * Left-handed: the most used controls on the left (Crates' Undo, Restart and arrows; Bubbles' buttons; Hive's
 * Honey/Empty switch, Pim moving to the right). Set in the settings and in each game's help.
 */
export const leftHanded = () => prefs().leftHanded;
export const setLeftHanded = (on: boolean) => set({ leftHanded: on });
/** For players who cannot tell the colours apart: a shape on each colour of Bubbles, Escape and Marbles. Off until it is wanted. */
export const colourShapes = () => prefs().shapes;
export const setColourShapes = (on: boolean) => set({ shapes: on });
/** Hive with a mouse: the left button says empty and the right one honey (else the other way round). Set in the settings and in Hive's help. */
export const clicksSwapped = () => prefs().swapClicks;
export const setClicksSwapped = (on: boolean) => set({ swapClicks: on });
/**
 * Hive's Honey/Empty switch also where a mouse is the main way to play, if the screen can be touched as well (a tablet with its
 * keyboard): a finger has no right button. Set in the settings.
 */
export const touchSwitch = () => prefs().touchSwitch;
export const setTouchSwitch = (on: boolean) => set({ touchSwitch: on });

/** The screen can be touched, whether or not that is the main way to play. */
export const touchable = () => typeof matchMedia === 'function' && matchMedia('(any-pointer: coarse)').matches;
/** A touch screen is the main way to play: swipes instead of keys, and the arrow buttons can be shown. */
export const touchScreen = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** The tutorial that explains the controls of this device. */
export const controlsTutorial = () => (touchScreen() ? 'touch' : 'keys');
