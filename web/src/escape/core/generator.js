// One level of a wanted difficulty and with the wanted extras.
//
// A field is drawn, exits are cut into its wall and blocks are packed in, dense enough that they stand in each other's
// way; the extras go on top. Then the draft is changed a little again and again (a block moved, swapped, recoloured,
// taken out or put in, an exit shifted) and solved each time: a change that brings it nearer to the wanted score stays
// (hill climbing, with a step back now and then). At last every extra has to matter: without it the level must be another
// one, else the next draft is tried.
import { compile, DX, DY, LETTERS, PLAIN_EXIT, writeExit, writeKind } from './board.js';
import { AIM, featuresOf, rate, tierOf } from './classify.js';
import { drawField, OUTLINES } from './fields.js';
import { reach, start } from './play.js';
import { makeRng, pick, randInt, shuffle } from './random.js';
import { solve } from './solver.js';

// block shapes as rows, with how often each is drawn; every one is turned and mirrored at random
const SHAPES = [
  [['#'], 5], [['##'], 16], [['###'], 13], [['##', '#.'], 14], [['##', '##'], 9], [['###', '#..'], 8], [['###', '.#.'], 6],
  [['##.', '.##'], 5], [['####'], 4], [['###', '###'], 3], [['###', '#.#'], 2], [['.#.', '###', '.#.'], 2], [['###', '#..', '#..'], 2], [['##', '##', '#.'], 3],
];
const WEIGHT = SHAPES.reduce((n, [, w]) => n + w, 0);

function drawShape(rng, big) {
  let r = rng() * WEIGHT, rows = SHAPES[1][0];
  for (const [s, w] of SHAPES) if ((r -= w) < 0) { rows = s; break; }
  let cells = rows.flatMap((row, y) => [...row].map((c, x) => [x, y, c])).filter(([, , c]) => c === '#').map(([x, y]) => [x, y]);
  if (cells.length > big) return drawShape(rng, big);
  for (let i = randInt(rng, 0, 3); i > 0; i--) cells = cells.map(([x, y]) => [-y, x]);
  if (rng() < 0.5) cells = cells.map(([x, y]) => [-x, y]);
  const x0 = Math.min(...cells.map((c) => c[0])), y0 = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - x0, y - y0]);
}

/** Per tier: how large a field is, how many colours it has, how full it is, the largest block. */
export const PLAN = {
  1: { sides: [[4, 4], [5, 4], [4, 5], [5, 5]], colors: [2, 3], fill: [0.45, 0.62], big: 4 },
  2: { sides: [[5, 5], [6, 5], [5, 6], [6, 6]], colors: [3, 4], fill: [0.55, 0.72], big: 4 },
  3: { sides: [[6, 6], [6, 7], [7, 6], [7, 7]], colors: [3, 5], fill: [0.62, 0.78], big: 5 },
  4: { sides: [[6, 7], [7, 7], [7, 8], [8, 7]], colors: [4, 6], fill: [0.66, 0.82], big: 5 },
  5: { sides: [[7, 7], [7, 8], [8, 8], [8, 9]], colors: [4, 7], fill: [0.68, 0.84], big: 6 },
};

/** The places in the wall an exit can be cut into: runs of cells with floor on one side and no floor behind. */
function rims(D) {
  const { W, H, floor } = D, out = [];
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && floor[y * W + x];
  for (const d of [0, 1, 2, 3]) { // d: the way out
    const across = d % 2 === 0;
    for (let a = 0; a < (across ? H : W); a++) {
      let run = [];
      for (let i = 0; i <= (across ? W : H); i++) {
        const x = across ? i : a, y = across ? a : i;
        const ok = i < (across ? W : H) && !on(x, y) && on(x - DX[d], y - DY[d]) && !on(x + DX[d], y + DY[d]);
        if (ok) run.push(y * W + x);
        else { if (run.length) out.push({ dir: d, cells: run }); run = []; }
      }
    }
  }
  return out;
}

