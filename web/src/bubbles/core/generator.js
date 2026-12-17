// Bubbles: the level generator. Fills rows from the ceiling with clumps of colour (each bubble copies a neighbour's
// colour with probability `clump`), carves a few holes, mirrored or not, and drops what no longer hangs from the
// ceiling. The solver gives par; the shots are par plus some slack.
import { COLORS, COLS, initialState, loadLevel, rand } from './engine.js';
import { solve } from './solver.js';

/** The grid of a level, as row strings. */
export function makeGrid({ seed, cols = COLS, rows, colors, clump, holes = 0, mirror = false, ragged = 0 }) {
  let s = seed >>> 0;
  const r01 = () => { const [n, u] = rand(s); s = n; return u; };
  const rowW = (r) => (r & 1 ? cols - 1 : cols);
  const grid = [];
  for (let r = 0; r < rows; r++) grid.push(new Array(rowW(r)).fill(0));
  const palette = [];
  while (palette.length < colors) { const c = 1 + Math.floor(r01() * COLORS); if (!palette.includes(c)) palette.push(c); }
  // neighbours already filled (left and above)
  const done = (r, c) => {
    const odd = r & 1, out = [];
    if (c > 0) out.push([r, c - 1]);
    if (r > 0) for (const cc of [c - 1 + odd, c + odd]) if (cc >= 0 && cc < rowW(r - 1)) out.push([r - 1, cc]);
    return out;
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < rowW(r); c++) {
      const nbs = done(r, c);
      grid[r][c] = nbs.length && r01() < clump ? grid[nbs[Math.floor(r01() * nbs.length)][0]][nbs[Math.floor(r01() * nbs.length)][1]] || palette[0]
        : palette[Math.floor(r01() * colors)];
    }
  }
  // holes, mirrored around the middle when asked; never in the ceiling row
  for (let r = 1; r < rows; r++) {
    for (let c = 0; c < rowW(r); c++) {
      const p = r === rows - 1 ? holes + ragged : holes;
      if (r01() < p) {
        grid[r][c] = 0;
        if (mirror) grid[r][rowW(r) - 1 - c] = 0;
      }
    }
  }
  // what does not hang from the ceiling goes
  const hang = grid.map((row) => row.map(() => false));
  const stack = [];
  grid[0].forEach((v, c) => { if (v) { hang[0][c] = true; stack.push([0, c]); } });
  while (stack.length) {
    const [r, c] = stack.pop();
    const odd = r & 1;
    for (const [rr, cc] of [[r, c - 1], [r, c + 1], [r - 1, c - 1 + odd], [r - 1, c + odd], [r + 1, c - 1 + odd], [r + 1, c + odd]]) {
      if (rr >= 0 && rr < rows && cc >= 0 && cc < rowW(rr) && grid[rr][cc] && !hang[rr][cc]) { hang[rr][cc] = true; stack.push([rr, cc]); }
    }
  }
  const out = grid.map((row, r) => row.map((v, c) => (v && hang[r][c] ? String(v) : '.')).join(''));
  while (out.length && /^\.+$/.test(out[out.length - 1])) out.pop();
  return out;
}

/** A level from generator settings: rows, par, shots and the solution. Null when the solver found none. */
export function makeLevel(settings, { beam = 40, slack = 5 } = {}) {
  const rows = makeGrid(settings);
  if (!rows.length) return null;
  const def = { cols: settings.cols ?? COLS, rows, seed: settings.seed, shots: 200 };
  const L = loadLevel(def);
  const sol = solve(L, initialState(L), { beam, maxShots: 120 });
  if (!sol) return null;
  return { ...def, par: sol.shots, shots: sol.shots + slack, solution: sol.moves };
}
