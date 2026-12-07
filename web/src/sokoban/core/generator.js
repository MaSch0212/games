// Level generator.
//
// 1. Carve a room out of overlapping rectangles and corridors, so it has corners, bottlenecks and side rooms.
// 2. Put special tiles where they matter (doors and holes in bottlenecks, arrows in corridors, ...), then boxes and the player.
// 3. Explore every position the boxes can be pushed into from there (the push graph, see fast.js).
// 4. Choose one of those positions as the goal and put the targets under its boxes. The number of pushes needed is then
//    known exactly, and the level is solvable by construction: far away positions give long solutions, and positions
//    that need many more pushes than the boxes' distances suggest ("detours") give tricky ones.
// The caller (endless-gen.js, tools/generate.mjs) verifies and rates the proposals.
import { DIRS, parseLevel } from './engine.js';
import { Search, compile } from './fast.js';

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
const NEIGH = Object.values(DIRS);

// ----- 1. room -----
// Returns a grid (array of arrays of '#' and ' ') no larger than w x h, or null if the attempt went wrong.
export function carveRoom(rng, w, h, { fill = 0.6 } = {}) {
  const g = Array.from({ length: h }, () => Array(w).fill('#'));
  const floor = [];
  const carve = (x, y) => { if (x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && g[y][x] === '#') { g[y][x] = ' '; floor.push([x, y]); } };
  const want = Math.round((w - 2) * (h - 2) * fill);
  for (let tries = 0; tries < 300 && floor.length < want; tries++) {
    // a room (2-4 x 2-3) or a corridor (1 x 2-5), always overlapping what is already there
    let rw, rh;
    if (rng() < 0.35) { rw = 1; rh = randInt(rng, 2, 5); } else { rw = randInt(rng, 2, 4); rh = randInt(rng, 2, 3); }
    if (rng() < 0.5) [rw, rh] = [rh, rw];
    const [ax, ay] = floor.length ? pick(rng, floor) : [randInt(rng, 1, w - 2), randInt(rng, 1, h - 2)];
    const x0 = ax - randInt(rng, 0, rw - 1), y0 = ay - randInt(rng, 0, rh - 1);
    for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) carve(x, y);
  }
  if (floor.length < want * 0.8) return null;
  const open = (x, y) => g[y]?.[x] === ' ';
  // pillars break up open squares (a cell whose 8 neighbours are floor can become a wall without cutting anything off)
  for (const [x, y] of shuffle(rng, floor.slice())) {
    let all = true;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!open(x + dx, y + dy)) all = false;
    if (all && rng() < 0.6) g[y][x] = '#';
  }
  // no big empty halls: they make levels long-winded, not interesting
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    for (const [bw, bh] of [[3, 4], [4, 3]]) {
      let all = true;
      for (let dy = 0; dy < bh && all; dy++) for (let dx = 0; dx < bw; dx++) if (!open(x + dx, y + dy)) { all = false; break; }
      if (all) return null;
    }
  }
  // trim to the used area
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y][x] === ' ') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return g.slice(y0 - 1, y1 + 2).map((r) => r.slice(x0 - 1, x1 + 2));
}

