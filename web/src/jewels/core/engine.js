// Jewels: the rules. Plain JavaScript (tools/jewels/*.mjs and the server import it without a build).
//
// `play` works out a whole move at once and returns it as steps, one for each time something is cleared and falls; the
// renderer only shows them. The modes go through the same parts one by one (core/arcade.js), so that a move can join a
// cascade under way: makeMove, clearRound, fallRound, burn, rise, digRound, shuffle. Nothing here draws a random number of its own: new jewels come from the state's generator,
// so the same moves on the same level always give the same board (undo is exact, a solution can be replayed).
import { AURORA, cell, chained, colorOf, COLORS, EMBER, EMPTY, fuseOf, GAP, hasTime, hasTreasure, holdsOf, isKey, isLantern, isSpecial, isStone, JEWELS, kindOf, LANTERN, movable, parseCell, PLAIN, PRISM, STONE, THUNDER, withColor, withFuse, withHolds, withKind } from './cells.js';
import { draw } from './random.js';

/** Points: a jewel cleared (times the step of the cascade), making a special jewel (by its kind), a lantern caught, a treasure found, a move left at the end. */
export const JEWEL_POINTS = 10, MADE_POINTS = [0, 20, 40, 60, 100], LANTERN_POINTS = 50, TREASURE_POINTS = 250;
/** Steps after which a cascade is brought to an end. */
export const MAX_STEPS = 60;

/**
 * A level ready to play. `spawn` (the modes): how likely a new jewel is a time jewel or has a fuse, and that fuse's moves;
 * how many lanterns light up after a move (0.5: one after every other); `ground`, where the board goes deeper (a full one,
 * without gaps): how likely a cell of a new row is a jewel or has a treasure, and how hard the stones are, from 0 to 1.
 * `lanterns`: how many there are at the start.
 */
export function loadLevel(def) {
  const start = [], open = []; // open: the cells whose jewel is drawn from the seed
  for (const row of def.rows) for (let i = 0; i < row.length; i += 2) {
    if (row[i] === '*') open.push(start.length);
    start.push(parseCell(row.slice(i, i + 2)));
  }
  const cols = def.rows[0].length / 2, rows = def.rows.length;
  if (start.length !== cols * rows) throw new Error('Jewels: rows of different lengths');
  const frost = new Uint8Array(start.length);
  (def.frost ?? []).forEach((r, y) => { for (let x = 0; x < cols; x++) if (start[y * cols + x] !== GAP) frost[y * cols + x] = Number(r[x]) || 0; });
  const goals = def.goals ?? {};
  return {
    def, cols, rows, start, open, frost, goals,
    colors: def.colors ?? COLORS, seed: def.seed ?? 1, moves: def.moves ?? Infinity,
    turn: !!def.turn, refill: def.refill !== false && !goals.clear, specials: !goals.clear, spawn: def.spawn ?? {}, lanterns: start.filter(isLantern).length,
  };
}

const neighbours = (L, a, b) => (a % L.cols !== L.cols - 1 && b === a + 1) || (b % L.cols !== L.cols - 1 && a === b + 1) || Math.abs(a - b) === L.cols;

/** Whether the jewel at i stands in a line of three. */
function inLine(L, cells, i) {
  const c = colorOf(cells[i]);
  if (!c) return false;
  const x = i % L.cols;
  let n = 1;
  for (let k = x - 1; k >= 0 && colorOf(cells[i - x + k]) === c; k--) n++;
  for (let k = x + 1; k < L.cols && colorOf(cells[i - x + k]) === c; k++) n++;
  if (n >= 3) return true;
  n = 1;
  for (let k = i - L.cols; k >= 0 && colorOf(cells[k]) === c; k -= L.cols) n++;
  for (let k = i + L.cols; k < cells.length && colorOf(cells[k]) === c; k += L.cols) n++;
  return n >= 3;
}

