// The rules of Marbles: which boxes are free, and what a tap changes, worked out at once and to its end. The game, the solver
// and the generator all play with these; the marbles on the screen only show it (game/renderer.ts).
//
// A state is { a, peak, taps }: `a` has everything the rest of the game depends on, a byte each (offsets on the board):
// silver keys, chains opened (bits), trays filled (two bytes), boxes opened, the belt (threes of each colour), per lane the front
// tray and whether its lock is open, per cover what is left of it (a gate: 1 shut), per dispenser how many it has given, per chameleon its colour, and what stands in each
// cell: 0 nothing, 1 something solid (also the other half of a big box), else a box's number + 2.
import { SETS } from './board.js';

const FIRST = 2;
const free = new Uint8Array(64), queue = new Uint8Array(64);

/** @param {import('./types').Board} B @returns {import('./types').State} */
export function start(B) {
  const a = new Uint8Array(B.size);
  a.set(B.at0, B.cells);
  B.covers.forEach((k, i) => { a[B.cov + i] = k.kind === 'p' || k.kind === 'c' || k.kind === 'g' || k.kind === 'k' ? k.count : k.kind === 's' ? k.layers.length : k.kind === 'd' ? +k.shut : 1; });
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
export function load(B, S) { let n = 0; for (let k = 1; k <= 9; k++) n += S.a[B.belt + k]; return n; }
export const isWon = (B, S) => S.a[B.out] === B.boxes.length;
export const isOver = (B, S) => load(B, S) > B.room;
/** Whether something lies over cell c now (a double floor lies under it). */
export const covered = (B, S, c) => { const k = B.over[c]; return k > 0 && B.covers[k - 1].kind !== 's' && S.a[B.cov + k - 1] > 0; };

/** The empty cells that lead down to the funnel: 1 in the result (one array for all calls: copy it to keep it). */
export function ways(B, S) {
  const { W, n, near } = B, a = S.a, at = B.cells;
  let head = 0, tail = 0;
  free.fill(0, 0, n);
  for (let c = n - W; c < n; c++) if (a[at + c] === 0 && !covered(B, S, c)) { free[c] = 1; queue[tail++] = c; }
  while (head < tail) {
    const list = near[queue[head++]];
    for (let d = 0; d < 4; d++) { const o = list[d]; if (o >= 0 && !free[o] && a[at + o] === 0 && !covered(B, S, o)) { free[o] = 1; queue[tail++] = o; } }
  }
  return free;
}
/** Whether marbles can go from cell c to side d, given the ways: onto an empty cell, into the funnel or through a doubler. */
function leads(B, way, c, d) {
  if (d === 2) {
    if (c >= B.n - B.W) return true;
    const o = c + B.W;
    if (B.tube[o]) return o >= B.n - B.W || way[o + B.W] === 1; // (straight through: the cell below it)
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
  const way = ways(B, S), out = [], a = S.a;
  let any = false;
  for (let c = 0; c < B.n; c++) { const b = a[B.cells + c] - FIRST; if (b >= 0 && clear(B, S, way, b, c)) { out.push({ box: b, cell: c }); any ||= B.boxes[b].tie >= 0; } }
  if (any) for (const o of [...out]) { const t = B.boxes[o.box].tie; if (t >= 0 && !out.some((x) => x.box === t)) out.push({ box: t, cell: cellOf(B, S, t) }); }
  return out;
}
/** One tap for each: of two tied boxes only the first. @returns {number[]} */
export const taps = (B, S) => openable(B, S).filter(({ box }) => !(B.boxes[box].tie >= 0 && B.boxes[box].tie < box)).map((o) => o.box);
export const cellOf = (B, S, b) => S.a.indexOf(b + FIRST, B.cells) - B.cells;

/** Box b in cell c is opened: its marbles on the belt, its key used, a hit on what lies beside it. */
function open(B, S, b, c, ev) {
  const a = S.a, box = B.boxes[b], color = colorOf(B, S, b), sets = SETS * (B.twice[c] || box.half >= 0 ? 2 : 1);
  a[B.cells + c] = 0;
  if (box.half >= 0) a[B.cells + box.half] = 0;
  if (box.swap >= 0) a[B.hue + box.swap] = 0;
  a[B.belt + color] += sets;
  a[B.out]++;
  if (box.key === 3) a[B.silver]++; else if (box.key) a[B.keys] |= 1 << (box.key - 1);
  for (let i = 0; i < B.covers.length; i++) { const k = B.covers[i], s = B.cov + i; if (a[s] && (k.kind === 'k' ? k.color === color : (k.kind === 'c' || k.kind === 'g') && (k.beside[c] || (box.half >= 0 && k.beside[box.half])))) a[s]--; }
  ev?.opened.push({ box: b, cell: c, sets, color });
}

/** The front tray of lane l if it takes marbles now, or null. */
export function taking(B, S, l) {
  const a = S.a, i = a[B.pos + l], t = B.lanes[l][i];
  if (!t || (t.lock && !a[B.open + l])) return null;
  return t.lane >= 0 && a[B.pos + t.lane] < t.other ? null : t;
}

/** Everything that happens by itself, until nothing does. */
function settle(B, S, ev) {
  const a = S.a, { near } = B, at = B.cells;
  for (let again = true; again;) {
    again = false;
    // the trays: the lane furthest to the left first, whenever one has taken its marbles
    if (B.free) { for (let k = 1; k <= 9; k++) { const s = a[B.belt + k]; if (s) { count(B, a, s); a[B.belt + k] = 0; again = true; } } }
    else for (let l = 0; l < B.L; l++) {
      const i = a[B.pos + l], front = B.lanes[l][i];
      if (!front) continue;
      if (front.lock && !a[B.open + l] && a[B.silver]) { a[B.silver]--; a[B.open + l] = 1; ev?.unlocked.push(l); }
      const t = taking(B, S, l);
      if (!t || !a[B.belt + t.color]) continue;
      a[B.belt + t.color]--; a[B.pos + l]++; a[B.open + l] = 0;
      count(B, a, 1);
      ev?.filled.push(l);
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
        for (const c of todo) for (const d of [2, 3, 1, 0]) { const o = near[c][d]; if (o >= 0 && way[o] && !seen.has(o)) { seen.add(o); todo.push(o); if (!B.twice[o]) found.push(o); } }
        if (found.length < g.colors.length) continue;
        g.colors.forEach((_, j) => { a[at + found[j]] = FIRST + g.first + j; ev?.given.push({ box: g.first + j, from: g.cell, cell: found[j] }); });
        a[at + g.cell] = 0;
        a[s] = g.colors.length;
        again = true;
        continue;
      }
      for (const d of g.kind === 'feeder' ? [g.dir] : [2, 3, 1, 0]) {
        const o = near[g.cell][d];
        if (o < 0 || a[at + o] !== 0 || covered(B, S, o) || a[s] >= g.colors.length) continue;
        a[at + o] = FIRST + g.first + a[s];
        ev?.given.push({ box: g.first + a[s], from: g.cell, cell: o });
        a[s]++;
        again = true;
      }
    }
    if (again || !B.geodes) continue;
    const way = ways(B, S);
    for (let c = 0; c < B.n; c++) { const b = a[at + c] - FIRST; if (b >= 0 && B.boxes[b].geode && clear(B, S, way, b, c)) { open(B, S, b, c, ev); ev?.burst.push(b); again = true; break; } }
  }
  if (B.gates && !isWon(B, S) && !openable(B, S).length && turn(B, S, ev, true)) settle(B, S, ev); // nobody is ever stuck behind a gate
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
export const happened = () => ({ opened: [], filled: [], unlocked: [], raised: [], given: [], burst: [], turned: [], changed: [] });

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

/** What a level's result counts: the most marbles that lay on the belt after a tap (at least 1, so every win has a result); its stars are those of the games of moves (crates/core/engine.js starLimits). */
export const resultOf = (S) => Math.max(1, S.peak * 3);
