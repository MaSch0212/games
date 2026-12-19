// Hive's level generator: a comb, its honey, then clues grown until the solver gets through, then thinned until the
// level is as hard as asked. Every level it returns can be solved without a guess (the solver proves it).
import { TIERS, maxScore, rate, starLines } from './classify.js';
import { DIRS, LINE_DIRS, step } from './grid.js';
import { makeRng, shuffle } from './random.js';
import { APART, BEHIND, HIDDEN, PLAIN, RADIUS, TOGETHER, isTogether, makeLine, parse, serialize } from './rules.js';
import { STYLES, shape } from './shapes.js';
import { createSolver, solve } from './solver.js';

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Solver limits for a tier: what the player of that tier is expected to do. */
export function limitsFor(tier, cells = 0) {
  if (tier <= 1) return { maxLevel: 1, maxDepth: 1 };
  if (tier === 2) return { maxLevel: 2, maxDepth: 1 };
  if (tier <= 4) return { maxLevel: 3, maxDepth: 1 };
  // a big Master level gets there by many hard steps; nested trials on it would cost minutes
  return { maxLevel: 3, maxDepth: cells > 150 ? 1 : 2 };
}

/**
 * A level of w × h positions, of `tier` (1..5), using `features` (see features.js). Deterministic for a seed unless
 * timeMs cuts it short. Returns { level, rating } (the closest tier found when none hit it), or null.
 */
export function generate({ w, h, tier, features, seed = 1, timeMs = Infinity, tries = 30, style }) {
  const rng = makeRng(seed);
  const t0 = now();
  let best = null;
  // how far a level is from what was asked: its tier first, then the asked features it does not use, then (Hard and
  // up) a long stretch of easy moves, which plays like scrolling
  const off = (c) => Math.abs(c.rating.tier - tier) * 10 + c.missing.length + (tier >= 3 && c.rating.stats.stretch > 0.5 ? 1 : 0);
  for (let attempt = 0; attempt < tries; attempt++) {
    const cand = attemptOnce(rng, { w, h, tier, features: new Set(features), style });
    if (cand) {
      if (off(cand) === 0) return finish(cand);
      if (!best || off(cand) < off(best)) best = cand;
    }
    if (now() - t0 > timeMs) break;
  }
  return best ? finish(best) : null;

  function finish({ board, rating, solved }) {
    return { level: serialize(board, { tier: rating.tier, stars: starLines(board, rating.tier, solved) }), rating };
  }
}

function attemptOnce(rng, { w, h, tier, features, style }) {
  const st = style ?? STYLES[Math.floor(rng() * STYLES.length)];
  const holes = features.has('hole') ? 1 + Math.floor(rng() * 3) : rng() < 0.3 ? 1 : 0;
  const mask = shape(rng, w, h, { style: st, holes });
  const board = parse(layout(rng, mask, w, h, tier));
  if (board.n < 4) return null;
  markEmpty(rng, board, features);
  const lines = features.has('line') ? lineCandidates(board, mask, features) : [];
  if (features.has('hole') && !lines.some((l) => l.atHole)) return null;

  const limits = limitsFor(tier, board.n);
  grow(rng, board, lines, features, limits);
  thin(rng, board, features, tier, limits);
  if (features.has('hole') && !board.lines.some((l) => l.atHole)) return null;
  const solved = solve(board);
  const rating = rate(board, solved);
  return rating.tier ? { board, rating, solved, missing: unused(board, features, solved) } : null;
}

/** The asked features no step of the solution uses (`hidden`: none hidden). */
export function unused(board, features, solved) {
  const used = new Set(solved.steps.flatMap((s) => s.kinds ?? []));
  const need = { radius: ['radius'], ring: ['ring'], line: ['line', 'lineRun', 'hole'], lineRun: ['lineRun'], hole: ['hole'] };
  const out = [];
  for (const f of features) {
    if (f === 'hidden') { if (!board.mark.includes(HIDDEN)) out.push(f); continue; }
    if (need[f] && !need[f].some((k) => used.has(k))) out.push(f);
  }
  return out;
}

/** Capped cells no clue will ever count (only the honey total would decide them). */
export function uncovered(board) {
  const covered = new Uint8Array(board.n);
  for (const l of board.lines) for (const c of l.cells) covered[c] = 1;
  for (let c = 0; c < board.n; c++) {
    const cells = board.honey[c] ? (board.mark[c] === RADIUS ? board.radius[c] : null) : board.mark[c] !== HIDDEN ? board.rings[c] : null;
    if (cells) for (const v of cells) if (v >= 0) covered[v] = 1;
  }
  let k = 0;
  for (let c = 0; c < board.n; c++) if (!board.open[c] && !covered[c]) k++;
  return k;
}

