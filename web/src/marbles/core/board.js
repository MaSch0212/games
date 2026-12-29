// A Marbles level and its board. Plain JavaScript without DOM: the game, the solver, the generator, the server and the tools
// all use this file and play.js, so a level can be solved in the tools exactly when it can be solved in the game.
//
// A level is { rows, parts, covers, lanes, room }:
//   rows    the board, a string per row; the funnel is below the last one
//             #        nothing (wall)
//             .        an empty cell
//             1 to 9   a box of that colour: nine marbles
//             - |      the other half of a big box: of the box to the left of it, or above it (eighteen marbles)
//             =        a doubler, two cells side by side: every box above it in its two columns, however high, pours through it, twice the
//                      marbles (through two of them four times). It is a way for what lies above it
//             A to z   a cell with an entry in `parts`
//   parts   what each letter is: the letter, then either a box: its colour and in this order
//             +23      a mixed box: three marbles each of its colour and these two
//             o        a box with moon marbles: six of its colour and three moons, which no tray takes: they lie on the belt until
//                      those of all such boxes are there, then all go at once
//             ?        a mystery box: its colour shows once it is free
//             ^ > v <  only free when the cell on that side is
//             k1 k2 ks carries the key of chain 1 or 2, or a silver one for a locked tray
//             ka kb kc carries the ball of wool a, b or c, which lies over trays
//             ~        a chameleon: after every tap the colours of all that still stand move on by one, each to the next
//             *        a geode: bursts by itself once it is free
//             =B       tied to box B: both open together
//           or F and what gives out boxes, with their colours in order:
//             F^ F> Fv F<   a dispenser, onto the cell on that side
//             F+       a turntable, onto every cell beside it
//             F!       a chest: once it is free and there is room, throws all of them onto the nearest empty cells
//   covers  what lies over cells: kind, x, y, width, height (a digit each), a colon and its value
//             p0022:12 a plate, until 12 trays are filled
//             c0022:3  a crate, until 3 boxes beside it were opened
//             g0011:2  glass, the same, and what is behind it is seen
//             l0031:1  a chain, until the box with key 1 was opened
//             b0031:>  a bolt over a line of cells, until the cell beyond its end on that side is empty
//             d0021:x  a gate, shut (x) or open (o) at the start: every tap turns it; when nothing at all can be opened, it opens by itself
//             k0022:32 a parcel of colour 3, until 2 boxes of that colour were opened anywhere
//             r0031:>  a roller over a line of cells, its head at the end on that side: every box opened beside what is left of it winds it
//                      up by one cell from the other end, the head last
//             n2011:<<v a cat asleep on the cell, and the steps of its trail from there on: it goes one step with every tap, at the end of the trail
//                      back again, and on by itself when nothing but the box under it could be opened; nothing else is over its trail,
//                      which goes over empty cells and boxes that stand for themselves (one cat at most)
//             s0022:1234/4321   a double floor: once its cells are empty, the next boxes come up (this is under the cells, not over them)
//   lanes   the trays of each lane, the front one first: a colour, or two (1/2: a tray for three marbles of each); before it one of
//             ?        its colour shows at the front
//             !        locked, until there is a silver key
//             *        frozen: thaws at the front once two trays were filled in the lanes beside it (or none is left there)
//             A B C    under wool a, b or c, until the box with its ball was opened
//           and after it a letter that couples it with the tray of the same letter in a lane beside it
//   room    how many marbles the belt holds, in threes
export const COLORS = 9;
export const MAX_SIDE = 8, MAX_BOXES = 120, MAX_LANES = 5, ROOM = [2, 14];
/** Directions: up, right, down, left. */
export const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
export const ARROWS = '^>v<';
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
/** Marbles in a tray, trays a box fills. */
export const TRAY = 3, SETS = 3;
/** The moon marbles' number, after the colours; trays filled beside a frozen one until it thaws. */
export const MOON = COLORS + 1, ICE = 2;
/** What boxes carry: 1 and 2 a chain's key, 3 a silver one, from 4 on a ball of wool (4: a). */
const CARRIED = ' 12sabc';
/** What a box pours: [colour, threes]. @returns {[number, number][]} */
export const poursOf = (b, color = b.color) => (b.mix ? [[color, 1], [b.mix[0], 1], [b.mix[1], 1]] : b.moon ? [[color, 2], [MOON, 1]] : [[color, SETS]]);

