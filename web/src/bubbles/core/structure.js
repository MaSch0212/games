// Bubbles: the structure pass. Runs on a composed grid (compose.js row strings) before special bubbles are
// placed and before the solver: braces (a second hold for what hangs from one bubble: the composer's chains must not
// become one-shot keystones), anchor ceilings (the composer's 'anchor' ceiling style: a stone ceiling with 2 or 3
// coloured anchor pairs that hold everything), keystones on Hard and up (a lone bubble or a pair, in a colour absent
// around them, that hold a part of the board) with a decoy, and a budget on how much one colour group may clear.
// Plain JS, deterministic from the seed (engine.js rand), no engine state needed.
import { rand } from './engine.js';
import { TIERS } from './tiers.js';

const COLS = 11;
const rowW = (r) => (r & 1 ? COLS - 1 : COLS);
const isColour = (ch) => ch >= '1' && ch <= '6';
const isStone = (ch) => ch === 'S';

/** Row strings to a grid of characters (every row its full width). */
export function parse(rows) {
  return rows.map((s, r) => Array.from({ length: rowW(r) }, (_, c) => (s[c] && s[c] !== '.' ? s[c] : '.')));
}
/** A grid back to row strings, empty rows at the bottom dropped. */
export function unparse(g) {
  const out = g.map((row) => row.join(''));
  while (out.length && /^\.+$/.test(out[out.length - 1])) out.pop();
  return out;
}
const id = (r, c) => r * COLS + c;
const rc = (i) => [Math.floor(i / COLS), i % COLS];
function nbsOf(g, r, c) {
  const o = r & 1, out = [];
  for (const [rr, cc] of [[r, c - 1], [r, c + 1], [r - 1, c - 1 + o], [r - 1, c + o], [r + 1, c - 1 + o], [r + 1, c + o]]) {
    if (rr >= 0 && rr < g.length && cc >= 0 && cc < rowW(rr)) out.push([rr, cc]);
  }
  return out;
}
const filled = (g, r, c) => g[r][c] !== '.';

/** Removes what does not hang from the ceiling. */
export function prune(g) {
  const hang = hanging(g);
  for (let r = 0; r < g.length; r++) for (let c = 0; c < rowW(r); c++) if (filled(g, r, c) && !hang.has(id(r, c))) g[r][c] = '.';
}
/** The cells that hang from the ceiling when the cells in `removed` are gone. */
export function hanging(g, removed = null) {
  const seen = new Set(), st = [];
  const ok = (r, c) => filled(g, r, c) && !(removed && removed.has(id(r, c)));
  for (let c = 0; c < rowW(0); c++) if (g.length && ok(0, c)) { seen.add(id(0, c)); st.push([0, c]); }
  while (st.length) {
    const [r, c] = st.pop();
    for (const [rr, cc] of nbsOf(g, r, c)) if (ok(rr, cc) && !seen.has(id(rr, cc))) { seen.add(id(rr, cc)); st.push([rr, cc]); }
  }
  return seen;
}
const countable = (g) => { let n = 0; for (const row of g) for (const ch of row) if (ch !== '.' && !isStone(ch)) n++; return n; };

/**
 * The dominator tree of the hanging graph: a virtual root above the ceiling row, joined to every bubble in it; a
 * bubble v dominates w when every path from the ceiling to w passes v, so w falls when v goes. Returns
 * { idom: Map cell -> its immediate dominator (-1: the root), mass: Map cell -> how many bubbles (not stones) fall
 * with it, itself included, order: the cells in DFS postorder }. Cooper, Harvey and Kennedy's iterative algorithm.
 */