/** Hex distance between positions i and j of a w-wide board. */
function hexDist(w, i, j) {
  const q1 = i % w, r1 = Math.floor(i / w) - ((q1 - (q1 & 1)) >> 1);
  const q2 = j % w, r2 = Math.floor(j / w) - ((q2 - (q2 & 1)) >> 1);
  return Math.max(Math.abs(q1 - q2), Math.abs(r1 - r2), Math.abs(q1 + r1 - q2 - r2));
}

const neighbours = (mask, w, h, i) => {
  const out = [];
  for (const d of DIRS) { const q = step(w, h, i % w, Math.floor(i / w), d); if (q && mask[q[1] * w + q[0]]) out.push(q[1] * w + q[0]); }
  return out;
};

/**
 * Honey in nests spread over the comb (about 35-45 % on Easy, up to 58 % on Master: honey shows no count), balanced
 * across the board, and every cell next to an empty one (so some clue counts it).
 */
function layout(rng, mask, w, h, tier) {
  const cells = [];
  for (let i = 0; i < w * h; i++) if (mask[i]) cells.push(i);
  const p = Math.min(0.62, 0.38 + 0.03 * tier + rng() * 0.06); // some honey turns empty below
  let honey;
  for (let tryNo = 0; tryNo < 6; tryNo++) {
    honey = nests(rng, mask, w, h, cells, p);
    if (balanced(honey, w, h, cells)) break;
  }
  // every cell needs an empty neighbour: inside a clump, one becomes empty
  for (let pass = 0; pass < 3; pass++) {
    for (const i of shuffle(rng, [...cells])) {
      const nb = neighbours(mask, w, h, i);
      if (nb.some((k) => !honey[k])) continue;
      honey[nb[Math.floor(rng() * nb.length)]] = 0;
    }
  }
  const rows = [], marks = [];
  for (let y = 0; y < h; y++) {
    let r = '', m = '';
    for (let x = 0; x < w; x++) { const i = y * w + x; r += !mask[i] ? '.' : honey[i] ? 'h' : 'e'; m += !mask[i] || honey[i] ? '.' : 'n'; }
    rows.push(r);
    marks.push(m);
  }
  return { w, h, rows, marks, lines: [] };
}

/** Honey grown from nests placed far apart, then smoothed into clumps and runs. */
function nests(rng, mask, w, h, cells, p) {
  const k = 3 + Math.floor(rng() * 3) + Math.floor(cells.length / 30);
  const seeds = [cells[Math.floor(rng() * cells.length)]];
  while (seeds.length < k) {
    let best = -1, bestD = -1;
    for (let t = 0; t < 12; t++) {
      const c = cells[Math.floor(rng() * cells.length)];
      const d = Math.min(...seeds.map((s) => hexDist(w, s, c)));
      if (d > bestD) { bestD = d; best = c; }
    }
    seeds.push(best);
  }
  const sigma = 1 + rng() * 0.9;
  const field = new Map(cells.map((c) => [c, seeds.reduce((f, s) => f + Math.exp(-(hexDist(w, s, c) ** 2) / (2 * sigma * sigma)), 0) + rng() * 0.35]));
  const order = [...cells].sort((a, b) => field.get(b) - field.get(a));
  let honey = new Uint8Array(w * h);
  for (let i = 0; i < Math.round(p * cells.length); i++) honey[order[i]] = 1;
  // one smoothing pass: a cell follows its neighbours a little
  const next = new Uint8Array(w * h);
  for (const i of cells) {
    const nb = neighbours(mask, w, h, i);
    const share = nb.length ? nb.reduce((a, k) => a + honey[k], 0) / nb.length : 0;
    next[i] = rng() < 0.55 ? honey[i] : share > 0.5 ? 1 : share < 0.34 ? 0 : honey[i];
  }
  return next;
}

/** Whether no quarter of the board (with 8 cells or more) is more than 30 points off the honey share of the whole. */
function balanced(honey, w, h, cells) {
  const all = cells.reduce((a, c) => a + honey[c], 0) / cells.length;
  const q = [[0, 0], [0, 0], [0, 0], [0, 0]];
  for (const c of cells) { const k = (c % w < w / 2 ? 0 : 1) + (Math.floor(c / w) < h / 2 ? 0 : 2); q[k][0]++; q[k][1] += honey[c]; }
  return q.every(([n, k]) => n < 8 || Math.abs(k / n - all) <= 0.3);
}

/** Empty cells start with {n} or -n- on about 60 % of those where the honey around makes it mean something. */
function markEmpty(rng, board, features) {
  if (!features.has('ring')) return;
  for (let c = 0; c < board.n; c++) {
    if (board.honey[c] || rng() >= 0.6) continue;
    const ring = board.rings[c];
    const flags = ring.map((v) => v >= 0 && board.honey[v] === 1);
    const k = flags.filter(Boolean).length, cells = ring.filter((v) => v >= 0).length;
    if (k < 2 || k >= cells) continue;
    board.mark[c] = isTogether(flags, true) ? TOGETHER : APART;
  }
}