// ----- 2. tiles, boxes, player -----
// cfg: { w, h, boxes, colors (0 = plain, else number of colours), mech: ['ice', 'arrow', 'hole', 'door', 'tele'], fill }
// Returns the rows of a level without targets, or null.
export function layout(rng, cfg) {
  const g = carveRoom(rng, cfg.w, cfg.h, { fill: cfg.fill ?? 0.6 });
  if (!g) return null;
  const h = g.length, w = g[0].length;
  const at = (x, y) => g[y]?.[x] ?? '#';
  const free = () => {
    const out = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (g[y][x] === ' ') out.push([x, y]);
    return shuffle(rng, out);
  };
  const passable = (x, y) => at(x, y) !== '#';
  // corridor cells: floor on two opposite sides, walls on the other two; returns 'h', 'v' or null
  const corridor = (x, y) => {
    const l = passable(x - 1, y), r = passable(x + 1, y), u = passable(x, y - 1), d = passable(x, y + 1);
    return l && r && !u && !d ? 'h' : u && d && !l && !r ? 'v' : null;
  };
  // bottlenecks: floor cells that split the room when blocked
  const bottlenecks = () => {
    const cells = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (passable(x, y)) cells.push([x, y]);
    return free().filter(([bx, by]) => {
      const start = cells.find(([x, y]) => x !== bx || y !== by);
      const seen = new Set([start[1] * w + start[0]]);
      const stack = [start];
      while (stack.length) {
        const [x, y] = stack.pop();
        for (const [dx, dy] of NEIGH) {
          const nx = x + dx, ny = y + dy, k = ny * w + nx;
          if (!passable(nx, ny) || (nx === bx && ny === by) || seen.has(k)) continue;
          seen.add(k); stack.push([nx, ny]);
        }
      }
      return seen.size < cells.length - 1;
    });
  };
  let boxes = cfg.boxes;
  for (const m of cfg.mech) {
    if (m === 'ice') {
      for (let strips = randInt(rng, 1, 2); strips > 0; strips--) {
        const s = free();
        if (!s.length) return null;
        const [x, y] = s[0], [dx, dy] = rng() < 0.5 ? [1, 0] : [0, 1];
        for (let i = 0, len = randInt(rng, 2, 5); i < len && at(x + dx * i, y + dy * i) === ' '; i++) g[y + dy * i][x + dx * i] = '~';
      }
    } else if (m === 'arrow') {
      const s = free(), inCorridor = s.filter(([x, y]) => corridor(x, y));
      for (let i = 0, count = randInt(rng, 1, 3); i < count && s.length; i++) {
        const [x, y] = inCorridor.length && rng() < 0.7 ? inCorridor.pop() : s.pop();
        if (g[y][x] !== ' ') continue;
        const c = corridor(x, y);
        g[y][x] = c === 'h' ? pick(rng, ['<', '>']) : c === 'v' ? pick(rng, ['^', 'v']) : pick(rng, ['^', 'v', '<', '>']);
      }
    } else if (m === 'hole') {
      const s = free(), narrow = bottlenecks();
      const count = randInt(rng, 1, 2);
      for (let i = 0; i < count && s.length; i++) {
        const [x, y] = narrow.length && rng() < 0.75 ? narrow.pop() : s.pop();
        if (g[y][x] !== ' ') continue;
        g[y][x] = 'O';
        boxes++; // a spare box to fill it
      }
    } else if (m === 'door') {
      const narrow = bottlenecks(), s = free();
      if (s.length < 2) return null;
      const [dx, dy] = narrow.length && rng() < 0.85 ? narrow[0] : s[0];
      g[dy][dx] = 'X';
      const [px, py] = free().find(([x, y]) => Math.abs(x - dx) + Math.abs(y - dy) > 1) ?? [0, 0];
      if (!px) return null;
      g[py][px] = 'x';
    } else if (m === 'tele') {
      const s = free();
      if (s.length < 2) return null;
      const [ax, ay] = s[0];
      const far = s.slice(1).sort((p, q) => Math.abs(q[0] - ax) + Math.abs(q[1] - ay) - Math.abs(p[0] - ax) - Math.abs(p[1] - ay));
      const [bx, by] = far[randInt(rng, 0, Math.min(3, far.length - 1))];
      g[ay][ax] = '1'; g[by][bx] = '1';
    }
  }
  // boxes: not where they could never be pushed (wall on one side horizontally and on one side vertically)
  const spots = free().filter(([x, y]) => !((at(x - 1, y) === '#' || at(x + 1, y) === '#') && (at(x, y - 1) === '#' || at(x, y + 1) === '#')));
  if (spots.length < boxes) return null;
  for (let i = 0; i < boxes; i++) {
    const [x, y] = spots[i];
    g[y][x] = '$ABC'[cfg.colors ? randInt(rng, 1, cfg.colors) : 0];
  }
  const rest = free();
  if (rest.length < boxes + 2) return null; // room for the targets and to move
  const [px, py] = rest[0];
  g[py][px] = '@';
  return g.map((r) => r.join(''));
}

