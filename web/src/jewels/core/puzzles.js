// Puzzles: a small board without refill that a few exact swaps clear. Made backwards: from two lines that one swap
// clears, line after line is pushed in under what is there and one of its jewels swapped away, so the way forward is known.
import { cellText, EMPTY } from './cells.js';
import { linesAt, loadLevel, play } from './engine.js';
import { solvePuzzle } from './solver.js';
import { makeRng, pick, randInt } from './random.js';

const COLS = 6, ROWS = 7;
const base = { colors: 7, goals: { clear: true }, moves: 9 };
const blank = () => loadLevel({ ...base, rows: Array.from({ length: ROWS }, () => '__'.repeat(COLS)) });
const same = (a, b) => a.every((v, i) => v === b[i]);
const start = (L, cells) => ({ cells: Int16Array.from(cells), frost: new Uint8Array(cells.length), rng: 1, moves: 0, score: 0, collected: new Array(8).fill(0), keys: 0, fused: false });

/** The board with one more line in it, so that one swap leads back to `cells`; null when this try does not fit. */
function grow(L, cells, rng, colors) {
  const next = Array.from(cells), c = randInt(rng, 1, colors), flat = rng() < 0.65;
  const x = randInt(rng, 0, flat ? COLS - 3 : COLS - 1), line = [];
  const height = (col) => { let n = 0; for (let y = 0; y < ROWS; y++) if (next[y * COLS + col] !== EMPTY) n++; return n; };
  const push = (col, up, count) => {
    if (height(col) + count > ROWS || up > height(col)) return false;
    for (let y = 0; y < ROWS - up - count; y++) next[y * COLS + col] = next[(y + count) * COLS + col];
    for (let k = 0; k < count; k++) { const i = (ROWS - 1 - up - k) * COLS + col; next[i] = c; line.push(i); }
    return true;
  };
  if (flat) {
    const up = randInt(rng, 0, Math.min(height(x), height(x + 1), height(x + 2)));
    for (let k = 0; k < 3; k++) if (!push(x + k, up, 1)) return null;
  } else if (!push(x, randInt(rng, 0, height(x)), 3)) return null;
  const a = pick(rng, line), b = a + pick(rng, [-1, 1, -COLS, COLS]);
  if (b < 0 || b >= next.length || (Math.abs(a - b) === 1 && Math.floor(a / COLS) !== Math.floor(b / COLS)) || next[b] === EMPTY || next[b] === c) return null;
  [next[a], next[b]] = [next[b], next[a]];
  if (linesAt(L, next).length) return null;
  const r = play(L, start(L, next), { kind: 'swap', a, b });
  return r && same(Array.from(r.state.cells), cells) ? next : null;
}

/** A puzzle whose shortest way is exactly `par` swaps (1 to 6); null when the seed gives none. */
export function makePuzzle({ par, seed }) {
  const rng = makeRng(seed), L = blank(), colors = Math.min(7, 3 + Math.ceil(par / 2));
  for (let attempt = 0; attempt < 60; attempt++) {
    let cells = new Array(COLS * ROWS).fill(EMPTY);
    const x = randInt(rng, 0, COLS - 3), a = randInt(rng, 1, colors), b = (a % colors) + 1, odd = randInt(rng, 0, 2);
    for (let k = 0; k < 3; k++) { cells[(ROWS - 1) * COLS + x + k] = k === odd ? b : a; cells[(ROWS - 2) * COLS + x + k] = k === odd ? a : b; }
    let n = 1;
    for (let tries = 0; n < par && tries < 400; tries++) { const next = grow(L, cells, rng, colors); if (next) { cells = next; n++; } }
    if (n < par) continue;
    const rows = Array.from({ length: ROWS }, (_, y) => cells.slice(y * COLS, (y + 1) * COLS).map(cellText).join(''));
    const def = { rows, seed, colors, goals: { clear: true }, moves: par };
    const found = solvePuzzle(loadLevel(def), par);
    if (found?.par === par) return { ...def, par, solution: found.moves };
  }
  return null;
}
