// The outline of a comb. A family gives the base shape (hexagon, lobes, ring, bean, flower, blob, columns, islands,
// hourglass, diamond, triangle, wild), drawn whole: as large as it fits on the board without the edge cutting it off, then
// centred, so a hexagon stays a hexagon and a bean keeps its dent. A little noise makes it its own; it may be symmetric
// (top to bottom, left to right on odd widths, or both). Nubs are pruned, small gaps filled, and holes for line clues
// punched well inside, apart from each other. `air` (0..1) bites bays into the rim and scatters gaps through it.
import { latticeOf } from './lattice.js';
import { shuffle } from './random.js';

export const STYLES = ['hexagon', 'lobes', 'ring', 'bean', 'flower', 'blob', 'columns', 'islands', 'hourglass', 'diamond', 'triangle', 'wild'];


/**
 * A mask (1 = cell) of w × h positions. opts: { style, fill (share of positions that are cells), holes, symmetry
 * ('none' | 'vertical' | 'horizontal' | 'both'), air (0..1, default 0), tiling ('hex' | 'oct' | 'blocks', default hex:
 * octagon boards in doubled coordinates, blocks on units) }.
 * @returns {Uint8Array}
 */
export function shape(rng, w, h, opts = {}) {
  const lat = latticeOf(opts.tiling ?? 'hex', w, h);
  const style = opts.style ?? STYLES[Math.floor(rng() * STYLES.length)];
  let symmetry = opts.symmetry ?? lat.pickSymmetry(rng);
  // a bean mirrored top to bottom would have a dent on both sides
  if (style === 'bean' && !opts.symmetry) symmetry = symmetry === 'both' ? 'horizontal' : symmetry === 'vertical' ? 'none' : symmetry;
  // a wild comb is random through and through: a mirror would make it a bow tie
  if (style === 'wild' && !opts.symmetry) symmetry = 'none';
  // air's bays and thinner shapes count fully from about 15 × 10 up, less below: a small board has little room to spare
  // (its gaps count fully: they are what makes a small comb more than a blot)
  const air = (opts.air ?? 0) * Math.min(1, Math.sqrt(lat.size / 150)), gapAir = opts.air ?? 0;
  const { cx, cy, rx, ry } = lat.extent;
  // proportions: shapes of their own (hexagon, bean, diamond) keep them; the others stretch towards the board's
  // (columns and islands all the way, so they spread over it; flowers and triangles half way: their points reach the
  // board's top and bottom first, so unstretched they would leave its sides empty)
  const wide = Math.max(1, rx / ry);
  const half = 0.4 + rng() * 0.3;
  const stretch = { lobes: rng(), blob: rng(), hourglass: rng(), ring: Math.min(1, 0.4 / Math.max(0.01, wide - 1)) * rng(), columns: 1, islands: 1, wild: 1, flower: half, triangle: half }[style] ?? 0;
  const ax = 1 + stretch * (wide - 1);
  const base = family(rng, style, air, lat.size);
  // as large as the outline fits on the board (the edge cuts none of it off), a little smaller now and then
  const unit = style === 'wild' ? ry * 0.98 : fit(base, lat, cx, cy, ax) * (0.9 + rng() * 0.1);
  const field = new Float64Array(w * h);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    if (!lat.onLattice(x, y)) { field[y * w + x] = -Infinity; continue; }
    const [X, Y] = lat.centre(x, y);
    field[y * w + x] = base((X - cx) / (unit * ax), (Y - cy) / unit) + rng() * 0.06;
  }
  symmetrise(field, lat, symmetry, (a, b) => (a + b) / 2);
  // the family's own outline (its field above 0), or a share of the board when opts.fill asks for one
  const sorted = Array.from(field).filter((v) => v > -Infinity).sort((a, b) => b - a);
  // (wild combs: a share of the board, 42-55 %, is land, 50-62 % on small boards: noise has no outline of its own)
  const share = opts.fill ?? (style === 'wild' ? (lat.size < 150 ? 0.5 : 0.42) + rng() * 0.13 : 0);
  const cut = share ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] : 0;
  // every piece of a fair size stays (islands are pieces; lakes, bays and gaps may cut a comb apart), scraps go
  const keep = Math.max(12, Math.round(lat.size * 0.04));
  let mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = field[i] > cut ? 1 : 0;
  mask = largest(mask, lat, keep);
  prune(mask, lat);
  fillGaps(mask, lat);
  mask = largest(mask, lat, keep);
  // bays bitten into the rim (round combs get one even without air: their outline is plain), then gaps inside; shapes
  // known by their corners and points (hexagon, lobes, bean, flower, hourglass, diamond, triangle) get no bays: a bay takes a
  // corner off and the shape turns into a blob; their air is all in gaps
  const round = style === 'blob';
  const crisp = ['hexagon', 'lobes', 'bean', 'flower', 'hourglass', 'diamond', 'triangle'].includes(style);
  const bays = crisp ? 0 : Math.round(air * 3) + (round && rng() < 0.6 ? 1 : 0);
  for (let k = 0; k < bays; k++) bite(rng, mask, lat, keep);
  prune(mask, lat);
  mask = largest(mask, lat, keep);
  // now and then a rift cuts the comb in two (more often with more air), then gaps, then holes for line clues; a thin
  // comb that pruning and scraps would then shred by more than 15 % (gaps with their mirror images leave thin necks)
  // tries again with half the air, then with none
  const solid = mask;
  const finish = (a) => {
    const m = solid.slice();
    if (rng() < 0.3 * a) for (let t = 0; t < 6 && !rift(rng, m, lat, keep); t++);
    if (a > 0.05) lace(rng, m, lat, a, symmetry);
    const size = m.reduce((a, b) => a + b, 0);
    const holes = [];
    for (let k = 0; k < (opts.holes ?? 0); k++) punch(rng, m, lat, holes, size);
    symmetrise(m, lat, symmetry, (a, b) => a & b);
    const pre = m.reduce((x, y) => x + y, 0);
    prune(m, lat);
    const out = largest(m, lat, keep);
    return { out, fine: out.reduce((x, y) => x + y, 0) >= pre * 0.85 };
  };
  for (const a of opts.lace === false ? [0] : [gapAir, gapAir / 2, 0]) {
    const { out, fine } = finish(a);
    mask = out;
    if (fine) break;
  }
  return centre(mask, lat, symmetry);
}

