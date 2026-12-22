// Hive's level generator: a comb, its honey, then clues grown until the solver gets through, then thinned until the
// level is as hard as asked. Every level it returns can be solved without a guess (the solver proves it).
import { EXTREME, TIERS, lean, rate, shortfall, spaced, starLines, within } from './classify.js';
import { makeRng, shuffle } from './random.js';
import { APART, HIDDEN, NONE, PLAIN, RADIUS, TOGETHER, atHole, isTogether, linesClash, makeLine, parse, serialize } from './rules.js';
import { latticeOf } from './lattice.js';
import { STYLES, shape } from './shapes.js';
import { createSolver, outsideOf, solve } from './solver.js';
import { packBlocks } from './tilings/pack.js';

/** The mark of each kind of run feature. */
const RUN_MARK = { together: TOGETHER, apart: APART };

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * Solver limits for a tier: what the player of that tier is expected to do (the ladder up to the tier's grade). Easy
 * never needs the honey left: a new player does not think of the counter (classify.js `rate` holds it to that too).
 */
export function limitsFor(tier) {
  const scale = Math.max(1, Math.min(5, tier));
  return scale <= 1 ? { scale, useTotal: false } : { scale };
}

/**
 * A level of w × h positions (in the tiling's own grid: octagon boards in doubled coordinates, blocks in units), of
 * `tier` (1..5, or 6 for Extreme: classify.js EXTREME), using `features` (see features.js), on `tiling` ('hex' unless given; see tilings/). Deterministic for a seed unless
 * timeMs (55 s unless given: a full-size Master stays under a minute) cuts it short. Returns { level, rating, off } (the closest found when none hit it; off: how far it is from what
 * was asked, 0 when it hits), or null.
 * `mask` (w × h, 1 = cell): the comb's shape given (the editor's Generate fills a drawn one) instead of one made here.
 * @param {{ w: number, h: number, tier: number, features: string[], seed?: number, timeMs?: number, tries?: number, style?: string, teach?: string, air?: number, mask?: ArrayLike<number>, tiling?: string, blocks?: string[] }} opts
 * @returns {{ level: { tiling?: string, blocks?: string[], w: number, h: number, rows: string[], marks: string[], lines: [number, number, string, string][], patches?: string[], tier: number, stars: number[] }, rating: ReturnType<typeof rate>, off: number } | null}
 */
export function generate({ w, h, tier, features, seed = 1, timeMs = 55000, tries, style, teach, air, mask, tiling = 'hex', blocks }) {
  // (positions that can hold a cell: w × h on hexagons and blocks, about half of it on octagon boards)
  const size = latticeOf(tiling, w, h).size;
  tries ??= size <= 300 ? 80 : 30;
  const rng = makeRng(seed);
  const t0 = now();
  let best = null;
  // how far a level is from what was asked: its tier first, then the asked features it does not use, then (Hard and
  // up) a long stretch of easy moves, which plays like scrolling
  // (more than half the board, or 60 cells, in one run), a level lean for its tier and one whose harder steps come
  // one right after the other (classify.js `spaced`); a level teaching a feature
  // that can be solved without it is far off
  // (Extreme is asked as a tier above Master and rated Master: classify.js EXTREME)
  const off = (c) => Math.abs(c.rating.tier - Math.min(tier, 5)) * 10 + c.missing.length +
    (tier >= 3 && c.rating.stats.longest > Math.min(60, c.rating.stats.capped / 2) ? 1 : 0) +
    (lean(c.rating, tier) ? 1 : 0) + (tier >= 3 && tier < EXTREME && !spaced(c.rating) ? 1 : 0) + (teach ? teaches(c.board, teach, limitsFor(tier, c.board.n)) : 0) +
    // a step off the ladder: what a solver finds, not a player
    (c.rating.beyond ? 10 : 0) +
    // a level that opens with a hard step: nothing to get going on
    (tier >= 2 && c.rating.stats.hard && c.rating.stats.lead === 0 ? 1 : 0) +
    // an open cell inside a patch (grow opens one only when nothing else is left): its number sits by the patch's and
    // reads as a mistake, so it weighs more than the mild flaws (below a missed tier still)
    (c.board.patches.some((p) => p.cells.some((v) => c.board.open[v])) ? 3 : 0) +
    // a comb of 50 cells or more whose patches hold fewer than five cells, or one over 100 with under 30 % of the cells
    // its caps allow: a lone small patch looks forgotten (weighs as an open cell in a patch: both read as mistakes)
    (c.board.patches.length && starved(c.board, features) ? 3 : 0) +
    // a lesson on patches whose patches all count 0 or all their cells: it teaches a glance, not a count
    (teach === 'patch' && c.board.patches.every((p) => { const k = p.cells.reduce((a, v) => a + c.board.honey[v], 0); return k === 0 || k === p.cells.length; }) ? 1 : 0);
  // islands need room: on a small board they are scraps
  // (wild counts twice: no two of its combs look alike)
  const styles = [...(size < 150 ? STYLES.filter((s) => s !== 'islands') : STYLES), 'wild'];
  let st = null, longest = 0;
  for (let attempt = 0; attempt < tries; attempt++) {
    // one family for ten tries (drawn each try, the solid families that hit a tier easily crowd out the airy ones)
    if (attempt % 10 === 0) st = style ?? styles[Math.floor(rng() * styles.length)];
    const t = now();
    // how much of the board stays empty (shapes.js): its own for each level unless asked
    const cand = attemptOnce(rng, { w, h, tier, features: new Set(features), style: st, teach, air: air ?? rng(), given: mask, tiling, size, blocks });
    if (cand) {
      if (off(cand) === 0) return finish(cand);
      // (of two Extremes equally far off, the one that asks more)
      if (!best || off(cand) < off(best) || (tier >= EXTREME && off(cand) === off(best) && cand.rating.score > best.rating.score)) best = cand;
    }
    // no try that would end past the time given
    longest = Math.max(longest, now() - t);
    if (now() - t0 + longest > timeMs) break;
  }
  return best ? finish(best) : null;

  function finish({ board, rating, solved }) {
    // (off: how far it is from what was asked, as the tries were judged; 0 when it hits)
    return { level: serialize(board, { tier: rating.tier, stars: starLines(board, rating.tier, solved) }), rating, off: off({ board, rating, missing: unused(board, new Set(features), solved) }) };
  }
}

function attemptOnce(rng, { w, h, tier, features, style: st, teach, air, given, tiling, size, blocks }) {
  const holes = features.has('hole') ? 1 + Math.floor(rng() * 3) : rng() < 0.3 ? 1 : 0;
  // a lesson on hole clues keeps to punched holes (gaps scattered by air are holes too, but one cell small)
  const mask = given ? Uint8Array.from(given) : shape(rng, w, h, { style: st, holes, air, lace: teach !== 'hole', tiling });
  const board = parse(skeleton(rng, tiling, mask, w, h, blocks));
  layHoney(rng, board, tier);
  // not a scrap of the board asked for (a shape given is taken as it is; on blocks the comb's units count)
  const comb = mask.reduce((a, b) => a + b, 0);
  if (!given && comb < Math.max(12, size * (size <= 150 ? 0.35 : 0.2))) return null;
  markEmpty(rng, board, features);
  let lines = features.has('line') ? lineCandidates(board, features) : [];
  // a lesson on line clues starts from lines that hold something
  if (teach === 'line' || teach === 'hole') lines = lines.filter((l) => l.cells.some((c) => board.honey[c]));
  if (features.has('hole') && !lines.some((l) => l.atHole)) return null;

  const limits = limitsFor(tier, board.n);
  grow(rng, board, lines, features, limits, teach);
  thin(rng, board, features, tier, limits, teach);
  trimOpen(board);
  reopen(rng, board, features, tier, limits, teach);
  dropIdle(rng, board, features, tier, limits, teach);
  // the steps after trimming may leave an open cell in a patch again: trim once more, then drop what still has one
  trimOpen(board);
  dropOpen(board);
  if (features.has('hole') && !board.lines.some((l) => l.atHole)) return null;
  const solved = solve(board);
  const rating = rate(board, solved);
  return rating.tier ? { board, rating, solved, missing: unused(board, features, solved) } : null;
}

/**
 * Whether the level needs a feature's clues: without them (run marks plain, radius counts and line clues gone, `?`
 * shown as numbers) it can no longer be solved within `limits` (for `hidden`: it gets easier).
 */
export function needed(board, feature, limits) {
  const b = strip(board, feature);
  if (feature === 'hidden') {
    b.mark = b.mark.map((m) => (m === HIDDEN ? PLAIN : m));
    return rate(b, solve(b, limits)).score <= rate(board, solve(board, limits)).score - 1;
  }
  return !solve(b, limits).solved;
}

/**
 * How far a level is from teaching `feature` (0: it does): it must need the feature (10 if not), and meet it early: at
 * most 40 % of the capped cells can be decided without it (1). Hole lessons add a hole clue and an edge clue on one
 * line, neither of them 0 (1).
 */
export function teaches(board, feature, limits) {
  if (!needed(board, feature, limits)) return 10;
  let off = 0;
  if (feature !== 'hidden') {
    const b = strip(board, feature);
    const s = solve(b, limits);
    let capped = 0, decided = 0;
    for (let c = 0; c < board.n; c++) if (!board.open[c]) { capped++; if (s.state[c] >= 0) decided++; }
    if (decided > capped * 0.4) off++;
  }
  if (feature === 'hole') {
    const count = (l) => l.cells.reduce((k, c) => k + board.honey[c], 0);
    const pair = board.lines.some((l) => atHole(board, l) && count(l) > 0 && board.lines.some((o) => o !== l && !atHole(board, o) && o.dir === l.dir && count(o) > count(l) && l.cells.every((c) => o.cells.includes(c))));
    if (!pair) off++;
  }
  if (feature === 'line' && board.lines.some((l) => !l.cells.some((c) => board.honey[c]))) off++;
  return off;
}

/** The board without a feature's clues (as `needed` takes them away). */
function strip(board, feature) {
  const b = { ...board, mark: Uint8Array.from(board.mark), lines: board.lines.map((l) => ({ ...l })) };
  const run = (m) => m === TOGETHER || m === APART;
  if (feature === 'together' || feature === 'apart') { const k = RUN_MARK[feature]; b.mark = b.mark.map((m, c) => (m === k && !b.honey[c] ? PLAIN : m)); }
  else if (feature === 'radius') b.mark = b.mark.map((m) => (m === RADIUS ? 0 : m));
  else if (feature === 'line') b.lines = [];
  else if (feature === 'lineRun') for (const l of b.lines) { if (run(l.mod)) l.mod = PLAIN; }
  else if (feature === 'hole') b.lines = b.lines.filter((l) => !atHole(board, l));
  else if (feature === 'patch') b.patches = [];
  return b;
}


/** The asked features no step of the solution uses (`hidden`: none hidden). */
export function unused(board, features, solved) {
  const used = new Set(solved.steps.flatMap((s) => s.kinds ?? []));
  const need = { radius: ['radius'], line: ['line', 'lineRun', 'hole'], lineRun: ['lineRun'], hole: ['hole'], patch: ['patch'] };
  const out = [];
  for (const f of features) {
    if (f === 'hidden') { if (!board.mark.includes(HIDDEN)) out.push(f); continue; }
    // together and apart: the mark is there and some step used a run mark (the solver names both 'ring')
    if (f === 'together' || f === 'apart') { if (!used.has('ring') || !board.mark.some((m, c) => m === RUN_MARK[f] && !board.honey[c])) out.push(f); continue; }
    if (need[f] && !need[f].some((k) => used.has(k))) out.push(f);
  }
  return out;
}

/** Capped cells no clue will ever count (only the honey total would decide them). */
export function uncovered(board) {
  const covered = new Uint8Array(board.n);
  for (const l of board.lines) for (const c of l.cells) covered[c] = 1;
  for (const p of board.patches ?? []) for (const c of p.cells) covered[c] = 1;
  for (let c = 0; c < board.n; c++) {
    const cells = board.honey[c] ? (board.mark[c] === RADIUS ? board.radius[c] : null) : board.mark[c] !== HIDDEN ? board.rings[c] : null;
    if (cells) for (const v of cells) if (v >= 0) covered[v] = 1;
  }
  let k = 0;
  for (let c = 0; c < board.n; c++) if (!board.open[c] && !covered[c]) k++;
  return k;
}

/** The cells next to cell c. */
const neighbours = (board, c) => board.rings[c].filter((v) => v >= 0);

/**
 * The level of a comb (w × h, 1 = cell), all cells empty, capped and plain; blocks are packed from the comb's units,
 * or taken as given (the editor's comb with its blocks drawn).
 */
function skeleton(rng, tiling, mask, w, h, given) {
  const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (mask[y * w + x] ? 'e' : '.')).join(''));
  const level = { w, h, rows, marks: rows.map((r) => r.replace(/e/g, 'n')), lines: [] };
  if (tiling === 'hex') return level;
  return { tiling, ...level, ...(tiling === 'blocks' ? { blocks: given ? [...given] : packBlocks(rng, mask, w, h) } : {}) };
}

