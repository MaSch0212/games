// One level of a wanted difficulty and with the wanted extras.
//
// A board is drawn and filled with boxes, the extras go on it, and it is opened once in a random order as if every tray were
// there when it is needed. That order, shaken up a little, is the order of the trays: so the level has a way through, and the more it is
// shaken the more has to wait on the belt. Simulated games (classify.js) tell how often a player would win with a belt of each size; the
// size that comes nearest to the wanted score is taken (and the trays are shaken more or less until that is one of a good size), and trays move and trade colours, and boxes too, until it is near enough. At last the
// solver has to find a way that leaves some room.
import { compile, DX, DY, LETTERS, MAX_BOXES, MOON, placesOf, readLane, ROOM, SETS, step, writeCover, writeLane, writePart } from './board.js';
import { AIM, scoreAt, think, tierOf } from './classify.js';
import { featuresOf } from './features.js';
import { apply, happened, isWon, start, taps } from './play.js';
import { makeRng, pick, randInt, shuffle } from './random.js';
import { solve } from './solver.js';

/** Per tier: how many boxes, the board's sides, colours, lanes, the belt's size (threes), how much of an extra. */
export const PLAN = {
  1: { boxes: [6, 13], sides: [[3, 3], [4, 3], [4, 4], [5, 3], [3, 4]], colors: [3, 4], lanes: [3, 4], room: [4, 7], amount: 1 },
  2: { boxes: [13, 23], sides: [[4, 4], [5, 4], [5, 5], [4, 5], [6, 4]], colors: [4, 6], lanes: [4, 4], room: [5, 8], amount: 1 },
  3: { boxes: [20, 32], sides: [[5, 5], [6, 5], [5, 6], [6, 6], [7, 5]], colors: [5, 7], lanes: [4, 4], room: [6, 10], amount: 2 },
  4: { boxes: [27, 42], sides: [[6, 6], [7, 6], [6, 7], [7, 5]], colors: [6, 8], lanes: [4, 4], room: [7, 12], amount: 2 },
  5: { boxes: [34, 54], sides: [[7, 6], [6, 7], [7, 7]], colors: [7, 9], lanes: [4, 5], room: [8, 14], amount: 3 },
};
/** Free places the best way leaves on the belt, at least (threes), so the stars differ, and how full it gets at least, per tier: with less nothing would have to be thought over. */
const SPARE = 2, FULL = [0, 1, 2, 3, 3, 4];
/** And how many at most: were there more, nearly every win would be far from the best. */
const WIDE = 4;

/** An outline: 1 where the board is, mirrored left to right, every cell reached from the row above the funnel. */
export function drawShape(rng, w, h, want) {
  for (let i = 0; i < 60; i++) {
    const at = new Uint8Array(w * h).fill(1), gone = Math.max(0, w * h - want);
    for (let k = 0, t = 0; k < gone && t < 60; t++) {
      // corners first, then holes
      const x = rng() < 0.6 ? 0 : randInt(rng, 0, (w - 1) >> 1), y = rng() < 0.5 ? pick(rng, [0, h - 1]) : randInt(rng, 0, h - 1);
      if (!at[y * w + x]) continue;
      at[y * w + x] = 0; k++;
      if (x !== w - 1 - x) { at[y * w + w - 1 - x] = 0; k++; }
    }
    if (joined(at, w, h)) return at;
  }
  return new Uint8Array(w * h).fill(1);
}
function joined(at, w, h) {
  const seen = new Set(), todo = [];
  for (let x = 0; x < w; x++) if (at[(h - 1) * w + x]) { seen.add((h - 1) * w + x); todo.push((h - 1) * w + x); }
  if (todo.length < Math.min(2, w)) return false;
  for (const c of todo) for (let d = 0; d < 4; d++) { const o = step(c, d, w, h); if (o >= 0 && at[o] && !seen.has(o)) { seen.add(o); todo.push(o); } }
  return seen.size === at.reduce((a, b) => a + b, 0);
}