const near = (D, a, b) => { const dx = Math.abs((a % D.W) - (b % D.W)), dy = Math.abs(((a / D.W) | 0) - ((b / D.W) | 0)); return dx + dy <= 1; };
function addExit(D, rng, color, len) {
  for (const r of shuffle(rng, rims(D))) {
    const l = Math.min(len, r.cells.length);
    if (l < Math.min(2, len) && rng() < 0.8) continue;
    const at = randInt(rng, 0, r.cells.length - l), cells = r.cells.slice(at, at + l);
    // side by side, two exits of one colour would be one
    if (D.exits.some((e) => e.cells.some((a) => cells.some((b) => (e.color === color || e.other === color ? near(D, a, b) : a === b))))) continue;
    const e = { ...PLAIN_EXIT, cells, dir: r.dir, color };
    D.exits.push(e);
    return e;
  }
  return null;
}

const width = (block, dir, W) => new Set(block.cells.map((c) => (dir % 2 ? (c / W) | 0 : c % W))).size;
/** Whether a block of `color` has an exit it fits through. */
const fits = (D, block, color) => D.exits.some((e) => (e.color === color || e.other === color) && (!block.axis || (block.axis === 'h') === (e.dir % 2 === 1)) && width(block, e.dir, D.W) <= e.cells.length);

const taken = (D) => { const t = new Uint8Array(D.W * D.H); D.blocks.forEach((b) => b.cells.forEach((c) => { t[c] = 1; })); return t; };
const placeable = (D, cells, t, color) => cells.every((c) => D.floor[c] && !t[c] && !D.paint[c] && (!D.mat[c] || D.mat[c] === color));

/** Puts one more block in, where there is room; false when none was found. */
function addBlock(D, rng, tries = 40) {
  if (D.blocks.length >= 30) return false;
  const t = taken(D), free = [...D.floor.keys()].filter((c) => D.floor[c] && !t[c]);
  if (!free.length) return false;
  for (let i = 0; i < tries; i++) {
    const at = pick(rng, free), cells = drawShape(rng, D.big).map(([x, y]) => at + y * D.W + x);
    const color = pick(rng, D.colors);
    if (!placeable(D, cells, t, color)) continue;
    const b = { cells, color, inner: 0, ice: 0, fuse: 0, crate: 0, axis: '', key: false, lock: false };
    if (!D.paints.includes(color) && !fits(D, b, color)) continue;
    D.blocks.push(b);
    return true;
  }
  return false;
}

const plain = (b) => b.color && !b.inner && !b.ice && !b.fuse && !b.axis && !b.key && !b.lock;
/** A coloured block without an extra yet. */
const onePlain = (D, rng, ok = () => true) => { const l = D.blocks.filter((b) => plain(b) && ok(b)); return l.length ? pick(rng, l) : null; };
const colored = (D) => D.blocks.filter((b) => b.color).length;
/** After how many blocks something may thaw or open. */
const after = (D, rng) => randInt(rng, 1, Math.max(1, Math.min(9, Math.floor(colored(D) * 0.7))));

