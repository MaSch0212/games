// Endless levels: one level of a tier with extras drawn by chance, as the Options allow (core/level.js makeLevel). The web
// worker runs makeEndless; the page keeps what it returns.
import { FEATURES } from './features.js';
import { PLAN } from './generator.js';
import { makeLevel } from './level.js';
import { fromSeed, seedsFor } from './seeded.js';

/** The extras a player may switch on and off. */
export const CUSTOM = FEATURES;
/** How long one level may search, ms, by tier. */
export const BUDGET = [3000, 5000, 9000, 15000, 24000];
/** How long a Master may be changed after its seed, ms (seeded.js); `calm`: in the background, where nobody waits. */
export const CHANGE_MS = { wait: 1500, calm: 6000 };
/** The field sizes a player may pick; 'auto' draws one of the difficulty's own. */
export const FIELD_SIZES = { small: [[5, 5], [5, 6], [6, 5]], medium: [[6, 7], [7, 6], [7, 7]], large: [[8, 8], [8, 9], [9, 8]] };

/**
 * { rows, blocks, kinds, exits, par, tier, features, exact } or null. A Master comes from one of `seeds` where the Options leave
 * one (seeds.js: only the worker loads them), everything else is searched for.
 * @param {{ tier: number, allow?: string[] | null, pick?: string[] | null, size?: string, seed?: number, timeMs?: number, seeds?: any[], calm?: boolean }} opts
 */
export function makeEndless({ tier, allow = null, pick = null, size = 'auto', seed = 1, timeMs = BUDGET[tier - 1], seeds = [], calm = false }) {
  const made = tier === 5 && fromSeed(seedsFor(seeds, { allow, pick, size }), { seed, timeMs: calm ? CHANGE_MS.calm : CHANGE_MS.wait });
  if (made) return made;
  const plan = FIELD_SIZES[size] ? { ...PLAN[tier], sides: FIELD_SIZES[size] } : PLAN[tier];
  return makeLevel({ tier, allow, pick, seed, timeMs, plan, maxStates: tier >= 4 ? 30000 : 15000 });
}