const BOX = /^([A-Za-z])([1-9])(?:\+([1-9])([1-9])|(o))?(\?)?([\^>v<])?(?:k([12sabc]))?(~)?(\*)?(?:=([A-Za-z]))?$/, GIVER = /^([A-Za-z])F([\^>v<+!])([1-9]{1,9})$/;
const COVER = /^([pcglbsdkrn])(\d)(\d)([1-8])([1-8]):(.+)$/;
const COUNT = /^\d{1,3}$/;

/** What an entry of `parts` says, or null. Keys: 0 none, 1 and 2 a chain's, 3 silver, 4 to 6 balls of wool. @param {string} text @returns {import('./types').Part | null} */
export function readPart(text) {
  let m = BOX.exec(text);
  if (m) return { letter: m[1], color: Number(m[2]), mix: m[3] ? [Number(m[3]), Number(m[4])] : null, moon: !!m[5], hidden: !!m[6], arrow: m[7] ? ARROWS.indexOf(m[7]) : -1, key: m[8] ? CARRIED.indexOf(m[8]) : 0, swap: !!m[9], geode: !!m[10], tie: m[11] || '' };
  m = GIVER.exec(text);
  return m && { letter: m[1], gives: m[2] === '+' ? 'gear' : m[2] === '!' ? 'chest' : 'feeder', dir: ARROWS.indexOf(m[2]), colors: [...m[3]].map(Number) };
}
export const writePart = (p) => p.letter + (p.gives
  ? 'F' + (p.gives === 'gear' ? '+' : p.gives === 'chest' ? '!' : ARROWS[p.dir]) + p.colors.join('')
  : p.color + (p.mix ? '+' + p.mix.join('') : p.moon ? 'o' : '') + (p.hidden ? '?' : '') + (p.arrow >= 0 ? ARROWS[p.arrow] : '') + (p.key ? 'k' + CARRIED[p.key] : '') + (p.swap ? '~' : '') + (p.geode ? '*' : '') + (p.tie ? '=' + p.tie : ''));

/** What an entry of `covers` says: { kind, x, y, w, h, count, key, dir, layers, steps }, or null. @param {string} text @returns {import('./types').CoverPart | null} */
export function readCover(text) {
  const m = COVER.exec(text);
  if (!m) return null;
  const [, kind, x, y, w, h, value] = m, c = { kind, x: +x, y: +y, w: +w, h: +h, count: 0, key: 0, dir: -1, layers: [], color: 0, shut: false, steps: [] };
  if (kind === 'p' || kind === 'c' || kind === 'g') { if (!COUNT.test(value) || !+value) return null; c.count = +value; }
  else if (kind === 'l') { if (value !== '1' && value !== '2') return null; c.key = +value; }
  else if (kind === 'n') { if (c.w * c.h !== 1 || !/^[\^>v<]{1,7}$/.test(value)) return null; c.steps = [...value].map((s) => ARROWS.indexOf(s)); }
  else if (kind === 'd') { if (value !== 'x' && value !== 'o') return null; c.shut = value === 'x'; }
  else if (kind === 'k') { if (!/^[1-9]{2}$/.test(value)) return null; c.color = +value[0]; c.count = +value[1]; }
  else if (kind === 'b' || kind === 'r') { c.dir = value.length === 1 ? ARROWS.indexOf(value) : -1; if (c.dir < 0 || (c.dir % 2 ? c.h : c.w) !== 1) return null; }
  else { c.layers = value.split('/'); if (c.layers.length > 4 || c.layers.some((l) => l.length !== c.w * c.h || !/^[1-9]+$/.test(l))) return null; }
  return c;
}
export const writeCover = (c) => `${c.kind}${c.x}${c.y}${c.w}${c.h}:${c.kind === 'l' ? c.key : c.kind === 'b' || c.kind === 'r' ? ARROWS[c.dir] : c.kind === 's' ? c.layers.join('/') : c.kind === 'n' ? c.steps.map((d) => ARROWS[d]).join('') : c.kind === 'd' ? (c.shut ? 'x' : 'o') : c.kind === 'k' ? `${c.color}${c.count}` : c.count}`;