/** The largest unit (board units per field unit) at which no position just off the board lies inside the outline. */
function fit(f, lat, cx, cy, ax) {
  const { w, h } = lat, off = [];
  for (let x = -1; x <= w; x++) for (let y = -1; y <= h; y++) if ((x < 0 || y < 0 || x >= w || y >= h) && lat.onLattice(x, y)) { const [X, Y] = lat.centre(x, y); off.push([X - cx, Y - cy]); }
  let lo = 0.5, hi = 40;
  for (let k = 0; k < 24; k++) {
    const mid = (lo + hi) / 2;
    if (off.every(([X, Y]) => f(X / (mid * ax), Y / mid) <= 0)) lo = mid; else hi = mid;
  }
  return lo;
}

/** The comb moved to the middle of the board (by steps that keep the lattice: on hexagons whole pairs of columns). */
function centre(mask, lat, symmetry) {
  const { w, h } = lat;
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let i = 0; i < w * h; i++) if (mask[i]) { const x = i % w, y = Math.floor(i / w); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return mask;
  const [dx, dy] = lat.shift(x0, x1, y0, y1, symmetry);
  if (!dx && !dy) return mask;
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (mask[i]) out[(Math.floor(i / w) + dy) * w + (i % w) + dx] = 1;
  return out;
}

