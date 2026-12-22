// Hive's solver: deduces like a player, in rising steps, from what the player can see.
//
// The ladder (docs/hive-generator.md, "The ladder"): every step is graded by what it asks of a player, and a step of a
// grade is taken only when no lower one decides anything.
//   Grade 1: one clue alone (its count, and the placements its run mark {n} / -n- allows), or the honey total alone.
//   Grade 2: two clues, one's capped cells inside the other's: the rest holds what is left. Also one clue and the
//            honey total near the end.
//   Grade 3: two clues that overlap ("at least one of these two is honey, so ..."), two with a run mark, a clue that
//            holds two others; in small windows.
//   Grade 4: the same in wider windows, three clues together in a small one when they are easy to hold together
//            (numbers on cells, or two kinds of clue with one line clue at most).
//   Grade 5: wider still, three clues that are hard to hold together (of three kinds, or two line clues among
//            them), and three clues with the honey left. No trial is on the ladder (the owner's second test round,
//            docs/hive-difficulty.md).
// A window is the capped cells the clues count together: what a player has to keep in view (gradeOf has the sizes).
// opts.scale (1-5) solves with the ladder up to that grade and nothing else: what a level of that tier may ask.
//
// Beyond the ladder (grade 6; without opts.scale, so any level that needs no guess is solved): two clues or three as
// sets in windows of any size, trials ("were this cell honey, a clue could not be met"), trials that follow two
// clues, nested trials.
//
// Steps also carry the older `level`: 1 one clue, 2 several clues together, 3 a trial.
//
// A clue counts only once the player can see it: line clues always, a cell's clue once it is open or decided. A trial
// never looks under the cap of a cell it only assumes.
//
// Speed: work queues. Level 1 re-checks only clues whose cells changed; level 2 pairs only clues that changed since
// they were last paired; a trial starts from the clues of the cell it assumes.
import { APART, HIDDEN, NONE, RADIUS, TOGETHER, atHole, isTogether, outsideOf } from './rules.js';

export { outsideOf };

const MAX_ENUM = 12; // capped cells of one run-marked clue whose placements are listed
const MAX_OPTIONS = 400; // placements of one clue kept for a join
const TOTAL_PAIR = 20; // the honey total is compared with other clues once this few cells are capped
const DEEP_CELLS = 32; // nested trials (depth 2) only on this many cells, those where something happened last (ties: by position)
export const TOTAL_WINDOW = 24; // the honey total joins the ladder's clues once this few cells are capped

/**
 * How much wider a window of cells reads on a tiling than on hexagons: a cell there has up to eight neighbours of two
 * shapes, some met at a corner only, so the same cells are more to hold in view (the owner rated every octagon and
 * block Medium of the first test pack a Hard, docs/hive-generator.md). The windows of the ladder count this much more.
 */
export const WIDE = { hex: 1, oct: 1.3, blocks: 1.3 };

/**
 * The grade (2-5; 0: not on the ladder) of `k` clues taken together. shape: for two clues 'in' (one's capped cells
 * inside the other's) or 'over'; for three 'holds' (one holds the other two, which share nothing) or 'mix'; with the
 * honey total 'apart' (the clues share nothing) or 'over'. run: a run mark is needed. size: the capped cells the clues
 * count together, with the total (`tot`) all capped cells of the board.
 * of: what the clues are (`mixOf`), for what the owner's second test round found (docs/hive-difficulty.md): three
 * clues are far harder to hold together when they are of three kinds or two of them are line clues (grade 5 at
 * least), and on octagons and blocks, where any three clues are a grade higher; on blocks two clues with a patch
 * among them are never grade 2. Three clues with the honey left are grade 5 always.
 * @param {{ kinds: number, lines: number, cells: number, patches: number, tiling?: string } | null} [of]
 */
export function gradeOf(k, shape, run, size, tot, of = null) {
  const by = (limits) => { for (const [max, g] of limits) if (size <= max) return g; return 0; };
  /** Three clues: a grade higher on a wide tiling (past 5: off the ladder), and 5 when hard to hold together. */
  const three = (g, hard) => {
    if (!g || !of) return g;
    if (of.tiling && of.tiling !== 'hex') g++;
    return g > 5 ? 0 : hard ? 5 : g;
  };
  if (tot) {
    // one clue and the honey left: "it needs all that is left, so every other cap is empty" reads the same however
    // many caps there are (the owner found it Medium work at 16; it was graded 3 from 11 on)
    if (k === 1) return by([[16, 2], [24, 3]]);
    if (k === 2) return shape === 'apart' ? by([[12, 3], [18, 4], [24, 5]]) : by([[14, 4], [20, 5]]);
    // three clues and the honey left: Master's alone, whatever the clues are (the owner, 2026-12-22, after
    // hexcells.net's ladder was found to count the blue left with two clues at most; it was Expert's to 14 caps when
    // all three were numbers on cells). Only clues that share nothing; on a wide tiling to 14 caps, as before.
    if (shape !== 'apart') return 0;
    return by([[of?.tiling && of.tiling !== 'hex' ? 14 : 24, 5]]);
  }
  if (k === 2) {
    const g = run ? by([[8, 3], [12, 4], [16, 5]]) : shape === 'in' ? by([[10, 2], [16, 3], [24, 4]]) : by([[10, 3], [14, 4], [20, 5]]);
    return g === 2 && of?.tiling === 'blocks' && of.patches ? 3 : g;
  }
  const hard = !!of && (of.kinds >= 3 || of.lines >= 2);
  if (run) return three(by([[14, 5]]), hard);
  return three(shape === 'holds' ? by([[12, 3], [18, 4], [24, 5]]) : by([[12, 4], [18, 5]]), hard);
}

/**
 * What a set of clues is made of, for gradeOf: how many kinds of clue (a number on a cell, a honey count, a line
 * clue, a patch), how many line clues, numbers on cells and patches.
 */
export function mixOf(S, tiling) {
  const kinds = new Set();
  let lines = 0, cells = 0, patches = 0;
  for (const con of S) {
    kinds.add(con.plain);
    if (con.plain === 'line') lines++;
    else if (con.plain === 'count') cells++;
    else if (con.plain === 'patch') patches++;
  }
  return { kinds: kinds.size, lines, cells, patches, tiling };
}

