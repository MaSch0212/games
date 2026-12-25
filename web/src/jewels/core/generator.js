// Makes levels: draws a shape, obstacles and a goal for a difficulty, lets players who cannot see what comes play it
// (solver.js stroll). The game is a casual one: the number of moves and the star lines come from how the casual players
// did, so nearly all of them win. A level goes on after its goal until the moves are used up, and so do the games the lines come from (rate). The quickest keen player's game goes along as the level's solution, so every level can be won. `craft` is how many special
// jewels the player has to make with their own moves for the Gem Cutter badge (rate). (Until 2026-12-25 the second
// badge was Optimal, for few moves: that is luck here, as nobody sees what falls in.)
import { fuseOf, JEWELS } from './cells.js';
import { initialState, isWon, loadLevel, movesOf, play } from './engine.js';
import { makePuzzle } from './puzzles.js';
import { makeRng, pick, randInt, shuffle } from './random.js';
import { CASUAL, CRAFTY, KEEN, stroll } from './solver.js';

/** The five difficulties: colours, how much the goals ask for, the share of the casual players that win within the moves, and that get three stars. */
export const TIERS = [
  { label: 'Easy', colors: 5, ask: 0.7, wins: 0.95, three: 0.7 },
  { label: 'Medium', colors: 5, ask: 0.85, wins: 0.94, three: 0.6 },
  { label: 'Hard', colors: 6, ask: 0.9, wins: 0.9, three: 0.5 },
  { label: 'Expert', colors: 6, ask: 1, wins: 0.88, three: 0.45 },
  { label: 'Master', colors: 6, ask: 1.2, wins: 0.85, three: 0.4 },
];
/** What a level can hold beside plain jewels; `turn` changes how it is played, `puzzle` is a kind of its own. */
export const FEATURES = ['collect', 'frost', 'chain', 'stone', 'keys', 'fuse', 'turn', 'puzzle', 'lantern', 'treasure'];
/** What needs a line at one spot of the board, or in time: with a kind of jewel less, or two, such lines turn up often enough. */
const EXACT = { frost: 1, chain: 1, treasure: 1, keys: 2, lantern: 2 };
/** The same from Hard on: below, four kinds would be over in a few moves. */
const EXACT_HARD = { stone: 1, fuse: 1 };
/** How many kinds of jewels a level has: never fewer than four. */
const colorsOf = (tier, features) => Math.max(4, TIERS[tier - 1].colors - Math.max(0, ...features.map((f) => EXACT[f] ?? (tier > 2 ? EXACT_HARD[f] : 0) ?? 0)));
/** With four kinds of jewels they go so quickly that points and collecting ask for more. */
const FEW = 1.6;
/** How many keen and how many casual players try a level. */
export const PLAYERS = 20, CASUALS = 40;
/** How many go for special jewels. */
const CRAFTERS = 40, CRAFT_SHARE = 0.75;
/** One special jewel for so many moves, for each tier. */
const CRAFT_MOVES = [5, 4, 5, 5, 5];
/** Moves on top of what the casual players needed, for each tier. */
const SPARE = [2, 2, 2, 1, 0];
/** A level is dropped when more than this share of all games win it within so many moves: over before it began. */
const HASTY = 0.08, HASTY_MOVES = 3;
/** The fewest moves of a level that is no puzzle. */
const LEAST = 8;
/** A fuse has to run out before the moves do, or nobody needs to look at it: at least one within this share of them. */
const FUSE_SHARE = 0.85;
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
  const rng = makeRng(seed), T = TIERS[tier - 1], has = (f) => features.includes(f), colors = colorsOf(tier, features);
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
  const goals = {}, ask = T.ask * (colors < 5 ? FEW : 1);
  if (has('stone')) put(Math.min(8, 2 + tier * 2), () => 'S' + randInt(rng, 1, Math.min(3, 1 + Math.floor(tier / 2))), ([, y]) => y > 2);
  if (has('chain')) put(Math.min(8, 2 + tier * 2), () => (tier > 3 && rng() < 0.25 ? '*y' : '*x'));
  if (has('fuse')) put(tier > 2 ? 4 : 2, () => '*' + String.fromCharCode(64 + randInt(rng, 12, 16)));
  if (has('keys')) { put(tier > 4 ? 4 : 2, () => 'K.', ([, y]) => y > 4 - Math.ceil(tier / 2) && y < 7 - Math.ceil(tier / 2)); goals.keys = true; }
  // (they light up at the bottom: there they have the whole way to rise)
  if (has('lantern')) { put(2, () => '*l', ([, y]) => y > 5); goals.lanterns = 3 + tier + randInt(rng, 0, 1); }
  // buried: at the bottom, with stones above
  if (has('treasure')) {
    put(tier > 1 ? 4 : 2, () => 'T' + randInt(rng, 1, 2), ([, y]) => y > 4);
    put(2 + tier * 2, () => 'S' + randInt(rng, 1, tier > 2 ? 2 : 1), ([, y]) => y > 3);
    goals.treasure = true;
  }
  let frost;
  if (has('frost')) {
    const thick = tier > 2 ? 0.15 : 0, share = 0.1 + tier * 0.03;
    const half = grid.map((r) => r.slice(0, size / 2).map((c) => (c !== '##' && rng() < share ? (rng() < thick ? 2 : 1) : 0)));
    frost = half.map((r) => [...r, ...[...r].reverse()].join(''));
    if (frost.some((r) => /[12]/.test(r))) goals.frost = true;
  }
  if (has('collect')) goals.collect = Object.fromEntries(shuffle(rng, [...JEWELS.slice(0, colors)]).slice(0, tier > 2 ? 3 : 2).map((c) => [c, Math.round((12 + randInt(rng, 0, 4)) * ask)]));
  // what stands in the way is the goal itself where there is no other: else it could be ignored
  if (!Object.keys(goals).length) { if (has('stone')) goals.stones = true; if (has('chain')) goals.chains = true; }
  if (!Object.keys(goals).length) goals.points = Math.round((1500 * ask + randInt(rng, 0, 5) * 100) / 100) * 100;
  return { rows: grid.map((r) => r.join('')), ...(goals.frost ? { frost } : {}), colors, seed, ...(has('turn') ? { turn: true } : {}), goals };
}

