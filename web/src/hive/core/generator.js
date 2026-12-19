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
  for (let attempt = 0; attempt < tries; attempt++) {
    const cand = attemptOnce(rng, { w, h, tier, features: new Set(features), style });
    if (cand) {
      if (cand.rating.tier === tier) return finish(cand);
      if (!best || Math.abs(cand.rating.tier - tier) < Math.abs(best.rating.tier - tier)) best = cand;
    }
    if (now() - t0 > timeMs) break;
  }
  return best ? finish(best) : null;

  function finish({ board, rating }) {
    return { level: serialize(board, { tier: rating.tier, stars: starLines(board, rating.tier) }), rating };
  }
}

function attemptOnce(rng, { w, h, tier, features, style }) {
  const st = style ?? STYLES[Math.floor(rng() * STYLES.length)];
  const holes = features.has('hole') ? 1 + Math.floor(rng() * 3) : rng() < 0.3 ? 1 : 0;
  const mask = shape(rng, w, h, { style: st, holes });
  const board = parse(layout(rng, mask, w, h, tier));
  if (board.n < 4) return null;
  markEmpty(board, features);
  const lines = features.has('line') ? lineCandidates(board, mask, features) : [];
  if (features.has('hole') && !lines.some((l) => l.atHole)) return null;

  const limits = limitsFor(tier, board.n);
  grow(rng, board, lines, features, limits);
  thin(rng, board, features, tier, limits);
  if (features.has('hole') && !board.lines.some((l) => l.atHole)) return null;
  const solved = solve(board);
  const rating = rate(board, solved);
  return rating.tier ? { board, rating } : null;
}

/** Rows of capped cells: in clumps, about 35-45 % honey on Easy up to 45-55 % on Master (honey shows no count). */
function layout(rng, mask, w, h, tier) {
  const p = 0.325 + 0.025 * tier + rng() * 0.1;
  let honey = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) honey[i] = mask[i] && rng() < p ? 1 : 0;
  // one smoothing pass: a cell follows its neighbours a little, so honey forms clumps and runs
  const next = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!mask[i]) continue;
    let k = 0, m = 0;
    for (const d of DIRS) { const q = step(w, h, i % w, Math.floor(i / w), d); if (q && mask[q[1] * w + q[0]]) { m++; k += honey[q[1] * w + q[0]]; } }
    const share = m ? k / m : 0;
    next[i] = rng() < 0.55 ? honey[i] : share > 0.5 ? 1 : share < 0.34 ? 0 : honey[i];
  }
  honey = next;
  const rows = [], marks = [];
  for (let y = 0; y < h; y++) {
    let r = '', m = '';
    for (let x = 0; x < w; x++) { const i = y * w + x; r += !mask[i] ? '.' : honey[i] ? 'h' : 'e'; m += !mask[i] || honey[i] ? '.' : 'n'; }
    rows.push(r);
    marks.push(m);
  }
  return { w, h, rows, marks, lines: [] };
}

/** Empty cells start with the most they can say: {n} or -n- where the honey around makes it mean something. */
function markEmpty(board, features) {
  if (!features.has('ring')) return;
  for (let c = 0; c < board.n; c++) {
    if (board.honey[c]) continue;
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
      if (line.cells.length < 2) continue;
      line.atHole = atHole;
      const flags = line.cells.map((v) => board.honey[v] === 1);
      const k = flags.filter(Boolean).length;
      if (features.has('lineRun') && k >= 2 && k < flags.length) line.mod = isTogether(flags, false) ? TOGETHER : APART;
      out.push(line);
    }
  }
  return out;
}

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
  if (features.has('hole')) {
    // a level asked to have hole clues starts with one
    const hole = pool.line.find((l) => l.atHole);
    if (hole) { pool.line.splice(pool.line.indexOf(hole), 1); board.lines.push(hole); solver.addLine(hole); }
  }
  for (let guard = 0; guard < board.n * 4; guard++) {
    solver.run();
    const st = solver.state;
    if (!st.some((v) => v < 0)) return;
    const kind = pickKind(rng, weights, pool);
    if (kind === 'line') {
      const best = bestOf(rng, pool.line, (l) => unknownIn(st, l.cells), 8);
      if (best) { pool.line.splice(pool.line.indexOf(best), 1); board.lines.push(best); solver.addLine(best); continue; }
    }
    if (kind === 'radius') {
      const best = bestOf(rng, pool.radius, (c) => (st[c] === 1 ? unknownIn(st, board.radius[c]) : 0), 8);
      if (best != null) { pool.radius.splice(pool.radius.indexOf(best), 1); board.mark[best] = RADIUS; solver.addRadius(best); continue; }
    }
    // reveal: an empty capped cell next to what is known (or anywhere at the start), sometimes a honey cell
    const capped = range(board.n).filter((c) => st[c] < 0);
    const near = capped.filter((c) => board.rings[c].some((v) => v >= 0 && st[v] >= 0));
    const from = near.length ? near : capped;
    const best = bestOf(rng, from, (c) => (board.honey[c] ? 0.5 : 1) + unknownIn(st, board.rings[c].filter((v) => v >= 0)) * 0.2, 6);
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
    hideLeft = Math.max(1, Math.round(empties.length * (0.02 + 0.075 * tier + rng() * 0.04)));
    for (const c of shuffle(rng, empties)) items.push({ kind: 'hide', c });
  }
  shuffle(rng, items);
  // Two passes: first without trials (a solve then costs a few milliseconds), then the clues still there again with
  // the tier's own limits, within a budget of solves that shrinks as the board grows (deterministic, unlike a clock).
  const cheap = { maxLevel: Math.min(2, limits.maxLevel), maxDepth: 1 };
  if (limits.maxLevel <= cheap.maxLevel) { pass(items, limits, Infinity); return; }
  // only half the clues in the cheap pass: taken all the way, it leaves a level no trial can thin further
  const half = Math.ceil(items.length / 2);
  const left = pass(items.slice(0, half), cheap, Infinity);
  pass(shuffle(rng, [...items.slice(half), ...left]), limits, Math.max(120, Math.round(120000 / board.n)));

  /** Tries each item; returns those it could not take away. */
  function pass(list, lim, budget) {
    const kept = [];
    for (const it of list) {
      if (it.kind === 'hide' && hideLeft <= 0) continue;
      // a level asked to have hole clues keeps its last one
      if (it.kind === 'line' && it.l.atHole && features.has('hole') && board.lines.filter((l) => l.atHole).length <= 1) { kept.push(it); continue; }
      if (budget <= 0) { kept.push(it); continue; }
      const undo = apply(board, it);
      if (!undo) continue;
      budget--;
      const s = solve(board, lim);
      if (s.solved) {
        const r = rate(board, s);
        if (r.tier <= tier && r.score <= maxScore(tier, r.stats.capped)) { if (it.kind === 'hide') hideLeft--; continue; }
      }
      undo();
      kept.push(it);
    }
    return kept;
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
