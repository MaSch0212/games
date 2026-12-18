// Bubbles: the special-placement pass and the special test. Plain JS, deterministic from the seed.
//
// Runs after the structure pass and before the solve: every special replaces a coloured bubble (the shape stays) on a
// spot with a reason to be there (round 2, docs/bubbles-generator.md "special bubbles"):
//   breaker  row 2 or lower, a row of at least 4 bubbles (round 2: 5; composed shapes have fewer full rows) whose row and what falls with it clear at most 55 % of the
//            board; scored by what falls per bubble of the row (a waist), a cell 1-2 deep in a group of two or more
//   blast    1 to 3 deep (never on the frontier), its ring cuts at least 2 bubbles loose and clears at most 60 %, next
//            to a group that reaches the frontier; after the first, a blast goes next to one already placed when it
//            can (chance `cluster`), so one shot sets off a chain (more fun to watch): the rings together clear at most
//            `cap`
//   wild     at most 1 deep, touching groups of 2+ of at least two colours, the combo clearing at most 55 % (40 % from
//            tier 3) and cutting at least 2 bubbles loose (else its shot only pops: 45 % of tier-1 rainbows failed)
//   stone    shields first (on the open face of the group that drops the most), then weights (inside a pocket that
//            falls with one poppable group)
//   bomb     one random coloured cell of the bottom two rows (a look-ahead bought nothing in round 2)
//   pegs     placePegs(): of 8 layouts the one where most of the first position's best shots bounce off a peg
//   cloud    in the mass a cheap group (2+) cuts loose, next to that group, at most 2 deep: once the group pops the
//            cloud holds the mass (at least `minFall`, at most `cap` of the board) until a shot lands next to it
//   turn     like a blast (0 to 2 deep), scored by the best of its three lines (the player can wait for it); its
//            starting line is drawn from the seed
//   countdown  colourless, 0 to 2 deep (a shot can land beside it in time), best where popping it cuts bubbles loose;
//            its number from COUNTDOWN by tier
//   chameleon  at most 1 deep, its own colour and another touching it in groups of two or more: it swaps between them
//   ice      1 to 3 deep, a cluster of 1 to 3 of one colour, beside a group of 2+ (another colour) that reaches the
//            frontier: popping that group melts it; best where the frozen group is big (the reward)
//   clear    0 to 2 deep, beside groups of 2+ of two colours or more that reach the frontier (the player picks which
//            colour it takes by popping one of them)
//   paint    0 to 2 deep, in a group of 2+ (so a shot pops it), with plain bubbles of other colours around it that
//            the paint would join to groups of its colour
//   key      locks first, like clouds (in a mass a cheap group cuts loose, next to it, at most 2 deep): pinned, they
//            hold the mass; then the key, of their colour, at most 1 deep in a group of 2+, within KEY_RANGE rows
//   firefly  in the upper half of the level, 1 deep or more, apart (the goal: free them all; generator.js sets it)
// From tier 2 on a spot is refused when the greedy player's first shot would set it off. After the solve,
// pruneUnused() turns every special the solution never set off back into a colour; solve once more (that solve is
// the authority) and drop the level when the chapter's special is gone (specialTest()).
import * as E from './engine.js';
import { moves } from './solver.js';
import { allGroups, bombSet, clearValue, countBubbles, depths, fallAfter, groupAt, ring, rowOf } from './mass.js';
import { COUNTDOWN } from './features.js';

const { STONE, BLAST, WILD, BOMB, ROW, COLORS, CLOUD, TURN, colorOf, cellChar, isBreaker, isTurn, isCount, isCham } = E;

/** Placement rules per special (see the head of the file). */
export const PLACE = {
  breaker: { minRow: 2, minFill: 4, cap: 0.55, apart: 3, depthWeight: [0.35, 1, 1, 0.6] }, // by depth 0, 1, 2, 3+
  blast: { depth: [0, 3], minFall: 2, cap: 0.6, apart: 3, cluster: 0.8 },
  wild: { maxDepth: 1, cap: [0.55, 0.55, 0.4, 0.4, 0.4], apart: 3, minFall: 2 }, // the combo must cut 2+ loose
  pegs: { layouts: 8, top: 8, minShots: [1, 1, 2, 2, 2] }, // layouts tried (best kept); the test's bounce shots per tier
  stone: { apart: 2.5, minFall: 4 },
  bomb: { bottomRows: 2 },
  cloud: { minRow: 1, maxDepth: 2, minFall: 2, cap: 0.5, apart: 3 },
  turn: { depth: [0, 2], minFall: 2, cap: 0.6, apart: 3 },
  countdown: { depth: [0, 2], apart: 3 },
  chameleon: { maxDepth: 1, apart: 3 },
  ice: { depth: [1, 3], size: [1, 3], apart: 3 },
  clear: { depth: [0, 2], apart: 3 },
  paint: { depth: [0, 2], apart: 3, minOthers: 2 },
  key: { locks: [1, 2], maxDepth: 2, minFall: 3, cap: 0.5, range: 9 },
  firefly: { share: 0.5, minDepth: 1, apart: 3 },
  greedyCheckFrom: 2, // tier from which a spot the greedy first shot sets off is refused
  tries: 12, // spots tried per special before giving up on it
};