/** Puts an extra on the draft; false when it does not go. `n`: how much of it (1 to 3). */
const PUT = {
  stone(D, rng, n) { let k = 0; for (let i = 0; i < n; i++) { const b = onePlain(D, rng); if (b && colored(D) > 2) { b.color = 0; k++; } } return k > 0; },
  arrow(D, rng, n) {
    let k = 0;
    for (let i = 0; i < n + 1; i++) {
      const b = onePlain(D, rng);
      if (!b) break;
      b.axis = pick(rng, ['h', 'v']);
      if (!fits(D, b, b.color)) b.axis = b.axis === 'h' ? 'v' : 'h';
      if (fits(D, b, b.color)) k++; else b.axis = '';
    }
    return k > 0;
  },
  ice(D, rng, n) { if (colored(D) < 3) return false; let k = 0; for (let i = 0; i < n; i++) { const b = onePlain(D, rng); if (b) { b.ice = after(D, rng); k++; } } return k > 0; },
  crate(D, rng, n) { let k = 0; for (let i = 0; i < n; i++) { const b = onePlain(D, rng); if (b && colored(D) > 2) { b.color = 0; b.crate = after(D, rng); k++; } } return k > 0; },
  layer(D, rng, n) {
    let k = 0;
    for (let i = 0; i < n; i++) { const b = onePlain(D, rng); if (!b) break; const c = shuffle(rng, D.colors.filter((x) => x !== b.color && !D.paints.includes(x) && fits(D, b, x)))[0]; if (c) { b.inner = c; k++; } }
    return k > 0;
  },
  lock(D, rng, n) { const key = onePlain(D, rng); if (!key) return false; key.key = true; let k = 0; for (let i = 0; i < Math.min(2, n); i++) { const b = onePlain(D, rng); if (b) { b.lock = true; k++; } } return k > 0; },
  shutter(D, rng) { const e = D.exits.filter(simple); if (!e.length) return false; pick(rng, e).shutter = pick(rng, ['o', 'c']); return true; },
  frost(D, rng) { const e = D.exits.filter(simple); if (!e.length || colored(D) < 3) return false; pick(rng, e).ice = after(D, rng); return true; },
  // the keys are on blocks that do not need the locked exit
  latch(D, rng, n) {
    const e = pick(rng, D.exits);
    if (!simple(e)) return false;
    e.lock = true;
    for (let i = 0; i < n; i++) { const b = onePlain(D, rng, (x) => x.color !== e.color); if (b) b.key = true; }
    return D.blocks.some((b) => b.key);
  },
  // two colours share one exit: the other colour's own goes
  change(D, rng) {
    if (D.exits.length < 2) return false;
    const [e, gone] = shuffle(rng, D.exits.filter(simple));
    if (!gone || gone.color === e.color) return false;
    e.other = gone.color;
    D.exits.splice(D.exits.indexOf(gone), 1);
    return D.blocks.every((b) => !b.color || D.paints.includes(b.color) || (fits(D, b, b.color) && (!b.inner || fits(D, b, b.inner))));
  },
  // a second exit of a colour, and one of the two is worn out before all have left
  count(D, rng) {
    const e = pick(rng, D.exits), many = D.blocks.filter((b) => b.color === e.color).length;
    if (!simple(e) || many < 2) return false;
    if (!D.exits.some((x) => x !== e && x.color === e.color) && !addExit(D, rng, e.color, e.cells.length)) return false;
    e.count = randInt(rng, 1, Math.min(3, many - 1));
    return true;
  },
  mat(D, rng, n) {
    const t = taken(D), color = pick(rng, D.colors.filter((c) => !D.paints.includes(c)));
    const own = new Set(D.blocks.filter((b) => b.color === color).flatMap((b) => b.cells));
    return patch(D, rng, randInt(rng, 2, 2 + 2 * n), (c) => (!t[c] || own.has(c)) && !D.paint[c], (c) => { D.mat[c] = color; });
  },
  // a colour without an exit: its blocks have to be painted first
  paint(D, rng, n) {
    const t = taken(D), color = pick(rng, D.colors);
    if (!patch(D, rng, randInt(rng, 1, Math.min(3, n + 1)), (c) => !t[c] && !D.mat[c], (c) => { D.paint[c] = color; })) return false;
    const spare = [1, 2, 3, 4, 5, 6, 7].filter((c) => !D.colors.includes(c));
    if (!spare.length) return false;
    let k = 0;
    for (let i = 0; i < n; i++) { const b = onePlain(D, rng, (x) => fits(D, x, color)); if (b) { b.color = spare[0]; k++; } }
    if (k) D.paints.push(spare[0]);
    return k > 0;
  },
  fuse(D, rng, n) { const all = colored(D); let k = 0; for (let i = 0; i < Math.min(2, n); i++) { const b = onePlain(D, rng); if (b) { b.fuse = randInt(rng, 2, Math.max(3, Math.round(all * 0.8))); k++; } } return k > 0; },
};
const simple = (e) => !e.other && !e.shutter && !e.count && !e.ice && !e.lock;
function patch(D, rng, size, ok, put) {
  const free = [...D.floor.keys()].filter((c) => D.floor[c] && ok(c));
  if (!free.length) return false;
  const cells = [pick(rng, free)];
  while (cells.length < size) {
    const next = cells.flatMap((c) => [c + 1, c - 1, c + D.W, c - D.W]).filter((c) => free.includes(c) && !cells.includes(c));
    if (!next.length) break;
    cells.push(pick(rng, next));
  }
  cells.forEach(put);
  return true;
}

