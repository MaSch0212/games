// Bubbles: the level generator. A level is a shape (which cells hold bubbles: a full block, a narrow pillar, a funnel,
// a wave, a chain of diamonds, two pillars, a snake or hanging strands; mirrored around the middle except the snake)
// coloured by a pattern (clumps, bands, stripes, chevrons, rings or a checker), with some noise so it is not too neat.
// Lone bubbles are coloured like a neighbour: always in the ceiling row (where one would need two shots), mostly
// elsewhere. What no longer hangs from the ceiling goes. Special bubbles (`features`: how many stones, blasts, row
// breakers and wild bubbles) replace coloured ones, never in the ceiling row; pegs and portals belong to the screen
// (fixtures()). The solver gives par; the shots are par plus some slack.
import { BLAST, cellChar, COLORS, COLS, initialState, LOW_ROW, loadLevel, PEG_R, rand, RH, ROW, STONE, VIEW_ROWS, WILD } from './engine.js';
import { solve } from './solver.js';

export const SHAPES = ['block', 'pillar', 'funnel', 'wave', 'beads', 'twin', 'snake', 'strands'];
export const PATTERNS = ['clumps', 'bands', 'stripes', 'chevrons', 'rings', 'checker'];

/**
 * The grid of a level, as row strings. `shape` and `pattern` (see above; default a block of clumps) and their sizes
 * come from the seed. `noise`: the share of bubbles that copy a neighbour or take a random colour after the pattern.
 * `lone`: the share of lone bubbles below the ceiling row that keep their colour. `grain` scales the pattern's
 * stripes and blocks (smaller: smaller groups, more shots); `width` the narrow shapes' width.
 */
