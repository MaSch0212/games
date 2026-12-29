// The rules of Marbles: which boxes are free, and what a tap changes, worked out at once and to its end. The game, the solver
// and the generator all play with these; the marbles on the screen only show it (game/renderer.ts).
//
// A state is { a, peak, taps }: `a` has everything the rest of the game depends on, a byte each (offsets on the board):
// silver keys, chains opened and wool unwound (bits), trays filled (two bytes), boxes opened, the belt (threes of each colour, then of moons), per lane the front
// tray and what happened to it (1: its lock is open, 2 and 4: the first and the second of its two colours is there, from 8 on: trays filled beside its ice), per cover what is left of it (a gate: 1 shut; a roller: cells; a cat: 1 and the steps it has gone, there and back), per dispenser how many it has given, per chameleon its colour, and what stands in each
// cell: 0 nothing, 1 something solid (also the other half of a big box), else a box's number + 2.
import { ICE, MOON, poursOf } from './board.js';

const FIRST = 2;
const free = new Uint8Array(64), queue = new Uint8Array(64);

/** @param {import('./types').Board} B @returns {import('./types').State} */
export function start(B) {
  const a = new Uint8Array(B.size);
  a.set(B.at0, B.cells);
  B.covers.forEach((k, i) => { a[B.cov + i] = k.kind === 'p' || k.kind === 'c' || k.kind === 'g' || k.kind === 'k' ? k.count : k.kind === 's' ? k.layers.length : k.kind === 'd' ? +k.shut : k.kind === 'r' ? k.cells.length : 1; });
  B.swaps.forEach((b, i) => { a[B.hue + i] = B.boxes[b].color; });
  const S = { a, peak: 0, taps: 0 };
  settle(B, S, null);
  S.peak = load(B, S);
  return S;
}
export const copy = (S) => ({ a: S.a.slice(), peak: S.peak, taps: S.taps });

export const filled = (B, S) => S.a[B.count] + 256 * S.a[B.count + 1];
/** The colour of box b now (a chameleon's changes). */
export const colorOf = (B, S, b) => { const i = B.boxes[b].swap; return i < 0 ? B.boxes[b].color : S.a[B.hue + i]; };
/** What is on the belt, in threes. */
export function load(B, S) { let n = 0; for (let k = 1; k <= MOON; k++) n += S.a[B.belt + k]; return n; }
export const isWon = (B, S) => S.a[B.out] === B.boxes.length;
export const isOver = (B, S) => load(B, S) > B.room;
/** Whether something lies over cell c now (a double floor lies under it, a cat only on a box: marbles roll past it). */
export const covered = (B, S, c) => { const k = B.over[c]; return k > 0 && B.covers[k - 1].kind !== 's' && B.covers[k - 1].kind !== 'n' && S.a[B.cov + k - 1] > B.covers[k - 1].rank[c]; };

/** How many steps a cat goes until it is back where it was; the place on its trail (of `n` cells) after `gone` steps. */
export const roundOf = (n) => 2 * (n - 1);
export const placeOn = (n, gone) => { const k = gone % roundOf(n); return k < n ? k : roundOf(n) - k; };
/** The cell the cat sleeps in, or -1. */
export function catCell(B, S) { if (B.cat < 0) return -1; const { cells } = B.covers[B.cat]; return cells[placeOn(cells.length, S.a[B.cov + B.cat] - 1)]; }

