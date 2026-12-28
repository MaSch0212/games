// The target time (the Swift badge), from the level alone: so a player's own level and an Endless one have one too, and it can be
// tuned without making any level again. It runs from the first tap to the last, not until the marbles have settled, so how
// fast the belt turns does not matter. A first fit: nobody's times have been measured yet.
import { compile } from './board.js';

/** Seconds a player may take for a box, by tier: on a harder level there are more boxes and trays to look at before each one. */
const PER_TAP = [2.25, 3, 3.75, 4.5, 5.25];
/** And once per level. */
const LOOK = 5;

/** How many taps open every box: tied ones open together, geodes by themselves. */
export const tapsOf = (B) => B.boxes.reduce((n, b) => n + (b.geode ? 0 : b.tie >= 0 ? 0.5 : 1), 0);

/** The target time in seconds, in steps of 5. @param {import('./types').Layout & { tier: number }} level */
export function targetSeconds(level) {
  const B = compile(level);
  return Math.ceil((LOOK + tapsOf(B) * PER_TAP[level.tier - 1]) / 5) * 5;
}