function toRows(L, cells, nrows) {
  const out = [];
  for (let r = 0; r < nrows; r++) { let s = ''; for (let c = 0; c < L.rowW(r); c++) s += cellChar(cells[r * L.W + c]); out.push(s); }
  while (out.length && /^\.+$/.test(out[out.length - 1])) out.pop();
  return out;
}

/** The greedy player's first move (most popped + 2 x dropped), or null. Shared by placement and the test. */
export function greedyFirst(L, st) {
  let best = null, bs = 0;
  for (const m of moves(L, st)) {
    const g = m.result.popped.length + 2 * m.result.dropped.length;
    if (g > bs) { bs = g; best = m; }
  }
  return best;
}

/**
 * Places specials on `rows` (row strings, specials-free apart from stones). `want`: { breaker, stone, blast, wild,
 * bomb } counts. Returns { rows, placed: [{ kind, cell }], refused } (refused: spots the greedy check turned down).
 */
export function placeSpecials(rows, seed, want, { tier = 3, cols = E.COLS, keys = [] } = {}) {
  let s = (seed ^ 0x51ed27a3) >>> 0;
  const r01 = () => { const [n, u] = E.rand(s); s = n; return u; };
  const L = E.loadLevel({ cols, rows, seed, shots: 60 });
  const st0 = E.initialState(L);
  const cells = st0.cells.slice();
  const nrows = rows.length;
  const held = new Set(keys.map(([r, c]) => r * L.W + c)); // designed keystones and anchors stay as they are
  const coloured = (v, i) => v >= 1 && v <= COLORS && !held.has(i);
  const placed = [];
  let refused = 0;
  const greedyCheck = tier >= PLACE.greedyCheckFrom;
  const dist = (a, b) => Math.hypot(E.cellX(L, a) - E.cellX(L, b), E.cellY(L, a) - E.cellY(L, b));
  const farFrom = (i, kind, d) => placed.every((p) => p.kind !== kind || dist(p.cell, i) >= d);
  // dom(i): the most a cheap group (2+, at most one deep) drops when it pops, among those that drop cell i: a special
  // there is likely to fall before it goes off
  const domMap = () => {
    const dep = depths(L, cells), m = new Map();
    for (const g of allGroups(L, cells).groups) {
      if (g.cells.length < 2 || Math.min(...g.cells.map((x) => dep[x])) > 1) continue;
      const f = fallAfter(L, cells, new Set(g.cells));
      for (const i of f.cells) if ((m.get(i) ?? 0) < f.cells.length) m.set(i, f.cells.length);
    }
    return (i) => m.get(i) ?? 0;
  };
  const greedyFires = (i) => {
    const st = { ...st0, cells: cells.slice(), left: countBubbles(L, cells), top: E.viewTop(E.lowestRow(L, cells)) };
    const m = greedyFirst(L, st);
    return !!m && (m.result.popped.includes(i) || m.result.blasts.includes(i));
  };
  // options sorted best first; the u^2 draw favours the top `k`; with the greedy check the first spot greedy leaves
  const choose = (opts, k, code) => {
    const pool = opts.slice();
    for (let t = 0; t < PLACE.tries && pool.length; t++) {
      const o = pool.splice(Math.floor(r01() ** 2 * Math.min(k, pool.length)), 1)[0];
      const old = cells[o.i];
      cells[o.i] = code(old, o);
      if (!greedyCheck || !greedyFires(o.i)) return o;
      cells[o.i] = old; refused++;
    }
    return null;
  };

  // ---- row breakers ----
  for (let k = 0; k < (want.breaker ?? 0); k++) {
    const P = PLACE.breaker, N = countBubbles(L, cells), dep = depths(L, cells), dom = domMap(), allId = allGroups(L, cells).id, opts = [];
    for (let r = P.minRow; r < nrows; r++) {
      const row = [];
      for (let c = 0; c < L.rowW(r); c++) if (cells[r * L.W + c]) row.push(r * L.W + c);
      if (row.length < Math.min(P.minFill, L.rowW(r) * 0.7)) continue;
      if (placed.some((p) => p.kind === 'breaker' && Math.abs(rowOf(L, p.cell) - r) < P.apart)) continue;
      const f = fallAfter(L, cells, new Set(row));
      const share = (f.n + row.length) / N;
      if (share > P.cap) continue;
      const kinds = new Set(row.map((x) => allId[x])).size; // colour groups the row crosses
      for (const i of row) {
        if (!coloured(cells[i], i)) continue;
        const d = dep[i], g = groupAt(L, cells, i).length;
        const cellScore = P.depthWeight[Math.min(3, Math.max(0, d))] * (g >= 2 ? 1 : 0.4) * (dom(i) >= 0.5 * f.n ? 0.25 : 1);
        opts.push({ i, score: (f.n / row.length + 1.5 * share) * cellScore * (1 + 0.1 * kinds) });
      }
    }
    if (!opts.length) break;
    opts.sort((a, b) => b.score - a.score);
    const o = choose(opts, 3, (v) => ROW + v);
    if (!o) break;
    placed.push({ kind: 'breaker', cell: o.i });
  }

  // ---- stones: shields, then weights ----
  let stonesLeft = want.stone ?? 0;
  if (stonesLeft) {
    const dep = depths(L, cells);
    const keys = allGroups(L, cells).groups.filter((g) => g.cells.length >= 3)
      .map((g) => ({ g, f: fallAfter(L, cells, new Set(g.cells)).cells.length })).filter((x) => x.f >= PLACE.stone.minFall)
      .sort((a, b) => b.f - a.f);
    for (const { g } of keys) {
      if (stonesLeft <= 0) break;
      const face = g.cells.filter((x) => dep[x] === 0 && rowOf(L, x) >= 1 && !held.has(x)).sort((a, b) => b - a);
      if (!face.length) continue;
      const i = face[0];
      if (!farFrom(i, 'stone', PLACE.stone.apart)) continue;
      cells[i] = STONE; placed.push({ kind: 'stone', cell: i }); stonesLeft--;
    }
    const owners = new Map(); // cell -> the biggest fall of a group of 2+ that drops it
    for (const g of allGroups(L, cells).groups) {
      if (g.cells.length < 2) continue;
      const f = fallAfter(L, cells, new Set(g.cells));
      if (f.cells.length < PLACE.stone.minFall) continue;
      for (const i of f.cells) if ((owners.get(i) ?? 0) < f.cells.length) owners.set(i, f.cells.length);
    }
    for (; stonesLeft > 0; stonesLeft--) {
      const dep2 = depths(L, cells), opts = [];
      for (const [i, m] of owners) {
        if (!coloured(cells[i], i) || rowOf(L, i) < 2 || !farFrom(i, 'stone', PLACE.stone.apart)) continue;
        opts.push({ i, score: Math.min(m, 25) * (dep2[i] >= 1 ? 1 : 0.6) + r01() * 3 });
      }
      if (!opts.length) break;
      opts.sort((a, b) => b.score - a.score);
      const o = opts[Math.floor(r01() ** 2 * Math.min(5, opts.length))];
      cells[o.i] = STONE; placed.push({ kind: 'stone', cell: o.i }); owners.delete(o.i);
    }
  }

  // ---- blasts ----
  for (let k = 0; k < (want.blast ?? 0); k++) {
    const P = PLACE.blast, dep = depths(L, cells), N = countBubbles(L, cells), dom = domMap(), opts = [];
    // next to a blast already placed: the chain's rings together are what it clears
    const mine = placed.filter((p) => p.kind === 'blast').map((p) => p.cell);
    if (mine.length && r01() < P.cluster) {
      for (const b of mine) for (let q = 0; q < 6; q++) {
        const i = L.nb[b * 6 + q];
        if (i < L.W || !coloured(cells[i], i) || dep[i] < P.depth[0] || dep[i] > P.depth[1] || opts.some((o) => o.i === i)) continue;
        const all = new Set(ring(L, cells, i));
        for (const m of mine) for (const x of ring(L, cells, m)) all.add(x);
        const v = clearValue(L, cells, all);
        if (v.total > N * P.cap) continue;
        opts.push({ i, score: v.fall + 0.3 * v.pop + (dep[i] === 1 ? 1 : 0) });
      }
      if (opts.length) {
        opts.sort((a, b) => b.score - a.score);
        const o = choose(opts, 3, () => BLAST);
        if (o) { placed.push({ kind: 'blast', cell: o.i }); continue; }
        opts.length = 0;
      }
    }
    for (let i = L.W; i < L.N; i++) {
      if (!coloured(cells[i], i) || dep[i] < P.depth[0] || dep[i] > P.depth[1] || !farFrom(i, 'blast', P.apart)) continue;
      let trig = false; // a neighbour group of 2+ that reaches the frontier: popping it sets the blast off
      for (let q = 0; q < 6 && !trig; q++) {
        const j = L.nb[i * 6 + q];
        if (j < 0 || !coloured(cells[j])) continue;
        const g = groupAt(L, cells, j, i);
        if (g.length >= 2 && g.some((x) => dep[x] === 0)) trig = true;
      }
      const v = clearValue(L, cells, ring(L, cells, i));
      if (v.total > N * P.cap || v.fall < P.minFall) continue;
      opts.push({ i, score: (v.fall + 0.3 * v.pop + (trig ? 3 : 0) + (dep[i] === 1 ? 1 : 0)) * (dom(i) >= v.fall ? 0.25 : 1) });
    }
    if (!opts.length) break;
    opts.sort((a, b) => b.score - a.score);
    const o = choose(opts, 4, () => BLAST);
    if (!o) break;
    placed.push({ kind: 'blast', cell: o.i });
  }

  // ---- rainbows ----
  for (let k = 0; k < (want.wild ?? 0); k++) {
    const P = PLACE.wild, dep = depths(L, cells), N = countBubbles(L, cells), dom = domMap(), opts = [];
    for (let i = L.W; i < L.N; i++) {
      if (!coloured(cells[i], i) || dep[i] < 0 || dep[i] > P.maxDepth || !farFrom(i, 'wild', P.apart)) continue;
      const byColour = new Map();
      for (let q = 0; q < 6; q++) {
        const j = L.nb[i * 6 + q];
        if (j < 0 || !coloured(cells[j])) continue;
        const g = groupAt(L, cells, j, i), c = colorOf(cells[j]);
        if (g.length >= 2 && (!byColour.has(c) || byColour.get(c).length < g.length)) byColour.set(c, g);
      }
      if (byColour.size < 2) continue;
      const union = new Set([i]);
      for (const g of byColour.values()) for (const x of g) union.add(x);
      const v = clearValue(L, cells, union);
      if (v.total > N * P.cap[tier - 1] || v.fall < P.minFall) continue;
      const sizes = [...byColour.values()].map((g) => g.length).sort((a, b) => b - a);
      opts.push({ i, score: (v.fall + 0.5 * v.pop + 4 * (byColour.size - 2) + 3 * (sizes[1] / sizes[0])) * (dom(i) >= 0.7 * v.total ? 0.3 : 1) });
    }
    if (!opts.length) break;
    opts.sort((a, b) => b.score - a.score);
    const o = choose(opts, 4, () => WILD);
    if (!o) break;
    placed.push({ kind: 'wild', cell: o.i });
  }

  // ---- clouds: in a mass that falls when a cheap group pops, next to that group: the cloud then holds the mass ----
  for (let k = 0; k < (want.cloud ?? 0); k++) {
    const P = PLACE.cloud, dep = depths(L, cells), N = countBubbles(L, cells), opts = [];
    for (const g of allGroups(L, cells).groups) {
      if (g.cells.length < 2) continue;
      const gs = new Set(g.cells), f = fallAfter(L, cells, gs);
      if (f.n < P.minFall || f.n > N * P.cap) continue;
      for (const i of f.cells) {
        if (!coloured(cells[i], i) || rowOf(L, i) < P.minRow || dep[i] > P.maxDepth || !farFrom(i, 'cloud', P.apart)) continue;
        let link = false;
        for (let q = 0; q < 6 && !link; q++) link = gs.has(L.nb[i * 6 + q]);
        if (link) opts.push({ i, score: f.n + r01() * 2 });
      }
    }
    if (!opts.length) break;
    opts.sort((a, b) => b.score - a.score);
    const o = choose(opts, 4, () => CLOUD);
    if (!o) break;
    placed.push({ kind: 'cloud', cell: o.i });
  }

  // ---- turning breakers: where one of their lines cuts bubbles loose ----
  for (let k = 0; k < (want.turn ?? 0); k++) {
    const P = PLACE.turn, dep = depths(L, cells), N = countBubbles(L, cells), opts = [];
    for (let i = L.W; i < L.N; i++) {
      if (!coloured(cells[i], i) || dep[i] < P.depth[0] || dep[i] > P.depth[1] || !farFrom(i, 'turn', P.apart)) continue;
      let best = 0;
      for (let d = 0; d < 3; d++) {
        const v = clearValue(L, cells, new Set(E.lineCells(L, i, d).filter((j) => cells[j])));
        if (v.total <= N * P.cap && v.fall >= P.minFall) best = Math.max(best, v.fall + 0.3 * v.pop);
      }
      if (best) opts.push({ i, score: best });
    }
    if (!opts.length) break;
    opts.sort((a, b) => b.score - a.score);
    const d0 = Math.floor(r01() * 3);
    const o = choose(opts, 4, () => TURN + d0);
    if (!o) break;
    placed.push({ kind: 'turn', cell: o.i });
  }

  // ---- countdowns: near the surface, so a shot can land beside one in time; best where popping it cuts bubbles loose
  for (let k = 0; k < (want.countdown ?? 0); k++) {
    const P = PLACE.countdown, dep = depths(L, cells), opts = [];
    for (let i = L.W; i < L.N; i++) {
      if (!coloured(cells[i], i) || dep[i] < P.depth[0] || dep[i] > P.depth[1] || !farFrom(i, 'countdown', P.apart)) continue;
      opts.push({ i, score: Math.min(clearValue(L, cells, new Set([i])).fall, 6) + r01() * 3 });
    }
    if (!opts.length) break;
    opts.sort((a, b) => b.score - a.score);
    const [lo, hi] = COUNTDOWN[tier - 1], n = lo + Math.floor(r01() * (hi - lo + 1));
    const o = choose(opts, 6, () => E.countdown(n));
    if (!o) break;
    placed.push({ kind: 'countdown', cell: o.i });
  }

  // ---- chameleons: between a group of their colour and one of another ----
  for (let k = 0; k < (want.chameleon ?? 0); k++) {
    const P = PLACE.chameleon, dep = depths(L, cells), opts = [];
    for (let i = L.W; i < L.N; i++) {
      if (!coloured(cells[i], i) || dep[i] < 0 || dep[i] > P.maxDepth || !farFrom(i, 'chameleon', P.apart)) continue;
      const own = colorOf(cells[i]);
      let other = 0, size = 0;
      for (let q = 0; q < 6; q++) {
        const j = L.nb[i * 6 + q], c = j >= 0 ? colorOf(cells[j]) : 0;
        if (!c || c === own || !coloured(cells[j])) continue;
        const g = groupAt(L, cells, j, i).length;
        if (g >= 2 && g > size) { size = g; other = c; }
      }
      if (other && groupAt(L, cells, i).length >= 2) opts.push({ i, other, score: size + r01() * 3 });
    }
    if (!opts.length) break;
    opts.sort((a, b) => b.score - a.score);
    // the colour it shows first is drawn: its own (the other comes after one shot) or the other
    const flip = r01() < 0.5;
    const o = choose(opts, 4, (v, x) => (flip ? E.chameleon(x.other, colorOf(v)) : E.chameleon(colorOf(v), x.other)));
    if (!o) break;
    placed.push({ kind: 'chameleon', cell: o.i });
  }

  // ---- ice: a frozen cluster beside a group that reaches the frontier ----
  for (let k = 0; k < (want.ice ?? 0); k++) {
    const P = PLACE.ice, dep = depths(L, cells), opts = [];
    for (let i = L.W; i < L.N; i++) {
      if (!coloured(cells[i], i) || dep[i] < P.depth[0] || dep[i] > P.depth[1] || !farFrom(i, 'ice', P.apart)) continue;
      const own = colorOf(cells[i]);
      let melt = false;
      for (let q = 0; q < 6 && !melt; q++) {
        const j = L.nb[i * 6 + q], c = j >= 0 ? colorOf(cells[j]) : 0;
        if (!c || c === own) continue;
        const g = groupAt(L, cells, j, i);
        melt = g.length >= 2 && g.some((x) => dep[x] === 0);
      }
      if (melt) opts.push({ i, score: Math.min(groupAt(L, cells, i).length, 8) + r01() * 3 });
    }
    if (!opts.length) break;
    opts.sort((a, b) => b.score - a.score);
    const o = choose(opts, 5, (v) => E.ICE + colorOf(v));
    if (!o) break;
    placed.push({ kind: 'ice', cell: o.i });
    // the cluster: a neighbour or two of the same colour freeze with it
    const size = P.size[0] + Math.floor(r01() * (P.size[1] - P.size[0] + 1)), c = cells[o.i] - E.ICE;
    for (let n = 1, q = 0; n < size && q < 6; q++) {
      const j = L.nb[o.i * 6 + q];
      if (j >= L.W && cells[j] === c && !held.has(j)) { cells[j] = E.ICE + c; n++; }
    }
  }

  // ---- clear bubbles: beside groups of two colours that the player can pop next to them ----
  for (let k = 0; k < (want.clear ?? 0); k++) {
    const P = PLACE.clear, dep = depths(L, cells), opts = [];
    for (let i = L.W; i < L.N; i++) {
      if (!coloured(cells[i], i) || dep[i] < P.depth[0] || dep[i] > P.depth[1] || !farFrom(i, 'clear', P.apart)) continue;
      const near = new Set();
      for (let q = 0; q < 6; q++) {
        const j = L.nb[i * 6 + q], c = j >= 0 ? colorOf(cells[j]) : 0;
        if (c && groupAt(L, cells, j, i).length >= 2) near.add(c);
      }
      if (near.size >= 2) opts.push({ i, score: near.size + Math.min(clearValue(L, cells, new Set([i])).fall, 5) * 0.4 + r01() * 2 });
    }
    if (!opts.length) break;
    opts.sort((a, b) => b.score - a.score);
    const o = choose(opts, 5, () => E.CLEAR);
    if (!o) break;
    placed.push({ kind: 'clear', cell: o.i });
  }

  // ---- paint: in a group that pops, with bubbles of other colours around it to colour ----
  for (let k = 0; k < (want.paint ?? 0); k++) {
    const P = PLACE.paint, dep = depths(L, cells), opts = [];
    for (let i = L.W; i < L.N; i++) {
      if (!coloured(cells[i], i) || dep[i] < P.depth[0] || dep[i] > P.depth[1] || !farFrom(i, 'paint', P.apart)) continue;
      const own = colorOf(cells[i]), g = new Set(groupAt(L, cells, i));
      if (g.size < 2) continue;
      let others = 0, joins = 0;
      for (let q = 0; q < 6; q++) {
        const j = L.nb[i * 6 + q];
        if (j < 0 || g.has(j) || !(cells[j] >= 1 && cells[j] <= COLORS) || cells[j] === own) continue;
        others++;
        // a painted neighbour that touches more of the paint's colour (outside its group) makes a new group
        for (let m = 0; m < 6; m++) { const n = L.nb[j * 6 + m]; if (n >= 0 && n !== i && !g.has(n) && colorOf(cells[n]) === own) { joins++; break; } }
      }
      if (others >= P.minOthers) opts.push({ i, score: others + 1.5 * joins + r01() * 2 });
    }
    if (!opts.length) break;
    opts.sort((a, b) => b.score - a.score);
    const o = choose(opts, 4, (v) => E.PAINT + colorOf(v));
    if (!o) break;
    placed.push({ kind: 'paint', cell: o.i });
  }

  // ---- keys and locks: locks pin a mass a cheap group cuts loose; the key, of their colour, near the surface ----
  for (let k = 0; k < (want.key ?? 0); k++) {
    const P = PLACE.key, dep = depths(L, cells), N = countBubbles(L, cells), spots = [];
    for (const g of allGroups(L, cells).groups) {
      if (g.cells.length < 2) continue;
      const gs = new Set(g.cells), f = fallAfter(L, cells, gs);
      if (f.n < P.minFall || f.n > N * P.cap) continue;
      for (const i of f.cells) {
        if (!coloured(cells[i], i) || rowOf(L, i) < 1 || dep[i] > P.maxDepth || !farFrom(i, 'lock', 3)) continue;
        let link = false;
        for (let q = 0; q < 6 && !link; q++) link = gs.has(L.nb[i * 6 + q]);
        if (link) spots.push({ i, score: f.n + r01() * 2 });
      }
    }
    if (!spots.length) break;
    spots.sort((a, b) => b.score - a.score);
    const used = new Set(placed.filter((p) => p.kind === 'key').map((p) => colorOf(cells[p.cell])));
    const free = [1, 2, 3, 4, 5, 6].filter((c) => !used.has(c) && [...Array(L.N).keys()].some((x) => colorOf(cells[x]) === c));
    if (!free.length) break;
    const c = free[Math.floor(r01() * free.length)];
    const n = P.locks[0] + Math.floor(r01() * (P.locks[1] - P.locks[0] + 1)), locks = [];
    for (const sp of spots) {
      if (locks.length >= n) break;
      if (locks.some((l) => dist(l, sp.i) < 3)) continue;
      locks.push(sp.i);
    }
    const top = Math.min(...locks.map((x) => rowOf(L, x))), bottom = Math.max(...locks.map((x) => rowOf(L, x)));
    const keyOpts = [];
    for (let i = L.W; i < L.N; i++) {
      if (colorOf(cells[i]) !== c || !coloured(cells[i], i) || dep[i] < 0 || dep[i] > 1 || locks.includes(i)) continue;
      if (rowOf(L, i) < bottom - P.range || rowOf(L, i) > top + P.range || groupAt(L, cells, i).length < 2) continue;
      if (locks.some((l) => dist(l, i) < 2)) continue;
      keyOpts.push({ i, score: groupAt(L, cells, i).length + r01() * 3 });
    }
    if (!keyOpts.length) break;
    keyOpts.sort((a, b) => b.score - a.score);
    const o = choose(keyOpts, 4, () => E.KEY + c);
    if (!o) break;
    for (const l of locks) { cells[l] = E.LOCK + c; placed.push({ kind: 'lock', cell: l }); }
    placed.push({ kind: 'key', cell: o.i });
  }

  // ---- fireflies: high up, inside the level ----
  for (let k = 0; k < (want.firefly ?? 0); k++) {
    const P = PLACE.firefly, dep = depths(L, cells), last = Math.max(2, Math.floor(nrows * P.share)), opts = [];
    for (let i = 0; i < L.N; i++) {
      if (rowOf(L, i) > last || !coloured(cells[i], i) || dep[i] < P.minDepth || !farFrom(i, 'firefly', P.apart)) continue;
      opts.push({ i, score: dep[i] + (last - rowOf(L, i)) * 0.2 + r01() * 3 });
    }
    if (!opts.length) break;
    opts.sort((a, b) => b.score - a.score);
    const o = choose(opts, 6, (v) => E.FLY + colorOf(v));
    if (!o) break;
    placed.push({ kind: 'firefly', cell: o.i });
  }

  // ---- big bomb: one random coloured cell of the bottom rows ----
  if (want.bomb) {
    const low = E.lowestRow(L, cells), spots = [];
    for (let r = Math.max(1, low - PLACE.bomb.bottomRows + 1); r <= low; r++) {
      for (let c = 0; c < L.rowW(r); c++) if (coloured(cells[r * L.W + c], r * L.W + c)) spots.push(r * L.W + c);
    }
    if (spots.length) { const i = spots[Math.floor(r01() * spots.length)]; cells[i] = BOMB; placed.push({ kind: 'bomb', cell: i }); }
  }
  return { rows: toRows(L, cells, nrows), placed, refused };
}