/** The base field of a family over normalised coordinates (the board is about -1..1 both ways). */
function family(rng, style, air = 0, area = 400) {
  const ang = rng() * Math.PI * 2;
  switch (style) {
    case 'hexagon': return (u, v) => 1 - Math.max(Math.abs(v), 0.5 * Math.abs(v) + 0.866 * Math.abs(u));
    case 'lobes': {
      // a clover: three or four round lobes around a solid middle, a notch between each two
      const k = 3 + Math.floor(rng() * 2), r = 0.6, s = r * Math.sin(Math.PI / k) * (1.0 + rng() * 0.08);
      const c = Array.from({ length: k }, (_, i) => { const a = ang + (i * 2 * Math.PI) / k; return [Math.cos(a) * r, Math.sin(a) * r]; });
      return (u, v) => Math.max(1 - Math.hypot(u, v) / (r * 0.55), ...c.map(([a, b]) => 1 - Math.hypot(u - a, v - b) / s));
    }
    case 'ring': return (u, v) => 1 - Math.abs(Math.hypot(u, v) - 0.62) / (0.3 - 0.07 * air);
    case 'bean': {
      // a lying oval with a round dent in its top or bottom side
      const s = rng() < 0.5 ? 1 : -1;
      return (u, v) => Math.min(1 - Math.hypot(u, v / 0.62), (Math.hypot(u, v - s * 0.66) - 0.46) / 0.46);
    }
    case 'flower': {
      const petals = 4 + Math.floor(rng() * 3);
      return (u, v) => 1 - Math.hypot(u, v) * (1 - 0.4 * Math.cos(petals * Math.atan2(v, u) + ang));
    }
    case 'columns': {
      // two to four upright bands with gaps between them, joined by a bar across (top, middle or bottom)
      const k = 2 + Math.floor(rng() * 3), period = 2 / k, half = period * (0.3 - 0.05 * air);
      const bar = [-0.62, 0, 0.62][Math.floor(rng() * 3)], reach = 1 - period / 2;
      return (u, v) => {
        let band = -1;
        for (let i = 0; i < k; i++) band = Math.max(band, (half - Math.abs(u + 1 - period * (i + 0.5))) / half);
        const across = Math.min((0.2 - Math.abs(v - bar)) / 0.2, (reach - Math.abs(u)) / half);
        return Math.min(1 - Math.abs(v), Math.max(band, across));
      };
    }
    case 'wild': {
      // terrain as games make their worlds: smooth noise at a few scales added up (coasts and bays of its own), falling
      // off towards the edge so it stays an island on the board, and a second, zoomed-out noise for lakes: where it dips,
      // water, a few big lakes that may cut the comb apart (coarser on small boards, where fine noise is scraps)
      const coarse = 0.6 + 0.4 * Math.min(1, Math.sqrt(area / 400));
      const noise = fractal(rng, (0.9 + rng() * 0.5) * coarse * 1.6, 4), lakes = fractal(rng, (1.1 + rng() * 0.6) * coarse, 2);
      // (no lakes on a small board: as with islands, the pieces would be scraps)
      const wet = area < 150 ? 9 : 0.12 + rng() * 0.12;
      return (u, v) => {
        const d = Math.hypot(u, v * 1.1);
        const land = 1.4 * noise(u, v) + 0.8 - d - 2 * Math.max(0, Math.max(Math.abs(u), Math.abs(v)) - 0.85);
        return Math.min(land, 3 * (lakes(u, v) + wet));
      };
    }
    case 'islands': {
      // three or four round islands, apart
      const k = 3 + Math.floor(rng() * 2), r = 0.76;
      const c = Array.from({ length: k }, (_, i) => { const a = ang + (i * 2 * Math.PI) / k + (rng() - 0.5) * 0.5; return [Math.cos(a) * r, Math.sin(a) * r, (0.39 + rng() * 0.05) * (k === 3 ? 1.12 : 1)]; });
      return (u, v) => { let f = -1; for (const [a, b, s] of c) f = Math.max(f, 1 - Math.hypot(u - a, v - b) / s); return f; };
    }
    case 'hourglass': {
      // wide ends, a narrow waist; upright or lying
      const side = rng() < 0.5;
      return (u0, v0) => { const [u, v] = side ? [v0, u0] : [u0, v0]; return Math.min(0.25 + 0.75 * Math.abs(v) - Math.abs(u), 0.95 - Math.abs(v)); };
    }
    case 'diamond': {
      // pointed, lying, longer or squatter
      const k = 0.55 + rng() * 0.2;
      return (u, v) => 1 - Math.abs(u) * k - Math.abs(v);
    }
    case 'triangle': {
      // pointing up, down, left or right
      const a0 = (Math.floor(rng() * 4) * Math.PI) / 2 + Math.PI / 2;
      const n = [0, 1, 2].map((i) => [Math.cos(a0 + (i * 2 * Math.PI) / 3), Math.sin(a0 + (i * 2 * Math.PI) / 3)]);
      return (u, v) => 0.5 - Math.max(...n.map(([a, b]) => a * u + b * v));
    }
    default: {
      const bumps = Array.from({ length: 3 + Math.floor(rng() * 3) }, () => ({ x: (rng() - 0.5) * 1.4, y: (rng() - 0.5) * 1.4, s: 0.2 + rng() * 0.25, a: (rng() - 0.35) * 1.6 }));
      return (u, v) => 1 - Math.hypot(u, v) + bumps.reduce((f, b) => f + b.a * Math.exp(-(((u - b.x) / b.s) ** 2 + ((v - b.y) / b.s) ** 2)), 0);
    }
  }
}

