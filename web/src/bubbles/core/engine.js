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
// Special bubbles (docs/bubbles-feature-ideas.md, ideas 1 to 4) are cell values beside the colours: a stone never pops
// and matches nothing (only a fall removes it); a blast goes off when a shot lands next to it (not when a group next to
// it pops) or another blast reaches it, popping the six cells around it; a wild bubble counts as the colour of the shot that reaches it; a row breaker is
// a coloured bubble that pops its whole row when it pops. Effects only touch rows on screen (the hidden rows stay as
// they are). Later specials (ideas 7, 8, 24, 25): a cloud holds what hangs from it like the ceiling, pops when a
// shot lands next to it and goes by itself when nothing is left beside it; a turning line breaker is colourless, goes
// off like a blast and pops its line from wall to wall, turning to the next of the grid's three directions after every
// shot; a countdown is colourless, pops when a shot lands next to it and turns to stone when its number runs out (it
// counts the shots made while it is on screen); a chameleon is a coloured
// bubble that swaps between two colours after every shot. All of them are cell values: the number, the colours and
// the direction change with the shots, so no new state is needed (undo and the solver's duplicate check stay exact). Pegs (flat pieces of wall between the bubbles and the cannon) belong to the
// screen, not to the level's rows: they do not scroll (idea 5).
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
/**
 * A shot touches a bubble when their centres come closer than this: well under a bubble's width, so shots are lenient
 * and fit through a one-bubble gap (a casual game; it was 0.84).
 */
export const HIT = 0.6;
/** The flattest angle the cannon shoots at (degrees from the horizontal). */
export const MIN_ANGLE = 9;
export const COLORS = 6;

const HIT2 = HIT * HIT;

// ---- cell values ----
/** A stone: never pops, matches no colour, falls when cut off. */
export const STONE = 7;
/** A blast bubble: goes off when a shot lands next to it or an explosion reaches it, popping the six cells around it. */
export const BLAST = 8;
/**
 * A wild (rainbow) bubble: counts as every colour. It pops with a group of the shot's colour, and then every colour
 * group of two or more that touches it pops with it.
 */
export const WILD = 9;
/**
 * A big bomb: goes off like a blast bubble, but pops every bubble within BOMB_R of it (not stones). A bomb that is cut
 * off does not fall: it flies to the nearest free cell where it hangs again (or goes, when nothing is left to hang on).
 */
export const BOMB = 10;
export const BOMB_R = 3.05;
/** A cloud: colourless, never falls, holds what hangs from it like the ceiling; pops when a shot lands next to it. */
export const CLOUD = 11;
/**
 * A turning line breaker is TURN + d, d its line now: 0 across, 1 rising to the right (/), 2 falling to the right (\).
 * Colourless; goes off like a blast and pops every bubble on its line; turns to the next line after every shot.
 */
export const TURN = 12;
/** A row breaker of colour c is ROW + c: a coloured bubble that pops its whole row when it pops. */
export const ROW = 16;
/**
 * A countdown with n shots to go (1..COUNT_MAX) is COUNT + n - 1: colourless, pops when a shot lands next to it (like a
 * cloud), turns to stone at 0.
 */
export const COUNT = 32;
export const COUNT_MAX = 9;
/** A chameleon of colour c that turns d after the next shot (and back after the one after) is CHAM + (c - 1) * 6 + d - 1. */
export const CHAM = 96;
export const countdown = (n) => COUNT + n - 1;
export const chameleon = (c, d) => CHAM + (c - 1) * 6 + d - 1;
export const isBreaker = (v) => v > ROW && v <= ROW + COLORS;
export const isTurn = (v) => v >= TURN && v < TURN + 3;
export const isCount = (v) => v >= COUNT && v < COUNT + COUNT_MAX;
export const isCham = (v) => v >= CHAM && v < CHAM + 36;
/** A countdown's shots to go. */
export const countOf = (v) => v - COUNT + 1;
/** A chameleon's other colour (the one it turns next). */
export const chamNext = (v) => ((v - CHAM) % 6) + 1;
const COLOR = new Uint8Array(256);
for (let c = 1; c <= COLORS; c++) {
  COLOR[c] = c; COLOR[ROW + c] = c;
  for (let d = 1; d <= COLORS; d++) if (d !== c) COLOR[chameleon(c, d)] = c;
}
/** The colour of a cell value (0 for none: empty, stone, blast, wild, bomb, cloud, turning breaker, countdown). */
export const colorOf = (v) => COLOR[v];
/**
 * The letter of a cell value in a level's rows ('.' empty, '1'..'6', S stone, B blast, W wild, X bomb, C cloud, a..f
 * row breakers, H R L turning breakers (across, /, \); countdowns and chameleons are letters from U+00C0 on).
 */
