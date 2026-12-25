// An Escape level and its board. Plain JavaScript without DOM: the game, the solver, the generator, the server and the tools
// all use this file and play.js, so a level can be solved in the tools exactly when it can be solved in the game.
//
// A level is { rows, blocks, kinds, exits }:
//   rows    the field, a string per row
//             #        wall (or outside)
//             .        floor
//             1 to 7   an exit of that colour, in the wall beside the floor
//             A to Z   an exit with an entry in `exits`
//             a to g   a mat of colour 1 to 7: only blocks of that colour can stand on it
//             t to z   paint of colour 1 to 7: a block let go on it takes that colour
//   blocks  a grid of the same size: a letter per block, '.' where none stands
//   kinds   what each letter is: the letter, its colour (0: a stone), then in this order
//             1 to 7   the colour below the outer layer
//             i3       frozen until 3 blocks have left
//             f8       must leave within the first 8 moves
//             c5       (colour 0) a crate: it stands still, and is gone once 5 blocks have left
//             h, v     moves only to the left and right, only up and down
//             k, l     carries a key; is locked until every key has left
//   exits   what each letter in `rows` is: the letter, its colour, then one of
//             1 to 7   changes to that colour and back each time a block has left
//             o, c     a shutter, open or shut at the start, that opens and shuts with every move
//             x2       takes 2 blocks, then it is shut for good
//             i3       frozen: shut until 3 blocks have left
//             l        locked: shut until every key has left
export const COLORS = 7;
/** The largest field, its walls included, and the most blocks. */
export const MAX_SIDE = 16, MAX_BLOCKS = 40, MAX_CELLS = 9;
/** Directions: up, right, down, left. */
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

const KIND = /^([A-Za-z])([0-7])([1-7])?(?:i(\d{1,2}))?(?:f(\d{1,2}))?(?:c(\d{1,2}))?([hv])?([kl])?$/;
const EXIT = /^([A-Z])([1-7])(?:([1-7])|([oc])|x(\d)|i(\d{1,2})|(l))$/;

/**
 * What an entry of `kinds` says, or null.
 * @returns {import('./types').Kind | null}
 */
export function readKind(text) {
  const m = KIND.exec(text);
  return m && { letter: m[1], color: +m[2], inner: +(m[3] ?? 0), ice: +(m[4] ?? 0), fuse: +(m[5] ?? 0), crate: +(m[6] ?? 0), axis: m[7] ?? '', key: m[8] === 'k', lock: m[8] === 'l' };
}
export const writeKind = (k) => k.letter + k.color + (k.inner || '') + (k.ice ? 'i' + k.ice : '') + (k.fuse ? 'f' + k.fuse : '') + (k.crate ? 'c' + k.crate : '') + k.axis + (k.key ? 'k' : k.lock ? 'l' : '');

/** What an entry of `exits` says: { letter, color, other, shutter: '' | 'o' | 'c', count, ice, lock }, or null. */
export function readExit(text) {
  const m = EXIT.exec(text);
  return m && { letter: m[1], color: +m[2], other: +(m[3] ?? 0), shutter: m[4] ?? '', count: +(m[5] ?? 0), ice: +(m[6] ?? 0), lock: !!m[7] };
}
export const writeExit = (e) => e.letter + e.color + (e.other || e.shutter || (e.ice ? 'i' + e.ice : e.lock ? 'l' : 'x' + e.count));
/** An exit without an extra. */
export const PLAIN_EXIT = { letter: '', other: 0, shutter: '', count: 0, ice: 0, lock: false };

const isExit = (ch) => (ch >= '1' && ch <= '7') || (ch >= 'A' && ch <= 'Z');
export const isFloor = (ch) => ch === '.' || (ch >= 'a' && ch <= 'g') || (ch >= 't' && ch <= 'z');

