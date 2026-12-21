// Endless levels: one level of a tier, a board size of that tier (as the campaign's) and features drawn by chance (an
// Easy level one simple kind beyond counts, a Medium level three kinds at most), or the player's own choice ("Play
// custom"). The web worker runs makeEndless; the page keeps what it returns.
import { SIZES } from './campaign.js';
import { featuresFor } from './features.js';
import { generate } from './generator.js';
import { parSeconds } from './par.js';
import { makeRng, pick } from './random.js';
import { parse } from './rules.js';
import { sizeFor } from './sizes.js';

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

/** The tilings a player may switch on, and how often each comes among those on. */
export const TILINGS = ['hex', 'oct', 'blocks'];
const TILING_WEIGHT = { hex: 80, oct: 10, blocks: 10 };

/** A tiling among those on, by weight (no draw when only one is on: hexagons alone draw as before). */
export function pickTiling(rng, on) {
  if (on.length <= 1) return on[0] ?? 'hex';
  let r = rng() * on.reduce((a, t) => a + TILING_WEIGHT[t], 0);
  for (const t of on) if ((r -= TILING_WEIGHT[t]) < 0) return t;
  return on[on.length - 1];
}

/**
 * One Endless level: { w, h, rows, marks, lines, tier, stars, par, features, exact } or null. `features`: null draws
 * them; `exact`: whether it hit the tier; `tilings`: those switched on (one drawn per level, sizes.js maps its board).
 * @param {{ tier: number, features?: string[] | null, seed?: number, timeMs?: number, tilings?: string[] }} opts
 */
export function makeEndless({ tier, features = null, seed = 1, timeMs = BUDGET[tier - 1], tilings = ['hex'] }) {
  const rng = makeRng(seed);
  const [hw, hh] = pick(rng, SIZES[tier]);
  // (drawn clues keep to what the tier carries, features.js featuresFor; a player's own choice stays as it is)
  const feats = features ? featuresOf(features) : featuresFor(tier, featuresOf(randomFeatures(rng)), rng);
  const tiling = pickTiling(rng, tilings), { w, h } = sizeFor(tiling, hw, hh);
  const g = generate({ w, h, tier, features: feats, seed, timeMs, tiling });
  if (!g) return null;
  return { ...g.level, par: parSeconds(parse(g.level)), features: feats, exact: g.rating.tier === tier };
}