export function makeGrid({ seed, cols = COLS, rows, colors, clump = 0.5, holes = 0, mirror = false, ragged = 0, shape = 'block', pattern = 'clumps', noise = 0, lone = 0.3, grain = 1, width = 1, features = {} }) {
  let s = seed >>> 0;
  const r01 = () => { const [n, u] = rand(s); s = n; return u; };
  const range = (a, b) => a + (b - a) * r01();
  const rowW = (r) => (r & 1 ? cols - 1 : cols);
  const X = (r, c) => c + 0.5 + (r & 1 ? 0.5 : 0); // the centre of a cell, across
  const mid = cols / 2, half = mid - 0.5;
  const W = (w) => Math.min(half, w * width); // a half-width of a narrow shape
  const palette = [];
  while (palette.length < colors) { const c = 1 + Math.floor(r01() * COLORS); if (!palette.includes(c)) palette.push(c); }
  const mirrored = shape !== 'snake';

  // ---- the shape: inside(r, x) ----
  let inside;
  const tri = (t) => 1 - Math.abs(((t % 2) + 2) % 2 - 1); // 0 1 0 1 ... over t = 0 1 2 3
  switch (shape) {
    case 'pillar': { const w = W(range(1.4, 2.6)); inside = (r, x) => Math.abs(x - mid) <= w; break; }
    case 'funnel': { const lo = W(range(1, 2)); inside = (r, x) => Math.abs(x - mid) <= half - (half - lo) * Math.min(1, r / Math.max(1, rows - 3)); break; }
    case 'wave': { const a = W(range(2.2, 3.2)), b = range(1, 1.8), p = range(5, 8), ph = r01() * 6.28;
      inside = (r, x) => Math.abs(x - mid) <= Math.min(half, a + b * Math.sin(ph + (r * 6.283) / p)); break; }
    case 'beads': { const p = Math.round(range(3, 5)), big = W(range(2.6, half));
      inside = (r, x) => Math.abs(x - mid) <= 1 + (big - 1) * tri(r / p); break; }
    case 'twin': { const off = range(2.4, 3.3), w = W(range(0.9, 1.6)), bar = 1 + Math.floor(r01() * 2);
      inside = (r, x) => r <= bar || Math.abs(Math.abs(x - mid) - off) <= w; break; }
    case 'snake': { const a = range(1.2, 2.4), p = range(9, 14), w = W(range(1.7, 2.5)), ph = r01() * 6.28;
      inside = (r, x) => r === 0 || Math.abs(x - mid - a * Math.sin(ph + (r * 6.283) / p)) <= w; break; }
    case 'strands': { // a few full rows, then strands of different lengths (the same on both sides)
      const top = 2 + Math.floor(r01() * 2), gap = 3, lens = [];
      for (let k = 0; k <= 6; k++) lens.push(top + Math.floor(range(0.45, 1) * (rows - top)));
      inside = (r, x) => {
        if (r < top) return true;
        const d = Math.abs(x - mid), k = Math.round(d / gap);
        return Math.abs(d - k * gap) <= 0.5 && r < lens[k];
      };
      break;
    }
    default: inside = () => true;
  }

  // ---- the pattern: a colour index for (r, x); mirrored ones use the distance from the middle ----
  const n = colors, order = [...palette];
  let paint;
  switch (pattern) {
    case 'bands': { const h = Math.max(1, Math.round(range(1, 3) * grain)); paint = (r) => Math.floor(r / h); break; }
    case 'stripes': { // vertical stripes, cut into lengths so a stripe is not one long group
      const w = range(0.9, 2.1) * grain, h = Math.max(2, Math.round(range(3, 6) * grain));
      paint = (r, x) => Math.floor((Math.abs(x - mid) + 0.5) / w) + Math.floor(r / h); break;
    }
    case 'chevrons': { const w = Math.max(1, range(1.5, 2.6) * grain), dir = r01() < 0.5 ? 1 : -1; paint = (r, x) => Math.floor((Math.abs(x - mid) * dir + r * 0.87 + 40) / w); break; }
    case 'rings': { const w = Math.max(1, range(1.4, 2.4) * grain), rc = range(0, Math.max(1, rows * 0.6)); paint = (r, x) => Math.floor(Math.hypot(x - mid, (r - rc) * 0.87) / w); break; }
    case 'checker': { const w = Math.max(1, range(1.5, 2.6) * grain), h = Math.max(1, Math.round(range(1, 3) * grain)); paint = (r, x) => Math.floor((Math.abs(x - mid) + 0.5) / w) + Math.floor(r / h); break; }
    default: paint = null;
  }

  const grid = [];
  for (let r = 0; r < rows; r++) grid.push(new Array(rowW(r)).fill(0));
  // neighbours already filled (left and above)
  const done = (r, c) => {
    const odd = r & 1, out = [];
    if (c > 0 && grid[r][c - 1]) out.push(grid[r][c - 1]);
    if (r > 0) for (const cc of [c - 1 + odd, c + odd]) if (cc >= 0 && cc < rowW(r - 1) && grid[r - 1][cc]) out.push(grid[r - 1][cc]);
    return out;
  };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < rowW(r); c++) {
      const x = X(r, c);
      if (!inside(r, x)) continue;
      // mirrored shapes and patterns: the right half copies the left (clumps and noise included)
      const m = rowW(r) - 1 - c;
      if (mirrored && (mirror || paint) && m < c) { grid[r][c] = grid[r][m]; continue; }
      const nbs = done(r, c);
      let v;
      if (paint) v = order[((paint(r, x) % n) + n) % n];
      else v = nbs.length && r01() < clump ? nbs[Math.floor(r01() * nbs.length)] : palette[Math.floor(r01() * n)];
      if (noise && r01() < noise) v = nbs.length && r01() < 0.6 ? nbs[Math.floor(r01() * nbs.length)] : palette[Math.floor(r01() * n)];
      grid[r][c] = v;
    }
  }
  // holes, mirrored around the middle when asked; never in the ceiling row; only in wide shapes
  const holey = shape === 'block' || shape === 'funnel' || shape === 'wave';
  for (let r = 1; r < rows; r++) {
    for (let c = 0; c < rowW(r); c++) {
      const p = (holey ? holes : 0) + (r === rows - 1 ? ragged : 0);
      if (p && r01() < p) {
        grid[r][c] = 0;
        if (mirror || paint) grid[r][rowW(r) - 1 - c] = 0;
      }
    }
  }
  const nbOf = (r, c) => {
    const odd = r & 1, out = [];
    for (const [rr, cc] of [[r, c - 1], [r, c + 1], [r - 1, c - 1 + odd], [r - 1, c + odd], [r + 1, c - 1 + odd], [r + 1, c + odd]]) {
      if (rr >= 0 && rr < rows && cc >= 0 && cc < rowW(rr) && grid[rr][cc]) out.push([rr, cc]);
    }
    return out;
  };
  // what does not hang from the ceiling goes
  const hang = grid.map((row) => row.map(() => false));
  const stack = [];
  grid[0].forEach((v, c) => { if (v) { hang[0][c] = true; stack.push([0, c]); } });
  while (stack.length) {
    const [r, c] = stack.pop();
    for (const [rr, cc] of nbOf(r, c)) if (!hang[rr][cc]) { hang[rr][cc] = true; stack.push([rr, cc]); }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < rowW(r); c++) if (!hang[r][c]) grid[r][c] = 0;
  // lone bubbles take a neighbour's colour: always in the ceiling row, below it unless kept (`lone`)
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < rowW(r); c++) {
        const v = grid[r][c];
        if (!v) continue;
        const nbs = nbOf(r, c);
        if (!nbs.length || nbs.some(([rr, cc]) => grid[rr][cc] === v)) continue;
        if (r > 0 && r01() < lone) continue;
        // the colour most of the neighbours have
        const count = new Map();
        for (const [rr, cc] of nbs) count.set(grid[rr][cc], (count.get(grid[rr][cc]) ?? 0) + 1);
        grid[r][c] = [...count].sort((a, b) => b[1] - a[1])[0][0];
        changed = true;
      }
    }
    if (!changed) break;
  }
  // special bubbles in place of coloured ones (mirrored with the shape): stones low enough to hang from something,
  // row breakers in full rows, blasts and wild bubbles anywhere below the ceiling row
  const sym = mirrored && (mirror || !!paint);
  const put = (kind, n) => {
    const spots = [];
    for (let r = 1; r < rows; r++) {
      let full = 0;
      for (let c = 0; c < rowW(r); c++) if (grid[r][c]) full++;
      for (let c = 0; c < rowW(r); c++) {
        const v = grid[r][c];
        if (!v || v > COLORS || (sym && rowW(r) - 1 - c < c)) continue;
        if (kind === 'breaker' && (full < Math.min(5, rowW(r) * 0.7) || r < 2)) continue;
        if (kind === 'stone' && r < 2) continue;
        if (r > LOW_ROW + 4 && r01() < 0.5) continue; // most in the first screens
        spots.push([r, c]);
      }
    }
    for (let k = 0; k < n && spots.length; k++) {
      const [r, c] = spots.splice(Math.floor(r01() * spots.length), 1)[0];
      const v = grid[r][c], code = kind === 'stone' ? STONE : kind === 'blast' ? BLAST : kind === 'wild' ? WILD : ROW + v;
      grid[r][c] = code;
      const m = rowW(r) - 1 - c;
      if (sym && m !== c) { grid[r][m] = kind === 'breaker' ? ROW + grid[r][m] : code; k++; }
      if (kind === 'breaker') { // one per row
        for (let q = spots.length - 1; q >= 0; q--) if (spots[q][0] === r) spots.splice(q, 1);
      }
    }
  };
  for (const kind of ['breaker', 'stone', 'blast', 'wild']) if (features[kind]) put(kind, features[kind]);
  const out = grid.map((row) => row.map((v) => cellChar(v)).join(''));
  while (out.length && /^\.+$/.test(out[out.length - 1])) out.pop();
  return out;
}