export function dominators(g) {
  const ROOT = -1;
  const post = [], index = new Map(), visited = new Set();
  // iterative DFS from the root for the postorder
  const stack = [];
  for (let c = rowW(0) - 1; c >= 0; c--) if (filled(g, 0, c)) stack.push([id(0, c), 0]);
  const succ = (i) => { const [r, c] = rc(i); return nbsOf(g, r, c).filter(([rr, cc]) => filled(g, rr, cc)).map(([rr, cc]) => id(rr, cc)); };
  const kids = new Map();
  while (stack.length) {
    const top = stack[stack.length - 1];
    const [v, k] = top;
    if (k === 0) {
      if (visited.has(v)) { stack.pop(); continue; }
      visited.add(v);
      kids.set(v, succ(v));
    }
    const list = kids.get(v);
    if (k < list.length) { top[1]++; const w = list[k]; if (!visited.has(w)) stack.push([w, 0]); }
    else { stack.pop(); index.set(v, post.length); post.push(v); }
  }
  index.set(ROOT, post.length);
  const idom = new Map([[ROOT, ROOT]]);
  const preds = (v) => { const p = kids.get(v).filter((w) => visited.has(w)); if (Math.floor(v / COLS) === 0) p.push(ROOT); return p; };
  const intersect = (a, b) => {
    while (a !== b) {
      while (index.get(a) < index.get(b)) a = idom.get(a);
      while (index.get(b) < index.get(a)) b = idom.get(b);
    }
    return a;
  };
  let changed = true;
  while (changed) {
    changed = false;
    for (let k = post.length - 1; k >= 0; k--) {
      const v = post[k];
      let nd = null;
      for (const p of preds(v)) if (idom.has(p)) nd = nd === null ? p : intersect(p, nd);
      if (idom.get(v) !== nd) { idom.set(v, nd); changed = true; }
    }
  }
  const mass = new Map();
  for (const v of post) { const [r, c] = rc(v); mass.set(v, (mass.get(v) ?? 0) + (isStone(g[r][c]) ? 0 : 1)); }
  for (const v of post) { const d = idom.get(v); if (d !== ROOT) mass.set(d, mass.get(d) + mass.get(v)); }
  return { idom, mass, order: post };
}
/** Whether `a` dominates `b` (a cell dominates itself). */
export function dominates(idom, a, b) {
  for (let v = b; v !== -1; v = idom.get(v)) if (v === a) return true;
  return false;
}

/** Same-colour groups (colours only; stones and specials are no colour): [{ colour, cells: [id] }]. */
export function groupsOf(g) {
  const seen = new Set(), out = [];
  for (let r = 0; r < g.length; r++) for (let c = 0; c < rowW(r); c++) {
    const v = g[r][c];
    if (!isColour(v) || seen.has(id(r, c))) continue;
    const cells = [id(r, c)];
    seen.add(id(r, c));
    for (let q = 0; q < cells.length; q++) {
      const [a, b] = rc(cells[q]);
      for (const [rr, cc] of nbsOf(g, a, b)) if (g[rr][cc] === v && !seen.has(id(rr, cc))) { seen.add(id(rr, cc)); cells.push(id(rr, cc)); }
    }
    out.push({ colour: v, cells });
  }
  return out;
}
/** What one group clears when it pops: its bubbles and what falls, as a share of the bubbles (not stones). */
export function clearShare(g, cells, total = countable(g)) {
  const removed = new Set(cells), hang = hanging(g, removed);
  let n = 0;
  for (let r = 0; r < g.length; r++) for (let c = 0; c < rowW(r); c++) if (filled(g, r, c) && !isStone(g[r][c]) && !hang.has(id(r, c))) n++;
  return n / Math.max(1, total);
}
/** The clear share of every group; `largest`: the largest among groups of `min` or more bubbles. */
export function shares(g, min = 1) {
  const total = countable(g);
  const list = groupsOf(g).map((x) => ({ ...x, share: clearShare(g, x.cells, total) }));
  let largest = 0;
  for (const x of list) if (x.cells.length >= min) largest = Math.max(largest, x.share);
  return { list, largest };
}