/** How many casual players win a level within its moves (0 to 1). */
export function winRate(def, players = PLAYERS, seed = 77) {
  const L = loadLevel(def), rng = makeRng(seed);
  let won = 0;
  for (let i = 0; i < players; i++) if (stroll(L, rng, def.moves, CASUAL)) won++;
  return won / players;
}

/**
 * What the games make of a level. Its moves come from the casual players' wins: those with which `need` of
 * them win and SPARE more. The solution (the quickest game) comes from the keen ones'. Either list may be empty in the editor's check: then the other one stands in.
 */
export function outcome(keen, casual, need, tier) {
  const quickest = (list) => [...list].sort((a, b) => a.moves.length - b.moves.length);
  const best = quickest(keen.length ? keen : casual), usual = quickest(casual.length ? casual : keen);
  const moves = usual[Math.min(need, usual.length) - 1].moves.length + SPARE[tier - 1];
  return { moves, solution: best[0].moves };
}

/** The star lines and the Gem Cutter's special jewels of a level with so many moves, from games played until the last of them. */
export const rate = (L, moves, tier) => ({ stars: starLines(L, moves, tier), craft: craftOf(L, moves, tier) });
/** Two stars for nine of ten casual players who win, three for the tier's share of them. */
function starLines(L, moves, tier) {
  const rng = makeRng(L.seed ^ 0x3c6ef372), games = (player) => Array.from({ length: CASUALS }, () => stroll(L, rng, moves, player, true)).filter(Boolean);
  let won = games(CASUAL);
  if (!won.length) won = games(KEEN);
  if (!won.length) return [1, 1, 1];
  const totals = won.map((w) => w.score).sort((a, b) => a - b), reachedBy = (share) => Math.max(1, Math.floor(totals[Math.floor((1 - share) * totals.length)] / 50) * 50);
  return [1, reachedBy(0.9), reachedBy(TIERS[tier - 1].three)];
}
/**
 * How many special jewels of their own the Gem Cutter badge asks for on a level with so many moves: one for every
 * CRAFT_MOVES, two at least, but no more than CRAFT_SHARE of the players who go for them make in a win. 0 (no badge) where that is
 * none, and in a puzzle.
 */
function craftOf(L, moves, tier) {
  if (!L.specials) return 0;
  const rng = makeRng(L.seed ^ 0x1f83d9ab);
  const made = Array.from({ length: CRAFTERS }, () => stroll(L, rng, moves, CRAFTY, true)?.crafted ?? 0).sort((a, b) => b - a);
  return Math.min(Math.max(2, Math.round(moves / CRAFT_MOVES[tier - 1])), made[Math.ceil(CRAFT_SHARE * CRAFTERS) - 1]);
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
    return { ...p, ...named, stars: PUZZLE_STARS, craft: 0 };
  }
  const def = sketch({ tier, features, seed }), open = loadLevel({ ...def, moves: MOST }), rng = makeRng(seed ^ 0x5bd1e995);
  const casual = [], need = Math.ceil(T.wins * CASUALS);
  for (let n = 0; n < CASUALS; n++) {
    const game = stroll(open, rng, MOST, CASUAL);
    if (game) casual.push(game);
    if (n + 1 - casual.length > CASUALS - need) return null; // too many have lost already
  }
  const keen = Array.from({ length: PLAYERS }, () => stroll(open, rng, MOST)).filter(Boolean);
  const found = outcome(keen, casual, need, tier);
  const games = [...casual, ...keen];
  if (games.filter((g) => g.moves.length <= HASTY_MOVES).length > HASTY * games.length) return null;
  const fuses = open.start.map(fuseOf).filter(Boolean);
  if (fuses.length && Math.min(...fuses) > found.moves * FUSE_SHARE) return null;
  if (found.moves < LEAST || found.moves > 45 || wonAtOnce(open)) return null;
  const { stars, craft } = rate(open, found.moves, tier);
  return craft ? { ...def, moves: found.moves, stars, solution: found.solution, craft, ...named } : null;
}