/**
 * The pieces of a level that belong to the screen: `pegs` flat pegs between the bubbles and the cannon, `portals` a
 * pair of side-wall portals. From the seed, their own numbers.
 */
export function fixtures({ seed, cols = COLS, features = {} }) {
  let s = (seed ^ 0x5bd1e995) >>> 0;
  const r01 = () => { const [n, u] = rand(s); s = n; return u; };
  const out = {};
  if (features.pegs) {
    // below the lowest bubble's row (LOW_ROW, plus a bubble) and above the cannon's barrel; flat or a little slanted
    const yLo = (LOW_ROW + 1) * RH + PEG_R + 0.1, yHi = (VIEW_ROWS - 2.9) * RH, mid = cols / 2;
    const pegs = [];
    const one = (x, y, len, tilt) => [x - (Math.cos(tilt) * len) / 2, y - (Math.sin(tilt) * len) / 2, x + (Math.cos(tilt) * len) / 2, y + (Math.sin(tilt) * len) / 2].map((v) => Math.round(v * 100) / 100);
    if (features.pegs >= 2 && r01() < 0.6) { // a mirrored pair
      const d = 1.4 + r01() * (mid - 2.6), y = yLo + r01() * (yHi - yLo), len = 1 + r01() * 1.2, tilt = (r01() - 0.5) * 0.6;
      pegs.push(one(mid - d, y, len, tilt), one(mid + d, y, len, -tilt));
    } else {
      for (let k = 0; k < features.pegs; k++) {
        const x = 1.5 + r01() * (cols - 3), y = yLo + r01() * (yHi - yLo), len = 1.1 + r01() * 1.3, tilt = (r01() - 0.5) * 0.7;
        pegs.push(one(x, y, len, tilt));
      }
    }
    out.pegs = pegs;
  }
  if (features.portals) {
    // a stretch of each wall where shots from the cannon hit them, one high and one low (which one is random), so a
    // shot comes out somewhere it could not reach with a bounce
    const len = 1.8 + r01() * 0.8, lo = 1.5, hi = (VIEW_ROWS - 3.2) * RH - len; // the top ends: 1.5 to about 9.3
    const gap = 3 + r01() * (hi - lo - 3), high = lo + r01() * (hi - lo - gap), low = high + gap;
    const [l, r] = r01() < 0.5 ? [high, low] : [low, high], q = (v) => Math.round(v * 100) / 100;
    out.portals = [[q(l), q(l + len), q(r), q(r + len)]];
  }
  return out;
}

/** A level from generator settings: rows, par, shots and the solution. Null when the solver found none. */
export function makeLevel(settings, { beam = 40, slack = 5 } = {}) {
  const rows = makeGrid(settings);
  if (!rows.length) return null;
  const def = { cols: settings.cols ?? COLS, rows, seed: settings.seed, shots: 200, ...fixtures(settings) };
  const L = loadLevel(def);
  const sol = solve(L, initialState(L), { beam, maxShots: 120 });
  if (!sol) return null;
  return { ...def, par: sol.shots, shots: sol.shots + slack, solution: sol.moves };
}