/** The level a draft stands for (board.js has the format). */
export function toLevel(D) {
  const { W, H } = D, rows = [], blocks = [], kinds = [], exits = [];
  const text = Array.from({ length: W * H }, (_, c) => (D.floor[c] ? (D.mat[c] ? String.fromCharCode(96 + D.mat[c]) : D.paint[c] ? String.fromCharCode(115 + D.paint[c]) : '.') : '#'));
  // an exit no block could ever take is left out
  const used = new Set(D.blocks.flatMap((b) => [b.color, b.inner]).concat([...D.paint]).filter(Boolean));
  const cut = D.exits.filter((e) => used.has(e.color) || used.has(e.other));
  const special = cut.filter((e) => !simple(e)).sort((a, b) => a.cells[0] - b.cells[0]);
  for (const e of cut) {
    const letter = LETTERS[special.indexOf(e)];
    for (const c of e.cells) text[c] = simple(e) ? String(e.color) : letter;
    if (!simple(e)) exits.push(writeExit({ ...e, letter }));
  }
  const on = new Array(W * H).fill('.');
  [...D.blocks].sort((a, b) => Math.min(...a.cells) - Math.min(...b.cells)).forEach((b, i) => { for (const c of b.cells) on[c] = LETTERS[i]; kinds.push(writeKind({ ...b, letter: LETTERS[i] })); });
  for (let y = 0; y < H; y++) { rows.push(text.slice(y * W, y * W + W).join('')); blocks.push(on.slice(y * W, y * W + W).join('')); }
  return { rows, blocks, kinds, exits: exits.sort() };
}

const clone = (D) => ({ ...D, mat: D.mat.slice(), paint: D.paint.slice(), paints: [...D.paints], colors: [...D.colors], exits: D.exits.map((e) => ({ ...e })), blocks: D.blocks.map((b) => ({ ...b })) });

/** How far from the wanted score a draft may be to be done, and to be asked whether its extras matter. */
const DONE = 0.8, NEAR = 1.8;

/** The draft of a level, to change it further. @param {import('./types').Layout} level */
export function draftOf(level) {
  const B = compile(level), used = B.exits.flatMap((e) => [e.color, e.other]).filter(Boolean), own = B.blocks.flatMap((b) => [b.color, b.inner]).filter(Boolean);
  const blocks = B.blocks.map(({ color, inner, ice, fuse, crate, axis, key, lock, cells, at }) => ({ cells: cells.map((c) => c + at), color, inner, ice, fuse, crate, axis, key, lock }));
  const exits = B.exits.map((e) => ({ ...PLAIN_EXIT, cells: e.cells, dir: [0, 1, 2, 3].find((d) => e.cells.every((c) => B.floor[c - DX[d] - DY[d] * B.W]) && (d % 2 === 0) === e.across), color: e.color, other: e.other, shutter: e.shutter, count: e.count, ice: e.ice, lock: e.lock }));
  return { W: B.W, H: B.H, big: 6, floor: B.floor, mat: B.mat, paint: B.paint, paints: [...new Set(own.filter((c) => !used.includes(c)))], exits, blocks, colors: [...new Set(used)], outline: '' };
}