/**
 * Honey in nests spread over the comb (about 35-45 % on Easy, up to 58 % on Master: honey shows no count), balanced
 * across the board, every cell next to an empty one (so some clue counts it), and few 0s. Sets honey and marks.
 */
function layHoney(rng, board, tier) {
  const cells = range(board.n);
  const p = Math.min(0.62, 0.38 + 0.03 * tier + rng() * 0.06); // some honey turns empty below
  // the best of a few: balanced across the board, without a wide field of 0s
  let honey = null, bestBad = Infinity;
  for (let tryNo = 0; tryNo < 6; tryNo++) {
    const cand = nests(rng, board, p);
    const bad = imbalance(cand, board) + Math.max(0, zeroField(cand, board) - (8 + cells.length / 40)) * 0.05;
    if (bad < bestBad) { bestBad = bad; honey = cand; }
    if (bad === 0) break;
  }
  // every cell needs an empty neighbour: inside a clump, one becomes empty
  for (let pass = 0; pass < 3; pass++) {
    for (const i of shuffle(rng, [...cells])) {
      const nb = neighbours(board, i);
      if (nb.some((k) => !honey[k])) continue;
      honey[nb[Math.floor(rng() * nb.length)]] = 0;
    }
  }
  // 0s are rare: most empty cells with no honey around turn to honey themselves (each of their neighbours, all empty,
  // then counts one more, and the cell keeps empty neighbours of its own)
  for (const i of shuffle(rng, [...cells])) {
    if (honey[i] || neighbours(board, i).some((k) => honey[k])) continue;
    if (rng() < 0.85) honey[i] = 1;
  }
  for (const c of cells) { board.honey[c] = honey[c]; board.mark[c] = honey[c] ? NONE : PLAIN; }
}