/** Every line clue the comb allows: on a cell whose top edge faces the outside (or a hole, with the feature). */
function lineCandidates(board, mask, features) {
  const { w, h } = board;
  const outside = outsideGaps(mask, w, h);
  const out = [];
  for (let c = 0; c < board.n; c++) {
    const [x, y] = board.pos[c];
    for (const dir of LINE_DIRS) {
      const p = step(w, h, x, y, BEHIND[dir]);
      const atHole = !!p && !mask[p[1] * w + p[0]] && !outside[p[1] * w + p[0]];
      if (p && mask[p[1] * w + p[0]]) continue;
      if (atHole && !features.has('hole')) continue;
      const line = makeLine(board, c, dir);
      if (line.cells.length < 2 || line.cells.length > MAX_LINE) continue;
      line.atHole = atHole;
      const flags = line.cells.map((v) => board.honey[v] === 1);
      const k = flags.filter(Boolean).length;
      if (features.has('lineRun') && k >= 2 && k < flags.length) line.mod = isTogether(flags, false) ? TOGETHER : APART;
      out.push(line);
    }
  }
  // a line that holds another of its direction and only one or two cells more gives those cells away: keep one
  const drop = new Set();
  for (const a of out) for (const b of out) {
    if (a === b || a.dir !== b.dir || drop.has(a) || drop.has(b) || b.cells.length <= a.cells.length) continue;
    if (b.cells.length - a.cells.length > 2 || !a.cells.every((c) => b.cells.includes(c))) continue;
    drop.add(a.atHole ? b : a);
  }
  return out.filter((l) => !drop.has(l));
}

/** The longest line clue: longer ones count too many cells to be of use until late (and invite miscounting). */
const MAX_LINE = 12;

/** Whether a line clue's number would sit on another's (the top edge touches both upper edges of a cell). */
const clashes = (lines, l) => lines.some((m) => m.cell === l.cell && (m.dir === 's' || l.dir === 's'));

/** Gaps that touch the board's border through other gaps. */
function outsideGaps(mask, w, h) {
  const out = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && !mask[y * w + x]) stack.push(y * w + x);
  while (stack.length) {
    const i = stack.pop();
    if (out[i]) continue;
    out[i] = 1;
    for (const d of DIRS) { const q = step(w, h, i % w, Math.floor(i / w), d); if (q && !mask[q[1] * w + q[0]]) stack.push(q[1] * w + q[0]); }
  }
  return out;
}

/** Adds clues (start cells, line clues, radius counts) while the solver gets stuck, until it gets through. */
function grow(rng, board, lines, features, limits) {
  const solver = createSolver(board, { maxLevel: limits.maxLevel, maxDepth: 1 });
  const pool = { line: shuffle(rng, [...lines]), radius: features.has('radius') ? shuffle(rng, range(board.n).filter((c) => board.honey[c])) : [] };
  const weights = { reveal: 1, line: pool.line.length ? 3 : 0, radius: pool.radius.length ? 2 : 0 };
  const addLine = (l) => { pool.line.splice(pool.line.indexOf(l), 1); if (clashes(board.lines, l)) return; board.lines.push(l); solver.addLine(l); };
  // a level asked for a feature starts with one of its clues, so the solver can use it from the start
  if (features.has('hole')) { const l = pool.line.find((m) => m.atHole); if (l) addLine(l); }
  if (features.has('lineRun')) { const l = pool.line.find((m) => m.mod !== PLAIN && !m.atHole); if (l) addLine(l); }
  if (features.has('line') && !board.lines.length && pool.line.length) addLine(pool.line[0]);
  if (pool.radius.length) { const c = pool.radius.shift(); board.mark[c] = RADIUS; solver.reveal(c); solver.addRadius(c); }
  for (let guard = 0; guard < board.n * 4; guard++) {
    solver.run();
    const st = solver.state;
    if (!st.some((v) => v < 0)) return;
    const kind = pickKind(rng, weights, pool);
    if (kind === 'line') {
      const best = bestOf(rng, pool.line, (l) => (clashes(board.lines, l) ? 0 : unknownIn(st, l.cells)), 8);
      if (best) { addLine(best); continue; }
    }
    if (kind === 'radius') {
      const best = bestOf(rng, pool.radius, (c) => (st[c] === 1 ? unknownIn(st, board.radius[c]) : 0), 8);
      if (best != null) { pool.radius.splice(pool.radius.indexOf(best), 1); board.mark[best] = RADIUS; solver.addRadius(best); continue; }
    }
    // reveal: an empty capped cell next to what is known (or anywhere at the start), sometimes a honey cell
    // (start cells spread: one far from the others scores more)
    const capped = range(board.n).filter((c) => st[c] < 0);
    const near = capped.filter((c) => board.rings[c].some((v) => v >= 0 && st[v] >= 0));
    const from = near.length ? near : capped;
    const opened = range(board.n).filter((c) => board.open[c]).map((c) => board.pos[c][1] * board.w + board.pos[c][0]);
    const apart = (c) => { const i = board.pos[c][1] * board.w + board.pos[c][0]; return opened.length ? Math.min(6, ...opened.map((o) => hexDist(board.w, o, i))) : 0; };
    const best = bestOf(rng, from, (c) => (board.honey[c] ? 0.5 : 1) + unknownIn(st, board.rings[c].filter((v) => v >= 0)) * 0.2 + apart(c) * 0.15, 6);
    solver.reveal(best);
  }
}

