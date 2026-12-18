// Bubbles: the level composer. A level is built from parts: a ceiling (full, gapped, stone hooks, split,
// none, a ceiling motif, or an anchor ceiling, which the structure pass finishes), a body (hand-drawn motifs hanging
// on chains, an asymmetric full-width shape, or both), symmetry as a setting, colours given per part; tall levels are
// a stack of rooms. Deterministic from the seed (engine.js rand).
// Output: { rows (level row strings: '.', '1'..'6', 'S'), parts, meta } (meta.ceil, meta.motifs, meta.cells, ...).
// A cell budget per tier (composeLevel tries sub-seeds until the level's size fits, tiers.js), chains coloured in
// short runs of alternating colours (no long one-colour ropes), motifs picked by width (narrow ones were overused) and
// away from `avoid` (motifs the campaign already has), and the 'anchor' ceiling style that the structure pass finishes.
// What was measured about it: docs/bubbles-generator.md.
import { rand } from './engine.js';
import { STAMPS, mirrorStamp } from './stamps.js';
import { TIERS } from './tiers.js';

const COLS = 11;
const rowW = (r) => (r & 1 ? COLS - 1 : COLS);
const X = (r, c) => c + 0.5 + (r & 1 ? 0.5 : 0);
const nbs = (r, c) => { const o = r & 1; return [[r, c - 1], [r, c + 1], [r - 1, c - 1 + o], [r - 1, c + o], [r + 1, c - 1 + o], [r + 1, c + o]]; };
const mirC = (r, c) => rowW(r) - 1 - c;

const SHELF = { beam: 0.25, gapped: 0.25, half: 0.2, none: 0.3 };
export const SHAPES = ['lean', 'sweep', 'wedge', 'hug', 'rooms2', 'L', 'stairs', 'band'];
const CEILING_STAMPS = ['icicles', 'curtain', 'cloudRain', 'garland'];