const box = (color) => ({ kind: 'box', color, mix: null, moon: false, hidden: false, arrow: -1, key: 0, geode: false, tie: -1, swap: false, half: -1 });
/** Whether a box says more than its colour, and so needs a letter. */
const special = (b) => b.hidden || b.arrow >= 0 || !!b.key || b.geode || b.tie >= 0 || b.swap || !!b.mix || b.moon;
const plain = (b) => b.kind === 'box' && !special(b) && b.half < 0;
const coverAt = (D, c) => D.covers.find((k) => placesOf(k).some(([x, y]) => y * D.W + x === c));
const cellsOf = (D, k) => { const out = []; for (let y = k.y; y < k.y + k.h; y++) for (let x = k.x; x < k.x + k.w; x++) out.push(y * D.W + x); return out; };
/** Plain boxes under nothing. */
const plains = (D) => [...D.at.keys()].filter((c) => plain(D.at[c]) && !coverAt(D, c));
const beside = (D, c) => [0, 1, 2, 3].map((d) => step(c, d, D.W, D.H));
/** Whether a doubler lies somewhere below: what stands there counts twice. */
const piped = (D, c) => { for (let o = c + D.W; o < D.at.length; o += D.W) if (D.at[o].kind === 'tube') return true; return false; };
const total = (D) => D.at.reduce((n, a) => n + (a.kind === 'box' ? 1 : a.colors?.length ?? 0), 0) + D.covers.reduce((n, k) => n + (k.layers?.join('').length ?? 0), 0);
const colorsFor = (D, rng, n) => Array.from({ length: n }, () => pick(rng, D.colors));
/** Free from the start or soon: in the last row. */
const low = (D, c) => c >= D.W * (D.H - 1);
const COVER = { count: 0, key: 0, dir: -1, layers: [] };

/** A rectangle of plain boxes, w × h of one of `sizes`. */
function rect(D, rng, sizes, ok = () => true) {
  const free = new Set(plains(D)), row = D.W;
  for (let i = 0; i < 30; i++) {
    const [w, h] = pick(rng, sizes);
    if (w > D.W || h > D.H) continue;
    const k = { ...COVER, x: randInt(rng, 0, D.W - w), y: randInt(rng, 0, D.H - h), w, h }, cells = cellsOf(D, k);
    // (something of the last row stays open, or nothing could begin)
    const open = [...D.at.keys()].filter((c) => c >= row * (D.H - 1) && free.has(c) && !cells.includes(c));
    if (cells.every((c) => free.has(c)) && open.length && ok(k, cells)) return { ...k, cells };
  }
  return null;
}
const put = (D, kind, r, more) => { const { cells, ...k } = r; D.covers.push({ ...k, kind, ...more }); return true; };

