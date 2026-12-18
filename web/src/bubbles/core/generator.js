// Bubbles: the level generator. One candidate level for a tier from a seed, end to end (docs/bubbles-generator.md,
// "The design"):
//   compose (compose.js: motifs on chains, shapes, a ceiling style, symmetry, colours per part)
//   -> structure pass (structure.js: anchor ceiling, braces, keystones and decoys, the budget, the neck check)
//   -> special bubbles (specials.js: placement rules, the greedy first-shot check) and pegs
//   -> the greedy player (a level it clears in fewer shots than the tier's least par is dropped before the solve)
//   -> solve (solver.js solvePoints: the winning layer finished for points)
//   -> specials the solution never set off back to colours, solve again (this solve decides)
//   -> judge (judge.js: acceptance rules, skill band, shot limit, stars) -> the special test.
// The same function serves the campaign build (tools/bubbles/build-levels.mjs), Endless (endless-gen.js) and the
// tests. Plain JS, deterministic from (tier, seed, options): no Math.random.
import { COLS, featuresOf, initialState, LOW_ROW, loadLevel, PEG_R, rand, RH, VIEW_ROWS } from './engine.js';
import { composeLevel } from './compose.js';
import { COMPOSE_FOR, SIZE_FOR, TUTORIAL, wantFor } from './features.js';
import { JUDGE, judge, play } from './judge.js';
import { solvePoints } from './solver.js';
import { placePegs, placeSpecials, pruneUnused, replay, specialTest } from './specials.js';
import { structurePass } from './structure.js';
import { TIERS } from './tiers.js';

/**
 * The pieces of a level that belong to the screen: `pegs` flat pegs between the bubbles and the cannon. From the
 * seed, their own numbers.
 */
export function fixtures({ seed, cols = COLS, features = {} }) {
  let s = (seed ^ 0x5bd1e995) >>> 0;
  const r01 = () => { const [n, u] = rand(s); s = n; return u; };
  const out = {};
  if (features.pegs) {
    // below the lowest bubble's row (LOW_ROW, plus a bubble) and above the cannon's barrel; flat or a little slanted
    const yLo = (LOW_ROW + 1) * RH + PEG_R + 0.1, yHi = (VIEW_ROWS - 2.9) * RH, mid = cols / 2;
    const pegs = [];
    const one = (x, y, len, tilt) => [x - (Math.cos(tilt) * len) / 2, y - (Math.sin(tilt) * len) / 2, x + (Math.cos(tilt) * len) / 2, y + (Math.sin(tilt) * len) / 2].map((v) => Math.round(v * 100) / 100);
    if (features.pegs >= 2 && r01() < 0.6) { // a mirrored pair
      const d = 1.4 + r01() * (mid - 2.6), y = yLo + r01() * (yHi - yLo), len = 1 + r01() * 1.2, tilt = (r01() - 0.5) * 0.6;
      pegs.push(one(mid - d, y, len, tilt), one(mid + d, y, len, -tilt));
    } else {
      for (let k = 0; k < features.pegs; k++) {
        const x = 1.5 + r01() * (cols - 3), y = yLo + r01() * (yHi - yLo), len = 1.1 + r01() * 1.3, tilt = (r01() - 0.5) * 0.7;
        pegs.push(one(x, y, len, tilt));
      }
    }
    out.pegs = pegs;
  }
  return out;
}