/** The lines on the board, those that cross joined into one group: its cells, its longest line, where two cross (-1: nowhere). */
export function linesAt(L, cells) {
  const runs = [];
  const scan = (from, step, count) => {
    for (let k = 0; k < count;) {
      const c = colorOf(cells[from + k * step]);
      let n = 1;
      while (k + n < count && colorOf(cells[from + (k + n) * step]) === c) n++;
      if (c && n >= 3) runs.push(Array.from({ length: n }, (_, j) => from + (k + j) * step));
      k += n;
    }
  };
  for (let y = 0; y < L.rows; y++) scan(y * L.cols, 1, L.cols);
  for (let x = 0; x < L.cols; x++) scan(x, L.cols, L.rows);
  const groups = [];
  for (const run of runs) {
    const touching = groups.filter((g) => run.some((i) => g.cells.includes(i)));
    const group = { cells: [...run], longest: run, cross: -1 };
    for (const g of touching) {
      group.cross = run.find((i) => g.cells.includes(i)) ?? g.cross;
      if (g.longest.length > group.longest.length) group.longest = g.longest;
      group.cells = [...new Set([...group.cells, ...g.cells])];
      groups.splice(groups.indexOf(g), 1);
    }
    groups.push(group);
  }
  return groups;
}

/** The special jewel a group of lines makes (PLAIN: none). */
const madeBy = (g) => (g.longest.length >= 6 ? AURORA : g.longest.length === 5 ? PRISM : g.cross >= 0 ? THUNDER : g.longest.length === 4 ? EMBER : PLAIN);

/** The cells `wide` rows and columns around i take (1: its own row and column). */
function cross(L, i, wide) {
  const x = i % L.cols, y = (i - x) / L.cols, r = (wide - 1) / 2, out = [];
  for (let k = 0; k < L.cols * L.rows; k++) if (Math.abs((k % L.cols) - x) <= r || Math.abs(Math.floor(k / L.cols) - y) <= r) out.push(k);
  return out;
}
function around(L, i, r) {
  const x = i % L.cols, y = (i - x) / L.cols, out = [];
  for (let k = 0; k < L.cols * L.rows; k++) if (Math.abs((k % L.cols) - x) <= r && Math.abs(Math.floor(k / L.cols) - y) <= r) out.push(k);
  return out;
}
function diagonals(L, i) {
  const x = i % L.cols, y = (i - x) / L.cols, out = [];
  for (let k = 0; k < L.cols * L.rows; k++) if (Math.abs((k % L.cols) - x) === Math.abs(Math.floor(k / L.cols) - y)) out.push(k);
  return out;
}
const ofColor = (cells, c) => { const out = []; cells.forEach((v, i) => { if (colorOf(v) === c) out.push(i); }); return out; };
/** The colour most jewels have (the first of several), of those not in `gone`; 0 when there is none. */
function commonest(cells, gone) {
  const n = new Array(COLORS + 1).fill(0);
  for (const v of cells) n[colorOf(v)]++;
  let best = 0, most = 0;
  for (let c = 1; c <= COLORS; c++) if (n[c] > most && !gone.has(c)) { best = c; most = n[c]; }
  return best;
}
/**
 * What a special jewel clears that goes off at `i`. A Prism takes the colour of the special jewel that set it off (at `from`);
 * the commonest one when it was turned, or when a Prism took that colour already (`gone`, which it adds to).
 */
function reach(L, cells, i, kind, from, gone) {
  if (kind === EMBER) return around(L, i, 1);
  if (kind === THUNDER) return cross(L, i, 1);
  if (kind === AURORA) return cross(L, i, 3);
  const its = from >= 0 ? colorOf(cells[from]) : 0, c = its && !gone.has(its) ? its : commonest(cells, gone);
  if (!c) return [];
  gone.add(c);
  return ofColor(cells, c);
}

/** What two special jewels do together: `turned` are jewels that become one of them first (Prism with another). */
function together(L, cells, a, b) {
  const [p, q] = [kindOf(cells[a]), kindOf(cells[b])].sort((x, y) => x - y);
  if (p === PRISM && q === PRISM) return { area: cells.map((_, i) => i), turned: [] };
  if (p === PRISM || q === PRISM) {
    const other = kindOf(cells[a]) === PRISM ? b : a;
    const turned = ofColor(cells, colorOf(cells[other])).filter((i) => kindOf(cells[i]) === PLAIN && !chained(cells[i]));
    return { area: ofColor(cells, colorOf(cells[other])), turned, kind: kindOf(cells[other]) };
  }
  if (q === AURORA) return { area: cross(L, b, 5), turned: [] };
  if (p === EMBER && q === EMBER) return { area: around(L, b, 2), turned: [] };
  if (p === EMBER) return { area: cross(L, b, 3), turned: [] };
  return { area: [...cross(L, b, 1), ...diagonals(L, b)], turned: [] };
}