/**
 * Solves the board from its open cells. opts: scale (1-5: the ladder up to that grade only), or maxLevel (3; 1: single
 * clues, 2: no trials; trials are always beyond the ladder), maxDepth (2), useTotal (true).
 * Returns { solved, state (per cell -1 unknown, 0 empty, 1 honey), steps, why (per cell decided: the clues that
 * decided it), how (per cell: the technique, see tips.js TECHS) }. A step: { cells (decided), level, grade (1-5 on the ladder, 6 beyond), kinds (of the clues that
 * decided it: count, ring, radius, line, lineRun, hole, patch, total; a run mark only when the mark did the work), ways
 * (sets of clues or trials that worked), for grades 2-5 `tech` (inside, overlap, holds, three, count) and `spots` (the
 * sets of clues its cells rest on: so many places to look at; `spotsLeft`: those of them with the honey left), for
 * level 3 depth and chain (the fewest rounds of single clues a working trial took to its contradiction) }.
 */
export function solve(board, opts = {}) {
  const s = createSolver(board, opts);
  s.run();
  return { solved: s.unknown === 0, state: s.state, steps: s.steps, why: s.why, how: s.how };
}

/** Whether the board can be solved without a guess. */
export const isSolvable = (board, opts) => solve(board, opts).solved;

/** The constraint of a visible cell clue, or null. */
function cellConstraint(board, c) {
  const m = board.mark[c];
  if (board.honey[c]) {
    if (m !== RADIUS) return null;
    return { cells: board.radius[c], count: count(board, board.radius[c]), mod: NONE, order: null, ring: false, kind: 'radius', plain: 'radius', src: 'c' + c };
  }
  if (m === HIDDEN || m === NONE) return null;
  const cells = board.rings[c].filter((v) => v >= 0);
  return { cells, count: count(board, cells), mod: m, order: board.rings[c], ring: true, kind: m === TOGETHER || m === APART ? 'ring' : 'count', plain: 'count', src: 'c' + c };
}

/** The constraint of a line clue: kind lineRun when run-marked (plain: line), and `hole` too when it starts at a hole. */
function lineConstraint(board, line) {
  const run = line.mod === TOGETHER || line.mod === APART;
  return { cells: line.cells, count: count(board, line.cells), mod: line.mod, order: line.cells, ring: false, kind: run ? 'lineRun' : 'line', plain: 'line', hole: atHole(board, line), src: 'l' + board.lines.indexOf(line) };
}

/** The constraint of a patch: the honey among its cells, in no order. */
function patchConstraint(board, patch) {
  return { cells: patch.cells, count: count(board, patch.cells), mod: NONE, order: null, ring: false, kind: 'patch', plain: 'patch', src: 'p' + board.patches.indexOf(patch) };
}

/** Credits a clue's kinds: its run kind when the mark did the work, else its plain kind; `hole` for a line at a hole. */
function credit(kinds, con, byRun) {
  if (!kinds) return;
  kinds.add(byRun ? con.kind : con.plain);
  if (con.hole) kinds.add('hole');
}

function count(board, cells) {
  let k = 0;
  for (const c of cells) k += board.honey[c];
  return k;
}

const isRun = (con) => con.mod === TOGETHER || con.mod === APART;

class Contradiction extends Error {}

