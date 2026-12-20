// The outline of a comb. A family gives the base shape (hexagon, lobes, ring, bean, flower, blob, columns, islands,
// hourglass, diamond, triangle, wild), drawn whole: as large as it fits on the board without the edge cutting it off, then
// centred, so a hexagon stays a hexagon and a bean keeps its dent. A little noise makes it its own; it may be symmetric
// (top to bottom, left to right on odd widths, or both). Nubs are pruned, small gaps filled, and holes for line clues
// punched well inside, apart from each other. `air` (0..1) bites bays into the rim and scatters gaps through it.
import { DIRS, step } from './grid.js';
import { shuffle } from './random.js';

export const STYLES = ['hexagon', 'lobes', 'ring', 'bean', 'flower', 'blob', 'columns', 'islands', 'hourglass', 'diamond', 'triangle', 'wild'];

const S3 = Math.sqrt(3);
const px = (x) => x * 1.5;
const py = (x, y) => (y + (x & 1) * 0.5) * S3;

/**
 * A mask (1 = cell) of w × h positions. opts: { style, fill (share of positions that are cells), holes, symmetry
 * ('none' | 'vertical' | 'horizontal' | 'both'), air (0..1, default 0) }.
 */
export function shape(rng, w, h, opts = {}) {
  const style = opts.style ?? STYLES[Math.floor(rng() * STYLES.length)];
  let symmetry = opts.symmetry ?? pickSymmetry(rng, w);
  // a bean mirrored top to bottom would have a dent on both sides
  if (style === 'bean' && !opts.symmetry) symmetry = symmetry === 'both' ? 'horizontal' : symmetry === 'vertical' ? 'none' : symmetry;
  // a wild comb is random through and through: a mirror would make it a bow tie
  if (style === 'wild' && !opts.symmetry) symmetry = 'none';
  // air counts fully from about 15 × 10 up, less below: a small board has little room to spare
  const air = (opts.air ?? 0) * Math.min(1, Math.sqrt((w * h) / 150));
  const cx = px(w - 1) / 2, cy = (py(0, h - 1) + py(1, 0)) / 2, rx = px(w - 1) / 2 + 0.75, ry = (h * S3) / 2;
  // proportions: shapes of their own (hexagon, bean, diamond) keep them; the others stretch towards the board's
  // (columns and islands all the way, so they spread over it; flowers and triangles half way: their points reach the
  // board's top and bottom first, so unstretched they would leave its sides empty)
  const wide = Math.max(1, rx / ry);
  const half = 0.4 + rng() * 0.3;
  const stretch = { lobes: rng(), blob: rng(), hourglass: rng(), ring: Math.min(1, 0.4 / Math.max(0.01, wide - 1)) * rng(), columns: 1, islands: 1, wild: 1, flower: half, triangle: half }[style] ?? 0;
  const ax = 1 + stretch * (wide - 1);
  const base = family(rng, style, air, w * h);
  // as large as the outline fits on the board (the edge cuts none of it off), a little smaller now and then
  const unit = style === 'wild' ? ry * 0.98 : fit(base, w, h, cx, cy, ax) * (0.9 + rng() * 0.1);
  const field = new Float64Array(w * h);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) field[y * w + x] = base((px(x) - cx) / (unit * ax), (py(x, y) - cy) / unit) + rng() * 0.06;
  symmetrise(field, w, h, symmetry, (a, b) => (a + b) / 2);
  // the family's own outline (its field above 0), or a share of the board when opts.fill asks for one
  const sorted = Array.from(field).sort((a, b) => b - a);
  // (wild combs: a share of the board, 42-55 %, is land, 50-62 % on small boards: noise has no outline of its own)
  const share = opts.fill ?? (style === 'wild' ? (w * h < 150 ? 0.5 : 0.42) + rng() * 0.13 : 0);
  const cut = share ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] : 0;
  // islands and wild combs keep every piece of a fair size (a wild comb's lakes may cut it apart); others are one piece
  const keep = style === 'islands' || style === 'wild' ? Math.max(12, Math.round(w * h * 0.04)) : Infinity;
  let mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = field[i] > cut ? 1 : 0;
  mask = largest(mask, w, h, keep);
  prune(mask, w, h);
  fillGaps(mask, w, h);
  mask = largest(mask, w, h, keep);
  // bays bitten into the rim (round combs get one even without air: their outline is plain), then gaps inside; shapes
  // known by their corners and points (hexagon, lobes, bean, flower, hourglass, diamond, triangle) get no bays: a bay takes a
  // corner off and the shape turns into a blob; their air is all in gaps
  const round = style === 'blob';
  const crisp = ['hexagon', 'lobes', 'bean', 'flower', 'hourglass', 'diamond', 'triangle'].includes(style);
  const bays = crisp ? 0 : Math.round(air * 3) + (round && rng() < 0.6 ? 1 : 0);
  for (let k = 0; k < bays; k++) bite(rng, mask, w, h);
  prune(mask, w, h);
  mask = largest(mask, w, h, keep);
  if (air > 0.15 && opts.lace !== false) lace(rng, mask, w, h, air);
  const size = mask.reduce((a, b) => a + b, 0);
  const holes = [];
  for (let k = 0; k < (opts.holes ?? 0); k++) punch(rng, mask, w, h, holes, size);
  symmetrise(mask, w, h, symmetry, (a, b) => a & b);
  prune(mask, w, h);
  mask = largest(mask, w, h, keep);
  return centre(mask, w, h, symmetry);
}