/**
 * A candidate level for `tier` from `seed`. Options:
 *   feature   the chapter's special ('stone', 'blast', 'breaker', 'wild', 'pegs') or null; `count` overrides how many
 *   mix       one special of an earlier chapter; bomb: one big bomb; tutorial: a feature's first level (one screen,
 *             one special, set off early by the solution with a big shot)
 *   avoid     motif names the campaign already has (compose takes them rarely); stones: false for levels before
 *             the stones are introduced (no stone chains, stamps' stones or anchor ceilings)
 *   beam      the solver's beam; mode 'light' (8 casual games: the pool, Endless) or 'full' (24 and a second points
 *             search: a campaign level's final judging); deadline: a Date.now() time the solves stop at
 *   collect   true: judge every rule instead of stopping at the first failed one, so a level that fails still comes
 *             with its shots, stars and solution (Endless's fallback); tests: false skips the special tests
 * Returns { ok, why: [failed rules], level (null when it failed before judging), meta (the composition's), info (the
 * structure pass's), j (the judge's result), test (the special test's), t: { stage: ms } }. The level is { cols,
 * rows, seed, tier, par, shots, points, stars: [two, three], solution, q, ceil, shapes, motifs } (and pegs).
 * @param {number} tier
 * @param {number} seed
 * @param {{ feature?: string | null, count?: number | null, mix?: string | null, bomb?: boolean, tutorial?: boolean,
 *   avoid?: Set<string> | null, stones?: boolean, beam?: number, mode?: 'light' | 'full', deadline?: number,
 *   collect?: boolean, tests?: boolean }} [opts]
 */
