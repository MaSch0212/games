// Bubbles: the special-placement pass and the special test. Plain JS, deterministic from the seed.
//
// Runs after the structure pass and before the solve: every special replaces a coloured bubble (the shape stays) on a
// spot with a reason to be there (round 2, docs/bubbles-generator.md "special bubbles"):
//   breaker  row 2 or lower, a row of at least 4 bubbles (round 2: 5; composed shapes have fewer full rows) whose row and what falls with it clear at most 55 % of the
//            board; scored by what falls per bubble of the row (a waist), a cell 1-2 deep in a group of two or more
//   blast    0 to 3 deep, its ring cuts at least 2 bubbles loose (1 when no spot does) and clears at most 60 %,
//            best next to a group that reaches the frontier; after the first, a blast goes next to the last chain while
//            it has fewer than `chain` (chance `cluster`), so one shot sets off a chain (more fun to watch): a chain's
//            rings together clear at most `cap`, every blast's at most `total`; a full chain starts another one
//   wild     at most 1 deep, touching groups of 2+ of at least two colours, the combo clearing at most 55 % (40 % from
//            tier 3) and cutting at least 2 bubbles loose (else its shot only pops: 45 % of tier-1 rainbows failed; one
//            when no spot cuts 2)
//   stone    shields first (on the open face of the group that drops the most), then weights (inside a pocket that
//            falls with one poppable group)
//   bomb     one random coloured cell of the bottom two rows (a look-ahead bought nothing in round 2)
//   pegs     placePegs(): of 8 layouts the one where most of the first position's best shots bounce off a peg
//   cloud    in the mass a cheap group (2+) cuts loose, next to that group, at most 2 deep: once the group pops the
//            cloud holds the mass (at least `minFall`, at most `cap` of the board) until a shot lands next to it
//            (`relaxed` when no spot fits); never beside a cloud, lock or countdown
//   turn     like a blast (0 to 2 deep), scored by the best of its three lines (the player can wait for it); its
//            starting line is drawn from the seed
//   countdown  colourless, 0 to 2 deep (a shot can land beside it in time), best where popping it cuts bubbles loose;
//            its number from COUNTDOWN by tier
//   chameleon  at most 1 deep, its own colour and another touching it in groups of two or more: it swaps between them
//   ice      counted in cells: clusters of 1 to 3 (heavy 2 to 4) of one colour, 1 to 3 deep (heavy 0 to 4), beside
//            a group of 2+ of another colour that reaches the frontier (heavy: or any group of 2+): popping that group
//            melts it; best where the frozen group is big (the reward). Clusters never touch (each wants its own pop)
//   clear    counted in cells: panes of 1 or 2, 0 to 2 deep, beside groups of 2+ of two colours or more (the player
//            picks which colour it takes by popping one of them); panes never touch
//   paint    a bucket 0 to 1 deep (a shot can land beside it), with 3+ colours among the bubbles its splash reaches
//            and 4+ of them not of the main colour: the splash makes them one group
//   key      locks first, like clouds (in a mass a cheap group cuts loose, next to it, at most 2 deep): pinned, they
//            hold the mass; then the key, of their colour, at most 1 deep in a group of 2+, within KEY_RANGE rows
//   firefly  in the upper 60 % of the level, 1 deep or more, apart (the goal: free them all; generator.js sets it)
// A level has up to three kinds (features.js PROFILE says how many of each, wantList draws them): they are placed in
// the level's order, the main one first, and PLACE's noTouch rules keep kinds that spoil each other apart.
// From tier 2 on a spot is refused when the greedy player's first shot would set it off (pop it, set it off, melt or
// tint it). After the solve, pruneUnused() turns every special the solution never set off back into a colour (ice
// never melted and glass never tinted too); solve once more (that solve is the authority) and drop the level when a
// special of its list is gone, or fewer of the main one are left than PROFILE's `keep` (specialTest(), usage()).
import * as E from './engine.js';
import { moves } from './solver.js';
import { allGroups, bombSet, clearValue, countBubbles, depths, fallAfter, groupAt, ring, rowOf } from './mass.js';
import { COUNTDOWN } from './features.js';

const { STONE, BLAST, WILD, BOMB, ROW, COLORS, CLOUD, TURN, colorOf, cellChar, isBreaker, isTurn, isCount, isCham } = E;

