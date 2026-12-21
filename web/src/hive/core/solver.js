// Hive's solver: deduces like a player, in rising steps, from what the player can see.
//
// Level 1: one clue alone (its count, and the placements its run mark {n} / -n- allows).
// Level 2: two clues sharing capped cells (bounds on the shared part; the placements of both, joined, when a run mark
//          is involved), and the honey total near the end.
// Level 3: a trial: "if this cell were honey (empty), single clues run into a contradiction", depth 1, then depth 2.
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

/**
 * Solves the board from its open cells. opts: maxLevel (3), maxDepth (2), useTotal (true), overlap (true: two clues that
 * only partly overlap are paired too; false: only when one's capped cells lie in the other's), local (null, or
 * { clues, cells, totalAt, trials }: hexcells.net's bound on a hard step, see below).
 * Returns { solved, state (per cell -1 unknown, 0 empty, 1 honey), steps }. A step: { cells (decided), level, kinds (of
 * the clues that decided it: count, ring, radius, line, lineRun, hole, total; a run mark only when the mark did the
 * work), ways (pairs or trials that worked), and for level 2 `run` (a run mark or the total was involved), for level 3
 * depth and chain (the fewest rounds of single clues a working trial took to its contradiction), for a group (level 3,
 * `group: true`) clues (2 or 3) and total (whether the honey total took part) }.
 *
 * `local` keeps every hard step within reach of the eye, as hexcells.net's solver does: two or three clues together
 * (three: one and two that share capped cells with it) whose capped cells number `cells` at most, every way their honey
 * can lie weighed at once (a group step, level 3); the honey total only once `totalAt` cells or fewer are capped (then
 * with one or two clues); a trial only when `trials` is true.
 */