/** Honey grown from nests placed far apart, then smoothed into clumps and runs. */
function nests(rng, board, p) {
  // (an empty comb draws as before, with no distances: the null check after the honey turns it down)
  const cells = range(board.n), dist = (a, b) => (a >= 0 && b >= 0 ? board.geo.cellSteps(board, a, b) : NaN);
  const k = 3 + Math.floor(rng() * 3) + Math.floor(cells.length / 30);
  // about one nest in three on the rim, or the rim is all 0s
  const rim = cells.filter((c) => board.rings[c].some((v) => v < 0));
  const seeds = [cells[Math.floor(rng() * cells.length)]];
  while (seeds.length < k) {
    let best = -1, bestD = -1;
    const from = rim.length && seeds.length % 3 === 1 ? rim : cells;
    for (let t = 0; t < 12; t++) {
      const c = from[Math.floor(rng() * from.length)];
      const d = Math.min(...seeds.map((s) => dist(s, c)));
      if (d > bestD) { bestD = d; best = c; }
    }
    seeds.push(best);
  }
  const sigma = 1 + rng() * 0.9;
  const field = new Map(cells.map((c) => [c, seeds.reduce((f, s) => f + Math.exp(-(dist(s, c) ** 2) / (2 * sigma * sigma)), 0) + rng() * 0.35]));
  const order = [...cells].sort((a, b) => field.get(b) - field.get(a));
  let honey = new Uint8Array(board.n);
  for (let i = 0; i < Math.round(p * cells.length); i++) honey[order[i]] = 1;
  // one smoothing pass: a cell follows its neighbours a little
  const next = new Uint8Array(board.n);
  for (const i of cells) {
    const nb = neighbours(board, i);
    const share = nb.length ? nb.reduce((a, k) => a + honey[k], 0) / nb.length : 0;
    next[i] = rng() < 0.55 ? honey[i] : share > 0.5 ? 1 : share < 0.34 ? 0 : honey[i];
  }
  return next;
}

/** How far the honey share of the board's sixths (3 × 2, those of 8 cells or more) strays past 20 points (0: fine). */
function imbalance(honey, board) {
  const { w, h, n } = board;
  let all = 0;
  for (let c = 0; c < n; c++) all += honey[c];
  all /= n;
  const q = Array.from({ length: 6 }, () => [0, 0]);
  for (let c = 0; c < n; c++) { const [x, y] = board.pos[c]; const k = Math.min(2, Math.floor((x * 3) / w)) + (y < h / 2 ? 0 : 3); q[k][0]++; q[k][1] += honey[c]; }
  return q.reduce((bad, [n, k]) => bad + (n < 8 ? 0 : Math.max(0, Math.abs(k / n - all) - 0.2)), 0);
}

/** The largest group of touching empty cells with no honey around them (each shows a 0). */
function zeroField(honey, board) {
  const zero = (c) => !honey[c] && neighbours(board, c).every((k) => !honey[k]);
  const seen = new Uint8Array(board.n);
  let most = 0;
  for (let c = 0; c < board.n; c++) {
    if (seen[c] || !zero(c)) continue;
    let size = 0;
    const stack = [c];
    seen[c] = 1;
    while (stack.length) {
      const i = stack.pop();
      size++;
      for (const k of neighbours(board, i)) if (!seen[k] && zero(k)) { seen[k] = 1; stack.push(k); }
    }
    most = Math.max(most, size);
  }
  return most;
}

/**
 * Empty cells start with {n} (feature together) or -n- (apart) on about 60 % of those where the honey around makes it
 * mean something; a level with only one of the two leaves the other kind of cell a plain count.
 */
function markEmpty(rng, board, features) {
  if (!features.has('together') && !features.has('apart')) return;
  for (let c = 0; c < board.n; c++) {
    if (board.honey[c] || rng() >= 0.6) continue;
    const ring = board.rings[c];
    const flags = ring.map((v) => v >= 0 && board.honey[v] === 1);
    const k = flags.filter(Boolean).length, cells = ring.filter((v) => v >= 0).length;
    if (k < 2 || k >= cells) continue;
    const kind = isTogether(flags, true) ? 'together' : 'apart';
    if (features.has(kind)) board.mark[c] = RUN_MARK[kind];
  }
}

/**
 * Every line clue the comb allows: on a cell whose edge faces the outside (or a hole, with the feature) against the
 * line's direction. A block may start one at any unit of the side facing that way.
 */
export function lineCandidates(board, features) {
  const { w, geo } = board;
  const outside = outsideOf(board);
  const out = [];
  for (let c = 0; c < board.n; c++) {
    for (const dir of geo.lineDirs) for (const [x, y] of unitsOf(board, c)) {
      if (!geo.starts(x, y, dir)) continue;
      const p = geo.behind(x, y, dir), behind = p ? board.idx[p[1] * w + p[0]] : -1;
      if (behind >= 0) continue;
      const atHole = !!p && !outside[p[1] * w + p[0]];
      if (atHole && !features.has('hole')) continue;
      const line = makeLine(board, c, dir, PLAIN, [x, y]);
      if (line.cells.length < 2 || line.cells.length > MAX_LINE || span(board, line) > MAX_LINE + 2) continue;
      // a line that leaves the comb and comes back across a notch outside it counts cells far from its number
      if (crossesOutside(board, line, outside)) continue;
      line.atHole = atHole;
      const flags = line.cells.map((v) => board.honey[v] === 1);
      const k = flags.filter(Boolean).length;
      // long lines with a big number are arithmetic, not insight
      if (board.n > 200 && k > 6) continue;
      // a run mark on a line that jumps a gap would call two cells far apart neighbours: none there
      const jumps = walk(board, line).some(([p, q]) => board.idx[q * w + p] < 0);
      if (features.has('lineRun') && !jumps && k >= 2 && k < flags.length) line.mod = isTogether(flags, false) ? TOGETHER : APART;
      out.push(line);
    }
  }
  // a line that holds another of its direction and only one or two cells more gives those cells away: keep one (and
  // of two with the same cells, as from two units of one block, the first)
  const drop = new Set(), same = new Map();
  for (const l of out) { const key = `${l.dir}:${l.cells.join(',')}`; if (same.has(key)) drop.add(l); else same.set(key, l); }
  for (const a of out) for (const b of out) {
    if (a === b || a.dir !== b.dir || drop.has(a) || drop.has(b) || b.cells.length <= a.cells.length) continue;
    if (b.cells.length - a.cells.length > 2 || !a.cells.every((c) => b.cells.includes(c))) continue;
    drop.add(a.atHole ? b : a);
  }
  return out.filter((l) => !drop.has(l));
}