/**
 * Smooth noise in about -1..1: value noise (random heights on a lattice, eased between them) at `octaves` scales from
 * `freq` up, each twice as fine and half as strong.
 */
function fractal(rng, freq, octaves) {
  const seeds = Array.from({ length: octaves }, () => Math.floor(rng() * 2 ** 30));
  const at = (seed, i, j) => {
    let t = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ seed;
    t = Math.imul(t ^ (t >>> 13), 1274126177);
    return ((t ^ (t >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const ease = (t) => t * t * (3 - 2 * t);
  const layer = (seed, x, y) => {
    const i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j);
    const top = at(seed, i, j) * (1 - a) + at(seed, i + 1, j) * a, low = at(seed, i, j + 1) * (1 - a) + at(seed, i + 1, j + 1) * a;
    return top * (1 - b) + low * b;
  };
  return (u, v) => {
    let f = 0, k = freq, amp = 1, sum = 0;
    for (const seed of seeds) { f += amp * layer(seed, u * k + 50, v * k + 50); sum += amp; k *= 2; amp /= 2; }
    return f / sum;
  };
}

/** Combines each value with its mirror images: f(a, b) for each pair (in place). */
function symmetrise(arr, lat, symmetry, f) {
  if (symmetry === 'none') return;
  const { w, h } = lat, pairs = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const i = y * w + x;
    if (symmetry === 'vertical' || symmetry === 'both') { const m = lat.flipY(x, y); pairs.push([i, m === null ? -1 : m]); }
    if (symmetry === 'horizontal' || symmetry === 'both') { const m = lat.flipX(x, y); if (m !== null) pairs.push([i, m]); }
  }
  for (const [i, j] of pairs) {
    if (j < 0) { arr[i] = f(arr[i], 0); continue; }
    const v = f(arr[i], arr[j]);
    arr[i] = arr[j] = v;
  }
}

const cellsAround = (mask, lat, i) => lat.around(i).filter((k) => k >= 0 && mask[k]).length;

/** Keeps the largest group of touching cells (`keep`: also every other group of at least that many cells). */
function largest(mask, lat, keep = Infinity) {
  const { w, h } = lat;
  const comp = new Int32Array(w * h).fill(-1), sizes = new Map();
  let best = -1, bestSize = 0;
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || comp[i] >= 0) continue;
    const stack = [i];
    comp[i] = i;
    let size = 0;
    while (stack.length) {
      const j = stack.pop();
      size++;
      for (const k of lat.around(j)) if (k >= 0 && mask[k] && comp[k] < 0) { comp[k] = i; stack.push(k); }
    }
    if (size > bestSize) { bestSize = size; best = i; }
    sizes.set(i, size);
  }
  const out = new Uint8Array(w * h);
  if (best >= 0) for (let i = 0; i < w * h; i++) out[i] = comp[i] === best || (comp[i] >= 0 && sizes.get(comp[i]) >= keep) ? 1 : 0;
  return out;
}