/** Empty cells open to the cannon: connected through empty cells to the row below the lowest bubble. */
export function openAir(g) {
  const R = g.length + 1, ext = [...g.map((row) => row), Array(rowW(g.length)).fill('.')];
  const seen = new Set(), st = [];
  for (let c = 0; c < rowW(R - 1); c++) { seen.add(id(R - 1, c)); st.push([R - 1, c]); }
  while (st.length) {
    const [r, c] = st.pop();
    for (const [rr, cc] of nbsOf(ext, r, c)) if (ext[rr][cc] === '.' && !seen.has(id(rr, cc))) { seen.add(id(rr, cc)); st.push([rr, cc]); }
  }
  return seen;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => { const [n, u] = rand(s); s = n; return u; };
}
const paletteOf = (g) => [...new Set(g.flat().filter(isColour))].sort();
/** The colours within `d` steps of the cells (the cells themselves left out), with counts. */
function around(g, cells, d) {
  const set = new Set(cells), count = new Map();
  let ring = [...cells];
  for (let k = 0; k < d; k++) {
    const next = [];
    for (const i of ring) {
      const [r, c] = rc(i);
      for (const [rr, cc] of nbsOf(g, r, c)) {
        const j = id(rr, cc);
        if (set.has(j)) continue;
        set.add(j); next.push(j);
        if (isColour(g[rr][cc])) count.set(g[rr][cc], (count.get(g[rr][cc]) ?? 0) + (k === 0 ? 3 : 1));
      }
    }
    ring = next;
  }
  return count;
}
/** Recolours the cell to a colour other than `not`, preferring one of its own neighbours (so it does not stand alone). */
function recolourAway(g, r, c, not, pal, u, keep) {
  const opts = new Map();
  for (const [rr, cc] of nbsOf(g, r, c)) { const v = g[rr][cc]; if (isColour(v) && !not.includes(v) && !keep.has(id(rr, cc))) opts.set(v, (opts.get(v) ?? 0) + 1); }
  const best = [...opts].sort((a, b) => b[1] - a[1])[0];
  g[r][c] = best ? best[0] : pal.filter((p) => !not.includes(p))[Math.floor(u() * (pal.length - not.length))] ?? g[r][c];
}

/**
 * Keystones: `count` lone bubbles or pairs (`pair`: the share of pairs) whose fall takes `share` = [lo, hi] of the
 * board, each in a colour absent around it (no neighbour of that colour), open to the cannon. With `decoy`, a group of
 * the keystone's colour inside what it holds, low on the board (popping it wastes a shot). Returns the keystones
 * [{ cells, colour, share, decoy }] and marks their cells (and neighbours) in `keep`.
 */
