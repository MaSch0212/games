// The outline of a comb: a blob of cells from a few overlapping bumps, never noise. Optionally mirrored, with a hole in
// the middle (ring) or small holes inside for line clues.
import { DIRS, step } from './grid.js';

export const STYLES = ['blob', 'mirror', 'ring'];

const px = (x) => x * 1.5;
const py = (x, y) => (y + (x & 1) * 0.5) * Math.sqrt(3);

/** A mask (1 = cell) of w × h positions. opts: { style, fill (share of positions that are cells), holes }. */
export function shape(rng, w, h, opts = {}) {
  const style = opts.style ?? 'blob';
  const fill = opts.fill ?? 0.72 + rng() * 0.12;
  const cx = px((w - 1) / 2), cy = py(0, (h - 1) / 2) + 0.4, rx = px(w - 1) / 2 + 0.75, ry = (h * Math.sqrt(3)) / 2;
  const bumps = Array.from({ length: 3 + Math.floor(rng() * 4) }, () => ({
    x: cx + (rng() - 0.5) * rx * 1.4, y: cy + (rng() - 0.5) * ry * 1.4, s: 0.25 + rng() * 0.35, a: (rng() - 0.3) * 0.9,
  }));
  const field = new Float64Array(w * h);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const X = px(x), Y = py(x, y);
    const e = 1 - Math.hypot((X - cx) / rx, (Y - cy) / ry);
    let f = e * 1.2;
    for (const b of bumps) f += b.a * Math.exp(-(((X - b.x) / (rx * b.s)) ** 2 + ((Y - b.y) / (ry * b.s)) ** 2));
    if (style === 'ring') f -= 0.9 * Math.exp(-(((X - cx) / (rx * 0.28)) ** 2 + ((Y - cy) / (ry * 0.28)) ** 2));
    field[y * w + x] = f + rng() * 0.08;
  }
  if (style === 'mirror') {
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
      const m = w - 1 - x;
      if ((m & 1) !== (x & 1)) continue; // mirroring keeps the hex grid only between columns of the same parity
      const a = field[y * w + x], b = field[y * w + m];
      field[y * w + x] = field[y * w + m] = (a + b) / 2;
    }
  }
  const sorted = Array.from(field).sort((a, b) => b - a);
  const cut = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fill))];
  let mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = field[i] > cut ? 1 : 0;
  mask = largest(mask, w, h);
  for (let k = 0; k < (opts.holes ?? 0); k++) punch(rng, mask, w, h, style === 'mirror');
  return mask;
}

const around = (w, h, i) => DIRS.map((d) => step(w, h, i % w, Math.floor(i / w), d)).map((p) => (p ? p[1] * w + p[0] : -1));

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

/** Makes a hole of one or two cells deep inside the comb (every neighbour a cell), keeping it in one piece. */
function punch(rng, mask, w, h, mirror) {
  const inner = [];
  for (let i = 0; i < w * h; i++) if (mask[i] && around(w, h, i).every((k) => k >= 0 && mask[k])) inner.push(i);
  if (!inner.length) return;
  const i = inner[Math.floor(rng() * inner.length)];
  const take = [i];
  if (rng() < 0.5) { const nb = around(w, h, i).filter((k) => inner.includes(k)); if (nb.length) take.push(nb[Math.floor(rng() * nb.length)]); }
  if (mirror) for (const t of [...take]) { const x = t % w, m = w - 1 - x; if ((m & 1) === (x & 1)) take.push(t - x + m); }
  for (const t of take) mask[t] = 0;
}