/** Which special a cell value is ('breaker', 'blast', 'wild', 'bomb', 'stone', ...), or null. */
export const kindOf = (v) => (isBreaker(v) ? 'breaker' : v === BLAST ? 'blast' : v === WILD ? 'wild' : v === BOMB ? 'bomb' : v === STONE ? 'stone'
  : v === CLOUD ? 'cloud' : isTurn(v) ? 'turn' : isCount(v) ? 'countdown' : isCham(v) ? 'chameleon' : E.isIce(v) ? 'ice' : v === E.CLEAR ? 'clear'
  : E.isPaint(v) ? 'paint' : E.isKey(v) || E.isLock(v) ? 'key' : E.isFly(v) ? 'firefly' : null);

/** What one shot set off: counts per kind; stones count when one falls. */
export function triggers(r) {
  const t = { blast: r.blasts.length, breaker: 0, wild: 0, bomb: r.bombs.length, stone: 0, pegs: r.path?.some((p) => p.peg) ? 1 : 0,
    cloud: 0, turn: r.lines?.length ?? 0, countdown: 0, chameleon: 0, ice: r.melted?.length ?? 0, clear: r.tinted?.length ?? 0,
    paint: 0, key: r.keys?.length ?? 0, firefly: r.freed?.length ?? 0, powers: r.charged ?? 0 };
  for (const i of r.popped) {
    const v = r.before[i];
    if (isBreaker(v)) t.breaker++;
    if (v === WILD && r.combos.length) t.wild++;
    if (v === CLOUD) t.cloud++;
    if (isCount(v)) t.countdown++;
    if (isCham(v)) t.chameleon++;
    if (E.isPaint(v)) t.paint++;
  }
  for (const i of r.dropped) if (isCount(r.before[i])) t.countdown++; // dropped in time counts too
  for (const i of r.dropped) if (r.before[i] === STONE) t.stone++; // ceiling stones never fall
  return t;
}

