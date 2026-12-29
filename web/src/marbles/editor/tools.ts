// What the editor's tools do to a level. The level stands on a sheet as large as a board may be, at its lower edge (the funnel is
// there) and in the middle, all wall but for what is drawn; `cropped` is the level itself. Its trays are dealt by
// the app (`dealt`), so they always fit the boxes; what the player does with them is in trays.ts. Nothing here changes a level: each function answers a new one, or the same when nothing happens.
import { COLORS, compile, DX, DY, LETTERS, MAX_BOXES, MAX_SIDE, placesOf, readCover, readLane, readPart, trimmed, writeCover, writePart } from '../core/board.js';
import { dealTo } from '../core/generator.js';
import type { BoxPart, CoverKind, CoverPart, GiverPart, Layout, Part } from '../core/types';
import type { TrayTool } from './trays';

export type FieldTool = 'box' | 'empty' | 'tube' | 'feeder' | 'gear' | 'chest' | 'erase';
export type BoxTool = 'hidden' | 'arrow' | 'key' | 'ball' | 'tied' | 'geode' | 'chameleon' | 'big' | 'mixed' | 'moon';
export type CoverTool = 'plate' | 'crate' | 'glass' | 'chain' | 'bolt' | 'stack' | 'gate' | 'parcel' | 'roller' | 'cat';
export type ToolId = FieldTool | BoxTool | CoverTool | TrayTool;
/** Those with a picture of a little level: all but the eraser and the tray tools. */
export type DrawnTool = Exclude<ToolId, 'erase' | TrayTool>;
export const FIELD: FieldTool[] = ['box', 'empty', 'tube', 'feeder', 'gear', 'chest', 'erase'];
export const ON_BOXES: BoxTool[] = ['hidden', 'arrow', 'key', 'tied', 'geode', 'chameleon', 'big', 'mixed', 'moon', 'ball'];
export const COVERS: CoverTool[] = ['plate', 'crate', 'glass', 'chain', 'bolt', 'stack', 'gate', 'parcel', 'roller', 'cat'];
/** Those the chosen colour is for. */
export const COLOURED: ToolId[] = ['box', 'feeder', 'gear', 'chest', 'stack', 'parcel', 'mixed'];
export const isTap = (id: ToolId): id is BoxTool | 'feeder' | 'gear' | 'chest' => (ON_BOXES as string[]).includes(id) || id === 'feeder' || id === 'gear' || id === 'chest';
const isCover = (id: ToolId): id is CoverTool => (COVERS as string[]).includes(id);
const KIND: Record<CoverTool, CoverKind> = { plate: 'p', crate: 'c', glass: 'g', chain: 'l', bolt: 'b', stack: 's', gate: 'd', parcel: 'k', roller: 'r', cat: 'n' };

/** Side of the sheet. */
export const N = MAX_SIDE;
export const COLOUR_IDS = Array.from({ length: COLORS }, (_, i) => `${i + 1}`);
/** The least cells a board needs for Generate; the most boxes one dispenser holds. */
export const MIN_FILL = 9, MOST_GIVEN = 9;
const MOST_PLATE = 60, MOST_CRATE = 9;
const xOf = (c: number) => c % N, yOf = (c: number) => Math.floor(c / N);
const at = (l: Layout, c: number) => l.rows[yOf(c)]![xOf(c)]!;
const put = (l: Layout, c: number, ch: string): Layout => ({ ...l, rows: l.rows.map((r, y) => (y === yOf(c) ? r.slice(0, xOf(c)) + ch + r.slice(xOf(c) + 1) : r)) });
const partOf = (l: Layout, ch: string): Part | null => readPart(l.parts.find((p) => p[0] === ch) ?? '') as Part | null;
export const partAt = (l: Layout, c: number) => partOf(l, at(l, c));
const isGiver = (p: Part | null): p is GiverPart => !!p?.gives;
/** The box in a cell, plain or not. */
export function boxAt(l: Layout, c: number): BoxPart | null {
  const ch = at(l, c), p = partOf(l, ch);
  return /[1-9]/.test(ch) ? { letter: '', color: Number(ch), mix: null, moon: false, hidden: false, arrow: -1, key: 0, swap: false, geode: false, tie: '' } : p && !isGiver(p) ? p : null;
}
/** The other cell of a big box, or -1; the cell a big box is written in, for either of its two. */
export const halfOf = (l: Layout, c: number) => (xOf(c) < N - 1 && at(l, c + 1) === '-' ? c + 1 : yOf(c) < N - 1 && at(l, c + N) === '|' ? c + N : -1);
const wholeOf = (l: Layout, c: number) => (at(l, c) === '-' ? c - 1 : at(l, c) === '|' ? c - N : c);
const coversOf = (l: Layout) => l.covers.flatMap((s) => { const k = readCover(s) as CoverPart | null; return k ? [k] : []; });
/** The cells a cover lies over; a cat's trail in its order. */
const cellsOf = (k: Pick<CoverPart, 'x' | 'y' | 'w' | 'h'> & Partial<Pick<CoverPart, 'kind' | 'steps'>>) => placesOf(k).map(([x, y]) => y * N + x);
const over = (k: CoverPart, c: number) => cellsOf(k).includes(c);
/** Whether a cat's trail may go over a cell: an empty one, or a box that stands for itself; one outside becomes empty. */
const walkable = (l: Layout, c: number) => '.#'.includes(at(l, c)) || (!!boxAt(l, c) && !boxAt(l, c)!.tie && halfOf(l, c) < 0);
export const coverAt = (l: Layout, c: number) => coversOf(l).find((k) => over(k, c));