/** Placement rules per special (see the head of the file). */
// The rules between specials (noTouch: never beside a placed special of these kinds; apart: the least distance, in
// bubbles, between two of the same kind, centre to centre; 1 is touching, so apart 2 or more keeps them from touching).
// How many of each a level asks for is features.js PROFILE.
export const PLACE = {
  breaker: { minRow: 2, minFill: 4, cap: 0.55, apart: 3, depthWeight: [0.35, 1, 1, 0.6] }, // by depth 0, 1, 2, 3+
  // chains of up to `chain` (heavy: `heavyChain`, so a heavy level has several); a chain's rings clear at most `cap`,
  // every blast's rings together at most `total`; the first blast of a later chain needs only `minFallMore` to fall
  // a heavy level's chains start `heavyApart` from every blast placed when they can (several chains to choose between)
  blast: { depth: [0, 3], minFall: 2, minFallMore: 1, cap: 0.6, total: 0.75, apart: 3, heavyApart: 5, cluster: 0.8, chain: 4, heavyChain: 4 },
  wild: { maxDepth: 1, cap: [0.55, 0.55, 0.4, 0.4, 0.4], apart: 3, minFall: 2 }, // the combo must cut 2+ loose
  pegs: { layouts: 8, top: 8, minShots: [1, 1, 2, 2, 2] }, // layouts tried (best kept); the test's bounce shots per tier
  stone: { apart: 2.5, heavyApart: 1.9, minFall: 4 }, // heavy: two stones may sit one cell apart, not side by side
  bomb: { bottomRows: 2 },
  // clouds hold like the ceiling and never fall: two side by side, or a cloud beside a lock, would hold each other; a
  // cloud beside a blast is blown up before it holds anything, beside a key it holds the key's mass twice
  cloud: { minRow: 1, maxDepth: 2, minFall: 2, cap: 0.5, apart: 3, noTouch: ['cloud', 'lock', 'countdown', 'blast', 'key'], relaxed: { maxDepth: 3, minFall: 1, cap: 0.6 } },
  turn: { depth: [0, 2], minFall: 2, cap: 0.6, apart: 3, noTouch: ['turn', 'breaker'] },
  // a countdown at 0 turns its neighbours to stone: never beside another countdown or a cloud
  countdown: { depth: [0, 2], apart: 3, noTouch: ['countdown', 'cloud'] },
  chameleon: { maxDepth: 1, apart: 3, noTouch: ['chameleon'] },
  // clusters of `size` cells (heavy: `heavySize`), never touching another cluster, `apart` between cluster seeds
  ice: { depth: [1, 3], heavyDepth: [0, 4], size: [1, 3], heavySize: [2, 4], apart: 3, heavyApart: 2.5 },
  // panes of `pane` cells (heavy: `heavyPane`), never touching another pane
  clear: { depth: [0, 2], heavyDepth: [0, 3], pane: [1, 2], heavyPane: [1, 2], apart: 3, heavyApart: 2.5 },
  // splashes (radius PAINT_R = 2) never overlap
  paint: { depth: [0, 1], apart: 5, minOthers: 4, minColors: 3, noTouch: ['paint'] },
  key: { locks: [1, 2], sideLocks: [1, 1], maxDepth: 2, minFall: 3, cap: 0.5, range: 9, relaxed: { maxDepth: 3, minFall: 2, cap: 0.6 } },
  lock: { noTouch: ['cloud', 'lock'] },
  firefly: { share: 0.6, minDepth: 1, apart: 2 },
  greedyCheckFrom: 2, // tier from which a spot the greedy first shot sets off is refused
  tries: 12, // spots tried per special before giving up on it
  // specials of different kinds: a spot closer than `spread` (in cells) to one of another kind scores `spreadFactor`
  // of its score (a preference, not a rule: crowded combos still find spots)
  spread: 2, spreadFactor: 0.35,
};


/** Two kinds may not sit side by side when either lists the other in PLACE noTouch (the rule holds both ways). */
export const mayNotTouch = (a, b) => !!(PLACE[a]?.noTouch?.includes(b) || PLACE[b]?.noTouch?.includes(a));
const kindSalt = (kind) => { let h = 0x811c9dc5; for (let i = 0; i < kind.length; i++) h = Math.imul(h ^ kind.charCodeAt(i), 0x01000193) >>> 0; return h; };
/** The kind of a cell value for the placement rules: as kindOf, but a lock is 'lock' (a key stays 'key'). */
const ruleKind = (v) => (v > COLORS ? (E.isLock(v) ? 'lock' : kindOf(v)) : null);

/** The most cells one patch of a kind may have, normal and heavy: an ice cluster, a glass pane, a blast chain (PLACE). */
export const MAX_PATCH = { ice: [PLACE.ice.size[1], PLACE.ice.heavySize[1]], clear: [PLACE.clear.pane[1], PLACE.clear.heavyPane[1]],
  blast: [PLACE.blast.chain, PLACE.blast.heavyChain] };

/** The patches (connected cells) of each kind on `cells`: { [kind]: [[cells], ...] }. */
function patches(L, cells) {
  const seen = new Uint8Array(L.N), out = {};
  for (let i = 0; i < L.N; i++) {
    const k = ruleKind(cells[i]);
    if (!k || seen[i]) continue;
    const g = [i];
    seen[i] = 1;
    for (let q = 0; q < g.length; q++) for (let m = 0; m < 6; m++) {
      const j = L.nb[g[q] * 6 + m];
      if (j >= 0 && !seen[j] && ruleKind(cells[j]) === k) { seen[j] = 1; g.push(j); }
    }
    (out[k] ??= []).push(g);
  }
  return out;
}

/**
 * The placement rules a level's rows break (none: []): two specials side by side that may not touch (noTouch), an ice
 * cluster, glass pane or blast chain bigger than MAX_PATCH (the heavy size for a kind `style` marks heavy).
 * generator.js rejects a candidate that breaks one ('rule').
 * @param {string[]} rows
 * @param {number} [cols]
 * @param {Record<string, string>} [style]
 */
export function ruleBreaks(rows, cols = E.COLS, style = {}) {
  const L = E.loadLevel({ cols, rows, seed: 1 }), cells = E.initialState(L).cells, out = [];
  for (let i = 0; i < L.N; i++) {
    const a = ruleKind(cells[i]);
    if (!a) continue;
    for (let q = 0; q < 6; q++) {
      const j = L.nb[i * 6 + q], b = j > i ? ruleKind(cells[j]) : null;
      if (b && mayNotTouch(a, b)) out.push(`${a} beside ${b}`);
    }
  }
  for (const [k, list] of Object.entries(patches(L, cells))) for (const g of list) if (MAX_PATCH[k] && g.length > MAX_PATCH[k][style[k] === 'heavy' ? 1 : 0]) out.push(`${k} patch of ${g.length}`);
  return out;
}

/**
 * The cells of `kind` to keep although the solution did not set them off, so that at least `keep` of the kind stay:
 * whole patches (a chain, a cluster, a pane) the solution never touched go, the smallest (lone blasts) first, while
 * enough are left. With pruneUnused(rows, fired + these, cols, [], [kind]) that is the prune of a heavy main special.
 * @param {string[]} rows
 * @param {Set<number | string>} fired
 * @param {string} kind
 * @param {number} keep
 * @param {number} [cols]
 */