/**
 * A level compiled for play and search, or { errors } (level-errors below):
 *   W, H, floor (1: floor), mat, paint (colour per cell), exitAt (exit per cell, -1: none)
 *   exits   [{ cells, color, other, shutter, count, ice, lock, across }] (across: the exit runs from left to right)
 *   blocks  [{ letter, cells: offsets from its corner, w, h, shape, color, inner, ice, fuse, crate, axis, key, lock, at }]
 *   shapes  [{ cells, lanes }]: lanes[pos] the ways out from there, [{ dir, exit, cells }] (cells: those it crosses);
 *           ways: the same as one list, [{ p, lane }]; edges: its cells that enter new ones on a step by 1, -1, W, -W
 * @param {import('./types').Layout} level
 * @returns {import('./types').Board}
 */
export function compile(level) {
  const errors = [], { rows = [], blocks: grid = [], kinds = [], exits: special = [] } = level;
  const H = rows.length, W = rows[0]?.length ?? 0, n = W * H;
  const wrong = (e) => /** @type {any} */ ({ errors: e });
  if (!H || W < 3 || H < 3 || W > MAX_SIDE || H > MAX_SIDE || rows.some((r) => r.length !== W) || grid.length !== H || grid.some((r) => r.length !== W)) return wrong(['size']);
  const floor = new Uint8Array(n), mat = new Uint8Array(n), paint = new Uint8Array(n), exitAt = new Int16Array(n).fill(-1);
  const text = rows.join('');
  const say = (e) => { if (!errors.includes(e)) errors.push(e); };
  for (let c = 0; c < n; c++) {
    const ch = text[c];
    if (isFloor(ch)) {
      const x = c % W, y = (c / W) | 0;
      if (!x || !y || x === W - 1 || y === H - 1) say('edge');
      floor[c] = 1;
      if (ch >= 'a' && ch <= 'g') mat[c] = ch.charCodeAt(0) - 96;
      else if (ch >= 't') paint[c] = ch.charCodeAt(0) - 115;
    } else if (ch !== '#' && !isExit(ch)) say('unknown');
  }

  const specs = new Map(special.map((s) => [s[0], readExit(s)])), exits = [];
  for (let c = 0; c < n; c++) {
    if (!isExit(text[c]) || exitAt[c] >= 0) continue;
    const spec = text[c] <= '7' ? { ...PLAIN_EXIT, color: +text[c] } : specs.get(text[c]);
    if (!spec) { say('unknown'); continue; }
    const cells = [], e = exits.length;
    for (let q = [c]; q.length;) {
      const at = q.pop();
      if (exitAt[at] === e) continue;
      exitAt[at] = e;
      cells.push(at);
      for (let d = 0; d < 4; d++) {
        const x = at % W + DX[d], y = ((at / W) | 0) + DY[d];
        if (x >= 0 && y >= 0 && x < W && y < H && text[y * W + x] === text[c]) q.push(y * W + x);
      }
    }
    cells.sort((a, b) => a - b);
    const across = cells.length > 1 ? cells[1] === cells[0] + 1 : [0, 2].some((d) => floor[cells[0] + DY[d] * W]);
    if (cells.some((at, i) => at !== cells[0] + i * (across ? 1 : W))) say('exitBent');
    // every cell of an exit has floor on the same side
    const open = (d) => cells.every((at) => { const x = at % W + DX[d], y = ((at / W) | 0) + DY[d]; return x >= 0 && y >= 0 && x < W && y < H && floor[y * W + x]; });
    if (!(across ? [0, 2] : [1, 3]).some(open)) say('exitLoose');
    if (spec.other === spec.color) say('unknown');
    if (spec.letter && exits.some((x) => x.letter === spec.letter)) say('exitTwice');
    exits.push({ ...spec, cells, across });
  }

  const found = new Map(), blockText = grid.join('');
  for (let c = 0; c < n; c++) {
    const ch = blockText[c];
    if (ch === '.') continue;
    if (!LETTERS.includes(ch)) { say('unknown'); continue; }
    if (!floor[c]) say('blockOff');
    if (!found.has(ch)) found.set(ch, []);
    found.get(ch).push(c);
  }
  const shapes = [], byShape = new Map(), blocks = [];
  if (kinds.length !== found.size || found.size > MAX_BLOCKS) say('unknown');
  for (const text of kinds) {
    const k = readKind(text), cells = k && found.get(k.letter);
    if (!cells || blocks.some((b) => b.letter === k.letter)) { say('unknown'); continue; }
    if (cells.length > MAX_CELLS) say('blockBig');
    if (!connected(cells, W)) say('blockSplit');
    const x0 = Math.min(...cells.map((c) => c % W)), y0 = Math.min(...cells.map((c) => (c / W) | 0));
    const w = Math.max(...cells.map((c) => c % W)) - x0 + 1, h = Math.max(...cells.map((c) => (c / W) | 0)) - y0 + 1;
    const at = y0 * W + x0, off = cells.map((c) => c - at), id = off.join();
    if (!byShape.has(id)) { byShape.set(id, shapes.length); shapes.push({ cells: off, w, h, lanes: [], ways: [], edges: [1, -1, W, -W].map((d) => off.filter((c) => !off.includes(c + d))) }); }
    if (!k.color && (k.inner || k.key || k.fuse)) say('stoneSpecial');
    if (k.crate && (k.color || k.ice || k.axis || k.lock)) say('unknown');
    if (cells.some((c) => mat[c] && mat[c] !== k.color)) say('blockMat');
    blocks.push({ ...k, cells: off, w, h, shape: byShape.get(id), at });
  }
  if (!blocks.some((b) => b.color)) say('noBlocks');
  if ((blocks.some((b) => b.lock) || exits.some((e) => e.lock)) && !blocks.some((b) => b.key)) say('noKey');
  const need = blocks.filter((b) => b.color).length;
  if (blocks.some((b) => (b.ice && b.ice >= need + (b.color ? 0 : 1)) || b.crate > need) || exits.some((e) => e.ice && e.ice >= need)) say('iceForever');
  if (errors.length) return wrong(errors);
  const B = { W, H, n, rows, floor, walls: Uint8Array.from(floor, (x) => (x ? 0 : 1)), mat, paint, exitAt, exits, blocks, shapes, need, keys: blocks.filter((b) => b.key).length,
    shutters: exits.some((e) => e.shutter), changes: exits.some((e) => e.other), counts: exits.some((e) => e.count), fuses: blocks.some((b) => b.fuse),
    paints: paint.some(Boolean), mats: mat.some(Boolean), layers: blocks.some((b) => b.inner) };
  for (const s of shapes) for (let p = 0; p < n; p++) {
    const lanes = lanesFrom(B, s, p);
    s.lanes.push(lanes);
    for (const lane of lanes ?? []) s.ways.push({ p, lane });
  }
  return B;
}

