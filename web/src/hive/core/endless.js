// Endless levels: one level of a tier, a board size of that tier (as the campaign's) and features drawn by chance (an
// Easy level one simple kind beyond counts, a Medium level three kinds at most), or the player's own choice ("Play
// custom": the difficulty, Extreme among them, the clues and the comb's size). The web worker runs makeEndless; the
// page keeps what it returns.
import { SIZES } from './campaign.js';
import { EXTREME, lean } from './classify.js';
import { featuresFor } from './features.js';
import { generate } from './generator.js';
import { parSeconds } from './par.js';
import { makeRng, pick as pickOne } from './random.js';
import { parse } from './rules.js';
import { sizeFor } from './sizes.js';

/** The features a player may pick (counts are always there). */
export const CUSTOM = ['radius', 'line', 'together', 'apart', 'hidden', 'lineRun', 'hole', 'patch'];
/** (extreme: "Play custom" only, classify.js EXTREME; a mixed level and the range of "New level" stop at Master) */
export const DIFFICULTIES = ['mixed', 'easy', 'medium', 'hard', 'expert', 'master', 'extreme'];
/**
 * The comb sizes a player may pick, as the hexagon board each stands for (sizes.js maps it for octagons and blocks);
 * 'auto' draws one of the difficulty's own.
 */
export const BOARD_SIZES = { small: [10, 7], medium: [16, 10], large: [22, 12], huge: [33, 17] };
export const SIZE_CHOICES = ['auto', 'small', 'medium', 'large', 'huge'];
/** How a mixed level's tier falls: mostly Medium to Expert. */
const MIXED = [0.1, 0.25, 0.3, 0.2, 0.15];
/** How long one level may search, ms, by tier. */
// (Extreme: most levels are found within ten seconds; one that is not by then is rarely found later: the best so far is taken)
export const BUDGET = [8000, 15000, 25000, 40000, 55000, 30000];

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

/** Of the player's own pick, what this level gets: at least one, and mostly most of them. */
export function someOf(own, random) {
  const f = own.filter(() => random() < 0.7);
  return f.length || !own.length ? f : [own[Math.floor(random() * own.length)]];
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
 * them; `exact`: whether it hit the tier; `tilings`: those switched on (one drawn per level, sizes.js maps its board);
 * `size`: one of BOARD_SIZES ('auto' or none: one of the tier's own). Extreme (tier 6): a level rated Master and
 * marked `extreme` when it holds what an Extreme asks for (else it is the Master, or less, that was found).
 * `allow` (Options, "Surprise me"): the features drawn are among these alone (line runs and holes only with line clues).
 * `pick` ("Only my pick"): some of these, as many kinds as the tier carries; `[]`: counts only.
 * @param {{ tier: number, features?: string[] | null, allow?: string[] | null, pick?: string[] | null, seed?: number, timeMs?: number, tilings?: string[], size?: string }} opts
 */
export function makeEndless({ tier, features = null, allow = null, pick = null, seed = 1, timeMs = BUDGET[tier - 1], tilings = ['hex'], size = 'auto' }) {
  const rng = makeRng(seed);
  // (drawn also when a size is given: the same seed then makes the same clues and tiling)
  const drawn = pickOne(rng, SIZES[Math.min(tier, 5)]);
  const [hw, hh] = BOARD_SIZES[size] ?? drawn;
  // (drawn clues keep to what the tier carries, features.js featuresFor; a player's own choice stays as it is)
  // An Extreme has every kind of clue, whatever was chosen: its hardest steps are three clues of three kinds, and with
  // few kinds a level holds one or two of them at most (counts only: one in forty tries held more than one)
  const may = (f) => !allow || (allow.includes(f) && (allow.includes('line') || (f !== 'lineRun' && f !== 'hole')));
  const feats = tier >= EXTREME ? featuresOf(CUSTOM) : features ? featuresOf(features)
    : featuresFor(tier, featuresOf(pick ? someOf(pick, rng) : randomFeatures(rng).filter(may)), rng);
  const tiling = pickTiling(rng, tilings), { w, h } = sizeFor(tiling, hw, hh);
  // (an Extreme is the hardest of many tries: it takes all it gets within its time unless one holds enough)
  // (a small Hard often has no step of its own grade: with counts only 30 of 72 had none after the usual 80 tries, all
  // had one within 600, in under a second)
  const tries = tier >= EXTREME ? 1000 : tier === 3 && hw * hh <= 100 ? 600 : undefined;
  const g = generate({ w, h, tier, features: feats, seed, timeMs, tiling, tries });
  if (!g) return null;
  const extreme = tier >= EXTREME && g.rating.tier === 5 && !g.rating.beyond && !lean(g.rating, EXTREME);
  return { ...g.level, par: parSeconds(parse(g.level)), features: feats, exact: tier >= EXTREME ? extreme : g.rating.tier === tier, ...(extreme && { extreme: true }) };
}