/** The positions a line passes from its start to its last cell (gaps between included; the last cell's first). */
function walk(board, line) {
  const { w } = board, last = line.cells[line.cells.length - 1], out = [];
  let p = line.at ?? board.pos[line.cell];
  while (p) {
    out.push(p);
    if (board.idx[p[1] * w + p[0]] === last) break;
    p = board.geo.next(p[0], p[1], line.dir);
  }
  return out;
}

/** How many positions a line spans, from its start to its last cell. */
const span = (board, line) => walk(board, line).length;

/** Whether a line passes positions outside the comb between its cells (holes are fine). */
const crossesOutside = (board, line, outside) => walk(board, line).some(([x, y]) => board.idx[y * board.w + x] < 0 && outside[y * board.w + x]);

/** The positions a cell covers (one but on blocks; kept on the board). */
function unitsOf(board, c) {
  if (board.tiling !== 'blocks') return [board.pos[c]];
  if (!board._units) {
    board._units = Array.from({ length: board.n }, () => []);
    for (let i = 0; i < board.w * board.h; i++) if (board.idx[i] >= 0) board._units[board.idx[i]].push([i % board.w, Math.floor(i / board.w)]);
  }
  return board._units[c];
}

/** The longest line clue: longer ones count too many cells to be of use until late (and invite miscounting). */
const MAX_LINE = 12;

/** Whether a line clue's number would sit on another's (rules.js linesClash). */
const clashes = (board, lines, l) => {
  const at = (m) => /** @type {[number, number, string]} */ ([...(m.at ?? board.pos[m.cell]), m.dir]);
  return lines.some((m) => linesClash(at(l), at(m), board.geo));
};

/** Adds clues (start cells, line clues, radius counts) while the solver gets stuck, until it gets through. */
function grow(rng, board, lines, features, limits, teach) {
  const solver = createSolver(board, limits);
  // patches: grown on the fly where the solver is stuck, within the caps for this comb
  const others = [...features].filter((f) => f !== 'count' && f !== 'patch').length;
  const caps = features.has('patch') ? patchCaps(board.n, others, teach === 'patch') : { count: 0, cells: 0 };
  const patchRoom = () => Math.min(caps.cells - board.patches.reduce((k, p) => k + p.cells.length, 0), caps.count > board.patches.length ? Infinity : 0);
  const addPatch = (cells) => { const p = { id: [...PATCH_IDS].find((x) => !board.patches.some((q) => q.id === x)), cells }; board.patches.push(p); solver.addPatch(p); };
  const growPatch = (st) => {
    const room = patchRoom();
    if (room < 3) return false;
    const best = bestPatch(rng, board, st, room, caps);
    if (best) addPatch(best);
    return !!best;
  };
  // radius counts of at most 7 (counting more by eye is tedious), at most radiusCap of them
  // (on blocks a big block's reach may hold 30 cells and more: such a count is arithmetic, not insight)
  const low = (c) => board.radius[c].filter((v) => v >= 0 && board.honey[v]).length <= 7 && (board.tiling !== 'blocks' || board.radius[c].filter((v) => v >= 0).length <= 20);
  const pool = { line: shuffle(rng, [...lines]), radius: features.has('radius') ? shuffle(rng, range(board.n).filter((c) => board.honey[c] && low(c))) : [] };
  const radiusFull = () => board.mark.filter((m) => m === RADIUS).length >= radiusCap(board.n);
  const weights = { reveal: 1, line: pool.line.length ? 3 : 0, radius: pool.radius.length ? 2 : 0 };
  const addLine = (l) => { pool.line.splice(pool.line.indexOf(l), 1); if (clashes(board, board.lines, l)) return; board.lines.push(l); solver.addLine(l); };
  // a level asked for a feature starts with one of its clues, so the solver can use it from the start
  if (features.has('hole')) {
    // a hole clue and, when there is one, the clue at the outer end of the same line: the player adds them up
    const holes = pool.line.filter((m) => m.atHole);
    const outer = (m) => pool.line.find((o) => !o.atHole && o.dir === m.dir && m.cells.every((c) => o.cells.includes(c)));
    const l = holes.find((m) => outer(m)) ?? holes[0];
    if (l) { const o = outer(l); addLine(l); if (o) addLine(o); }
  }
  if (features.has('lineRun')) { const l = pool.line.find((m) => m.mod !== PLAIN && !m.atHole); if (l) addLine(l); }
  if (features.has('line') && !board.lines.length && pool.line.length) addLine(pool.line[0]);
  if (pool.radius.length) { const c = pool.radius.shift(); board.mark[c] = RADIUS; solver.reveal(c); solver.addRadius(c); }
  if (caps.count) growPatch(solver.state);
  for (let guard = 0; guard < board.n * 4; guard++) {
    solver.run();
    const st = solver.state;
    if (!st.some((v) => v < 0)) return;
    if (pool.radius.length && radiusFull()) pool.radius.length = 0;
    const kind = pickKind(rng, { ...weights, patch: caps.count && patchRoom() >= 3 ? 2 : 0 }, pool);
    if (kind === 'patch' && growPatch(st)) continue;
    if (kind === 'line') {
      // not more than half of them along the top: a crown of numbers reads as one wall
      const top = board.lines.filter((m) => board.pos[m.cell][1] < board.h / 3).length;
      const crowded = (l) => board.pos[l.cell][1] < board.h / 3 && top >= board.lines.length / 2;
      const best = bestOf(rng, pool.line, (l) => (clashes(board, board.lines, l) ? 0 : unknownIn(st, l.cells) * (crowded(l) ? 0.25 : 1)), 8);
      if (best) { addLine(best); continue; }
    }
    if (kind === 'radius') {
      const best = bestOf(rng, pool.radius, (c) => (st[c] === 1 ? unknownIn(st, board.radius[c]) : 0), 8);
      if (best != null) { pool.radius.splice(pool.radius.indexOf(best), 1); board.mark[best] = RADIUS; solver.addRadius(best); continue; }
    }
    // reveal: an empty capped cell next to what is known (or anywhere at the start), sometimes a honey cell
    // (start cells spread: one far from the others scores more)
    // (never a patch's cell: an open cell inside a patch puts its number beside the patch's, and the patch counts less)
    // (nor one in a patch's bite)
    const inPatch = new Set([...board.patches.flatMap((p) => p.cells), ...bitten(board)]);
    const capped = range(board.n).filter((c) => st[c] < 0 && !inPatch.has(c));
    const near = capped.filter((c) => board.rings[c].some((v) => v >= 0 && st[v] >= 0));
    // start cells keep apart: three steps (two on small combs) where the comb allows
    const opened0 = range(board.n).filter((c) => board.open[c]);
    const gap = board.n < 60 ? 2 : 3;
    const far = (list) => list.filter((c) => opened0.every((o) => board.geo.cellSteps(board, o, c) >= gap));
    // (a patch's cell only when nothing else is left: the patch's own count cannot place its honey; before that a
    // cell in a patch's bite, then a line or radius clue reaching the undecided cells)
    const patchCells = new Set(board.patches.flatMap((p) => p.cells));
    const notPatch = range(board.n).filter((c) => st[c] < 0 && !patchCells.has(c));
    if (!capped.length && !notPatch.length) {
      const line = bestOf(rng, pool.line.filter((l) => unknownIn(st, l.cells) && !clashes(board, board.lines, l)), (l) => unknownIn(st, l.cells), 8);
      if (line) { addLine(line); continue; }
      const rad = bestOf(rng, pool.radius.filter((c) => st[c] === 1 && unknownIn(st, board.radius[c])), (c) => unknownIn(st, board.radius[c]), 8);
      if (rad != null) { pool.radius.splice(pool.radius.indexOf(rad), 1); board.mark[rad] = RADIUS; solver.addRadius(rad); continue; }
    }
    const from = [far(near), near, far(capped), capped, notPatch, range(board.n).filter((c) => st[c] < 0)].find((l) => l.length);
    const opened = range(board.n).filter((c) => board.open[c]);
    const apart = (c) => (opened.length ? Math.min(6, ...opened.map((o) => board.geo.cellSteps(board, o, c))) : 0);
    // a patch's cell is taken out of its patch as it opens, when the rest is still a patch (the solver needs no word:
    // with the cell open, the patch's old count says what the smaller patch's does)
    const owner = (c) => board.patches.find((p) => p.cells.includes(c));
    const rest = (c) => owner(c).cells.filter((v) => v !== c);
    // (and the cell does not sit in the smaller patch's bite: its number would read as the patch's)
    const trims = (c) => {
      const r = rest(c), at = new Set(r);
      return r.length >= 3 && connected(board, r) && !straightCells(board, r) && runShare(board, r) < 0.75 && !wraps(board, r) &&
        board.rings[c].filter((v) => v >= 0 && at.has(v)).length < 3;
    };
    const inside = from.length && patchCells.has(from[0]);
    if (inside && !from.some(trims)) {
      // no cell leaves cleanly: the patch goes (its cells open like any others; a try left unsolved is dropped)
      board.patches.splice(board.patches.indexOf(owner(from[0])), 1);
      continue;
    }
    const pick = inside ? from.filter(trims) : from;
    const best = bestOf(rng, pick, (c) => (board.honey[c] ? 0.5 : 1) + unknownIn(st, board.rings[c].filter((v) => v >= 0)) * 0.2 + apart(c) * 0.15, 6);
    if (inside) owner(best).cells = rest(best);
    solver.reveal(best);
  }
}

