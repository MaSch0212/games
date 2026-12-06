// Level generator.
//
// 1. Carve a random room (border walls plus random inner walls, kept connected).
// 2. Put the boxes on their targets (solved state), optionally with colours.
// 3. Scramble backwards by playing random "pulls" (the reverse of a push). Without special tiles this
//    guarantees the level is solvable.
// 4. Sprinkle special tiles (ice, arrows, holes, doors, teleporters). That can break solvability, so every
//    candidate is verified by the solver afterwards (see generate.mjs).
import { DIRS, DIR_LIST } from '../games/sokoban/engine.js';

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const randInt = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function connected(grid, w, h) {
  const floors = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (grid[y][x] !== '#') floors.push(y * w + x);
  if (!floors.length) return false;
  const seen = new Set([floors[0]]);
  const stack = [floors[0]];
  while (stack.length) {
    const c = stack.pop();
    for (const [dx, dy] of Object.values(DIRS)) {
      const x = (c % w) + dx, y = ((c / w) | 0) + dy;
      const k = y * w + x;
      if (grid[y][x] !== '#' && !seen.has(k)) { seen.add(k); stack.push(k); }
    }
  }
  return seen.size === floors.length;
}

// cfg: { w, h, boxes, pulls, density, colors (0 = plain, else number of colours), mech: [...] }
// Returns an array of row strings or null if this attempt failed.
export function generateCandidate(rng, cfg) {
  const { w, h } = cfg;
  const grid = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === h - 1 ? '#' : ' ')));
  const interior = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) interior.push([x, y]);

  // inner walls: single stones and short bars
  const wallCount = Math.round(cfg.density * interior.length);
  for (let i = 0; i < wallCount; i++) {
    const [x, y] = pick(rng, interior);
    grid[y][x] = '#';
    if (rng() < 0.35) {
      const [dx, dy] = rng() < 0.5 ? [1, 0] : [0, 1];
      if (x + dx < w - 1 && y + dy < h - 1) grid[y + dy][x + dx] = '#';
    }
  }
  if (!connected(grid, w, h)) return null;

  const free = () => {
    const out = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (grid[y][x] === ' ') out.push([x, y]);
    return out;
  };
  const floors = free();
  if (floors.length < cfg.boxes * 4 + 4) return null;

  // targets (+ boxes standing on them)
  shuffle(rng, floors);
  const boxes = []; // { x, y, col }
  const targets = new Map();
  for (let i = 0; i < cfg.boxes; i++) {
    const [x, y] = floors[i];
    const col = cfg.colors ? randInt(rng, 0, cfg.colors - 1) : 0;
    boxes.push({ x, y, col });
    targets.set(y * w + x, col);
  }
  let px, py;
  {
    const rest = floors.slice(cfg.boxes);
    [px, py] = rest[0];
  }

  // scramble backwards with random pulls
  const boxAt = (x, y) => boxes.find((b) => b.x === x && b.y === y);
  let pulls = 0;
  for (let steps = 0; steps < 4000 && pulls < cfg.pulls; steps++) {
    const dirs = shuffle(rng, DIR_LIST.map((d) => DIRS[d]));
    for (const [dx, dy] of dirs) {
      const qx = px + dx, qy = py + dy;
      if (grid[qy][qx] === '#' || boxAt(qx, qy)) continue;
      const b = boxAt(px - dx, py - dy);
      if (b && rng() < 0.75) { b.x = px; b.y = py; pulls++; }
      px = qx; py = qy;
      break;
    }
  }
  if (!pulls) return null;
  // the player may not start on a target (not representable for coloured targets)
  if (targets.has(py * w + px)) return null;

  // draw rows
  const TARGET_CHARS = ['.', 'a', 'b', 'c'];
  const BOX_CHARS = ['$', 'A', 'B', 'C'];
  const out = grid.map((r) => r.slice());
  for (const [k, col] of targets) out[(k / w) | 0][k % w] = TARGET_CHARS[col];
  for (const b of boxes) {
    const t = targets.get(b.y * w + b.x);
    if (t !== undefined) {
      if (t === b.col && b.col === 0) out[b.y][b.x] = '*';
      else if (t === b.col) return null; // coloured box already home: not representable
      else out[b.y][b.x] = BOX_CHARS[b.col]; // box on a target of another colour hides the target
    } else out[b.y][b.x] = BOX_CHARS[b.col];
  }
  out[py][px] = '@';
  // a hidden target would corrupt the level: make sure every target is still visible
  for (const [k, col] of targets) {
    const c = out[(k / w) | 0][k % w];
    if (c !== TARGET_CHARS[col] && c !== '*') return null;
  }

  // special tiles
  const spots = () => {
    const s = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (out[y][x] === ' ') s.push([x, y]);
    return shuffle(rng, s);
  };
  for (const m of cfg.mech) {
    const s = spots();
    if (m === 'ice') {
      const [x, y] = s[0];
      const [dx, dy] = rng() < 0.5 ? [1, 0] : [0, 1];
      const len = randInt(rng, 2, 4);
      let placed = 0;
      for (let i = 0; i < len; i++) {
        const cx = x + dx * i, cy = y + dy * i;
        if (cx < w - 1 && cy < h - 1 && out[cy][cx] === ' ') { out[cy][cx] = '~'; placed++; } else break;
      }
      if (!placed) return null;
    } else if (m === 'arrow') {
      const n = randInt(rng, 1, 3);
      for (let i = 0; i < n && i < s.length; i++) out[s[i][1]][s[i][0]] = pick(rng, ['^', 'v', '<', '>']);
    } else if (m === 'hole') {
      const n = randInt(rng, 1, Math.min(2, cfg.boxes));
      if (s.length < n * 2) return null;
      for (let i = 0; i < n; i++) {
        out[s[i][1]][s[i][0]] = 'O';
        out[s[n + i][1]][s[n + i][0]] = '$'; // spare box to fill the hole
      }
    } else if (m === 'door') {
      if (s.length < 2) return null;
      const id = randInt(rng, 0, 1);
      out[s[0][1]][s[0][0]] = 'xyz'[id];
      out[s[1][1]][s[1][0]] = 'XYZ'[id];
    } else if (m === 'tele') {
      if (s.length < 2) return null;
      const d = randInt(rng, 1, 2);
      out[s[0][1]][s[0][0]] = String(d);
      out[s[1][1]][s[1][0]] = String(d);
    }
  }
  return out.map((r) => r.join('').replace(/\s+$/, ''));
}

