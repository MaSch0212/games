// Bubbles: judging a solved candidate. Simulated players (greedy, points, casual), the structure of a solution,
// acceptance rules per tier (tiers.js), the shot limit and the star lines per level. Plain JS, deterministic: every
// random number comes from engine.rand with a seed. What the rules are based on: docs/bubbles-generator.md.
import { cellRow, initialState, loadLevel, rand, shoot, shotsLeft, swapped, SHOT_BONUS } from './engine.js';
import { moves, solvePoints } from './solver.js';
import { TIERS } from './tiers.js';

export const quantile = (xs, q) => { const a = [...xs].sort((x, y) => x - y); if (!a.length) return NaN; return a[Math.min(a.length - 1, Math.max(0, Math.round(q * (a.length - 1))))]; };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const round10 = (v) => Math.max(10, Math.round(v / 10) * 10);

// ---------------------------------------------------------------------------------------------------- players ----

/**
 * greedy : the biggest pop + 2 * drop shot, else build next to its colour (no noise): the "does it solve itself" probe.
 * points : the shot worth the most points now, else build: a reference player for points.
 * casual : stands in for a real casual player: noise on every value, sees 60 % of a drop, misses its aim by 2.5
 *          degrees on 12 % of shots, thinks of the swap half the time.
 */
export const PROFILES = {
  greedy: { noise: 0, dropSeen: 1, aimMiss: 0, aimDeg: 0, swapSeen: 1, value: 'gain' },
  points: { noise: 0, dropSeen: 1, aimMiss: 0, aimDeg: 0, swapSeen: 1, value: 'points' },
  casual: { noise: 3, dropSeen: 0.6, aimMiss: 0.12, aimDeg: 2.5, swapSeen: 0.5, value: 'gain' },
};

function sameNeighbours(L, cells, cell, colour) {
  let n = 0;
  for (let k = 0; k < 6; k++) { const j = L.nb[cell * 6 + k]; if (j >= 0 && cells[j] === colour) n++; }
  return n;
}

/** One game on a loaded level (its def.shots is the limit). Returns { won, shots, points, log: [[popped, dropped]] }. */
export function play(L, profile, seed = 1) {
  const P = typeof profile === 'string' ? PROFILES[profile] : profile;
  let s = (seed * 2654435761) >>> 0;
  const r01 = () => { const [n, u] = rand(s); s = n; return u; };
  let st = initialState(L);
  const log = [];
  while (st.left > 0 && shotsLeft(L, st) > 0) {
    let ms = moves(L, st);
    if (P.swapSeen < 1 && r01() >= P.swapSeen) ms = ms.filter((m) => !m.swap);
    if (!ms.length) break;
    let best = null, bv = -Infinity;
    for (const m of ms) {
      const r = m.result;
      const gain = P.value === 'points' ? r.score.total / 10 : r.popped.length + 2 * P.dropSeen * r.dropped.length;
      const build = sameNeighbours(L, st.cells, m.cell, m.swap ? st.next : st.cur) * 0.8 + cellRow(L, m.cell) * 0.02;
      const v = (gain > 0 ? 10 + gain : build) + (P.noise ? r01() * P.noise : 0) - (m.swap ? 1e-6 : 0);
      if (v > bv) { bv = v; best = m; }
    }
    let res = best.result;
    if (P.aimMiss && r01() < P.aimMiss) {
      const from = best.swap ? swapped(st) : st;
      const off = shoot(L, from, best.deg + (r01() < 0.5 ? -1 : 1) * P.aimDeg);
      if (off) res = off;
    }
    log.push([res.popped.length, res.dropped.length]);
    st = res.state;
  }
  return { won: st.left === 0, shots: st.shots, points: st.score, log };
}

// ---------------------------------------------------------------------------------- the solution's structure ----