function pickKind(rng, weights, pool) {
  const w = { reveal: weights.reveal, line: pool.line.length ? weights.line : 0, radius: pool.radius.length ? weights.radius : 0, patch: weights.patch ?? 0 };
  let r = rng() * (w.reveal + w.line + w.radius + w.patch);
  for (const k of ['line', 'radius', 'patch', 'reveal']) { if ((r -= w[k]) < 0) return k; }
  return 'reveal';
}

const PATCH_IDS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Whether a level's patches look forgotten (generate's off: see there). */
function starved(board, features) {
  const cells = board.patches.reduce((k, p) => k + p.cells.length, 0);
  const others = features.filter((f) => f !== 'count' && f !== 'patch').length;
  return (board.n >= 50 && cells < 5) || (board.n > 100 && cells < 0.3 * patchCaps(board.n, others, false).cells);
}

/**
 * How many patches a level may have, and how many cells they may cover together: about one per 18 cells and up to
 * 30 % of a small comb's cells, falling to 12 % on a big one (patches everywhere make a big level a grid of boxes);
 * less beside other features (each other feature asked takes a tenth, down to half), more in a lesson on patches.
 * @returns {{ count: number, cells: number }}
 */
export function patchCaps(cells, otherFeatures, teach) {
  const small = Math.max(0, Math.min(1, (400 - cells) / 350));
  let share = 0.12 + 0.18 * small, count = Math.max(1, Math.min(10, Math.round(cells / 18)));
  const busy = Math.max(0.5, 1 - 0.1 * Math.max(0, otherFeatures - 1));
  share *= busy;
  count = Math.max(1, Math.round(count * busy));
  if (teach) { share = Math.min(0.4, share * 1.4); count += 1; }
  return { count, cells: Math.max(4, Math.round(cells * share)) };
}

/** Whether cells lie on one straight line (a patch like that reads as a line clue). */
function straightCells(board, cells) {
  const { geo } = board;
  return geo.lineDirs.some((d) => geo.lineKeys(board, cells[0], d).some((k) => cells.every((c) => geo.lineKeys(board, c, d).includes(k))));
}

/**
 * A new patch where the solver is stuck: the best of a few grown from capped cells not yet decided (an open cell inside
 * puts its number beside the patch's), three cells or more (two always lie on a line), not straight, not wrapped around
 * a cell or a gap, of a size drawn for each (3 to 1.4 times the average the caps leave, at most `room`: patches of a
 * level differ in size). Among those, one that does not touch another patch, then one whose count is neither 0 nor all
 * its cells (those decide every cell at a glance; lessons too, as the help card teaches a part), then compact and far from the others.
 */
function bestPatch(rng, board, st, room, caps) {
  const taken = new Set(board.patches.flatMap((p) => p.cells));
  const free = range(board.n).filter((c) => st[c] < 0 && !taken.has(c));
  if (free.length < 3) return null;
  const avg = Math.max(3, Math.round(caps.cells / Math.max(1, caps.count)));
  const touches = (cells) => cells.some((c) => board.rings[c].some((v) => v >= 0 && taken.has(v)));
  let best = null, bestScore = -Infinity, bestRank = Infinity;
  for (let i = 0; i < 16; i++) {
    const size = Math.min(room, 3 + Math.floor(rng() * Math.max(1, Math.round(avg * 1.4) - 2)));
    const cells = growCells(rng, board, free[Math.floor(rng() * free.length)], size, taken, st);
    if (cells.length < 3 || straightCells(board, cells) || wraps(board, cells) || runShare(board, cells) >= 0.75 || bites(board, cells)) continue;
    const honey = cells.reduce((k, c) => k + board.honey[c], 0);
    const rank = (touches(cells) ? 2 : 0) + (honey === 0 || honey === cells.length ? 1 : 0);
    const score = compact(board, cells) + Math.min(4, apartFrom(board, cells, taken)) * 0.3 + rng() * 0.3;
    if (rank < bestRank || (rank === bestRank && score > bestScore)) { best = cells; bestScore = score; bestRank = rank; }
  }
  return best;
}

/** Whether some place outside the patch (a cell or a gap) has four or more of its six neighbours in it. */
function wraps(board, cells) {
  const { w, geo } = board, inside = new Set();
  for (const c of cells) for (const [x, y] of unitsOf(board, c)) inside.add(y * w + x);
  const seen = new Set();
  for (const i of inside) for (const [p, q] of geo.positionsAround(i % w, Math.floor(i / w))) {
    const j = q * w + p;
    if (inside.has(j) || seen.has(j)) continue;
    seen.add(j);
    // (two thirds of its neighbours: four of six on hexagons)
    const around = geo.positionsAround(p, q);
    const k = around.filter(([a, b]) => inside.has(b * w + a)).length;
    if (k >= (board.tiling === 'hex' ? 4 : Math.ceil((around.length * 2) / 3))) return true;
  }
  return false;
}