/** The largest unit (board units per field unit) at which no position just off the board lies inside the outline. */
function fit(f, w, h, cx, cy, ax) {
  const off = [];
  for (let x = -1; x <= w; x++) for (let y = -1; y <= h; y++) if (x < 0 || y < 0 || x >= w || y >= h) off.push([px(x) - cx, py(x, y) - cy]);
  let lo = 0.5, hi = 40;
  for (let k = 0; k < 24; k++) {
    const mid = (lo + hi) / 2;
    if (off.every(([X, Y]) => f(X / (mid * ax), Y / mid) <= 0)) lo = mid; else hi = mid;
  }
  return lo;
}

/** The comb moved to the middle of the board (left to right by whole pairs of columns: the hex grid's rows stay). */
function centre(mask, w, h, symmetry) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let i = 0; i < w * h; i++) if (mask[i]) { const x = i % w, y = Math.floor(i / w); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return mask;
  const dx = symmetry === 'horizontal' || symmetry === 'both' ? 0 : 2 * Math.round((w - 1 - x1 - x0) / 4);
  const dy = symmetry === 'vertical' || symmetry === 'both' ? 0 : Math.round((h - 1 - y1 - y0) / 2);
  if (!dx && !dy) return mask;
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (mask[i]) out[(Math.floor(i / w) + dy) * w + (i % w) + dx] = 1;
  return out;
}

/** Most combs are free; a few mirror top to bottom, left to right (odd widths only: the hex grid) or both. */
function pickSymmetry(rng, w) {
  const r = rng();
  if (w % 2 === 0) return r < 0.75 ? 'none' : 'vertical';
  return r < 0.6 ? 'none' : r < 0.8 ? 'vertical' : r < 0.95 ? 'horizontal' : 'both';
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

/** The position mirrored top to bottom in the same column (keeps the hex grid), or null off the board. */
function flipY(w, h, x, y) { const m = h - 1 - y - (x & 1); return m >= 0 && m < h ? m : null; }

/** Combines each value with its mirror images: f(a, b) for each pair (in place). */
function symmetrise(arr, w, h, symmetry, f) {
  if (symmetry === 'none') return;
  const pairs = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const i = y * w + x;
    if (symmetry === 'vertical' || symmetry === 'both') { const m = flipY(w, h, x, y); pairs.push([i, m === null ? -1 : m * w + x]); }
    if ((symmetry === 'horizontal' || symmetry === 'both') && w % 2 === 1) pairs.push([i, y * w + (w - 1 - x)]);
  }
  for (const [i, j] of pairs) {
    if (j < 0) { arr[i] = f(arr[i], 0); continue; }
    const v = f(arr[i], arr[j]);
    arr[i] = arr[j] = v;
  }
}

const around = (w, h, i) => DIRS.map((d) => step(w, h, i % w, Math.floor(i / w), d)).map((p) => (p ? p[1] * w + p[0] : -1));
const cellsAround = (mask, w, h, i) => around(w, h, i).filter((k) => k >= 0 && mask[k]).length;

/** Keeps the largest group of touching cells (`keep`: also every other group of at least that many cells). */
function largest(mask, w, h, keep = Infinity) {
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
      for (const k of around(w, h, j)) if (k >= 0 && mask[k] && comp[k] < 0) { comp[k] = i; stack.push(k); }
    }
    if (size > bestSize) { bestSize = size; best = i; }
    sizes.set(i, size);
  }
  const out = new Uint8Array(w * h);
  if (best >= 0) for (let i = 0; i < w * h; i++) out[i] = comp[i] === best || (comp[i] >= 0 && sizes.get(comp[i]) >= keep) ? 1 : 0;
  return out;
}

/** Drops cells hanging on by two neighbours or fewer, until none is left. */
function prune(mask, w, h) {
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i < w * h; i++) if (mask[i] && cellsAround(mask, w, h, i) <= 2) { mask[i] = 0; changed = true; }
  }
}

