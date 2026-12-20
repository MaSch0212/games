// Level generator.
//
// 1. Carve a room out of overlapping rectangles and corridors, so it has corners, bottlenecks and side rooms.
// 2. Put special tiles where they matter (doors and holes in bottlenecks, arrows in corridors, ...), then boxes and the player.
// 3. Explore every position the boxes can be pushed into from there (the push graph, see fast.js).
// 4. Choose one of those positions as the goal and put the targets under its boxes. The number of pushes needed is then
//    known exactly, and the level is solvable by construction: far away positions give long solutions, and positions
//    that need many more pushes than the boxes' distances suggest ("detours") give tricky ones.
// The caller (endless-gen.js, tools/generate.mjs) verifies and rates the proposals.
import { DIRS, parseLevel, TURN } from './engine.js';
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

const DOORS = 'XYZIJKEFG'; // every kind of door stops a laser beam

// ----- 2. tiles, boxes, player -----
// cfg: { w, h, boxes, colors (0 = plain, else number of colours), mech: ['ice', 'arrow', 'hole', 'door', 'invdoor', 'alldoor', 'tele', 'fence', 'laser', 'paint', 'key', 'exit', 'belt', 'deflect', 'btele', 'crumble'], fill }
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
    } else if (m === 'invdoor' || m === 'alldoor') {
      // inverted door (I) or every-plate door (E), on the plates x like the plain door, so the kinds share plates. An
      // inverted door only gets interesting when something needs that plate held, so it usually brings a plain door.
      const narrow = bottlenecks();
      if (free().length < 4) return null;
      const [dx, dy] = narrow.length && rng() < 0.85 ? narrow.pop() : free()[0];
      g[dy][dx] = m === 'invdoor' ? 'I' : 'E';
      const has = (ch) => g.some((r) => r.includes(ch));
      if (m === 'invdoor' && !has('X') && rng() < 0.8) {
        const [ex, ey] = narrow.length ? narrow.pop() : free()[0];
        if (g[ey][ex] === ' ') g[ey][ex] = 'X';
      }
      const want = m === 'alldoor' ? 2 : 1;
      for (let i = g.flat().filter((c) => c === 'x').length; i < want; i++) {
        const [px, py] = free().find(([x, y]) => Math.abs(x - dx) + Math.abs(y - dy) > 1) ?? [0, 0];
        if (!px) return null;
        g[py][px] = 'x';
      }
    } else if (m === 'fence') {
      // a fence is a door for the player only: in a wall between two parts of the room (a shortcut the boxes cannot
      // take) or in a bottleneck (the boxes have to go round)
      const gaps = [];
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        if (g[y][x] !== '#') continue;
        if ((at(x - 1, y) === ' ' && at(x + 1, y) === ' ' && at(x, y - 1) === '#' && at(x, y + 1) === '#') ||
          (at(x, y - 1) === ' ' && at(x, y + 1) === ' ' && at(x - 1, y) === '#' && at(x + 1, y) === '#')) gaps.push([x, y]);
      }
      shuffle(rng, gaps);
      const narrow = bottlenecks();
      for (let i = 0, count = randInt(rng, 1, 3); i < count; i++) {
        const [x, y] = gaps.length && rng() < 0.55 ? gaps.pop() : narrow.length ? narrow.pop() : free()[0] ?? [0, 0];
        if (x && (g[y][x] === ' ' || g[y][x] === '#')) g[y][x] = '=';
      }
    } else if (m === 'laser') {
      // an emitter in a wall, firing into the room across at least two cells
      const cands = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (g[y][x] !== '#') continue;
        NEIGH.forEach(([dx, dy], di) => {
          let len = 0;
          for (let cx = x + dx, cy = y + dy; at(cx, cy) !== '#' && !DOORS.includes(at(cx, cy)) && !'UDLR'.includes(at(cx, cy)); cx += dx, cy += dy) len++;
          if (len >= 2) cands.push([x, y, di, len]);
        });
      }
      if (!cands.length) return null;
      shuffle(rng, cands);
      for (let i = 0, count = randInt(rng, 1, 2); i < count && i < cands.length; i++) {
        const [x, y, di] = cands[i];
        if (g[y][x] === '#') g[y][x] = 'UDLR'[di];
      }
    } else if (m === 'paint') {
      // paint tiles, often in a bottleneck so that boxes going through it change colour on the way
      const narrow = bottlenecks(), s = free();
      for (let i = 0, count = randInt(rng, 1, 2); i < count; i++) {
        const [x, y] = narrow.length && rng() < 0.6 ? narrow.pop() : s.pop() ?? [0, 0];
        if (x && g[y][x] === ' ') g[y][x] = 'pqr'[randInt(rng, 0, Math.max(1, cfg.colors ?? 0) - 1)];
      }
    } else if (m === 'key') {
      // locks in bottlenecks (or anywhere), keys elsewhere; now and then one key fewer than locks, so which lock to open
      // is a choice
      const narrow = bottlenecks();
      const locks = randInt(rng, 1, 2), keys = locks === 2 && rng() < 0.35 ? 1 : locks;
      for (let i = 0; i < locks; i++) {
        const [x, y] = narrow.length && rng() < 0.85 ? narrow.pop() : free()[0] ?? [0, 0];
        if (x && g[y][x] === ' ') g[y][x] = 'H';
      }
      if (!g.some((r) => r.includes('H'))) return null;
      for (let i = 0; i < keys; i++) {
        const [x, y] = free()[0] ?? [0, 0];
        if (!x) return null;
        g[y][x] = 'k';
      }
    } else if (m === 'belt') {
      // conveyor strips of two to four cells, now and then turning once; parseLevel rejects strips that loop
      for (let strips = randInt(rng, 1, 2); strips > 0; strips--) {
        const s = free();
        if (!s.length) return null;
        let [x, y] = s[0], d = randInt(rng, 0, 3), turned = false;
        for (let i = 0, len = randInt(rng, 2, 4); i < len && at(x, y) === ' '; i++) {
          if (i > 0 && !turned && rng() < 0.3) { d = d < 2 ? 2 + randInt(rng, 0, 1) : randInt(rng, 0, 1); turned = true; }
          g[y][x] = 'nswe'[d];
          x += NEIGH[d][0]; y += NEIGH[d][1];
        }
      }
    } else if (m === 'deflect') {
      // one to three deflectors, usually where things are moving anyway: at the end of an ice strip or belt, else anywhere
      const ends = [];
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        if (g[y][x] !== ' ') continue;
        if (NEIGH.some(([dx, dy]) => '~nswe'.includes(at(x - dx, y - dy)))) ends.push([x, y]);
      }
      shuffle(rng, ends);
      for (let i = 0, count = randInt(rng, 1, 3); i < count; i++) {
        const [x, y] = ends.length && rng() < 0.7 ? ends.pop() : free()[0] ?? [0, 0];
        if (x && g[y][x] === ' ') g[y][x] = rng() < 0.5 ? '/' : '\\';
      }
    } else if (m === 'exit') {
      // placed later, once the goals are known (endless-gen exitRows): where the plan without it shuts the player away
    } else if (m === 'tele') {
      const s = free();
      if (s.length < 2) return null;
      const [ax, ay] = s[0];
      const far = s.slice(1).sort((p, q) => Math.abs(q[0] - ax) + Math.abs(q[1] - ay) - Math.abs(p[0] - ax) - Math.abs(p[1] - ay));
      const [bx, by] = far[randInt(rng, 0, Math.min(3, far.length - 1))];
      g[ay][ax] = '1'; g[by][bx] = '1';
    } else if (m === 'crumble') {
      // one to three crumbling cells, mostly in bottlenecks: a passage the player can only take once, or that a box
      // has to fill before anyone can cross it again
      const narrow = bottlenecks();
      for (let i = 0, count = randInt(rng, 1, 3); i < count; i++) {
        const [x, y] = narrow.length && rng() < 0.75 ? narrow.pop() : free()[0] ?? [0, 0];
        if (x && g[y][x] === ' ') g[y][x] = ':';
      }
    } else if (m === 'latch') {
      // a door in a bottleneck (now and then an inverted one, which a latched switch shuts for good) and one or two
      // latching switches away from it: once pressed they keep it open, so the plate never has to be held
      const narrow = bottlenecks();
      if (free().length < 4) return null;
      if (!g.some((r) => r.includes('X'))) {
        const [dx, dy] = narrow.length && rng() < 0.85 ? narrow.pop() : free()[0];
        g[dy][dx] = rng() < 0.25 ? 'I' : 'X';
      }
      const door = g.flat().findIndex((c) => c === 'X' || c === 'I'), dx = door % w, dy = (door / w) | 0;
      for (let i = 0, count = randInt(rng, 1, 2); i < count; i++) {
        const [px, py] = free().find(([x, y]) => Math.abs(x - dx) + Math.abs(y - dy) > 1) ?? [0, 0];
        if (!px) return null;
        g[py][px] = 'f';
      }
    } else if (m === 'pull') {
      // one magnet, now and then two; the boxes below may then start where no push could move them
      for (let i = 0, count = rng() < 0.25 ? 2 : 1; i < count; i++) {
        const [x, y] = free()[0] ?? [0, 0];
        if (!x) return null;
        g[y][x] = 'm';
      }
    } else if (m === 'btele') {
      // a box teleporter pair: one pad where boxes pass, the other far away, often in a corner or dead end that no push
      // could reach (the goals are chosen later, so targets can end up behind the far pad)
      const s = free();
      if (s.length < 2) return null;
      const narrow = bottlenecks();
      const [ax, ay] = narrow.length && rng() < 0.5 ? narrow[0] : s[0];
      const far = s.filter(([x, y]) => x !== ax || y !== ay).sort((p, q) => Math.abs(q[0] - ax) + Math.abs(q[1] - ay) - Math.abs(p[0] - ax) - Math.abs(p[1] - ay));
      if (!far.length) return null;
      const walls = ([x, y]) => NEIGH.filter(([dx, dy]) => at(x + dx, y + dy) === '#').length;
      const pick = far.slice(0, 6).sort((p, q) => walls(q) - walls(p));
      const [bx, by] = pick[randInt(rng, 0, Math.min(2, pick.length - 1))];
      g[ay][ax] = '4'; g[by][bx] = '4';
    }
  }
  // boxes: not where they could never be pushed (wall on one side horizontally and on one side vertically)
  const stuck = ([x, y]) => (at(x - 1, y) === '#' || at(x + 1, y) === '#') && (at(x, y - 1) === '#' || at(x, y + 1) === '#');
  const spots = free().filter((c) => !stuck(c));
  if (cfg.mech.includes('pull') && rng() < 0.6) { const c = free().find(stuck); if (c) spots.unshift(c); } // a box only a pull can free
  if (spots.length < boxes) return null;
  for (let i = 0; i < boxes; i++) {
    const [x, y] = spots[i];
    g[y][x] = '$ABC'[cfg.colors ? randInt(rng, 1, cfg.colors) : 0];
  }
  // the player never starts in a laser beam
  const lit = new Set();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const di = 'UDLR'.indexOf(g[y][x]);
    if (di < 0) continue;
    const [dx, dy] = NEIGH[di];
    for (let cx = x + dx, cy = y + dy; at(cx, cy) !== '#' && !DOORS.includes(at(cx, cy)) && !'UDLR'.includes(at(cx, cy)) && !'$ABC'.includes(at(cx, cy)); cx += dx, cy += dy) lit.add(cy * w + cx);
  }
  const rest = free().filter(([x, y]) => !lit.has(y * w + x));
  if (rest.length < boxes + 2) return null; // room for the targets and to move
  const [px, py] = rest[0];
  g[py][px] = '@';
  return g.map((r) => r.join(''));
}