/** Drops cells hanging on by two neighbours or fewer, until none is left. */
function prune(mask, lat) {
  const { w, h } = lat;
  // (on octagon boards this keeps a square only with three of its four octagons)
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < w * h; i++) if (mask[i] && cellsAround(mask, lat, i) <= 2) { mask[i] = 0; changed = true; }
  }
}

/** Fills gaps with five sixths or more of their neighbours cells (bites, not holes: on hexagons five or six). */
function fillGaps(mask, lat) {
  for (let i = 0; i < mask.length; i++) if (!mask[i] && lat.valid(i) && cellsAround(mask, lat, i) >= Math.ceil((lat.full(i) * 5) / 6)) mask[i] = 1;
}

/**
 * Scatters gaps through the comb: a share of its cells that grows with air (6 % to 26 %, at least one gap), now and then
 * with a neighbour or two (runs of gaps), mostly inside (a gap at the rim is only a notch), side by side or apart, even
 * where they cut the comb apart. A gap that would leave a cell beside it hanging on by two neighbours or fewer stays comb
 * (pruning would eat it).
 */
function lace(rng, mask, lat, air, symmetry) {
  // (a mirrored comb takes each gap's mirror images too: fewer drawn, as many in the end)
  const images = symmetry === 'both' ? 4 : symmetry === 'none' ? 1 : 2;
  const size = mask.reduce((a, b) => a + b, 0);
  let left = Math.max(1, Math.round(((0.06 + 0.2 * air) * size) / images));
  const held = (i) => i >= 0 && mask[i] && cellsAround(mask, lat, i) <= 2;
  const take = (cells) => {
    for (const c of cells) mask[c] = 0;
    if (cells.some((c) => lat.around(c).some(held))) { for (const c of cells) mask[c] = 1; return 0; }
    return cells.length;
  };
  // inside cells first (in random order), a few rim cells among them
  const all = [];
  for (let i = 0; i < mask.length; i++) if (mask[i]) all.push([i, rng() * (cellsAround(mask, lat, i) === lat.full(i) ? 1 : 0.35)]);
  for (const [i] of all.sort((a, b) => b[1] - a[1])) {
    if (left <= 0) break;
    if (!mask[i]) continue;
    const next = lat.around(i).filter((k) => k >= 0 && mask[k]);
    left -= take(rng() < 0.3 && next.length ? [i, next[Math.floor(rng() * next.length)]] : [i]);
  }
}

/**
 * A rift: a winding crack of gaps from the rim across the comb until it meets the outside again. Kept (true) only when it
 * leaves two or more pieces, each of a fair size, and loses no more to scraps and pruning than the crack itself.
 */
function rift(rng, mask, lat, keep) {
  const { w, h } = lat;
  const rim = [];
  for (let i = 0; i < w * h; i++) if (mask[i] && lat.around(i).some((k) => k < 0 || !mask[k])) rim.push(i);
  if (!rim.length) return false;
  let at = rim[Math.floor(rng() * rim.length)];
  // head inwards: the direction whose neighbour has the most comb around it
  const first = lat.around(at).map((_, d) => d).sort((a, b) => depth(mask, lat, lat.around(at)[b]) - depth(mask, lat, lat.around(at)[a]))[0];
  const size = mask.reduce((a, b) => a + b, 0), taken = [];
  // hexagons keep a ring index; elsewhere (rings of 8 and 4) a heading, and each step takes the neighbour nearest to it
  let dir = first, heading = lat.tiling === 'hex' ? 0 : angle(lat, at, lat.around(at)[first]);
  for (let n = 0; n < w + h && at >= 0 && mask[at]; n++) {
    mask[at] = 0;
    taken.push(at);
    // mostly straight on, now and then a sixth (an eighth) of a turn
    const turn = rng();
    if (lat.tiling === 'hex') {
      if (turn < 0.2) dir = (dir + 5) % 6; else if (turn < 0.4) dir = (dir + 1) % 6;
      at = lat.around(at)[dir];
    } else {
      if (turn < 0.2) heading -= Math.PI / 4; else if (turn < 0.4) heading += Math.PI / 4;
      const from = at;
      at = lat.around(from).filter((k) => k >= 0).sort((p, q) => off(angle(lat, from, p), heading) - off(angle(lat, from, q), heading))[0] ?? -1;
    }
  }
  const after = mask.slice();
  prune(after, lat);
  const kept = largest(after, lat, keep);
  const left = kept.reduce((a, b) => a + b, 0);
  if (pieces(kept, lat) >= 2 && left >= (size - taken.length) * 0.92) { mask.set(kept); return true; }
  for (const i of taken) mask[i] = 1;
  return false;
}

