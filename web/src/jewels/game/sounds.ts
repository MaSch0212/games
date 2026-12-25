// What a move sounds like. Every field of an engine step has an entry: the sound renderer.js plays for it, or why it
// makes none. sounds.test.ts fails for a field without one (docs/audio.md).
import type { Sfx } from '../../shared/audio';

export type Rule = { sfx: Sfx; note?: string } | { silent: string };

export const STEP_SOUNDS: Record<string, Rule> = {
  cleared: { sfx: 'target', note: 'rising with each step of a cascade' },
  fired: { sfx: 'blast', note: 'an Ember low; a Thunder with a low zap, an Aurora with both; a Prism high, then target rising with each jewel its sunbeam reaches' },
  made: { sfx: 'pickup', note: 'a special jewel is made; higher the rarer it is' },
  hit: { sfx: 'click', note: 'a chain opens, a stone cracks' },
  thawed: { sfx: 'bounce', note: 'high and soft: frost melts' },
  caught: { sfx: 'bonus', note: 'high: a lantern is caught' },
  found: { sfx: 'star', note: 'low: a treasure is dug up' },
  fell: { sfx: 'land', note: 'soft, as the jewels come to rest' },
  spawned: { silent: 'new jewels: they land with those that fell' },
  out: { sfx: 'bonus', note: 'a key has reached the bottom' },
  rose: { silent: 'the lanterns rise after every move: a sound each time would be too much' },
  away: { sfx: 'undo', note: 'low: a lantern has got away' },
  lit: { silent: 'a new lantern: it lights up while the others rise' },
  dug: { sfx: 'land', note: 'low: the board goes a row deeper' },
  time: { sfx: 'star', note: 'a time jewel: more time' },
  points: { silent: 'data: the number floats up' },
  chain: { silent: 'data: how far the cascade is; it raises the pitch of cleared' },
};
/** The sounds of a move itself: jewels change places or a block turns; a swap that lines up nothing swings back. */
export const MOVE_SOUNDS: Record<string, Rule> = { swap: { sfx: 'swap' }, turn: { sfx: 'swap', note: 'a little lower' }, refused: { sfx: 'bump' }, shuffled: { sfx: 'restart' } };