// Sticky targets: turns some of the plain targets of a finished level (not those under a box or the player) sticky.
// Whether the level is still solvable, and whether they matter, is for the caller to check.
// only(x, y): optional, which targets may become sticky. Returns the rows unchanged when none may.
export function stickify(rng, rows, only = () => true) {
  const cells = [];
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '.' && only(x, y)) cells.push([x, y]); });
  if (!cells.length) return rows;
  const g = rows.map((r) => r.split(''));
  shuffle(rng, cells);
  for (const [x, y] of cells.slice(0, randInt(rng, 1, cells.length))) g[y][x] = '_';
  return g.map((r) => r.join(''));
}

// ----- 3 + 4. explore, then choose goals -----
// Push distances for a single box from cell `from` to every cell (other boxes ignored, same relaxation as fast.js).
function boxDistances(L, from) {
  const C = compile(L), { nb, n } = C, { kind, aux } = L;
  const d = new Uint16Array(n).fill(0xffff), pull = L.mech.includes('pull');
  // 0-1 breadth-first: a push costs 1, a belt carrying the box on once its way is free costs nothing
  const front = [], back = [from]; // what costs nothing more is taken first
  let lo = 0;
  d[from] = 0;
  const reach = (c, dc) => { if (d[c] > dc) { d[c] = dc; back.push(c); } };
  while (front.length || lo < back.length) {
    const x = front.length ? front.pop() : back[lo++];
    if (kind[x] === 11) { // on a belt: carried on for free, as far as the belt can take it (or less)
      for (let cur = x, dir = aux[x], steps = 0; steps <= n; steps++) {
        const c = nb[cur * 4 + dir];
        if (c < 0 || kind[c] === 1 || kind[c] === 8 || (kind[c] === 4 && aux[c] !== dir) || (kind[c] === 11 && aux[c] === (dir ^ 1))) break;
        for (const y of kind[c] === 13 && L.twin[c] >= 0 ? [c, L.twin[c]] : [c]) if (d[y] > d[x]) { d[y] = d[x]; front.push(y); }
        cur = c;
        if (kind[c] === 12) dir = TURN[aux[c]][dir];
        else if (kind[c] === 11) dir = aux[c];
        else if (kind[c] !== 3) break;
      }
    }
    for (let di = 0; di < 4; di++) {
      const p = nb[x * 4 + (di ^ 1)];
      if (p < 0 || kind[p] === 1 || (kind[p] === 4 && aux[p] !== di) || (kind[x] === 4 && aux[x] !== di) || (kind[p] === 11 && L.beltBack[p] === di) || L.sticky[x]) continue;
      for (let cur = x, dir = di, steps = 0; steps <= n; steps++) {
        const c = nb[cur * 4 + dir];
        if (c < 0 || kind[c] === 1 || kind[c] === 8 || (kind[c] === 4 && aux[c] !== dir) || (kind[c] === 11 && aux[c] === (dir ^ 1))) break;
        reach(c, d[x] + 1);
        if (kind[c] === 13 && L.twin[c] >= 0) reach(L.twin[c], d[x] + 1); // or on to the twin pad
        cur = c;
        if (kind[c] === 12) dir = TURN[aux[c]][dir]; // a deflector turns it
        else if (kind[c] === 11) dir = aux[c]; // a belt carries the box on
        else if (kind[c] !== 3) break;
      }
    }
    if (pull && !L.sticky[x]) for (let di = 0; di < 4; di++) { // a pull: one cell to y, the player stepping on to z
      const y = nb[x * 4 + di], z = y < 0 ? -1 : nb[y * 4 + di];
      if (z < 0 || kind[y] === 1 || kind[y] === 8 || kind[z] === 1 || (kind[x] === 4 && aux[x] !== di) || (kind[y] === 4 && aux[y] !== di) || (kind[z] === 4 && aux[z] !== di) || (kind[y] === 11 && aux[y] === (di ^ 1))) continue;
      reach(y, d[x] + 1);
    }
  }
  return d;
}