/**
 * Takes open cells out of their patch (grow opens one only when nothing else is left, and thinning could not close
 * it): when the rest is still one piece of three cells or more, in a shape a patch may have, and the level keeps its
 * tier. Else the cells are capped again (a cell open at the start is only a head start) when the level keeps its tier.
 */
function trimOpen(board) {
  for (const p of board.patches) {
    const opened = p.cells.filter((c) => board.open[c]);
    if (!opened.length) continue;
    const tier0 = rate(board).tier;
    const rest = p.cells.filter((c) => !board.open[c]);
    if (rest.length >= 3 && connected(board, rest) && !straightCells(board, rest) && runShare(board, rest) < 0.75 && !wraps(board, rest)) {
      const cells = p.cells;
      p.cells = rest;
      if (rate(board).tier === tier0) continue;
      p.cells = cells;
    }
    for (const c of opened) board.open[c] = 0;
    if (rate(board).tier !== tier0) for (const c of opened) board.open[c] = 1;
  }
}

/** Drops a patch that still holds an open cell, when the level keeps its tier without it. */
function dropOpen(board) {
  for (const p of [...board.patches]) {
    if (!p.cells.some((c) => board.open[c])) continue;
    const tier0 = rate(board).tier, at = board.patches.indexOf(p);
    board.patches.splice(at, 1);
    if (rate(board).tier !== tier0) board.patches.splice(at, 0, p);
  }
}

/** Whether the cells are one piece. */
function connected(board, cells) {
  const inside = new Set(cells), seen = new Set([cells[0]]), todo = [cells[0]];
  while (todo.length) for (const v of board.rings[todo.pop()]) if (v >= 0 && inside.has(v) && !seen.has(v)) { seen.add(v); todo.push(v); }
  return seen.size === cells.length;
}

/** The longest straight run of the cells over their count (three in a row and a stub reads as a line clue). */
function runShare(board, cells) {
  const { w, geo } = board, inside = new Set(cells);
  let best = 1;
  // from each cell along each line direction: the cells of the patch one after another, no gap or other cell between
  for (const c of cells) for (const d of geo.lineDirs) {
    let k = 1, at = c, p = board.pos[c];
    for (;;) {
      p = geo.next(p[0], p[1], d);
      const v = p ? board.idx[p[1] * w + p[0]] : -1;
      if (v === at) continue;
      if (v < 0 || !inside.has(v)) break;
      k++;
      at = v;
    }
    best = Math.max(best, k);
  }
  return best / cells.length;
}

/** Whether an open numbered cell outside the patch has three or more neighbours in it (its number reads as the patch's). */
function bites(board, cells) {
  const inside = new Set(cells);
  for (const c of cells) for (const v of board.rings[c]) {
    if (v < 0 || inside.has(v) || !board.open[v] || (board.honey[v] && board.mark[v] !== RADIUS)) continue;
    if (board.rings[v].filter((u) => u >= 0 && inside.has(u)).length >= 3) return true;
  }
  return false;
}

/** Cells with three or more neighbours in one patch: opened, their number would sit in the patch's bite. */
function bitten(board) {
  const out = new Set();
  for (const p of board.patches) {
    const inside = new Set(p.cells);
    for (let c = 0; c < board.n; c++) if (!inside.has(c) && board.rings[c].filter((u) => u >= 0 && inside.has(u)).length >= 3) out.add(c);
  }
  return out;
}

/** Shared sides per cell (a blob has more than a snake). */
function compact(board, cells) {
  const inside = new Set(cells);
  let k = 0;
  for (const c of cells) for (const v of board.rings[c]) if (v >= 0 && inside.has(v)) k++;
  return k / 2 / cells.length;
}

/** Steps from the patch to the nearest cell of another patch (6 when there is none). */
function apartFrom(board, cells, taken) {
  let d = 6;
  for (const t of taken) for (const c of cells) d = Math.min(d, board.geo.cellSteps(board, t, c));
  return d;
}

/**
 * Cells grown from c, `size` at most, through undecided neighbours (`st` below 0) not in `taken`; after two, off the
 * line of the first two.
 */
function growCells(rng, board, c, size, taken, st) {
  const cells = [c], inside = new Set(cells);
  while (cells.length < size) {
    const edge = [];
    for (const a of cells) for (const v of board.rings[a]) if (v >= 0 && st[v] < 0 && !inside.has(v) && !taken.has(v)) edge.push(v);
    if (!edge.length) break;
    // a third cell off the line of the first two: the patch bends early, so it never reads as a line
    const off = cells.length === 2 ? edge.filter((v) => !straightCells(board, [...cells, v])) : edge;
    const pick = (off.length ? off : edge)[Math.floor(rng() * (off.length ? off : edge).length)];
    cells.push(pick); inside.add(pick);
  }
  return cells;
}

/** The best of `k` random picks by `score` (null when all score 0 or the list is empty). */
function bestOf(rng, list, score, k) {
  let best = null, bestScore = 0;
  for (let i = 0; i < Math.min(k, list.length * 2); i++) {
    const v = list[Math.floor(rng() * list.length)];
    const s = score(v);
    if (s > bestScore) { bestScore = s; best = v; }
  }
  return best;
}

const unknownIn = (st, cells) => { let k = 0; for (const c of cells) if (c >= 0 && st[c] < 0) k++; return k; };
const range = (n) => Array.from({ length: n }, (_, i) => i);

