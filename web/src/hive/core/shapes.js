// The outline of a comb. A family gives the base shape (hexagon, lobes, ring, bean, flower, blob), a little noise
// makes it its own; it may be symmetric (top to bottom, left to right on odd widths, or both). Nubs are pruned, small
// gaps filled, and holes for line clues punched well inside, apart from each other.
import { DIRS, step } from './grid.js';

export const STYLES = ['hexagon', 'lobes', 'ring', 'bean', 'flower', 'blob'];

const S3 = Math.sqrt(3);
const px = (x) => x * 1.5;
const py = (x, y) => (y + (x & 1) * 0.5) * S3;

/**
 * A mask (1 = cell) of w × h positions. opts: { style, fill (share of positions that are cells), holes, symmetry
 * ('none' | 'vertical' | 'horizontal' | 'both') }.
 */
export function shape(rng, w, h, opts = {}) {
  const style = opts.style ?? STYLES[Math.floor(rng() * STYLES.length)];
  const fill = opts.fill ?? (style === 'ring' ? 0.5 : 0.58) + rng() * 0.22;
  const symmetry = opts.symmetry ?? pickSymmetry(rng, w);
  const cx = px(w - 1) / 2, cy = (py(0, h - 1) + py(1, 0)) / 2, rx = px(w - 1) / 2 + 0.75, ry = (h * S3) / 2;
  const base = family(rng, style);
  const field = new Float64Array(w * h);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) field[y * w + x] = base((px(x) - cx) / rx, (py(x, y) - cy) / ry) + rng() * 0.06;
  symmetrise(field, w, h, symmetry, (a, b) => (a + b) / 2);
  const sorted = Array.from(field).sort((a, b) => b - a);
  const cut = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fill))];
  let mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = field[i] > cut ? 1 : 0;
  mask = largest(mask, w, h);
  prune(mask, w, h);
  fillGaps(mask, w, h);
  mask = largest(mask, w, h);
  const big = mask.reduce((a, b) => a + b, 0) > 150;
  const holes = [];
  for (let k = 0; k < (opts.holes ?? 0); k++) punch(rng, mask, w, h, holes, big);
  symmetrise(mask, w, h, symmetry, (a, b) => a & b);
  mask = largest(mask, w, h);
  return mask;
}

function pickSymmetry(rng, w) {
  const r = rng();
  if (r < 0.55) return 'none';
  if (w % 2 === 1 && r > 0.85) return 'both';
  if (w % 2 === 1 && r > 0.7) return 'horizontal';
  return 'vertical';
}

/** The base field of a family over normalised coordinates (the board is about -1..1 both ways). */
function family(rng, style) {
  const ang = rng() * Math.PI * 2;
  switch (style) {
    case 'hexagon': return (u, v) => 1 - Math.max(Math.abs(v), 0.5 * Math.abs(v) + 0.866 * Math.abs(u));
    case 'lobes': {
      const k = 2 + Math.floor(rng() * 2), s = 0.32 + rng() * 0.12;
      const c = Array.from({ length: k }, (_, i) => { const a = ang + (i * 2 * Math.PI) / k; return [Math.cos(a) * 0.45, Math.sin(a) * 0.45]; });
      return (u, v) => c.reduce((f, [a, b]) => f + Math.exp(-((u - a) ** 2 + (v - b) ** 2) / (2 * s * s)), 0);
    }
    case 'ring': return (u, v) => 1 - Math.abs(Math.hypot(u, v) - 0.62) / 0.3;
    case 'bean': {
      const bx = Math.cos(ang) * 0.75, by = Math.sin(ang) * 0.75;
      return (u, v) => 1 - Math.hypot(u, v) - 1.4 * Math.max(0, 0.5 - Math.hypot(u - bx, v - by));
    }
    case 'flower': {
      const petals = 5 + Math.floor(rng() * 2);
      return (u, v) => 1 - Math.hypot(u, v) * (1 - 0.28 * Math.cos(petals * Math.atan2(v, u) + ang));
    }
    default: {
      const bumps = Array.from({ length: 3 + Math.floor(rng() * 3) }, () => ({ x: (rng() - 0.5) * 1.4, y: (rng() - 0.5) * 1.4, s: 0.2 + rng() * 0.25, a: (rng() - 0.35) * 1.6 }));
      return (u, v) => 1 - Math.hypot(u, v) + bumps.reduce((f, b) => f + b.a * Math.exp(-(((u - b.x) / b.s) ** 2 + ((v - b.y) / b.s) ** 2)), 0);
    }
  }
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

/** Keeps the largest group of touching cells. */
function largest(mask, w, h) {
  const comp = new Int32Array(w * h).fill(-1);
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
  }
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = comp[i] === best ? 1 : 0;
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

/** Hex distance between two positions. */
function dist(w, a, b) {
  const cube = (i) => { const x = i % w, y = Math.floor(i / w); const q = x, r = y - ((x - (x & 1)) >> 1); return [q, r, -q - r]; };
  const [p, q, r] = cube(a), [s, t, u] = cube(b);
  return Math.max(Math.abs(p - s), Math.abs(q - t), Math.abs(r - u));
}

/** Punches a hole of one or two cells (three or four on big combs) at least two steps inside, three from other holes. */
function punch(rng, mask, w, h, holes, big) {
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
  const i = deep[Math.floor(rng() * deep.length)];
  const size = big ? 2 + Math.floor(rng() * 3) : 1 + Math.floor(rng() * 2);
  const take = [i];
  while (take.length < size) {
    const nb = take.flatMap((t) => around(w, h, t)).filter((k) => k >= 0 && mask[k] && !take.includes(k));
    if (!nb.length) break;
    take.push(nb[Math.floor(rng() * nb.length)]);
  }
  for (const t of take) { mask[t] = 0; holes.push(t); }
}