export function placeKeystones(g, { count = 1, pair = 0.5, share = [0.3, 0.55], decoy = true, pinch = false, u, keep = new Set(), keys = new Set() }) {
  const out = [];
  let pinched = false;
  const pal = paletteOf(g);
  if (pal.length < 2) return out;
  for (let k = 0; k < count; k++) {
    const { idom, mass } = dominators(g);
    const total = countable(g), air = openAir(g);
    const target = (share[0] + share[1]) / 2;
    const cands = [];
    for (const [v, m] of mass) {
      const [r, c] = rc(v);
      if (!isColour(g[r][c]) || keep.has(v)) continue;
      const sh = m / total;
      if (sh < share[0] || sh > share[1]) continue;
      if (!nbsOf(g, r, c).some(([rr, cc]) => air.has(id(rr, cc)))) continue; // the cannon can get at it
      if (out.some((o) => o.cells.some((x) => dominates(idom, x, v) || dominates(idom, v, x)))) continue;
      cands.push({ v, sh, score: Math.abs(sh - target) + u() * 0.08 });
    }
    if (!cands.length) {
      if (pinch && !pinched && pinchRow(g, { share: [share[0], share[1]], u, keep })) { pinched = true; k--; continue; }
      break;
    }
    cands.sort((a, b) => a.score - b.score);
    const { v, sh } = cands[0];
    const [r, c] = rc(v);
    const cells = [v];
    if (u() < pair) { // the pair: the next link of the chain (the neighbour it holds with the most mass, or its holder)
      let best = null;
      for (const [rr, cc] of nbsOf(g, r, c)) {
        const w = id(rr, cc);
        if (!isColour(g[rr][cc]) || keep.has(w)) continue;
        const link = idom.get(w) === v ? mass.get(w) : idom.get(v) === w ? 0.5 : -1;
        if (link >= 0 && (!best || link > best[1])) best = [w, link];
      }
      if (best) cells.push(best[0]);
    }
    // the colour: the one least around it (within two steps)
    const near = around(g, cells, 2);
    const colour = [...pal].sort((a, b) => (near.get(a) ?? 0) - (near.get(b) ?? 0) || (u() < 0.5 ? -1 : 1))[0];
    for (const i of cells) { const [a, b] = rc(i); g[a][b] = colour; }
    const ring = new Set();
    for (const i of cells) { const [a, b] = rc(i); for (const [rr, cc] of nbsOf(g, a, b)) if (!cells.includes(id(rr, cc))) ring.add(id(rr, cc)); }
    for (const j of ring) {
      const [a, b] = rc(j);
      if (g[a][b] === colour) recolourAway(g, a, b, [colour], pal, u, new Set(cells));
    }
    for (const i of [...cells, ...ring]) keep.add(i);
    for (const i of cells) keys.add(i);
    const ks = { cells, colour, share: sh, decoy: null };
    if (decoy) ks.decoy = placeDecoy(g, ks, idom, u, keep, pal);
    out.push(ks);
  }
  return out;
}

/**
 * A waist: in a row (not the ceiling rows, not kept), a run of bubbles loses all but a neck of one (or two), so what
 * hangs below the run now hangs from the neck. Taken only when the neck then holds `share` of the board and little is
 * lost (bubbles that hung from the run alone). Returns whether it found one.
 */
export function pinchRow(g, { share, u, keep, loss = 0.06, tries = 40 }) {
  const opts = [];
  for (let r = 2; r < g.length - 1; r++) {
    let c = 0;
    while (c < rowW(r)) {
      if (!filled(g, r, c) || isStone(g[r][c])) { c++; continue; }
      const run = [];
      while (c < rowW(r) && filled(g, r, c) && !isStone(g[r][c])) run.push(c++);
      if (run.length >= 2 && !run.some((x) => keep.has(id(r, x)))) opts.push({ r, run, k: u() });
    }
  }
  opts.sort((a, b) => a.k - b.k);
  const before = countable(g);
  for (const { r, run } of opts.slice(0, tries)) {
    const necks = run.filter((c) => {
      const ns = nbsOf(g, r, c);
      return ns.some(([rr, cc]) => rr === r - 1 && filled(g, rr, cc)) && ns.some(([rr, cc]) => rr === r + 1 && filled(g, rr, cc));
    });
    if (!necks.length) continue;
    const c0 = necks[Math.floor(u() * necks.length)];
    const two = u() < 0.35 && necks.includes(c0 + 1);
    const saved = g.map((row) => row.slice());
    for (const c of run) if (c !== c0 && !(two && c === c0 + 1)) g[r][c] = '.';
    prune(g);
    const now = countable(g);
    const m = dominators(g).mass.get(id(r, c0)) ?? 0;
    if (now >= before * (1 - loss) && m / now >= share[0] && m / now <= share[1]) return true;
    saved.forEach((row, k) => { g[k] = row; });
  }
  return false;
}