/** Takes clues away, one at a time in random order, as long as the level stays solvable and not above `tier`. */
function thin(rng, board, features, tier, limits, teach) {
  const items = [];
  for (let c = 0; c < board.n; c++) {
    if (board.open[c]) items.push({ kind: 'open', c });
    if (board.mark[c] === RADIUS) items.push({ kind: 'radius', c });
    if (board.mark[c] === TOGETHER || board.mark[c] === APART) items.push({ kind: 'unrun', c });
  }
  for (const l of board.lines) { items.push({ kind: 'line', l }); if (l.mod !== PLAIN) items.push({ kind: 'lineUnrun', l }); }
  for (const p of board.patches ?? []) items.push({ kind: 'patch', p });
  let hideLeft = 0;
  if (features.has('hidden')) {
    const empties = range(board.n).filter((c) => !board.honey[c]);
    // harder levels hide more: up to about 7 % on Easy, 19 % on Master (more reads as noise)
    hideLeft = Math.max(1, Math.round(empties.length * ([0, 0.02, 0.06, 0.16, 0.3, 0.42, 0.6][tier] + rng() * 0.1)));
    for (const c of shuffle(rng, empties)) items.push({ kind: 'hide', c });
  }
  shuffle(rng, items);
  // an open cell inside a patch first (grow opens one only when nothing else was left): its number would sit by the
  // patch's, so it goes if the level allows
  const inPatch = new Set(board.patches.flatMap((p) => p.cells));
  const first = (it) => (it.kind === 'open' && inPatch.has(it.c) ? 0 : 1);
  items.sort((a, b) => first(a) - first(b));
  // cells no clue counts: none on Easy and Medium, two at most above
  const coverLimit = Math.max(tier <= 2 ? 0 : 2, uncovered(board));
  // Two passes: first with the tier below's limits (those solves cost least), then the clues still there again with
  // the tier's own, within a budget of solves that shrinks as the board grows (deterministic, unlike a clock).
  const cheap = limitsFor(Math.max(2, limits.scale - 1));
  if (limits.scale <= 2) { pass(items, limits, Infinity); return; }
  // Extreme: every clue gets its turn with the hardest steps allowed, whatever it costs: what is left is all needed
  if (tier >= EXTREME) { pass(items, limits, Infinity); return; }
  // only half the clues in the cheap pass: taken all the way, it leaves a level the tier's own steps cannot thin further
  const half = Math.ceil(items.length / 2);
  const left = pass(items.slice(0, half), cheap, Infinity);
  // start cells and whole clues before run marks, the '?' last: they matter most for how much is left to deduce
  const rank = { open: 0, line: 1, radius: 1, patch: 1, unrun: 2, lineUnrun: 2, hide: 3 };
  const budget = Math.max(120, Math.round(120000 / board.n));
  const rest = pass(shuffle(rng, [...items.slice(half), ...left]).sort((a, b) => first(a) - first(b) || rank[a.kind] - rank[b.kind]), limits, budget);
  // still easier than asked: the clues the budget did not reach get their turn
  if (rate(board, solve(board, limits)).tier < tier) pass(rest, limits, budget);
  if (tier >= 3 && tier <= 4 && features.has('hidden')) pace(); // (Master's runs are short already; its solves cost most)

  /**
   * Pacing: every clue left is needed, but a long run of easy moves can still be broken by a `?` inside it (a 0 first:
   * zeros cascade). Each `?` stays when the level keeps its tier and the run gets shorter.
   */
  function pace() {
    let s = solve(board, limits), cur = rate(board, s);
    const goal = Math.min(60, cur.stats.capped / 2);
    for (let tries = 0; tries < 20 && cur.stats.longest > goal; tries++) {
      const run = longestRun(s.steps);
      const zero = (c) => board.rings[c].every((v) => v < 0 || !board.honey[v]);
      const pick = run.filter((c) => !board.honey[c] && !board.open[c] && board.mark[c] === PLAIN).sort((a, b) => zero(b) - zero(a));
      if (!pick.length) return;
      const c = pick[Math.min(pick.length - 1, Math.floor(rng() * Math.min(3, pick.length)))];
      board.mark[c] = HIDDEN;
      const s2 = uncovered(board) <= coverLimit ? solve(board, limits) : null;
      const r = s2?.solved ? rate(board, s2) : null;
      if (r && within(r, tier) && r.stats.longest < cur.stats.longest) { s = s2; cur = r; }
      else board.mark[c] = PLAIN;
    }
  }

  /**
   * Tries each item; returns those it could not take away. A clue goes when the level stays within its tier and its
   * harder steps stay apart (classify.js `spaced`).
   */
  function pass(list, lim, budget) {
    const kept = [];
    for (const it of list) {
      if (it.kind === 'hide' && hideLeft <= 0) continue;
      // a level asked to have hole clues keeps its last one
      if (it.kind === 'line' && it.l.atHole && features.has('hole') && board.lines.filter((l) => l.atHole).length <= 1) { kept.push(it); continue; }
      // and so does a level asked for any other feature
      if (lastOf(it)) { kept.push(it); continue; }
      if (budget <= 0) { kept.push(it); continue; }
      const undo = apply(board, it);
      if (!undo) continue;
      if (uncovered(board) > coverLimit) { undo(); kept.push(it); continue; }
      budget--;
      const s = solve(board, lim);
      if (s.solved) {
        const r = rate(board, s);
        if (within(r, tier) && (tier < 3 || tier >= EXTREME || spaced(r))) { if (it.kind === 'hide') hideLeft--; continue; }
      }
      undo();
      kept.push(it);
    }
    return kept;
  }

  /** Whether the item is the last clue of an asked feature (or a piece of the lesson of a taught one). */
  function lastOf(it) {
    const run = (m) => m === TOGETHER || m === APART;
    // a radius lesson shows its count from the start; a hole lesson keeps the edge clue on the hole clue's line
    if (teach === 'radius' && it.kind === 'open' && board.mark[it.c] === RADIUS) return true;
    if (teach === 'hole' && it.kind === 'line' && !it.l.atHole && board.lines.some((h) => h.atHole && h.dir === it.l.dir && h.cells.every((c) => it.l.cells.includes(c)))) return true;
    const runOn = features.has('together') || features.has('apart');
    const lastOfKind = () => board.mark.filter((m, c) => m === board.mark[it.c] && !board.honey[c]).length <= 1;
    if ((teach === 'together' || teach === 'apart') && (it.kind === 'unrun' || it.kind === 'hide') && board.mark[it.c] === RUN_MARK[teach] && lastOfKind()) return true;
    // a level asked for a kind of run mark keeps its last one of that kind
    if (it.kind === 'hide' && run(board.mark[it.c]) && features.has(board.mark[it.c] === TOGETHER ? 'together' : 'apart') && lastOfKind()) return true;
    // radius counts: a few per level when asked (radiusCap), not one lonely count
    if (it.kind === 'radius') return features.has('radius') && board.mark.filter((m) => m === RADIUS).length <= radiusCap(board.n);
    // run marks: about one numbered empty cell in seven keeps its {n} or -n- (hexcells.net: 15-35 %), they read well
    if (it.kind === 'unrun') {
      const numbered = board.mark.filter((m, c) => !board.honey[c] && m !== HIDDEN).length;
      if (features.has(board.mark[it.c] === TOGETHER ? 'together' : 'apart') && lastOfKind()) return true;
      return runOn && board.mark.filter((m, c) => run(m) && !board.honey[c]).length <= Math.max(1, Math.round(numbered / 7));
    }
    if (it.kind === 'patch') return features.has('patch') && board.patches.length <= 1;
    if (it.kind === 'lineUnrun') return features.has('lineRun') && board.lines.filter((l) => run(l.mod)).length <= 1;
    if (it.kind === 'line') {
      if (features.has('line') && board.lines.length <= 1) return true;
      return features.has('lineRun') && run(it.l.mod) && board.lines.filter((l) => run(l.mod)).length <= 1;
    }
    return false;
  }
}

/**
 * Opens more cells at the start (thinning leaves only the ones it needs): a share of the board by tier, so a level
 * starts with something to look at. Cells decided by a single clue are opened, in batches that are kept when the
 * level keeps its tier and the features it uses.
 */