/** The places a cover lies over, from the left and the top, [x, y]; a cat's trail from its start. @returns {[number, number][]} */
export function placesOf(k) {
  if (k.kind !== 'n') return Array.from({ length: k.w * k.h }, (_, i) => [k.x + (i % k.w), k.y + Math.floor(i / k.w)]);
  const out = [[k.x, k.y]];
  for (const d of k.steps) { const [x, y] = out.at(-1); out.push([x + DX[d], y + DY[d]]); }
  return /** @type {[number, number][]} */ (out);
}

/** The trays of a lane, or null: { color, two, hidden, lock, ice, wool, link } (two: its other colour, 0: none; wool: 1 to 3, 0: none). */
export function readLane(text) {
  const out = [], form = /([?!*ABC]?)([1-9])(?:\/([1-9]))?([a-z]?)/y;
  while (form.lastIndex < text.length) { const m = form.exec(text); if (!m) return null; out.push({ color: +m[2], two: +(m[3] ?? 0), hidden: m[1] === '?', lock: m[1] === '!', ice: m[1] === '*', wool: Math.max(0, ' ABC'.indexOf(m[1] || ' ')), link: m[4] }); }
  return out;
}
export const writeLane = (trays) => trays.map((t) => (t.hidden ? '?' : t.lock ? '!' : t.ice ? '*' : t.wool ? ' ABC'[t.wool] : '') + t.color + (t.two ? '/' + t.two : '') + (t.link || '')).join('');

/**
 * A level made ready for play and search, or { errors } when it is none (their names: strings.ts `err.*`).
 * `free`: without its lanes, as if every tray were there when it is needed (the generator tries out boards that way).
 * `now`: only by today's rules. Else a level made before 2026-12-29 whose trays fit only the doubler of that time is played by it
 * (`legacy`: it doubled the box right above it alone, and was a way for no other).
 * @param {import('./types').Layout} level @returns {import('./types').Board}
 */