export function candidate(tier, seed, { feature = null, count = null, mix = null, bomb = false, tutorial = false, avoid = null, stones = true, powers = false, beam = 120, mode = 'light', deadline = Infinity, collect = false, tests = true } = {}) {
  const t = {};
  let t0 = performance.now();
  const lap = (k) => { const n = performance.now(); t[k] = (t[k] ?? 0) + n - t0; t0 = n; };
  const res = { ok: false, why: [], level: null, t };
  const fail = (why) => { res.why.push(why); return res; };

  // ---- compose and structure ----
  const cf = COMPOSE_FOR[feature];
  const force = cf && rand((seed ^ 0x7f4a7c15) >>> 0)[1] < cf.chance ? { ...cf.force } : {};
  const rows0 = tutorial ? TUTORIAL.rows[0] + (seed % (TUTORIAL.rows[1] - TUTORIAL.rows[0] + 1)) : undefined;
  const comp = composeLevel({ seed, tier, avoid, force, rows: rows0, stones, size: SIZE_FOR[feature] ?? 1 });
  res.meta = comp.meta;
  lap('compose');
  const st = structurePass(comp, seed, tier);
  res.info = st.info;
  lap('structure');
  if (st.info.neck > TIERS[tier - 1].structure.neck) return fail('neck');
  let rows = st.rows;
  if (!rows.length || (tutorial && rows.length > TUTORIAL.maxRows)) return fail('shape');

  // ---- special bubbles and pegs ----
  const pegFeature = feature === 'pegs', pegMix = mix === 'pegs';
  // the power chapter places nothing: its levels have the power meter
  const placeFeature = pegFeature || feature === 'powers' ? null : feature;
  const want = wantFor(placeFeature, tier, seed, { mix: pegMix ? null : mix, bomb, tutorial });
  if (placeFeature && count != null) want[feature] = count;
  const pegCount = pegFeature ? (tutorial ? 1 : count ?? wantFor('pegs', tier, seed).pegs) : pegMix ? 1 : 0;
  const def = { cols: COLS, rows, seed };
  if (feature === 'firefly') def.goal = 'fireflies';
  if (powers || feature === 'powers') def.powers = true;
  if (Object.keys(want).length) {
    const p = placeSpecials(rows, seed, want, { tier, keys: st.keys });
    const kinds = new Set(p.placed.map((x) => x.kind));
    for (const k of Object.keys(want)) if (!kinds.has(k)) return fail('no spot ' + k);
    def.rows = p.rows;
  }
  if (pegCount) def.pegs = placePegs(def, pegCount, fixtures);
  lap('specials');

  // ---- greedy, solve, prune, solve again ----
  const J = tutorial ? { ...JUDGE[tier - 1], gap: 0 } : JUDGE[tier - 1]; // a tutorial may be straightforward
  const greedyOf = (d) => { const g = play(loadLevel({ ...d, shots: 80 }), 'greedy', 1); return { g, shots: g.won ? g.shots : 99 }; };
  let gr = greedyOf(def);
  lap('greedy');
  // par is at most greedy's shots: a level greedy clears under the tier's least par fails without a solve, and the
  // solve need not look past greedy - gap (a longer par fails the self-solving rule) nor past the par window
  if (gr.shots < J.par[0] && !collect) return fail('par low');
  const solveOf = (d, g) => {
    const L = loadLevel({ ...d, shots: 80 });
    return solvePoints(L, initialState(L), { beam, deadline, maxShots: collect ? 60 : Math.min(J.par[1], g.shots - J.gap) });
  };
  const noSolve = (g) => fail(Date.now() > deadline ? 'deadline' : g.shots - J.gap < J.par[1] ? 'self-solving' : 'par high');
  let sol = solveOf(def, gr);
  lap('solve');
  if (!sol) return noSolve(gr);
  const placed = Object.keys(want).some((k) => k !== 'stone');
  if (placed) {
    const pr = pruneUnused(def.rows, replay(def, sol.moves).fired);
    if (pr.n) {
      def.rows = pr.rows;
      gr = greedyOf(def);
      lap('greedy');
      if (gr.shots < J.par[0] && !collect) return fail('par low');
      sol = solveOf(def, gr);
      lap('solve');
      if (!sol) return noSolve(gr);
    }
    const left = new Set(featuresOf(def));
    for (const k of Object.keys(want)) if (!left.has(k)) return fail('pruned ' + k);
  }

  // ---- judge, then the special test on the kept solution ----
  const j = judge(def, sol, tier, { mode, beam, J, collect, greedy: gr.g });
  res.j = j;
  lap('judge');
  res.why.push(...j.why);
  if (!j.stars) return res;
  let solution = j.solution;
  if (tests) {
    const tested = specialChecks(def, solution, tier, { feature, mix, bomb, tutorial });
    // the solver's own solution when the kept one fails and needs as many shots
    if (tested.why.length && sol.shots === j.par && sol.moves !== solution) {
      const again = specialChecks(def, sol.moves, tier, { feature, mix, bomb, tutorial });
      if (!again.why.length) { solution = sol.moves; Object.assign(tested, again); }
    }
    res.test = tested.test;
    res.why.push(...tested.why);
  }
  res.ok = !res.why.length;
  res.s = j.s;
  res.level = {
    cols: COLS, rows: def.rows, seed, tier, ...(def.pegs ? { pegs: def.pegs } : {}), ...(def.goal ? { goal: def.goal } : {}),
    ...(def.powers ? { powers: true } : {}), par: j.par, shots: j.shots, points: j.points,
    stars: j.stars, solution, q: +j.q.toFixed(3), ceil: comp.meta.ceil, shapes: comp.meta.shapes, motifs: comp.meta.motifs,
  };
  return res;
}

/**
 * The special tests of a solution (specials.js specialTest): the chapter's special used well, a mixed-in one set off,
 * a bomb used, and a tutorial's special set off early with a big shot. Returns { why: [failed], test }.
 */
export function specialChecks(def, solution, tier, { feature = null, mix = null, bomb = false, tutorial = false }) {
  const why = [];
  const test = feature ? specialTest(def, solution, feature, tier) : null;
  if (test && !test.pass) why.push(...test.why.map((w) => feature + ' ' + w));
  if (mix && !specialTest(def, solution, mix, tier).fired) why.push(mix + ' unused');
  if (bomb && !specialTest(def, solution, 'bomb', tier).pass) why.push('bomb unused');
  if (tutorial && test?.pass) {
    const { shots } = replay(def, solution);
    const big = Math.max(...shots.map((x) => x.points));
    const i = test.firstIdx;
    if (i >= TUTORIAL.within) why.push('tutorial: late');
    else if (shots[i].points < big && test.share < TUTORIAL.minShare) why.push('tutorial: small');
  }
  return { why, test };
}