export function cellChar(v) {
  if (!v) return '.';
  if (v <= COLORS) return String(v);
  if (v === STONE) return 'S';
  if (v === BLAST) return 'B';
  if (v === WILD) return 'W';
  if (v === BOMB) return 'X';
  if (v === CLOUD) return 'C';
  if (isTurn(v)) return 'HRL'[v - TURN];
  if (v >= COUNT) return String.fromCharCode(0xc0 + v - COUNT);
  return String.fromCharCode(96 + v - ROW);
}
/** The cell value of a letter in a level's rows (see cellChar; 0 for '.' and anything unknown). */
export function charCell(ch) {
  if (ch >= '1' && ch <= '6') return ch.charCodeAt(0) - 48;
  if (ch === 'S') return STONE;
  if (ch === 'B') return BLAST;
  if (ch === 'W') return WILD;
  if (ch === 'X') return BOMB;
  if (ch === 'C') return CLOUD;
  if (ch === 'H' || ch === 'R' || ch === 'L') return TURN + 'HRL'.indexOf(ch);
  if (ch >= 'a' && ch <= 'f') return ROW + ch.charCodeAt(0) - 96;
  const v = ch.charCodeAt(0) - 0xc0 + COUNT;
  return isCount(v) || (isCham(v) && COLOR[v]) ? v : 0;
}
/**
 * The features a level uses (for its tutorial cards): stone, blast, breaker, wild, bomb, pegs, cloud, turn,
 * countdown, chameleon.
 */
export function featuresOf(def) {
  const all = def.rows.join(''), out = [];
  if (all.includes('S')) out.push('stone');
  if (all.includes('B')) out.push('blast');
  if (/[a-f]/.test(all)) out.push('breaker');
  if (all.includes('W')) out.push('wild');
  if (all.includes('X')) out.push('bomb');
  if (def.pegs?.length) out.push('pegs');
  if (all.includes('C')) out.push('cloud');
  if (/[HRL]/.test(all)) out.push('turn');
  if (/[\u00c0-\u00c8]/.test(all)) out.push('countdown');
  if (/[\u0100-\u0123]/.test(all)) out.push('chameleon');
  return out;
}

/**
 * The cells on the line of a turning breaker at `i` pointing `d` (see TURN), from wall to wall, without the rows above
 * `minRow`.
 */
export function lineCells(L, i, d, minRow = 0) {
  if (d === 0) { const r = cellRow(L, i), out = []; for (let c = 0; c < L.rowW(r); c++) out.push(r * L.W + c); return out; }
  // '/': up and to the right, down and to the left; '\\': up-left, down-right (neighbour slots of loadLevel's list)
  const dirs = d === 1 ? [3, 4] : [2, 5];
  const out = [i];
  for (const k of dirs) for (let j = L.nb[i * 6 + k]; j >= 0 && cellRow(L, j) >= minRow; j = L.nb[j * 6 + k]) out.push(j);
  return out;
}

/** How thick a peg's bar is drawn (half of it). */
export const PEG_BAR = 0.12;
/** A shot bounces off a peg when its centre comes this close to the peg's middle line: a bubble's radius and the bar. */
export const PEG_R = 0.5 + PEG_BAR;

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
 * A level: `def.rows` are strings, one per row from the ceiling down, '.' empty, '1'..'6' a colour and the letters of
 * cellChar for special bubbles (odd rows one shorter); `def.seed` starts the colour generator; `def.shots` is the number of shots (none: no limit).
 * `def.height`: the rows the board holds, when it is not a level of fixed size (Zen and Rush, core/arcade.js);
 * `def.mode` 'rush': the view does not follow the lowest bubble (the board slides on its own).
 * `def.pegs`: flat pegs, [x1, y1, x2, y2] each, y counted from the top of the screen (they do not scroll).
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
      // slot k is a direction (left, right, up-left, up-right, down-left, down-right), -1 where there is no cell;
      // the users loop over all six and skip -1
      list.forEach(([rr, cc], k) => { if (rr >= 0 && rr < H && cc >= 0 && cc < rowW(rr)) nb[i * 6 + k] = rr * W + cc; });
    }
  }
  // the colours of the level: shot when no colour is left on the board but bubbles are (stones, blasts, wild ones)
  let palette = 0;
  for (const row of def.rows) for (const ch of row) { const c = colorOf(charCell(ch)); if (c) palette |= 1 << c; }
  // view, low: the rows of the screen and the row the lowest bubble is kept at (smaller only for the tutorial's scenes)
  const L = { def, W, H, N, nb, valid, rowW, palette, pegs: def.pegs ?? [], view: def.view ?? VIEW_ROWS, low: def.low ?? LOW_ROW };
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
  for (let i = 0; i < L.N; i++) { const c = colorOf(cells[i]); if (c) m |= 1 << c; }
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

