// What Hive sounds like. Every play event (Game.tsx) has an entry: the sound it plays, at what pitch, or why it makes
// none. sounds.test.ts fails for an event without one and checks Game.tsx plays what is listed (docs/audio.md: mostly sounds
// the app has already, at other pitches).
import type { Sfx } from '../../shared/audio';

export type Rule = { sfx: Sfx; rate?: number; note?: string } | { silent: string };

export const PLAY_SOUNDS: Record<string, Rule> = {
  honey: { sfx: 'honey', note: 'a honey cell opened: a sticky smack and a warm drop' },
  allHoney: { sfx: 'pickup', rate: 1.5, note: 'the last honey found with caps left: its card comes up, brighter still than honey' },
  empty: { sfx: 'click', rate: 0.85, note: 'an empty cell opened: soft and low' },
  mistake: { sfx: 'bump', note: 'a wrong guess: the cap stays, Pim flinches' },
  hint: { sfx: 'on', note: 'a hint overlay turned on' },
  hintOff: { sfx: 'off', note: 'a hint overlay turned off' },
  hintsOff: { sfx: 'off', note: 'all hint overlays turned off at once' },
  tip: { sfx: 'tip', note: 'a tip shown (one of those held used, or the shown one again)' },
  tipReady: { sfx: 'tip', rate: 1.335, note: 'a tip charged: the bulb\'s chime, higher' },
  tipHide: { sfx: 'off', note: 'the tip hidden (it stays until its cell is opened)' },
  mode: { sfx: 'choose', note: 'the touch mode (honey | empty) switched, by its switch or by key' },
  ring: { silent: 'an arrow key moving the ring changes nothing yet, and held down it goes on and on: saying honey or empty is heard' },
  pause: { silent: 'the pause button has its own data-sfx: off as the clock stops, on as it runs again' },
  restart: { sfx: 'restart' },
  win: { silent: 'the win jingle (jingle("win")) and the win screen\'s stars and badges (winScreenSounds)' },
  hold: { silent: 'a hint shown while held: silent (it shows again and again as the finger rests)' },
};
