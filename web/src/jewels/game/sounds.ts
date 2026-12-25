// What a move sounds like. Every field of an engine step has an entry: the sound renderer.js plays for it, or why it
// makes none. sounds.test.ts fails for a field without one (docs/audio.md).
import type { Sfx } from '../../shared/audio';

export type Rule = { sfx: Sfx; note?: string } | { silent: string };

export const STEP_SOUNDS: Record<string, Rule> = {
  cleared: { sfx: 'match', note: 'a note higher with each step of a cascade' },
  fired: { sfx: 'blast', note: 'an Ember; a Thunder is thunder, an Aurora both; a Prism is prism, then match rising with each jewel its sunbeam reaches' },
  made: { sfx: 'pickup', note: 'a special jewel is made; higher the rarer it is' },
  hit: { sfx: 'click', note: 'a chain opens; a stone cracks: crumble' },
  thawed: { sfx: 'melt' },
  caught: { sfx: 'bonus', note: 'high: a lantern is caught' },
  found: { sfx: 'star', note: 'low: a treasure is dug up' },
  fell: { sfx: 'settle', note: 'each jewel as it touches down' },
  spawned: { silent: 'new jewels: they land with those that fell' },
  out: { sfx: 'pickup', note: 'a key has reached the bottom' },
  rose: { silent: 'the lanterns rise after every move: a sound each time would be too much' },
  away: { sfx: 'away', note: 'a lantern has got away' },
  lit: { silent: 'a new lantern: it lights up while the others rise' },
  dug: { sfx: 'stone', note: 'the board goes a row deeper' },
  time: { sfx: 'star', note: 'a time jewel: more time' },
  points: { silent: 'data: the number floats up' },
  chain: { silent: 'data: how far the cascade is; it raises the pitch of cleared' },
};
/** The sounds of a move itself: jewels change places or a block turns; a swap that lines up nothing swings back. (A fuse that runs out: blast, with the end of the game, Game.tsx and Arcade.tsx.) */
export const MOVE_SOUNDS: Record<string, Rule> = { swap: { sfx: 'trade' }, turn: { sfx: 'trade', note: 'a little lower' }, refused: { sfx: 'bump' }, shuffled: { sfx: 'shuffle' }, picked: { sfx: 'gem', note: 'a jewel picked up' } };