/** The empty cells that lead down to the funnel, through a doubler too: 1 in the result (one array for all calls: copy it to keep it). */
export function ways(B, S) {
  const { W, n, near, past } = B, a = S.a, at = B.cells;
  let head = 0, tail = 0;
  free.fill(0, 0, n);
  for (let k = n - W; k < n; k++) { const c = past && B.tube[k] ? past[k] : k; if (c >= 0 && a[at + c] === 0 && !covered(B, S, c)) { free[c] = 1; queue[tail++] = c; } }
  while (head < tail) {
    const list = near[queue[head++]];
    for (let d = 0; d < 4; d++) { let o = list[d]; if (past && d === 0 && o >= 0 && B.tube[o]) o = past[o]; if (o >= 0 && !free[o] && a[at + o] === 0 && !covered(B, S, o)) { free[o] = 1; queue[tail++] = o; } }
  }
  return free;
}
/** Whether marbles can go from cell c to side d, given the ways: onto an empty cell, into the funnel or through a doubler. */
function leads(B, way, c, d) {
  if (d === 2) {
    if (c >= B.n - B.W) return true;
    let o = c + B.W;
    if (B.tube[o]) { // straight through: the cell below it, or below the last of several
      do o += B.W; while (!B.legacy && B.tube[o]);
      return o >= B.n || way[o] === 1;
    }
    return way[o] === 1;
  }
  const o = B.near[c][d];
  return o >= 0 && way[o] === 1;
}
function clear(B, S, way, b, c) {
  if (covered(B, S, c)) return false;
  const d = B.boxes[b].arrow, half = B.boxes[b].half;
  return out(B, way, c, d) || (half >= 0 && out(B, way, half, d));
}
const out = (B, way, c, d) => (d >= 0 ? leads(B, way, c, d) : leads(B, way, c, 2) || leads(B, way, c, 1) || leads(B, way, c, 3) || leads(B, way, c, 0));
/** The boxes that can be opened now, by cell; of two tied ones both. @returns {{ box: number, cell: number }[]} */
export function openable(B, S) {
  const way = ways(B, S), out = [], a = S.a, cat = catCell(B, S);
  let any = false;
  for (let c = 0; c < B.n; c++) { const b = a[B.cells + c] - FIRST; if (b >= 0 && c !== cat && clear(B, S, way, b, c)) { out.push({ box: b, cell: c }); any ||= B.boxes[b].tie >= 0; } }
  if (any) for (const o of [...out]) { const t = B.boxes[o.box].tie; if (t >= 0 && !out.some((x) => x.box === t)) out.push({ box: t, cell: cellOf(B, S, t) }); }
  return out;
}
/** One tap for each: of two tied boxes only the first. @returns {number[]} */
export const taps = (B, S) => openable(B, S).filter(({ box }) => !(B.boxes[box].tie >= 0 && B.boxes[box].tie < box)).map((o) => o.box);
export const cellOf = (B, S, b) => S.a.indexOf(b + FIRST, B.cells) - B.cells;

/** Box b in cell c is opened: its marbles on the belt, its key used, a hit on what lies beside it. */
function open(B, S, b, c, ev) {
  const a = S.a, box = B.boxes[b], color = colorOf(B, S, b), times = box.half >= 0 ? 2 : B.times[c], pours = poursOf(box, color).map(([k, n]) => [k, n * times]);
  a[B.cells + c] = 0;
  if (box.half >= 0) a[B.cells + box.half] = 0;
  if (box.swap >= 0) a[B.hue + box.swap] = 0;
  for (const [k, n] of pours) a[B.belt + k] += n;
  a[B.out]++;
  if (box.key === 3) a[B.silver]++; else if (box.key) a[B.keys] |= 1 << (box.key - 1);
  if (box.key > 3) ev?.unwound.push(box.key - 3);
  for (let i = 0; i < B.covers.length; i++) {
    const k = B.covers[i], s = B.cov + i;
    if (!a[s]) continue;
    if (k.kind === 'k') { if (k.color === color || box.mix?.includes(k.color)) a[s]--; }
    else if (k.kind === 'r') { if (rolls(B, k, i, a[s], c) || (box.half >= 0 && rolls(B, k, i, a[s], box.half))) { a[s]--; ev?.rolled.push(i); } }
    else if ((k.kind === 'c' || k.kind === 'g') && (k.beside[c] || (box.half >= 0 && k.beside[box.half]))) a[s]--;
  }
  ev?.opened.push({ box: b, cell: c, sets: pours.reduce((n, p) => n + p[1], 0), color, pours });
}

/** Whether cell c is beside what is left of roller k, number i. */
const rolls = (B, k, i, left, c) => B.near[c].some((o) => o >= 0 && B.over[o] === i + 1 && k.rank[o] < left);

/** The front tray of lane l if it takes marbles now, or null. */
export function taking(B, S, l) {
  const a = S.a, i = a[B.pos + l], t = B.lanes[l][i];
  if (!t || (t.lock && !(a[B.open + l] & 1)) || (t.ice && a[B.open + l] >> 3 < ICE) || (t.wool && !(a[B.keys] & (4 << t.wool)))) return null;
  return t.lane >= 0 && a[B.pos + t.lane] < t.other ? null : t;
}

/** The ice on lane l's front tray gets `n` cracks; the event says how far the lanes beside it are then. */
function crack(B, S, l, n, ev) {
  const a = S.a;
  for (; n > 0 && a[B.open + l] >> 3 < ICE; n--) { a[B.open + l] += 8; ev?.iced.push({ lane: l, tray: a[B.pos + l], beside: [l > 0 ? a[B.pos + l - 1] : 0, l + 1 < B.L ? a[B.pos + l + 1] : 0] }); }
}
const empty = (B, S, l) => l < 0 || l >= B.L || S.a[B.pos + l] >= B.lanes[l].length;