export function compile(level, { free = false, now = free } = {}) {
  const errors = new Set(), H = level.rows.length, W = level.rows[0]?.length ?? 0, n = W * H;
  if (!W || !H || W > MAX_SIDE || H > MAX_SIDE || level.rows.some((r) => r.length !== W)) return /** @type {any} */ ({ errors: ['size'] });
  const text = level.rows.join(''), solid = new Uint8Array(n), wall = new Uint8Array(n), tube = new Uint8Array(n), at0 = new Uint8Array(n);
  const boxes = [], givers = [], ties = [], byLetter = new Map(), parts = new Map(), halves = [], swaps = [];
  for (const p of level.parts) { const r = readPart(p); if (!r || parts.has(r.letter)) errors.add('parts'); else parts.set(r.letter, r); }
  const plain = (color, cell) => ({ color, mix: null, moon: false, cell, hidden: false, arrow: -1, key: 0, geode: false, tie: -1, swap: -1, half: -1 });
  const add = (b) => { boxes.push(b); return boxes.length - 1; };
  for (let c = 0; c < n; c++) {
    const ch = text[c];
    if (ch === '.') continue;
    if (ch === '-' || ch === '|') { at0[c] = 1; halves.push(c); continue; }
    if (ch >= '1' && ch <= '9') { at0[c] = 2 + add(plain(+ch, c)); continue; }
    solid[c] = at0[c] = 1;
    if (ch === '#') { wall[c] = 1; continue; }
    if (ch === '=') { tube[c] = 1; continue; }
    const p = parts.get(ch);
    if (!p || byLetter.has(ch)) { errors.add('parts'); continue; }
    if (p.gives) { byLetter.set(ch, -1); givers.push({ kind: p.gives, cell: c, dir: p.dir, colors: p.colors, first: 0 }); continue; }
    solid[c] = 0;
    const b = add({ ...plain(p.color, c), mix: p.mix, moon: p.moon, hidden: p.hidden, arrow: p.arrow, key: p.key, geode: p.geode });
    at0[c] = 2 + b;
    byLetter.set(ch, b);
    if (p.swap) { boxes[b].swap = swaps.length; swaps.push(b); }
    if (p.tie) ties.push([b, p.tie]);
  }
  if (byLetter.size !== parts.size) errors.add('parts');
  for (const c of halves) {
    const o = text[c] === '-' ? (c % W ? c - 1 : -1) : c - W, b = o >= 0 && at0[o] >= 2 ? boxes[at0[o] - 2] : null;
    if (!b || b.half >= 0 || b.geode || b.mix || b.moon || b.swap >= 0 || parts.get(text[o])?.tie ) errors.add('big'); else b.half = c;
  }
  // (a single one would never change)
  if (swaps.length === 1 || swaps.some((b) => boxes[b].geode)) errors.add('swap');
  // three colours, and nothing that shows or changes one of them; moons of a single box would never wait
  if (boxes.some((b) => b.mix && (new Set([b.color, ...b.mix]).size < 3 || b.geode || b.swap >= 0))) errors.add('mixed');
  const moons = boxes.filter((b) => b.moon);
  if (moons.length === 1 || moons.some((b) => b.geode || b.swap >= 0)) errors.add('moon');
  for (const [b, letter] of ties) {
    const o = byLetter.get(letter), other = o >= 0 && boxes[o];
    if (!other || o === b || boxes[b].geode || Math.abs((other.cell % W) - (boxes[b].cell % W)) + Math.abs(Math.floor(other.cell / W) - Math.floor(boxes[b].cell / W)) !== 1) errors.add('tied');
    else boxes[b].tie = o;
  }
  if (ties.some(([b]) => boxes[b].tie >= 0 && boxes[boxes[b].tie].tie !== b)) errors.add('tied');
  for (let c = 0; c < n; c++) if (tube[c]) { // in pairs from the left
    if ((c + 1) % W === 0 || !tube[c + 1]) { errors.add('tube'); break; }
    c++;
  }
  // the boxes given out later, after those that stand there
  for (const g of givers) { g.first = boxes.length; for (const color of g.colors) add(plain(color, -1)); }
  const covers = [], over = new Uint8Array(n);
  for (const t of level.covers) {
    const k = readCover(t);
    if (!k || k.x + k.w > W || k.y + k.h > H) { errors.add('covers'); continue; }
    const places = placesOf(k), cells = places.map(([x, y]) => y * W + x);
    if (k.kind === 'n' && (covers.some((o) => o.kind === 'n') || new Set(cells).size < cells.length || places.some(([x, y]) => x < 0 || y < 0 || x >= W || y >= H) || cells.some((c) => solid[c] || (at0[c] === 1) || (at0[c] > 1 && (boxes[at0[c] - 2].half >= 0 || boxes[at0[c] - 2].tie >= 0))))) { errors.add('cat'); continue; }
    if (cells.some((c) => over[c]) || cells.some((c) => (k.kind === 's' ? at0[c] < 2 : wall[c]))) errors.add('covers');
    const cover = { ...k, cells, target: -1, beside: new Uint8Array(n), rank: new Uint8Array(n), first: 0 };
    covers.push(cover);
    for (const c of cells) {
      over[c] = covers.length;
      for (let d = 0; d < 4; d++) { const o = step(c, d, W, H); if (o >= 0 && !cells.includes(o)) cover.beside[o] = 1; }
    }
    if (k.kind === 'r') (k.dir === 0 || k.dir === 3 ? cells : [...cells].reverse()).forEach((c, i) => { cover.rank[c] = i; }); // from its head on
    if (k.kind === 'b') { // a cell must be there (or the funnel, below the last row: that would be open from the start)
      const end = k.dir === 0 || k.dir === 3 ? cells[0] : cells.at(-1);
      cover.target = step(end, k.dir, W, H);
      if (cover.target < 0 || solid[cover.target]) errors.add('covers');
    }
    if (k.kind === 's') { cover.first = boxes.length; for (const l of k.layers) for (const ch of l) add(plain(+ch, -1)); }
  }
  for (const b of boxes) if (b.half >= 0 && over[b.cell] !== over[b.half]) errors.add('big');
  // a tie or a double floor that is half under a cover cannot be told apart from one that is not
  for (const b of boxes) if (b.tie >= 0 && over[b.cell] !== over[boxes[b.tie].cell]) errors.add('tied');
  for (const key of [1, 2]) if (covers.some((k) => k.key === key) !== boxes.some((b) => b.key === key)) errors.add('keys');
  if (boxes.length > MAX_BOXES) errors.add('many');
  if (!boxes.length) errors.add('none');

  const lanes = [];
  // how many times the marbles of a box in each cell come out: twice for every doubler below it (more than four of them count as four)
  let times = new Uint8Array(n).fill(1), legacy = false;
  for (let c = n - W - 1; c >= 0; c--) times[c] = Math.min(16, times[c + W] * (tube[c + W] ? 2 : 1));
  const before = Uint8Array.from(times, (_, c) => (tube[c + W] ? 2 : 1));
  // above a doubler nobody could say how many trays of which colour chameleons need, and a big box would be half above it
  const above = (by) => [...(boxes.some((b) => b.half >= 0 && (by[b.cell] > 1 || by[b.half] > 1)) ? ['big'] : []), ...(swaps.some((b) => by[boxes[b].cell] > 1) ? ['swap'] : [])];
  if (!free) {
    if (!level.lanes.length || level.lanes.length > MAX_LANES) errors.add('lanes');
    for (const l of level.lanes) { const r = readLane(l); if (!r) errors.add('lanes'); lanes.push((r ?? []).map((t) => ({ color: t.color, two: t.two, hidden: t.hidden, lock: t.lock, ice: t.ice, wool: t.wool, tag: t.link, lane: -1, other: -1 }))); }
    if (lanes.some((l) => l.some((t) => t.color === t.two))) errors.add('lanes');
    const tags = new Map();
    lanes.forEach((l, i) => l.forEach((t, j) => { if (t.tag) (tags.get(t.tag) ?? tags.set(t.tag, []).get(t.tag)).push([i, j]); }));
    for (const pair of tags.values()) {
      if (pair.length !== 2 || Math.abs(pair[0][0] - pair[1][0]) !== 1) { errors.add('coupled'); continue; }
      const [[a, i], [b, j]] = pair;
      Object.assign(lanes[a][i], { lane: b, other: j }); Object.assign(lanes[b][j], { lane: a, other: i });
    }
    if (!(level.room >= ROOM[0] && level.room <= ROOM[1])) errors.add('room');
    if (boxes.filter((b) => b.key === 3).length !== lanes.flat().filter((t) => t.lock).length) errors.add('locks');
    for (const w of [1, 2, 3]) if (boxes.some((b) => b.key === w + 3) !== lanes.some((l) => l.some((t) => t.wool === w))) errors.add('wool');
  }
  if (!errors.size) {
    // as many trays as marbles of every colour
    const wrong = (by) => {
      const out = above(by);
      if (free || out.length) return out;
      const need = supply({ W, H, n, boxes, times: by, givers, covers });
      for (const l of lanes) for (const t of l) { need[t.color]--; if (t.two) need[t.two]--; }
      return need.some((k) => k) ? ['trays'] : out;
    };
    const bad = wrong(times);
    if (bad.length && !now && !wrong(before).length) { times = before; legacy = true; } else for (const e of bad) errors.add(e);
  }
  if (errors.size) return /** @type {any} */ ({ errors: [...errors] });
  // for a doubler's cells: the first one above them that is none, or -1
  const past = legacy || !tube.some(Boolean) ? null : Int8Array.from(tube, (t, c) => { while (c >= 0 && tube[c]) c -= W; return t && c >= 0 ? c : -1; });
  const L = lanes.length, belt = 5, pos = belt + MOON + 1, open = pos + L, cov = open + L, giv = cov + covers.length, hue = giv + givers.length, cells = hue + swaps.length;
  return /** @type {any} */ ({
    W, H, n, rows: level.rows, wall, solid, tube, times, legacy, past, at0, boxes, givers, covers, over, lanes, L, free, room: free ? 99 : level.room,
    silver: 0, keys: 1, count: 2, out: 4, belt, pos, open, cov, giv, hue, swaps, cells, size: cells + n,
    geodes: boxes.some((b) => b.geode), chests: givers.some((g) => g.kind === 'chest'), gates: covers.some((k) => k.kind === 'd'), cat: covers.findIndex((k) => k.kind === 'n'),
    moons: boxes.reduce((s, b) => s + (b.moon ? (b.cell < 0 ? 1 : times[b.cell]) : 0), 0), icy: lanes.some((l) => l.some((t) => t.ice)),
    near: Array.from({ length: n }, (_, c) => [0, 1, 2, 3].map((d) => step(c, d, W, H))),
  });
}