export function keepPatches(rows, fired, kind, keep, cols = E.COLS) {
  const L = E.loadLevel({ cols, rows, seed: 1 }), cells = E.initialState(L).cells;
  const all = patches(L, cells)[kind] ?? [];
  // what stays: the cells the solution set off (the rest of a touched patch goes in the prune) and the idle patches
  const idle = all.filter((g) => !g.some((i) => fired.has(i))).sort((a, b) => a.length - b.length);
  let left = idle.reduce((a, g) => a + g.length, 0);
  for (const g of all) for (const i of g) if (fired.has(i)) left++;
  const out = new Set();
  for (const g of idle) {
    if (left - g.length >= keep) left -= g.length; // goes
    else for (const i of g) out.add(i);
  }
  return out;
}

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
 * Places specials on `rows` (row strings, specials-free apart from stones). `want`: { [kind]: count } (breaker, stone,
 * blast, wild, bomb, cloud, turn, countdown, chameleon, ice, clear, paint, key, firefly; ice and clear count cells,
 * key counts keys), placed in the order of its keys (the level's main special first; a bomb always last). `style`:
 * { [kind]: 'main' | 'heavy' | 'side' } (features.js wantList): heavy blasts make several chains, heavy ice and glass
 * bigger clusters, heavy stones sit closer; a side key gets one lock. Returns { rows, placed: [{ kind, cell }],
 * refused } (refused: spots the greedy check turned down).
 * `prefer`: kind -> a Set of cells (or null) where spots are tried first (hints(): where a solution's shots go).
 * Specials already on `rows` count for the spacing and adjacency rules.
 * @param {string[]} rows
 * @param {number} seed
 * @param {Record<string, number>} want
 * @param {{ tier?: number, cols?: number, keys?: number[][], style?: Record<string, string>,
 *   prefer?: ((kind: string) => Set<number> | null) | null }} [opts]
 */
export function placeSpecials(rows, seed, want, { tier = 3, cols = E.COLS, keys = [], style = {}, prefer = null } = {}) {
  let s = (seed ^ 0x51ed27a3) >>> 0; // reset per kind below: each kind draws from a stream of its own
  const r01 = () => { const [n, u] = E.rand(s); s = n; return u; };
  const L = E.loadLevel({ cols, rows, seed, shots: 60 });
  const st0 = E.initialState(L);
  const cells = st0.cells.slice();
  const nrows = rows.length;
  const held = new Set(keys.map(([r, c]) => r * L.W + c)); // designed keystones and anchors stay as they are
  const coloured = (v, i) => v >= 1 && v <= COLORS && !held.has(i);
  const placed = [];
  for (let i = 0; i < L.N; i++) { // what is there already (not returned)
    const v = cells[i], k = v > COLORS ? (E.isLock(v) ? 'lock' : kindOf(v)) : null;
    if (k) placed.push({ kind: k, cell: i, pre: true });
  }
  let refused = 0, preferred = null, current = '';
  const greedyCheck = tier >= PLACE.greedyCheckFrom;
  const dist = (a, b) => Math.hypot(E.cellX(L, a) - E.cellX(L, b), E.cellY(L, a) - E.cellY(L, b));
  const farFrom = (i, kind, d) => placed.every((p) => p.kind !== kind || dist(p.cell, i) >= d);
  // a special of `kind` may go on cell i: no neighbour is a placed special it must not touch (noTouch, both ways)
  const free = (i, kind) => {
    for (let q = 0; q < 6; q++) {
      const j = L.nb[i * 6 + q];
      if (j < 0) continue;
      for (const p of placed) if (p.cell === j && mayNotTouch(kind, p.kind)) return false;
    }
    return true;
  };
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
  // greedy's first shot sets off the special at i (pops it, sets it off, melts or tints it)
  const greedyFires = (i) => {
    const st = { ...st0, cells: cells.slice(), left: countBubbles(L, cells), top: E.viewTop(E.lowestRow(L, cells)) };
    const m = greedyFirst(L, st);
    if (!m) return false;
    const r = m.result;
    return r.popped.includes(i) || r.blasts.includes(i) || r.melted.includes(i) || r.tinted.includes(i);
  };
  // grown cells of a cluster or pane (`mine`, the first one checked already) that greedy's first shot would set off
  // go back to `plain`, the last grown first; returns how many went back
  const shrink = (mine, plain) => {
    let back = 0;
    while (greedyCheck && mine.length > 1 && mine.some((x) => greedyFires(x))) {
      const j = mine.pop();
      cells[j] = plain.get(j);
      placed.splice(placed.findIndex((p) => p.cell === j), 1);
      back++;
    }
    return back;
  };
  // options sorted best first; the u^2 draw favours the top `k`; with the greedy check the first spot greedy leaves
  // a special of another kind closer than PLACE.spread (a key and its locks are one)
  const crowded = (i) => placed.some((p) => p.kind !== current && !(current === 'key' && p.kind === 'lock') && dist(p.cell, i) < PLACE.spread);
  const choose = (opts, k, code) => {
    let pool = opts.slice();
    if (pool.some((o) => crowded(o.i))) { // the spread: crowded spots score less (or go last when there is no score)
      const sc = pool.every((o) => typeof o.score === 'number' && o.score > 0);
      pool = pool.map((o, n) => ({ o, s: sc ? o.score * (crowded(o.i) ? PLACE.spreadFactor : 1) : (crowded(o.i) ? -1 : 0) - n * 1e-6 }))
        .sort((a, b) => b.s - a.s).map((x) => x.o);
    }
    if (preferred) { // the hinted spots first, best first, then the rest
      const a = pool.filter((o) => preferred.has(o.i));
      if (a.length) pool = [...a, ...pool.filter((o) => !preferred.has(o.i))];
    }
    for (let t = 0; t < PLACE.tries && pool.length; t++) {
      const o = pool.splice(Math.floor(r01() ** 2 * Math.min(k, pool.length)), 1)[0];
      const old = cells[o.i];
      cells[o.i] = code(old, o);
      if (!greedyCheck || !greedyFires(o.i)) return o;
      cells[o.i] = old; refused++;
    }
    return null;
  };

  const PLACERS = {
    // ---- row breakers ----
    breaker(n) {
      for (let k = 0; k < n; k++) {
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
            if (!coloured(cells[i], i) || !free(i, 'breaker')) continue;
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
    },

    // ---- stones: shields, then weights (heavy: closer together) ----
    stone(n) {
      const P = PLACE.stone, apart = style.stone === 'heavy' ? P.heavyApart : P.apart;
      let stonesLeft = n;
      const dep = depths(L, cells);
      const big = allGroups(L, cells).groups.filter((g) => g.cells.length >= 3)
        .map((g) => ({ g, f: fallAfter(L, cells, new Set(g.cells)).cells.length })).filter((x) => x.f >= P.minFall)
        .sort((a, b) => b.f - a.f);
      for (const { g } of big) {
        if (stonesLeft <= 0) break;
        const face = g.cells.filter((x) => dep[x] === 0 && rowOf(L, x) >= 1 && coloured(cells[x], x)).sort((a, b) => b - a);
        if (!face.length) continue;
        const i = face[0];
        if (!farFrom(i, 'stone', apart)) continue;
        cells[i] = STONE; placed.push({ kind: 'stone', cell: i }); stonesLeft--;
      }
      const owners = new Map(); // cell -> the biggest fall of a group of 2+ that drops it
      for (const g of allGroups(L, cells).groups) {
        if (g.cells.length < 2) continue;
        const f = fallAfter(L, cells, new Set(g.cells));
        if (f.cells.length < P.minFall) continue;
        for (const i of f.cells) if ((owners.get(i) ?? 0) < f.cells.length) owners.set(i, f.cells.length);
      }
      for (; stonesLeft > 0; stonesLeft--) {
        const dep2 = depths(L, cells), opts = [];
        for (const [i, m] of owners) {
          if (!coloured(cells[i], i) || rowOf(L, i) < 2 || !farFrom(i, 'stone', apart)) continue;
          opts.push({ i, score: Math.min(m, 25) * (dep2[i] >= 1 ? 1 : 0.6) + r01() * 3 });
        }
        if (!opts.length) break;
        opts.sort((a, b) => b.score - a.score);
        const o = opts[Math.floor(r01() ** 2 * Math.min(5, opts.length))];
        cells[o.i] = STONE; placed.push({ kind: 'stone', cell: o.i }); owners.delete(o.i);
      }
    },

    // ---- blasts: in chains of up to PLACE.blast.chain (heavy: several chains) ----
    blast(n) {
      const P = PLACE.blast, maxChain = style.blast === 'heavy' ? P.heavyChain : P.chain;
      const chains = []; // the blasts of each chain, in order
      for (let k = 0; k < n; k++) {
        const dep = depths(L, cells), N = countBubbles(L, cells), dom = domMap(), opts = [];
        const all = placed.filter((p) => p.kind === 'blast').map((p) => p.cell);
        const allRings = new Set();
        for (const b of all) for (const x of ring(L, cells, b)) allRings.add(x);
        // next to the last chain while it has room: the chain's rings together are what it clears
        const chain = chains[chains.length - 1];
        if (chain && chain.length < maxChain && r01() < P.cluster) {
          for (const b of chain) for (let q = 0; q < 6; q++) {
            const i = L.nb[b * 6 + q];
            if (i < L.W || !coloured(cells[i], i) || dep[i] < P.depth[0] || dep[i] > P.depth[1] || opts.some((o) => o.i === i) || !free(i, 'blast')) continue;
            let joins = false; // beside a blast of another chain: the chains would merge
            for (let m = 0; m < 6 && !joins; m++) { const x = L.nb[i * 6 + m]; joins = x >= 0 && cells[x] === BLAST && !chain.includes(x); }
            if (joins) continue;
            const mine = new Set(ring(L, cells, i));
            for (const m of chain) for (const x of ring(L, cells, m)) mine.add(x);
            const v = clearValue(L, cells, mine);
            if (v.total > N * P.cap) continue;
            let more = 0; // the rings of every blast together stay under P.total
            for (const x of ring(L, cells, i)) if (!allRings.has(x)) more++;
            if (allRings.size + more > N * P.total) continue;
            opts.push({ i, score: v.fall + 0.3 * v.pop + (dep[i] === 1 ? 1 : 0) });
          }
          if (opts.length) {
            opts.sort((a, b) => b.score - a.score);
            const o = choose(opts, 3, () => BLAST);
            if (o) { placed.push({ kind: 'blast', cell: o.i }); chain.push(o.i); continue; }
            opts.length = 0;
          }
        }
        // a new chain: apart from every blast placed (when no spot cuts `minFall` loose, one that cuts one loose)
        const need = chains.length ? P.minFallMore : P.minFall, weak = [];
        for (let i = L.W; i < L.N; i++) {
          if (!coloured(cells[i], i) || dep[i] < P.depth[0] || dep[i] > P.depth[1] || !farFrom(i, 'blast', P.apart) || !free(i, 'blast')) continue;
          let trig = false; // a neighbour group of 2+ that reaches the frontier: popping it sets the blast off
          for (let q = 0; q < 6 && !trig; q++) {
            const j = L.nb[i * 6 + q];
            if (j < 0 || !coloured(cells[j])) continue;
            const g = groupAt(L, cells, j, i);
            if (g.length >= 2 && g.some((x) => dep[x] === 0)) trig = true;
          }
          const v = clearValue(L, cells, ring(L, cells, i));
          if (v.total > N * P.cap || v.fall < 1) continue;
          if (allRings.size + ring(L, cells, i).size > N * P.total) continue;
          // a heavy level's next chain away from the others (several chains, apart, to choose between)
          const near = style.blast === 'heavy' && chains.length && !farFrom(i, 'blast', P.heavyApart) ? 0.3 : 1;
          (v.fall >= need ? opts : weak).push({ i, score: (v.fall + 0.3 * v.pop + (trig ? 3 : 0) + (dep[i] === 1 ? 1 : 0)) * (dom(i) >= v.fall ? 0.25 : 1) * near });
        }
        if (!opts.length) opts.push(...weak);
        if (!opts.length) break;
        opts.sort((a, b) => b.score - a.score);
        const o = choose(opts, 4, () => BLAST);
        if (!o) break;
        placed.push({ kind: 'blast', cell: o.i });
        chains.push([o.i]);
      }
    },

    // ---- rainbows ----
    wild(n) {
      for (let k = 0; k < n; k++) {
        const P = PLACE.wild, dep = depths(L, cells), N = countBubbles(L, cells), dom = domMap(), opts = [], weak = [];
        for (let i = L.W; i < L.N; i++) {
          if (!coloured(cells[i], i) || dep[i] < 0 || dep[i] > P.maxDepth + 1 || !farFrom(i, 'wild', P.apart) || !free(i, 'wild')) continue;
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
          if (v.total > N * P.cap[tier - 1] || v.fall < 1) continue;
          const sizes = [...byColour.values()].map((g) => g.length).sort((a, b) => b - a);
          (v.fall >= P.minFall && dep[i] <= P.maxDepth ? opts : weak).push({ i, score: (v.fall + 0.5 * v.pop + 4 * (byColour.size - 2) + 3 * (sizes[1] / sizes[0])) * (dom(i) >= 0.7 * v.total ? 0.3 : 1) });
        }
        // none fits (or greedy's first shot takes every one): one a step deeper, or one that cuts one loose
        if (!opts.length) opts.push(...weak);
        if (!opts.length) break;
        opts.sort((a, b) => b.score - a.score);
        let o = choose(opts, 4, () => WILD);
        if (!o && weak.length && opts.length !== weak.length) { weak.sort((a, b) => b.score - a.score); o = choose(weak, 4, () => WILD); }
        if (!o) break;
        placed.push({ kind: 'wild', cell: o.i });
      }
    },

    // ---- clouds: in a mass that falls when a cheap group pops, next to that group: the cloud then holds the mass ----
    cloud(n) {
      for (let k = 0; k < n; k++) {
        const dep = depths(L, cells), N = countBubbles(L, cells);
        let opts = [];
        for (const P of [PLACE.cloud, { ...PLACE.cloud, ...PLACE.cloud.relaxed }]) { // the relaxed rules when none fits
          for (const g of allGroups(L, cells).groups) {
            if (g.cells.length < 2) continue;
            const gs = new Set(g.cells), f = fallAfter(L, cells, gs);
            if (f.n < P.minFall || f.n > N * P.cap) continue;
            for (const i of f.cells) {
              if (!coloured(cells[i], i) || rowOf(L, i) < P.minRow || dep[i] > P.maxDepth || !farFrom(i, 'cloud', P.apart) || !free(i, 'cloud')) continue;
              let link = false;
              for (let q = 0; q < 6 && !link; q++) link = gs.has(L.nb[i * 6 + q]);
              if (link && !opts.some((o) => o.i === i)) opts.push({ i, score: f.n + r01() * 2 });
            }
          }
          if (opts.length) break;
        }
        if (!opts.length) break;
        opts.sort((a, b) => b.score - a.score);
        const o = choose(opts, 4, () => CLOUD);
        if (!o) break;
        placed.push({ kind: 'cloud', cell: o.i });
      }
    },

    // ---- turning breakers: where one of their lines cuts bubbles loose ----
    turn(n) {
      for (let k = 0; k < n; k++) {
        const P = PLACE.turn, dep = depths(L, cells), N = countBubbles(L, cells), opts = [];
        for (let i = L.W; i < L.N; i++) {
          if (!coloured(cells[i], i) || dep[i] < P.depth[0] || dep[i] > P.depth[1] || !farFrom(i, 'turn', P.apart) || !free(i, 'turn')) continue;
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
    },

    // ---- countdowns: near the surface, so a shot can land beside one in time; best where popping it cuts bubbles loose
    countdown(n) {
      for (let k = 0; k < n; k++) {
        const P = PLACE.countdown, dep = depths(L, cells), opts = [];
        for (let i = L.W; i < L.N; i++) {
          if (!coloured(cells[i], i) || dep[i] < P.depth[0] || dep[i] > P.depth[1] || !farFrom(i, 'countdown', P.apart) || !free(i, 'countdown')) continue;
          opts.push({ i, score: Math.min(clearValue(L, cells, new Set([i])).fall, 6) + r01() * 3 });
        }
        if (!opts.length) break;
        opts.sort((a, b) => b.score - a.score);
        const [lo, hi] = COUNTDOWN[tier - 1], c = lo + Math.floor(r01() * (hi - lo + 1));
        const o = choose(opts, 6, () => E.countdown(c));
        if (!o) break;
        placed.push({ kind: 'countdown', cell: o.i });
      }
    },

    // ---- chameleons: between a group of their colour and one of another ----
    chameleon(n) {
      for (let k = 0; k < n; k++) {
        const P = PLACE.chameleon, dep = depths(L, cells), opts = [];
        for (let i = L.W; i < L.N; i++) {
          if (!coloured(cells[i], i) || dep[i] < 0 || dep[i] > P.maxDepth || !farFrom(i, 'chameleon', P.apart) || !free(i, 'chameleon')) continue;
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
    },

    // ---- ice: `n` cells in clusters (PLACE.ice.size, heavy: heavySize), each beside a group of another colour that
    // can melt it; clusters never touch (a cluster melts at once: two touching would be one)
    ice(n) {
      const P = PLACE.ice, heavy = style.ice === 'heavy', [d0, d1] = heavy ? P.heavyDepth : P.depth, size = heavy ? P.heavySize : P.size;
      const isIceAt = (j) => j >= 0 && E.isIce(cells[j]);
      const nearIce = (i) => { for (let q = 0; q < 6; q++) if (isIceAt(L.nb[i * 6 + q])) return true; return false; };
      let made = 0;
      while (made < n) {
        const dep = depths(L, cells), opts = [];
        for (let i = L.W; i < L.N; i++) {
          if (!coloured(cells[i], i) || dep[i] < d0 || dep[i] > d1 || nearIce(i) || !farFrom(i, 'ice', heavy ? P.heavyApart : P.apart) || !free(i, 'ice')) continue;
          const own = colorOf(cells[i]);
          let melt = 0; // 2: a group of another colour beside it that reaches the frontier, 1: one deeper
          for (let q = 0; q < 6 && melt < 2; q++) {
            const j = L.nb[i * 6 + q], c = j >= 0 ? colorOf(cells[j]) : 0;
            if (!c || c === own) continue;
            const g = groupAt(L, cells, j, i);
            if (g.length >= 2) melt = Math.max(melt, g.some((x) => dep[x] === 0) ? 2 : 1);
          }
          if (melt === 2 || (melt === 1 && heavy)) opts.push({ i, score: Math.min(groupAt(L, cells, i).length, 8) + (melt === 2 ? 2 : 0) + r01() * 3 });
        }
        if (!opts.length) break;
        opts.sort((a, b) => b.score - a.score);
        const o = choose(opts, 5, (v) => E.ICE + colorOf(v));
        if (!o) break;
        placed.push({ kind: 'ice', cell: o.i });
        made++;
        // the cluster: bubbles of the same colour around it freeze with it (not touching another cluster)
        // (each grown cell within the depth limits; the cells greedy's first shot would melt go back)
        const target = Math.min(n - made + 1, size[0] + Math.floor(r01() * (size[1] - size[0] + 1))), c = cells[o.i] - E.ICE, mine = [o.i], plain = new Map();
        for (let h = 0; h < mine.length && mine.length < target; h++) {
          for (let q = 0; q < 6 && mine.length < target; q++) {
            const j = L.nb[mine[h] * 6 + q];
            if (j < L.W || cells[j] !== c || held.has(j) || dep[j] < d0 || dep[j] > d1 || !free(j, 'ice')) continue;
            let other = false; // touches ice of another cluster, or a special of another kind
            for (let m = 0; m < 6 && !other; m++) { const x = L.nb[j * 6 + m]; other = x >= 0 && ((isIceAt(x) && !mine.includes(x)) || (cells[x] > COLORS && !E.isIce(cells[x]))); }
            if (other) continue;
            plain.set(j, cells[j]); cells[j] = E.ICE + c; mine.push(j); placed.push({ kind: 'ice', cell: j }); made++;
          }
        }
        made -= shrink(mine, plain);
      }
    },

    // ---- clear bubbles: `n` cells in panes (PLACE.clear.pane, heavy: heavyPane) beside groups of two colours ----
    clear(n) {
      const P = PLACE.clear, heavy = style.clear === 'heavy', pane = heavy ? P.heavyPane : P.pane, [d0, d1] = heavy ? P.heavyDepth : P.depth;
      const nearClear = (i) => { for (let q = 0; q < 6; q++) { const j = L.nb[i * 6 + q]; if (j >= 0 && cells[j] === E.CLEAR) return true; } return false; };
      let made = 0;
      while (made < n) {
        const dep = depths(L, cells), opts = [];
        for (let i = L.W; i < L.N; i++) {
          if (!coloured(cells[i], i) || dep[i] < d0 || dep[i] > d1 || nearClear(i) || !farFrom(i, 'clear', heavy ? P.heavyApart : P.apart) || !free(i, 'clear')) continue;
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
        made++;
        // the pane: a neighbour or two that still touch a coloured bubble (so a pop beside them can tint them)
        const target = Math.min(n - made + 1, pane[0] + Math.floor(r01() * (pane[1] - pane[0] + 1))), mine = [o.i], plain = new Map();
        for (let h = 0; h < mine.length && mine.length < target; h++) {
          for (let q = 0; q < 6 && mine.length < target; q++) {
            const j = L.nb[mine[h] * 6 + q];
            if (j < L.W || !coloured(cells[j], j) || dep[j] < d0 || dep[j] > d1 || !free(j, 'clear')) continue;
            let touch = false, other = false;
            for (let m = 0; m < 6; m++) {
              const x = L.nb[j * 6 + m];
              if (x < 0) continue;
              if (cells[x] === E.CLEAR ? !mine.includes(x) : cells[x] > COLORS) other = true; // another pane or kind
              if (colorOf(cells[x]) && x !== j) touch = true;
            }
            if (other || !touch) continue;
            plain.set(j, cells[j]); cells[j] = E.CLEAR; mine.push(j); placed.push({ kind: 'clear', cell: j }); made++;
          }
        }
        made -= shrink(mine, plain);
      }
    },

    // ---- paint: a bucket near the surface among bubbles of several colours, which its splash makes one group ----
    paint(n) {
      for (let k = 0; k < n; k++) {
        const P = PLACE.paint, dep = depths(L, cells), opts = [];
        for (let i = L.W; i < L.N; i++) {
          if (!coloured(cells[i], i) || dep[i] < P.depth[0] || dep[i] > P.depth[1] || !farFrom(i, 'paint', P.apart) || !free(i, 'paint')) continue;
          const count = new Array(E.COLORS + 1).fill(0);
          let plain = 0;
          for (const j of E.around(L, i, E.PAINT_R)) if (cells[j] >= 1 && cells[j] <= E.COLORS) { plain++; count[cells[j]]++; }
          const most = Math.max(...count), kinds = count.filter((c) => c > 0).length;
          // what a splash recolours: the bubbles not of the main colour around it
          if (kinds >= P.minColors && plain - most >= P.minOthers) opts.push({ i, score: plain - most + kinds + r01() * 2 });
        }
        if (!opts.length) break;
        opts.sort((a, b) => b.score - a.score);
        const o = choose(opts, 4, () => E.PAINT);
        if (!o) break;
        placed.push({ kind: 'paint', cell: o.i });
      }
    },

    // ---- keys and locks: locks pin a mass a cheap group cuts loose; the key, of their colour, near the surface ----
    key(n) {
      const P = PLACE.key, [l0, l1] = style.key === 'side' ? P.sideLocks : P.locks;
      for (let k = 0; k < n; k++) {
        const dep = depths(L, cells), N = countBubbles(L, cells), spots = [];
        for (const R of [P, { ...P, ...P.relaxed }]) { // the relaxed rules when none fits
          for (const g of allGroups(L, cells).groups) {
            if (g.cells.length < 2) continue;
            const gs = new Set(g.cells), f = fallAfter(L, cells, gs);
            if (f.n < R.minFall || f.n > N * R.cap) continue;
            for (const i of f.cells) {
              if (!coloured(cells[i], i) || rowOf(L, i) < 1 || dep[i] > R.maxDepth || !farFrom(i, 'lock', 3) || !free(i, 'lock')) continue;
              let link = false;
              for (let q = 0; q < 6 && !link; q++) link = gs.has(L.nb[i * 6 + q]);
              if (link && !spots.some((o) => o.i === i)) spots.push({ i, score: f.n + r01() * 2 });
            }
          }
          if (spots.length) break;
        }
        if (!spots.length) break;
        spots.sort((a, b) => b.score - a.score);
        const used = new Set(placed.filter((p) => p.kind === 'key').map((p) => colorOf(cells[p.cell])));
        const colours = [1, 2, 3, 4, 5, 6].filter((c) => !used.has(c) && [...Array(L.N).keys()].some((x) => colorOf(cells[x]) === c));
        if (!colours.length) break;
        const c = colours[Math.floor(r01() * colours.length)];
        const nLocks = l0 + Math.floor(r01() * (l1 - l0 + 1)), locks = [];
        for (const sp of spots) {
          if (locks.length >= nLocks) break;
          if (locks.some((l) => dist(l, sp.i) < 3)) continue;
          locks.push(sp.i);
        }
        const top = Math.min(...locks.map((x) => rowOf(L, x))), bottom = Math.max(...locks.map((x) => rowOf(L, x)));
        const keyOpts = [];
        for (let i = L.W; i < L.N; i++) {
          if (colorOf(cells[i]) !== c || !coloured(cells[i], i) || dep[i] < 0 || dep[i] > 1 || locks.includes(i) || !free(i, 'key')) continue;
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
    },

    // ---- fireflies: high up, inside the level ----
    firefly(n) {
      for (let k = 0; k < n; k++) {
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
    },

    // ---- big bomb: one random coloured cell of the bottom rows ----
    bomb() {
      const low = E.lowestRow(L, cells), spots = [];
      for (let r = Math.max(1, low - PLACE.bomb.bottomRows + 1); r <= low; r++) {
        for (let c = 0; c < L.rowW(r); c++) if (coloured(cells[r * L.W + c], r * L.W + c)) spots.push(r * L.W + c);
      }
      const hinted = preferred ? spots.filter((i) => preferred.has(i)) : [];
      const from = hinted.length ? hinted : spots;
      if (from.length) { const i = from[Math.floor(r01() * from.length)]; cells[i] = BOMB; placed.push({ kind: 'bomb', cell: i }); }
    },
  };

  // in the order asked for (the main special first: it has the most spots to choose from); the bomb last
  // the kinds that need a mass of their own (keys and their locks, clouds) before the ones that take spots anywhere
  const first = ['firefly', 'key', 'cloud'];
  const order = Object.keys(want).filter((k) => PLACERS[k] && want[k] > 0)
    .sort((a, b) => (first.includes(a) ? first.indexOf(a) : 9) - (first.includes(b) ? first.indexOf(b) : 9));
  order.sort((a, b) => (a === 'bomb') - (b === 'bomb'));
  for (const kind of order) {
    s = (seed ^ 0x51ed27a3 ^ kindSalt(kind)) >>> 0; // adding a kind to a level does not move the others
    preferred = prefer?.(kind) ?? null;
    current = kind;
    PLACERS[kind](want[kind]);
  }
  return { rows: toRows(L, cells, nrows), placed: placed.filter((p) => !p.pre), refused };
}

/** Which special a cell value is ('breaker', 'blast', 'wild', 'bomb', 'stone', ...), or null. */
export const kindOf = (v) => (isBreaker(v) ? 'breaker' : v === BLAST ? 'blast' : v === WILD ? 'wild' : v === BOMB ? 'bomb' : v === STONE ? 'stone'
  : v === CLOUD ? 'cloud' : isTurn(v) ? 'turn' : isCount(v) ? 'countdown' : isCham(v) ? 'chameleon' : E.isIce(v) ? 'ice' : v === E.CLEAR ? 'clear'
  : E.isPaint(v) ? 'paint' : E.isKey(v) || E.isLock(v) ? 'key' : E.isFly(v) ? 'firefly' : null);

/** What one shot set off: counts per kind; stones count when one falls. */
export function triggers(r) {
  const t = { blast: r.blasts.length, breaker: 0, wild: 0, bomb: r.bombs.length, stone: 0, pegs: r.path?.some((p) => p.peg) ? 1 : 0,
    cloud: 0, turn: r.lines?.length ?? 0, countdown: 0, chameleon: 0, ice: r.melted?.length ?? 0, clear: r.tinted?.length ?? 0,
    paint: r.painted?.length ? 1 : 0, key: r.keys?.length ?? 0, firefly: r.freed?.length ?? 0, powers: r.charged ?? 0 };
  for (const i of r.popped) {
    const v = r.before[i];
    if (isBreaker(v)) t.breaker++;
    if (v === WILD && r.combos.length) t.wild++;
    if (v === CLOUD) t.cloud++;
    if (isCount(v)) t.countdown++;
    if (isCham(v)) t.chameleon++;
  }
  for (const i of r.dropped) if (isCount(r.before[i])) t.countdown++; // dropped in time counts too
  for (const i of r.dropped) if (r.before[i] === STONE) t.stone++; // ceiling stones never fall
  return t;
}

/** The cells one shot set off, per kind ({ blast: [cells], ice: [cells], ... }): what usage() and the prune count. */
export function usedCells(r) {
  const u = { blast: r.blasts.slice(), bomb: r.bombs.slice(), turn: (r.lines ?? []).map(([i]) => i), ice: (r.melted ?? []).slice(),
    clear: (r.tinted ?? []).slice(), key: (r.keys ?? []).slice(), firefly: (r.freed ?? []).slice(), breaker: [], wild: [], cloud: [],
    countdown: [], chameleon: [], paint: [], stone: [] };
  for (const i of r.popped) {
    const v = r.before[i];
    if (isBreaker(v)) u.breaker.push(i);
    else if (v === WILD && r.combos.length) u.wild.push(i);
    else if (v === CLOUD) u.cloud.push(i);
    else if (isCount(v)) u.countdown.push(i);
    else if (isCham(v)) u.chameleon.push(i);
    else if (E.isPaint(v) && r.painted?.length) u.paint.push(i);
  }
  for (const i of r.dropped) {
    if (isCount(r.before[i])) u.countdown.push(i); // dropped in time counts too
    if (r.before[i] === STONE) u.stone.push(i);
  }
  return u;
}

/**
 * Replays `solution` on `def`: the cells of the specials it set off (`fired`, a Set: blasts, breakers, rainbows in a
 * combo, turning breakers, ice it melted, glass it tinted, paint that splashed; the bomb as 'bomb'), the same per kind
 * (`used`: { [kind]: Set of cells }), `first` (cell -> the index of the shot that first set it off) and per shot what
 * it set off, its points, pops and drops.
 */
export function replay(def, solution) {
  const L = E.loadLevel({ ...def, shots: 200 });
  let st = E.initialState(L);
  const fired = new Set(), shots = [], used = {}, first = new Map(); // first: cell -> the shot that first set it off
  for (const m of solution) {
    if (m.swap) st = E.swapped(st);
    const r = E.shoot(L, st, m.deg);
    if (!r) break;
    for (const [k, list] of Object.entries(usedCells(r))) {
      if (!list.length) continue;
      used[k] ??= new Set();
      for (const i of list) { used[k].add(i); if (!first.has(i)) first.set(i, shots.length); }
      if (PRUNED.includes(k)) for (const i of list) fired.add(i);
    }
    if (r.bombs.length) fired.add('bomb');
    shots.push({ t: triggers(r), points: r.score.total, popped: r.popped.length, dropped: r.dropped.length });
    st = r.state;
  }
  return { fired, used, first, shots, won: st.left === 0, L };
}

/**
 * Where a solution's shots go, as hints for placing a special again (placeSpecials' prefer): `shot` the bubbles beside
 * where a shot lands (a blast, cloud, countdown, turning breaker or paint bucket there goes off), `group` the bubbles a
 * shot pops (a row breaker or rainbow there pops with them), `beside` the bubbles beside a pop that stay (ice there
 * melts, glass is tinted).
 */
export function hints(def, solution) {
  const L = E.loadLevel({ ...def, shots: 200 });
  let st = E.initialState(L);
  const shot = new Set(), group = new Set(), beside = new Set();
  for (const m of solution) {
    if (m.swap) st = E.swapped(st);
    const r = E.shoot(L, st, m.deg);
    if (!r) break;
    const gone = new Set(r.popped);
    if (r.cell >= 0) for (let q = 0; q < 6; q++) { const j = L.nb[r.cell * 6 + q]; if (j >= 0 && r.before[j]) shot.add(j); }
    for (const i of r.popped) {
      if (i === r.cell || !r.before[i]) continue;
      group.add(i);
      for (let q = 0; q < 6; q++) { const j = L.nb[i * 6 + q]; if (j >= 0 && r.before[j] && !gone.has(j)) beside.add(j); }
    }
    st = r.state;
  }
  return { shot, group, beside };
}
/** Which of hints() suits a kind. */
export const HINT_FOR = { blast: 'shot', turn: 'shot', cloud: 'shot', countdown: 'shot', bomb: 'shot', paint: 'shot', breaker: 'group',
  wild: 'group', chameleon: 'group', ice: 'beside', clear: 'beside' };

/** The kinds the prune turns back into colours when the solution never set them off (a chameleon never popped: its
 * colour now; stones, clouds, countdowns, keys and fireflies stay: they act without being set off, or are the goal). */
export const PRUNED = ['blast', 'breaker', 'wild', 'bomb', 'turn', 'ice', 'clear', 'paint', 'chameleon'];

/**
 * The rows with every special of PRUNED the solution did not set off turned back into a colour: a row breaker or a
 * frozen bubble its own, the others a neighbour's. Kinds in `spare` stay (the main special of a level with many of
 * it: generator.js judges those by the share the solution uses instead); `only`: prune just these kinds.
 * @param {string[]} rows
 * @param {Set<number | string>} fired
 * @param {number} [cols]
 * @param {string[]} [spare]
 * @param {string[] | null} [only]
 */
export function pruneUnused(rows, fired, cols = E.COLS, spare = [], only = null) {
  const g = rows.map((r) => [...r]);
  let n = 0;
  const nb = (r, c) => { const o = r & 1; return [[r, c - 1], [r, c + 1], [r - 1, c - 1 + o], [r - 1, c + o], [r + 1, c - 1 + o], [r + 1, c + o]]; };
  g.forEach((row, r) => row.forEach((ch, c) => {
    const i = r * cols + c, v = E.charCell(ch);
    if (!v || v <= COLORS || spare.includes(kindOf(v)) || (only && !only.includes(kindOf(v)))) return;
    if (isBreaker(v) && !fired.has(i)) { row[c] = String(colorOf(v)); n++; }
    else if (E.isIce(v) && !fired.has(i)) { row[c] = String(v - E.ICE); n++; }
    else if (isCham(v) && !fired.has(i)) { row[c] = String(colorOf(v)); n++; }
    else if ((v === BLAST || v === WILD || v === BOMB || isTurn(v) || v === E.CLEAR || E.isPaint(v)) && !(v === BOMB ? fired.has('bomb') : fired.has(i))) {
      const near = nb(r, c).map(([a, b]) => g[a]?.[b]).filter((x) => x && /[1-6]/.test(x));
      const count = new Map();
      for (const x of near) count.set(x, (count.get(x) ?? 0) + 1);
      row[c] = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '1';
      n++;
    }
  }));
  return { rows: g.map((r) => r.join('')), n };
}

/** How many of each special a level's rows hold ({ [kind]: n }; keys count keys, not their locks). */
export function countKinds(rows) {
  const out = {};
  for (const row of rows) for (const ch of row) {
    const v = E.charCell(ch);
    if (!v || v <= COLORS || E.isLock(v)) continue;
    const k = kindOf(v);
    if (k) out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

/**
 * What the solution does with each special of the level: { [kind]: { n: how many the level holds, used: how many the
 * solution set off (usedCells), share } }.
 */
export function usage(def, solution) {
  const { used } = replay(def, solution);
  const out = {};
  for (const [k, n] of Object.entries(countKinds(def.rows))) {
    const u = Math.min(n, used[k]?.size ?? 0);
    out[k] = { n, used: u, share: u / n };
  }
  return out;
}

/** Kinds a level can hold many of (features.js PROFILE heavy): greedy's first shot may set off some of them. */
const MANY = ['blast', 'ice', 'clear'];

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
    // many of a kind (a heavy level): greedy may take one chain or cluster, not more than a third of them
    else if (MANY.includes(feature)) { const n = countKinds(def.rows)[feature] ?? 0; gFirst = t[feature] > 0 && (n < 4 || t[feature] > n / 3); }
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
