// Finds campaign levels that are the same or nearly the same as another one: rotated, mirrored, with the colours,
// plate letters or teleporter digits swapped, with the player starting elsewhere in the same area, or with only a few
// cells changed.
//
// How two levels are compared: both are cropped to their room (rows and columns of walls only go), the second is
// tried in all 8 rotations and mirror images (arrows, belts, lasers and deflectors turn with it) and a few offsets, and
// the letters of each kind are renamed in order of first appearance. The similarity is 1 - (cells that differ) /
// (cells that are not wall in either level), the best over all placements. The player start is left out of it.
//
// Usage: node tools/similar.mjs [--min 0.8] [FILE.json ...]
//   Without files it checks the levels that build-levels.mjs ships: tools/levels/NN-*.json, tools/levels/extra.json and
//   the generated levels in server/internal/catalog/data/levels.json. With files (a level file such as
//   tools/out/wip.json) it checks those levels against each other and against the shipped ones.
//   --min sets the similarity from which a pair is listed (default 0.8, TOO_SIMILAR). SAME marks an exact copy (also
//   rotated or mirrored, with letters swapped or only the start moved). Exits 1 when a pair is 80% similar or more:
//   a player would meet the same puzzle twice.
//
// As a module: similarLevels(levels, { min }) -> [{ a, b, sim, same, how }] for levels [{ name, rows }].
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// ---- transforms ---------------------------------------------------------------------------------------------------
// direction letters per tile kind, in the order up, right, down, left
const DIRECTIONAL = ['^>v<', 'nesw', 'URDL'];
// a direction index 0..3 (up, right, down, left) under transform t: t & 3 quarter turns clockwise, then a mirror
// (left <-> right) when t & 4
const turnDir = (d, t) => { let r = (d + (t & 3)) & 3; if (t & 4) r = [0, 3, 2, 1][r]; return r; };
// deflectors: '/' joins right-up and left-down; a quarter turn or a mirror swaps '/' and '\'
const turnDeflector = (c, t) => (((t & 3) % 2) ^ (t >> 2) ? (c === '/' ? '\\' : '/') : c);

function turnChar(c, t) {
  for (const set of DIRECTIONAL) { const i = set.indexOf(c); if (i >= 0) return set[turnDir(i, t)]; }
  if (c === '/' || c === '\\') return turnDeflector(c, t);
  return c;
}

// rows (array of equal-length strings) -> array of 8 grids (arrays of char arrays)
function transforms(grid) {
  const out = [];
  let g = grid;
  for (let q = 0; q < 4; q++) {
    for (const m of [0, 4]) {
      const t = q | m;
      const src = m ? g.map((r) => r.slice().reverse()) : g;
      out[t] = src.map((r) => r.map((c) => turnChar(c, t)));
    }
    // quarter turn clockwise: new[y][x] = old[h-1-x][y]
    const h = g.length, w = g[0].length;
    g = Array.from({ length: w }, (_, y) => Array.from({ length: h }, (_, x) => g[h - 1 - x][y]));
  }
  return out;
}

// ---- normalising ----------------------------------------------------------------------------------------------------
// letter groups that may be renamed: the same index across a group belongs together (box A, target a, paint p)
const GROUPS = [['ABC', 'abc', 'pqr'], ['XYZ', 'IJK', 'EFG', 'xyz', 'fgh'], ['123'], ['456']];
const WALLISH = new Set('#UDLR');

function crop(rows) {
  const g = rows.map((r) => r.split(''));
  const w = Math.max(...g.map((r) => r.length));
  for (const r of g) while (r.length < w) r.push('#');
  // the player is not part of the layout
  for (const r of g) for (let x = 0; x < w; x++) { if (r[x] === '@') r[x] = ' '; else if (r[x] === '+') r[x] = '.'; }
  const inside = (c) => !WALLISH.has(c);
  let top = 0, bottom = g.length - 1, left = 0, right = w - 1;
  while (top < bottom && !g[top].some(inside)) top++;
  while (bottom > top && !g[bottom].some(inside)) bottom--;
  const colEmpty = (x) => g.every((r) => !inside(r[x]));
  while (left < right && colEmpty(left)) left++;
  while (right > left && colEmpty(right)) right--;
  // keep one ring of wall, so lasers in the outer wall stay
  top = Math.max(0, top - 1); left = Math.max(0, left - 1); bottom = Math.min(g.length - 1, bottom + 1); right = Math.min(w - 1, right + 1);
  return g.slice(top, bottom + 1).map((r) => r.slice(left, right + 1));
}

