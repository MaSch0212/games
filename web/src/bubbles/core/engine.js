// Bubbles: the rules. Plain JavaScript (tools/bubbles/*.mjs import it without a build).
//
// The board is a hex grid of bubbles, `W` wide. Even rows hold W cells, odd rows W - 1, shifted half a bubble to the
// right. Level coordinates: one bubble is 1 wide, row r has its centres at y = r * RH, the ceiling is row 0, x runs
// from 0 to W. A cell is `r * W + c`; the last cell of an odd row does not exist.
//
// The cannon sits below the board and shoots the current bubble; it flies straight, bounces off the side walls and
// sticks to the first bubble it touches (or the ceiling). A group of three or more of one colour pops, and whatever no
// longer hangs from the ceiling falls. The level may be taller than the screen: the view keeps the lowest bubble at
// row LOW_ROW of the screen and shows the rows above only as the bottom is cleared.
//
// The colours come from a seeded generator that draws from the colours still on the board, so a level always plays
// the same way for the same shots (undo is exact, a solution can be replayed). The player may swap the current and
// the next bubble for free. The shots are limited; the board must be cleared before they run out.

export const RH = Math.sqrt(3) / 2;
/** Bubbles in a full row (the shifted rows hold one less): the width of every board unless a level says otherwise. */
export const COLS = 11;
/**
 * Rows of the screen above the cannon; the lowest bubble stays at row LOW_ROW of them (counted from 0), so LOW_ROW + 1
 * rows of bubbles are in full view and five rows of room stay between them and the cannon.
 */
export const VIEW_ROWS = 16;
export const LOW_ROW = 10;
/** Two centres closer than this touch: a little less than a bubble, so a shot slips through a gap it nearly fits. */
export const HIT = 0.84;
/** The flattest angle the cannon shoots at (degrees from the horizontal). */
export const MIN_ANGLE = 9;
export const COLORS = 6;

const HIT2 = HIT * HIT;

// ---- random numbers (mulberry32): the state is one unsigned 32-bit number ----

/** The next state and a number in [0, 1). */
export function rand(s) {
  const n = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [n >>> 0, ((t ^ (t >>> 14)) >>> 0) / 4294967296];
}

// ---- the level ----

/**
 * A level: `def.rows` are strings, one per row from the ceiling down, '.' empty and '1'..'6' a colour (odd rows one
 * shorter); `def.seed` starts the colour generator; `def.shots` is the number of shots (none: no limit).
 * `def.height`: the rows the board holds, when it is not a level of fixed size (Zen and Rush, core/arcade.js);
 * `def.mode` 'rush': the view does not follow the lowest bubble (the board slides on its own).
 */
export function loadLevel(def) {
  const W = def.cols ?? COLS;
  const H = def.height ?? def.rows.length + (def.shots ?? 60) + 2; // every shot adds at most one row
  const N = H * W;
  const nb = new Int32Array(N * 6).fill(-1);
  const valid = new Uint8Array(N);
  const rowW = (r) => (r & 1 ? W - 1 : W);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < rowW(r); c++) {
      const i = r * W + c;
      valid[i] = 1;
      const odd = r & 1;
      const list = [[r, c - 1], [r, c + 1], [r - 1, c - 1 + odd], [r - 1, c + odd], [r + 1, c - 1 + odd], [r + 1, c + odd]];
      let k = 0;
      for (const [rr, cc] of list) if (rr >= 0 && rr < H && cc >= 0 && cc < rowW(rr)) nb[i * 6 + k++] = rr * W + cc;
    }
  }
  const L = { def, W, H, N, nb, valid, rowW };
  return L;
}

export const cellRow = (L, i) => Math.floor(i / L.W);
export const cellCol = (L, i) => i % L.W;
/** The centre of a cell in level coordinates. */
export function cellX(L, i) { const r = cellRow(L, i); return (i % L.W) + 0.5 + (r & 1 ? 0.5 : 0); }
export function cellY(L, i) { return cellRow(L, i) * RH; }

/** The colours on the board, as a bit set (bit c for colour c). */
export function present(L, cells) {
  let m = 0;
  for (let i = 0; i < L.N; i++) if (cells[i]) m |= 1 << cells[i];
  return m;
}

// ---- drawing colours: random, but no colour stays away long ----
// `wait` packs, 4 bits per colour (bits 4c..4c+3), how many draws ago each colour on the board last came. With k colours
// on the board, every colour is as likely as the others until it is overdue (k-1 draws without it); from then on its
// chance grows fast, and one that has waited k+DROUGHT draws comes for sure. With 5 colours none stays away more than
// 7 draws (uniform draws: dozens), and the same colour twice in a row stays common (about 1 draw in 10).
export const DROUGHT = 2;
const weight = (w, k) => 1 + 6 * Math.max(0, w + 1 - k) ** 2;
const waitOf = (wait, c) => (wait >>> (4 * c)) & 15;