/** A group of 3-7 bubbles in the keystone's colour inside what it holds, at least 3 steps from it, low down. */
function placeDecoy(g, ks, idom, u, keep, pal) {
  const v = ks.cells[0];
  const far = new Set(ks.cells);
  let ring = [...ks.cells];
  for (let k = 0; k < 2; k++) { // cells within 2 steps of the keystone
    const next = [];
    for (const i of ring) { const [r, c] = rc(i); for (const [rr, cc] of nbsOf(g, r, c)) if (!far.has(id(rr, cc))) { far.add(id(rr, cc)); next.push(id(rr, cc)); } }
    ring = next;
  }
  const opts = [];
  for (const grp of groupsOf(g)) {
    if (grp.colour === ks.colour || grp.cells.length < 3 || grp.cells.length > 7) continue;
    if (grp.cells.some((i) => far.has(i) || keep.has(i) || !idom.has(i) || !dominates(idom, v, i))) continue;
    // its new colour must not reach the keystone through other bubbles of that colour
    const low = Math.max(...grp.cells.map((i) => rc(i)[0]));
    opts.push({ grp, score: low + u() * 2 });
  }
  if (!opts.length) return null;
  opts.sort((a, b) => b.score - a.score);
  const { grp } = opts[0];
  for (const i of grp.cells) { const [r, c] = rc(i); g[r][c] = ks.colour; }
  // the merged group (other bubbles of the colour next to it) must stay away from the keystone
  const merged = groupsOf(g).find((x) => x.cells.includes(grp.cells[0]));
  if (merged.cells.some((i) => far.has(i))) { for (const i of grp.cells) { const [r, c] = rc(i); g[r][c] = grp.colour; } return null; }
  for (const i of grp.cells) keep.add(i);
  return grp.cells;
}

/**
 * The keystone budget: while a group (not kept) clears more than `cap` of the board, one of its bubbles takes another
 * colour (the change that lowers the largest share most, without new lone bubbles if it can). Returns the changes.
 */
export function keystoneBudget(g, { cap = 0.5, keep = new Set(), keys = new Set(), steps = 8 }) {
  const pal = paletteOf(g);
  const total = countable(g);
  let changes = 0;
  let { list } = shares(g);
  const exempt = (x) => x.cells.some((i) => keys.has(i));
  // a recolouring changes only the groups at and next to the changed bubbles (what hangs stays the same)
  const relist = (old, mv) => {
    const near = new Set(mv);
    for (const i of mv) { const [r, c] = rc(i); for (const [rr, cc] of nbsOf(g, r, c)) near.add(id(rr, cc)); }
    const kept = old.filter((x) => !x.cells.some((i) => near.has(i)));
    const seen = new Set();
    for (const i of near) {
      const [r, c] = rc(i);
      if (seen.has(i) || !isColour(g[r][c])) continue;
      const cells = groupAt(g, r, c);
      for (const j of cells) seen.add(j);
      kept.push({ colour: g[r][c], cells, share: clearShare(g, cells, total) });
    }
    return kept;
  };
  const lones = (l) => l.filter((x) => x.cells.length === 1).length;
  for (let k = 0; k < steps; k++) {
    const over = list.filter((x) => x.share > cap && !exempt(x)).sort((a, b) => b.share - a.share);
    if (!over.length) break;
    const worst = over[0], lone0 = lones(list);
    // moves: one bubble, or one and a neighbour of the same group, to another colour; high bubbles first (they hold)
    const cells = worst.cells.filter((i) => !keep.has(i)).sort((a, b) => a - b).slice(0, 14);
    const moves = [];
    for (const i of cells) {
      moves.push([i]);
      const [r, c] = rc(i);
      for (const [rr, cc] of nbsOf(g, r, c)) if (id(rr, cc) > i && worst.cells.includes(id(rr, cc)) && !keep.has(id(rr, cc)) && cells.indexOf(i) < 6) moves.push([i, id(rr, cc)]);
    }
    let best = null;
    for (const mv of moves) {
      for (const col of pal) {
        if (col === worst.colour) continue;
        // never a colour that joins a designed keystone or anchor (it would grow into a one-shot group)
        if (mv.some((i) => { const [r, c] = rc(i); return nbsOf(g, r, c).some(([rr, cc]) => keys.has(id(rr, cc)) && g[rr][cc] === col); })) continue;
        for (const i of mv) { const [r, c] = rc(i); g[r][c] = col; }
        const l = relist(list, mv);
        const worstNow = Math.max(0, ...l.filter((x) => !exempt(x)).map((x) => x.share));
        const score = Math.max(worstNow, cap) + Math.max(0, lones(l) - lone0) * 0.08 + mv.length * 0.01;
        if (!best || score < best.score) best = { mv, col, score, worstNow, l };
        for (const i of mv) { const [r, c] = rc(i); g[r][c] = worst.colour; }
      }
    }
    if (!best || best.worstNow >= worst.share - 1e-9) break;
    for (const i of best.mv) { const [r, c] = rc(i); g[r][c] = best.col; }
    list = best.l;
    changes++;
  }
  return changes;
}