/** Puts an extra on the draft; false when it does not go. `n`: how much of it (1 to 3). */
const PUT = {
  hidden(D, rng, n) { const l = shuffle(rng, plains(D).filter((c) => !low(D, c))).slice(0, 1 + Math.ceil(D.n * 0.09 * n)); l.forEach((c) => { D.at[c].hidden = true; }); return l.length > 0; },
  feeder(D, rng, n) {
    let k = 0;
    for (const c of shuffle(rng, plains(D))) {
      if (k >= Math.min(n, 1 + D.n / 12)) break;
      const dirs = [0, 1, 2, 3].filter((d) => { const o = beside(D, c)[d]; return o >= 0 && plain(D.at[o]) && !coverAt(D, o); });
      if (!dirs.length || D.at[c].kind !== 'box') continue;
      // rather at the edge or against a wall, pointing in
      if (rng() < 0.6 && beside(D, c).every((o) => o >= 0 && D.at[o].kind !== 'wall')) continue;
      D.at[c] = { kind: 'feeder', dir: pick(rng, dirs), colors: colorsFor(D, rng, randInt(rng, 2, D.n < 10 ? 2 : 4)) };
      k++;
    }
    return k > 0;
  },
  gear(D, rng) {
    const l = plains(D).filter((c) => beside(D, c).filter((o) => o >= 0 && plain(D.at[o])).length >= 2);
    if (!l.length) return false;
    D.at[pick(rng, l)] = { kind: 'gear', dir: -1, colors: colorsFor(D, rng, randInt(rng, 3, D.n < 10 ? 3 : 6)) };
    return true;
  },
  chest(D, rng) {
    const l = plains(D).filter((c) => !low(D, c));
    if (!l.length || D.n < 5) return false;
    D.at[pick(rng, l)] = { kind: 'chest', dir: -1, colors: colorsFor(D, rng, randInt(rng, 2, Math.max(2, Math.min(6, Math.floor(D.n / 4))))) };
    return true;
  },
  veiled(D) { D.veiled = true; return true; },
  coupled(D, rng, n) { D.coupled = n; return D.lanes > 1; },
  tied(D, rng, n) {
    let k = 0;
    for (const c of shuffle(rng, plains(D))) {
      if (k >= n + (D.n > 20 ? 1 : 0)) break;
      const o = pick(rng, beside(D, c).filter((x) => x >= 0 && plain(D.at[x]) && !coverAt(D, x) && D.at[x].color !== D.at[c].color).concat(-1));
      if (o < 0 || !plain(D.at[c])) continue;
      D.at[c].tie = o; D.at[o].tie = c; k++;
    }
    return k > 0;
  },
  arrow(D, rng, n) {
    let k = 0;
    for (const c of shuffle(rng, plains(D))) {
      if (k >= n + Math.floor(D.n / 12)) break;
      const dirs = [0, 1, 2, 3].filter((d) => { const o = beside(D, c)[d]; return o >= 0 && (D.at[o].kind === 'box' || D.at[o].kind === 'empty') && D.at[o].arrow !== (d + 2) % 4; });
      // (straight down is what most boxes do anyway)
      const list = dirs.filter((d) => d !== 2 || rng() < 0.3);
      if (!list.length) continue;
      D.at[c].arrow = pick(rng, list); k++;
    }
    return k > 0;
  },
  plate(D, rng, n) {
    let k = 0;
    for (let i = 0; i < Math.min(2, n); i++) {
      const r = rect(D, rng, D.n < 14 ? [[1, 1], [2, 1]] : [[2, 1], [3, 1], [2, 2], [1, 2], [3, 2]]);
      if (r) { const rest = SETS * (total(D) - r.cells.length); k += +put(D, 'p', r, { count: Math.max(3, Math.round(rest * (0.15 + 0.4 * rng()))) }); }
    }
    return k > 0;
  },
  tube(D, rng) {
    // mostly two or three cells wide, at times one or four, but never the whole row: it is no way out, so there must be one
    // beside it; something to double stands above it
    const ok = (c) => plain(D.at[c]) && !coverAt(D, c), wide = Math.min(D.W - 1, pick(rng, [1, 1, 2, 2, 2, 3, 3, 4]));
    for (let w = wide; w > 0; w--) {
      const l = [...D.at.keys()].filter((c) => {
        const x = c % D.W, row = c - x;
        if (c < D.W || x + w > D.W) return false;
        const cells = Array.from({ length: w }, (_, i) => c + i);
        return cells.every((o) => ok(o) && D.at[o - D.W].kind !== 'feeder' && (low(D, c) || ok(o + D.W))) && cells.some((o) => ok(o - D.W))
          && Array.from({ length: D.W }, (_, i) => row + i).some((o) => !cells.includes(o) && D.at[o].kind !== 'wall' && D.at[o].kind !== 'tube');
      });
      if (!l.length) continue;
      const c = pick(rng, l);
      for (let o = c; o < c + w; o++) D.at[o] = { kind: 'tube' };
      return true;
    }
    return false;
  },
  chain(D, rng, n) {
    let k = 0;
    for (const key of n > 1 && D.n > 16 ? [1, 2] : [1]) {
      const r = rect(D, rng, D.n < 14 ? [[1, 1], [2, 1]] : [[1, 1], [2, 1], [1, 2], [2, 2]]);
      const l = plains(D).filter((c) => !r?.cells.includes(c));
      if (!r || l.length < 2) break;
      put(D, 'l', r, { key }); D.at[pick(rng, l)].key = key; k++;
    }
    return k > 0;
  },
  crate(D, rng) {
    const around = (k, cells) => new Set(cells.flatMap((c) => beside(D, c)).filter((o) => o >= 0 && !cells.includes(o) && D.at[o].kind === 'box')).size;
    const r = rect(D, rng, D.n < 12 ? [[2, 1], [1, 2]] : [[2, 2], [2, 2], [3, 1], [2, 1]], (k, cells) => around(k, cells) >= 2);
    return !!r && put(D, 'c', r, { count: Math.min(around(r, r.cells), randInt(rng, 2, 3)) });
  },
  glass(D, rng, n) {
    let k = 0;
    for (let i = 0; i < n + 1; i++) {
      const r = rect(D, rng, [[1, 1]], (_, cells) => beside(D, cells[0]).filter((o) => o >= 0 && D.at[o].kind === 'box').length >= 2);
      if (r) k += +put(D, 'g', r, { count: 2 });
    }
    return k > 0;
  },
  bolt(D, rng, n) {
    let k = 0;
    for (let i = 0; i < Math.min(2, n); i++) {
      const dir = randInt(rng, 0, 3);
      const beyond = (r) => step(dir === 0 || dir === 3 ? r.cells[0] : r.cells.at(-1), dir, D.W, D.H);
      const r = rect(D, rng, dir % 2 ? [[2, 1], [3, 1]] : [[1, 2], [1, 3]], (q, cells) => { const o = beyond({ cells }); return o >= 0 && D.at[o].kind === 'box'; });
      if (r) k += +put(D, 'b', r, { dir });
    }
    return k > 0;
  },
  stack(D, rng) {
    const r = rect(D, rng, D.n < 12 ? [[1, 1], [2, 1]] : [[2, 2], [2, 1], [2, 2]]);
    return !!r && put(D, 's', r, { layers: Array.from({ length: D.n > 24 && rng() < 0.4 ? 2 : 1 }, () => colorsFor(D, rng, r.cells.length).join('')) });
  },
  lock(D, rng, n) { const l = shuffle(rng, plains(D)).slice(0, Math.min(n, 3)); l.forEach((c) => { D.at[c].key = 3; }); return l.length > 0; },
  gate(D, rng, n) {
    let k = 0;
    for (let i = 0; i < Math.min(2, n); i++) { const r = rect(D, rng, D.n < 14 ? [[1, 1], [2, 1]] : [[1, 1], [2, 1], [1, 2], [2, 2], [3, 1]]); if (r) k += +put(D, 'd', r, { shut: rng() < 0.6 }); }
    return k > 0;
  },
  chameleon(D, rng, n) {
    const l = shuffle(rng, plains(D).filter((c) => !piped(D, c))).slice(0, Math.min(5, n + 1 + (D.n > 20 ? 1 : 0)));
    if (l.length < 2 || new Set(l.map((c) => D.at[c].color)).size < 2) return false;
    l.forEach((c) => { D.at[c].swap = true; });
    return true;
  },
  big(D, rng, n) {
    const ok = (c) => c < D.at.length && plain(D.at[c]) && !coverAt(D, c) && !piped(D, c);
    let k = 0;
    for (const c of shuffle(rng, plains(D))) {
      if (k >= n + Math.floor(D.n / 20)) break;
      const down = rng() < 0.4, half = down ? c + D.W : c + 1;
      if (!ok(c) || !ok(half) || (!down && half % D.W === 0)) continue;
      D.at[c].half = half; D.at[half] = { kind: 'half', down }; k++;
    }
    return k > 0;
  },
  parcel(D, rng, n) {
    let k = 0;
    for (let i = 0; i < Math.min(2, n); i++) {
      const r = rect(D, rng, D.n < 14 ? [[1, 1], [2, 1]] : [[2, 1], [1, 2], [2, 2], [2, 2]]);
      if (!r) break;
      const many = new Map();
      D.at.forEach((a, c) => { if (a.kind === 'box' && !a.swap && !r.cells.includes(c)) many.set(a.color, (many.get(a.color) ?? 0) + 1); });
      const [color, most] = pick(rng, [...many]);
      k += +put(D, 'k', r, { color, count: randInt(rng, 1, Math.min(3, most)) });
    }
    return k > 0;
  },
  mixed(D, rng, n) {
    if (D.colors.length < 3) return false;
    const l = shuffle(rng, plains(D)).slice(0, 1 + n + Math.floor(D.n / 14));
    l.forEach((c) => { D.at[c].mix = shuffle(rng, D.colors.filter((k) => k !== D.at[c].color)).slice(0, 2); });
    return l.length > 0;
  },
  moon(D, rng, n) { const l = shuffle(rng, plains(D)).slice(0, Math.min(3, n + 1)); l.forEach((c) => { D.at[c].moon = true; }); return l.length > 1; },
  roller(D, rng, n) {
    let k = 0;
    for (let i = 0; i < Math.min(2, n); i++) {
      const flat = rng() < 0.5, sizes = D.n < 14 ? [2, 3] : [3, 3, 4], r = rect(D, rng, sizes.map((s) => (flat ? [s, 1] : [1, s])));
      if (r) k += +put(D, 'r', r, { dir: flat ? pick(rng, [1, 3]) : pick(rng, [0, 2]) });
    }
    return k > 0;
  },
  wool(D, rng, n) { const l = shuffle(rng, plains(D)).slice(0, Math.min(n, 3)); l.forEach((c, i) => { D.at[c].key = 4 + i; }); return l.length > 0; },
  icy(D, _, n) { D.icy = n; return D.lanes > 1; },
  duo(D, _, n) { D.duo = n; return D.colors.length > 1; },
  cat(D, rng, n) {
    const free = new Set(plains(D)), want = 2 + randInt(rng, 1, Math.min(4, n + 1));
    for (const c of shuffle(rng, [...free])) {
      const trail = [c], steps = [];
      while (trail.length < want) {
        const dirs = [0, 1, 2, 3].filter((d) => { const o = beside(D, trail.at(-1))[d]; return free.has(o) && !trail.includes(o); });
        if (!dirs.length) break;
        const d = pick(rng, dirs), l = trail.at(-1);
        steps.push(d); trail.push(l + DX[d] + DY[d] * D.W);
      }
      if (trail.length > 2) return put(D, 'n', { ...COVER, x: c % D.W, y: Math.floor(c / D.W), w: 1, h: 1, cells: trail }, { steps });
    }
    return false;
  },
  geode(D, rng, n) { const l = shuffle(rng, plains(D).filter((c) => !low(D, c))).slice(0, n + 1); l.forEach((c) => { D.at[c].geode = true; }); return l.length > 0; },
};