/** The cell beside c, or -1. */
export function step(c, d, W, H) {
  const x = (c % W) + DX[d], y = Math.floor(c / W) + DY[d];
  return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
}

/** How many trays each colour needs. Boxes that come up above a doubler count twice too: only where none can lie there or elsewhere by chance (chests and turntables keep off, play.js). */
export function supply(B) {
  const need = new Array(COLORS + 1).fill(0);
  const put = (color, c, sets = SETS) => { need[color] += sets * (c >= 0 ? B.times[c] : 1); };
  for (const b of B.boxes) if (b.cell >= 0) { for (const [color, sets] of poursOf(b)) if (color !== MOON) put(color, b.cell, sets); if (b.half >= 0) put(b.color, -1); }
  for (const g of B.givers) g.colors.forEach((color) => put(color, g.kind === 'feeder' ? step(g.cell, g.dir, B.W, B.H) : -1));
  for (const k of B.covers) if (k.kind === 's') for (const l of k.layers) [...l].forEach((ch, i) => put(+ch, k.cells[i]));
  return need;
}

/**
 * A level without the outer rows and columns that are all wall (its boxes keep their numbers); null when there is nothing but wall.
 * @template {import('./types').Layout} T @param {T} level @returns {T | null}
 */
export function trimmed(level) {
  const ys = level.rows.flatMap((r, y) => (/[^#]/.test(r) ? [y] : [])), y0 = ys[0];
  if (y0 === undefined) return null;
  const x0 = Math.min(...ys.map((y) => level.rows[y].search(/[^#]/))), x1 = Math.max(...ys.map((y) => level.rows[y].replace(/#+$/, '').length));
  return { ...level, rows: level.rows.slice(y0, ys.at(-1) + 1).map((r) => r.slice(x0, x1)), covers: level.covers.map((c) => { const k = readCover(c); return k ? writeCover({ ...k, x: k.x - x0, y: k.y - y0 }) : c; }) };
}
