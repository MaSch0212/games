// What a Bubbles shot sounds like. Every field of a shot's result (core/engine.js: place() and shoot()) and every
// special bubble has an entry here: the sound it makes in renderer.js (landSound, launch), or why it makes none.
// sounds.test.ts fails for a field or a special without one, so a new feature cannot come in silent by accident
// (docs/audio.md).
import type { Sfx } from '../../shared/audio';

export type Rule = { sfx: Sfx; note?: string } | { silent: string };

export const SHOT_SOUNDS: Record<string, Rule> = {
  path: { sfx: 'shoot', note: 'and bounce at each wall or peg it turns on' },
  popped: { sfx: 'pop', note: 'up to 8, along the pop wave, rising' },
  dropped: { sfx: 'drop', note: 'twice, one after the other, when more than six drop' },
  blasts: { sfx: 'blast' },
  bombs: { sfx: 'blast' },
  rows: { sfx: 'blast', note: 'higher and softer: a breaker clears its row' },
  lines: { sfx: 'blast', note: 'like rows, a little lower: a turning breaker clears its line' },
  turned: { sfx: 'stone', note: 'after the pops: a countdown ran out: it and the bubbles around it set as stone' },
  moved: { sfx: 'shoot', note: 'lower: a bomb that lost its hold flies to a new place' },
  reloaded: { sfx: 'swap', note: 'the colour coming up left the board: the cannon changes it' },
  combos: { silent: 'a wild bubble\'s extra groups: their pops are heard with the rest' },
  melted: { sfx: 'melt', note: 'after the pops: ice melts' },
  tinted: { sfx: 'paint', note: 'a glass bubble takes a colour' },
  painted: { sfx: 'paint', note: 'as tinted: paint colours the bubbles around it' },
  opened: { sfx: 'click', note: 'locks open, after the pops' },
  freed: { sfx: 'bonus', note: 'high and soft: fireflies fly free' },
  charged: { sfx: 'star', note: 'the power meter is full: a power-up to use' },
  keys: { silent: 'the keys that popped: heard as popped, and the locks as opened' },
  power: { sfx: 'shoot', note: 'a power-up leaves the cannon like a bubble; a fireball\'s burns are heard as popped' },
  cell: { silent: 'data: where the shot stuck (land, when nothing pops)' },
  color: { silent: 'data: the colour shot' },
  before: { silent: 'data: the board before the shot' },
  score: { silent: 'data: the points (the win screen counts them up with bonus)' },
  state: { silent: 'data: the state after the shot' },
};

/** How each special bubble is heard, for the record (and the test). */
export const SPECIAL_SOUNDS: Record<string, string> = {
  stone: 'drop, when it drops (it never pops)',
  blast: 'blasts',
  bomb: 'bombs, and moved when it flies',
  breaker: 'rows',
  wild: 'popped (and combos)',
  pegs: 'bounce, as the shot turns on one',
  cloud: 'popped, with the shot next to it or when it drifts off alone',
  turn: 'lines',
  countdown: 'popped with the shot next to it; turned when it runs out',
  chameleon: 'popped (it pops as the colour it shows)',
  ice: 'melted, when a pop beside it melts it',
  clear: 'tinted, when it takes a colour',
  paint: 'popped, and painted for the bubbles it colours',
  key: 'popped, and opened for its locks',
  firefly: 'freed',
  powers: 'charged when the meter fills; power as one is fired',
};