export function connected(cells, W) {
  const all = new Set(cells), q = [cells[0]];
  all.delete(cells[0]);
  while (q.length) {
    const c = q.pop();
    for (const [d, ok] of [[-W, true], [W, true], [-1, c % W > 0], [1, c % W < W - 1]]) if (ok && all.delete(c + d)) q.push(c + d);
  }
  return !all.size;
}

/**
 * The ways out for a shape at p: it touches an exit, and every cell of it can go straight on until it is through that
 * exit. Null when there is none (most places).
 */
function lanesFrom(B, shape, p) {
  const { W, floor, exitAt } = B, x0 = p % W, y0 = (p / W) | 0;
  if (x0 + shape.w > W || y0 + shape.h > B.H) return null;
  const own = new Set(shape.cells.map((o) => p + o));
  for (const c of own) if (!floor[c]) return null;
  let out = null;
  for (let d = 0; d < 4; d++) {
    const step = DY[d] * W + DX[d], swept = new Set();
    let exit = -1, touches = false, line = -1, ok = true;
    for (const c of own) {
      let a = c + step;
      while (floor[a]) { swept.add(a); a += step; }
      const at = d % 2 ? a % W : (a / W) | 0;
      if (exitAt[a] < 0 || (exit >= 0 && (exitAt[a] !== exit || at !== line))) { ok = false; break; }
      exit = exitAt[a];
      line = at;
      if (a === c + step) touches = true;
    }
    if (ok && touches && B.exits[exit].across === (d % 2 === 0)) (out ??= []).push({ dir: d, exit, cells: [...swept] });
  }
  return out;
}