/** Only what is on the board keeps its entry; half a box is none; a cover needs its cells, a double floor its boxes. (On the sheet.) */
function tidy(l: Layout): Layout {
  for (let c = 0; c < N * N; c++) if ('-|'.includes(at(l, c)) && !boxAt(l, wholeOf(l, c))) l = put(l, c, '.');
  const text = l.rows.join('');
  let parts = l.parts.filter((p) => text.includes(p[0]!));
  parts = parts.map((s) => { const p = readPart(s) as Part; return !isGiver(p) && p.tie && !parts.some((x) => x[0] === p.tie && x.endsWith(`=${p.letter}`)) ? writePart({ ...p, tie: '' }) : s; });
  // a box that lost its last extra is a digit again
  const bare = parts.filter((p) => /^[A-Za-z][1-9]$/.test(p)), rows = bare.length ? l.rows.map((r) => r.replace(/[A-Za-z]/g, (ch) => bare.find((p) => p[0] === ch)?.[1] ?? ch)) : l.rows;
  const next = { ...l, rows, parts: bare.length ? parts.filter((p) => !bare.includes(p)) : parts };
  return { ...next, covers: coversOf(l).filter((k) => cellsOf(k).every((c) => (k.kind === 's' ? !!boxAt(next, c) : k.kind === 'n' ? at(next, c) !== '#' && walkable(next, c) : at(next, c) !== '#'))).map(writeCover) };
}
/** Puts a box or a dispenser into its cell: a plain box is a digit, everything else has an entry. Null: no letter left. */
function setPart(l: Layout, c: number, p: Part): Layout | null {
  const plain = !isGiver(p) && !p.mix && !p.moon && !p.hidden && p.arrow < 0 && !p.key && !p.swap && !p.geode && !p.tie;
  const own = partAt(l, c)?.letter, rest = l.parts.filter((x) => x[0] !== own);
  if (plain) return tidy({ ...put(l, c, `${p.color}`), parts: rest });
  const letter = own ?? [...LETTERS].find((x) => !l.parts.some((y) => y[0] === x));
  return letter ? tidy({ ...put(l, c, letter), parts: [...rest, writePart({ ...p, letter })].sort() }) : null;
}

const NONE: Layout = { rows: Array.from({ length: N }, () => '#'.repeat(N)), parts: [], covers: [], lanes: [], room: 9 };
/** What a new level starts with: a board of 4 by 4, all of it empty. */
export const blank = (): Layout => sheetOf({ ...NONE, rows: Array.from({ length: 4 }, () => '....') });

function moved(l: Layout, w: number, h: number, dx: number, dy: number): Layout {
  const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => l.rows[y - dy]?.[x - dx] ?? '#').join(''));
  return { rows, parts: [...l.parts], covers: coversOf(l).map((k) => writeCover({ ...k, x: k.x + dx, y: k.y + dy })), lanes: [...l.lanes], room: l.room };
}
/** A level on the sheet: its last row on the last one. */
export const sheetOf = (l: Layout): Layout => { const w = l.rows[0]?.length ?? 0; return moved(l, N, N, Math.floor((N - w) / 2), N - l.rows.length); };
/** The level on the sheet without the wall it does not need. */
export const cropped = (l: Layout): Layout => trimmed(l) ?? { ...NONE, rows: ['.'], room: l.room };
export const cellCount = (l: Layout) => [...l.rows.join('')].filter((ch) => ch !== '#').length;

