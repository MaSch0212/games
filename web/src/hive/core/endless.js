// Endless levels: one level of a tier, a board size of that tier (as the campaign's) and features drawn by chance, or
// the player's own choice ("Play custom"). The web worker runs makeEndless; the page keeps what it returns.
import { SIZES } from './campaign.js';
import { generate } from './generator.js';
import { parSeconds } from './par.js';
import { makeRng, pick } from './random.js';
import { parse } from './rules.js';

/** The features a player may pick (counts are always there). */
export const CUSTOM = ['radius', 'line', 'together', 'apart', 'hidden', 'lineRun', 'hole', 'patch'];
export const DIFFICULTIES = ['mixed', 'easy', 'medium', 'hard', 'expert', 'master'];
/** How a mixed level's tier falls: mostly Medium to Expert. */
const MIXED = [0.1, 0.25, 0.3, 0.2, 0.15];
/** How long one level may search, ms, by tier. */
export const BUDGET = [8000, 15000, 25000, 40000, 55000];

/** The tier of a level for `difficulty` ('mixed' draws one). */
export function targetTier(random, difficulty) {
  const i = DIFFICULTIES.indexOf(difficulty);
  if (i > 0) return i;
  let u = random();
  for (let t = 0; t < MIXED.length; t++) { u -= MIXED[t]; if (u < 0) return t + 1; }
  return 3;
}

/** Features by chance: each about every other level; line runs and holes only with line clues. */
export function randomFeatures(random) {
  const f = CUSTOM.filter((x) => x !== 'lineRun' && x !== 'hole' && random() < 0.55);
  if (f.includes('line')) for (const x of ['lineRun', 'hole']) if (random() < 0.45) f.push(x);
  return f;
}

/** The features a level is made with: counts, then the chosen ones (line runs and holes bring line clues along). */
export function featuresOf(choice) {
  const f = new Set(['count', ...choice]);
  if (f.has('lineRun') || f.has('hole')) f.add('line');
  return [...f];
}

/**
 * One Endless level: { w, h, rows, marks, lines, tier, stars, par, features, exact } or null. `features`: null draws
 * them; `exact`: whether it hit the tier.
 * @param {{ tier: number, features?: string[] | null, seed?: number, timeMs?: number }} opts
 */
export function makeEndless({ tier, features = null, seed = 1, timeMs = BUDGET[tier - 1] }) {
  const rng = makeRng(seed);
  const [w, h] = pick(rng, SIZES[tier]);
  const feats = featuresOf(features ?? randomFeatures(rng));
  const g = generate({ w, h, tier, features: feats, seed, timeMs });
  if (!g) return null;
  return { ...g.level, par: parSeconds(parse(g.level)), features: feats, exact: g.rating.tier === tier };
}