export function compose({ seed, tier = 3, rows: H0, colors: n0, force = {}, avoid = null, stones = true, size = 1 }) {
  let s = (seed * 2654435761) >>> 0;
  const r01 = () => { const [n, u] = rand(s); s = n; return u; };
  const range = (a, b) => a + (b - a) * r01();
  const int = (a, b) => a + Math.floor(r01() * (b - a + 1));
  const pickW = (w) => { let u = r01() * Object.values(w).reduce((a, b) => a + b, 0); for (const [k, v] of Object.entries(w)) { u -= v; if (u < 0) return k; } return Object.keys(w)[0]; };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r01() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const base = TIERS[tier - 1].compose;
  // no stones (levels before the stones are introduced): no stone chains, no anchor ceiling, stamps' stones as chain
  const cfg = stones ? base : { ...base, stoneChain: 0, ceil: { ...base.ceil, anchor: 0 } };
  const H = H0 ?? Math.round(range(cfg.rows[0], cfg.rows[1]) * size); // size: a bigger level (fireflies), rows and bubbles
  const n = n0 ?? int(cfg.colors[0], cfg.colors[1]);
  const palette = shuffle([1, 2, 3, 4, 5, 6]).slice(0, n);
  const sym = force.sym ?? pickW(cfg.sym);

  // ---- the role grid ----
  const G = []; // cell: { role, part } or null
  for (let r = 0; r < H; r++) G.push(new Array(rowW(r)).fill(null));
  const inb = (r, c) => r >= 0 && r < H && c >= 0 && c < rowW(r);
  const at = (r, c) => (inb(r, c) ? G[r][c] : null);
  const parts = [];
  const newPart = (kind, name) => { const p = { id: parts.length, kind, name, cells: [] }; parts.push(p); return p; };
  const put = (r, c, role, part) => { if (!inb(r, c) || G[r][c]) return false; G[r][c] = { role, part: part.id }; return true; };
  const touchesOther = (r, c, part) => nbs(r, c).some(([a, b]) => { const v = at(a, b); return v && v.part !== part.id; });

  /** A chain from (r, c) up until it touches something (or reaches row 0); cells get `role` of `part`. */
  const chainUp = (r, c, part, role = 'C', tx = X(r, c), stop = null) => {
    const startPart = G[r]?.[c]?.part;
    const holds = stop ?? ((a, b) => { const v = at(a, b); return !!v && v.part !== part.id && v.part !== startPart; });
    let cr = r, cc = c;
    for (let guard = 0; guard < 40; guard++) {
      if (cr === 0) return true;
      if (nbs(cr, cc).some(([a, b]) => holds(a, b))) return true;
      const ups = [[cr - 1, cc - 1 + (cr & 1)], [cr - 1, cc + (cr & 1)]].filter(([a, b]) => inb(a, b));
      ups.sort((p, q) => Math.abs(X(...p) - tx) - Math.abs(X(...q) - tx) || (r01() - 0.5));
      const free = ups.filter(([a, b]) => !G[a][b]);
      if (!free.length) return true;
      const [a, b] = free[0];
      put(a, b, role === 's' && guard >= 2 ? 'C' : role, part); cr = a; cc = b;
    }
    return false;
  };

  /** Places a stamp with its row 0 at row R (even) and column c0; false when it collides or touches another part. */
  const fits = (st, R, c0, gapOk = false) => st.cells.every(([r, c]) => {
    const rr = R + r, cc = c0 + c;
    if (!inb(rr, cc) || G[rr][cc]) return false;
    return gapOk || r === 0 || !nbs(rr, cc).some(([a, b]) => at(a, b));
  });
  const stampAt = (st, R, c0, part) => { for (const [r, c, t] of st.cells) put(R + r, c0 + c, t, part); };

  // ---- rooms: a stack; a room's motifs may hang lower than its nominal bottom, the next room starts below them ----
  const meta = { tier, H, colors: n, sym, rooms: [] };
  const lowestFrom = (r0) => { let low = -1; for (let r = r0; r < H; r++) if (G[r].some((x) => x)) low = r; return low; };
  for (let top = 0, k = 0; top < H - 4; k++) {
    let bot = k === 0 && H <= 13 ? H : top + int(8, 12);
    if (H - bot < 7) bot = H;
    const info = { top, bot };
    meta.rooms.push(info);
    // the ceiling (room 0) or a shelf (later rooms): which row content may start at
    let start = top;
    const ceilPart = newPart(k === 0 ? 'ceiling' : 'shelf', '');
    if (k === 0) {
      const style = force.ceil ?? pickW(cfg.ceil);
      info.ceil = style; ceilPart.name = style;
      const d = style === 'anchor' ? 1 : r01() < 0.6 ? 1 : 2;
      if (style === 'full' || style === 'anchor') /* anchor: a full row the structure pass turns into anchors */ { for (let r = 0; r < d; r++) for (let c = 0; c < rowW(r); c++) put(r, c, 'A', ceilPart); start = d; }
      if (style === 'gapped') {
        for (let r = 0; r < d; r++) for (let c = 0; c < rowW(r); c++) put(r, c, 'A', ceilPart);
        const gaps = int(2, 3);
        for (let g = 0; g < gaps; g++) { const x = range(0.5, 10.5), w = r01() < 0.6 ? 0.6 : 1.2; for (let r = 0; r < d; r++) for (let c = 0; c < rowW(r); c++) if (Math.abs(X(r, c) - x) < w) G[r][c] = null; }
        start = d;
      }
      if (style === 'split') {
        const a = range(2.5, 8.5), w = range(1, 2.6);
        for (let r = 0; r < d; r++) for (let c = 0; c < rowW(r); c++) if (Math.abs(X(r, c) - a) > w) put(r, c, 'A', ceilPart);
        start = d;
      }
      if (style === 'stamp') {
        const nm = CEILING_STAMPS[int(0, CEILING_STAMPS.length - 1)];
        let st = STAMPS.find((x) => x.name === nm); if (r01() < 0.5) st = mirrorStamp(st);
        stampAt(st, 0, 0, ceilPart); ceilPart.name = 'stamp:' + nm;
        start = nm === 'garland' ? 0 : nm === 'curtain' ? 2 : st.h; // content hangs under the ceiling stamp (garland, curtain: inside)
      }
      // hooks / none: stamps and shapes hang from row 0 themselves
    } else {
      const style = pickW(SHELF); info.ceil = style; ceilPart.name = style;
      const r0 = top;
      if (style === 'beam' || style === 'gapped') {
        for (let c = 0; c < rowW(r0); c++) put(r0, c, 'A', ceilPart);
        if (style === 'gapped') for (let g = int(1, 3); g > 0; g--) { const c = int(0, rowW(r0) - 1); G[r0][c] = null; if (r01() < 0.4 && c + 1 < rowW(r0)) G[r0][c + 1] = null; }
        start = top + 1;
      }
      if (style === 'half') {
        const left = r01() < 0.5, w = int(4, 8);
        for (let c = 0; c < rowW(r0); c++) if (left ? c < w : c >= rowW(r0) - w) put(r0, c, 'A', ceilPart);
        start = top + 1;
      }
      // hold the shelf up: 1-3 chains from its cells to what is above
      const cells = []; for (let c = 0; c < rowW(r0); c++) if (G[r0][c]?.part === ceilPart.id) cells.push(c);
      if (cells.length) {
        const chainP = newPart('chain', 'shelf');
        const m = int(1, 3);
        for (let i = 0; i < m; i++) { const c = cells[int(0, cells.length - 1)]; chainUp(r0, c, chainP, r01() < cfg.stoneChain ? 's' : 'C'); }
      }
    }
    // ---- the body ----
    const layout = force.layout ?? pickW(cfg.layout);
    info.layout = layout;
    const roomH = bot - start;
    const mirrorRoom = sym === 'mirror' || (sym === 'top' && k === 0);
    const glide = sym === 'glide';
    let shapeSide = r01() < 0.5 ? 'L' : 'R';
    const addShape = (narrow) => {
      const name = force.shape ?? SHAPES[int(0, SHAPES.length - 1)];
      const part = newPart('shape', name);
      const f = shapeFn(name, roomH, narrow, range, int, r01);
      const flip = shapeSide === 'R';
      for (let r = start; r < bot; r++) for (let c = 0; c < rowW(r); c++) {
        let x = X(r, c); if (flip) x = COLS - x;
        const lr = r - start;
        let inside = f(lr, x);
        if (mirrorRoom) inside = inside || f(lr, COLS - x);
        if (glide && lr >= 2) inside = inside || f(lr - 2, COLS - x);
        if (inside) put(r, c, 'A', part);
      }
      info.shape = name;
    };
    if (layout === 'shape' || layout === 'mixed') addShape(layout === 'mixed');
    if (layout === 'motifs' || layout === 'mixed') {
      const want = layout === 'mixed' ? 1 : 3;
      const target = size * (cfg.cells[0] + r01() * (cfg.cells[1] - cfg.cells[0])) * Math.min(1, (bot - top) / H) * (k === 0 ? 1 : 1.1);
      const roomCells = () => { let m = 0; for (let r = top; r < H; r++) for (const x of G[r]) if (x) m++; return m; };
      const placed = [];
      for (let tries = 0; tries < 60 && placed.length < want && (placed.length === 0 || roomCells() < target * (mirrorRoom || glide ? 0.5 : 0.85)); tries++) {
        const pool = STAMPS.filter((x) => !CEILING_STAMPS.includes(x.name) && x.h <= H - start - (glide ? 2 : 0) && !placed.includes(x.name) && ((!mirrorRoom && !glide) || x.w <= 6 || (x.symmetric && !glide)));
        if (!pool.length) break;
        // wide motifs more often (narrow ones fit everywhere and were overused); motifs the campaign has: rarely
        const wts = pool.map((x) => x.w * (avoid && avoid.has(x.name) ? 0.15 : 1));
        let u0 = r01() * wts.reduce((a, b) => a + b, 0), st = pool[pool.length - 1];
        for (let i = 0; i < pool.length; i++) { u0 -= wts[i]; if (u0 < 0) { st = pool[i]; break; } }
        if (r01() < 0.5 && !st.symmetric) st = mirrorStamp(st);
        // where: every (row, column) it fits at; mirror/glide rooms keep it in the left half (it gets copied) or
        // centre a symmetric one; a mixed room puts it beside the shape; depths are uneven, a tall motif may hang
        // below the room's nominal bottom (never below the level)
        const maxC = COLS - st.w;
        const maxDrop = Math.min(H - start - st.h - (glide ? 2 : 0), Math.max(0, roomH - st.h) + 2, 2 + tries % 4 + placed.length * 2);
        const spots = [];
        const centre = st.symmetric && st.w % 2 === 1 && !glide && mirrorRoom && r01() < 0.4;
        for (let R = start + (start & 1); R <= start + maxDrop; R += 2) {
          for (let c0 = 0; c0 <= maxC; c0++) {
            if (centre && c0 !== (COLS - st.w) / 2) continue;
            if ((mirrorRoom || glide) && !centre && st.cells.some(([r, c]) => X(r, c0 + c) > 5.6)) continue;
            if (!fits(st, R, c0)) continue;
            const mid = c0 + st.w / 2;
            const w = (layout === 'mixed' ? (shapeSide === 'L' ? mid : COLS - mid) ** 2 : 1 + Math.abs(mid - 5.5)) * (R === start ? 1.5 : 1);
            spots.push([R, c0, w]);
          }
        }
        if (!spots.length) continue;
        let u = r01() * spots.reduce((a, x) => a + x[2], 0), R, c0;
        for (const sp of spots) { u -= sp[2]; if (u <= 0) { [R, c0] = sp; break; } }
        if (R === undefined) [R, c0] = spots[spots.length - 1];
        const part = newPart('motif', st.name);
        stampAt(st, R, c0, part);
        // the hook: a chain to whatever is above (ceiling, shelf, row 0)
        const hooks = st.cells.filter(([r]) => r === 0);
        const chainP = newPart('chain', st.name);
        const stoneChain = r01() < cfg.stoneChain;
        for (const [, c] of hooks.length > 2 ? [hooks[0], hooks[hooks.length - 1]] : hooks) chainUp(R, c0 + c, chainP, stoneChain ? 's' : 'C');
        placed.push(st.name);
        if (glide) { // the partner: mirrored and two rows lower
          const mst = mirrorStamp(st), mc0 = COLS - st.w - c0;
          if (fits(mst, R + 2, mc0, true)) { const p2 = newPart('motif', mst.name); stampAt(mst, R + 2, mc0, p2); const ch2 = newPart('chain', mst.name); for (const [, c] of mst.cells.filter(([r]) => r === 0)) chainUp(R + 2, mc0 + c, ch2, stoneChain ? 's' : 'C'); }
        }
      }
      info.motifs = placed;
      if (!placed.length && layout === 'motifs') addShape(false);
      else if (layout === 'motifs' && roomCells() < target * 0.6 && !mirrorRoom) { // fill: a narrow shape on the emptier side
        let lx = 0, m = 0; for (let r = top; r < H; r++) for (let c = 0; c < rowW(r); c++) if (G[r][c]) { lx += X(r, c); m++; }
        shapeSide = m && lx / m > 5.5 ? 'L' : 'R';
        addShape(true); info.filled = true;
      }
      if (mirrorRoom) { // copy the left half onto the right
        for (let r = start; r < H; r++) for (let c = 0; c < rowW(r); c++) { const m = mirC(r, c); if (m > c && G[r][c] && !G[r][m]) { const src = parts[G[r][c].part]; G[r][m] = { role: G[r][c].role, part: src.id }; } }
      }
    }
    // shapes and motifs of a later room that do not touch the shelf: chains up from their top cells
    for (let r = start; r < bot; r++) for (let c = 0; c < rowW(r); c++) {
      const v = G[r][c];
      if (!v || parts[v.part].kind !== 'shape') continue;
      if (r === start && !G[r - 1]?.some((x) => x)) { const cp = newPart('chain', 'shape'); if (r01() < 0.35) chainUp(r, c, cp, r01() < cfg.stoneChain ? 's' : 'C'); }
    }
    const low = lowestFrom(top);
    info.bot = Math.max(bot, low + 1);
    top = Math.max(bot, low + 1 + int(0, 1));
  }

  // ---- everything must hang: chain up loose components, then drop what is still loose ----
  const hanging = () => {
    const seen = new Set(), st = [];
    for (let c = 0; c < rowW(0); c++) if (G[0][c]) { seen.add(c); st.push([0, c]); }
    while (st.length) { const [r, c] = st.pop(); for (const [a, b] of nbs(r, c)) if (at(a, b) && !seen.has(a * 16 + b)) { seen.add(a * 16 + b); st.push([a, b]); } }
    return seen;
  };
  for (let pass = 0; pass < 30; pass++) {
    const h = hanging();
    let loose = null;
    for (let r = 0; r < H && !loose; r++) for (let c = 0; c < rowW(r); c++) if (G[r][c] && !h.has(r * 16 + c)) { loose = [r, c]; break; }
    if (!loose) break;
    chainUp(loose[0], loose[1], newPart('chain', 'fix'), 'C', X(...loose), (a, b) => h.has(a * 16 + b));
  }
  { const h = hanging(); for (let r = 0; r < H; r++) for (let c = 0; c < rowW(r); c++) if (G[r][c] && !h.has(r * 16 + c)) G[r][c] = null; }

  // ---- colour by structure ----
  const val = G.map((row) => row.map(() => 0));
  const P = (i) => palette[((i % n) + n) % n];
  for (const p of parts) p.cells = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < rowW(r); c++) if (G[r][c]) parts[G[r][c].part].cells.push([r, c]);
  const used = new Map(); // part -> colour of role A, to keep touching parts apart
  for (const p of parts) {
    if (!p.cells.length) continue;
    const off = int(0, n - 1);
    const roleCol = { A: P(off), B: P(off + 1), C: P(off + 2), D: P(off + 3), '*': P(off + 3) };
    if (n === 3) roleCol.D = roleCol['*'] = P(off + 1);
    const area = p.cells.filter(([r, c]) => G[r][c].role === 'A');
    const big = area.length > cfg.grain * 2.2;
    const tex = p.kind === 'shape' || p.kind === 'ceiling' || p.kind === 'shelf' ? pickW({ voronoi: 0.55, outline: 0.25, diag: 0.2 }) : big ? 'shade' : 'flat';
    p.texture = tex;
    const seeds = [];
    if (tex !== 'flat') {
      // a ceiling or shelf of one colour is one shot that drops everything: finer grain there
      const grain = p.kind === 'ceiling' || p.kind === 'shelf' ? Math.min(cfg.grain, 3.2) : cfg.grain;
      const k = Math.max(2, Math.round(area.length / grain));
      for (let i = 0; i < k; i++) {
        const [r, c] = area[int(0, area.length - 1)];
        const sd = { x: X(r, c) + range(-0.3, 0.3), y: r * 0.866 + range(-0.3, 0.3) };
        // neighbouring seeds of one colour would merge into one big group: take a colour none of them has
        const near = new Set(seeds.filter((o) => Math.hypot(o.x - sd.x, o.y - sd.y) < Math.sqrt(grain) * 1.6).map((o) => o.col));
        const opts = palette.filter((x) => !near.has(x));
        sd.col = tex === 'shade' ? (r01() < 0.55 ? roleCol.B : roleCol.D) : (opts.length ? opts : palette)[int(0, (opts.length || n) - 1)];
        seeds.push(sd);
      }
    }
    const slope = range(-1.2, 1.2), bw = Math.max(1, cfg.grain / 3);
    for (const [r, c] of p.cells) {
      const role = G[r][c].role;
      let v;
      if (role === 's') v = stones ? 7 : roleCol.C;
      else if (role !== 'A' || tex === 'flat') v = roleCol[role];
      else if (tex === 'diag') v = P(off + Math.floor((X(r, c) + slope * r * 0.866 + 40) / bw));
      else {
        const x = X(r, c), y = r * 0.866;
        let best = seeds[0], bd = Infinity;
        for (const sd of seeds) { const d = (sd.x - x) ** 2 + (sd.y - y) ** 2; if (d < bd) { bd = d; best = sd; } }
        v = best.col;
        if (tex === 'shade' && nbs(r, c).some(([a, b]) => inb(a, b) && !G[a][b])) v = roleCol.A; // a motif keeps its outline
        if (tex === 'outline' && nbs(r, c).some(([a, b]) => inb(a, b) && !G[a][b])) v = roleCol.B === v ? roleCol.C : roleCol.B;
      }
      val[r][c] = v;
    }
  }
  // a chain: runs of at most cfg.chainRun bubbles in alternating colours, the first not matching the cells it hangs
  // from (a chain that merges with the ceiling is no chain; a long one-colour rope is one shot that drops all)
  for (const p of parts) if (p.kind === 'chain' && p.cells.length && val[p.cells[0][0]][p.cells[0][1]] !== 7) {
    const around = new Set(); for (const [r, c] of p.cells) for (const [a, b] of nbs(r, c)) if (at(a, b) && G[a][b].part !== p.id) around.add(val[a][b]);
    const free = palette.filter((x) => !around.has(x));
    const cols = [free[0] ?? palette[0], free[1] ?? palette.find((x) => x !== (free[0] ?? palette[0]))];
    const ord = [...p.cells].sort((a, b) => a[0] - b[0]); // top down
    const run = Math.max(1, cfg.chainRun - (r01() < 0.4 ? 1 : 0));
    ord.forEach(([r, c], i) => { if (val[r][c] !== 7) val[r][c] = cols[Math.floor(i / run) % 2]; });
  }
  // lone bubbles in the ceiling row take a neighbour's colour (one there needs two shots); others mostly too
  for (let pass = 0; pass < 2; pass++) for (let r = 0; r < H; r++) for (let c = 0; c < rowW(r); c++) {
    const v = val[r][c]; if (!v || v === 7) continue;
    const nb = nbs(r, c).filter(([a, b]) => at(a, b) && val[a][b] && val[a][b] !== 7);
    if (!nb.length || nb.some(([a, b]) => val[a][b] === v)) continue;
    if (r > 0 && r01() < 0.15 + tier * 0.05) continue;
    if (tier >= 3 && parts[G[r][c].part].kind === 'chain') continue; // a chain keeps its own colour (a cut that costs two shots)
    const cnt = new Map(); for (const [a, b] of nb) cnt.set(val[a][b], (cnt.get(val[a][b]) ?? 0) + 1);
    val[r][c] = [...cnt].sort((a, b) => b[1] - a[1])[0][0];
  }
  // slots for specials: '*' cells, and the lowest tips (a cell with nothing below it in the bottom 3 rows)
  let low = 0; for (let r = 0; r < H; r++) if (val[r].some((v) => v)) low = r;
  const slots = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < rowW(r); c++) if (G[r][c]?.role === '*' || (val[r][c] && val[r][c] !== 7 && r >= low - 2 && !at(r + 1, c - 1 + (r & 1)) && !at(r + 1, c + (r & 1)))) slots.push([r, c]);
  meta.slots = slots;
  const rowsOut = val.slice(0, low + 1).map((row) => row.map((v) => (v === 7 ? 'S' : v ? String(v) : '.')).join(''));
  meta.ceil = meta.rooms[0]?.ceil ?? 'none';
  meta.motifs = [...new Set(meta.rooms.flatMap((r) => r.motifs ?? []).map((x) => x.replace(/'$/, '')))];
  meta.shapes = meta.rooms.map((r) => r.shape).filter(Boolean);
  meta.cells = rowsOut.join('').replace(/[.S]/g, '').length;
  return { rows: rowsOut, parts: parts.filter((p) => p.cells.length).map(({ id, kind, name, cells, texture }) => ({ id, kind, name, texture, cells })), meta };
}

/** Sub-seeds composeLevel tries before it settles for the composition closest to the cell budget. */
export const BUDGET_TRIES = 8;

/**
 * A composition of the tier's size: compose() with sub-seeds of `seed` until the bubble count lies in the tier's
 * `cells` range (the first that fits; else the closest after BUDGET_TRIES). meta.try says which sub-seed it was.
 */
export function composeLevel({ seed, tier, avoid = null, force = {}, rows = undefined, stones = true, size = 1 }) {
  const [lo, hi] = TIERS[tier - 1].compose.cells;
  let best = null, bd = Infinity;
  for (let k = 0; k < BUDGET_TRIES; k++) {
    const c = compose({ seed: (Math.imul(seed, 31) + k * 0x9e3779b1) >>> 0, tier, avoid, force, rows, stones, size });
    const n = c.meta.cells, d = n < lo ? lo - n : n > hi ? n - hi : 0;
    c.meta.try = k;
    if (d === 0) return c;
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}

/** inside(r, x) of an asymmetric full-width shape, anchored on the left wall side (the caller flips for right).
 * `narrow`: leave room on the right for a motif. */
function shapeFn(name, h, narrow, range, int, r01) {
  const lim = narrow ? 6.2 : 11;
  switch (name) {
    case 'lean': { const x0 = range(1.8, 3.5), sl = range(0.25, 0.6) * (narrow ? 0.4 : 1), w = range(1.4, 2.6); return (r, x) => Math.abs(x - Math.min(lim - w, x0 + sl * r)) <= w; }
    case 'sweep': { const a = range(2, 4), sl = range(0.35, 0.8); return (r, x) => x <= Math.min(lim, a + sl * r); }
    case 'wedge': { const a = range(6, lim), sl = range(0.3, 0.7), lo = range(1, 2.2); return (r, x) => x <= Math.max(lo, a - sl * r); }
    case 'hug': { const b = range(2.2, narrow ? 3.5 : 5), amp = range(0.8, 2), p = range(4, 8), ph = r01() * 6.28; return (r, x) => x <= Math.min(lim, b + amp * Math.sin(ph + (r * 6.283) / p)); }
    case 'rooms2': { // two blocks of different depth joined at the top; a pocket in the big one
      const a = range(narrow ? 3 : 4, narrow ? 4.5 : 6.5), g = range(0.6, 1.4), h1 = Math.round(h * range(0.6, 1)), h2 = Math.round(h * range(0.3, 0.6)), py = int(2, Math.max(2, h1 - 3)), px = range(1.2, a - 1.2);
      return (r, x) => {
        if (r === 0) return x <= lim;
        if (x < a) return r < h1 && !(Math.abs(r - py) <= 0.5 && Math.abs(x - px) < 0.8);
        if (x > a + g && x <= lim) return r < h2;
        return false;
      };
    }
    case 'L': { const w = range(2, 3.6), foot = int(2, 3), fl = range(6, lim), fy = Math.max(foot + 1, h - foot - int(0, 2)); return (r, x) => x <= w || (r >= fy - foot && r < fy && x <= fl); }
    case 'stairs': { const w0 = range(1.5, 3), st = range(1.2, 2.2), sh = int(2, 3); return (r, x) => x <= Math.min(lim, w0 + st * Math.floor(r / sh)); }
    case 'band': { const a = range(0, 3), sl = range(0.35, 0.7), bw = range(2.5, 4); return (r, x) => (r === 0 && x <= a + bw) || (x >= a + sl * r && x <= a + sl * r + bw && x <= 11); }
  }
  return () => false;
}
