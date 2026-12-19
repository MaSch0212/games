// What Hive sounds like. Every play event (Game.tsx) has an entry: the sound it plays, at what pitch, or why it makes
// none. sounds.test.ts fails for an event without one and checks Game.tsx plays what is listed (docs/audio.md: sounds
// the app has already, at other pitches; no new files).
import type { Sfx } from '../../shared/audio';

export type Rule = { sfx: Sfx; rate?: number; note?: string } | { silent: string };

export const PLAY_SOUNDS: Record<string, Rule> = {
  honey: { sfx: 'pickup', rate: 1.12, note: 'a honey cell opened: bright' },
  empty: { sfx: 'click', rate: 0.85, note: 'an empty cell opened: soft and low' },
  mistake: { sfx: 'bump', note: 'a wrong guess: the cap stays, Pim flinches' },
  hint: { sfx: 'toggle', note: 'a hint overlay turned on or off' },
  mode: { sfx: 'toggle', rate: 1.1, note: 'the touch mode (honey | empty) switched by key' },
  pause: { silent: 'the pause button has data-sfx="toggle"' },
  restart: { sfx: 'restart' },
  win: { silent: 'the win jingle (jingle("win")) and the win screen\'s stars and badges (winScreenSounds)' },
  hold: { silent: 'a hint shown while held: silent (it shows again and again as the finger rests)' },
};