function reopen(rng, board, features, tier, limits, teach) {
  if (tier >= EXTREME) return; // Extreme starts from the cells thinning left: a cell opened takes a hard step away
  const share = [0, 0.1, 0.16, 0.18, 0.16, 0.13][tier] + rng() * 0.06;
  let need = Math.round(board.n * share) - board.open.reduce((a, b) => a + b, 0);
  if (need <= 0) return;
  const s0 = solve(board, limits), r0 = rate(board, s0);
  if (!s0.solved) return;
  const missing0 = unused(board, features, s0).length;
  // pacing as the generator judges it: a run of easy moves over half the board (or 60 cells), what the level lacks of
  // its tier (opening cells takes hard steps away) and its harder steps apart
  const goal = (st) => Math.min(60, st.capped / 2);
  const paced0 = r0.stats.longest <= goal(r0.stats), lack0 = shortfall(r0, tier), spaced0 = spaced(r0);
  const taught0 = teach ? teaches(board, teach, limits) : 0;
  const easy = [];
  for (const st of s0.steps) if (st.level === 1) for (const c of st.cells) easy.push(c);
  // radius counts first (an open honey cell shows its count), then empty cells with a number; next to an open cell or
  // the rim before others (open cells in seams, as hexcells.net's, read better than scattered ones)
  const inPatch = new Set([...board.patches.flatMap((p) => p.cells), ...bitten(board)]);
  const pool = shuffle(rng, easy.filter((c) => !inPatch.has(c))).sort((a, b) => rank(b) - rank(a));
  function rank(c) {
    const kind = board.mark[c] === RADIUS ? 2 : !board.honey[c] && board.mark[c] !== HIDDEN ? 1 : 0;
    return kind + (board.rings[c].some((v) => v < 0 || board.open[v]) ? 0.5 : 0);
  }
  const ok = () => {
    const s = solve(board, limits);
    if (!s.solved) return false;
    const r = rate(board, s);
    return r.tier === r0.tier && unused(board, features, s).length <= missing0 && (!teach || teaches(board, teach, limits) <= taught0) &&
      (!paced0 || r.stats.longest <= goal(r.stats)) && shortfall(r, tier) <= lack0 && (!spaced0 || spaced(r));
  };
  let budget = 16;
  const tried = new Set();
  const tryOpen = (cells) => {
    if (!cells.length || budget-- <= 0) return;
    for (const c of cells) { board.open[c] = 1; tried.add(c); }
    if (ok()) { need -= cells.length; return; }
    for (const c of cells) board.open[c] = 0;
    if (cells.length > 1) { const m = cells.length >> 1; tryOpen(cells.slice(0, m)); if (need > 0) tryOpen(cells.slice(m, m + need)); }
  };
  // batches from the rest of the pool while cells are still wanted and the budget lasts
  while (need > 0 && budget > 0) {
    const next = pool.filter((c) => !tried.has(c) && !board.open[c]).slice(0, need);
    if (!next.length) break;
    tryOpen(next);
  }
}

/**
 * Makes every patch needed or takes it away. A patch is idle when the level is solved at the same tier without it
 * (thinning keeps the last patch while it takes the clues around it, opening cells at the start can do the same). An
 * idle patch first gets to be needed: the clues on and around its cells (open cells, line clues through it, radius
 * counts over it) are taken away one at a time while the level keeps its tier and its features. One still idle goes:
 * a patch has a border that draws the eye, and one that does nothing misleads. The last one goes too, so a level asked
 * for patches without one needed is off target (`unused`) and another try wins; but not when taking it away leaves
 * another asked feature unused.
 */
function dropIdle(rng, board, features, tier, limits, teach) {
  if (!board.patches.length) return;
  const tier0 = rate(board).tier;
  const taught0 = teach === 'patch' ? teaches(board, teach, limits) : 0;
  const others = () => unused(board, features, solve(board)).filter((f) => f !== 'patch').length;
  const coverLimit = Math.max(tier <= 2 ? 0 : 2, uncovered(board));
  const idle = (p) => {
    const i = board.patches.indexOf(p);
    board.patches.splice(i, 1);
    // (easier without it counts too: the solver may happen on a longer way with it)
    const t = rate(board).tier;
    const yes = t > 0 && t <= tier0 && (teach !== 'patch' || teaches(board, teach, limits) <= taught0);
    board.patches.splice(i, 0, p);
    return yes;
  };
  for (const p of [...board.patches]) {
    if (!idle(p)) continue;
    const others0 = others();
    const near = new Set(p.cells.flatMap((c) => [c, ...board.rings[c].filter((v) => v >= 0)]));
    const items = [
      ...[...near].filter((c) => board.open[c]).map((c) => ({ kind: 'open', c })),
      ...board.lines.filter((l) => l.cells.some((c) => p.cells.includes(c))).map((l) => ({ kind: 'line', l })),
      ...range(board.n).filter((c) => board.mark[c] === RADIUS && board.radius[c].some((v) => p.cells.includes(v))).map((c) => ({ kind: 'radius', c })),
    ];
    let still = true;
    const undos = [];
    for (const it of shuffle(rng, items).slice(0, 12)) {
      const undo = apply(board, it);
      if (!undo) continue;
      if (uncovered(board) > coverLimit || rate(board).tier !== tier0 || others() > others0) { undo(); continue; }
      undos.push(undo);
      if (!idle(p)) { still = false; break; }
    }
    if (!still) continue;
    // still idle: the clues taken for it come back, and it goes (unless that leaves another feature unused or cells
    // no clue counts)
    for (const undo of undos.reverse()) undo();
    const i = board.patches.indexOf(p);
    board.patches.splice(i, 1);
    if (others() > others0 || uncovered(board) > coverLimit) board.patches.splice(i, 0, p);
  }
}

/** How many radius counts a level keeps at most: one per 25 cells, two to eight. */
function radiusCap(n) {
  return Math.max(2, Math.min(8, Math.round(n / 25)));
}

/** The cells of the longest run of single-clue steps in a solution. */
function longestRun(steps) {
  let best = [], cur = [];
  for (const s of steps) {
    if (s.level === 1) { cur.push(...s.cells); if (cur.length > best.length) best = cur; }
    else cur = [];
  }
  return best;
}

/** Takes one clue away; returns how to put it back (null when there is nothing to take). */
function apply(board, it) {
  const { c, l } = it;
  switch (it.kind) {
    case 'open': if (!board.open[c]) return null; board.open[c] = 0; return () => { board.open[c] = 1; };
    case 'radius': if (board.mark[c] !== RADIUS) return null; board.mark[c] = 0; return () => { board.mark[c] = RADIUS; };
    case 'unrun': { const m = board.mark[c]; if (m !== TOGETHER && m !== APART) return null; board.mark[c] = PLAIN; return () => { board.mark[c] = m; }; }
    case 'hide': { const m = board.mark[c]; if (m === HIDDEN || board.honey[c] || board.open[c]) return null; board.mark[c] = HIDDEN; return () => { board.mark[c] = m; }; }
    case 'line': { const i = board.lines.indexOf(l); if (i < 0) return null; board.lines.splice(i, 1); return () => { board.lines.splice(i, 0, l); }; }
    case 'patch': { const i = board.patches.indexOf(it.p); if (i < 0) return null; board.patches.splice(i, 1); return () => { board.patches.splice(i, 0, it.p); }; }
    case 'lineUnrun': { const m = l.mod; if (m === PLAIN || !board.lines.includes(l)) return null; l.mod = PLAIN; return () => { l.mod = m; }; }
  }
  return null;
}

export { TIERS };
