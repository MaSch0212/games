// Checks a level built in the editor (the Workshop): whether it can be played at all, then how the players of the
// generator (solver.js stroll) do on it, which gives its moves, star lines and special jewels to make (craft) as for the campaign's levels. Its
// difficulty follows from them. A puzzle's shortest way is searched for instead, and is exact.
import { chained, colorOf, EMPTY, fuseOf, GAP, hasTreasure, holdsOf, isKey, isLantern, isSpecial, isStone } from './cells.js';
import { initialState, linesAt, loadLevel } from './engine.js';
import { CASUALS, craftOf, FEATURES, outcome, PLAYERS, PUZZLE_STARS, TIERS } from './generator.js';
import { makeRng } from './random.js';
import { CASUAL, solve, solvePuzzle, stroll } from './solver.js';

/** The most moves a level may have (the server takes no more). */
export const MOST_MOVES = 100;
/** Up to how many moves of the middle keen player a level counts as Easy, Medium, Hard, Expert (more: Master); the campaign's are about 7, 7, 13, 15. */
const MIDDLE = [7, 10, 14, 20];

/**
 * What stops a level from being played, as message keys: 'empty' (no jewel), 'goal' (none), 'keys', 'lanterns', 'treasure', 'stones', 'chains' and
 * 'frost' (the goal without any on the board), 'line' (jewels in a line before the first move), and in a puzzle 'floating' (jewels over an
 * empty cell) and 'specials' (special jewels and lanterns: solvePuzzle does not know them).
 */
export function levelErrors(level) {
  const L = loadLevel(level), g = L.goals, errors = [];
  if (!L.open.length && !L.start.some((v) => colorOf(v) || isSpecial(v))) return ['empty'];
  if (!g.points && !Object.keys(g.collect ?? {}).length && !g.frost && !g.keys && !g.lanterns && !g.treasure && !g.stones && !g.chains && !g.clear) errors.push('goal');
  if (g.keys && !L.start.some(isKey)) errors.push('keys');
  if (g.lanterns && !L.lanterns) errors.push('lanterns');
  if (g.treasure && !L.start.some(hasTreasure)) errors.push('treasure');
  if (g.stones && !L.start.some(isStone)) errors.push('stones');
  if (g.chains && !L.start.some(chained)) errors.push('chains');
  if (g.frost && !L.frost.some(Boolean)) errors.push('frost');
  if (linesAt(L, L.start).length) errors.push('line');
  if (g.clear) {
    const open = new Set(L.open), above = (i) => { let k = i - L.cols; while (k >= 0 && L.start[k] === GAP) k -= L.cols; return k; };
    const filled = (i) => L.start[i] > 0 || open.has(i);
    if (L.start.some((v, i) => v === EMPTY && !open.has(i) && above(i) >= 0 && filled(above(i)))) errors.push('floating');
    if (L.start.some((v) => isSpecial(v) || isLantern(v))) errors.push('specials');
  }
  return errors;
}

function featuresOf(L) {
  const some = (is) => L.start.some((v) => is(v)), g = L.goals;
  const has = { collect: !!g.collect, frost: L.frost.some(Boolean), chain: some(chained), stone: some((v) => isStone(v) && !hasTreasure(v)), keys: some(isKey), fuse: some(fuseOf), turn: L.turn, puzzle: !!g.clear, lantern: some(isLantern), treasure: some(hasTreasure) };
  return FEATURES.filter((f) => has[f]);
}

/** The shortest way, one depth after the other while there is time. */
function checkPuzzle(L, clock) {
  // a swap takes at least three jewels or links of their chains; a turn may take none
  const work = initialState(L).cells.reduce((n, v) => n + (colorOf(v) ? 1 + (chained(v) ? holdsOf(v) : 0) : 0), 0);
  const most = L.turn ? MOST_MOVES : Math.min(MOST_MOVES, Math.floor(work / 3));
  for (let depth = 1, last = 1; depth <= most; depth++) {
    const t = clock.now(), found = solvePuzzle(L, depth), took = clock.now() - t;
    if (found) {
      return { moves: found.par, craft: 0, stars: PUZZLE_STARS, tier: Math.min(5, Math.max(1, found.par - 1)), solution: found.moves };
    }
    if (took * Math.max(1, took / last) > clock.left()) return 'unknown';
    last = Math.max(1, took);
  }
  return 'unsolvable';
}

/**
 * None of the players won: a wider and wider search, which sees the jewels to come. Who plays does not, so there are twice
 * the moves it took, and its points are not asked for.
 */
function byForesight(L, clock) {
  const late = () => clock.left() <= 0;
  let found = null;
  for (const width of [10, 60, 300]) found ??= solve(L, { width, late });
  if (!found) return late() ? 'unknown' : 'unsolvable';
  const n = found.moves.length, line = (share) => Math.round((found.score * share) / 50) * 50;
  return { moves: Math.min(MOST_MOVES, 2 * n), craft: 0, stars: [1, Math.max(1, line(0.5)), Math.max(1, line(0.8))], tier: 5, solution: found.moves };
}

function checkGame(L, clock) {
  const rng = makeRng(L.seed ^ 0x5bd1e995);
  const wins = [], casual = [];
  for (let n = 0; n < PLAYERS + CASUALS; n++) {
    if (clock.left() <= 0) return 'unknown';
    const game = n < PLAYERS ? stroll(L, rng, MOST_MOVES) : stroll(L, rng, MOST_MOVES, CASUAL);
    if (game) (n < PLAYERS ? wins : casual).push(game);
  }
  if (!wins.length && !casual.length) return byForesight(L, clock);
  const middle = wins.map((w) => w.moves.length).sort((a, b) => a - b)[PLAYERS / 2] ?? Infinity, needOf = (tier) => Math.ceil(TIERS[tier - 1].wins * CASUALS);
  const tier = [1, 2, 3, 4].find((t) => middle <= MIDDLE[t - 1] && casual.length >= needOf(t)) ?? 5, found = outcome(wins, casual, needOf(tier), tier);
  const moves = Math.min(MOST_MOVES, found.moves);
  return { ...found, moves, craft: craftOf(L, moves, tier), tier };
}

/**
 * Checks { rows, frost, colors, seed, turn, goals }: { status: 'invalid', errors } | { status: 'unsolvable' } (no way to
 * win was found) | { status: 'unknown' } (out of time) | { status: 'ok', moves, craft, stars, tier, label, features, solution }.
 */
export function checkLevel(level, { now = () => Date.now(), budgetMs = 10000 } = {}) {
  const errors = levelErrors(level);
  if (errors.length) return { status: 'invalid', errors };
  const L = loadLevel(level), end = now() + budgetMs, clock = { now, left: () => end - now() };
  const found = L.goals.clear ? checkPuzzle(L, clock) : checkGame(L, clock);
  if (typeof found === 'string') return { status: found };
  const { solution, ...numbers } = found;
  return { status: 'ok', ...numbers, label: TIERS[found.tier - 1].label, features: featuresOf(L), solution };
}