export const copy = (st) => ({ ...st, cells: st.cells.slice(), frost: st.frost.slice(), collected: st.collected.slice() });
const newStep = (chain) => ({ cleared: [], fired: [], made: [], hit: [], thawed: [], caught: [], found: [], fell: [], spawned: [], out: [], rose: [], away: [], lit: [], dug: [], points: 0, time: 0, chain });

/**
 * Clears `area` (set off by special jewels) and the groups, with every special jewel they reach. `at`: the cells the
 * player moved, where a new special jewel goes first. `spent`: special jewels that have done their work already.
 * The first cell of `area` is the special jewel it comes from. Each that fires tells what it took itself (`took`), so the
 * renderer can show one after the other.
 */
function clear(L, st, step, groups, area, at, spent = []) {
  const { cells, frost } = st, before = Array.from(cells);
  const made = new Map(), seen = new Set(), queue = [];
  for (const g of groups) {
    const kind = L.specials ? madeBy(g) : PLAIN;
    if (kind) {
      const mid = g.longest[g.longest.length >> 1];
      const spot = [...at, kind === THUNDER ? g.cross : mid, ...g.cells].find((i) => g.cells.includes(i) && !chained(before[i]));
      if (spot != null) {
        made.set(spot, cell(kind === PRISM ? 0 : colorOf(before[spot]), kind));
        step.points += MADE_POINTS[kind] * step.chain;
      }
    }
    for (const i of g.cells) queue.push([i, true, -1]);
  }
  for (const i of area) queue.push([i, false, area[0]]);
  const taken = (i, from) => { if (from >= 0 && from !== i) step.fired.find((f) => f.at === from)?.took.push(i); };
  const stones = new Set(), gone = new Set(); // colours a Prism has taken
  if (area.length > 1 && kindOf(before[area[0]]) === PRISM) gone.add(colorOf(before[area[1]])); // the one it was swapped with
  for (let n = 0; n < queue.length; n++) {
    const [i, line, from] = queue[n], v = before[i];
    if (seen.has(i) || v <= 0) continue;
    if (isStone(v)) { if (!stones.has(i)) taken(i, from); stones.add(i); continue; }
    seen.add(i);
    if (isKey(v)) continue;
    taken(i, from);
    if (line) for (const k of [i - 1, i + 1, i - L.cols, i + L.cols]) if (k >= 0 && k < cells.length && neighbours(L, i, k) && isStone(before[k])) stones.add(k);
    if (frost[i]) { frost[i]--; step.thawed.push(i); }
    if (chained(v)) { cells[i] = withHolds(v, holdsOf(v) - 1); step.hit.push(i); continue; }
    if (isSpecial(v) && !spent.includes(i)) {
      step.fired.push({ at: i, kind: kindOf(v), took: [] });
      for (const k of reach(L, before, i, kindOf(v), from, gone)) queue.push([k, false, i]);
    }
    cells[i] = EMPTY;
    step.cleared.push(i);
    st.collected[colorOf(v)]++;
    if (hasTime(v)) step.time++;
    if (isLantern(v)) { st.lanterns++; step.caught.push(i); }
  }
  for (const i of stones) {
    const left = holdsOf(before[i]) - 1;
    cells[i] = left > 0 ? withHolds(before[i], left) : EMPTY;
    (left > 0 ? step.hit : step.cleared).push(i);
    if (left <= 0 && hasTreasure(before[i])) step.found.push(i);
  }
  for (const [i, v] of made) { cells[i] = v; step.made.push({ at: i, cell: v }); }
  step.points += (step.cleared.length * JEWEL_POINTS + step.caught.length * LANTERN_POINTS + step.found.length * TREASURE_POINTS) * step.chain;
}

/** Everything falls as far as it can (over gaps too), keys at the bottom leave. */
function settle(L, st, step) {
  const { cells } = st;
  for (let x = 0; x < L.cols; x++) {
    let to = (L.rows - 1) * L.cols + x;
    while (to >= 0 && cells[to] === GAP) to -= L.cols;
    if (to >= 0 && isKey(cells[to])) { cells[to] = EMPTY; st.keys++; step.out.push(to); }
    for (let from = to; from >= 0; from -= L.cols) {
      if (cells[from] <= 0) continue;
      while (to > from && cells[to] !== EMPTY) to -= L.cols;
      if (to > from) { cells[to] = cells[from]; cells[from] = EMPTY; step.fell.push([from, to]); }
    }
  }
}