/** The cells of the colour group at (r, c). */
function groupAt(g, r, c) {
  const v = g[r][c], cells = [id(r, c)], seen = new Set(cells);
  for (let q = 0; q < cells.length; q++) {
    const [a, b] = rc(cells[q]);
    for (const [rr, cc] of nbsOf(g, a, b)) if (g[rr][cc] === v && !seen.has(id(rr, cc))) { seen.add(id(rr, cc)); cells.push(id(rr, cc)); }
  }
  return cells;
}

/**
 * The anchor ceiling: two rows go on top (the parity of the rows stays); the new ceiling row is stones but for
 * `anchors` coloured bubbles, each with one stem bubble below it that holds the old ceiling row. The cells next to a
 * stem in the ceiling row stay empty (a stem that touched a stone would never fall). Anchor and stem are a pair of a
 * colour absent around them (`split`: the share of anchors whose stem has another colour: two singles; keep it 0,
 * round 2 found split anchors too hard). Returns the anchor cells.
 */
export function anchorCeiling(g, { anchors = 3, split = 0, u, keep = new Set(), keys = new Set() }) {
  const pal = paletteOf(g);
  const W0 = rowW(0);
  g.unshift(Array(rowW(1)).fill('.'));
  g.unshift(Array(W0).fill('S'));
  // the old ceiling row (now row 2): where stems can go. Stem (1, s) holds (2, s) and (2, s + 1), hangs from (0, s)
  // (the anchor) and touches (0, s + 1), which stays empty.
  const stems = [];
  for (let s = 0; s < rowW(1); s++) if (filled(g, 2, s) || filled(g, 2, s + 1)) stems.push(s);
  // spread the anchors: split the stem columns into `anchors` runs and take one per run
  const chosen = [];
  const n = Math.min(anchors, Math.max(1, Math.floor(stems.length / 2)));
  for (let k = 0; k < n; k++) {
    const lo = Math.floor((k * stems.length) / n), hi = Math.floor(((k + 1) * stems.length) / n);
    const run = stems.slice(lo, hi).filter((s) => !chosen.some((t) => Math.abs(t - s) < 2));
    if (run.length) chosen.push(run[Math.floor(u() * run.length)]);
  }
  for (const s of chosen) {
    // mirror the side the anchor sits on at random: anchor (0, s) with the gap at (0, s + 1), or anchor (0, s + 1)
    const right = u() < 0.5;
    const a = right ? s + 1 : s, gap = right ? s : s + 1;
    g[0][a] = 'A'; g[0][gap] = '.'; g[1][s] = 'T';
  }
  const out = [];
  for (const s of chosen) {
    const a = g[0][s] === 'A' ? s : s + 1;
    const cells = [id(0, a), id(1, s)];
    const near = around(g, cells, 2);
    const col = [...pal].sort((x, y) => (near.get(x) ?? 0) - (near.get(y) ?? 0) || (u() < 0.5 ? -1 : 1));
    g[0][a] = col[0];
    g[1][s] = u() < split ? col[1] : col[0];
    for (const i of cells) {
      const [r, c] = rc(i);
      for (const [rr, cc] of nbsOf(g, r, c)) if (!cells.includes(id(rr, cc)) && (g[rr][cc] === g[0][a] || g[rr][cc] === g[1][s])) recolourAway(g, rr, cc, [g[0][a], g[1][s]], pal, u, new Set(cells));
      keep.add(i); keys.add(i);
    }
    out.push(cells);
  }
  prune(g);
  return out;
}

