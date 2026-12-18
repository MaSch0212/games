// Bubbles Zen and Rush: a board without end. Plain JavaScript like the rest of core/.
//
// The board is the engine's (core/engine.js), `HEIGHT` rows tall. New rows come from above in segments: an even
// number of rows (so odd rows stay odd) whose bottom row is full (so everything below still hangs from the ceiling).
// A segment is put on top of the board and the rest moves down; that happens while the ceiling is still far above
// the screen, so the player never sees it. Each segment has a difficulty of its own, drawn at random (Rush only up to
// Hard), and a seeded generator draws them, so a run plays the same way from the same seed. A segment is composed like
// a level (compose.js) with the structure pass's budget only, and no solver: a few ms each (docs/bubbles-generator.md).
// Some hold a blast or a rainbow, now and then a big bomb; never stones (Zen would pile them up).
//
// Zen: no shot limit, no end; points as in the campaign (engine.js shotPoints), without the bonus for shots left.
// Rush: the board slides down by itself (state.top, the view's top row, goes down over time), faster and faster up to
// a top speed; a run ends when the lowest bubble comes LOSE_ROW rows below the top of the screen. The score is the
// time the run lasted.
import { cellChar, cellRow, charCell, COLORS, COLS, draw, initialState, loadLevel, lowestRow, present, rand, STONE, VIEW_ROWS, viewTop } from './engine.js';
import { compose } from './compose.js';
import { placeSpecials } from './specials.js';
import { budgetPass } from './structure.js';

/** Rows the board holds: the rows above the screen, the screen and some room. */
export const HEIGHT = 56;
/** New rows come when fewer than this are left above the screen. */
export const ABOVE = 8;
/** Rush: the run ends when the lowest bubble reaches this row of the screen (the cannon is at row VIEW_ROWS). */
export const LOSE_ROW = VIEW_ROWS - 1.8;
/** Rush: where the lowest bubble starts, in rows of the screen (as far from the cannon as Rush was made for; the rows
 * above it show what is coming). */
const RUSH_START = VIEW_ROWS - 11;
/** Rush speed in rows per second: from V0, up to VMAX after RAMP seconds. */
export const V0 = 0.08, VMAX = 0.45, RAMP = 300;
/** Rush: how much faster the clock runs while the player holds fast-forward (the time counts as played). */
export const FAST = 4;

/** How often each difficulty comes up in a segment. */
const WEIGHTS = { zen: [0.24, 0.3, 0.24, 0.13, 0.09], rush: [0.35, 0.4, 0.25] };

/** Points for a shot (see engine.js shotPoints): what popped and what fell. */
export const pointsFor = (shot) => shot.score.total;

/** Rush: how fast the board moves after `seconds`, in rows per second. */
export const speedAt = (seconds) => Math.min(VMAX, V0 + ((VMAX - V0) * seconds) / RAMP);
/** Rush: how far the board has moved after `seconds` (the integral of speedAt), in rows. */
export function travelAt(seconds) {
  const tMax = RAMP; // speedAt reaches VMAX at RAMP
  if (seconds <= tMax) return V0 * seconds + ((VMAX - V0) * seconds * seconds) / (2 * RAMP);
  return travelAt(tMax) + VMAX * (seconds - tMax);
}

/** The level of a mode: no rows of its own, no shot limit. */
export function arcadeLevel(mode, seed) {
  return loadLevel({ cols: COLS, rows: [], seed, height: HEIGHT, mode });
}

/**
 * Segments: heights (an even number of rows), the chance per tier that one holds a special bubble (a blast or a
 * rainbow, half each), and the chance of a big bomb with it.
 */
export const SEGMENT = { heights: [8, 10], special: [0, 0.15, 0.25, 0.3, 0.3], bomb: 0.04 };

/**
 * The rows of one segment of `tier` from `seed`: an even number, the bottom row full, everything hanging from the
 * segment's own top row (a segment's top row is a ceiling only until the next segment comes, so no anchors). Null when
 * this seed gives none (try the next).
 */
export function segmentRows(seed, tier, { specials = true, cfg = SEGMENT } = {}) {
  const u = (k) => rand(((seed * 2654435761) ^ Math.imul(k, 0x9e3779b9)) >>> 0)[1];
  const h = cfg.heights[Math.floor(u(1) * cfg.heights.length)];
  let rows = compose({ seed, tier, rows: h, force: { ceil: u(2) < 0.5 ? 'full' : 'gapped' } }).rows;
  rows = budgetPass(rows, tier);
  if (rows.length < h - 1) return null; // the bottom row would hang from nothing
  while (rows.length < h) rows.push('.'.repeat(rows.length & 1 ? COLS - 1 : COLS));
  const g = rows.map((r) => [...r]);
  const last = g[h - 1], above = g[h - 2];
  const odd = (h - 1) & 1;
  for (let c = 0; c < last.length; c++) {
    if (last[c] !== '.' && last[c] !== 'S') continue;
    const near = [last[c - 1], above[c - 1 + odd], above[c + odd], last[c + 1]].find((x) => x && /[1-6]/.test(x));
    last[c] = near ?? String(1 + Math.floor(u(20 + c) * COLORS));
  }
  let out = g.map((r) => r.join('').replace(/S/g, '.'));
  // everything must hang from row 0 (stones went: what hung only from a stone is cut off)
  const L = loadLevel({ cols: COLS, rows: out, seed, shots: 1 });
  const cells = initialState(L).cells, hang = new Uint8Array(L.N), stack = [];
  for (let c = 0; c < L.W; c++) if (cells[c]) { hang[c] = 1; stack.push(c); }
  while (stack.length) { const i = stack.pop(); for (let k = 0; k < 6; k++) { const j = L.nb[i * 6 + k]; if (j >= 0 && cells[j] && !hang[j]) { hang[j] = 1; stack.push(j); } } }
  for (let c = 0; c < L.rowW(h - 1); c++) if (!hang[(h - 1) * L.W + c]) return null;
  out = out.map((row, r) => [...row].map((ch, c) => (ch !== '.' && !hang[r * L.W + c] ? '.' : ch)).join(''));
  if (specials && u(3) < cfg.special[tier - 1]) {
    const want = u(4) < 0.5 ? { blast: 1 } : { wild: 1 };
    if (u(5) < cfg.bomb) want.bomb = 1;
    out = placeSpecials(out, seed, want, { tier: 1 }).rows; // tier 1: no greedy check (no state to check against)
    while (out.length < h) out.push('.'.repeat(out.length & 1 ? COLS - 1 : COLS));
  }
  return out;
}

