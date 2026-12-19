// The editor's check of a player's own level, and its Generate: what the Workshop's web workers run.
//
// checkLevel: whether the level is complete (rules.js levelErrors, and a cap left to open), whether it can be solved
// without a guess (the game's own solver), its difficulty, star lines, par time and the features it uses (the server's
// names, as the Workshop keeps them: count, together, apart, hidden, radius, line, lineRun, hole).
// fillShape: a level generated into the comb the player drew (its cells, not its clues).
import { TIERS, rate, starLines } from './classify.js';
import { featuresOf } from './endless.js';
import { generate } from './generator.js';
import { MAX_H, MAX_W, step } from './grid.js';
import { parSeconds } from './par.js';
import { APART, BEHIND, HIDDEN, PLAIN, RADIUS, TOGETHER, levelErrors, parse } from './rules.js';
import { outsideOf, solve } from './solver.js';

/** The tier names as the server keeps them (capitalised). */
export const LABELS = TIERS.map((x) => x[0].toUpperCase() + x.slice(1));
export { MAX_H, MAX_W };

/** The features a board uses, in the server's names and order. */
export function featuresUsed(board) {
  const f = new Set();
  for (let c = 0; c < board.n; c++) {
    const m = board.mark[c];
    if (board.honey[c]) { if (m === RADIUS) f.add('radius'); continue; }
    if (m === PLAIN) f.add('count');
    else if (m === TOGETHER) f.add('together');
    else if (m === APART) f.add('apart');
    else if (m === HIDDEN) f.add('hidden');
  }
  const outside = board.lines.length ? outsideOf(board) : null;
  for (const l of board.lines) {
    f.add('line');
    if (l.mod === TOGETHER || l.mod === APART) f.add('lineRun');
    const [x, y] = board.pos[l.cell];
    const p = step(board.w, board.h, x, y, BEHIND[l.dir]);
    if (p && board.idx[p[1] * board.w + p[0]] < 0 && !outside[p[1] * board.w + p[0]]) f.add('hole');
  }
  if (board.patches?.length) f.add('patch');
  return ['count', 'together', 'apart', 'hidden', 'radius', 'line', 'lineRun', 'hole', 'patch'].filter((x) => f.has(x));
}

/**
 * The check of a level ({ w, h, rows, marks, lines }):
 *   { status: 'ok', tier, label, stars: [two, three], par, features }
 *   { status: 'unsolvable' }   (a guess is needed somewhere)
 *   { status: 'invalid', errors }   (rules.js levelErrors, and 'noCaps': nothing left to open)
 */
export function checkLevel(level) {
  const errors = levelErrors(level);
  const board = errors.length ? null : parse(level);
  if (board && board.n && board.open.every((o) => o)) errors.push('noCaps');
  if (errors.length || !board) return { status: 'invalid', errors };
  const solved = solve(board);
  if (!solved.solved) return { status: 'unsolvable' };
  const tier = Math.max(1, rate(board, solved).tier);
  return {
    status: 'ok', tier, label: LABELS[tier - 1], stars: starLines(board, tier, solved), par: Math.max(1, parSeconds(board, solved)),
    features: featuresUsed(board),
  };
}

/** Whether the drawn comb has a hole (a gap the border cannot be reached from through other gaps). */
export function hasHole(level) {
  const board = parse(level);
  const outside = outsideOf(board);
  for (let i = 0; i < level.w * level.h; i++) if (board.idx[i] < 0 && !outside[i]) return true;
  return false;
}

/**
 * A level of `tier` with the clue features `feats` (as Endless's Play custom: counts always) in the comb of `level`
 * (its cells; honey, clues and line clues are made anew): { w, h, rows, marks, lines, tier, stars, exact } or null.
 */
export function fillShape({ level, tier, feats, seed = 1, timeMs = 20000 }) {
  const { w, h } = level;
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask[y * w + x] = level.rows[y][x] === '.' ? 0 : 1;
  let features = featuresOf(feats);
  // lines in holes need a hole in the comb
  if (features.includes('hole') && !hasHole(level)) features = features.filter((f) => f !== 'hole');
  const g = generate({ w, h, tier, features, seed, timeMs, mask });
  if (!g) return null;
  return { ...g.level, exact: g.rating.tier === tier };
}
