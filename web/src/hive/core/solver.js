// Hive's solver: deduces like a player, in rising steps, from what the player can see.
//
// Level 1: one clue alone (its count, and the placements its run mark {n} / -n- allows).
// Level 2: two clues sharing capped cells (bounds on the shared part; placements of both when small), and the honey
//          total near the end.
// Level 3: a trial: "if this cell were honey (empty), levels 1-2 run into a contradiction", depth 1, then depth 2.
//
// A clue counts only once the player can see it: line clues always, a cell's clue once it is open or decided. A trial
// never looks under the cap of a cell it only assumes.
import { APART, HIDDEN, NONE, RADIUS, TOGETHER, isTogether } from './rules.js';

const MAX_ENUM = 12; // capped cells of one clue whose placements are listed (2^12)
const MAX_JOINT = 14; // capped cells of two clues listed together
const TOTAL_PAIR = 20; // the honey total is compared with other clues once this few cells are capped

/**
 * Solves the board from its open cells. opts: maxLevel (3), maxDepth (2), useTotal (true).
 * Returns { solved, state (per cell -1 unknown, 0 empty, 1 honey), steps: { cells, level, depth, frontier }[] }.
 */
export function solve(board, opts = {}) {
  const s = createSolver(board, opts);
  s.run();
  return { solved: s.unknown === 0, state: s.state, steps: s.steps };
}

/** Whether the board can be solved without a guess. */
export const isSolvable = (board, opts) => solve(board, opts).solved;

/** The constraint of a visible cell clue, or null. */
function cellConstraint(board, c) {
  const m = board.mark[c];
  if (board.honey[c]) {
    if (m !== RADIUS) return null;
    return { cells: board.radius[c], count: count(board, board.radius[c]), mod: NONE, order: null, ring: false };
  }
  if (m === HIDDEN || m === NONE) return null;
  const cells = board.rings[c].filter((v) => v >= 0);
  return { cells, count: count(board, cells), mod: m, order: board.rings[c], ring: true };
}

function count(board, cells) {
  let k = 0;
  for (const c of cells) k += board.honey[c];
  return k;
}