/**
 * Replays `solution` on `def`: the cells of the specials it set off (a Set; the bomb as 'bomb') and per shot what it
 * set off, its points, pops and drops.
 */
export function replay(def, solution) {
  const L = E.loadLevel({ ...def, shots: 200 });
  let st = E.initialState(L);
  const fired = new Set(), shots = [];
  for (const m of solution) {
    if (m.swap) st = E.swapped(st);
    const r = E.shoot(L, st, m.deg);
    if (!r) break;
    for (const i of r.blasts) fired.add(i);
    for (const i of r.popped) if (isBreaker(r.before[i]) || (r.before[i] === WILD && r.combos.length)) fired.add(i);
    for (const [i] of r.lines ?? []) fired.add(i);
    if (r.bombs.length) fired.add('bomb');
    shots.push({ t: triggers(r), points: r.score.total, popped: r.popped.length, dropped: r.dropped.length });
    st = r.state;
  }
  return { fired, shots, won: st.left === 0, L };
}

/** The rows with every special the solution did not set off turned back into a colour (a neighbour's). Stones stay. */
export function pruneUnused(rows, fired, cols = E.COLS) {
  const g = rows.map((r) => [...r]);
  let n = 0;
  const nb = (r, c) => { const o = r & 1; return [[r, c - 1], [r, c + 1], [r - 1, c - 1 + o], [r - 1, c + o], [r + 1, c - 1 + o], [r + 1, c + o]]; };
  g.forEach((row, r) => row.forEach((ch, c) => {
    const i = r * cols + c;
    if (/[a-f]/.test(ch) && !fired.has(i)) { row[c] = String(ch.charCodeAt(0) - 96); n++; }
    else if (/[BWXHRL]/.test(ch) && !(ch === 'X' ? fired.has('bomb') : fired.has(i))) {
      const near = nb(r, c).map(([a, b]) => g[a]?.[b]).filter((x) => x && /[1-6]/.test(x));
      const count = new Map();
      for (const x of near) count.set(x, (count.get(x) ?? 0) + 1);
      row[c] = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '1';
      n++;
    }
  }));
  return { rows: g.map((r) => r.join('')), n };
}