const depth = (mask, lat, i) => (i < 0 || !mask[i] ? -1 : cellsAround(mask, lat, i));
const angle = (lat, i, j) => { const [x1, y1] = lat.centre(i % lat.w, Math.floor(i / lat.w)), [x2, y2] = lat.centre(j % lat.w, Math.floor(j / lat.w)); return Math.atan2(y2 - y1, x2 - x1); };
const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** How many separate pieces a mask has. */
function pieces(mask, lat) {
  const { w, h } = lat;
  const seen = new Uint8Array(w * h);
  let n = 0;
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || seen[i]) continue;
    n++;
    const stack = [i];
    seen[i] = 1;
    while (stack.length) for (const k of lat.around(stack.pop())) if (k >= 0 && mask[k] && !seen[k]) { seen[k] = 1; stack.push(k); }
  }
  return n;
}

/** Bites a bay out of the rim: a round notch two or three cells deep where the comb meets the outside. */
function bite(rng, mask, lat, keep) {
  const { w, h } = lat;
  const rim = [];
  for (let i = 0; i < w * h; i++) if (mask[i] && lat.around(i).some((k) => k < 0 || !mask[k])) rim.push(i);
  if (!rim.length) return;
  const c = rim[Math.floor(rng() * rim.length)];
  const size = mask.reduce((a, b) => a + b, 0);
  const r = size > 250 ? 3 : size > 90 ? 2 : 1;
  const taken = [];
  for (let i = 0; i < w * h; i++) if (mask[i] && lat.dist(c, i) <= r) { mask[i] = 0; taken.push(i); }
  // a bay may cut the comb apart, but one that leaves scraps or thin necks for pruning to eat goes back
  const after = mask.slice();
  prune(after, lat);
  const kept = largest(after, lat, keep).reduce((a, b) => a + b, 0);
  if (kept < (size - taken.length) * 0.92) for (const i of taken) mask[i] = 1;
}


/** Punches a compact hole (bigger forms on bigger combs) at least two steps inside, three from other holes. */
function punch(rng, mask, lat, holes, size) {
  const { w, h } = lat;
  const deep = [];
  for (let i = 0; i < w * h; i++) {
    if (!mask[i]) continue;
    const ring1 = lat.around(i);
    if (!ring1.every((k) => k >= 0 && mask[k])) continue;
    if (!ring1.every((k) => lat.around(k).every((m) => m >= 0 && mask[m]))) continue;
    if (holes.some((hh) => lat.dist(hh, i) < 4)) continue;
    deep.push(i);
  }
  if (!deep.length) return;
  const forms = size > 250 ? [1, 2, 3, 4] : size > 120 ? [1, 2, 3] : [0, 1];
  const i = deep[Math.floor(rng() * deep.length)];
  const turn = Math.floor(rng() * lat.full(i));
  const take = lat.holeForms(i)[forms[Math.floor(rng() * forms.length)]].map((path) => {
    let at = i;
    for (const d of path) { const k = lat.around(at)[(d + turn) % lat.full(at)]; if (k < 0) return -1; at = k; }
    return at;
  });
  // a form that does not fit (or would cut the comb thin) becomes a single cell
  const fits = take.every((t) => t >= 0 && mask[t] && lat.around(t).every((k) => k >= 0 && mask[k]));
  for (const t of fits ? take : [i]) { mask[t] = 0; holes.push(t); }
}
