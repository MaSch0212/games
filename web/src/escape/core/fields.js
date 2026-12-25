// The outline of a field: a mask of w × h cells (1: floor), all of it connected and nowhere narrower than two cells.
import { connected } from './board.js';
import { pick, randInt, shuffle } from './random.js';

/** The families of outlines. `plain` ones suit small fields; `min`: the shortest side they need. */
export const OUTLINES = {
  box: { min: 3, cut: () => {} },
  // corners cut off, each by itself
  corners: { min: 5, cut: (m, rng) => { for (const [fx, fy] of shuffle(rng, [[0, 0], [1, 0], [0, 1], [1, 1]]).slice(0, randInt(rng, 1, 4))) corner(m, fx, fy, randInt(rng, 1, 2), randInt(rng, 1, 2)); } },
  // one large corner missing
  ell: { min: 5, cut: (m, rng) => corner(m, randInt(rng, 0, 1), randInt(rng, 0, 1), third(rng, m.w), third(rng, m.h)) },
  // two corners of one side missing
  tee: { min: 6, cut: (m, rng) => { const fy = randInt(rng, 0, 1), h = third(rng, m.h), w = Math.max(1, Math.floor(m.w / 4)); corner(m, 0, fy, w, h); corner(m, 1, fy, w, h); } },
  plus: { min: 6, cut: (m, rng) => { const w = Math.max(1, Math.floor(m.w / 4)), h = Math.max(1, Math.floor(m.h / 4)) + (rng() < 0.3 ? 1 : 0); for (const fx of [0, 1]) for (const fy of [0, 1]) corner(m, fx, fy, w, h); } },
  // two opposite corners missing
  zig: { min: 6, cut: (m, rng) => { const f = randInt(rng, 0, 1), w = third(rng, m.w), h = third(rng, m.h); corner(m, 0, f, w, h); corner(m, 1, 1 - f, w, h); } },
  // a bay from one side
  bay: { min: 6, cut: (m, rng) => { const across = rng() < 0.5, len = across ? m.w : m.h, deep = across ? m.h : m.w, w = randInt(rng, 1, len - 5 > 0 ? Math.min(3, len - 4) : 1), at = randInt(rng, 2, len - 2 - w), far = rng() < 0.5, d = randInt(rng, 1, Math.max(1, deep - 3)); for (let i = 0; i < d; i++) for (let j = 0; j < w; j++) { const a = at + j, b = far ? deep - 1 - i : i; if (across) set(m, a, b); else set(m, b, a); } } },
  // bays from two sides facing each other
  waist: { min: 7, cut: (m, rng) => { const across = rng() < 0.5, len = across ? m.w : m.h, deep = across ? m.h : m.w, d = Math.max(1, Math.floor((deep - 3) / 2)), at = randInt(rng, 2, len - 3); for (let i = 0; i < d; i++) for (const b of [i, deep - 1 - i]) { if (across) set(m, at, b); else set(m, b, at); } } },
  // a hole in the middle
  ring: { min: 6, cut: (m, rng) => { const w = randInt(rng, 1, m.w - 4), h = randInt(rng, 1, m.h - 4), x = randInt(rng, 2, m.w - 2 - w), y = randInt(rng, 2, m.h - 2 - h); for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) set(m, x + i, y + j); } },
  // pillars
  pillars: { min: 5, cut: (m, rng) => { for (let i = randInt(rng, 1, Math.max(1, Math.floor((m.w * m.h) / 20))); i > 0; i--) set(m, randInt(rng, 1, m.w - 2), randInt(rng, 1, m.h - 2)); } },
};

const third = (rng, n) => randInt(rng, Math.max(1, Math.floor(n / 4)), Math.max(1, Math.floor(n / 2) - (n > 6 ? 1 : 0)));
const set = (m, x, y) => { if (x >= 0 && y >= 0 && x < m.w && y < m.h) m.at[y * m.w + x] = 0; };
function corner(m, right, bottom, w, h) {
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) set(m, right ? m.w - 1 - i : i, bottom ? m.h - 1 - j : j);
}

/** Takes away cells that are in no 2 × 2 of floor, until none is left. */
function widen(m) {
  const on = (x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h && m.at[y * m.w + x];
  for (let again = true; again;) {
    again = false;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (!on(x, y)) continue;
      const wide = [[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([dx, dy]) => on(x + dx, y) && on(x, y + dy) && on(x + dx, y + dy));
      if (!wide) { set(m, x, y); again = true; }
    }
  }
}

/** The outline without the rows and columns at its sides that were cut away whole. */
function trimmed(m, cells) {
  const xs = cells.map((c) => c % m.w), ys = cells.map((c) => Math.floor(c / m.w)), x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1;
  return { w, h, at: Uint8Array.from({ length: w * h }, (_, c) => m.at[(y0 + Math.floor(c / w)) * m.w + x0 + (c % w)]), kind: m.kind };
}

/** An outline of at most w × h cells: { w, h, at, kind }. A field that falls apart or loses too much is drawn again, a box at last. */
export function drawField(rng, w, h, kinds = Object.keys(OUTLINES)) {
  const may = kinds.filter((k) => OUTLINES[k].min <= Math.min(w, h));
  for (let t = 0; t < 12 && may.length; t++) {
    const kind = pick(rng, may), m = { w, h, at: new Uint8Array(w * h).fill(1), kind };
    OUTLINES[kind].cut(m, rng);
    widen(m);
    const cells = [...m.at.keys()].filter((c) => m.at[c]);
    if (cells.length >= w * h * 0.55 && connected(cells, w)) return trimmed(m, cells);
  }
  return { w, h, at: new Uint8Array(w * h).fill(1), kind: 'box' };
}