/**
 * The special test of a feature level: the solution sets the chapter's special off, a shot that does so drops
 * bubbles (bombs: only used; pegs: 2+ shots bounce; stones: a stone below the ceiling falls), and from tier 2 the
 * greedy player's first shot does not set it off. Also the share of the solution's points from those shots.
 * Returns { pass, why, fired, share, firstIdx, greedyFirst }.
 */
export function specialTest(def, solution, feature, tier) {
  const { shots, L } = replay(def, solution);
  const total = shots.reduce((a, x) => a + x.points, 0) || 1;
  const mine = shots.filter((x) => x.t[feature] > 0);
  const share = mine.reduce((a, x) => a + x.points, 0) / total;
  const firstIdx = shots.findIndex((x) => x.t[feature] > 0);
  const st0 = E.initialState(L);
  const g = greedyFirst(L, st0);
  let gFirst = false;
  if (g) {
    const t = triggers({ ...g.result, path: null });
    // stones: only when greedy's first shot drops every stone below the ceiling (they then did nothing)
    if (feature === 'stone') { let n = 0; for (let i = L.W; i < L.N; i++) if (st0.cells[i] === STONE) n++; gFirst = n > 0 && t.stone >= n; }
    else gFirst = t[feature] > 0;
  }
  const why = [];
  if (feature === 'pegs') { if (mine.length < PLACE.pegs.minShots[tier - 1]) why.push('unused'); }
  else if (!mine.length) why.push('unused');
  else if (['blast', 'breaker', 'wild', 'cloud', 'turn'].includes(feature) && !mine.some((x) => x.dropped > 0)) why.push('no drop');
  if (tier >= PLACE.greedyCheckFrom && gFirst && !['bomb', 'pegs', 'powers'].includes(feature)) why.push('greedy first');
  return { pass: !why.length, why, fired: mine.length, share, firstIdx, greedyFirst: gFirst };
}

/**
 * Pegs with a purpose: of PLACE.pegs.layouts layouts (fixtures() with seeds of their own), the one where most of the
 * first position's best shots (the top PLACE.pegs.top by pops + 2 x drops) bounce off a peg. Returns def.pegs.
 */
export function placePegs(def, n, fixtures) {
  let best = null, bs = -1;
  for (let k = 0; k < PLACE.pegs.layouts; k++) {
    const pegs = fixtures({ seed: (def.seed + k * 7919) >>> 0, features: { pegs: n } }).pegs;
    if (PLACE.pegs.layouts === 1) return pegs;
    const L = E.loadLevel({ ...def, pegs, shots: 60 }), st = E.initialState(L);
    const ms = moves(L, st).filter((m) => !m.swap).map((m) => ({ m, g: m.result.popped.length + 2 * m.result.dropped.length })).filter((x) => x.g > 0);
    ms.sort((a, b) => b.g - a.g);
    const top = ms.slice(0, PLACE.pegs.top);
    const sc = top.length ? top.filter((x) => E.trace(L, st, x.m.deg).path.some((p) => p.peg)).length / top.length : 0;
    if (sc > bs) { bs = sc; best = pegs; }
  }
  return best;
}