/** A segment: [rows (strings, top first), the next generator state, its tier]. */
export function segment(rng, mode) {
  const weights = WEIGHTS[mode];
  let [s, u] = rand(rng);
  let tier = weights.length;
  for (let t = 0; t < weights.length; t++) { u -= weights[t]; if (u < 0) { tier = t + 1; break; } }
  for (;;) {
    let x;
    [s, x] = rand(s);
    const rows = segmentRows(Math.floor(x * 2 ** 31), tier);
    if (rows) return [rows, s, tier];
  }
}

/** Puts `rows` (an even number) on top of the board: everything else moves down. */
export function prepend(L, st, rows) {
  const k = rows.length;
  const cells = new Uint8Array(L.N);
  cells.set(st.cells.subarray(0, L.N - k * L.W), k * L.W);
  let added = 0;
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length && c < L.rowW(r); c++) {
      const v = charCell(row[c]); // colours and special bubbles alike
      if (v) { cells[r * L.W + c] = v; if (v !== STONE) added++; }
    }
  });
  return { ...st, cells, left: st.left + added, top: st.top + k };
}

/** The cannon's colours, drawn again where they are not on the board (or empty). */
function recolour(st, L) {
  const mask = present(L, st.cells);
  let { rng, cur, next } = st, wait = st.wait ?? 0;
  if (!cur || !(mask & (1 << cur))) [rng, cur, wait] = draw(rng, mask, wait);
  if (!next || !(mask & (1 << next))) [rng, next, wait] = draw(rng, mask, wait);
  return { ...st, rng, wait, cur, next };
}

/**
 * Adds segments while fewer than ABOVE rows are left above the screen. Returns the new state and how many rows the
 * board moved down (0: nothing added), for the view to follow.
 */
export function grow(L, st) {
  const rush = L.def.mode === 'rush';
  let s = st, moved = 0;
  for (;;) {
    const low = lowestRow(L, s.cells);
    // Zen: the view keeps the lowest bubble at its row; Rush: the view is where the clock put it
    const top = rush ? s.top : low < 0 ? 0 : viewTop(low);
    if (low >= 0 && top >= ABOVE) break;
    const [rows, seg, tier] = segment(s.seg, L.def.mode);
    s = prepend(L, { ...s, seg }, rows);
    if (!rush) s.top = viewTop(lowestRow(L, s.cells));
    // Rush, board cleared: the new rows start near the top of the screen, as at the start of a run
    else if (low < 0) s.top = lowestRow(L, s.cells) - RUSH_START;
    s.tier = tier;
    moved += rows.length;
  }
  if (!rush) s = { ...s, top: viewTop(lowestRow(L, s.cells)) };
  return { state: recolour(s, L), moved };
}

/** A new board: the colours and the segments come from `seed`. */
export function newBoard(L, seed) {
  const st0 = { cells: new Uint8Array(L.N), rng: seed >>> 0, wait: 0, seg: (seed * 2654435761) >>> 0, cur: 0, next: 0, shots: 0, left: 0, top: 0, points: 0, tier: 1 };
  if (L.def.mode !== 'rush') return grow(L, st0).state;
  // Rush: the board counts as cleared, so the first rows start near the top of the screen
  return grow(L, st0).state;
}

/** Rush: how far the lowest bubble is down the screen, in rows (the run ends at LOSE_ROW). */
export function depth(L, st) {
  const low = lowestRow(L, st.cells);
  return low < 0 ? 0 : low - st.top;
}
export const rushLost = (L, st) => depth(L, st) >= LOSE_ROW;

/** The rows that hold bubbles, from the board's ceiling: for saving a Zen board. */
export function boardRows(L, st) {
  const low = lowestRow(L, st.cells);
  const out = [];
  for (let r = 0; r <= low; r++) {
    let row = '';
    for (let c = 0; c < L.rowW(r); c++) row += cellChar(st.cells[r * L.W + c]);
    out.push(row);
  }
  return out;
}

/** A Zen board saved with boardRows and its other fields. */
export function restoreBoard(L, saved) {
  const cells = new Uint8Array(L.N);
  let left = 0;
  saved.rows.forEach((row, r) => {
    for (let c = 0; c < row.length && c < L.rowW(r); c++) {
      const v = charCell(row[c]);
      if (v) { cells[r * L.W + c] = v; if (v !== STONE) left++; }
    }
  });
  const st = { cells, rng: saved.rng >>> 0, wait: (saved.wait ?? 0) >>> 0, seg: saved.seg >>> 0, cur: saved.cur, next: saved.next, shots: saved.shots | 0, left, top: 0, points: saved.points | 0, tier: saved.tier | 0 };
  return grow(L, { ...st, top: viewTop(Math.max(0, lowestRow(L, cells))) }).state;
}

export { cellRow };
