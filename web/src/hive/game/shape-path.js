// Drawing and picking any cell's outline (core/tilings: a geometry's outline, corners clockwise from the top-left,
// relative to the cell's centre, in board units where a hexagon's radius is 1).

/** @typedef {[number, number]} Pt */

/** Traces an outline scaled by k around (x, y). */
export function shapePath(g, points, x, y, k) {
  g.beginPath();
  points.forEach(([px, py], i) => (i ? g.lineTo(x + px * k, y + py * k) : g.moveTo(x + px * k, y + py * k)));
  g.closePath();
}

/** The run of corners along the edges facing down (their outward normal points down), left to right reversed. */
function chain(points, down) {
  const n = points.length, faces = (i) => { const dx = points[(i + 1) % n][0] - points[i][0]; return down ? dx < -1e-9 : dx > 1e-9; };
  let s = 0;
  while (!(faces(s) && !faces((s + n - 1) % n))) s++;
  const out = [points[s]];
  for (let i = s; faces(i % n); i++) out.push(points[(i + 1) % n]);
  return out;
}
/** The corners along the lower edges, clockwise (right to left). @param {Pt[]} points @returns {Pt[]} */
export const lowerChain = (points) => chain(points, true);
/** The corners along the upper edges, clockwise (left to right). @param {Pt[]} points @returns {Pt[]} */
export const upperChain = (points) => chain(points, false);

/** A standing cell seen from the front: its top and its side below it (rise: the side's height, after scaling). */
export function standPath(g, points, x, y, k, rise) {
  const low = lowerChain(points), n = points.length;
  const last = points.indexOf(low[low.length - 1]), first = points.indexOf(low[0]);
  g.beginPath();
  low.forEach(([px, py], i) => (i ? g.lineTo(x + px * k, y + py * k + rise) : g.moveTo(x + px * k, y + py * k + rise)));
  for (let i = last; ; i = (i + 1) % n) { g.lineTo(x + points[i][0] * k, y + points[i][1] * k); if (i === first) break; }
  g.closePath();
}

/**
 * The outline at size f of a hexagon's: a hexagon scaled about its middle; any other cell with its edges moved in (or
 * out) by as much as a hexagon's edges move, so the gaps between cells are alike everywhere.
 * @param {{ key: string, points: Pt[] }} o @returns {Pt[]}
 */
export function scaled(o, f) {
  if (o.key === 'hex') return o.points.map(([x, y]) => /** @type {Pt} */ ([x * f, y * f]));
  const d = ((1 - f) * Math.sqrt(3)) / 2, n = o.points.length;
  // each edge's line moved in by d; a corner where two moved lines meet
  const lines = o.points.map((a, i) => {
    const b = o.points[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / len, ny = -(b[0] - a[0]) / len;
    return { a: [a[0] - nx * d, a[1] - ny * d], u: [(b[0] - a[0]) / len, (b[1] - a[1]) / len] };
  });
  return lines.map((l, i) => {
    const p = lines[(i + n - 1) % n], den = p.u[0] * l.u[1] - p.u[1] * l.u[0];
    const t = ((l.a[0] - p.a[0]) * l.u[1] - (l.a[1] - p.a[1]) * l.u[0]) / den;
    return /** @type {Pt} */ ([p.a[0] + p.u[0] * t, p.a[1] + p.u[1] * t]);
  });
}

/** Whether (x, y) lies inside the outline placed at (cx, cy). */
function inside(points, cx, cy, x, y) {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i], [bx, by] = points[j];
    if ((ay + cy > y) !== (by + cy > y) && x < ((bx - ax) * (y - ay - cy)) / (by - ay) + ax + cx) hit = !hit;
  }
  return hit;
}

const buckets = new WeakMap();
/** The cell whose outline holds the point (board units), or -1. */
export function pickCell(board, x, y) {
  let b = buckets.get(board);
  if (!b) {
    // the cells' centres in a grid of buckets as wide as the widest cell, so a point's cell is in its bucket or one beside
    const cells = board.pos.map((_, c) => { const o = board.geo.outline(board, c), [cx, cy] = board.geo.centre(board, c); return { c, cx, cy, points: o.points, r: Math.max(...o.points.map(([px, py]) => Math.hypot(px, py))) }; });
    const size = Math.max(1, ...cells.map((v) => v.r)), grid = new Map();
    for (const v of cells) { const k = `${Math.floor(v.cx / size)},${Math.floor(v.cy / size)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(v); }
    b = { size, grid };
    buckets.set(board, b);
  }
  const gx = Math.floor(x / b.size), gy = Math.floor(y / b.size);
  for (let i = gx - 1; i <= gx + 1; i++) for (let j = gy - 1; j <= gy + 1; j++) for (const v of b.grid.get(`${i},${j}`) ?? []) if (inside(v.points, v.cx, v.cy, x, y)) return v.c;
  return -1;
}