/**
 * Draws a colour among those on the board (0 when it is empty). Returns [rng, colour, wait] (see above; colours not on
 * the board have no wait).
 */
export function draw(rng, mask, wait = 0) {
  const list = [];
  for (let c = 1; c <= COLORS; c++) if (mask & (1 << c)) list.push(c);
  const [s, u] = rand(rng);
  if (!list.length) return [s, 0, 0];
  let color = 0, most = -1, total = 0;
  for (const c of list) {
    const w = waitOf(wait, c);
    if (w > most) { most = w; color = c; }
    total += weight(w, list.length);
  }
  if (most < list.length + DROUGHT) {
    let x = u * total;
    for (const c of list) {
      x -= weight(waitOf(wait, c), list.length);
      if (x < 0) { color = c; break; }
    }
  }
  let next = 0;
  for (const c of list) if (c !== color) next |= Math.min(15, waitOf(wait, c) + 1) << (4 * c);
  return [s, color, next >>> 0];
}

export function lowestRow(L, cells) {
  for (let i = L.N - 1; i >= 0; i--) if (cells[i]) return cellRow(L, i);
  return -1;
}

/** The view's top row for a board whose lowest bubble is in row `low`. */
export const viewTop = (low) => Math.max(0, low - LOW_ROW);

/**
 * The state: cells (colour per cell, 0 empty), rng, cur and next (the colours in the cannon), shots (made so far),
 * left (bubbles on the board), top (the view's top row).
 */
export function initialState(L) {
  const cells = new Uint8Array(L.N);
  L.def.rows.forEach((row, r) => {
    for (let c = 0; c < row.length && c < L.rowW(r); c++) {
      const ch = row.charCodeAt(c) - 48;
      if (ch >= 1 && ch <= COLORS) cells[r * L.W + c] = ch;
    }
  });
  let left = 0;
  for (let i = 0; i < L.N; i++) if (cells[i]) left++;
  const mask = present(L, cells);
  let rng = (L.def.seed ?? 1) >>> 0, wait = 0, cur, next;
  [rng, cur, wait] = draw(rng, mask, wait);
  [rng, next, wait] = draw(rng, mask, wait);
  return { cells, rng, wait, cur, next, shots: 0, left, top: viewTop(lowestRow(L, cells)) };
}

export const swapped = (st) => ({ ...st, cur: st.next, next: st.cur });
export const isWon = (st) => st.left === 0;
export const shotsLeft = (L, st) => (L.def.shots ?? Infinity) - st.shots;
export const isLost = (L, st) => st.left > 0 && shotsLeft(L, st) <= 0;

/** Where the cannon is, in level coordinates, for the view's top row `top`. */
export const cannonX = (L) => L.W / 2;
export const cannonY = (top) => (top + VIEW_ROWS) * RH;

// ---- shooting ----

/**
 * The bubbles a shot can touch first (those with an empty neighbour), as centres: [x0, y0, x1, y1, ...] and their
 * cells. Kept per board.
 */
const frontiers = new WeakMap();
function frontier(L, cells) {
  let f = frontiers.get(cells);
  if (f) return f;
  const xy = [], ids = [];
  for (let i = 0; i < L.N; i++) {
    if (!cells[i]) continue;
    for (let k = 0; k < 6; k++) {
      const j = L.nb[i * 6 + k];
      if (j >= 0 && !cells[j]) { xy.push(cellX(L, i), cellY(L, i)); ids.push(i); break; }
    }
  }
  f = { xy: Float64Array.from(xy), ids };
  frontiers.set(cells, f);
  return f;
}

/** An empty cell a flying bubble can stick to: in row 0, or next to a bubble. */
function attachable(L, cells, i) {
  if (!L.valid[i] || cells[i]) return false;
  if (i < L.W) return true;
  for (let k = 0; k < 6; k++) { const j = L.nb[i * 6 + k]; if (j >= 0 && cells[j]) return true; }
  return false;
}

/** The cell a bubble that stopped at (x, y) settles in: the nearest one it can stick to. */
function snap(L, cells, x, y, hit) {
  let best = -1, bd = Infinity;
  const consider = (i) => {
    if (!attachable(L, cells, i)) return;
    const dx = cellX(L, i) - x, dy = cellY(L, i) - y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = i; }
  };
  if (hit >= 0) for (let k = 0; k < 6; k++) { const j = L.nb[hit * 6 + k]; if (j >= 0) consider(j); }
  if (best >= 0) return best;
  const r0 = Math.max(0, Math.round(y / RH) - 1);
  for (let r = r0; r <= r0 + 2 && r < L.H; r++) for (let c = 0; c < L.rowW(r); c++) consider(r * L.W + c);
  return best;
}