function pickKind(rng, weights, pool) {
  const w = { reveal: weights.reveal, line: pool.line.length ? weights.line : 0, radius: pool.radius.length ? weights.radius : 0 };
  let r = rng() * (w.reveal + w.line + w.radius);
  for (const k of ['line', 'radius', 'reveal']) { if ((r -= w[k]) < 0) return k; }
  return 'reveal';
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
function thin(rng, board, features, tier, limits) {
  const items = [];
  for (let c = 0; c < board.n; c++) {
    if (board.open[c]) items.push({ kind: 'open', c });
    if (board.mark[c] === RADIUS) items.push({ kind: 'radius', c });
    if (board.mark[c] === TOGETHER || board.mark[c] === APART) items.push({ kind: 'unrun', c });
  }
  for (const l of board.lines) { items.push({ kind: 'line', l }); if (l.mod !== PLAIN) items.push({ kind: 'lineUnrun', l }); }
  let hideLeft = 0;
  if (features.has('hidden')) {
    const empties = range(board.n).filter((c) => !board.honey[c]);
    // harder levels hide more: up to about 10 % on Easy, 40 % on Master
    hideLeft = Math.max(1, Math.round(empties.length * (0.02 + 0.06 * tier + rng() * 0.03)));
    for (const c of shuffle(rng, empties)) items.push({ kind: 'hide', c });
  }
  shuffle(rng, items);
  // cells no clue counts: none on Easy and Medium, two at most above
  const coverLimit = Math.max(tier <= 2 ? 0 : 2, uncovered(board));
  // Two passes: first without trials (a solve then costs a few milliseconds), then the clues still there again with
  // the tier's own limits, within a budget of solves that shrinks as the board grows (deterministic, unlike a clock).
  const cheap = { maxLevel: Math.min(2, limits.maxLevel), maxDepth: 1 };
  if (limits.maxLevel <= cheap.maxLevel) { pass(items, limits, Infinity); return; }
  // only half the clues in the cheap pass: taken all the way, it leaves a level no trial can thin further
  const half = Math.ceil(items.length / 2);
  const left = pass(items.slice(0, half), cheap, Infinity);
  // start cells and whole clues before run marks, the '?' last: they matter most for how much is left to deduce
  const rank = { open: 0, line: 1, radius: 1, unrun: 2, lineUnrun: 2, hide: 3 };
  const budget = Math.max(120, Math.round(120000 / board.n));
  const rest = pass(shuffle(rng, [...items.slice(half), ...left]).sort((a, b) => rank[a.kind] - rank[b.kind]), limits, budget);
  // still easier than asked: the clues the budget did not reach get their turn
  if (rate(board, solve(board, limits)).tier < tier) pass(rest, limits, budget);

  /** Tries each item; returns those it could not take away. */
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
        if (r.tier <= tier && r.score <= maxScore(tier)) { if (it.kind === 'hide') hideLeft--; continue; }
      }
      undo();
      kept.push(it);
    }
    return kept;
  }

  /** Whether the item is the last clue of an asked feature. */
  function lastOf(it) {
    const run = (m) => m === TOGETHER || m === APART;
    if (it.kind === 'radius') return features.has('radius') && board.mark.filter((m) => m === RADIUS).length <= 1;
    if (it.kind === 'unrun') return features.has('ring') && board.mark.filter((m, c) => run(m) && !board.honey[c]).length <= 1;
    if (it.kind === 'lineUnrun') return features.has('lineRun') && board.lines.filter((l) => run(l.mod)).length <= 1;
    if (it.kind === 'line') {
      if (features.has('line') && board.lines.length <= 1) return true;
      return features.has('lineRun') && run(it.l.mod) && board.lines.filter((l) => run(l.mod)).length <= 1;
    }
    return false;
  }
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
    case 'lineUnrun': { const m = l.mod; if (m === PLAIN || !board.lines.includes(l)) return null; l.mod = PLAIN; return () => { l.mod = m; }; }
  }
  return null;
}

export { TIERS };
