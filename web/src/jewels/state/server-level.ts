// A Jewels level as the server sends it (daily challenges, holiday levels, shared levels), checked here before it is kept.
import type { JewelLevel } from '../levels';

const texts = (x: unknown) => Array.isArray(x) && x.length > 0 && x.every((r) => typeof r === 'string' && r.length === x[0].length);

/** Whether x looks like a playable level. */
export function isJewelLevel(x: unknown): x is JewelLevel {
  const l = x as JewelLevel;
  return !!l && typeof l.id === 'string' && texts(l.rows) && l.rows[0]!.length % 2 === 0 && (l.frost == null || texts(l.frost)) &&
    [l.colors, l.seed, l.moves, l.craft, l.tier].every(Number.isInteger) && l.craft >= 0 && l.tier >= 1 && l.tier <= 5 && typeof l.label === 'string' &&
    !!l.goals && typeof l.goals === 'object' && Array.isArray(l.stars) && l.stars.length === 3 && Array.isArray(l.features) && Array.isArray(l.solution);
}