// ---- strokes ----

/** What a stroke goes on doing after its first cell. */
export type Stroke = { tool: FieldTool | CoverTool; color: number; from?: number; base?: Layout; erases?: 'cover' | 'box' | 'cell'; done?: boolean; /** a cat's */ trail?: number[] };
export type Drawn = { level: Layout; stroke: Stroke; full?: boolean };

/** Takes a cell's doubler or big box away whole. */
function clearCell(l: Layout, c: number, ch: string): Layout {
  let next = wholeOf(l, c) === c ? l : put(l, wholeOf(l, c), '.');
  const half = halfOf(l, c);
  if (half >= 0) next = put(next, half, '.');
  if (at(l, c) === '=') {
    // which one is its other half: counted from the left end of the row's run
    let left = xOf(c);
    while (left > 0 && l.rows[yOf(c)]![left - 1] === '=') left--;
    const mate = (xOf(c) - left) % 2 ? c - 1 : c + 1;
    next = put(next, mate, '.');
  }
  return tidy(put(next, c, ch));
}
function drawBox(l: Layout, s: Stroke, c: number): Drawn {
  c = wholeOf(l, c);
  const box = boxAt(l, c);
  if (box?.color === s.color) return { level: l, stroke: s };
  // (painted in one of its other two colours, a mixed box trades them)
  const mix = box?.mix?.map((k) => (k === s.color ? box.color : k)) ?? null;
  if (!box && boxCount(l) >= MAX_BOXES) return { level: l, stroke: s, full: true };
  return { level: (box && setPart(l, c, { ...box, color: s.color, mix })) || clearCell(l, c, `${s.color}`), stroke: s };
}
function erase(l: Layout, s: Stroke, c: number): Drawn {
  const k = coverAt(l, c), ch = at(l, c);
  // the first cell says what goes: covers, what stands there, or the cells
  const erases = s.erases ?? (k ? 'cover' : ch === '#' ? undefined : ch === '.' ? 'cell' : 'box'), stroke = { ...s, erases };
  if (erases === 'cover' && k) return { level: { ...l, covers: l.covers.filter((x) => x !== writeCover(k)) }, stroke };
  if (erases === 'box' && ch !== '#' && ch !== '.' && !k) return { level: clearCell(l, c, '.'), stroke };
  if (erases === 'cell' && ch === '.' && !k) return { level: clearCell(l, c, '#'), stroke };
  return { level: l, stroke };
}
/** A cat and its trail, cell by cell; there is only one. From a single cell it goes to one beside it, so it always has a way. */
function drawCat(l: Layout, s: Stroke, c: number, first: boolean): Drawn {
  if (s.done) return { level: l, stroke: s };
  if (first) {
    const k = coverAt(l, c);
    if (k?.kind === 'n') { // it starts from the other end
      const cells = cellsOf(k), end = cells.at(-1)!, back = { ...k, x: xOf(end), y: yOf(end), steps: [...k.steps].reverse().map((d) => (d + 2) % 4) };
      return { level: { ...l, covers: l.covers.map((x) => (x === writeCover(k) ? writeCover(back) : x)) }, stroke: { ...s, done: true } };
    }
    if (!walkable(l, c)) return { level: l, stroke: { ...s, done: true } };
  }
  const base = s.base ?? l, beside = (o: number) => [1, 2, 3, 0].flatMap((d) => { const x = xOf(o) + DX[d]!, y = yOf(o) + DY[d]!; return x < 0 || y < 0 || x >= N || y >= N ? [] : [y * N + x]; });
  let trail = s.trail ?? [c];
  while (trail.at(-1) !== c) { // (a fast pointer leaves cells out)
    const o = trail.at(-1)!, dx = xOf(c) - xOf(o), dy = yOf(c) - yOf(o), next = Math.abs(dx) >= Math.abs(dy) ? o + Math.sign(dx) : o + Math.sign(dy) * N, was = trail.indexOf(next);
    if (was >= 0) trail = trail.slice(0, was + 1); // back the way it came
    else if (trail.length > 7 || !walkable(base, next)) break;
    else trail = [...trail, next];
  }
  const near = beside(trail[0]!).filter((o) => walkable(base, o)), way = trail.length > 1 ? trail : [...trail, ...[near.find((o) => at(base, o) !== '#') ?? near[0]].flatMap((o) => (o === undefined ? [] : [o]))];
  const stroke = { ...s, base, trail };
  if (way.length < 2) return { level: base, stroke };
  let next = base;
  for (const o of way) if (at(next, o) === '#') next = clearCell(next, o, '.');
  const steps = way.slice(1).map((o, i) => [0, 1, 2, 3].find((d) => DX[d]! + DY[d]! * N === o - way[i]!)!);
  const k: CoverPart = { kind: 'n', x: xOf(way[0]!), y: yOf(way[0]!), w: 1, h: 1, count: 0, color: 0, shut: false, key: 0, dir: -1, layers: [], steps };
  return { level: { ...next, covers: [...coversOf(next).filter((x) => x.kind !== 'n' && !way.some((o) => over(x, o))), k].map(writeCover) }, stroke };
}
/** A cover of the chosen kind there is changed instead: its number, its lock, its side, the colour of a box below. */
function changed(l: Layout, k: CoverPart, color: number, c: number, down: boolean): Layout {
  const next = { ...k }, cycle = (n: number, by: number, most: number) => { const m = n + (down ? -by : by); return m > most ? by : m < by ? most : m; };
  if (k.kind === 'p') next.count = cycle(k.count, 3, MOST_PLATE);
  else if (k.kind === 'c') next.count = cycle(k.count, 1, MOST_CRATE);
  else if (k.kind === 'd') next.shut = !k.shut;
  else if (k.kind === 'k') { if (k.color !== color) next.color = color; else next.count = cycle(k.count, 1, MOST_CRATE); }
  else if (k.kind === 'l') next.key = 3 - k.key;
  else if (k.kind === 'b' || k.kind === 'r') next.dir = k.w * k.h === 1 ? (k.dir + 1) % 4 : (k.dir + 2) % 4;
  else if (k.kind === 's') { const i = cellsOf(k).indexOf(c); next.layers = k.layers.map((x, n) => (n ? x : x.slice(0, i) + color + x.slice(i + 1))); }
  return { ...l, covers: l.covers.map((x) => (x === writeCover(k) ? writeCover(next) : x)) };
}
function drawCover(l: Layout, s: Stroke, c: number, first: boolean, down: boolean): Drawn {
  if (s.done) return { level: l, stroke: s };
  const kind = KIND[s.tool as CoverTool];
  if (first) {
    const k = coverAt(l, c);
    if (k?.kind === kind) return { level: changed(l, k, s.color, c, down), stroke: { ...s, done: true } };
  }
  const from = s.from ?? c, base = s.base ?? l, stroke = { ...s, from, base };
  let x = Math.min(xOf(from), xOf(c)), y = Math.min(yOf(from), yOf(c)), w = Math.abs(xOf(from) - xOf(c)) + 1, h = Math.abs(yOf(from) - yOf(c)) + 1;
  if (kind === 'b' || kind === 'r') { if (w >= h) { y = yOf(from); h = 1; } else { x = xOf(from); w = 1; } } // a bolt or a roller is a line
  let next = base;
  const cells = cellsOf({ x, y, w, h });
  if (kind === 's') for (const o of cells) if (wholeOf(next, o) !== o) next = tidy(put(next, o, `${s.color}`)); // a floor lies under boxes of one place
  for (const o of cells) if (kind === 's' ? !boxAt(next, o) : at(next, o) === '#') next = clearCell(next, o, kind === 's' ? `${s.color}` : '.');
  const k: CoverPart = { kind, x, y, w, h, count: kind === 'p' ? 3 : kind === 'c' || kind === 'g' || kind === 'k' ? 2 : 0, color: kind === 'k' ? s.color : 0, shut: kind === 'd', key: kind === 'l' ? 1 : 0, dir: kind === 'b' || kind === 'r' ? (w > 1 ? 3 : h > 1 ? 0 : 1) : -1, layers: kind === 's' ? [`${s.color}`.repeat(w * h)] : [], steps: [] };
  const free = coversOf(next).filter((o) => !cells.some((q) => over(o, q)));
  return { level: { ...next, covers: [...free, k].map(writeCover) }, stroke };
}
/** One cell of a stroke. `down`: the right button. */
export function draw(l: Layout, s: Stroke, c: number, first: boolean, down = false): Drawn {
  if (s.tool === 'cat') return drawCat(l, s, c, first);
  if (isCover(s.tool)) return drawCover(l, s, c, first, down);
  switch (s.tool) {
    case 'box': return drawBox(l, s, c);
    case 'erase': return erase(l, s, c);
    case 'tube': {
      const x = Math.min(xOf(c), N - 2), a = yOf(c) * N + x;
      if (!first || at(l, a) === '=' || at(l, a + 1) === '=') return { level: l, stroke: s };
      return { level: tidy(put(put(l, a, '='), a + 1, '=')), stroke: s };
    }
    default: return { level: at(l, c) === '.' ? l : at(l, c) === '#' ? tidy(put(l, c, '.')) : l, stroke: s };
  }
}