/**
 * A shot that reached the top of the screen while the ceiling is above it: the nearest empty cell there. trace only
 * takes it when a bubble next to it holds it; else the shot is blocked (what is above the screen cannot be shot at).
 */
function snapTop(L, cells, x, top) {
  let best = -1, bd = Infinity;
  const r0 = Math.max(0, Math.floor(top));
  for (let r = r0; r <= r0 + 1 && r < L.H; r++) {
    for (let c = 0; c < L.rowW(r); c++) {
      const i = r * L.W + c;
      if (cells[i]) continue;
      const dx = cellX(L, i) - x, dy = cellY(L, i) - top * RH, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
  }
  return best;
}

/**
 * Follows a shot at `deg` degrees (90 = straight up, less to the right). Returns the path (corner points in level
 * coordinates, from the cannon to where it stopped) and the cell it settles in (-1: none, which should not happen).
 * The top of the screen stops a shot like the ceiling: rows above it are out of reach until they come into view. A shot
 * that would stick there to nothing cannot be made: cell -1 and `blocked`.
 */
export function trace(L, st, deg) {
  const a = (Math.min(180 - MIN_ANGLE, Math.max(MIN_ANGLE, deg)) * Math.PI) / 180;
  let dx = Math.cos(a), dy = -Math.sin(a);
  let px = cannonX(L), py = cannonY(st.top);
  const path = [{ x: px, y: py }];
  const f = frontier(L, st.cells), xy = f.xy, n = f.ids.length;
  const lo = 0.5, hi = L.W - 0.5;
  for (let bounce = 0; bounce < 64; bounce++) {
    let t = Infinity, kind = 0, hit = -1;
    if (dx < -1e-12) { const tw = (lo - px) / dx; if (tw < t) { t = tw; kind = 1; } }
    else if (dx > 1e-12) { const tw = (hi - px) / dx; if (tw < t) { t = tw; kind = 1; } }
    const ceil = Math.max(0, st.top) * RH; // the ceiling, or the top of the screen below it
    const tc = (ceil - py) / dy;
    if (tc < t) { t = tc; kind = 2; }
    for (let k = 0; k < n; k++) {
      const fx = px - xy[2 * k], fy = py - xy[2 * k + 1];
      const b = fx * dx + fy * dy;
      if (b > 0) continue; // moving away from it
      const c = fx * fx + fy * fy - HIT2;
      const disc = b * b - c;
      if (disc < 0) continue;
      const tb = -b - Math.sqrt(disc);
      if (tb < t && tb > -1e-9) { t = tb; kind = 3; hit = f.ids[k]; }
    }
    px += dx * t; py += dy * t;
    path.push({ x: px, y: py });
    if (kind === 1) { dx = -dx; continue; }
    if (kind === 2 && st.top > 0) {
      const cell = snapTop(L, st.cells, px, st.top);
      return cell >= 0 && attachable(L, st.cells, cell) ? { path, cell } : { path, cell: -1, blocked: true };
    }
    return { path, cell: snap(L, st.cells, px, py, kind === 3 ? hit : -1) };
  }
  return { path, cell: -1 };
}

/**
 * Puts the current bubble into `cell` (a cell it can stick to) and resolves the shot: the group it completes pops,
 * what no longer hangs from the ceiling falls, the cannon loads the next bubble. Returns the new state with what
 * happened: popped and dropped (cells; `before` is the old board, for their colours) and reloaded: the colour the
 * bubble moving into the cannon had when that colour left the board and the cannon got another one instead (else 0).
 * The new next bubble is always drawn from the colours on the board, so only the one moving up can change.
 */
export function place(L, st, cell) {
  const cells = st.cells.slice();
  const color = st.cur;
  cells[cell] = color;
  const popped = [], dropped = [];
  // the group of the new bubble
  const seen = new Uint8Array(L.N);
  const group = [cell];
  seen[cell] = 1;
  for (let q = 0; q < group.length; q++) {
    const i = group[q];
    for (let k = 0; k < 6; k++) {
      const j = L.nb[i * 6 + k];
      if (j >= 0 && !seen[j] && cells[j] === color) { seen[j] = 1; group.push(j); }
    }
  }
  if (group.length >= 3) {
    for (const i of group) { cells[i] = 0; popped.push(i); }
    // what still hangs from the ceiling
    const hang = new Uint8Array(L.N), stack = [];
    for (let c = 0; c < L.W; c++) if (cells[c]) { hang[c] = 1; stack.push(c); }
    while (stack.length) {
      const i = stack.pop();
      for (let k = 0; k < 6; k++) {
        const j = L.nb[i * 6 + k];
        if (j >= 0 && !hang[j] && cells[j]) { hang[j] = 1; stack.push(j); }
      }
    }
    for (let i = 0; i < L.N; i++) if (cells[i] && !hang[i]) { dropped.push(i); cells[i] = 0; }
  }
  const left = st.left + 1 - popped.length - dropped.length;
  const mask = present(L, cells);
  let rng = st.rng, wait = st.wait ?? 0, cur = st.next, next;
  [rng, next, wait] = draw(rng, mask, wait);
  // a colour that left the board is not shot any more
  let reloaded = 0;
  if (left > 0 && !(mask & (1 << cur))) { reloaded = cur; [rng, cur, wait] = draw(rng, mask, wait); }
  if (left > 0 && !(mask & (1 << next))) [rng, next, wait] = draw(rng, mask, wait);
  const before = st.cells;
  return {
    state: { ...st, cells, rng, wait, cur, next, shots: st.shots + 1, left, top: left && L.def.mode !== 'rush' ? viewTop(lowestRow(L, cells)) : st.top },
    color, popped, dropped, before, reloaded,
  };
}

/** A shot at `deg` degrees: the path and what happened (see place). Null if it found nowhere to stick. */
export function shoot(L, st, deg) {
  const tr = trace(L, st, deg);
  if (tr.cell < 0) return null;
  return { ...place(L, st, tr.cell), path: tr.path, cell: tr.cell };
}

// ---- for the solver and the classifier ----

/** Angle step of the solver's sweep, in degrees. */
export const SWEEP_STEP = 0.5;

/**
 * Every cell a shot can reach, with an angle that reaches it (the middle of the widest run of angles that do).
 * Returns a Map cell -> degrees.
 */
export function landings(L, st) {
  const runs = new Map(); // cell -> [best start, best length, cur start, cur length, last index]
  const steps = Math.round((180 - 2 * MIN_ANGLE) / SWEEP_STEP);
  for (let k = 0; k <= steps; k++) {
    const cell = trace(L, st, MIN_ANGLE + k * SWEEP_STEP).cell;
    if (cell < 0) continue;
    let r = runs.get(cell);
    if (!r) { runs.set(cell, [k, 1, k, 1, k]); continue; }
    if (r[4] === k - 1) r[3]++; else { r[2] = k; r[3] = 1; }
    r[4] = k;
    if (r[3] > r[1]) { r[0] = r[2]; r[1] = r[3]; }
  }
  const out = new Map();
  for (const [cell, r] of runs) out.set(cell, MIN_ANGLE + (r[0] + (r[1] - 1) / 2) * SWEEP_STEP);
  return out;
}

/** Same-colour groups on the board: their sizes. */
export function groups(L, cells) {
  const seen = new Uint8Array(L.N), sizes = [];
  for (let i = 0; i < L.N; i++) {
    if (!cells[i] || seen[i]) continue;
    const color = cells[i], stack = [i];
    seen[i] = 1;
    let n = 0;
    while (stack.length) {
      const a = stack.pop();
      n++;
      for (let k = 0; k < 6; k++) {
        const j = L.nb[a * 6 + k];
        if (j >= 0 && !seen[j] && cells[j] === color) { seen[j] = 1; stack.push(j); }
      }
    }
    sizes.push(n);
  }
  return sizes;
}

/** A key for a whole state (board, colours, generator), for telling positions apart. */
export function stateKey(st) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  const c = st.cells;
  for (let i = 0; i < c.length; i++) {
    h1 = Math.imul(h1 ^ c[i], 16777619);
    h2 = Math.imul(h2 + c[i] * (i + 1), 2246822519) ^ (h2 >>> 13);
  }
  return `${h1 >>> 0}:${h2 >>> 0}:${st.cur}${st.next}:${st.rng}:${st.wait ?? 0}`;
}

/**
 * Stars count the bubbles left in the cannon when the board is clear: a fall clears many bubbles with one shot, so
 * cutting bubbles off is what saves them. A win earns 1 star, at least `two` bubbles left 2, at least `three` left 3.
 * The limits come from par (the fewest shots the solver found) and the level's shots.
 */
export function starLimits(def) {
  const best = def.shots - def.par;
  return { three: Math.max(1, best - Math.max(1, Math.round(def.par * 0.15))), two: Math.max(1, best - Math.max(3, Math.round(def.par * 0.45))) };
}
export function starsFor(def, left) {
  const l = starLimits(def);
  return left >= l.three ? 3 : left >= l.two ? 2 : 1;
}
