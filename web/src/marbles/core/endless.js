// Endless levels: one level of a tier with extras drawn by chance, as the Options allow (core/level.js makeLevel). The web
// worker runs makeEndless; the page keeps what it returns.
import { FEATURES } from './features.js';
import { PLAN } from './generator.js';
import { makeLevel } from './level.js';

/** The extras a player may switch on and off. */
export const CUSTOM = FEATURES;
/** How long one level may search, ms, by tier. */
export const BUDGET = [3000, 4000, 6000, 9000, 14000];
/** The board sizes a player may pick; 'auto' draws one of the difficulty's own. */
export const BOARD_SIZES = { small: { sides: [[4, 4], [5, 4], [4, 5]], boxes: [12, 20] }, medium: { sides: [[5, 5], [6, 5], [5, 6]], boxes: [20, 30] }, large: { sides: [[6, 7], [7, 6], [7, 7]], boxes: [32, 50] } };

/**
 * { rows, parts, covers, lanes, room, par, tier, features, exact } or null.
 * @param {{ tier: number, allow?: string[] | null, pick?: string[] | null, size?: string, seed?: number, timeMs?: number }} opts
 */
export function makeEndless({ tier, allow = null, pick = null, size = 'auto', seed = 1, timeMs = BUDGET[tier - 1] }) {
  return makeLevel({ tier, allow, pick, seed, timeMs, plan: { ...PLAN[tier], ...BOARD_SIZES[size] } });
}