export function createSolver(board, opts = {}) {
  const maxLevel = opts.maxLevel ?? 3;
  const maxDepth = opts.maxDepth ?? 2;
  const useTotal = opts.useTotal ?? true;
  const n = board.n;
  const state = new Int8Array(n).fill(-1);
  const cons = []; // all visible constraints
  const byCell = Array.from({ length: n }, () => []); // constraint ids per cell
  const steps = [];
  let total = null;

  const add = (con) => {
    if (!con || !con.cells.length) return;
    con.id = cons.length;
    cons.push(con);
    for (const c of con.cells) byCell[c].push(con.id);
  };

  for (const line of board.lines) add({ cells: line.cells, count: count(board, line.cells), mod: line.mod, order: line.cells, ring: false });
  if (useTotal) {
    const all = Array.from({ length: n }, (_, i) => i);
    total = { cells: all, count: count(board, all), mod: NONE, order: null, ring: false, total: true };
    add(total);
  }

  const self = {
    state, steps, cons,
    get unknown() { let k = 0; for (let i = 0; i < n; i++) if (state[i] < 0) k++; return k; },
    run,
    // The generator adds clues while it solves, then calls run() again to go on from where it got stuck.
    /** Opens cell c (a start cell): it is known and its clue visible. */
    reveal(c) { board.open[c] = 1; if (state[c] < 0) decide(c, board.honey[c]); },
    /** A new line clue (already in board.lines). */
    addLine(line) { add({ cells: line.cells, count: count(board, line.cells), mod: line.mod, order: line.cells, ring: false }); },
    /** Honey cell c shows its radius count from now on (board.mark[c] already RADIUS). */
    addRadius(c) { if (state[c] === 1) add(cellConstraint(board, c)); },
  };
  // open cells are known from the start
  for (let c = 0; c < n; c++) if (board.open[c]) { state[c] = board.honey[c]; add(cellConstraint(board, c)); }
  return self;

  /** Decides cell c for real: it opens, its clue becomes visible. */
  function decide(c, v) {
    state[c] = v;
    add(cellConstraint(board, c));
  }

  function run() {
    for (;;) {
      if (!unknownLeft()) return;
      const frontier = frontierSize();
      let found = level1(state, true);
      if (found.length) { steps.push({ cells: found, level: 1, frontier }); continue; }
      if (maxLevel >= 2) {
        found = level2(state, true);
        if (found.length) { steps.push({ cells: found, level: 2, frontier }); continue; }
      }
      if (maxLevel >= 3) {
        let done = false;
        for (let d = 1; d <= maxDepth && !done; d++) {
          const t = trialRound(d);
          if (t) { steps.push({ cells: [t.cell], level: 3, depth: d, frontier }); done = true; }
        }
        if (done) continue;
      }
      return;
    }
  }

  function unknownLeft() { for (let i = 0; i < n; i++) if (state[i] < 0) return true; return false; }

  function frontierSize() {
    let k = 0;
    for (let c = 0; c < n; c++) if (state[c] < 0 && byCell[c].some((id) => !cons[id].total)) k++;
    return k;
  }

  // ---- one constraint ----

  /** Unknown cells and the honey still to place, or null on a contradiction. */
  function open(con, st) {
    const U = [];
    let k = 0;
    for (const c of con.cells) { const v = st[c]; if (v < 0) U.push(c); else k += v; }
    const r = con.count - k;
    if (r < 0 || r > U.length) return null;
    return { U, r };
  }

  /**
   * The placements of a run-marked constraint: { canH, canE } over U (whether each unknown can be honey / empty in some
   * placement), or null when there is none (a contradiction), or 'skip' when there are too many to list.
   */
  function runOptions(con, st, U, r) {
    const canH = new Uint8Array(U.length), canE = new Uint8Array(U.length);
    let any = false;
    if (!con.ring && con.mod === TOGETHER) {
      const L = con.order.length, k = con.count;
      const at = new Map(U.map((c, i) => [c, i]));
      if (k === 0) return { canH, canE: canE.fill(1) };
      for (let s0 = 0; s0 + k <= L; s0++) {
        let ok = true;
        for (let i = 0; i < L && ok; i++) {
          const inside = i >= s0 && i < s0 + k, v = st[con.order[i]];
          if ((inside && v === 0) || (!inside && v === 1)) ok = false;
        }
        if (!ok) continue;
        any = true;
        for (let i = 0; i < L; i++) {
          const j = at.get(con.order[i]);
          if (j === undefined) continue;
          if (i >= s0 && i < s0 + k) canH[j] = 1; else canE[j] = 1;
        }
      }
      return any ? { canH, canE } : null;
    }
    if (U.length > MAX_ENUM) return 'skip';
    const masks = placements(con, st, U, r);
    if (!masks.length) return null;
    for (const m of masks) for (let j = 0; j < U.length; j++) { if (m & (1 << j)) canH[j] = 1; else canE[j] = 1; }
    return { canH, canE };
  }

  /** Every way to put r honey on U (bitmasks over U) that keeps con's run mark. */
  function placements(con, st, U, r) {
    const out = [];
    const want = con.mod === TOGETHER;
    const runMarked = con.mod === TOGETHER || con.mod === APART;
    const pos = runMarked ? new Map(U.map((c, j) => [c, j])) : null;
    const flags = runMarked ? new Array(con.order.length) : null;
    for (let m = 0; m < 1 << U.length; m++) {
      if (popcount(m) !== r) continue;
      if (runMarked) {
        for (let i = 0; i < con.order.length; i++) {
          const c = con.order[i];
          if (c < 0) { flags[i] = false; continue; }
          const j = pos.get(c);
          flags[i] = j === undefined ? st[c] === 1 : (m & (1 << j)) !== 0;
        }
        if (isTogether(flags, con.ring) !== want) continue;
      }
      out.push(m);
    }
    return out;
  }

  /** Level 1 over every constraint until nothing changes. real: decisions open cells. Returns decided cells or null on a contradiction (trials). */
  function level1(st, real) {
    const decided = [];
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < cons.length; i++) {
        const con = cons[i];
        const o = open(con, st);
        if (!o) { if (real) throw new Error('contradiction in a real solve'); return null; }
        const { U, r } = o;
        if (!U.length) {
          if ((con.mod === TOGETHER || con.mod === APART) && !runHolds(con, st)) { if (real) throw new Error('run broken'); return null; }
          continue;
        }
        let setH = null, setE = null;
        if (r === 0) setE = U;
        else if (r === U.length) setH = U;
        if ((con.mod === TOGETHER || con.mod === APART)) {
          const opt = runOptions(con, st, U, r);
          if (opt === null) { if (real) throw new Error('no placement'); return null; }
          if (opt !== 'skip') {
            setH = U.filter((_, j) => opt.canH[j] && !opt.canE[j]);
            setE = U.filter((_, j) => opt.canE[j] && !opt.canH[j]);
            if (U.some((_, j) => !opt.canH[j] && !opt.canE[j])) { if (real) throw new Error('no placement'); return null; }
          }
        }
        for (const c of setH || []) if (st[c] < 0) { set(st, c, 1, real); decided.push(c); changed = true; }
        for (const c of setE || []) if (st[c] < 0) { set(st, c, 0, real); decided.push(c); changed = true; }
      }
      if (!real && changed) continue;
    }
    return decided;
  }

  function runHolds(con, st) {
    const flags = con.order.map((c) => c >= 0 && st[c] === 1);
    return isTogether(flags, con.ring) === (con.mod === TOGETHER);
  }

  function set(st, c, v, real) {
    if (real) decide(c, v); else st[c] = v;
  }

  // ---- two constraints ----

  function level2(st, real) {
    const few = countUnknown(st) <= TOTAL_PAIR;
    for (let a = 0; a < cons.length; a++) {
      const A = cons[a];
      if (A.total && !few) continue;
      const oa = open(A, st);
      if (!oa) return real ? fail() : null;
      if (!oa.U.length) continue;
      const seen = new Set();
      const partners = A.total ? cons.map((c) => c.id) : neighbours(A, st);
      for (const b of partners) {
        if (b === a || seen.has(b)) continue;
        seen.add(b);
        const B = cons[b];
        if (B.total && !few) continue;
        const ob = open(B, st);
        if (!ob) return real ? fail() : null;
        const res = pair(A, oa, B, ob, st);
        if (res === null) return real ? fail() : null;
        if (res.length) {
          for (const [c, v] of res) if (st[c] < 0) set(st, c, v, real);
          return res.map(([c]) => c);
        }
      }
    }
    return [];
  }

  function fail() { throw new Error('contradiction in a real solve'); }

  function countUnknown(st) { let k = 0; for (let i = 0; i < n; i++) if (st[i] < 0) k++; return k; }

  /** Constraint ids sharing an unknown cell with A. */
  function neighbours(A, st) {
    const out = [];
    for (const c of A.cells) if (st[c] < 0) for (const id of byCell[c]) if (id !== A.id && !cons[id].total) out.push(id);
    return out;
  }

  /** Cells two constraints decide together: [cell, value][], [] for nothing, null for a contradiction. */
  function pair(A, oa, B, ob, st) {
    const inB = new Set(ob.U);
    const S = oa.U.filter((c) => inB.has(c));
    if (!S.length) return [];
    const inS = new Set(S);
    const Aonly = oa.U.filter((c) => !inS.has(c)), Bonly = ob.U.filter((c) => !inS.has(c));
    const out = [];
    const runA = A.mod === TOGETHER || A.mod === APART, runB = B.mod === TOGETHER || B.mod === APART;
    if ((runA || runB) && oa.U.length + Bonly.length <= MAX_JOINT) return joint(A, oa, B, ob, st);
    let lo = Math.max(0, oa.r - Aonly.length, ob.r - Bonly.length);
    let hi = Math.min(S.length, oa.r, ob.r);
    if (lo > hi) return null;
    if (hi === 0) for (const c of S) out.push([c, 0]);
    if (lo === S.length) for (const c of S) out.push([c, 1]);
    if (oa.r - lo === 0) for (const c of Aonly) out.push([c, 0]);
    if (oa.r - hi === Aonly.length) for (const c of Aonly) out.push([c, 1]);
    if (ob.r - lo === 0) for (const c of Bonly) out.push([c, 0]);
    if (ob.r - hi === Bonly.length) for (const c of Bonly) out.push([c, 1]);
    // keep only cells this pair decides beyond what A or B alone did (level 1 left them open)
    return out.filter(([c]) => st[c] < 0);
  }

  /** Both constraints' placements listed together. */
  function joint(A, oa, B, ob, st) {
    const U = [...new Set([...oa.U, ...ob.U])];
    const canH = new Uint8Array(U.length), canE = new Uint8Array(U.length);
    const tmp = Int8Array.from(st);
    let any = false;
    for (let m = 0; m < 1 << U.length; m++) {
      for (let j = 0; j < U.length; j++) tmp[U[j]] = (m >> j) & 1;
      if (!fits(A, tmp) || !fits(B, tmp)) continue;
      any = true;
      for (let j = 0; j < U.length; j++) { if ((m >> j) & 1) canH[j] = 1; else canE[j] = 1; }
    }
    if (!any) return null;
    const out = [];
    for (let j = 0; j < U.length; j++) {
      if (canH[j] && !canE[j]) out.push([U[j], 1]);
      else if (canE[j] && !canH[j]) out.push([U[j], 0]);
    }
    return out;
  }

  /** Whether a constraint holds for a fully known part of the state (its cells all set in tmp). */
  function fits(con, tmp) {
    let k = 0;
    for (const c of con.cells) k += tmp[c] === 1 ? 1 : 0;
    if (k !== con.count) {
      // cells of con outside both U stay as they were: all known (level 1 settled), so this is exact
      return false;
    }
    if (con.mod === TOGETHER || con.mod === APART) return runHolds(con, tmp);
    return true;
  }

  // ---- trials (level 3) ----

  /** Cells a trial may assume: capped and counted by a visible clue (not only the total). */
  function frontierCells(st) {
    const out = [];
    for (let c = 0; c < n; c++) if (st[c] < 0 && byCell[c].some((id) => !cons[id].total)) out.push(c);
    // most constrained first: a contradiction shows soonest there
    return out.sort((a, b) => byCell[b].length - byCell[a].length);
  }

  /** One real decision from a trial of the given depth, or null. */
  function trialRound(depth) {
    for (const c of frontierCells(state)) {
      for (const v of [1, 0]) {
        const tmp = Int8Array.from(state);
        tmp[c] = v;
        if (contradicts(tmp, depth)) { decide(c, 1 - v); return { cell: c }; }
      }
    }
    return null;
  }

  /** Whether levels 1-2 (and, with depth > 1, nested trials) run the assumed state into a contradiction. */
  function contradicts(tmp, depth) {
    for (;;) {
      if (!propagate(tmp)) return true;
      if (depth <= 1) return false;
      let moved = false;
      for (const u of frontierCells(tmp)) {
        const bad = [1, 0].filter((w) => { const t2 = Int8Array.from(tmp); t2[u] = w; return contradicts(t2, depth - 1); });
        if (bad.length === 2) return true;
        if (bad.length === 1) { tmp[u] = 1 - bad[0]; moved = true; break; }
      }
      if (!moved) return false;
    }
  }

  /** Levels 1-2 on a hypothetical state until nothing changes; false on a contradiction. */
  function propagate(tmp) {
    for (;;) {
      const a = level1(tmp, false);
      if (a === null) return false;
      if (maxLevel < 2) return true;
      const b = level2(tmp, false);
      if (b === null) return false;
      if (!a.length && !b.length) return true;
    }
  }
}

function popcount(m) { let k = 0; while (m) { m &= m - 1; k++; } return k; }