// Returns first(i): true the first time it is called for a node with node i's boxes (a typed hash set over the box slots
// of S's nodes; filled holes and the player do not count). Up to `count` nodes.
const INF = 0xffff;
function boxSet(S, count) {
  const { pool, R } = S, B0 = S.K0; // box colours (paint) and cells
  let cap = 16;
  while (cap < count * 2) cap *= 2;
  const table = new Int32Array(cap).fill(-1), mask = cap - 1;
  return (i) => {
    const o = i * R;
    let h = 2166136261;
    for (let k = B0; k < R; k++) h = Math.imul(h ^ pool[o + k], 16777619);
    for (let slot = (h ^ (h >>> 15)) & mask; ; slot = (slot + 1) & mask) {
      const j = table[slot];
      if (j < 0) { table[slot] = i; return true; }
      let same = true;
      for (let k = B0, oj = j * R; k < R; k++) if (pool[oj + k] !== pool[o + k]) { same = false; break; }
      if (same) return false;
    }
  };
}

// rows: a level without targets. want: { minPushes, maxPushes, prefer: 'tricky' | 'plain' }, count: how many proposals.
// Returns proposals [{ rows, pushes, detour }], most promising first. pushes is exact unless a spare box makes a shortcut possible.
export function proposeGoals(rng, rows, want, { count = 3, maxStates = 60000 } = {}) {
  const L = parseLevel(rows);
  if (L.start.p < 0 || !L.start.bp.length || L.errors.some((e) => !e.startsWith('no targets'))) return []; // e.g. looping belts
  const lo = want.minPushes ?? 1, hi = want.maxPushes ?? 1e9;
  const S = new Search(L, L.start, { noGoal: true });
  const G = S.explore({ maxStates, maxDepth: hi }); // deeper nodes are never proposed
  const { w, kind } = L, startBoxes = S.boxesOf(S.root), nS = startBoxes.length;
  const startCol = new Int8Array(L.n).fill(-1); // colour of the box that starts on a cell, -1 = none
  for (const b of startBoxes) startCol[b.pos] = b.col;
  const dists = startBoxes.map((b) => boxDistances(L, b.pos));
  const { pool, R, B0, nB } = S, paint = S.paint;
  const firstOfBoxes = boxSet(S, G.count);
  // cheapest assignment of start boxes to the boxes of a node (dynamic programming over sets of start boxes)
  const BIG = 0x7fffffff, full = 1 << nS;
  let dp = new Int32Array(full), next = new Int32Array(full);
  const cands = [];
  for (let i = 1; i < G.count; i++) {
    const depth = G.depth[i];
    if (depth > hi) break; // nodes are in order of depth
    if (!firstOfBoxes(i)) continue; // same boxes, other player area: the first one found is the nearest
    if (depth < lo) continue;
    // targets must be drawable: on plain floor, and only a plain box or the player may start on a (plain) target
    const o = i * R + B0;
    let ok = true, moved = 0, boxes = 0;
    for (let k = 0; k < nB && ok; k++) {
      const pos = pool[o + k], col = S.colOf(i, k);
      if (pos === INF) continue;
      boxes++;
      if (kind[pos] !== 0 || L.paint[pos] || (pos === L.start.p && col !== 0)) ok = false;
      else if (startCol[pos] < 0) moved++;
      else if (startCol[pos] !== 0 || col !== 0) ok = false;
    }
    if (!ok || !boxes || moved < Math.min(boxes, 2) || moved < boxes - 1) continue;
    // pushes needed if boxes never got in each other's way
    dp.fill(BIG); dp[0] = 0;
    for (let k = 0; k < nB; k++) {
      const pos = pool[o + k], col = S.colOf(i, k);
      if (pos === INF) continue;
      next.fill(BIG);
      for (let mask = 0; mask < full; mask++) {
        const cost = dp[mask];
        if (cost === BIG) continue;
        for (let s = 0; s < nS; s++) {
          if (mask & (1 << s) || (!paint && startBoxes[s].col !== col)) continue;
          const d = dists[s][pos];
          if (d === 0xffff) continue;
          const m = mask | (1 << s);
          if (next[m] > cost + d) next[m] = cost + d;
        }
      }
      [dp, next] = [next, dp];
    }
    let bound = BIG;
    for (let mask = 0; mask < full; mask++) if (dp[mask] < bound) bound = dp[mask];
    if (bound === BIG) continue;
    const detour = depth - bound;
    cands.push({ i, depth, detour, rank: (want.prefer === 'plain' ? -detour : 2 * detour + depth * 0.5) + rng() * 2 });
  }
  cands.sort((a, b) => b.rank - a.rank);
  return cands.slice(0, count).map((c) => {
    const g = rows.map((r) => r.split(''));
    for (const b of S.boxesOf(c.i)) {
      const x = b.pos % w, y = (b.pos / w) | 0;
      g[y][x] = g[y][x] === '$' ? '*' : g[y][x] === '@' ? '+' : '.abc'[b.col];
    }
    return { rows: g.map((r) => r.join('')), pushes: c.depth, detour: c.detour };
  });
}