/** Everything that happens by itself, until nothing does. */
function settle(B, S, ev) {
  const a = S.a, { near } = B, at = B.cells;
  for (let again = true; again;) {
    again = false;
    if (B.moons && a[B.belt + MOON] === B.moons) { a[B.belt + MOON] = 0; if (ev) ev.collected = B.moons; }
    // the trays: the lane furthest to the left first, whenever one has taken its marbles
    if (B.free) { for (let k = 1; k <= 9; k++) { const s = a[B.belt + k]; if (s) { count(B, a, s); a[B.belt + k] = 0; again = true; } } }
    else for (let l = 0; l < B.L; l++) {
      const i = a[B.pos + l], front = B.lanes[l][i];
      if (!front) continue;
      if (front.lock && !(a[B.open + l] & 1) && a[B.silver]) { a[B.silver]--; a[B.open + l] |= 1; ev?.unlocked.push(l); }
      if (front.ice && empty(B, S, l - 1) && empty(B, S, l + 1)) crack(B, S, l, ICE, ev); // (nothing beside it could any more)
      const t = taking(B, S, l);
      if (!t) continue;
      if (t.two) { // each half for itself
        [t.color, t.two].forEach((color, j) => { if (!(a[B.open + l] & (2 << j)) && a[B.belt + color]) { a[B.belt + color]--; a[B.open + l] |= 2 << j; } });
        if ((a[B.open + l] & 6) !== 6) continue;
      } else { if (!a[B.belt + t.color]) continue; a[B.belt + t.color]--; }
      a[B.pos + l]++; a[B.open + l] = 0;
      count(B, a, 1);
      ev?.filled.push(l);
      if (B.icy) for (const m of [l - 1, l + 1]) if (!empty(B, S, m) && B.lanes[m][a[B.pos + m]].ice) crack(B, S, m, 1, ev);
      again = true;
      l = -1;
    }
    if (B.covers.length) {
      const done = a[B.count] + 256 * a[B.count + 1];
      let way = null;
      for (let i = 0; i < B.covers.length; i++) {
        const k = B.covers[i], s = B.cov + i;
        if (!a[s]) continue;
        let gone = false;
        if (k.kind === 'p') { const left = Math.max(0, k.count - done); if (left !== a[s]) { a[s] = left; gone = !left; } }
        else if (k.kind === 'l') gone = (a[B.keys] & (1 << (k.key - 1))) > 0;
        else if (k.kind === 'b') gone = (way ??= ways(B, S))[k.target] === 1;
        else if (k.kind === 's' && k.cells.every((c) => a[at + c] === 0)) {
          const layer = k.layers.length - a[s];
          k.cells.forEach((c, j) => { a[at + c] = FIRST + k.first + layer * k.cells.length + j; });
          a[s]--; again = true; way = null;
          ev?.raised.push(i);
        }
        if (gone) { a[s] = 0; again = true; way = null; }
      }
    }
    if (again) continue;
    for (let i = 0; i < B.givers.length; i++) {
      const g = B.givers[i], s = B.giv + i;
      if (a[s] >= g.colors.length || covered(B, S, g.cell)) continue;
      if (g.kind === 'chest') {
        const way = ways(B, S), list = near[g.cell];
        if (![0, 1, 2, 3].some((d) => list[d] >= 0 && way[list[d]])) continue;
        // the nearest empty cells, those above a doubler left out (their marbles would count twice)
        const found = [], seen = new Set([g.cell]), todo = [g.cell];
        for (const c of todo) for (const d of [2, 3, 1, 0]) { const o = near[c][d]; if (o >= 0 && way[o] && !seen.has(o)) { seen.add(o); todo.push(o); if (B.times[o] === 1) found.push(o); } }
        if (found.length < g.colors.length) continue;
        g.colors.forEach((_, j) => { a[at + found[j]] = FIRST + g.first + j; ev?.given.push({ box: g.first + j, from: g.cell, cell: found[j] }); });
        a[at + g.cell] = 0;
        a[s] = g.colors.length;
        again = true;
        continue;
      }
      for (const d of g.kind === 'feeder' ? [g.dir] : [2, 3, 1, 0]) {
        const o = near[g.cell][d];
        if (o < 0 || (g.kind === 'gear' && B.times[o] > 1) || a[at + o] !== 0 || covered(B, S, o) || a[s] >= g.colors.length) continue;
        a[at + o] = FIRST + g.first + a[s];
        ev?.given.push({ box: g.first + a[s], from: g.cell, cell: o });
        a[s]++;
        again = true;
      }
    }
    if (again || !B.geodes) continue;
    const way = ways(B, S), cat = catCell(B, S);
    for (let c = 0; c < B.n; c++) { const b = a[at + c] - FIRST; if (b >= 0 && c !== cat && B.boxes[b].geode && clear(B, S, way, b, c)) { open(B, S, b, c, ev); ev?.burst.push(b); again = true; break; } }
  }
  // once every box is open, no ice keeps the last marbles waiting
  if (B.icy && isWon(B, S)) { let any = false; for (let l = 0; l < B.L; l++) if (!empty(B, S, l) && B.lanes[l][a[B.pos + l]].ice && a[B.open + l] >> 3 < ICE) { crack(B, S, l, ICE, ev); any = true; } if (any) settle(B, S, ev); }
  if (B.gates && !isWon(B, S) && !openable(B, S).length && turn(B, S, ev, true)) settle(B, S, ev); // nobody is ever stuck behind a gate
  if (B.cat >= 0 && !isWon(B, S) && !openable(B, S).length) { // nor under a cat
    const c = catCell(B, S), b = a[at + c] - FIRST;
    if (b >= 0 && clear(B, S, ways(B, S), b, c)) { walk(B, S, ev); settle(B, S, ev); }
  }
}
/** The cat goes a step on. */
function walk(B, S, ev) {
  const s = B.cov + B.cat, from = catCell(B, S);
  S.a[s] = 1 + (S.a[s] % roundOf(B.covers[B.cat].cells.length));
  ev?.walked.push({ from, to: catCell(B, S) });
}
/** Every gate turns: open ones shut, shut ones open (`only`: those alone). Whether one did. */
function turn(B, S, ev, only = false) {
  let any = false;
  B.covers.forEach((k, i) => { if (k.kind === 'd' && (!only || S.a[B.cov + i])) { S.a[B.cov + i] ^= 1; any = true; ev?.turned.push(i); } });
  return any;
}
/** The colours of the chameleons that still stand move on by one. */
function change(B, S, ev) {
  const at = B.swaps.map((_, i) => B.hue + i).filter((i) => S.a[i]), last = S.a[at.at(-1)];
  if (at.length < 2) return;
  for (let k = at.length - 1; k > 0; k--) S.a[at[k]] = S.a[at[k - 1]];
  S.a[at[0]] = last;
  if (ev) ev.changed = at.map((i) => B.swaps[i - B.hue]);
}
const count = (B, a, n) => { const k = a[B.count] + 256 * a[B.count + 1] + n; a[B.count] = k & 255; a[B.count + 1] = k >> 8; };