export function createSolver(board, opts = {}) {
  const scale = opts.scale ?? 0;
  const tiling = board.tiling ?? 'hex';
  const wide = WIDE[tiling] ?? 1;
  const maxLevel = scale ? (scale > 1 ? 2 : 1) : opts.maxLevel ?? 3;
  const maxDepth = opts.maxDepth ?? 2;
  const useTotal = opts.useTotal ?? true;
  // a trial follows single clues first (as a player does "if this were honey..."); then, as its own kind of step,
  // two clues together and the honey total too (trialPairs: false leaves that out)
  const pairTrials = opts.trialPairs ?? true;
  let trialPairs = false; // whether the trial running now follows pairs
  const n = board.n;
  const state = new Int8Array(n).fill(-1);
  const cons = []; // all visible constraints
  const byCell = Array.from({ length: n }, () => []); // constraint ids per cell
  const stamp = []; // per constraint: the step at which one of its cells was last decided
  const steps = [];
  // per cell decided without a trial: the clues that decided it ('c<cell>', 'l<line>', 'p<patch>' or 'total'), for tips
  const why = new Map();
  // and how: single, run (one clue's run mark), left (the honey total alone), inside, overlap, holds, three, count,
  // trial (a short one), deep (beyond the ladder)
  const how = new Map();
  // a reason counts only when its clues rest on what was known before this step: within a step the solver goes on
  // from its own decisions, which the player does not see yet
  const setAt = new Int32Array(n).fill(-1); // per cell: the step in which the real solve decided it
  const bySrc = new Map(); // 'c3', 'l0', ... -> constraint
  const because = (ctx, cells, srcs, tech) => {
    if (ctx !== real) return;
    const now = steps.length;
    if (!srcs.every((s) => bySrc.get(s)?.cells.every((x) => setAt[x] !== now || cells.includes(x)) ?? true)) return;
    for (const c of cells) if (!why.has(c)) { why.set(c, srcs); how.set(c, tech); }
  };
  // the ladder's own: per grade the step at which its sets of clues last decided nothing, and scratch arrays
  const passedAt = [0, 0, 0, 0, 0, 0];
  const ws = new Int8Array(n); // scratch: the state with a window's cells filled in
  const wtag = new Int32Array(n), wmask = new Uint8Array(n), ntag = new Int32Array(n);
  let wgen = 0, ngen = 0;
  let unknown = n;
  let ver = 0; // counts the real decisions: what is kept per clue (info) holds while it stands
  let total = null;
  const mark = new Int32Array(n); // scratch: cells of the constraint being paired
  let byCount = true; // whether single()'s last answer came from the count alone (not the run mark)
  let markGen = 0;
  // the real solve's queues
  const q1 = new Set(), dirty = new Set();
  // trials that found nothing, with the cells their propagation read: still nothing while none of those cells changed
  const failed = new Map(); // `${cell},${value},${depth}` -> { epoch, read }
  const events = []; // per real decision: the cells it changed (the cell and its new clue's cells)

  const add = (con) => {
    if (!con || !con.cells.length) return;
    con.id = cons.length;
    cons.push(con);
    bySrc.set(con.src, con);
    stamp.push(steps.length);
    // constraints sharing a cell, kept both ways (the total pairs with everything near the end, separately)
    con.nb = [];
    if (!con.total) {
      const seen = new Set();
      for (const c of con.cells) for (const id of byCell[c]) if (!cons[id].total && !seen.has(id)) { seen.add(id); con.nb.push(id); cons[id].nb.push(con.id); }
    }
    for (const c of con.cells) byCell[c].push(con.id);
    q1.add(con.id);
    dirty.add(con.id);
  };

  for (const line of board.lines) add(lineConstraint(board, line));
  for (const patch of board.patches ?? []) add(patchConstraint(board, patch));
  if (useTotal) {
    const all = Array.from({ length: n }, (_, i) => i);
    total = { cells: all, count: count(board, all), mod: NONE, order: null, ring: false, total: true, kind: 'total', plain: 'total', src: 'total' };
    add(total);
  }

  /** The real state: a decision opens the cell and shows its clue. */
  const real = {
    st: state,
    q: q1,
    dirty,
    all: true, // level 2 takes every pair that decides something, not only the first
    kinds: new Set(),
    set(c, v) {
      state[c] = v;
      setAt[c] = steps.length;
      unknown--;
      ver++;
      for (const id of byCell[c]) { q1.add(id); dirty.add(id); stamp[id] = steps.length; }
      // opts.reveal false: a cell decided keeps its clue to itself (what the clues in view settle, nothing after)
      const con = opts.reveal === false && !board.open[c] ? null : cellConstraint(board, c);
      add(con);
      events.push(con ? [c, ...con.cells] : [c]);
    },
  };

  for (let c = 0; c < n; c++) if (board.open[c]) real.set(c, board.honey[c]);
  setAt.fill(-1); // open from the start: known before any step

  return {
    state, steps, cons, why, how,
    get unknown() { return unknown; },
    run,
    /**
     * What grade g (2 to 5) decides from the clues as they stand, without taking it: cell -> { v, tech, srcs }. Before
     * run() that is what a player could work out at that grade right now, the single clues not applied first (a tip
     * looks there past an easy cell that leads nowhere).
     */
    peek: (g) => rung(g).best,
    /**
     * The clues that taking cell c as v goes against, from the clues as they stand (before run(): those in view):
     * one clue that cannot be met by itself then (`chain` 1; `tech` single, run, or left for the honey total), else
     * the clue that breaks once single clues are followed from the assumption, with the clues of its chain (`tech`
     * deep). Null when nothing breaks. For telling a player why a move was wrong, never for solving: no tier asks
     * for a trial.
     * @returns {{ srcs: string[], chain: number, tech: string } | null}
     */
    refute(c, v) {
      // (the honey total last: a clue on the board says more)
      for (const id of [...byCell[c]].sort((a, b) => (cons[a].total ? 1 : 0) - (cons[b].total ? 1 : 0))) {
        const tmp = Int8Array.from(state);
        tmp[c] = v;
        byCount = true;
        try { single(cons[id], tmp); } catch (e) {
          if (!(e instanceof Contradiction)) throw e;
          return { srcs: [cons[id].src], chain: 1, tech: cons[id].total ? 'left' : byCount ? 'single' : 'run' };
        }
      }
      trialPairs = false;
      const out = /** @type {any} */ ({});
      if (!contradicts(Int8Array.from(state), c, v, 1, null, out) || !out.srcs?.length) return null;
      return { srcs: out.srcs, chain: out.chain, tech: 'deep' };
    },
    // The generator adds clues while it solves, then calls run() again to go on from where it got stuck.
    /** Opens cell c (a start cell): it is known and its clue visible. */
    reveal(c) { board.open[c] = 1; if (state[c] < 0) real.set(c, board.honey[c]); },
    /** A new line clue (already in board.lines). */
    addLine(line) { add(lineConstraint(board, line)); events.push(line.cells); },
    /** A new patch (already in board.patches). */
    addPatch(patch) { add(patchConstraint(board, patch)); events.push(patch.cells); },
    /** Honey cell c shows its radius count from now on (board.mark[c] already RADIUS). */
    addRadius(c) { if (state[c] === 1) { const con = cellConstraint(board, c); add(con); events.push(con.cells); } },
  };

  // opts.maxSteps: stop after that many steps (a tip needs only the next one)
  function run() {
    const top = scale || (maxLevel >= 2 ? 5 : 1);
    while (unknown > 0 && !(opts.maxSteps && steps.length >= opts.maxSteps)) {
      real.kinds = new Set();
      real.run = false;
      real.pairs = 0;
      let found = level1(real);
      if (found.length) { steps.push({ cells: found, level: 1, grade: 1, kinds: [...real.kinds] }); continue; }
      // the ladder: the lowest grade that decides something
      let step = null;
      for (let g = 2; g <= top && !step; g++) step = ladder(g);
      if (step) { steps.push(step); continue; }
      if (scale) return;
      // beyond the ladder
      if (maxLevel >= 2) {
        found = level2(real);
        if (found.length) { steps.push({ cells: found, level: 2, grade: 6, kinds: [...real.kinds], run: real.run, ways: real.pairs }); continue; }
        found = sets(real);
        if (found.length) { steps.push({ cells: found, level: 2, grade: 6, sets: true, kinds: [...real.kinds], ways: real.pairs }); continue; }
      }
      if (maxLevel >= 3) {
        let t = trialRound(1, false);
        if (!t && pairTrials) t = trialRound(1, true);
        for (let d = 2; d <= maxDepth && !t; d++) t = trialRound(d, false);
        if (t) { steps.push({ cells: t.cells, level: 3, grade: 6, depth: t.depth, chain: t.chain, ways: t.ways, kinds: [...t.kinds], ...(t.pairs ? { pairs: true } : {}) }); continue; }
      }
      return;
    }
  }

  // ---- the ladder: a few clues taken together, exactly ----

  /** A clue's capped cells and the honey still to place among them, against the real state. */
  function info(con) {
    if (con.oVer !== ver) { con.oVer = ver; con.o = open(con, state); }
    return con.o;
  }

  /**
   * What grade g decides against the state as it is, nothing taken: every pair and triple of clues of that grade
   * (gradeOf) solved exactly. Sets none of whose clues changed since the grade last found nothing are skipped.
   * @returns {{ best: Map<number, { v: number, size: number, tech: string, srcs: string[] }>, kinds: Set<string>, ways: number }}
   */
  function rung(g) {
    const p = passedAt[g];
    const best = new Map(); // cell -> { v, size, tech, srcs }: the smallest set of clues that decides it
    const kinds = new Set();
    let ways = 0;
    const changed = (con) => stamp[con.id] >= p;
    const take = (cells, v, S, tech, tot) => {
      const size = S.length * 100 + cells.length + (tot ? 50 : 0);
      for (const c of cells) {
        const b = best.get(c);
        if (!b || size < b.size) best.set(c, { v, size, tech, srcs: [...S.map((x) => x.src), ...(tot ? ['total'] : [])] });
      }
    };

    /** The clues S (the first the one that shares cells with the others) taken together, with the honey total or not. */
    const tryWindow = (S, tot) => {
      const k = S.length, M = 1 << k, gen = ++wgen, cells = [], need = [];
      for (let i = 0; i < k; i++) {
        const o = info(S[i]);
        need.push(o.r);
        for (const c of o.U) { if (wtag[c] !== gen) { wtag[c] = gen; wmask[c] = 0; cells.push(c); } wmask[c] |= 1 << i; }
      }
      const sizes = new Array(M).fill(0);
      for (const c of cells) sizes[wmask[c]]++;
      let shape;
      if (tot) {
        shape = 'apart';
        for (let m = 3; m < M; m++) if (sizes[m] && (m & (m - 1))) shape = 'over';
      } else if (k === 2) {
        if (!sizes[3]) return;
        shape = !sizes[1] || !sizes[2] ? 'in' : 'over';
      } else {
        // each triple once: when the two others share cells too, from the clue with the lowest number
        if (sizes[6] + sizes[7] && !(S[0].id < S[1].id && S[0].id < S[2].id)) return;
        shape = !sizes[2] && !sizes[4] && !sizes[6] && !sizes[7] ? 'holds' : 'mix';
      }
      const hasRun = !tot && S.some(isRun);
      // (with the honey left the window is every cap on the board: counted, not held in view)
      const of = k > 1 || tot ? mixOf(S, tiling) : null;
      const gp = gradeOf(k, shape, false, tot ? unknown : Math.ceil(cells.length * wide), tot, of);
      const gr = hasRun ? gradeOf(k, shape, true, Math.ceil(cells.length * wide), false, of) : 0;
      if (gp !== g && gr !== g) return;
      const tech = tot ? 'count' : k === 2 ? (shape === 'in' ? 'inside' : 'overlap') : shape === 'holds' ? 'holds' : 'three';
      let plain = false, viaRun = false;
      const done = new Set();
      if (gp === g) {
        const free = tot ? unknown - cells.length : 0;
        const b = regionBounds(sizes, need, k, tot ? info(total).r : -1, free);
        for (let m = 1; m < M; m++) {
          if (!sizes[m] || b.lo[m] !== b.hi[m] || (b.lo[m] !== 0 && b.lo[m] !== sizes[m])) continue;
          const part = cells.filter((c) => wmask[c] === m);
          take(part, b.lo[m] ? 1 : 0, S, tech, tot);
          for (const c of part) done.add(c);
          plain = true;
        }
        if (tot && free > 0 && b.oLo === b.oHi && (b.oLo === 0 || b.oLo === free)) {
          const rest = [];
          for (let c = 0; c < n; c++) if (state[c] < 0 && wtag[c] !== gen) rest.push(c);
          take(rest, b.oLo ? 1 : 0, S, tech, tot);
          plain = true;
        }
      }
      if (gr === g) {
        const can = runBounds(S, cells, need);
        for (let j = 0; j < cells.length; j++) {
          if (can[j] === 3 || done.has(cells[j])) continue;
          take([cells[j]], can[j] === 2 ? 1 : 0, S, tech, false);
          viaRun = true;
        }
      }
      if (!plain && !viaRun) return;
      ways++;
      for (const con of S) credit(kinds, con, viaRun && !plain && isRun(con));
      if (viaRun && plain) for (const con of S) if (isRun(con)) credit(kinds, con, true);
      if (tot) kinds.add('total');
    };

    const act = [];
    for (const con of cons) if (!con.total && info(con).U.length) act.push(con);
    for (const A of act) {
      const gen = ++ngen;
      for (const c of info(A).U) ntag[c] = gen;
      const nb = [];
      for (const b of A.nb) {
        const B = cons[b];
        if (B.total) continue;
        const U = info(B).U;
        for (let i = 0; i < U.length; i++) if (ntag[U[i]] === gen) { nb.push(B); break; }
      }
      const a = changed(A);
      for (const B of nb) if (B.id > A.id && (a || changed(B))) tryWindow([A, B], false);
      if (g < 3) continue;
      for (let i = 0; i < nb.length; i++) {
        const bi = a || changed(nb[i]);
        for (let j = i + 1; j < nb.length; j++) if (bi || changed(nb[j])) tryWindow([A, nb[i], nb[j]], false);
      }
    }
    if (useTotal && total && unknown <= TOTAL_WINDOW) {
      for (let i = 0; i < act.length; i++) {
        tryWindow([act[i]], true);
        if (g < 3) continue;
        for (let j = i + 1; j < act.length; j++) {
          tryWindow([act[i], act[j]], true);
          if (g >= 4) for (let l = j + 1; l < act.length; l++) tryWindow([act[i], act[j], act[l]], true);
        }
      }
    }
    return { best, kinds, ways };
  }

  /**
   * One step of grade g, or null: all that grade decides (rung) is taken at once, so the step does not depend on the
   * order of its sets of clues.
   */
  function ladder(g) {
    const { best, kinds, ways } = rung(g);
    if (!best.size) { passedAt[g] = steps.length; return null; }
    let tech = null, least = Infinity;
    const spots = new Set(), left = new Set();
    for (const [c, b] of best) {
      if (b.size < least) { least = b.size; tech = b.tech; }
      if (!why.has(c)) { why.set(c, b.srcs); how.set(c, b.tech); }
      const key = b.srcs.join();
      spots.add(key);
      if (b.tech === 'count') left.add(key);
    }
    // decided after the search, so every set above saw the same state
    for (const [c, b] of best) real.set(c, b.v);
    return { cells: [...best.keys()], level: 2, grade: g, tech, kinds: [...kinds], ways, spots: spots.size, spotsLeft: left.size };
  }

  /**
   * Plain counts over a window: the cells that the same clues count are alike, so only how much honey each such group
   * holds matters. sizes[m]: the cells counted by the clues of bit mask m; need[i]: clue i's honey left; T: the honey
   * left on the board (-1: not used) and `free` the capped cells outside the window. Returns per group the least and
   * the most honey it can hold (lo, hi), and for the cells outside (oLo, oHi).
   */
  function regionBounds(sizes, need, k, T, free) {
    const M = 1 << k, lo = new Array(M).fill(Infinity), hi = new Array(M).fill(-1), x = new Array(M).fill(0);
    // per group: what the groups after it can still hold, per clue
    const after = [];
    for (let m = M - 1, acc = new Array(k).fill(0); m >= 1; m--) { after[m] = acc.slice(); for (let i = 0; i < k; i++) if (m & (1 << i)) acc[i] += sizes[m]; }
    const left = need.slice();
    let oLo = Infinity, oHi = -1, sum = 0, any = false;
    const rec = (m) => {
      while (m < M && !sizes[m]) m++;
      if (m === M) {
        for (let i = 0; i < k; i++) if (left[i] !== 0) return;
        if (T >= 0) { const o = T - sum; if (o < 0 || o > free) return; if (o < oLo) oLo = o; if (o > oHi) oHi = o; }
        any = true;
        for (let q = 1; q < M; q++) if (sizes[q]) { if (x[q] < lo[q]) lo[q] = x[q]; if (x[q] > hi[q]) hi[q] = x[q]; }
        return;
      }
      let vmax = sizes[m], vmin = 0;
      for (let i = 0; i < k; i++) if (m & (1 << i)) { vmax = Math.min(vmax, left[i]); vmin = Math.max(vmin, left[i] - after[m][i]); }
      if (T >= 0) vmax = Math.min(vmax, T - sum);
      for (let v = vmin; v <= vmax; v++) {
        x[m] = v; sum += v;
        for (let i = 0; i < k; i++) if (m & (1 << i)) left[i] -= v;
        rec(m + 1);
        for (let i = 0; i < k; i++) if (m & (1 << i)) left[i] += v;
        sum -= v;
      }
      x[m] = 0;
    };
    rec(1);
    if (!any) throw new Contradiction();
    return { lo, hi, oLo, oHi };
  }

  /**
   * A window with run marks, cell by cell: per cell of `cells` 1 when it can only be empty, 2 only honey, 3 either
   * (every placement the clues S allow together is tried; need[i]: clue i's honey left).
   */
  function runBounds(S, cells, need) {
    const k = S.length, L = cells.length, can = new Uint8Array(L);
    ws.set(state);
    const left = need.slice(), room = new Array(k).fill(0);
    for (const c of cells) for (let i = 0; i < k; i++) if (wmask[c] & (1 << i)) room[i]++;
    const runs = S.filter(isRun);
    let open2 = L * 2, any = false;
    const rec = (j) => {
      if (open2 === 0) return;
      if (j === L) {
        for (const con of runs) if (!runHolds(con, ws)) return;
        any = true;
        for (let q = 0; q < L; q++) { const bit = ws[cells[q]] ? 2 : 1; if (!(can[q] & bit)) { can[q] |= bit; open2--; } }
        return;
      }
      const c = cells[j], m = wmask[c];
      for (let i = 0; i < k; i++) if (m & (1 << i)) room[i]--;
      for (let v = 1; v >= 0; v--) {
        let ok = true;
        for (let i = 0; i < k && ok; i++) if (m & (1 << i)) { const l = left[i] - v; if (l < 0 || l > room[i]) ok = false; }
        if (!ok) continue;
        ws[c] = v;
        if (v) for (let i = 0; i < k; i++) if (m & (1 << i)) left[i]--;
        rec(j + 1);
        if (v) for (let i = 0; i < k; i++) if (m & (1 << i)) left[i]++;
      }
      ws[c] = -1;
      for (let i = 0; i < k; i++) if (m & (1 << i)) room[i]++;
    };
    rec(0);
    if (!any) throw new Contradiction();
    return can;
  }

  // ---- one constraint ----

  /** Unknown cells and the honey still to place; throws on a contradiction. */
  function open(con, st) {
    const U = [];
    let k = 0;
    for (const c of con.cells) { const v = st[c]; if (v < 0) U.push(c); else k += v; }
    const r = con.count - k;
    if (r < 0 || r > U.length) throw new Contradiction();
    return { U, r };
  }

  /**
   * The placements a constraint allows: arrays of 0/1 over U. null when there are too many to list (then only the
   * counts are used). Throws when there is none.
   */
  function options(con, st, U, r) {
    // the same cells in the same state give the same placements: kept per constraint
    const sig = sigOf(con, st);
    const memo = (con.memo ??= new Map());
    let res = memo.get(sig);
    if (res === undefined) {
      try { res = listOptions(con, st, U, r); } catch (e) { if (!(e instanceof Contradiction)) throw e; res = false; }
      memo.set(sig, res);
    }
    if (res === false) throw new Contradiction();
    return res;
  }

  /** The state of a constraint's cells as one number (base 3; exact up to 33 cells) or, beyond, a string. */
  function sigOf(con, st) {
    const cells = con.cells;
    if (cells.length <= 33) { let s = 0; for (const c of cells) s = s * 3 + st[c] + 1; return s; }
    let sig = '';
    for (const c of cells) sig += String.fromCharCode(66 + st[c]);
    return sig;
  }

  function listOptions(con, st, U, r) {
    if (!U.length) {
      if (isRun(con) && !runHolds(con, st)) throw new Contradiction();
      return [[]];
    }
    const out = [];
    if (isRun(con) && !con.ring && con.mod === TOGETHER) {
      const L = con.order.length, k = con.count;
      const at = new Map(U.map((c, i) => [c, i]));
      for (let s0 = 0; s0 + k <= L; s0++) {
        let ok = true;
        for (let i = 0; i < L && ok; i++) {
          const inside = i >= s0 && i < s0 + k, v = st[con.order[i]];
          if ((inside && v === 0) || (!inside && v === 1)) ok = false;
        }
        if (!ok) continue;
        const a = new Array(U.length).fill(0);
        for (let i = s0; i < s0 + k; i++) { const j = at.get(con.order[i]); if (j !== undefined) a[j] = 1; }
        out.push(a);
      }
    } else {
      if (U.length > MAX_ENUM || binom(U.length, r) > MAX_OPTIONS) return null;
      const run = isRun(con);
      const pos = run ? new Map(U.map((c, j) => [c, j])) : null;
      const flags = run ? new Array(con.order.length) : null;
      const want = con.mod === TOGETHER;
      forCombos(U.length, r, (a) => {
        if (run) {
          for (let i = 0; i < con.order.length; i++) {
            const c = con.order[i];
            if (c < 0) { flags[i] = false; continue; }
            const j = pos.get(c);
            flags[i] = j === undefined ? st[c] === 1 : a[j] === 1;
          }
          if (isTogether(flags, con.ring) !== want) return;
        }
        out.push(a.slice());
      });
    }
    if (!out.length) throw new Contradiction();
    return out;
  }

  function runHolds(con, st) {
    const flags = con.order.map((c) => c >= 0 && st[c] === 1);
    return isTogether(flags, con.ring) === (con.mod === TOGETHER);
  }

  /** Cells one constraint decides: [cell, value][]. */
  function single(con, st) {
    const { U, r } = open(con, st);
    byCount = true;
    if (!U.length) { if (isRun(con) && !runHolds(con, st)) { byCount = false; throw new Contradiction(); } return []; }
    if (r === 0) return U.map((c) => [c, 0]);
    if (r === U.length) return U.map((c) => [c, 1]);
    if (!isRun(con)) return [];
    byCount = false; // what follows comes from the run mark
    const opts = options(con, st, U, r);
    if (!opts) return [];
    return forced(U, opts);
  }

  /** Cells equal in every placement. */
  function forced(U, opts) {
    const out = [];
    for (let j = 0; j < U.length; j++) {
      const v = opts[0][j];
      let same = true;
      for (let i = 1; i < opts.length && same; i++) if (opts[i][j] !== v) same = false;
      if (same) out.push([U[j], v]);
    }
    return out;
  }

  /** Level 1 until its queue is empty. ctx: { st, q, dirty, set(c, v) }. Returns the decided cells. */
  function level1(ctx) {
    const decided = [];
    const { st, q } = ctx;
    while (q.size) {
      const id = q.values().next().value;
      q.delete(id);
      // (the honey total is not marked read: it would mark every cell, and a trial cache would never hold)
      if (ctx.read && !cons[id].total) for (const c of cons[id].cells) ctx.read[c] = 1;
      ctx.cur = id;
      ctx.curB = undefined;
      byCount = true;
      const con = cons[id];
      // in a trial: how many steps of single clues led here (the cells this clue rests on, plus one)
      let d = 0;
      if (ctx.depth) for (const c of con.cells) d = Math.max(d, ctx.depth.get(c) ?? 0);
      ctx.at = d + 1;
      const got = single(con, st).filter(([c]) => st[c] < 0);
      for (const [c, v] of got) { ctx.set(c, v, d + 1); if (ctx.via) ctx.via.set(c, [id]); decided.push(c); credit(ctx.kinds, con, !byCount); }
      if (got.length) because(ctx, got.map(([c]) => c), [con.src], con.total ? 'left' : byCount ? 'single' : 'run');
    }
    return decided;
  }

  // ---- two constraints ----

  /**
   * Level 2: pairs with a changed constraint, until the first that decides something (ctx.all: every pair of the
   * constraints changed so far, so the step does not depend on which pair came first).
   */
  function level2(ctx) {
    const { st, dirty } = ctx;
    const few = useTotal && countUnknown(st) <= TOTAL_PAIR;
    const todo = ctx.all ? [...dirty] : null;
    const known = cons.length; // clues shown by this step's own decisions wait for the next step
    const all = [];
    while (todo ? todo.length : dirty.size) {
      const a = todo ? todo[todo.length - 1] : dirty.values().next().value;
      if (todo && (!dirty.has(a) || a >= known)) { todo.pop(); continue; }
      const A = cons[a];
      if (A.total && !few) { dirty.delete(a); continue; }
      ctx.cur = a;
      ctx.curB = undefined;
      const oa = open(A, st);
      if (!oa.U.length) { dirty.delete(a); continue; }
      let again = false;
      if (ctx.read) for (const c of A.cells) ctx.read[c] = 1;
      const gen = ++markGen;
      for (const c of oa.U) mark[c] = gen;
      const runA = isRun(A);
      for (const b of partners(A, few)) {
        if (todo && b >= known) continue;
        const B = cons[b];
        // counts first, without building anything: most pairs decide nothing
        let uB = 0, kB = 0, sB = 0;
        for (const c of B.cells) { const v = st[c]; if (v < 0) { uB++; if (mark[c] === gen) sB++; } else kB += v; }
        if (!sB) continue;
        const aOnly = oa.U.length - sB, bOnly = uB - sB;
        ctx.curB = b;
        if (ctx.read) for (const c of B.cells) ctx.read[c] = 1;
        if (!runA && !isRun(B)) {
          const rB = B.count - kB;
          if (rB < 0 || rB > uB) throw new Contradiction();
          const lo = Math.max(0, oa.r - aOnly, rB - bOnly), hi = Math.min(sB, oa.r, rB);
          if (lo > hi) throw new Contradiction();
          const decides = hi === 0 || lo === sB || (aOnly && (oa.r - lo === 0 || oa.r - hi === aOnly)) || (bOnly && (rB - lo === 0 || rB - hi === bOnly));
          if (!decides) continue;
        }
        const ob = open(B, st);
        // the counts first; the run marks only when the counts decide nothing
        let viaRun = false;
        let res = runA || isRun(B) ? pair({ ...A, mod: NONE }, oa, { ...B, mod: NONE }, ob, st) : pair(A, oa, B, ob, st);
        if (!res.length && (runA || isRun(B))) { res = joint(A, oa, B, ob, st) ?? pair(A, oa, B, ob, st); viaRun = true; }
        if (res.length) {
          const decided = [];
          for (const [c, v] of res) if (st[c] < 0) { ctx.set(c, v); if (ctx.via) ctx.via.set(c, [a, b]); decided.push(c); }
          if (decided.length) {
            because(ctx, decided, [A.src, B.src], 'deep');
            if (ctx.kinds) {
              credit(ctx.kinds, A, viaRun && isRun(A)); credit(ctx.kinds, B, viaRun && isRun(B));
              if (viaRun || A.total || B.total) ctx.run = true;
              ctx.pairs = (ctx.pairs ?? 0) + 1;
            }
            if (!ctx.all) return decided; // `a` stays dirty: it may pair with others still
            all.push(...decided);
            again = true;
            break; // `a` again, with what it now knows
          }
        }
      }
      if (!again) dirty.delete(a);
    }
    return all;
  }

  /**
   * Three clues counted as sets (a player counts these at a glance; the solver would need a trial). Real state only;
   * every set that decides something, found against the same state, is taken at once.
   * - Holds two: clue C's capped cells hold those of A and B, which share none: the rest of C holds C's honey less theirs.
   * - Covered by two: clue C's capped cells all lie in A or B (not both), and C needs as much honey as A and B have
   *   together: all of A's and B's honey is in C, so their other cells are empty.
   */
  function sets(ctx) {
    const { st } = ctx;
    const found = new Map();
    let matched = 0;
    const take = (cells, v, srcs) => { for (const c of cells) if (st[c] < 0) { found.set(c, v); because(ctx, [c], srcs, 'deep'); } };
    for (const C of cons) {
      if (C.total || isRun(C)) continue;
      const oc = open(C, st);
      if (oc.U.length < 2) continue;
      const inC = new Set(oc.U);
      const near = [];
      for (const b of C.nb) { const B = cons[b]; if (B.total) continue; const ob = open(B, st); if (ob.U.length) near.push({ ...ob, src: B.src }); }
      for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
        const A = near[i], B = near[j];
        if (A.U.some((c) => B.U.includes(c))) continue;
        if (A.U.length < oc.U.length && B.U.length < oc.U.length && A.U.every((c) => inC.has(c)) && B.U.every((c) => inC.has(c))) {
          const rest = oc.U.filter((c) => !A.U.includes(c) && !B.U.includes(c));
          const r = oc.r - A.r - B.r;
          if (rest.length && (r < 0 || r > rest.length)) throw new Contradiction();
          if (rest.length && (r === 0 || r === rest.length)) { take(rest, r === 0 ? 0 : 1, [C.src, A.src, B.src]); credit(ctx.kinds, C, false); matched++; }
        }
        if (A.r + B.r === oc.r && oc.U.every((c) => A.U.includes(c) || B.U.includes(c))) {
          const out = [...A.U, ...B.U].filter((c) => !inC.has(c));
          if (out.length) { take(out, 0, [C.src, A.src, B.src]); credit(ctx.kinds, C, false); matched++; }
        }
      }
    }
    for (const [c, v] of found) if (st[c] < 0) ctx.set(c, v);
    if (found.size) ctx.pairs = (ctx.pairs ?? 0) + matched;
    return [...found.keys()];
  }

  function countUnknown(st) { let k = 0; for (let i = 0; i < n; i++) if (st[i] < 0) k++; return k; }

  /** Constraint ids sharing a cell with A (and the total, near the end); the caller skips those sharing no unknown. */
  function partners(A, few) {
    if (A.total) return cons.filter((c) => c.id !== A.id).map((c) => c.id);
    return few && total ? [...A.nb, total.id] : A.nb;
  }

  /** Cells two constraints decide together: [cell, value][]. Throws on a contradiction. */
  function pair(A, oa, B, ob, st) {
    const inB = new Set(ob.U);
    const S = oa.U.filter((c) => inB.has(c));
    if (!S.length) return [];
    if (isRun(A) || isRun(B)) {
      const res = joint(A, oa, B, ob, st);
      if (res) return res;
    }
    const inS = new Set(S);
    const Aonly = oa.U.filter((c) => !inS.has(c)), Bonly = ob.U.filter((c) => !inS.has(c));
    const lo = Math.max(0, oa.r - Aonly.length, ob.r - Bonly.length);
    const hi = Math.min(S.length, oa.r, ob.r);
    if (lo > hi) throw new Contradiction();
    const out = [];
    if (hi === 0) for (const c of S) out.push([c, 0]);
    if (lo === S.length) for (const c of S) out.push([c, 1]);
    if (oa.r - lo === 0) for (const c of Aonly) out.push([c, 0]);
    if (oa.r - hi === Aonly.length) for (const c of Aonly) out.push([c, 1]);
    if (ob.r - lo === 0) for (const c of Bonly) out.push([c, 0]);
    if (ob.r - hi === Bonly.length) for (const c of Bonly) out.push([c, 1]);
    return out;
  }

  /** Both constraints' placements joined on their shared cells; null when either has too many to list. */
  function joint(A, oa, B, ob, st) {
    const jm = (A.jmemo ??= new Map());
    let byB = jm.get(B.id);
    if (!byB) jm.set(B.id, (byB = new Map()));
    const sa = sigOf(A, st), sb = sigOf(B, st);
    let byA = byB.get(sa);
    if (!byA) byB.set(sa, (byA = new Map()));
    let res = byA.get(sb);
    if (res === undefined) {
      try { res = listJoint(A, oa, B, ob, st); } catch (e) { if (!(e instanceof Contradiction)) throw e; res = false; }
      byA.set(sb, res);
    }
    if (res === false) throw new Contradiction();
    return res;
  }

  function listJoint(A, oa, B, ob, st) {
    if (!isRun(B)) return runWithCount(A, oa, B, ob, st);
    if (!isRun(A)) return runWithCount(B, ob, A, oa, st);
    const pa = options(A, st, oa.U, oa.r), pb = options(B, st, ob.U, ob.r);
    if (!pa || !pb) return null;
    const U = [...new Set([...oa.U, ...ob.U])];
    const ia = oa.U.map((c) => U.indexOf(c)), ib = ob.U.map((c) => U.indexOf(c));
    // a placement of A fits one of B when they agree on the shared cells: group both by those cells' values
    const sa = [], sb = [];
    ob.U.forEach((c, j) => { const i = oa.U.indexOf(c); if (i >= 0) { sa.push(i); sb.push(j); } });
    const key = (p, idx) => { let k = ''; for (const i of idx) k += p[i]; return k; };
    const keysA = new Set(pa.map((a) => key(a, sa))), keysB = new Set(pb.map((b) => key(b, sb)));
    const canH = new Uint8Array(U.length), canE = new Uint8Array(U.length);
    let any = false;
    for (const a of pa) {
      if (!keysB.has(key(a, sa))) continue;
      any = true;
      for (let j = 0; j < a.length; j++) if (a[j]) canH[ia[j]] = 1; else canE[ia[j]] = 1;
    }
    for (const b of pb) {
      if (!keysA.has(key(b, sb))) continue;
      for (let j = 0; j < b.length; j++) if (b[j]) canH[ib[j]] = 1; else canE[ib[j]] = 1;
    }
    if (!any) throw new Contradiction();
    const out = [];
    for (let j = 0; j < U.length; j++) {
      if (canH[j] && !canE[j]) out.push([U[j], 1]);
      else if (canE[j] && !canH[j]) out.push([U[j], 0]);
    }
    return out;
  }

  /**
   * A run-marked constraint R joined with a plain count P: per placement of R, P's honey left for its own cells must
   * fit them. Cells decided: R's cells equal in every placement that fits, P's own cells when every fitting placement
   * leaves them none or all.
   */
  function runWithCount(R, or, P, op, st) {
    const pr = options(R, st, or.U, or.r);
    if (!pr) return null;
    const idx = []; // P's shared cells: their index in R's unknowns
    const own = [];
    for (const c of op.U) { const i = or.U.indexOf(c); if (i >= 0) idx.push(i); else own.push(c); }
    const fit = [];
    let allNone = true, allFull = true;
    for (const a of pr) {
      let x = 0;
      for (const i of idx) x += a[i];
      const left = op.r - x;
      if (left < 0 || left > own.length) continue;
      fit.push(a);
      if (left !== 0) allNone = false;
      if (left !== own.length) allFull = false;
    }
    if (!fit.length) throw new Contradiction();
    const out = forced(or.U, fit);
    if (own.length && allNone) for (const c of own) out.push([c, 0]);
    else if (own.length && allFull) for (const c of own) out.push([c, 1]);
    return out;
  }

  // ---- trials (level 3) ----

  /** Cells a trial may assume: capped and counted by a visible clue (with pairs: also those only the total counts). */
  function frontierCells(st, all = false) {
    const out = [];
    for (let c = 0; c < n; c++) if (st[c] < 0 && (all || byCell[c].some((id) => !cons[id].total))) out.push(c);
    return out;
  }

  /** Real frontier cells, those whose clues changed most recently first (a player looks where things just happened). */
  function trialOrder(all = false) {
    const cells = frontierCells(state, all);
    const recent = new Float64Array(n);
    for (const c of cells) {
      let best = -1, k = 0;
      for (const id of byCell[c]) if (!cons[id].total) { best = Math.max(best, stamp[id]); k++; }
      recent[c] = best * 16 + k;
    }
    cells.sort((a, b) => recent[b] - recent[a]);
    // the nested trials' share: DEEP_CELLS cells and every cell tied with the last of them (so no cell number decides)
    let k = Math.min(DEEP_CELLS, cells.length);
    while (k < cells.length && recent[cells[k]] === recent[cells[k - 1]]) k++;
    cells.deep = k;
    return cells;
  }

  /**
   * Real decisions from trials of the given depth, or null: every cell tried (depth 2: the DEEP_CELLS most recent) and
   * all that work taken as one step, so the step does not depend on the order. { cells, depth, chain (the
   * shortest), ways (trials that worked), kinds }.
   */
  function trialRound(depth, pairs) {
    trialPairs = pairs;
    // near the end the honey total joins every trial, and trials with pairs read too much: no cache then
    const cache = !pairs && unknown > TOTAL_PAIR + 1;
    const order = trialOrder(pairs && unknown <= TOTAL_PAIR);
    const found = [];
    let chain = Infinity;
    const kinds = new Set();
    for (const c of depth > 1 ? order.slice(0, order.deep) : order) {
      for (const v of [1, 0]) {
        const key = c * 8 + v * 4 + depth;
        const f = cache && failed.get(key);
        if (f && stillFails(f)) continue;
        const read = new Uint8Array(n);
        const out = {};
        if (contradicts(Int8Array.from(state), c, v, depth, read, out)) {
          found.push([c, 1 - v]);
          if (out.srcs && !why.has(c)) { why.set(c, out.srcs); how.set(c, 'deep'); }
          if (out.chain < chain) { chain = out.chain; kinds.clear(); }
          if (out.chain === chain && out.con) credit(kinds, out.con, out.byRun);
          break;
        }
        if (cache) failed.set(key, { epoch: events.length, read });
      }
    }
    trialPairs = false;
    if (!found.length) return null;
    // decided after the search, so every trial above saw the same state
    for (const [c, v] of found) if (state[c] < 0) real.set(c, v);
    return { cells: found.map(([c]) => c), depth, chain, ways: found.length, kinds, pairs };
  }

  /** Whether a failed trial would fail again: nothing it read changed since. */
  function stillFails(f) {
    for (let e = f.epoch; e < events.length; e++) for (const c of events[e]) if (f.read[c]) return false;
    f.epoch = events.length;
    return true;
  }

  /** A hypothetical state: decisions only set the cell (no clue shows) and queue its constraints. */
  function hypo(st, read) {
    const q = new Set(), d = new Set(), changed = [], depth = new Map();
    return {
      st, q, dirty: d, changed, read, depth, via: new Map(),
      set(c, v, at = 0) { st[c] = v; changed.push(c); depth.set(c, at); for (const id of byCell[c]) { q.add(id); d.add(id); } },
    };
  }

  /**
   * Whether assuming cell c = v runs into a contradiction (with nested trials when depth > 1). out (optional) gets the
   * cells set before the contradiction (chain) and the kind of the clue that broke.
   */
  function contradicts(tmp, c, v, depth, read, out) {
    const ctx = hypo(tmp, read);
    ctx.set(c, v);
    if (!propagate(ctx)) { if (out) failedAt(ctx, out); return true; }
    if (depth <= 1) return false;
    // nested trials, near what the assumption changed (inner: the clues the ones that broke went by)
    let inner = [];
    for (;;) {
      let moved = false;
      for (const u of nearby(tmp, ctx.changed)) {
        const bad = [];
        inner = [];
        for (const w of [1, 0]) {
          const its = out && {};
          if (contradicts(Int8Array.from(tmp), u, w, depth - 1, read, its)) { bad.push(w); if (its) inner.push(...its.ids); }
        }
        if (bad.length === 2) { if (out) { out.chain = ctx.at ?? 1; out.con = null; broke(out, chainOf(ctx, inner)); } return true; }
        if (bad.length === 1) {
          ctx.set(u, 1 - bad[0]);
          ctx.via.set(u, inner);
          if (!propagate(ctx)) { if (out) failedAt(ctx, out); return true; }
          moved = true;
          break;
        }
      }
      if (!moved) return false;
    }
  }

  /** What a trial that ended at a clue that cannot be met tells: how far it went, the clue, and those of its chain. */
  function failedAt(ctx, out) {
    out.chain = ctx.at ?? 1;
    out.con = ctx.cur != null ? cons[ctx.cur] : null;
    out.byRun = !byCount;
    broke(out, ctx.cur == null ? [] : chainOf(ctx, ctx.curB === undefined ? [ctx.cur] : [ctx.cur, ctx.curB]));
  }
  function broke(out, ids) { out.ids = ids; out.srcs = ids.map((id) => cons[id].src); }

  /** The clues of a trial's chain, by number: those it broke at, and those that set the cells they rest on, back to the start. */
  function chainOf(ctx, ends) {
    const seen = new Set(ends), todo = [...seen];
    while (todo.length) for (const c of cons[todo.pop()].cells) for (const id of ctx.via.get(c) ?? []) if (!seen.has(id)) { seen.add(id); todo.push(id); }
    return [...seen];
  }

  /** Unknown cells sharing a constraint with the given cells. */
  function nearby(st, cells) {
    const out = new Set();
    for (const c of cells) for (const id of byCell[c]) if (!cons[id].total) for (const u of cons[id].cells) if (st[u] < 0) out.add(u);
    return out;
  }

  /** Levels 1-2 until nothing changes; false on a contradiction. */
  function propagate(ctx) {
    try {
      for (;;) {
        level1(ctx);
        if (!trialPairs) return true;
        if (!level2(ctx).length && !ctx.q.size) return true;
      }
    } catch (e) {
      if (e instanceof Contradiction) return false;
      throw e;
    }
  }
}

function binom(n, k) {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

/** Calls f with every 0/1 array of length n holding k ones (the same array, changed in place). */
function forCombos(n, k, f) {
  const a = new Array(n).fill(0);
  const rec = (i, left) => {
    if (left === 0) { f(a); return; }
    if (n - i < left) return;
    a[i] = 1; rec(i + 1, left - 1); a[i] = 0;
    rec(i + 1, left);
  };
  rec(0, k);
}