function rename(grid) {
  const maps = GROUPS.map(() => new Map());
  return grid.map((r) => r.map((c) => {
    for (let gi = 0; gi < GROUPS.length; gi++) {
      for (const set of GROUPS[gi]) {
        const i = set.indexOf(c);
        if (i < 0) continue;
        const m = maps[gi];
        if (!m.has(i)) m.set(i, m.size);
        return set[m.get(i)];
      }
    }
    return c;
  }));
}

function prepare(level) {
  const base = crop(level.rows);
  const views = transforms(base).map((g) => {
    const r = rename(g);
    return { g: r, h: r.length, w: r[0].length, key: r.map((x) => x.join('')).join('\n') };
  });
  const open = base.flat().filter((c) => !WALLISH.has(c)).length;
  const boxes = base.flat().filter((c) => '$*ABC'.includes(c)).length;
  const start = startKey(level.rows);
  // tiles per kind, colours and letters folded together: a cheap bound for compare()
  const hist = new Map();
  for (const c of base.flat()) { if (WALLISH.has(c)) continue; const k = fold(c); hist.set(k, (hist.get(k) || 0) + 1); }
  for (const v of views) v.codes = v.g.map((r) => Uint16Array.from(r, (c) => (WALLISH.has(c) ? 0 : c.charCodeAt(0))));
  return { ...level, views, open, boxes, start, hist, canon: views.map((v) => v.key).sort()[0] };
}

const FOLD = {};
for (const g of GROUPS) for (const set of g) for (const c of set) FOLD[c] = set[0];
for (const set of DIRECTIONAL) for (const c of set) FOLD[c] = set[0];
FOLD['\\'] = '/';
const fold = (c) => FOLD[c] ?? c;

// at least this many cells differ, whatever the placement: the tiles one level has more of than the other
function histDiff(a, b) {
  let more = 0, less = 0;
  for (const k of new Set([...a.hist.keys(), ...b.hist.keys()])) {
    const d = (a.hist.get(k) || 0) - (b.hist.get(k) || 0);
    if (d > 0) more += d; else less -= d;
  }
  return Math.max(more, less);
}

// the player's start, as the area they can walk in before the first push (so a start one step away is the same)
function startKey(rows) {
  const g = rows.map((r) => r.split(''));
  const blocks = (c) => c === undefined || '#UDLR$*ABCOXYZIJKEFGHkm'.includes(c);
  let sx = -1, sy = -1;
  g.forEach((r, y) => r.forEach((c, x) => { if (c === '@' || c === '+') { sx = x; sy = y; } }));
  const seen = new Set([`${sx},${sy}`]), todo = [[sx, sy]];
  while (todo.length) {
    const [x, y] = todo.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (seen.has(k) || blocks(g[ny]?.[nx])) continue;
      seen.add(k); todo.push([nx, ny]);
    }
  }
  return seen.size;
}

// best similarity of b to a over b's 8 views and offsets, or 0 when it stays below min
function compare(a, b, min) {
  const A = a.views[0];
  let best = 0, how = '';
  for (let t = 0; t < 8; t++) {
    const B = b.views[t];
    if (Math.abs(A.w - B.w) > 3 || Math.abs(A.h - B.h) > 3) continue;
    for (let oy = Math.min(0, A.h - B.h) - 2; oy <= Math.max(0, A.h - B.h) + 2; oy++) {
      for (let ox = Math.min(0, A.w - B.w) - 2; ox <= Math.max(0, A.w - B.w) + 2; ox++) {
        // sim = 1 - diff / union and union <= a.open + b.open: give up once diff is too high for min (or best)
        const limit = (1 - Math.max(min, best)) * (a.open + b.open);
        let diff = 0, union = 0;
        const y0 = Math.min(0, oy), y1 = Math.max(A.h, oy + B.h), x0 = Math.min(0, ox), x1 = Math.max(A.w, ox + B.w);
        for (let y = y0; y < y1 && diff <= limit; y++) {
          const ra = A.codes[y], rb = B.codes[y - oy];
          for (let x = x0; x < x1; x++) {
            const ca = ra ? (ra[x] ?? 0) : 0, cb = rb ? (rb[x - ox] ?? 0) : 0;
            if (ca === 0 && cb === 0) continue;
            union++;
            if (ca !== cb) diff++;
          }
        }
        if (diff > limit) continue;
        const sim = 1 - diff / union;
        if (sim > best) { best = sim; how = describe(t); }
      }
    }
  }
  return { sim: best, how };
}