export function solve(board, opts = {}) {
  const s = createSolver(board, opts);
  s.run();
  return { solved: s.unknown === 0, state: s.state, steps: s.steps, why: s.why };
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
  const maxLevel = opts.maxLevel ?? 3;
  const maxDepth = opts.maxDepth ?? 2;
  const useTotal = opts.useTotal ?? true;
  // overlap: false pairs two clues only when one's capped cells all lie in the other's (subtracting one from the other);
  // two clues that only partly overlap ("at most one of the shared caps, so...") are left out (Easy and Medium)
  const overlap = opts.overlap ?? true;
  // a trial follows single clues first (as a player does "if this were honey..."); then, as its own kind of step,
  // two clues together and the honey total too (trialPairs: false leaves that out)
  const pairTrials = opts.trialPairs ?? true;
  const local = opts.local ?? null;
  const totalAt = local ? local.totalAt ?? 0 : TOTAL_PAIR;
  let trialPairs = false; // whether the trial running now follows pairs
  const n = board.n;
  const state = new Int8Array(n).fill(-1);
  const cons = []; // all visible constraints
  const byCell = Array.from({ length: n }, () => []); // constraint ids per cell
  const stamp = []; // per constraint: the step at which one of its cells was last decided
  const steps = [];
  // per cell decided without a trial: the clues that decided it ('c<cell>', 'l<line>', 'p<patch>' or 'total'), for tips
  const why = new Map();
  // a reason counts only when its clues rest on what was known before this step: within a step the solver goes on
  // from its own decisions, which the player does not see yet
  const setAt = new Int32Array(n).fill(-1); // per cell: the step in which the real solve decided it
  const bySrc = new Map(); // 'c3', 'l0', ... -> constraint
  const because = (ctx, cells, srcs) => {
    if (ctx !== real) return;
    const now = steps.length;
    if (!srcs.every((s) => bySrc.get(s)?.cells.every((x) => setAt[x] !== now || cells.includes(x)) ?? true)) return;
    for (const c of cells) if (!why.has(c)) why.set(c, srcs);
  };
  let unknown = n;
  let total = null;
  const mark = new Int32Array(n); // scratch: cells of the constraint being paired
  let byCount = true; // whether single()'s last answer came from the count alone (not the run mark)
  let markGen = 0;
  // the real solve's queues
  const q1 = new Set(), dirty = new Set();
  // trials that found nothing, with the cells their propagation read: still nothing while none of those cells changed
  const failed = new Map(); // `${cell},${value},${depth}` -> { epoch, read }
  const events = []; // per real decision: the cells it changed (the cell and its new clue's cells)
  // per group of three clues ('a,b,c'): the step at which it last found nothing (still nothing while none of the three
  // changed since)
  const groupFailed = new Map();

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
    state, steps, cons, why,
    get unknown() { return unknown; },
    run,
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
    while (unknown > 0 && !(opts.maxSteps && steps.length >= opts.maxSteps)) {
      real.kinds = new Set();
      real.run = false;
      real.pairs = 0;
      let found = level1(real);
      if (found.length) { steps.push({ cells: found, level: 1, kinds: [...real.kinds] }); continue; }
      if (maxLevel >= 2) {
        found = level2(real);
        if (found.length) { steps.push({ cells: found, level: 2, kinds: [...real.kinds], run: real.run, ways: real.pairs }); continue; }
        found = sets(real);
        if (found.length) { steps.push({ cells: found, level: 2, sets: true, kinds: [...real.kinds], ways: real.pairs }); continue; }
      }
      if (maxLevel >= 3 && local) {
        const g = groups();
        if (g) { steps.push({ cells: g.cells, level: 3, group: true, clues: g.clues, total: g.total, kinds: [...g.kinds], ways: g.ways }); continue; }
      }
      if (maxLevel >= 3 && (!local || local.trials)) {
        let t = trialRound(1, false);
        if (!t && pairTrials) t = trialRound(1, true);
        for (let d = 2; d <= maxDepth && !t; d++) t = trialRound(d, false);
        if (t) { steps.push({ cells: t.cells, level: 3, depth: t.depth, chain: t.chain, ways: t.ways, kinds: [...t.kinds], ...(t.pairs ? { pairs: true } : {}) }); continue; }
      }
      return;
    }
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
      byCount = true;
      const con = cons[id];
      // in a trial: how many steps of single clues led here (the cells this clue rests on, plus one)
      let d = 0;
      if (ctx.depth) for (const c of con.cells) d = Math.max(d, ctx.depth.get(c) ?? 0);
      ctx.at = d + 1;
      const got = single(con, st).filter(([c]) => st[c] < 0);
      for (const [c, v] of got) { ctx.set(c, v, d + 1); decided.push(c); credit(ctx.kinds, con, !byCount); }
      if (got.length) because(ctx, got.map(([c]) => c), [con.src]);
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
    const few = useTotal && countUnknown(st) <= totalAt;
    const todo = ctx.all ? [...dirty] : null;
    const known = cons.length; // clues shown by this step's own decisions wait for the next step
    const all = [];
    while (todo ? todo.length : dirty.size) {
      const a = todo ? todo[todo.length - 1] : dirty.values().next().value;
      if (todo && (!dirty.has(a) || a >= known)) { todo.pop(); continue; }
      const A = cons[a];
      if (A.total && !few) { dirty.delete(a); continue; }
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
        if (!overlap && aOnly && bOnly) continue;
        if (local && !B.total && !A.total && oa.U.length + bOnly > local.cells) continue;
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
          for (const [c, v] of res) if (st[c] < 0) { ctx.set(c, v); decided.push(c); }
          if (decided.length) {
            because(ctx, decided, [A.src, B.src]);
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
    const take = (cells, v, srcs) => { for (const c of cells) if (st[c] < 0) { found.set(c, v); because(ctx, [c], srcs); } };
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
        if (local && new Set([...oc.U, ...A.U, ...B.U]).size > local.cells) continue;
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

  // ---- groups (level 3 with `local`) ----

  /**
   * Real decisions from groups of clues weighed at once (every way their honey can lie): three clues that share capped
   * cells (one and two of its neighbours), and near the end one or two clues with the honey total. All that work, found
   * against the same state, are one step: { cells, clues (the fewest of a group that worked), total, ways, kinds }.
   */
  function groups() {
    const st = state;
    const few = useTotal && total && unknown <= totalAt;
    const found = new Map();
    let ways = 0, clues = Infinity, withTotal = false;
    const kinds = new Set();
    const live = (id) => !cons[id].total && cons[id].cells.some((c) => st[c] < 0);
    const tryGroup = (ids, useT) => {
      const key = useT ? null : ids.join(',');
      const last = key && groupFailed.get(key);
      if (last !== undefined && last !== null && ids.every((id) => stamp[id] < last)) return;
      const got = weigh(ids.map((id) => cons[id]), useT);
      if (!got.length) { if (key) groupFailed.set(key, steps.length); return; }
      ways++;
      for (const [c, v] of got) found.set(c, v);
      const k = ids.length;
      if (k < clues || (k === clues && !useT && withTotal)) { clues = k; withTotal = useT; kinds.clear(); }
      if (k === clues && useT === withTotal) { for (const id of ids) credit(kinds, cons[id], isRun(cons[id])); if (useT) kinds.add('total'); }
      because(real, got.map(([c]) => c), [...ids.map((id) => cons[id].src), ...(useT ? ['total'] : [])]);
    };
    if ((local.clues ?? 3) >= 3) {
      const seen = new Set();
      for (const C of cons) {
        if (C.total || !live(C.id)) continue;
        const near = C.nb.filter((id) => live(id) && cons[id].cells.some((c) => st[c] < 0 && C.cells.includes(c)));
        for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
          const ids = [C.id, near[i], near[j]].sort((a, b) => a - b);
          const key = ids.join(',');
          if (seen.has(key)) continue;
          seen.add(key);
          tryGroup(ids, false);
        }
      }
    }
    if (few) {
      // one clue with the total is a pair (level 2); two clues with it, anywhere on the board
      const ids = cons.filter((c) => live(c.id)).map((c) => c.id);
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) tryGroup([ids[i], ids[j]], true);
    }
    if (!found.size) return null;
    for (const [c, v] of found) if (state[c] < 0) real.set(c, v);
    return { cells: [...found.keys()], clues, total: withTotal, ways, kinds };
  }

  /**
   * Every way the honey can lie in the capped cells of the given clues (and, with the total, the honey left for the
   * capped cells outside them): the cells that are the same in all, as [cell, value][]. Nothing when they hold more than
   * local.cells capped cells. Throws when there is no way at all.
   */
  function weigh(group, useT) {
    const st = state;
    const U = [];
    const at = new Map();
    for (const con of group) for (const c of con.cells) if (st[c] < 0 && !at.has(c)) { at.set(c, U.length); U.push(c); }
    if (U.length > local.cells || U.length > 24) return [];
    const m = group.length;
    const idx = group.map((con) => con.cells.filter((c) => st[c] < 0).map((c) => at.get(c)));
    const need = group.map((con) => open(con, st).r);
    // per cell of U, the clues it is in
    const of = U.map(() => []);
    idx.forEach((list, g) => { for (const i of list) of[i].push(g); });
    const h = new Array(m).fill(0), left = idx.map((l) => l.length);
    const free = useT ? unknown - U.length : 0;
    const needT = useT ? open(total, st).r : 0;
    let hT = 0;
    const val = new Int8Array(U.length).fill(-1);
    const canH = new Uint8Array(U.length), canE = new Uint8Array(U.length);
    let freeSome = false, freeNone = false, any = false;
    const tmp = Int8Array.from(st);
    const leaf = () => {
      for (let g = 0; g < m; g++) if (isRun(group[g])) {
        for (const i of idx[g]) tmp[U[i]] = val[i];
        if (!runHolds(group[g], tmp)) { for (const i of idx[g]) tmp[U[i]] = -1; return; }
        for (const i of idx[g]) tmp[U[i]] = -1;
      }
      any = true;
      for (let i = 0; i < U.length; i++) if (val[i]) canH[i] = 1; else canE[i] = 1;
      if (useT) { const r = needT - hT; if (r > 0) freeSome = true; if (r < free) freeNone = true; }
    };
    const rec = (i) => {
      if (i === U.length) { leaf(); return; }
      for (const v of [0, 1]) {
        val[i] = v;
        let ok = true;
        for (const g of of[i]) { h[g] += v; left[g]--; if (h[g] > need[g] || h[g] + left[g] < need[g]) ok = false; }
        if (useT) { hT += v; if (hT > needT || hT + (U.length - i - 1) + free < needT) ok = false; }
        if (ok) rec(i + 1);
        for (const g of of[i]) { h[g] -= v; left[g]++; }
        if (useT) hT -= v;
      }
      val[i] = -1;
    };
    rec(0);
    if (!any) throw new Contradiction();
    const out = [];
    for (let i = 0; i < U.length; i++) if (canH[i] !== canE[i]) out.push([U[i], canH[i] ? 1 : 0]);
    if (useT && free > 0 && freeSome !== freeNone) {
      const inU = new Set(U);
      for (let c = 0; c < n; c++) if (st[c] < 0 && !inU.has(c)) out.push([c, freeSome ? 1 : 0]);
    }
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
    const cache = !pairs && unknown > totalAt + 1;
    const order = trialOrder(pairs && unknown <= totalAt);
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
      st, q, dirty: d, changed, read, depth,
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
    if (!propagate(ctx)) { if (out) { out.chain = ctx.at ?? 1; out.con = ctx.cur != null ? cons[ctx.cur] : null; out.byRun = !byCount; } return true; }
    if (depth <= 1) return false;
    // nested trials, near what the assumption changed
    for (;;) {
      let moved = false;
      for (const u of nearby(tmp, ctx.changed)) {
        const bad = [];
        for (const w of [1, 0]) { if (contradicts(Int8Array.from(tmp), u, w, depth - 1, read)) bad.push(w); }
        if (bad.length === 2) { if (out) { out.chain = ctx.at ?? 1; out.con = null; } return true; }
        if (bad.length === 1) {
          ctx.set(u, 1 - bad[0]);
          if (!propagate(ctx)) { if (out) { out.chain = ctx.at ?? 1; out.con = ctx.cur != null ? cons[ctx.cur] : null; out.byRun = !byCount; } return true; }
          moved = true;
          break;
        }
      }
      if (!moved) return false;
    }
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