// ---- taps ----

/** A tap with an extra; null: there is nothing there that can have it; 'full': no more fit. `down`: the right button takes back. */
export function tap(l: Layout, tool: BoxTool | 'feeder' | 'gear' | 'chest', color: number, c: number, down = false): Layout | 'full' | null {
  c = wholeOf(l, c);
  const part = partAt(l, c), giver = isGiver(part) ? part : null;
  if (tool === 'feeder' || tool === 'gear' || tool === 'chest') {
    if (giver?.gives === tool) {
      if (down) return giver.colors.length > 1 ? setPart(l, c, { ...giver, colors: giver.colors.slice(0, -1) }) : clearCell(l, c, '.');
      return giver.colors.length >= MOST_GIVEN ? 'full' : setPart(l, c, { ...giver, colors: [...giver.colors, color] });
    }
    return down ? null : setPart(clearCell(l, c, '.'), c, { letter: '', gives: tool, dir: tool === 'feeder' ? 2 : -1, colors: [color] }) ?? 'full';
  }
  if (tool === 'arrow' && giver?.gives === 'feeder') return setPart(l, c, { ...giver, dir: (giver.dir + (down ? 3 : 1)) % 4 });
  const box = boxAt(l, c);
  if (!box) return null;
  const set = (p: Partial<BoxPart>) => setPart(l, c, { ...box, ...p }) ?? 'full';
  switch (tool) {
    case 'hidden': return set({ hidden: !box.hidden });
    case 'geode': return halfOf(l, c) >= 0 ? null : set({ geode: !box.geode, swap: false, tie: '', mix: null, moon: false });
    case 'chameleon': return halfOf(l, c) >= 0 ? null : set({ swap: !box.swap, geode: false, mix: null, moon: false });
    case 'moon': return halfOf(l, c) >= 0 ? null : set({ moon: !box.moon, mix: null, geode: false, swap: false });
    case 'mixed': {
      if (halfOf(l, c) >= 0) return null;
      const all = [box.color, ...(box.mix ?? [])];
      if (box.mix && (down || all.includes(color))) return set({ mix: null });
      // the chosen colour comes in for the one that is there longest; the first time another one with it
      const other = box.mix ? box.mix[1]! : Array.from({ length: COLORS }, (_, i) => ((color + i) % COLORS) + 1).find((k) => k !== color && k !== box.color)!;
      const mix = color === box.color ? [other, (Array.from({ length: COLORS }, (_, i) => ((other + i) % COLORS) + 1).find((k) => k !== other && k !== box.color))!] : [other, color];
      return set({ mix, moon: false, geode: false, swap: false });
    }
    case 'big': return grow(l, c, box);
    case 'arrow': { const all = [-1, 2, 3, 0, 1], i = all.indexOf(box.arrow); return set({ arrow: all[(i + (down ? 4 : 1)) % 5]! }); }
    case 'key': { const all = [0, 3, 1, 2], i = Math.max(0, all.indexOf(box.key)); return set({ key: all[(i + (down ? 3 : 1)) % 4]! }); }
    case 'ball': { const all = [0, 4, 5, 6], i = Math.max(0, all.indexOf(box.key)); return set({ key: all[(i + (down ? 3 : 1)) % 4]! }); }
    case 'tied': return tie(l, c, box);
  }
}
/** Makes a box two places large, to the right, then down, then one again; null: there is no room for either. */
function grow(l: Layout, c: number, box: BoxPart): Layout | null {
  const was = halfOf(l, c), base = was < 0 ? l : put(l, was, '.'), below = (o: number) => yOf(o) < N - 1 && at(base, o + N) === '=', over = (o: number) => { const k = coverAt(base, o); return k && writeCover(k); };
  if (box.geode || box.swap || box.tie || box.mix || box.moon || below(c)) return null;
  const fits = (o: number) => over(o) === over(c) && !'sn'.includes(coverAt(base, c)?.kind ?? '-') && !below(o) && ('.#'.includes(at(base, o)) || (!!boxAt(base, o) && halfOf(base, o) < 0));
  const right = xOf(c) < N - 1 && was < 0 && fits(c + 1), down = yOf(c) < N - 1 && was !== c + N && fits(c + N);
  if (!right && !down) return was < 0 ? null : tidy(base);
  return tidy(right ? put(base, c + 1, '-') : put(base, c + N, '|'));
}
/** Ties a box to the next one beside it that can be; after the last one it is loose again. */
function tie(l: Layout, c: number, box: BoxPart): Layout | 'full' | null {
  const near = [xOf(c) < N - 1 ? c + 1 : -1, yOf(c) < N - 1 ? c + N : -1, xOf(c) > 0 ? c - 1 : -1, yOf(c) > 0 ? c - N : -1];
  const was = box.tie ? near.findIndex((o) => o >= 0 && at(l, o) === box.tie) : -1;
  let base = l;
  if (was >= 0) { base = setPart(base, near[was]!, { ...boxAt(l, near[was]!)!, tie: '' })!; base = setPart(base, c, { ...boxAt(base, c)!, tie: '' })!; }
  if (box.geode || halfOf(l, c) >= 0) return null;
  for (const o of near.slice(was + 1)) {
    const other = o >= 0 ? boxAt(base, o) : null;
    if (!other || other.tie || other.geode || halfOf(base, o) >= 0) continue;
    // both get a letter first, then each the other's
    const [a, b] = [...LETTERS].filter((x) => !base.parts.some((y) => y[0] === x)), mine = partAt(base, c)?.letter ?? a, its = partAt(base, o)?.letter ?? (mine === a ? b : a);
    if (!mine || !its) return 'full';
    const parts = base.parts.filter((p) => p[0] !== mine && p[0] !== its), rows = put(put(base, c, mine), o, its).rows;
    return tidy({ ...base, rows, parts: [...parts, writePart({ ...boxAt(base, c)!, letter: mine, tie: its }), writePart({ ...other, letter: its, tie: mine })].sort() });
  }
  return was >= 0 ? base : null;
}

