// Bubbles: the level generator. One candidate level for a tier from a seed, end to end (docs/bubbles-generator.md,
// "The design"):
//   compose (compose.js: motifs on chains, shapes, a ceiling style, symmetry, colours per part)
//   -> structure pass (structure.js: anchor ceiling, braces, keystones and decoys, the budget, the neck check)
//   -> special bubbles (0 to 3 kinds, features.js PROFILE and specials.js PLACE: counts, placement rules, the
//      greedy first-shot check), pegs, the fireflies goal, the power meter
//   -> the greedy player (a level it clears in fewer shots than the tier's least par is dropped before the solve)
//   -> solve (solver.js solvePoints: the winning layer finished for points)
//   -> specials the solution never set off back to colours, solve again (this solve decides); every kind of the list
//      must be left, and of the main one at least PROFILE's keep share of what was asked
//   -> judge (judge.js: acceptance rules, skill band, shot limit, stars) -> the special tests (specialChecks).
// The same function serves the campaign build (tools/bubbles/build-levels.mjs), Endless (endless-gen.js) and the
// tests. Plain JS, deterministic from (tier, seed, options): no Math.random.
import { COLS, initialState, LOW_ROW, loadLevel, PEG_R, rand, RH, VIEW_ROWS } from './engine.js';
import { composeLevel } from './compose.js';
import { COMPOSE_FOR, MAX_SPECIALS, MULTI_SIZE, PROFILE, SIZE_FOR, TUTORIAL, wantList } from './features.js';
import { JUDGE, judge, play } from './judge.js';
import { solvePoints } from './solver.js';
import { countKinds, HINT_FOR, hints, keepPatches, placePegs, placeSpecials, PRUNED, pruneUnused, replay, ruleBreaks, specialTest, usage } from './specials.js';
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
 * The specials of a level from candidate's options: { list (0 to MAX_SPECIALS kinds, the main one first; pegs and
 * bomb may be in it), goal ('fireflies' or null), powers, counts ({ [kind]: n } overrides), main (the kind the full
 * special test is about: the list's first, else the fireflies or the power meter) }. The old options translate:
 * feature -> the list's first (firefly: the goal; powers: the power meter), mix -> one more with a count of one,
 * bomb -> 'bomb'. 'firefly' and 'powers' in `specials` mean the goal and the meter too.
 * @param {{ specials?: string[] | null, goal?: string | null, powers?: boolean, counts?: Record<string, number> | null,
 *   feature?: string | null, count?: number | null, mix?: string | null, bomb?: boolean }} [opts]
 * @returns {{ list: string[], goal: string | null, powers: boolean, counts: Record<string, number>, main: string | null }}
 */
export function levelSpecials({ specials = null, goal = null, powers = false, counts = null, feature = null, count = null, mix = null, bomb = false } = {}) {
  const list = [], c = { ...(counts ?? {}) };
  let legacy = null;
  const add = (k) => {
    if (k === 'firefly') goal = 'fireflies';
    else if (k === 'powers') powers = true;
    else if (k && !list.includes(k)) list.push(k);
  };
  for (const k of specials ?? []) add(k);
  if (feature) { add(feature); if (count != null) c[feature === 'firefly' ? 'firefly' : feature] = count; legacy = feature; }
  if (mix) { add(mix); c[mix] ??= 1; }
  if (bomb) add('bomb');
  if (list.length > MAX_SPECIALS) throw new Error(`a level has at most ${MAX_SPECIALS} specials: ${list.join(', ')}`);
  for (const k of list) if (!PROFILE[k]) throw new Error('unknown special: ' + k);
  // the old feature stays the main one (a firefly or power chapter's mixed-in special is a side special)
  const main = legacy ?? list[0] ?? (goal === 'fireflies' ? 'firefly' : null);
  return { list, goal, powers, counts: c, main };
}

/**
 * A level that asks for this many of its main special or more holds many of it: the shortest solution sets off only
 * some of its chains and clusters, and pruning all the rest made it a light level (or a rejected one). Its untouched
 * patches are pruned, lone ones first, only while PROFILE's `keep` share stays (keepPatches). Placing the pruned ones
 * again beside the solution's shots was measured: slower, not more levels.
 */
export const PRUNE_SPARE = 4;
/** The least share of a heavy level's main special its solution sets off (the others idle are part of the look). */
export const HEAVY_USE = 0.75;
/** Prune-and-solve rounds at most (each round after the first only when the new solution left a special unused). */
export const PRUNE_ROUNDS = 3;
/** A prunable kind asked for this many times or fewer gets one more placed (the prune trims what the solution leaves). */
export const SPARE_UPTO = 2;

/**
 * The judge's rules for a level of `tier` (judge.js JUDGE): a tutorial may be straightforward (no greedy gap); a tall
 * level (`tall` > 1: that many times the tier's rows and bubbles) has its par window and skill band scaled (by half of `tall`'s growth),
 * and `room`, the shots the simulated players and the solver get, grows with it.
 * @param {number} tier
 * @param {{ tutorial?: boolean, tall?: number }} [o]
 */
export function judgeFor(tier, { tutorial = false, tall = 1 } = {}) {
  const J0 = JUDGE[tier - 1];
  const J = tutorial ? { ...J0, gap: 0 } : tall > 1 ? { ...J0 } : J0;
  if (tall > 1) {
    // a board twice as tall does not take twice the shots (bigger drops): measured par 1.2 to 1.4 times on 2 times
    // the rows; the window's floor grows by a quarter of what the board does, its ceiling by 0.6
    const lo = 1 + (tall - 1) * 0.25, hi = 1 + (tall - 1) * 0.6;
    J.par = [Math.round(J0.par[0] * lo), Math.round(J0.par[1] * hi)];
    J.band = [J0.band[0] * lo, J0.band[1] * hi];
  }
  return { J, room: Math.max(80, Math.ceil(J.par[1] * 2.5) + 20) };
}

/**
 * A candidate level for `tier` from `seed`. Options:
 *   specials  0 to 3 special kinds, the main one first (it gets PROFILE's main count, sometimes the heavy one; the
 *             others their side count): 'stone', 'blast', 'breaker', 'wild', 'pegs', 'bomb', 'cloud', 'turn',
 *             'countdown', 'chameleon', 'ice', 'clear', 'paint', 'key'
 *   goal      'fireflies' or null (the fireflies come on top of the specials); powers: the power meter
 *   counts    { [kind]: n } overrides a kind's count (ice and clear count cells, key keys); heavy: true / false
 *             forces or forbids the main special's heavy counts (null: PROFILE's chance per tier)
 *   feature, count, mix, bomb   the old options, translated (levelSpecials): the chapter's special and its count,
 *             one special of an earlier chapter, one big bomb
 *   tall      > 1: a taller level, that many times the tier's rows and bubbles, with its par window scaled (judgeFor)
 *   tutorial  a feature's first level (one screen, one special, set off early by the solution with a big shot)
 *   avoid     motif names the campaign already has (compose takes them rarely); stones: false for levels before
 *             the stones are introduced (no stone chains, stamps' stones or anchor ceilings)
 *   beam      the solver's beam; mode 'light' (8 casual games: the pool, Endless) or 'full' (24 and a second points
 *             search: a campaign level's final judging); deadline: a Date.now() time the solves stop at
 *   collect   true: judge every rule instead of stopping at the first failed one, so a level that fails still comes
 *             with its shots, stars and solution (Endless's fallback); tests: false skips the special tests
 * Returns { ok, why: [failed rules], level (null when it failed before judging), meta (the composition's), info (the
 * structure pass's), j (the judge's result), test (the main special test's), uses (usage() of the kept solution),
 * want (the counts asked for), style, t: { stage: ms } }. The level is { cols, rows, seed, tier, par, shots, points,
 * stars: [two, three], solution, q, ceil, shapes, motifs } (and pegs, goal, powers).
 * @param {number} tier
 * @param {number} seed
 * @param {{ specials?: string[] | null, goal?: string | null, counts?: Record<string, number> | null,
 *   heavy?: boolean | null, feature?: string | null, count?: number | null, mix?: string | null, bomb?: boolean,
 *   tutorial?: boolean, avoid?: Set<string> | null, stones?: boolean, powers?: boolean, beam?: number,
 *   mode?: 'light' | 'full', deadline?: number, collect?: boolean, tests?: boolean }} [opts]
 */
export function candidate(tier, seed, opts = {}) {
  const { heavy = null, tutorial = false, tall = 1, avoid = null, stones = true, beam = 120, mode = 'light', deadline = Infinity, collect = false, tests = true } = opts;
  const sp = levelSpecials(opts);
  const { list, goal, main } = sp;
  const t = {};
  let t0 = performance.now();
  const lap = (k) => { const n = performance.now(); t[k] = (t[k] ?? 0) + n - t0; t0 = n; };
  const res = { ok: false, why: [], level: null, t };
  const fail = (why) => { res.why.push(why); return res; };

  // ---- compose and structure ----
  const cf = COMPOSE_FOR[main];
  const force = cf && rand((seed ^ 0x7f4a7c15) >>> 0)[1] < cf.chance ? { ...cf.force } : {};
  const rows0 = tutorial ? TUTORIAL.rows[0] + (seed % (TUTORIAL.rows[1] - TUTORIAL.rows[0] + 1)) : undefined;
  const { want, style } = wantList(list, tier, seed, { counts: sp.counts, heavy, tutorial, goal, main });
  // a bigger board for fireflies, a heavy main special that clears fast, and for each special past the first (they
  // make a board easier: "par low" was the main reject from Expert up; a fireflies board is big already)
  // (stones and pegs are not counted; a bomb is: without it, 3 bomb combos accepted 103 of 450 candidates instead of
  // 121, mostly "par low" on Hard to Master)
  const extra = Math.max(0, list.filter((k) => k !== 'stone' && k !== 'pegs').length - 1);
  const size = (goal === 'fireflies' ? SIZE_FOR.firefly : style[main] === 'heavy' ? PROFILE[main].heavy.size ?? 1 : SIZE_FOR[main] ?? 1)
    * (tutorial ? 1 : 1 + MULTI_SIZE[tier - 1] * extra) * (tutorial ? 1 : tall);
  const comp = composeLevel({ seed, tier, avoid, force, rows: rows0, stones, size });
  res.meta = comp.meta;
  lap('compose');
  const st = structurePass(comp, seed, tier);
  res.info = st.info;
  lap('structure');
  if (st.info.neck > TIERS[tier - 1].structure.neck) return fail('neck');
  let rows = st.rows;
  if (!rows.length || (tutorial && rows.length > TUTORIAL.maxRows)) return fail('shape');

  // ---- special bubbles, pegs, the goal ----
  res.want = { ...want };
  res.style = style;
  const pegCount = want.pegs ?? 0;
  delete want.pegs;
  const def = { cols: COLS, rows, seed };
  let place = {};
  if (goal === 'fireflies') def.goal = 'fireflies';
  if (sp.powers) def.powers = true;
  if (Object.keys(want).length) {
    // a kind the prune may take away is placed once more when the level asks for one or two of it: the solution
    // rarely needs every one, and the prune then keeps the one it used (a level left with none of it is dropped)
    place = Object.fromEntries(Object.entries(want).map(([k, n]) => [k, n + (!tutorial && PRUNED.includes(k) && k !== 'bomb' && n <= SPARE_UPTO ? 1 : 0)]));
    const p = placeSpecials(rows, seed, place, { tier, keys: st.keys, style });
    const kinds = new Set(p.placed.map((x) => x.kind));
    for (const k of Object.keys(want)) if (!kinds.has(k)) return fail('no spot ' + k);
    def.rows = p.rows;
  }
  if (pegCount) def.pegs = placePegs(def, pegCount, fixtures);
  lap('specials');

  // ---- greedy, solve, prune, solve again ----
  const { J, room } = judgeFor(tier, { tutorial, tall });
  const greedyOf = (d) => { const g = play(loadLevel({ ...d, shots: room }), 'greedy', 1); return { g, shots: g.won ? g.shots : room + 19 }; };
  let gr = greedyOf(def);
  lap('greedy');
  // par is at most greedy's shots: a level greedy clears under the tier's least par fails without a solve, and the
  // solve need not look past greedy - gap (a longer par fails the self-solving rule) nor past the par window
  if (gr.shots < J.par[0] && !collect) return fail('par low');
  let solveMs = 0; // the last solve's time
  const solveOf = (d, g) => {
    const L = loadLevel({ ...d, shots: room }), t1 = Date.now();
    const r = solvePoints(L, initialState(L), { beam, deadline, maxShots: collect ? Math.max(60, J.par[1]) : Math.min(J.par[1], g.shots - J.gap) });
    solveMs = Date.now() - t1;
    return r;
  };
  const noSolve = (g) => fail(Date.now() > deadline ? 'deadline' : g.shots - J.gap < J.par[1] ? 'self-solving' : 'par high');
  let sol = solveOf(def, gr);
  lap('solve');
  if (!sol) return noSolve(gr);
  // many of the main special (PRUNE_SPARE or more asked): its untouched patches go only while `keep` stay, and it is
  // judged by the share the solution sets off (one threshold for the prune and the tests)
  const many = (want[main] ?? 0) >= PRUNE_SPARE && PRUNED.includes(main);
  const heavyMain = style[main] === 'heavy';
  if (Object.keys(want).some((k) => k !== 'stone')) {
    // a heavy level keeps more of its main special than a normal level can have (else it is not heavy)
    const needOf = (k) => (k !== main ? 1
      : Math.max(1, Math.ceil(want[k] * (PROFILE[k]?.keep ?? 0)), heavyMain ? PROFILE[k].main[tier - 1][1] + 1 : 0));
    const pruneFor = (moves) => {
      const fired = replay(def, moves).fired;
      return pruneUnused(def.rows, many ? new Set([...fired, ...keepPatches(def.rows, fired, main, needOf(main))]) : fired);
    };
    // each round prunes what the solution left (every kind, on the newest solution); a kind it took away entirely is
    // placed once more, beside where the solution's shots go (the solve after the prune is needed anyway), but not in
    // the last round; until nothing is left unused (PRUNE_ROUNDS at most; the special tests check the kept solution)
    for (let round = 0; round < PRUNE_ROUNDS; round++) {
      const pr = pruneFor(sol.moves);
      if (!pr.n) break;
      if (round < PRUNE_ROUNDS - 1) {
        const gone = countKinds(pr.rows), again = {};
        for (const k of Object.keys(want)) if (!gone[k] && PRUNED.includes(k)) again[k] = place[k];
        if (Object.keys(again).length) {
          const h = hints(def, sol.moves);
          pr.rows = placeSpecials(pr.rows, (seed ^ 0x2545f491 ^ Math.imul(round + 1, 0x9e3779b9)) >>> 0, again, { tier, keys: st.keys, style, prefer: (k) => h[HINT_FOR[k]] ?? null }).rows;
        }
      }
      def.rows = pr.rows;
      gr = greedyOf(def);
      lap('greedy');
      if (gr.shots < J.par[0] && !collect) return fail('par low');
      sol = solveOf(def, gr);
      lap('solve');
      if (!sol) return noSolve(gr);
    }
    // a kind asked once or twice was placed once more: at most the asked count stays, the ones set off by the
    // solution's best shots (the rest turn back into colours, and the board is solved once more)
    let capped = 0;
    const rp = replay(def, sol.moves), before = { rows: def.rows, gr, sol };
    for (const k of Object.keys(want)) {
      if (!(place[k] > want[k]) || (countKinds(def.rows)[k] ?? 0) <= want[k]) continue;
      const best = [...(rp.used[k] ?? [])].sort((a, b) => (rp.shots[rp.first.get(b)]?.points ?? 0) - (rp.shots[rp.first.get(a)]?.points ?? 0));
      const pr = pruneUnused(def.rows, new Set(best.slice(0, want[k])), COLS, [], [k]);
      def.rows = pr.rows;
      capped += pr.n;
    }
    // (not when the deadline would cut the solve short: Endless keeps the level with one more instead)
    if (capped && Date.now() + 1.5 * solveMs > deadline) Object.assign(def, { rows: before.rows }), (capped = 0);
    if (capped) {
      // solved once more; when the new solution leaves a special idle (it needed the one taken away), the level stays
      // as it was, with one more than asked (measured: rejecting those cost a third of the two-special levels)
      const g2 = greedyOf(def);
      const s2 = g2.shots >= J.par[0] || collect ? solveOf(def, g2) : null;
      lap('solve');
      const idle = s2 && Object.entries(usage(def, s2.moves)).some(([k, x]) => PRUNED.includes(k) && x.used < x.n && !(k === main && many));
      if (!s2 || idle) Object.assign(def, { rows: before.rows }), ({ gr, sol } = before);
      else { gr = g2; sol = s2; }
    }
    // every kind of the list is left; of the main one at least `keep` of what was asked (a heavy level stays heavy)
    const left = countKinds(def.rows);
    for (const k of Object.keys(want)) {
      if ((left[k] ?? 0) >= needOf(k)) continue;
      return fail(!left[k] ? 'pruned ' + k : k === main && heavyMain ? 'not heavy' : 'few ' + k);
    }
  }
  // the placement rules hold on what is left (a broken one is a bug in the placement: never ship it)
  res.rules = ruleBreaks(def.rows, COLS, style);
  if (res.rules.length) return fail('rule');

  // ---- judge, then the special tests on the kept solution ----
  const j = judge(def, sol, tier, { mode, beam, J, collect, greedy: gr.g, room });
  res.j = j;
  lap('judge');
  res.why.push(...j.why);
  if (!j.stars) return res;
  let solution = j.solution;
  if (tests) {
    const tested = specialChecks(def, solution, tier, { ...sp, tutorial, many, heavy: heavyMain });
    // the solver's own solution when the kept one fails and needs as many shots
    if (tested.why.length && sol.shots === j.par && sol.moves !== solution) {
      const again = specialChecks(def, sol.moves, tier, { ...sp, tutorial, many, heavy: heavyMain });
      if (!again.why.length) { solution = sol.moves; Object.assign(tested, again); }
    }
    res.test = tested.test;
    res.uses = tested.uses;
    res.why.push(...tested.why);
  }
  // the safety net: the stored solution, shot by shot as the game plays it, clears the board in exactly par shots
  const rp = replay(def, solution);
  if (!rp.won || rp.shots.length !== j.par || solution.length !== j.par) res.why.push('replay');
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
 * The special tests of a solution (specials.js specialTest), for the options of candidate (or levelSpecials' result):
 * the main special used well (its full test; with 3 or more of it left, PROFILE's `use` share of them set off), every
 * other special of the list set off at least once, and a tutorial's special set off early with a big shot. Returns
 * { why: [failed], test (the main special's), uses (usage()) }.
 */
export function specialChecks(def, solution, tier, opts) {
  const { list, main, tutorial = false } = 'main' in opts && Array.isArray(opts.list) ? opts : { ...levelSpecials(opts), tutorial: opts.tutorial };
  const why = [];
  const test = main ? specialTest(def, solution, main, tier) : null;
  if (test && !test.pass) why.push(...test.why.map((w) => main + ' ' + w));
  const uses = usage(def, solution);
  // a main special the level has many of (the same `many` as the prune's) is judged by its share set off: PROFILE's
  // `use`, HEAVY_USE for a heavy level; every other special the prune could take is set off by this solution
  const u = uses[main], many = !!(opts.many ?? (u && u.n >= PRUNE_SPARE)) && !!u;
  const use = opts.heavy ? HEAVY_USE : PROFILE[main]?.use ?? 0;
  if (many && u.share < use) why.push(main + ' little used');
  for (const [k, x] of Object.entries(uses)) if (PRUNED.includes(k) && x.used < x.n && !(k === main && many)) why.push(k + ' idle');
  for (const k of list) if (k !== main && !specialTest(def, solution, k, tier).fired) why.push(k + ' unused');
  if (tutorial && test?.pass) {
    const { shots } = replay(def, solution);
    const big = Math.max(...shots.map((x) => x.points));
    const i = test.firstIdx;
    if (i >= TUTORIAL.within) why.push('tutorial: late');
    else if (shots[i].points < big && test.share < TUTORIAL.minShare) why.push('tutorial: small');
  }
  return { why, test, uses };
}
