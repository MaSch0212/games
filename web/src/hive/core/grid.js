// Hive's board geometry. Flat-topped hexagons in columns; odd columns sit half a cell lower ("odd-q"). A board is at
// most MAX_W × MAX_H positions; a position holds a cell or a gap.

export const MAX_W = 33;
export const MAX_H = 17;
/** The six directions in ring order, clockwise from the top. */
export const DIRS = ['n', 'ne', 'se', 's', 'sw', 'nw'];
/** Directions a line clue counts in: from the cell's top edge down, upper-left edge down-right, upper-right down-left. */
export const LINE_DIRS = ['s', 'se', 'sw'];

// [dx, dy] per direction, for even and odd columns
const EVEN = { n: [0, -1], ne: [1, -1], se: [1, 0], s: [0, 1], sw: [-1, 0], nw: [-1, -1] };
const ODD = { n: [0, -1], ne: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], nw: [-1, 0] };

/** The position one step from (x, y) in `dir`, or null off the board. */
export function step(w, h, x, y, dir) {
  const [dx, dy] = (x & 1 ? ODD : EVEN)[dir];
  const nx = x + dx, ny = y + dy;
  return nx < 0 || ny < 0 || nx >= w || ny >= h ? null : [nx, ny];
}

/** The six positions around (x, y) in DIRS order, null where off the board. */
export function ring(w, h, x, y) {
  return DIRS.map((d) => step(w, h, x, y, d));
}

const cube = (x, y) => { const q = x, r = y - ((x - (x & 1)) >> 1); return [q, r, -q - r]; };

/** The positions at distance 1 or 2 from (x, y) on the board (18 away from the border). */
export function within2(w, h, x, y) {
  const [a, b, c] = cube(x, y);
  const out = [];
  for (let nx = Math.max(0, x - 2); nx <= Math.min(w - 1, x + 2); nx++) {
    for (let ny = Math.max(0, y - 3); ny <= Math.min(h - 1, y + 3); ny++) {
      const [p, q, r] = cube(nx, ny);
      const d = Math.max(Math.abs(p - a), Math.abs(q - b), Math.abs(r - c));
      if (d >= 1 && d <= 2) out.push([nx, ny]);
    }
  }
  return out;
}

/** The positions from (x, y), included, to the board's end along `dir`. */
export function lineFrom(w, h, x, y, dir) {
  const out = [];
  for (let p = [x, y]; p; p = step(w, h, p[0], p[1], dir)) out.push(p);
  return out;
}