/** A first draft: field, exits, blocks, extras. */
function draft(rng, { w, h, colors, fill, big, features, amount, outlines, mask }) {
  const F = mask ?? drawField(rng, w, h, outlines), W = F.w + 2, H = F.h + 2;
  const D = { W, H, big, floor: new Uint8Array(W * H), mat: new Uint8Array(W * H), paint: new Uint8Array(W * H), paints: [], exits: [], blocks: [], outline: F.kind };
  for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) D.floor[(y + 1) * W + x + 1] = F.at[y * F.w + x];
  D.colors = shuffle(rng, [1, 2, 3, 4, 5, 6, 7]).slice(0, colors);
  D.colors = D.colors.filter((c) => addExit(D, rng, c, pick(rng, [1, 2, 2, 2, 3, 3, 3])));
  if (D.colors.length < Math.min(2, colors)) return null;
  const floor = D.floor.reduce((a, b) => a + b, 0), want = fill * floor;
  for (let misses = 0, used = 0; used < want && misses < 6;) { if (addBlock(D, rng)) used += D.blocks.at(-1).cells.length; else misses++; }
  if (colored(D) < 2) return null;
  for (const f of features) { let ok = false; for (let i = 0; i < 6 && !ok; i++) { const T = clone(D); if (PUT[f](T, rng, amount)) { Object.assign(D, T); ok = true; } } if (!ok) return null; }
  return D;
}

/** One small change, on a copy; null when it does not go. */
export function change(D0, rng) {
  const D = clone(D0), r = rng();
  if (r < 0.34) { // a block to another place
    const b = pick(rng, D.blocks), t = taken(D);
    b.cells.forEach((c) => { t[c] = 0; });
    const free = [...D.floor.keys()].filter((c) => D.floor[c] && !t[c]);
    for (let i = 0; i < 20; i++) {
      const by = pick(rng, free) - pick(rng, b.cells), cells = b.cells.map((c) => c + by);
      if (by && placeable(D, cells, t, b.color)) { b.cells = cells; return D; }
    }
    return null;
  }
  if (r < 0.5) { // another colour
    const b = pick(rng, D.blocks.filter((x) => x.color && !D.paints.includes(x.color)));
    const c = b && shuffle(rng, D.colors.filter((x) => x !== b.color && x !== b.inner && fits(D, b, x)))[0];
    if (!c || b.cells.some((a) => D.mat[a] && D.mat[a] !== c)) return null;
    b.color = c;
    return D;
  }
  if (r < 0.68) return addBlock(D, rng) ? D : null;
  if (r < 0.78) { // one out
    const list = D.blocks.filter(plain);
    if (list.length < 3) return null;
    D.blocks.splice(D.blocks.indexOf(pick(rng, list)), 1);
    return D;
  }
  if (r < 0.9) { // an exit to another place
    const e = pick(rng, D.exits);
    D.exits.splice(D.exits.indexOf(e), 1);
    const n = addExit(D, rng, e.color, e.cells.length);
    if (!n || D.exits.some((x) => x !== n && x.color === e.other && near(D, x.cells[0], n.cells[0]))) return null;
    Object.assign(n, { other: e.other, shutter: e.shutter, count: e.count, ice: e.ice, lock: e.lock });
    return D.blocks.every((b) => !b.color || D.paints.includes(b.color) || (fits(D, b, b.color) && (!b.inner || fits(D, b, b.inner)))) ? D : null;
  }
  // an extra's number
  const b = pick(rng, [...D.blocks, ...D.exits.filter((e) => e.ice)]);
  if (b.crate) b.crate = Math.max(1, b.crate + pick(rng, [-1, 1]));
  else if (b.ice) b.ice = Math.max(1, b.ice + pick(rng, [-1, 1]));
  else if (b.fuse) b.fuse = Math.max(1, b.fuse + pick(rng, [-2, -1, 1]));
  else if (b.axis && fits(D, { ...b, axis: b.axis === 'h' ? 'v' : 'h' }, b.color)) b.axis = b.axis === 'h' ? 'v' : 'h';
  else return null;
  return D;
}