export function randomConfig(rng) {
  const boxes = pick(rng, [1, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6]);
  const w = randInt(rng, 6, Math.min(12, 7 + boxes));
  const h = randInt(rng, 6, Math.min(11, 6 + boxes));
  const mechPool = ['ice', 'ice', 'arrow', 'arrow', 'arrow', 'hole', 'hole', 'door', 'door', 'door', 'door', 'tele'];
  const mech = [];
  const nMech = pick(rng, [0, 1, 1, 1, 2, 2, 2, 3]);
  for (const m of shuffle(rng, mechPool.slice())) if (mech.length < nMech && !mech.includes(m)) mech.push(m);
  const colors = boxes >= 2 && rng() < 0.3 ? randInt(rng, 2, Math.min(3, boxes)) : 0;
  return {
    w, h, boxes, colors, mech,
    pulls: randInt(rng, 4 + boxes * 2, 12 + boxes * 9),
    density: 0.04 + rng() * 0.16,
  };
}

// Focused configs for the teaching curriculum: small rooms and one feature (sometimes two), so that
// there are plenty of graded levels that only use the features introduced so far.
export function randomConfigFocused(rng) {
  const all = ['color', 'ice', 'arrow', 'tele', 'hole', 'door'];
  const feats = [pick(rng, all)];
  if (rng() < 0.3) { const f = pick(rng, all); if (!feats.includes(f)) feats.push(f); }
  const boxes = pick(rng, [1, 2, 2, 3, 3, 4]);
  const mech = feats.filter((f) => f !== 'color');
  const wantColors = feats.includes('color') && boxes >= 2;
  const w = randInt(rng, 6, Math.min(10, 6 + boxes));
  const h = randInt(rng, 6, Math.min(9, 6 + boxes));
  return {
    w, h, boxes, mech,
    colors: wantColors ? randInt(rng, 2, Math.min(3, boxes)) : 0,
    pulls: randInt(rng, 4 + boxes * 2, 8 + boxes * 8),
    density: 0.03 + rng() * 0.12,
  };
}