/** The colours the cannon draws from: those on the board, or the level's own when only colourless bubbles are left. */
export function shotMask(L, cells) {
  const m = present(L, cells);
  if (m) return m;
  for (let i = 0; i < L.N; i++) if (cells[i]) return L.palette;
  return 0;
}

export function lowestRow(L, cells) {
  for (let i = L.N - 1; i >= 0; i--) if (cells[i]) return cellRow(L, i);
  return -1;
}

/** The view's top row for a board whose lowest bubble is in row `low`. */
export const viewTop = (low, lowRow = LOW_ROW) => Math.max(0, low - lowRow);

/**
 * The state: cells (colour per cell, 0 empty), rng, cur and next (the colours in the cannon), shots (made so far),
 * left (bubbles on the board), top (the view's top row).
 */
export function initialState(L) {
  const cells = new Uint8Array(L.N);
  L.def.rows.forEach((row, r) => {
    for (let c = 0; c < row.length && c < L.rowW(r); c++) {
      const v = charCell(row[c]);
      if (v) cells[r * L.W + c] = v;
    }
  });
  const left = countLeft(L, cells);
  const mask = shotMask(L, cells);
  let rng = (L.def.seed ?? 1) >>> 0, wait = 0, cur, next;
  [rng, cur, wait] = draw(rng, mask, wait);
  [rng, next, wait] = draw(rng, mask, wait);
  return { cells, rng, wait, cur, next, shots: 0, left, score: 0, top: viewTop(lowestRow(L, cells), L.low) };
}

/** The bubbles still to clear: every bubble but stones and clouds, which need not go (a level is won without them). */
function countLeft(L, cells) {
  let n = 0;
  for (let i = 0; i < L.N; i++) if (cells[i] && cells[i] !== STONE && cells[i] !== CLOUD) n++;
  return n;
}
export const mustClear = (v) => v && v !== STONE && v !== CLOUD;

// ---- points ----
// Points reward what the game is about: few shots, dropping rather than popping, and much at once. A popped bubble
// scores 10, more in a big group (+5 for each beyond the third, up to 50); a dropped bubble scores 30, and each further
// one of the same shot 15 more (up to 200), so a big drop is worth far more than many small ones. Every shot not used
// when the board is clear scores SHOT_BONUS.
export const SHOT_BONUS = 500;
export const popPoints = (k) => Math.min(50, 10 + 5 * Math.max(0, k - 2));
export const dropPoints = (k) => Math.min(200, 30 + 15 * k);
/** The points of one shot's bubbles: popped ones in pop order, then dropped ones (the shot itself when it falls: 0). */
export function shotPoints(shot) {
  const pop = shot.popped.map((_, k) => popPoints(k));
  let n = 0;
  const drop = shot.dropped.map((i) => (i === shot.cell ? 0 : dropPoints(n++)));
  return { pop, drop, total: pop.reduce((a, b) => a + b, 0) + drop.reduce((a, b) => a + b, 0) };
}
/** The score of a won game: its points and the bonus for the shots not used. */
export const finalScore = (L, st) => st.score + Math.max(0, shotsLeft(L, st)) * SHOT_BONUS;

export const swapped = (st) => ({ ...st, cur: st.next, next: st.cur });
export const isWon = (st) => st.left === 0;
export const shotsLeft = (L, st) => (L.def.shots ?? Infinity) - st.shots;
export const isLost = (L, st) => st.left > 0 && shotsLeft(L, st) <= 0;