/** Every lantern rises a cell and changes places with what lies above it (over gaps too); from the top it drifts away. */
/** The next cell of the board above, past gaps; below 0 at the top. */
export function above(L, i) {
  let to = i - L.cols;
  while (to >= 0 && L.start[to] === GAP) to -= L.cols;
  return to;
}
function drift(L, st, step) {
  const { cells } = st, was = Array.from(cells, (_, i) => i);
  for (let i = 0; i < cells.length; i++) {
    if (!isLantern(cells[i])) continue;
    const to = above(L, i);
    if (to < 0) { cells[i] = EMPTY; st.escaped = true; step.away.push(i); continue; }
    [cells[to], cells[i]] = [cells[i], cells[to]];
    [was[to], was[i]] = [was[i], was[to]];
  }
  was.forEach((from, to) => { if (from !== to) step.rose.push([from, to]); });
}
/** New lanterns at the bottom, of the jewels that lie there and have a cell above to rise to: in a level as many as it began with, as far as its goal needs them. */
function light(L, st, step) {
  const { cells } = st, chance = () => { const [v, rng] = draw(st.rng); st.rng = rng; return v; };
  let n = 0;
  if (L.spawn.lanterns) n = Math.floor(L.spawn.lanterns + chance());
  else if (L.goals.lanterns) n = cells.filter(isLantern).length < Math.min(L.lanterns, L.goals.lanterns - st.lanterns) ? 1 : 0;
  const free = [];
  for (let x = 0; x < L.cols; x++) {
    let i = (L.rows - 1) * L.cols + x;
    while (i >= 0 && cells[i] === GAP) i -= L.cols;
    if (above(L, i) >= 0 && colorOf(cells[i]) && cells[i] === cell(colorOf(cells[i]))) free.push(i);
  }
  for (; n > 0 && free.length; n--) {
    const [at] = free.splice(Math.floor(chance() * free.length), 1);
    cells[at] = withKind(cells[at], LANTERN);
    step.lit.push({ at, cell: cells[at] });
  }
}

/** The ground is as many rows high; with less the board goes deeper. */
const GROUND = 3;
/** Everything goes up a row, the top one leaves, and new ground comes at the bottom. */
function dig(L, st, step) {
  const { cells } = st, { jewel, treasure, hard } = L.spawn.ground, chance = () => { const [v, rng] = draw(st.rng); st.rng = rng; return v; };
  cells.copyWithin(0, L.cols);
  for (let at = cells.length - L.cols; at < cells.length; at++) {
    const what = chance(), hits = 1 + (chance() < hard) + (chance() < hard * hard);
    cells[at] = what < jewel ? cell(1 + Math.floor(chance() * L.colors)) : cell(0, STONE, hits, 0, what < jewel + treasure);
    step.dug.push({ at, cell: cells[at] });
  }
  st.depth++;
}

/** New jewels in every empty cell; `calm`: only such as make no line. */
function refill(L, st, step, calm) {
  const { cells } = st;
  for (let x = 0; x < L.cols; x++) {
    let above = 0;
    for (let i = (L.rows - 1) * L.cols + x; i >= 0; i -= L.cols) {
      if (cells[i] !== EMPTY) continue;
      const [v, rng] = draw(st.rng);
      const [extra, rng2] = draw(rng);
      st.rng = rng2;
      const { time = 0, fuse = 0, fuseMoves = 9 } = L.spawn;
      let c = 1 + Math.floor(v * L.colors);
      cells[i] = c;
      for (let k = 0; calm && k < L.colors && inLine(L, cells, i); k++) { c = (c % L.colors) + 1; cells[i] = c; }
      cells[i] = cell(c, PLAIN, 0, extra < fuse ? fuseMoves : 0, extra >= fuse && extra < fuse + time);
      step.spawned.push({ at: i, cell: cells[i], above: ++above });
    }
  }
}

/** Gives the jewels that still stand in a line another colour. */
export function calmDown(L, cells) {
  for (let i = 0; i < cells.length; i++) for (let c = 1; c <= L.colors && inLine(L, cells, i); c++) cells[i] = withColor(cells[i], c);
}