const describe = (t) => [['as is', 'rotated 90°', 'rotated 180°', 'rotated 270°'][t & 3], t & 4 ? 'mirrored' : ''].filter((s) => s && !(s === 'as is' && t & 4)).join(', ');

// from this similarity on, two levels count as the same puzzle for build-levels.mjs and verify.mjs
export const TOO_SIMILAR = 0.8;

export function similarLevels(levels, { min = TOO_SIMILAR, only } = {}) {
  const prepared = levels.map(prepare);
  const pairs = [];
  for (let i = 0; i < prepared.length; i++) {
    for (let j = i + 1; j < prepared.length; j++) {
      const a = prepared[i], b = prepared[j];
      if (only && !only(levels[i], levels[j])) continue;
      if (a.canon === b.canon) {
        const t = b.views.findIndex((v) => v.key === a.views[0].key);
        pairs.push({ a: levels[i], b: levels[j], sim: 1, same: true, how: describe(t) + (a.start !== b.start ? ' (other start)' : '') });
        continue;
      }
      const lo = Math.min(a.open, b.open), hi = Math.max(a.open, b.open);
      if (lo < hi * min) continue; // too different in size to reach min: sim <= lo / hi
      if (1 - histDiff(a, b) / (a.open + b.open) < min) continue; // too different in tiles
      const { sim, how } = compare(a, b, min);
      if (sim >= min) pairs.push({ a: levels[i], b: levels[j], sim, same: false, how });
    }
  }
  return pairs.sort((p, q) => q.sim - p.sim);
}

const LABELS = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];

// every level the campaign ships, named like build-levels.mjs does (chapter-NN, extra-NN, generated #position)
export function campaignLevels() {
  const dir = new URL('./levels/', import.meta.url);
  const out = [];
  const hand = new Set();
  for (const f of readdirSync(dir).filter((f) => /^\d\d-.*\.json$/.test(f)).sort()) {
    JSON.parse(readFileSync(new URL(f, dir), 'utf8')).forEach((e, i) => {
      out.push({ name: `${f.replace(/\.json$/, '')} #${i + 1}`, id: e.id, rows: e.rows, idea: e.idea });
      hand.add(e.id);
    });
  }
  const extra = new URL('extra.json', dir);
  if (existsSync(extra)) {
    JSON.parse(readFileSync(extra, 'utf8')).forEach((e, i) => {
      out.push({ name: `extra #${i + 1}${e.name ? ` "${e.name}"` : ''}`, id: e.id, rows: e.rows, idea: e.idea });
      hand.add(e.id);
    });
  }
  const shipped = new URL('../server/internal/catalog/data/levels.json', import.meta.url);
  if (existsSync(shipped)) {
    JSON.parse(readFileSync(shipped, 'utf8')).levels.forEach((l, i) => {
      // generated levels are filed under their difficulty; the others come from the files read above
      if (!hand.has(l.id) && LABELS.includes(l.chapter)) out.push({ name: `generated #${i + 1} (${l.label})`, id: l.id, rows: l.rows });
    });
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const mi = args.indexOf('--min');
  const min = mi >= 0 ? Number(args.splice(mi, 2)[1]) : TOO_SIMILAR;
  const files = args;
  let levels = campaignLevels(), only;
  if (files.length) {
    const own = files.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')).map((e, i) => ({ name: `${f} #${i + 1}`, rows: Array.isArray(e) ? e : e.rows, own: true })));
    const ids = new Set(own.map((l) => l.rows.join('\n')));
    levels = [...own, ...levels.filter((l) => !ids.has(l.rows.join('\n')))];
    only = (a, b) => a.own || b.own;
  }
  const pairs = similarLevels(levels, { min, only });
  for (const p of pairs) {
    console.log(`${p.same ? 'SAME' : (p.sim * 100).toFixed(0).padStart(3) + '%'}  ${p.a.name}  ~  ${p.b.name}  (${p.how})`);
  }
  const same = pairs.filter((p) => p.same).length, tooSimilar = pairs.filter((p) => p.sim >= TOO_SIMILAR).length;
  console.log(pairs.length ? `${pairs.length} pair(s) from ${Math.round(min * 100)}% similar, ${same} of them the same level` : `no two levels are ${Math.round(min * 100)}% similar or more`);
  process.exit(tooSimilar ? 1 : 0);
}