/**
 * The level without one of its extras (null: it cannot be without).
 * @param {import('./types').Layout} level @param {string} feature @returns {import('./types').Layout | null}
 */
export function without(level, feature) {
  const swap = (f) => level.kinds.map(f), out = { ...level };
  const letters = (test) => new Set(level.exits.filter(test).map((e) => e[0]));
  const plainExit = (set) => { out.exits = level.exits.filter((e) => !set.has(e[0])); out.rows = level.rows.map((r) => r.replace(/[A-Z]/g, (c) => (set.has(c) ? level.exits.find((e) => e[0] === c)[1] : c))); };
  const clear = (re) => { out.rows = level.rows.map((r) => r.replace(re, '.')); };
  if (feature === 'stone' || feature === 'crate') {
    const s = new Set(level.kinds.filter((k) => k[1] === '0' && (k[2] === 'c') === (feature === 'crate')).map((k) => k[0]));
    out.kinds = level.kinds.filter((k) => !s.has(k[0]));
    out.blocks = level.blocks.map((r) => [...r].map((c) => (s.has(c) ? '.' : c)).join(''));
  } else if (feature === 'arrow') out.kinds = swap((k) => k.replace(/[hv]/, (c, at) => (at > 1 ? '' : c)));
  else if (feature === 'ice') out.kinds = swap((k) => k[0] + k.slice(1).replace(/i\d+/, ''));
  else if (feature === 'fuse') out.kinds = swap((k) => k[0] + k.slice(1).replace(/f\d+/, ''));
  else if (feature === 'lock') out.kinds = swap((k) => k[0] + k.slice(1).replace(level.exits.some((e) => /l$/.test(e)) ? /l$/ : /[kl]$/, ''));
  else if (feature === 'shutter') plainExit(letters((e) => /[oc]$/.test(e)));
  else if (feature === 'count') plainExit(letters((e) => /x\d$/.test(e)));
  else if (feature === 'frost') plainExit(letters((e) => /i\d+$/.test(e)));
  else if (feature === 'latch') {
    plainExit(letters((e) => /l$/.test(e)));
    if (!level.kinds.some((k) => k.length > 1 && /l$/.test(k))) out.kinds = swap((k) => k[0] + k.slice(1).replace(/k$/, ''));
  } else if (feature === 'mat') clear(/[a-g]/g);
  else if (feature === 'paint') clear(/[t-z]/g);
  else return null;
  return out;
}

/**
 * Whether each extra does something: without it fewer moves would do (a fuse: the best solution without it lets it run
 * out; paint: the level could not be cleared without it, or not in as few moves). Layers and changing exits always do: the
 * level could not be cleared, or not the same way, without.
 */
export function idle(level, r, features, maxStates) {
  return features.filter((f) => {
    const l = without(level, f);
    if (!l) return false;
    const B = compile(l);
    if (B.errors) return false;
    // (paint: only a way without it that is as short counts, and looking no further than that decides it soon)
    const q = solve(B, undefined, { maxStates, maxExtra: f === 'paint' ? r.par - B.need - B.blocks.filter((b) => b.inner).length : Infinity });
    if (q.status !== 'solved') return false;
    if (f === 'paint') return true;
    if (f !== 'fuse') return q.par >= r.par;
    if (q.par < r.par) return false;
    const left = new Map(q.moves.map(([b, , d], i) => [b, d === undefined ? 0 : i + 1])), F = compile(level);
    return F.blocks.every((b, i) => !b.fuse || left.get(i) <= b.fuse);
  });
}

/** The draft with one more extra on it, or null when it does not go there. `n`: how much of it (1 to 3). */
export function withExtra(D0, feature, rng, n = 1) {
  const D = clone(D0);
  return PUT[feature](D, rng, n) ? D : null;
}