/**
 * Replays `solution`: drop share (bubbles cleared by falling), top1 (the biggest shot's share of the board), setup
 * shots (nothing popped), tail (share of shots after the last shot that cleared 12 % of the board or more), richness
 * (distinct clearing outcomes per position, capped at 12) and forced (positions with one clearing outcome or none).
 */
export function solutionStructure(L, solution) {
  let st = initialState(L);
  const total = st.left, per = [];
  let rich = 0, forced = 0;
  for (const m of solution) {
    const seen = new Set();
    for (const x of moves(L, st)) if (x.result.popped.length >= 3) seen.add(x.result.popped.length + ':' + x.result.dropped.length + ':' + Math.min(...x.result.popped));
    rich += Math.min(seen.size, 12); if (seen.size <= 1) forced++;
    if (m.swap) st = swapped(st);
    const r = shoot(L, st, m.deg);
    if (!r) break;
    per.push([r.popped.length, r.dropped.length]);
    st = r.state;
  }
  const P = per.reduce((a, x) => a + x[0], 0), D = per.reduce((a, x) => a + x[1], 0);
  let lastBig = -1;
  per.forEach((x, i) => { if ((x[0] + x[1]) / total >= 0.12) lastBig = i; });
  return {
    bubbles: total, dropShare: D / Math.max(1, P + D), top1: Math.max(...per.map((x) => x[0] + x[1])) / total,
    setup: per.filter((x) => x[0] === 0).length / per.length, tail: (per.length - 1 - lastBig) / per.length,
    rich: rich / Math.max(1, per.length), forced: forced / Math.max(1, per.length), log: per,
  };
}

// ----------------------------------------------------------------------------------------- rules per tier ----

/** The judge's part of each tier (tiers.js). */
export const JUDGE = TIERS.map((t) => t.judge);
/** Rules for every tier. */
export const RULES = {
  tail: 0.5, top1: 0.1, // a tail of at most half the shots; a biggest shot of at least 10 % of the board
  casualGames: { light: 8, full: 24 },
  overPar: 4, overP90: 2, // shots = max(par + 4, the casual player's 90th percentile + 2)
  threeCap: 0.92, twoRate: 0.85, twoFloor: 0.4, twoCap: 0.85,
  // one star (below it the level is lost, even with the board clear): what 90 % of the casual player's wins reach,
  // at most 75 % of two stars, so a casual player rarely fails on it and a careless one sometimes does
  oneRate: 0.9, oneCap: 0.75,
};

/** The one-star line from the final scores of the casual player's won games and the two-star line. */
export function oneStarLine(wins, two) {
  const q = wins.length ? quantile(wins, 1 - RULES.oneRate) : two * RULES.oneCap;
  return round10(Math.min(RULES.oneCap * two, q));
}

/** Quality q in [0, 1]: gap 0.3, drop share 0.25, biggest shot 0.2, tail 0.15, decision richness 0.1. */
export function quality(s, gap, tier) {
  const want = JUDGE[tier - 1].wantGap;
  const gapS = gap >= want ? clamp01(1 - (gap - want - 2) / 4) : clamp01(gap / Math.max(1, want)) * 0.6;
  const dropS = clamp01((s.dropShare - 0.15) / 0.4);
  const bigS = clamp01((s.top1 - 0.08) / 0.3);
  const tailS = clamp01(1 - (s.tail - 0.25) / 0.4);
  const richS = clamp01((s.rich - 1.5) / 3) * clamp01(1 - (s.forced - 0.3) / 0.5);
  return 0.3 * gapS + 0.25 * dropS + 0.2 * bigS + 0.15 * tailS + 0.1 * richS;
}

/**
 * Judges a solved candidate. `def`: { cols, rows, seed }; `sol`: the solve ({ shots, points, moves }). Stops at the
 * first failed rule (cheap ones first: par window, greedy gap, the solution's structure, then the casual games).
 * mode 'light' (pool, Endless): 8 casual games; 'full' (campaign levels): 24, and the points beam (lambda 1, one
 * extra layer) joins the reference. Returns { ok, why: [failed rules], par, shots, points, stars: [one, two, three],
 * solution, q, gap, s, excess, r3, t: { stage: ms } }.
 */
