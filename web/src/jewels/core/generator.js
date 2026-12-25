// Makes levels: draws a shape, obstacles and a goal for a difficulty, lets players who cannot see what comes play it
// (solver.js stroll), and takes the number of moves and the star lines from how they did. The quickest
// player's game goes along as the level's solution, so every level can be won; `par` (the Optimal badge) is what the
// quickest few needed. A puzzle's par is exact.
import { JEWELS } from './cells.js';
import { initialState, isWon, loadLevel, MOVE_BONUS, movesOf, play } from './engine.js';
import { makePuzzle } from './puzzles.js';
import { makeRng, pick, randInt, shuffle } from './random.js';
import { stroll } from './solver.js';

/** The five difficulties: colours, how much the goals ask for, and the share of the players that win within the moves. */
export const TIERS = [
  { label: 'Easy', colors: 5, ask: 0.7, wins: 0.9 },
  { label: 'Medium', colors: 6, ask: 0.85, wins: 0.75 },
  { label: 'Hard', colors: 6, ask: 1, wins: 0.6 },
  { label: 'Expert', colors: 6, ask: 1.2, wins: 0.45 },
  { label: 'Master', colors: 7, ask: 1.2, wins: 0.3 },
];
/** What a level can hold beside plain jewels; `turn` changes how it is played, `puzzle` is a kind of its own. */
export const FEATURES = ['collect', 'frost', 'chain', 'stone', 'keys', 'fuse', 'turn', 'puzzle', 'lantern', 'treasure'];
/** How many players try a level. */
export const PLAYERS = 20;
const MOST = 70;

const SHAPES = [
  () => false,
  (x, y) => (x === 0 || x === 7) && (y === 0 || y === 7),
  (x, y) => Math.min(x, 7 - x) + Math.min(y, 7 - y) < 2,
  (x, y) => (x === 3 || x === 4) && (y === 3 || y === 4),
  (x, y) => (x === 0 || x === 7) && y > 2 && y < 5,
  (x, y) => y === 0 && x > 1 && x < 6,
];

function sketch({ tier, features, seed }) {
  const rng = makeRng(seed), T = TIERS[tier - 1], has = (f) => features.includes(f);
  const gap = pick(rng, SHAPES), size = 8;
  const grid = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => (gap(x, y) ? '##' : '*.')));
  /** Free cells in pairs that mirror each other, drawn without repeats. */
  const free = shuffle(rng, grid.flatMap((r, y) => r.map((_, x) => [x, y])).filter(([x, y]) => x < size / 2 && grid[y][x] === '*.'));
  const put = (count, text, fits = () => true) => {
    for (let n = 0; n < count;) {
      const k = free.findIndex(fits);
      if (k < 0) return;
      const [x, y] = free.splice(k, 1)[0];
      for (const cx of [x, size - 1 - x]) { grid[y][cx] = text(); n++; }
    }
  };
  const goals = {};
  if (has('stone')) put(2 + tier * 2, () => 'S' + randInt(rng, 1, Math.min(3, 1 + Math.floor(tier / 2))), ([, y]) => y > 2);
  if (has('chain')) put(2 + tier * 2, () => (tier > 3 && rng() < 0.4 ? '*y' : '*x'));
  if (has('fuse')) put(tier > 3 ? 4 : 2, () => '*' + String.fromCharCode(64 + 23 - tier * 2));
  if (has('keys')) { put(tier > 3 ? 4 : 2, () => 'K.', ([, y]) => y < 1 + Math.ceil((6 - tier) / 2)); goals.keys = true; }
  // (they light up at the bottom: there they have the whole way to rise)
  if (has('lantern')) { put(tier > 3 ? 4 : 2, () => '*l', ([, y]) => y > 5); goals.lanterns = Math.round((7 + randInt(rng, 0, 3)) * T.ask); }
  // buried: at the bottom, with stones above
  if (has('treasure')) {
    put(tier > 3 ? 4 : 2, () => 'T' + randInt(rng, tier > 1 ? 2 : 1, tier > 2 ? 3 : 2), ([, y]) => y > 5);
    put(2 + tier * 2, () => 'S' + randInt(rng, 1, tier > 2 ? 2 : 1), ([, y]) => y > 3);
    goals.treasure = true;
  }
  let frost;
  if (has('frost')) {
    const thick = tier > 2 ? 0.25 : 0, share = 0.2 + tier * 0.04;
    const half = grid.map((r) => r.slice(0, size / 2).map((c) => (c !== '##' && rng() < share ? (rng() < thick ? 2 : 1) : 0)));
    frost = half.map((r) => [...r, ...[...r].reverse()].join(''));
    if (frost.some((r) => /[12]/.test(r))) goals.frost = true;
  }
  if (has('collect')) goals.collect = Object.fromEntries(shuffle(rng, [...JEWELS.slice(0, T.colors)]).slice(0, tier > 2 ? 3 : 2).map((c) => [c, Math.round((12 + randInt(rng, 0, 4)) * T.ask)]));
  if (!Object.keys(goals).length) goals.points = Math.round((1500 * T.ask + randInt(rng, 0, 5) * 100) / 100) * 100;
  return { rows: grid.map((r) => r.join('')), ...(goals.frost ? { frost } : {}), colors: T.colors, seed, ...(has('turn') ? { turn: true } : {}), goals };
}