// ----- 3 + 4. explore, then choose goals -----
// Push distances for a single box from cell `from` to every cell (other boxes ignored, same relaxation as fast.js).
function boxDistances(L, from) {
  const C = compile(L), { nb, n } = C, { kind, aux } = L;
  const d = new Uint16Array(n).fill(0xffff);
  const queue = [from];
  d[from] = 0;
  for (let qi = 0; qi < queue.length; qi++) {
    const x = queue[qi];
    for (let di = 0; di < 4; di++) {
      const p = nb[x * 4 + (di ^ 1)];
      if (p < 0 || kind[p] === 1 || (kind[p] === 4 && aux[p] !== di) || (kind[x] === 4 && aux[x] !== di)) continue;
      for (let cur = x; ;) {
        const c = nb[cur * 4 + di];
        if (c < 0 || kind[c] === 1 || (kind[c] === 4 && aux[c] !== di)) break;
        if (d[c] === 0xffff) { d[c] = d[x] + 1; queue.push(c); }
        cur = c;
        if (kind[c] !== 3) break;
      }
    }
  }
  return d;
}

// rows: a level without targets. want: { minPushes, maxPushes, prefer: 'tricky' | 'plain' }, count: how many proposals.
// Returns proposals [{ rows, pushes, detour }], most promising first. pushes is exact unless a spare box makes a shortcut possible.
export function proposeGoals(rng, rows, want, { count = 3, maxStates = 60000 } = {}) {
  const L = parseLevel(rows);
  if (L.start.p < 0 || !L.start.bp.length) return [];
  const S = new Search(L, L.start, { noGoal: true });
  const G = S.explore({ maxStates });
  const { w } = L, startBoxes = S.boxesOf(S.root);
  const startAt = new Map(startBoxes.map((b) => [b.pos, b.col]));
  const dists = startBoxes.map((b) => boxDistances(L, b.pos));
  const lo = want.minPushes ?? 1, hi = want.maxPushes ?? 1e9;
  const seenCfg = new Set(), cands = [];
  for (let i = 1; i < G.count; i++) {
    const depth = G.depth[i];
    if (depth > hi) break; // nodes are in order of depth
    const boxes = S.boxesOf(i);
    const key = boxes.map((b) => b.pos * 4 + b.col).join(',');
    if (seenCfg.has(key)) continue; // same boxes, other player area: the first one found is the nearest
    seenCfg.add(key);
    if (depth < lo) continue;
    // targets must be drawable: on plain floor, and only a plain box or the player may start on a (plain) target
    let ok = boxes.length > 0, moved = 0;
    for (const b of boxes) {
      if (L.kind[b.pos] !== 0) { ok = false; break; }
      if (b.pos === L.start.p && b.col !== 0) { ok = false; break; }
      const sc = startAt.get(b.pos);
      if (sc === undefined) moved++;
      else if (sc !== 0 || b.col !== 0) { ok = false; break; }
    }
    if (!ok || moved < Math.min(boxes.length, 2) || moved < boxes.length - 1) continue;
    // cheapest assignment of start boxes to these cells = pushes needed if boxes never got in each other's way
    let dp = new Map([[0, 0]]);
    for (const b of boxes) {
      const next = new Map();
      for (const [mask, cost] of dp) {
        for (let s = 0; s < startBoxes.length; s++) {
          if (mask & (1 << s) || startBoxes[s].col !== b.col) continue;
          const d = dists[s][b.pos];
          if (d === 0xffff) continue;
          const m = mask | (1 << s);
          if (!next.has(m) || next.get(m) > cost + d) next.set(m, cost + d);
        }
      }
      dp = next;
    }
    if (!dp.size) continue;
    const detour = depth - Math.min(...dp.values());
    cands.push({ i, depth, detour, boxes, rank: (want.prefer === 'plain' ? -detour : 2 * detour + depth * 0.5) + rng() * 2 });
  }
  cands.sort((a, b) => b.rank - a.rank);
  return cands.slice(0, count).map((c) => {
    const g = rows.map((r) => r.split(''));
    for (const b of c.boxes) {
      const x = b.pos % w, y = (b.pos / w) | 0;
      g[y][x] = g[y][x] === '$' ? '*' : g[y][x] === '@' ? '+' : '.abc'[b.col];
    }
    return { rows: g.map((r) => r.join('')), pushes: c.depth, detour: c.detour };
  });
}