/**
 * Necks: bubbles (not stones: they never pop, not `keys`) whose fall takes more than `cap` of the board, largest
 * first: [{ v, share }]. Row-0 bubbles count (a one-bubble hook holding a room is a neck too).
 */
export function necks(g, cap, keys = new Set(), dom = dominators(g)) {
  const total = countable(g), out = [];
  for (const [v, m] of dom.mass) {
    const [r, c] = rc(v);
    if (isStone(g[r][c]) || keys.has(v)) continue;
    if (m / total > cap) out.push({ v, share: m / total });
  }
  return out.sort((a, b) => b.share - a.share);
}

/**
 * Braces: while a bubble holds more than `cap` of the board (a neck: a chain link, a hook, a shelf's only stem, the
 * one cell a body hangs from), a run of new bubbles (at most `len`, through empty cells) joins what it holds to a
 * bubble it does not hold (never a stone: what hangs from a stone never falls), or to the ceiling row when
 * `ceiling` (not on anchor ceilings). The run starts at the deepest part of the neck's subtree that still holds more
 * than `cap` (a brace higher up would only move the neck down). Of the shortest runs found, the one that leaves the
 * smallest neck is taken. Coloured like a chain: runs of `run` in two colours absent around it. Returns the count.
 */
export function brace(g, { cap, u, keys = new Set(), len = 7, run = 2, steps = 4, tries = 4, ceiling = true }) {
  const pal = paletteOf(g);
  let made = 0;
  for (let k = 0; k < steps; k++) {
    const dom = dominators(g);
    const nk = necks(g, cap, keys, dom);
    if (!nk.length) break;
    const { v, share } = nk[0];
    const total = countable(g);
    const kids = new Map();
    for (const [w, d] of dom.idom) if (w !== -1 && d !== -1) { if (!kids.has(d)) kids.set(d, []); kids.get(d).push(w); }
    // the heavy chain below v: each next link is the child holding the most, while it holds more than `cap`
    const chain = [];
    for (let d = v; ;) {
      const heavy = (kids.get(d) ?? []).filter((w) => dom.mass.get(w) / total > cap).sort((a, b) => dom.mass.get(b) - dom.mass.get(a))[0];
      if (heavy === undefined) break;
      chain.push(heavy); d = heavy;
    }
    const sub = (root) => { const out = new Set([root]), st = [root]; while (st.length) for (const w of kids.get(st.pop()) ?? []) { out.add(w); st.push(w); } return out; };
    const held = sub(v);
    // then v's own children, the heaviest first (a flat subtree: the body hangs from v through many cells)
    const links = [...chain].reverse();
    for (const w of [...(kids.get(v) ?? [])].sort((a, b) => dom.mass.get(b) - dom.mass.get(a)).slice(0, 6)) if (!links.includes(w)) links.push(w);
    // from each link (deepest first): BFS through empty cells from what the link holds; at every distance up to
    // `len`, two goals (an empty cell touching a bubble, not a stone, outside what v holds; or the ceiling row). A
    // brace right beside the neck only moves it one cell down: the evaluation below picks what really helps
    const cand = [];
    for (const link of links) {
      if (cand.length >= tries * 4) break;
      const from = sub(link), prev = new Map();
      let ring = [];
      for (const w of from) { const [r, c] = rc(w); for (const [rr, cc] of nbsOf(g, r, c)) { const j = id(rr, cc); if (!filled(g, rr, cc) && !prev.has(j)) { prev.set(j, -1); ring.push(j); } } }
      for (let dd = 1; dd <= len && ring.length; dd++) {
        const goals = ring.filter((j) => { const [r, c] = rc(j); return (ceiling && r === 0) || nbsOf(g, r, c).some(([rr, cc]) => filled(g, rr, cc) && !isStone(g[rr][cc]) && !held.has(id(rr, cc))); });
        if (goals.length) {
          for (const j of goals.map((x) => [x, u()]).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([x]) => x)) {
            const path = [];
            for (let x = j; x !== -1; x = prev.get(x)) path.push(x);
            cand.push(path);
          }
        }
        const next = [];
        for (const j of ring) { const [r, c] = rc(j); for (const [rr, cc] of nbsOf(g, r, c)) { const i = id(rr, cc); if (!filled(g, rr, cc) && !prev.has(i)) { prev.set(i, j); next.push(i); } } }
        ring = next;
      }
    }
    if (!cand.length) break;
    let best = null;
    for (const path of cand) {
      for (const x of path) { const [r, c] = rc(x); g[r][c] = 'T'; }
      const left = necks(g, 0, keys).filter((n) => !path.includes(n.v))[0]?.share ?? 0;
      for (const x of path) { const [r, c] = rc(x); g[r][c] = '.'; }
      const score = left + path.length * 0.01;
      if (!best || score < best.score) best = { path, left, score };
    }
    if (best.left >= share - 0.02) break;
    const near = around(g, best.path, 1), keyCols = new Set();
    for (const x of best.path) { const [r, c] = rc(x); for (const [rr, cc] of nbsOf(g, r, c)) if (keys.has(id(rr, cc))) keyCols.add(g[rr][cc]); }
    const cols = [...pal].sort((a, b) => keyCols.has(a) - keyCols.has(b) || (near.get(a) ?? 0) - (near.get(b) ?? 0) || (u() < 0.5 ? -1 : 1));
    best.path.forEach((x, i) => { const [r, c] = rc(x); g[r][c] = cols[Math.floor(i / run) % 2]; });
    made++;
  }
  return made;
}