export function judge(def, sol, tier, { mode = 'light', beam = 120, collect = false, J = JUDGE[tier - 1], greedy: g0 = null, room = 80 } = {}) {
  // room: the most shots the simulated players get (the editor's tall levels need more); a lost game counts as LOST
  const L = loadLevel({ ...def, shots: room }), st0 = initialState(L), LOST = Math.max(99, room + 19);
  const out = { ok: false, why: [], par: sol.shots, t: {} };
  // collect: measure everything and list every failed rule (measurements, Endless's fallback); else stop at the first
  const fail = (why) => { out.why.push(why); return !collect; };
  let t = performance.now();
  const lap = (k) => { const n = performance.now(); out.t[k] = n - t; t = n; };
  if (sol.shots < J.par[0] && fail('par low')) return out;
  if (sol.shots > J.par[1] && fail('par high')) return out;
  const greedy = g0 ?? play(L, 'greedy', 1);
  out.gap = (greedy.won ? greedy.shots : LOST) - sol.shots;
  lap('gap');
  if (out.gap < J.gap && fail('self-solving')) return out;
  const s = solutionStructure(L, sol.moves);
  out.s = s;
  lap('struct');
  if (s.dropShare < J.drop && fail('few drops')) return out;
  if (s.tail > RULES.tail && fail('long tail')) return out;
  if (s.top1 < RULES.top1 && fail('no big shot')) return out;
  // the reference runs, the casual games, the shot limit
  const runs = [{ shots: sol.shots, points: sol.points, moves: sol.moves }];
  if (mode === 'full') { const r = solvePoints(L, st0, { beam, lambda: 1, extra: 1 }); if (r) runs.push(r); }
  const pts = play(L, 'points', 1);
  for (const r of [greedy, pts]) if (r.won) runs.push({ shots: r.shots, points: r.points });
  const par = Math.min(...runs.filter((r) => r.moves).map((r) => r.shots));
  out.par = par;
  const n = RULES.casualGames[mode], games = [];
  for (let g = 0; g < n; g++) games.push(play(L, 'casual', 11 + g * 7919));
  lap('casual');
  const shotsOf = games.map((g) => (g.won ? g.shots : LOST));
  out.excess = quantile(shotsOf, 0.5) - par;
  if ((out.excess < J.band[0] || out.excess > J.band[1]) && fail('skill band')) return out;
  const shots = Math.max(par + RULES.overPar, quantile(shotsOf, 0.9) + RULES.overP90);
  const fin = (r) => (r.shots <= shots ? r.points + (shots - r.shots) * SHOT_BONUS : 0);
  const all = [...runs, ...games.filter((g) => g.won)];
  const points = Math.max(...all.map(fin));
  const parRuns = runs.filter((r) => r.moves && r.shots === par).sort((a, b) => b.points - a.points);
  const parBest = Math.max(0, ...all.filter((r) => r.shots === par).map(fin));
  const cas = games.map((g) => (g.won ? fin(g) : 0));
  const qThree = quantile(cas, 1 - J.threeRate);
  let three = Math.min(RULES.threeCap * points, Math.max(J.threeFloor * points, qThree));
  out.bound = three > qThree ? 'floor' : three < qThree ? 'cap' : 'casual';
  if (parBest && parBest < three) { three = parBest; out.bound = 'par'; }
  const two = Math.min(RULES.twoCap * three, Math.max(RULES.twoFloor * points, quantile(cas, 1 - RULES.twoRate)));
  out.r3 = cas.filter((x) => x >= three).length / n;
  Object.assign(out, { ok: !out.why.length, shots, points, stars: [oneStarLine(games.filter((g) => g.won).map(fin).filter((x) => x > 0), round10(two)), round10(two), round10(three)], solution: parRuns[0].moves, q: quality(s, out.gap, tier) });
  return out;
}