/** Fills gaps that have five or six cells around them (bites, not holes). */
function fillGaps(mask, w, h) {
  for (let i = 0; i < w * h; i++) if (!mask[i] && cellsAround(mask, w, h, i) >= 5) mask[i] = 1;
}

/**
 * Scatters gaps of one or two cells through the comb (each well inside and apart from the others), more with more air:
 * the comb gets lighter without losing its outline.
 */
function lace(rng, mask, w, h, air) {
  // gaps until this share of the comb touches air (a border or a gap): an airy comb is thin, not cracked
  const target = 0.5 + 0.4 * air;
  const full = (i) => i >= 0 && mask[i];
  const rimShare = () => {
    let all = 0, rim = 0;
    for (let i = 0; i < w * h; i++) if (mask[i]) { all++; if (!around(w, h, i).every(full)) rim++; }
    return all ? rim / all : 1;
  };
  const taken = [];
  // a gap is round: one cell, or a rosette (a cell and its six neighbours), with comb two cells thick all around it
  const inner = [];
  for (let i = 0; i < w * h; i++) if (mask[i] && around(w, h, i).every((k) => full(k) && around(w, h, k).every(full))) inner.push(i);
  for (const i of shuffle(rng, inner)) {
    if (rimShare() >= target) break;
    if (!mask[i]) continue;
    const ring2 = around(w, h, i).flatMap((k) => around(w, h, k));
    const rosette = rng() < 0.4 && ring2.every((k) => full(k) && around(w, h, k).every(full));
    const cells = rosette ? [i, ...around(w, h, i)] : [i];
    if (cells.some((c) => taken.some((t) => dist(w, c, t) < 3))) continue;
    for (const c of cells) { mask[c] = 0; taken.push(c); }
  }
}

/** Bites a bay out of the rim: a round notch two or three cells deep where the comb meets the outside. */
function bite(rng, mask, w, h) {
  const rim = [];
  for (let i = 0; i < w * h; i++) if (mask[i] && around(w, h, i).some((k) => k < 0 || !mask[k])) rim.push(i);
  if (!rim.length) return;
  const c = rim[Math.floor(rng() * rim.length)];
  const size = mask.reduce((a, b) => a + b, 0);
  const r = size > 250 ? 3 : size > 90 ? 2 : 1;
  const taken = [];
  for (let i = 0; i < w * h; i++) if (mask[i] && dist(w, c, i) <= r) { mask[i] = 0; taken.push(i); }
  // a bay that cuts the comb apart (or leaves thin necks for pruning to eat) goes back
  const after = mask.slice();
  prune(after, w, h);
  const kept = largest(after, w, h).reduce((a, b) => a + b, 0);
  if (kept < (size - taken.length) * 0.92) for (const i of taken) mask[i] = 1;
}

/** Hex distance between two positions. */
function dist(w, a, b) {
  const cube = (i) => { const x = i % w, y = Math.floor(i / w); const q = x, r = y - ((x - (x & 1)) >> 1); return [q, r, -q - r]; };
  const [p, q, r] = cube(a), [s, t, u] = cube(b);
  return Math.max(Math.abs(p - s), Math.abs(q - t), Math.abs(r - u));
}

/** Hole forms, as steps from the centre cell: one, a pair, a line of three, a triangle, a rosette of seven. */
const HOLES = [[[]], [[], [0]], [[], [0], [0, 0]], [[], [0], [1]], [[], [0], [1], [2], [3], [4], [5]]];

/** Punches a compact hole (bigger forms on bigger combs) at least two steps inside, three from other holes. */
function punch(rng, mask, w, h, holes, size) {
  const deep = [];
  for (let i = 0; i < w * h; i++) {
    if (!mask[i]) continue;
    const ring1 = around(w, h, i);
    if (!ring1.every((k) => k >= 0 && mask[k])) continue;
    if (!ring1.every((k) => around(w, h, k).every((m) => m >= 0 && mask[m]))) continue;
    if (holes.some((hh) => dist(w, hh, i) < 4)) continue;
    deep.push(i);
  }
  if (!deep.length) return;
  const forms = size > 250 ? [1, 2, 3, 4] : size > 120 ? [1, 2, 3] : [0, 1];
  const i = deep[Math.floor(rng() * deep.length)];
  const turn = Math.floor(rng() * 6);
  const take = HOLES[forms[Math.floor(rng() * forms.length)]].map((path) => {
    let at = i;
    for (const d of path) { const k = around(w, h, at)[(d + turn) % 6]; if (k < 0) return -1; at = k; }
    return at;
  });
  // a form that does not fit (or would cut the comb thin) becomes a single cell
  const fits = take.every((t) => t >= 0 && mask[t] && around(w, h, t).every((k) => k >= 0 && mask[k]));
  for (const t of fits ? take : [i]) { mask[t] = 0; holes.push(t); }
}