/** How many of the players win a level within its moves (0 to 1). */
export function winRate(def, players = PLAYERS, seed = 77) {
  const L = loadLevel(def), rng = makeRng(seed);
  let won = 0;
  for (let i = 0; i < players; i++) if (stroll(L, rng, def.moves)) won++;
  return won / players;
}

/**
 * What the players' wins make of a level: the moves with which `need` of them win, par (what the quickest few took), the
 * star lines from their points (three stars are never more than the best of them had) and the quickest one's game.
 */
export function outcome(wins, need, tier) {
  const sorted = [...wins].sort((a, b) => a.moves.length - b.moves.length);
  const moves = sorted[need - 1].moves.length + (tier === 1 ? 2 : 0);
  const totals = sorted.filter((w) => w.moves.length <= moves).map((w) => w.score + (moves - w.moves.length) * MOVE_BONUS).sort((a, b) => a - b);
  const at = (q) => Math.max(1, Math.round(totals[Math.floor(q * totals.length)] / 50) * 50), best = totals[totals.length - 1];
  const three = Math.max(1, Math.min(best, Math.max(at(0.35) + 50, at(0.75))));
  return { moves, par: sorted[Math.min(need - 1, Math.floor(PLAYERS * 0.15))].moves.length, stars: [1, Math.min(three, at(0.35)), three], solution: sorted[0].moves };
}

/** A puzzle asks for the few moves alone: solved is solved, whatever points the way there brings. */
export const PUZZLE_STARS = [1, 1, 1];
/** How often somebody who swaps without a thought may solve a puzzle of each difficulty: more, and it is none. */
export const PUZZLE_LUCK = [0.5, 0.3, 0.2, 0.1, 0.05];
/** The share of such games that solve it (0 to 1). */
export function luck(def, games = 100) {
  const L = loadLevel(def), rng = makeRng(L.seed ^ 0x3c6ef372);
  let won = 0;
  for (let n = 0; n < games; n++) {
    let st = initialState(L);
    for (let moves = movesOf(L, st); moves.length && st.moves < L.moves; moves = movesOf(L, st)) st = play(L, st, pick(rng, moves)).state;
    if (isWon(L, st)) won++;
  }
  return won / games;
}
/** Whether some first move wins the level at once. */
export const wonAtOnce = (L) => { const st = initialState(L); return movesOf(L, st).some((m) => isWon(L, play(L, st, m).state)); };

/** A level of this difficulty with these features; null when the seed gives none. */
export function generate({ tier, features = [], seed }) {
  const T = TIERS[tier - 1], named = { tier, label: T.label, features };
  if (features.includes('puzzle')) {
    const p = makePuzzle({ par: tier + 1, seed });
    if (!p || luck(p) > PUZZLE_LUCK[tier - 1]) return null;
    return { ...p, ...named, stars: PUZZLE_STARS };
  }
  const def = sketch({ tier, features, seed }), open = loadLevel({ ...def, moves: MOST }), rng = makeRng(seed ^ 0x5bd1e995);
  const wins = [], need = Math.ceil(T.wins * PLAYERS);
  for (let n = 0; n < PLAYERS; n++) {
    const game = stroll(open, rng, MOST);
    if (game) wins.push(game);
    if (n + 1 - wins.length > PLAYERS - need) return null; // too many have lost already
  }
  const found = outcome(wins, need, tier);
  return found.moves < 6 || found.moves > 45 || wonAtOnce(open) ? null : { ...def, ...found, ...named };
}