/** Whether every coloured block has a way out on the empty field (a quick no before the search). */
export function hopeful(B) {
  const S = start(B), empty = new Uint8Array(B.n);
  for (let c = 0; c < B.n; c++) empty[c] = B.floor[c] ? 0 : 1;
  return B.blocks.every((b, i) => {
    if (!b.color || b.inner || B.paints || B.changes) return true;
    return reach(B, S, i, empty).some((p) => B.shapes[b.shape].lanes[p]?.some((l) => B.exits[l.exit].color === b.color && (!b.axis || (b.axis === 'h') === (l.dir % 2 === 1))));
  });
}

/**
 * A level of `tier` with exactly `features`: { level, rating, solution, par, exact } or null when nothing that can be
 * cleared was found in the time. `exact`: it is of the tier and every extra matters.
 *   w, h: the field's size without its walls (else one of the tier's); mask: a field drawn already ({ w, h, at })
 *   timeMs: how long to look; maxStates: how large one search may get
 * @param {{ tier: number, features?: string[], seed?: number, timeMs?: number, w?: number, h?: number, maxStates?: number, outlines?: string[], mask?: any, fill?: number, aim?: number, plan?: import('./types').Plan, spare?: boolean }} opts
 * @returns {import('./types').Generated | null}
 */
export function generate({ tier, features = [], seed = 1, timeMs = 10000, w = 0, h = 0, maxStates = 40000, outlines = Object.keys(OUTLINES), mask = null, fill = 0, aim = AIM[tier - 1], plan = PLAN[tier], spare = false }) {
  const rng = makeRng(seed), t0 = Date.now(), over = () => Date.now() - t0 > timeMs;
  let best = null;
  const look = (D) => {
    const level = toLevel(D), B = compile(level);
    if (B.errors || !hopeful(B)) return null;
    // (a level that takes far more room-making than wanted is out by that alone, so the search goes no further)
    const r = solve(B, undefined, { maxStates, maxExtra: Math.ceil((aim + 4) / 2.2) });
    if (r.status !== 'solved') return null;
    const rating = rate(B, r), missing = features.filter((f) => !rating.features.includes(f)).length;
    const off = Math.abs(rating.score - aim) + 5 * missing;
    // (whether the extras matter takes a search each: asked only near the goal)
    const lazy = off < NEAR ? idle(level, r, features, maxStates) : [];
    return { D, level, r, rating, lazy, off: off + 1.2 * lazy.length };
  };
  while (!over()) {
    const side = w ? [w, h] : pick(rng, plan.sides);
    const f = fill || plan.fill[0] + rng() * (plan.fill[1] - plan.fill[0]);
    let cur = null;
    for (let i = 0; i < 12 && !cur && !over(); i++) {
      const D = draft(rng, { w: side[0], h: side[1], colors: randInt(rng, ...plan.colors), fill: f * (1 - 0.04 * i), big: plan.big, features, amount: randInt(rng, 1, tier > 2 ? 3 : 2), outlines, mask });
      cur = D && look(D);
    }
    if (!cur) continue;
    for (let i = 0, bad = 0; i < 90 && bad < 30 && !over(); i++) {
      if (cur.off < DONE) break;
      const D = change(cur.D, rng), n = D && look(D);
      if (n && (n.off <= cur.off || rng() < 0.03)) { if (n.off < cur.off - 0.05) bad = 0; cur = n; } else bad++;
    }
    const lazy = cur.off < NEAR ? cur.lazy : idle(cur.level, cur.r, features, maxStates), off = cur.off + 2 * lazy.length + (cur.rating.tier === tier ? 0 : 3);
    const exact = cur.rating.tier === tier && !lazy.length && features.every((x) => cur.rating.features.includes(x));
    if (!best || off < best.off) best = { level: cur.level, rating: cur.rating, solution: cur.r.moves, par: cur.r.par, off, exact };
    // (spare: what does nothing may be left out, so a level of the tier is done; level.js takes it out)
    if (exact || (spare && cur.rating.tier === tier && features.every((x) => cur.rating.features.includes(x)))) break;
  }
  return best;
}
export { featuresOf, tierOf };