/** Where the cannon is, in level coordinates, for the view's top row `top`. */
export const cannonX = (L) => L.W / 2;
export const cannonY = (top, view = VIEW_ROWS) => (top + view) * RH;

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
  let px = cannonX(L), py = cannonY(st.top, L.view);
  /** @type {{ x: number, y: number, peg?: boolean }[]} the corners; `peg`: bounced off a peg */
  const path = [{ x: px, y: py }];
  const f = frontier(L, st.cells), xy = f.xy, n = f.ids.length;
  const lo = 0.5, hi = L.W - 0.5, top = Math.max(0, st.top) * RH, bottom = py + 0.5;
  for (let bounce = 0; bounce < 64; bounce++) {
    let t = Infinity, kind = 0, hit = -1, nx = 0, ny = 0;
    if (dx < -1e-12) { const tw = (lo - px) / dx; if (tw < t) { t = tw; kind = 1; } }
    else if (dx > 1e-12) { const tw = (hi - px) / dx; if (tw < t) { t = tw; kind = 1; } }
    if (dy > 1e-12) { const tl = (bottom - py) / dy; if (tl < t) { t = tl; kind = 5; } } // back below the cannon: lost
    const ceil = top; // the ceiling, or the top of the screen below it
    const tc = dy < -1e-12 ? (ceil - py) / dy : Infinity;
    if (tc < t) { t = tc; kind = 2; }
    // pegs: a segment the shot's centre may not come within PEG_R of (a flat side or a round end)
    for (const [x1, y1s, x2, y2s] of L.pegs) {
      const y1 = top + y1s, y2 = top + y2s, ex = x2 - x1, ey = y2 - y1, len = Math.hypot(ex, ey);
      const ux = ex / len, uy = ey / len, vx = -uy, vy = ux; // along and across
      for (const side of [1, -1]) { // the two flat sides
        const ox = x1 + vx * PEG_R * side, oy = y1 + vy * PEG_R * side;
        const den = dx * vx * side + dy * vy * side;
        if (den >= -1e-12) continue; // not coming at this side
        const tt = ((ox - px) * vx * side + (oy - py) * vy * side) / den;
        if (tt < -1e-9 || tt >= t) continue;
        const along = (px + dx * tt - x1) * ux + (py + dy * tt - y1) * uy;
        if (along < 0 || along > len) continue;
        t = tt; kind = 4; nx = vx * side; ny = vy * side;
      }
      for (const [cx, cy] of [[x1, y1], [x2, y2]]) { // the round ends
        const fx = px - cx, fy = py - cy, b = fx * dx + fy * dy;
        if (b > 0) continue;
        const disc = b * b - (fx * fx + fy * fy - PEG_R * PEG_R);
        if (disc < 0) continue;
        const tt = -b - Math.sqrt(disc);
        if (tt < -1e-9 || tt >= t) continue;
        t = tt; kind = 4; nx = (px + dx * tt - cx) / PEG_R; ny = (py + dy * tt - cy) / PEG_R;
      }
    }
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
    if (kind === 4) { path[path.length - 1].peg = true; const d = dx * nx + dy * ny; dx -= 2 * d * nx; dy -= 2 * d * ny; continue; }
    if (kind === 5) return { path, cell: -1, blocked: true };
    if (kind === 2 && st.top > 0) {
      const cell = snapTop(L, st.cells, px, st.top);
      return cell >= 0 && attachable(L, st.cells, cell) ? { path, cell } : { path, cell: -1, blocked: true };
    }
    return { path, cell: snap(L, st.cells, px, py, kind === 3 ? hit : -1) };
  }
  return { path, cell: -1, blocked: true }; // bounced about for ever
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
  const popped = [], dropped = [], blasts = [], rows = [], bombs = [], combos = [], moved = [], lines = [];
  const minRow = L.def.mode === 'rush' ? 0 : Math.max(0, st.top); // effects only reach the rows on screen
  const gone = new Uint8Array(L.N);
  const queue = []; // blasts and row breakers set off, still to go off
  const pop = (i) => {
    if (gone[i] || !cells[i] || cells[i] === STONE) return;
    gone[i] = 1; popped.push(i);
    if (cells[i] === BLAST || cells[i] === BOMB || isBreaker(cells[i]) || isTurn(cells[i])) queue.push(i);
  };
  // the group of the new bubble: its colour, passing through wild bubbles (into its own colour only)
  const seen = new Uint8Array(L.N);
  const group = [cell];
  seen[cell] = 1;
  for (let q = 0; q < group.length; q++) {
    const i = group[q];
    for (let k = 0; k < 6; k++) {
      const j = L.nb[i * 6 + k];
      if (j >= 0 && !seen[j] && (colorOf(cells[j]) === color || cells[j] === WILD)) { seen[j] = 1; group.push(j); }
    }
  }
  if (group.length >= 3) {
    for (const i of group) pop(i);
    // a rainbow bubble in it takes every other colour group of two or more that touches it along
    for (const w of group) {
      if (cells[w] !== WILD) continue;
      for (let k = 0; k < 6; k++) {
        const j = L.nb[w * 6 + k], c = j >= 0 && !gone[j] ? colorOf(cells[j]) : 0;
        if (!c || c === color) continue;
        const g = [j], mark = new Uint8Array(L.N);
        mark[j] = 1;
        for (let q = 0; q < g.length; q++) for (let m = 0; m < 6; m++) {
          const n = L.nb[g[q] * 6 + m];
          if (n >= 0 && !mark[n] && !gone[n] && colorOf(cells[n]) === c) { mark[n] = 1; g.push(n); }
        }
        if (g.length >= 2) { combos.push(c); for (const i of g) pop(i); }
      }
    }
  }
  // only the shot sets off a blast, bomb or turning breaker and pops a cloud or countdown it lands next to (a group
  // popping beside one does not)
  for (let k = 0; k < 6; k++) {
    const j = L.nb[cell * 6 + k], v = j >= 0 ? cells[j] : 0;
    if ((v === BLAST || v === BOMB || v === CLOUD || isTurn(v) || isCount(v)) && cellRow(L, j) >= minRow) pop(j);
  }
  // blasts pop the six cells around them, row breakers their row; what they reach may go off in turn
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    if (cells[i] === BOMB) {
      bombs.push(i);
      const x = cellX(L, i), y = cellY(L, i), r0 = Math.max(minRow, cellRow(L, i) - 4);
      for (let r = r0; r <= cellRow(L, i) + 4 && r < L.H; r++) for (let c = 0; c < L.rowW(r); c++) {
        const j = r * L.W + c;
        if (Math.hypot(cellX(L, j) - x, cellY(L, j) - y) <= BOMB_R) pop(j);
      }
    } else if (cells[i] === BLAST) {
      blasts.push(i);
      for (let k = 0; k < 6; k++) { const j = L.nb[i * 6 + k]; if (j >= 0 && cellRow(L, j) >= minRow) pop(j); }
    } else if (isTurn(cells[i])) {
      lines.push([i, cells[i] - TURN]);
      for (const j of lineCells(L, i, cells[i] - TURN, minRow)) pop(j);
    } else {
      const r = cellRow(L, i);
      rows.push(r);
      for (let c = 0; c < L.rowW(r); c++) pop(r * L.W + c);
    }
  }
  if (popped.length) {
    for (const i of popped) cells[i] = 0;
    // what still hangs from the ceiling
    const hang = new Uint8Array(L.N), stack = [];
    for (let c = 0; c < L.W; c++) if (cells[c]) { hang[c] = 1; stack.push(c); }
    for (let i = L.W; i < L.N; i++) if (cells[i] === CLOUD) { hang[i] = 1; stack.push(i); } // clouds hold like the ceiling
    while (stack.length) {
      const i = stack.pop();
      for (let k = 0; k < 6; k++) {
        const j = L.nb[i * 6 + k];
        if (j >= 0 && !hang[j] && cells[j]) { hang[j] = 1; stack.push(j); }
      }
    }
    const loose = [];
    for (let i = 0; i < L.N; i++) if (cells[i] && !hang[i]) { if (cells[i] === BOMB) loose.push(i); else dropped.push(i); cells[i] = 0; }
    // a bomb cut off flies to the nearest free cell where it hangs again
    for (const i of loose) {
      const x = cellX(L, i), y = cellY(L, i);
      let best = -1, bd = Infinity;
      for (let j = 0; j < L.N; j++) {
        if (cells[j] || !L.valid[j] || cellRow(L, j) < minRow || !attachable(L, cells, j)) continue;
        const d = (cellX(L, j) - x) ** 2 + (cellY(L, j) - y) ** 2;
        if (d < bd) { bd = d; best = j; }
      }
      if (best >= 0 && countLeft(L, cells) > 0) { cells[best] = BOMB; moved.push([i, best]); }
      else dropped.push(i);
    }
    // a cloud with nothing left beside it goes too (it holds nothing any more)
    for (let i = 0; i < L.N; i++) {
      if (cells[i] !== CLOUD) continue;
      let alone = true;
      for (let k = 0; k < 6 && alone; k++) { const j = L.nb[i * 6 + k]; if (j >= 0 && cells[j]) alone = false; }
      if (alone) { cells[i] = 0; popped.push(i); }
    }
  }
  // after the shot: chameleons swap colours, turning breakers turn, countdowns on screen count down. One that reaches 0
  // turns to stone, and so does every bubble around it (turned: the cells that became stone, the countdowns first)
  const turned = [];
  for (let i = 0; i < L.N; i++) {
    const v = cells[i];
    if (v < TURN) continue;
    if (isTurn(v)) cells[i] = TURN + ((v - TURN + 1) % 3);
    else if (isCham(v)) cells[i] = chameleon(chamNext(v), COLOR[v]);
    else if (isCount(v) && cellRow(L, i) >= minRow) { const n = countOf(v) - 1; cells[i] = n ? countdown(n) : STONE; if (!n) turned.push(i); }
  }
  for (const i of turned.slice()) {
    for (let k = 0; k < 6; k++) {
      const j = L.nb[i * 6 + k];
      if (j >= 0 && cells[j] && cells[j] !== STONE) { cells[j] = STONE; turned.push(j); }
    }
  }
  const left = countLeft(L, cells);
  const mask = shotMask(L, cells);
  let rng = st.rng, wait = st.wait ?? 0, cur = st.next, next;
  [rng, next, wait] = draw(rng, mask, wait);
  // a colour that left the board is not shot any more
  let reloaded = 0;
  if (left > 0 && !(mask & (1 << cur))) { reloaded = cur; [rng, cur, wait] = draw(rng, mask, wait); }
  if (left > 0 && !(mask & (1 << next))) [rng, next, wait] = draw(rng, mask, wait);
  const before = st.cells;
  const pts = shotPoints({ popped, dropped, cell });
  return {
    score: pts,
    state: { ...st, cells, rng, wait, cur, next, shots: st.shots + 1, left, score: (st.score ?? 0) + pts.total, top: left && L.def.mode !== 'rush' ? viewTop(lowestRow(L, cells), L.low) : st.top },
    color, popped, dropped, before, reloaded, blasts, rows, bombs, combos, moved, lines, turned,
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
    if (!colorOf(cells[i]) || seen[i]) continue;
    const color = colorOf(cells[i]), stack = [i];
    seen[i] = 1;
    let n = 0;
    while (stack.length) {
      const a = stack.pop();
      n++;
      for (let k = 0; k < 6; k++) {
        const j = L.nb[a * 6 + k];
        if (j >= 0 && !seen[j] && (colorOf(cells[j]) === color || cells[j] === WILD)) { seen[j] = 1; stack.push(j); }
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
 * The best score known for a level: `def.points` when the level stores it (the generator's best of the solver and its
 * simulated players), else its solution's, replayed. The Optimal badge stays on shots (par).
 */
const bestScores = new WeakMap();
export function bestScore(def) {
  if (def.points) return def.points;
  let s = bestScores.get(def);
  if (s == null) {
    const L = loadLevel(def);
    let st = initialState(L);
    for (const m of def.solution ?? []) {
      if (m.swap) st = swapped(st);
      const r = shoot(L, st, m.deg);
      if (!r) break;
      st = r.state;
    }
    s = isWon(st) ? finalScore(L, st) : 0;
    bestScores.set(def, s);
  }
  return s;
}
const round = (v) => Math.max(10, Math.round(v / 10) * 10);
/**
 * The points for one, two and three stars: the level's own lines (`def.stars`: [one, two, three], set by the generator
 * from how a casual player scores on it; older levels have [two, three]), else 30 %, 50 % and 80 % of the best score
 * known. A cleared board below one star is a lost level.
 */
export function starLimits(def) {
  if (def.stars?.length === 3) return { one: def.stars[0], two: def.stars[1], three: def.stars[2] };
  if (def.stars) return { one: round(def.stars[0] * 0.5), two: def.stars[0], three: def.stars[1] };
  const best = bestScore(def);
  return { one: round(best * 0.3), two: round(best * 0.5), three: round(best * 0.8) };
}
/** Stars for a cleared board's final score: 0 below the one-star line (the level is lost). */
export function starsFor(def, score) {
  const l = starLimits(def);
  return score >= l.three ? 3 : score >= l.two ? 2 : score >= l.one ? 1 : 0;
}