/** @returns {import('./types').Happened} */
export const happened = () => ({ opened: [], filled: [], unlocked: [], raised: [], given: [], burst: [], turned: [], changed: [], rolled: [], walked: [], unwound: [], iced: [], collected: 0 });

/**
 * The state after box b was opened (and the one tied to it). It must be free (`openable`). `ev` is told what happened.
 * @param {import('./types').Board} B @param {import('./types').State} S @param {number} b @param {import('./types').Happened | null} [ev]
 * @returns {import('./types').State}
 */
export function apply(B, S, b, ev = null) {
  const next = { a: S.a.slice(), peak: S.peak, taps: S.taps + 1 }, tie = B.boxes[b].tie;
  open(B, next, b, cellOf(B, next, b), ev);
  if (tie >= 0) open(B, next, tie, cellOf(B, next, tie), ev);
  if (B.swaps.length) change(B, next, ev);
  if (B.gates) turn(B, next, ev);
  if (B.cat >= 0) walk(B, next, ev);
  settle(B, next, ev);
  const now = load(B, next);
  if (now > next.peak) next.peak = now;
  return next;
}
export const allowed = (B, S, b) => Number.isInteger(b) && openable(B, S).some((o) => o.box === b);

/** The state after all taps, or null when one is not allowed or the belt runs over on the way. */
export function replay(B, list) {
  let S = start(B);
  for (const b of list) { if (isOver(B, S) || !allowed(B, S, b)) return null; S = apply(B, S, b); }
  return isOver(B, S) ? null : S;
}

/** What a level's result counts: the most marbles that lay on the belt after a tap (at least 1, so every win has a result); its stars: stars.js. */
export const resultOf = (S) => Math.max(1, S.peak * 3);