const clone = (D) => ({ ...D, at: D.at.map((a) => ({ ...a })), covers: D.covers.map((k) => ({ ...k })) });

/** The board a draft stands for (board.js has the format), without trays. */
export function toBoard(D) {
  const own = [...D.at.keys()].filter((c) => ['feeder', 'gear', 'chest'].includes(D.at[c].kind) || (D.at[c].kind === 'box' && special(D.at[c])));
  if (own.length > LETTERS.length) return null;
  const letter = new Map(own.map((c, i) => [c, LETTERS[i]])), rows = [];
  for (let y = 0; y < D.H; y++) rows.push(D.at.slice(y * D.W, y * D.W + D.W).map((a, x) => letter.get(y * D.W + x) ?? { wall: '#', empty: '.', tube: '=', half: a.down ? '|' : '-' }[a.kind] ?? String(a.color)).join(''));
  const parts = own.map((c) => { const a = D.at[c]; return writePart(a.kind === 'box' ? { ...a, letter: letter.get(c), tie: a.tie >= 0 ? letter.get(a.tie) : '' } : { letter: letter.get(c), gives: a.kind, dir: a.dir, colors: a.colors }); });
  return { rows, parts, covers: D.covers.map(writeCover), lanes: [], room: 0 };
}

/** A first draft: outline, colours, extras. */
function draft(rng, plan, features, shape) {
  const [W, H] = shape ? [shape.w, shape.h] : pick(rng, plan.sides), boxes = randInt(rng, ...plan.boxes);
  // the extras bring boxes of their own
  const more = features.reduce((n, f) => n + ({ feeder: 2 * plan.amount, gear: 3, chest: 2, stack: 3 }[f] ?? 0), 0);
  const at = shape?.at ?? drawShape(rng, W, H, Math.max(Math.min(4, plan.boxes[1]), boxes - Math.min(more, boxes >> 1)));
  const D = { W, H, n: boxes, covers: [], lanes: randInt(rng, ...plan.lanes), veiled: false, coupled: 0, icy: 0, duo: 0, uneven: rng() < 0.35 ? randInt(rng, 2, 6) : 0, colors: shuffle(rng, [1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, randInt(rng, ...plan.colors)) };
  // colours lie together more or less
  const near = rng() * 0.45;
  D.at = [];
  for (let c = 0; c < W * H; c++) {
    if (!at[c]) { D.at.push({ kind: 'wall' }); continue; }
    const l = [c % W ? D.at[c - 1] : null, D.at[c - W]].filter((a) => a?.kind === 'box');
    D.at.push(box(l.length && rng() < near ? pick(rng, l).color : pick(rng, D.colors)));
  }
  D.n = total(D);
  for (const f of features) {
    let ok = false;
    for (let i = 0; i < 12 && !ok; i++) { const T = clone(D); if (PUT[f](T, rng, randInt(rng, 1, plan.amount)) && opens(T)) { Object.assign(D, T); ok = true; } }
    if (!ok) return null;
  }
  return D;
}

/** The boxes in an order they can be opened in when no tray is ever missing ([what it pours, what it carries]), or null when some never can; what has to wait must do so from the start (`any`: or not). */
function rollout(B, rng, any = false) {
  let S = start(B);
  if (!any && (B.covers.some((k, i) => k.kind !== 's' && k.kind !== 'd' && !S.a[B.cov + i]) || (B.cat >= 0 && S.a[B.cov + B.cat] !== 1) || S.a[B.out] || B.givers.some((g, i) => g.kind === 'chest' && S.a[B.giv + i]))) return null;
  const out = [];
  while (!isWon(B, S)) {
    const l = taps(B, S);
    if (!l.length) return null;
    const ev = happened();
    S = apply(B, S, pick(rng, l), ev);
    for (const o of ev.opened) out.push([o.pours.filter(([color]) => color !== MOON), B.boxes[o.box].key]);
  }
  return out;
}
function opens(D) {
  if (total(D) > MAX_BOXES) return false;
  const l = toBoard(D), B = l && compile(l, { free: true });
  return !!B && !B.errors && !!rollout(B, makeRng(1));
}

/** The trays for a board: in the order `order` needs them, shaken. `uneven`: how many trays more than another a lane may have at any time. */
export function deal(rng, order, { lanes, shake, veiled = false, coupled = 0, uneven = 0, icy = 0, duo = 0 }) {
  const list = [], locks = [], balls = [];
  order.forEach(([pours, key], i) => { let k = 0; for (const [color, sets] of pours) for (let j = 0; j < sets; j++) list.push({ color, two: 0, at: i + rng() * shake + 0.01 * k++ }); if (key === 3) locks.push(i); else if (key > 3) balls.push([i, key - 3]); });
  list.sort((a, b) => a.at - b.at);
  // two that are needed at about the same time become one for both
  if (duo) {
    let k = 0;
    for (let i = 0; i < 40 && k < duo + Math.floor(list.length / 30); i++) {
      const a = randInt(rng, 0, list.length - 2), b = list.findIndex((t, j) => j > a && j < a + 6 && !t.two && t.color !== list[a].color);
      if (list[a].two || b < 0) continue;
      list[b].two = list[a].color; list.splice(a, 1); k++;
    }
    if (!k) return null;
  }
  const out = Array.from({ length: lanes }, () => []);
  for (const t of list) { const least = Math.min(...out.map((l) => l.length)); pick(rng, out.filter((l) => l.length <= least + (uneven ? randInt(rng, 0, uneven) : rng() < 0.15 ? 1 : 0))).push({ color: t.color, two: t.two, at: t.at, hidden: false, lock: false, ice: false, wool: 0, link: '' }); }
  const bare = (t) => !!t && !t.lock && !t.ice && !t.wool && !t.link;
  // a lock comes to the front after its key could be there
  for (const i of locks) {
    const l = out.flat().filter((t) => !t.lock && t.at > i + 0.5), all = l.length ? l : out.map((x) => x.at(-1)).filter((t) => t && !t.lock);
    if (!all.length) return null;
    all.sort((a, b) => a.at - b.at);
    all[Math.floor(rng() * Math.min(all.length, 8))].lock = true;
  }
  // wool over one to three in a row, that a player gets to when its ball could be there
  for (const [i, wool] of balls) {
    const all = out.flatMap((l) => l.flatMap((t, j) => (bare(t) ? [[l, j]] : []))), later = all.filter(([l, j]) => l[j].at > i + 0.5).sort((p, q) => p[0][p[1]].at - q[0][q[1]].at);
    if (!all.length) return null;
    const [l, j] = later.length ? later[Math.floor(rng() * Math.min(later.length, 6))] : all.sort((p, q) => q[1] - p[1])[0];
    for (let k = j, n = randInt(rng, 1, 3); k < j + n && bare(l[k]); k++) l[k].wool = wool;
  }
  if (icy) {
    // where lanes beside it still have what thaws it
    const l = shuffle(rng, out.flatMap((x, i) => x.flatMap((t, j) => (j > 0 && bare(t) && [i - 1, i + 1].some((o) => out[o]?.length > j + 2) ? [t] : [])))).slice(0, icy + 1 + Math.floor(list.length / 40));
    if (!l.length) return null;
    l.forEach((t) => { t.ice = true; });
  }
  if (coupled) {
    const last = new Array(lanes).fill([-1, -1]);
    let k = 0;
    for (let i = 0; i < 40 && k < Math.min(8, coupled + Math.floor(list.length / 40)); i++) {
      const l = randInt(rng, 0, lanes - 2), a = randInt(rng, 1, 1 + Math.floor((out[l].length - 1) * 0.8)), b = a + randInt(rng, -1, 1), p = out[l][a], q = out[l + 1][b];
      if (!bare(p) || !bare(q) || b < 1) continue;
      // two pairs between the same lanes may not cross, or neither could ever be filled
      if (last.some(([x, y, z]) => x === l && (a - y) * (b - z) <= 0)) continue;
      p.link = q.link = String.fromCharCode(97 + k++);
      last.push([l, a, b]);
    }
    if (!k) return null;
  }
  if (veiled) { const l = shuffle(rng, out.flatMap((x) => x.slice(1)).filter((t) => !t.lock && !t.ice && !t.wool)).slice(0, Math.max(2, Math.ceil(list.length * (0.12 + 0.25 * rng())))); if (!l.length) return null; l.forEach((t) => { t.hidden = true; }); }
  return out.map(writeLane);
}

/** Trays for a board somebody drew (the Workshop): { lanes }, or { errors } where it cannot be opened to its end. @param {import('./types').Layout} level */
export function dealTo(level, { lanes = 4, shake = 4, veiled = false, coupled = 0, seed = 1 } = {}) {
  const B = compile(level, { free: true }), rng = makeRng(seed);
  if (B.errors) return { errors: B.errors };
  for (let i = 0; i < 20; i++) {
    const order = rollout(B, rng, true), list = order && deal(rng, order, { lanes, shake, veiled, coupled });
    if (list && !compile({ ...level, lanes: list, room: ROOM[1] }, { now: true }).errors) return { lanes: list };
    if (!order) break;
  }
  return { errors: ['closed'] };
}

/** A plain tray somewhere else, in its lane or another one, as an author may drag it (joined and locked ones and those under wool stay: their places belong to others). */
function moveTray(level, rng) {
  const lanes = level.lanes.map(readLane), from = pick(rng, lanes.flatMap((x, i) => (x.length > 1 ? x.flatMap((t, j) => (t.lock || t.link || t.wool ? [] : [[i, j]])) : [])).concat([[-1, -1]]));
  if (from[0] < 0) return null;
  const [t] = lanes[from[0]].splice(from[1], 1), to = lanes[randInt(rng, 0, lanes.length - 1)];
  to.splice(Math.max(0, Math.min(to.length, from[1] + randInt(rng, -5, 5))), 0, t);
  return { ...level, lanes: lanes.map(writeLane) };
}

/** One small change of a finished level that keeps its trays and marbles even: a tray moves to any other place, or two trays or two boxes trade colours. */
function change(level, rng) {
  const kind = rng();
  if (kind < 0.25) return moveTray(level, rng);
  if (kind < 0.7) {
    const lanes = level.lanes.map((l) => readLane(l).map((t) => t)), l = lanes.flatMap((x, i) => x.map((t, j) => [i, j]));
    const [i, j] = pick(rng, l), p = lanes[i][j], [a, b] = pick(rng, l.filter(([x, y]) => Math.abs(y - j) <= 4 && lanes[x][y].color !== p.color).concat([[-1, -1]]));
    if (a < 0) return null;
    const q = lanes[a][b], c = p.color;
    p.color = q.color; q.color = c;
    return { ...level, lanes: lanes.map(writeLane) };
  }
  const spots = level.rows.flatMap((r, y) => [...r].map((ch, x) => [x, y, ch])).filter(([x, y, ch]) => ch >= '1' && ch <= '9' && !level.rows.some((r, k) => k > y && r[x] === '=') && level.rows[y][x + 1] !== '-' && level.rows[y + 1]?.[x] !== '|');
  if (spots.length < 2) return null;
  const [p, q] = shuffle(rng, spots);
  if (p[2] === q[2]) return null;
  const rows = level.rows.map((r) => [...r]);
  rows[p[1]][p[0]] = q[2]; rows[q[1]][q[0]] = p[2];
  return { ...level, rows: rows.map((r) => r.join('')) };
}

/** How far from the wanted score a level may be. */
const DONE = 0.6;

/**
 * A level of `tier` with exactly `features`: { level, rating, par, solution, exact, off } or null when none was found in the time.
 * `exact`: it is of the tier.
 *   shape: a board drawn already ({ w, h, at }); aim: the score; beam: how wide the last search is
 * @param {{ tier: number, features?: string[], seed?: number, timeMs?: number, aim?: number, plan?: import('./types').Plan, shape?: any, beam?: number }} opts
 * @returns {import('./types').Generated | null}
 */
export function generate({ tier, features = [], seed = 1, timeMs = 10000, aim = AIM[tier - 1], plan = PLAN[tier], shape = null, beam = 300 }) {
  const rng = makeRng(seed), t0 = Date.now(), over = () => Date.now() - t0 > timeMs;
  let best = null;
  /** The level with the belt that comes nearest to the aim. */
  const look = (level, only = 0) => {
    const B = compile({ ...level, room: ROOM[1] }, { now: true });
    if (B.errors) return null;
    const peaks = think(B), have = featuresOf(B);
    if (features.some((f) => !have.includes(f))) return null;
    let room = 0, score = 0, off = Infinity;
    for (let r = only || plan.room[1]; r >= (only || plan.room[0]); r--) { const s = scoreAt(B, peaks, r, have), o = Math.abs(s - aim) + (tierOf(s) === tier ? 0 : 1); if (o < off) { off = o; room = r; score = s; } }
    return { level: { ...level, room }, off, rating: { score: Math.round(score * 100) / 100, tier: tierOf(score), features: have } };
  };
  while (!over()) {
    const D = draft(rng, plan, features, shape), board = D && toBoard(D), F = board && compile(board, { free: true });
    if (!F || F.errors) continue;
    let cur = null;
    // shaken so much that a belt of this size gives the score
    const size = randInt(rng, ...plan.room);
    for (let i = 0, shake = 1 + D.n / 10, by = 1.7; i < 9 && !over(); i++) {
      const order = rollout(F, rng), lanes = order && deal(rng, order, { lanes: D.lanes, shake, veiled: D.veiled, coupled: D.coupled, icy: D.icy, duo: D.duo, uneven: D.uneven });
      const n = lanes && look({ ...board, lanes }, size);
      if (!n) continue;
      if (!cur || n.off < cur.off) cur = n;
      if (cur.off < DONE) break;
      if (n.rating.score < aim) shake = Math.min(shake * by, D.n); else shake /= by;
      by = 1 + (by - 1) * 0.8;
    }
    if (!cur) continue;
    for (let i = 0, bad = 0; i < 60 && bad < 20 && cur.off >= DONE && !over(); i++) {
      const l = change(cur.level, rng), n = l && look(l);
      if (n && n.off <= cur.off) { if (n.off < cur.off - 0.05) bad = 0; cur = n; } else bad++;
    }
    if (best && best.off <= cur.off) continue;
    const { room } = cur.level, B = compile(cur.level, { now: true }), r = solve(B, undefined, { beam });
    // (a level so small that its belt never fills cannot leave more)
    if (r.status !== 'solved' || r.peak > Math.max(1, room - (tier > 1 ? SPARE : 1)) || r.peak < (plan.full ?? FULL[tier]) || (tier > 1 && room - r.peak > WIDE)) continue;
    best = { ...cur, par: Math.max(1, r.peak * 3), solution: r.taps, exact: cur.rating.tier === tier };
    if (best.exact && best.off < DONE) break;
  }
  return best;
}