/** Mixes the jewels until there is a move and no line; when no order has one (a small board), they get new colours. False when that does not work out either. */
function mix(L, st) {
  const at = [];
  st.cells.forEach((v, i) => { if (movable(v) && !isKey(v) && !isLantern(v)) at.push(i); });
  const old = at.map((i) => st.cells[i]), good = () => !at.some((i) => inLine(L, st.cells, i)) && hasMove(L, st);
  for (let n = 0; n < 60; n++) {
    const next = [...old];
    for (let i = next.length - 1; i > 0; i--) { const [v, rng] = draw(st.rng); st.rng = rng; const j = Math.floor(v * (i + 1)); [next[i], next[j]] = [next[j], next[i]]; }
    at.forEach((i, k) => { st.cells[i] = next[k]; });
    if (good()) return true;
  }
  at.forEach((i, k) => { st.cells[i] = old[k]; });
  for (let n = 0; n < 200; n++) {
    for (const i of at) if (colorOf(st.cells[i])) { const [v, rng] = draw(st.rng); st.rng = rng; st.cells[i] = withColor(st.cells[i], 1 + Math.floor(v * L.colors)); }
    if (good()) return true;
  }
  at.forEach((i, k) => { st.cells[i] = old[k]; });
  return false;
}

/** A state before the first move. */
export const stateOf = (cells, frost, seed) => ({ cells: Int16Array.from(cells), frost: Uint8Array.from(frost), rng: seed >>> 0, moves: 0, score: 0, collected: new Array(COLORS + 1).fill(0), keys: 0, lanterns: 0, crafted: 0, depth: 0, won: false, fused: false, escaped: false });
export function initialState(L) {
  const st = stateOf(L.start, L.frost, L.seed);
  for (let n = 0; L.open.length && n < 200; n++) {
    for (const i of L.open) st.cells[i] = L.start[i];
    for (const i of L.open) {
      const [v, rng] = draw(st.rng);
      st.rng = rng;
      let c = 1 + Math.floor(v * L.colors);
      st.cells[i] = withColor(L.start[i], c);
      for (let k = 0; k < L.colors && inLine(L, st.cells, i); k++) { c = (c % L.colors) + 1; st.cells[i] = withColor(L.start[i], c); }
    }
    if (hasMove(L, st)) break;
  }
  return st;
}

/** The four cells of the block whose top left cell is `at`, clockwise; null where it does not lie on the board. */
export function blockAt(L, at) {
  if (at < 0 || at % L.cols === L.cols - 1 || at + L.cols >= L.cols * L.rows) return null;
  return [at, at + 1, at + L.cols + 1, at + L.cols];
}

/** The cells after the player's own part of a move, before anything is cleared; null when it is not allowed. */
function moved(L, st, move) {
  const cells = st.cells.slice();
  if (move.kind === 'turn') {
    const block = L.turn ? blockAt(L, move.at) : null;
    if (!block || !block.every((i) => movable(cells[i]))) return null;
    block.forEach((i, k) => { cells[block[(k + 1) % 4]] = st.cells[i]; });
    return cells;
  }
  const { a, b } = move;
  if (L.turn || !(a >= 0 && b >= 0 && a < cells.length && b < cells.length) || !neighbours(L, a, b) || !movable(cells[a]) || !movable(cells[b])) return null;
  cells[a] = st.cells[b]; cells[b] = st.cells[a];
  return cells;
}
/** A swap that fires without a line: two special jewels, or a Prism with any jewel of a colour. */
const sparks = (cells, a, b) => (isSpecial(cells[a]) && isSpecial(cells[b])) || (kindOf(cells[a]) === PRISM && colorOf(cells[b]) > 0) || (kindOf(cells[b]) === PRISM && colorOf(cells[a]) > 0);

const works = (L, cells, { a, b }) => sparks(cells, a, b) || inLine(L, cells, a) || inLine(L, cells, b);

/** Every move that is allowed now. */
export function movesOf(L, st, first = false) {
  const out = [], cells = st.cells.slice(); // one board for all of them: each swap is tried on it and taken back
  for (let i = 0; i < cells.length; i++) {
    if (!movable(cells[i])) continue;
    if (L.turn) {
      const block = blockAt(L, i);
      if (block && block.every((k) => movable(cells[k]))) out.push({ kind: 'turn', at: i });
    } else for (const b of [i + 1, i + L.cols]) {
      if (b >= cells.length || !neighbours(L, i, b) || !movable(cells[b])) continue;
      const move = { kind: 'swap', a: i, b }, v = cells[i], w = cells[b];
      cells[i] = w; cells[b] = v;
      if (works(L, cells, move)) out.push(move);
      cells[i] = v; cells[b] = w;
    }
    if (first && out.length) return out;
  }
  return out;
}
export const hasMove = (L, st) => movesOf(L, st, true).length > 0;