/**
 * The structure pass on a composition ({ rows, meta } from composeLevel) for `tier`. Order: the anchor
 * ceiling (meta.ceil === 'anchor'; first, so braces see the necks it makes), braces, keystones and decoys, the
 * budget, prune. Returns { rows, keys: [[r, c]] (designed
 * keystones and anchors: a later pass must not recolour or replace them), info: { braces, anchors, keys, decoys,
 * budget, neck (the largest share one bubble still holds, keys left out), largest (one group's largest clear) } }.
 */
export function structurePass(comp, seed, tier, p = TIERS[tier - 1].structure) {
  const u = rng((seed ^ 0x2c1b3c6d) >>> 0);
  const g = parse(comp.rows);
  const keep = new Set(), keys = new Set(), info = {};
  const anchored = comp.meta?.ceil === 'anchor';
  if (anchored) {
    const n = p.anchors[0] + Math.floor(u() * (p.anchors[1] - p.anchors[0] + 1));
    info.anchors = anchorCeiling(g, { anchors: n, split: 0, u, keep, keys }).length;
  }
  info.braces = brace(g, { cap: p.cap, u, keys, ceiling: !anchored });
  if (p.keys) {
    const ks = placeKeystones(g, { count: p.keys, pair: p.pair, share: p.share, decoy: true, pinch: true, u, keep, keys });
    info.keys = ks.length;
    info.decoys = ks.filter((k) => k.decoy).length;
  }
  info.budget = keystoneBudget(g, { cap: p.cap, keep, keys });
  prune(g);
  info.neck = +(necks(g, 0, keys)[0]?.share ?? 0).toFixed(3);
  info.largest = +shares(g).largest.toFixed(3);
  return { rows: unparse(g), keys: [...keys].map(rc), info };
}

/**
 * The budget alone (Zen and Rush segments: no anchors, braces or keystones, and no solver): row strings in, row strings
 * out, no group clearing more than the tier's cap where a recolouring can help.
 */
export function budgetPass(rows, tier) {
  const g = parse(rows);
  keystoneBudget(g, { cap: TIERS[tier - 1].structure.cap });
  prune(g);
  return unparse(g);
}