// ---- the trays ----

/** How the trays are dealt: how many lanes, how mixed they are, whether some hide their colour or are joined. */
export type Dealing = { lanes: number; mix: 'low' | 'mid' | 'high'; trays: 'plain' | 'veiled' | 'coupled' | 'both'; seed: number };
const SHAKE = { low: 1, mid: 4, high: 9 };
export const LANES = ['2', '3', '4', '5'], ROOMS = [4, 5, 6, 7, 8, 9, 10, 12, 14].map(String), MIXES = ['low', 'mid', 'high'] as const, TRAYS = ['plain', 'veiled', 'coupled', 'both'] as const;
/** The dealing a level was made with, as far as it shows. */
export function dealingOf(l: Layout): Dealing {
  const all = l.lanes.flatMap((x) => readLane(x) ?? []), veiled = all.some((x) => x.hidden), coupled = all.some((x) => x.link);
  return { lanes: l.lanes.length || 4, mix: 'mid', trays: veiled && coupled ? 'both' : veiled ? 'veiled' : coupled ? 'coupled' : 'plain', seed: 1 };
}
export const boxCount = (l: Layout) => { const parts = new Map(l.parts.map((p) => [p[0], readPart(p) as Part | null])); return [...l.rows.join('')].reduce((n, ch) => { const p = parts.get(ch) ?? null; return n + (/[1-9]/.test(ch) ? 1 : isGiver(p) ? p.colors.length : p ? 1 : 0); }, 0) + coversOf(l).reduce((n, k) => n + k.layers.join('').length, 0); };
/** The sheet with trays that fit its boxes: those it has while they do (`anew`: others); none where the boxes cannot all be opened. */
export function dealt(sheet: Layout, d: Dealing, anew = false): Layout {
  const l = cropped(sheet);
  if (!anew && l.lanes.length && !compile(l, { now: true }).errors) return sheet;
  const r = boxCount(l) ? dealTo(l, { lanes: d.lanes, shake: SHAKE[d.mix], veiled: d.trays === 'veiled' || d.trays === 'both', coupled: d.trays === 'coupled' || d.trays === 'both' ? 2 : 0, seed: d.seed }) : { errors: ['none'] };
  return { ...sheet, lanes: r.lanes ?? [] };
}
/** What is wrong with a level; why there are no trays, where there are none. */
export function faults(l: Layout): string[] {
  if (l.lanes.length) return (compile(l, { now: true }).errors as string[] | undefined) ?? [];
  if (!boxCount(l)) return ['none'];
  return (compile(l, { free: true }).errors as string[] | undefined) ?? ['closed'];
}