/** Whether a swap sets off special jewels: it stands alone, no other move is cleared with it. */
export const isSpark = (st, move) => move.kind === 'swap' && sparks(st.cells, move.a, move.b);
/** The cells a move touches; for a new special jewel, where it goes first. */
export const cellsOf = (L, move) => (move.kind === 'turn' ? blockAt(L, move.at) ?? [] : [move.b, move.a]);

/** The player's own part of a move, in `st`; false (and nothing done) when it is not allowed. */
export function makeMove(L, st, move) {
  const cells = moved(L, st, move);
  if (!cells || (!L.turn && !works(L, cells, move))) return false;
  st.cells = cells;
  st.moves++;
  return true;
}

/**
 * Clears what stands in line, as the step `chain` of a cascade; nothing falls yet. `moves`: those the player has just
 * made, which can set off special jewels (a swap that does: only that one); without any the board has changed by itself.
 */
export function clearRound(L, st, chain, moves = []) {
  const { cells } = st, step = newStep(chain), at = moves.flatMap((m) => cellsOf(L, m)), move = moves[0];
  let area = [], spent = [];
  if (move && isSpark(st, move)) {
    const { a, b } = move;
    spent = [a, b];
    if (isSpecial(cells[a]) && isSpecial(cells[b])) {
      const two = together(L, Array.from(cells), a, b);
      for (const i of two.turned) cells[i] = withKind(cells[i], two.kind);
      if (kindOf(cells[a]) !== PRISM || kindOf(cells[b]) === PRISM) spent = [b, a]; // from where it goes off
      area = [...spent, ...two.area];
    } else {
      const prism = kindOf(cells[a]) === PRISM ? a : b;
      area = [prism, ...ofColor(cells, colorOf(cells[prism === a ? b : a]))];
    }
    // `with`: the kind of the other one of two that go off together; that one takes nothing of its own
    const fire = spent.filter((i) => isSpecial(cells[i]));
    fire.forEach((i, n) => step.fired.push({ at: i, kind: kindOf(cells[i]), took: [], ...(!n && fire[1] != null && { with: kindOf(cells[fire[1]]) }) }));
  }
  // a Prism goes off when it is turned: nothing can be swapped with it there; two clear the board, as when swapped
  if (move?.kind === 'turn') {
    area = at.filter((i) => kindOf(cells[i]) === PRISM);
    if (area.length > 1) area = [...area, ...Array.from(cells, (_, i) => i)];
  }
  const groups = linesAt(L, cells);
  if (groups.length || area.length) clear(L, st, step, groups, area, at, spent);
  if (move) st.crafted += step.made.length; // the player's own: a cascade's special jewels are luck
  st.score += step.points;
  return step;
}
/** Lets everything fall and new jewels come, after the clearing that is step `round` of its cascade; goes into `step`. */
export function fallRound(L, st, round, step = newStep(round)) {
  settle(L, st, step);
  if (L.refill) refill(L, st, step, round > MAX_STEPS - 10);
  return step;
}

/** Clears and lets fall for as long as that goes on. */
function cascade(L, st, steps, move) {
  const first = steps.length;
  for (let chain = 1; chain <= MAX_STEPS; chain++) {
    const step = fallRound(L, st, chain, clearRound(L, st, chain, chain === 1 && move ? [move] : []));
    if (!step.cleared.length && !step.hit.length && !step.out.length && !step.fell.length) break;
    steps.push(step);
  }
  if (steps.length - first === MAX_STEPS) calmDown(L, st.cells);
}

/** Every fuse has a move less. `least`: none goes below it (1 while the cascade still runs: it can be cleared yet). */
export function burn(st, least = 0) {
  const { cells } = st;
  for (let i = 0; i < cells.length; i++) {
    const f = fuseOf(cells[i]);
    if (!f || f <= least) continue;
    cells[i] = withFuse(cells[i], f - 1);
    if (f === 1) st.fused = true;
  }
}
/** The lanterns rise and new ones light up; null when there is nothing of that. */
export function rise(L, st) {
  if (!L.spawn.lanterns && !L.goals.lanterns && !st.cells.some(isLantern)) return null;
  const step = newStep(1);
  drift(L, st, step);
  if (!st.escaped) light(L, st, step);
  return step.rose.length || step.away.length || step.lit.length ? step : null;
}
/** The board goes a row deeper; null when the ground is still high enough, or there is none. */
export function digRound(L, st) {
  if (!L.spawn.ground || st.cells.subarray(0, (L.rows - GROUND + 1) * L.cols).some(isStone)) return null;
  const step = newStep(1);
  dig(L, st, step);
  return step;
}
/** Mixes the board when it has no move left; whether it did. */
export const shuffle = (L, st) => L.refill && !L.def.ends && !doomed(st) && !hasMove(L, st) && mix(L, st);

/** Makes a move; null when it is not allowed (a swap that lines up nothing). */
export function play(L, before, move) {
  const st = copy(before), steps = [];
  if (!makeMove(L, st, move)) return null;
  cascade(L, st, steps, move);
  burn(st);
  // (the move that reaches the goal lets none of them away)
  if (!st.fused && (before.won || !isWon(L, st))) {
    const step = rise(L, st);
    if (step) { steps.push(step); if (!st.escaped) cascade(L, st, steps); }
  }
  for (let step; (step = digRound(L, st));) { steps.push(step); cascade(L, st, steps); }
  st.won = isWon(L, st);
  const shuffled = shuffle(L, st);
  return { state: st, steps, shuffled, points: st.score - before.score };
}

/** What is still missing for each goal of the level (0: reached). */
export function goalsLeft(L, st) {
  const g = L.goals, out = {};
  if (g.points) out.points = Math.max(0, g.points - st.score);
  if (g.collect) out.collect = Object.fromEntries(Object.entries(g.collect).map(([c, n]) => [c, Math.max(0, n - st.collected[JEWELS.indexOf(c) + 1])]));
  if (g.frost) out.frost = st.frost.reduce((n, v) => n + (v > 0 ? 1 : 0), 0);
  if (g.keys) out.keys = st.cells.reduce((n, v) => n + (isKey(v) ? 1 : 0), 0);
  if (g.lanterns) out.lanterns = Math.max(0, g.lanterns - st.lanterns);
  if (g.treasure) out.treasure = st.cells.reduce((n, v) => n + (hasTreasure(v) ? 1 : 0), 0);
  if (g.stones) out.stones = st.cells.reduce((n, v) => n + (isStone(v) ? 1 : 0), 0);
  if (g.chains) out.chains = st.cells.reduce((n, v) => n + (chained(v) ? 1 : 0), 0);
  if (g.clear) out.clear = st.cells.reduce((n, v) => n + (v > 0 ? 1 : 0), 0);
  return out;
}
/** Over whatever comes: a fuse has run out, or a lantern got away. Lost, too, unless the goal was reached before. */
export const doomed = (st) => st.fused || st.escaped;
/** Whether the goal is reached. The level goes on from there (`isOver`), and nothing takes the win away again (`st.won`). */
export function isWon(L, st) {
  if (st.won) return true;
  if (doomed(st) || !Object.keys(L.goals).length) return false;
  return Object.values(goalsLeft(L, st)).every((v) => (typeof v === 'number' ? v === 0 : Object.values(v).every((n) => n === 0)));
}
export const movesLeft = (L, st) => L.moves - st.moves;
export const isLost = (L, st) => !isWon(L, st) && (doomed(st) || movesLeft(L, st) <= 0 || !hasMove(L, st));
/** Whether no more can be played: a level goes on after its goal until the moves are used up; a puzzle ends with its board. */
export const isOver = (L, st) => isLost(L, st) || (isWon(L, st) && (!!L.goals.clear || doomed(st) || movesLeft(L, st) <= 0 || !hasMove(L, st)));
/** The points of a game; a win has at least one (a key can drop out without a line). */
export const finalScore = (L, st) => (isWon(L, st) ? Math.max(1, st.score) : st.score);
/** Stars for a win: its points against the level's three lines; a win has at least one. */
export const starsFor = (def, score) => (score >= def.stars[2] ? 3 : score >= def.stars[1] ? 2 : 1);
