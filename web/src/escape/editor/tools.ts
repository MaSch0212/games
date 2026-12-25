// What the editor's tools do to a level. The level lies in the middle of a sheet as large as a field may be, all wall
// but for what is drawn, so that one can draw in every direction; `cropped` is the level itself. Nothing here changes a
// level: each function answers a new one, or the same when nothing happens.
import { COLORS, isFloor, LETTERS, MAX_BLOCKS, MAX_CELLS, MAX_SIDE, PLAIN_EXIT, readExit, readKind, writeExit, writeKind } from '../core/board.js';
import type { Exit, Kind, Layout } from '../core/types';

export type FieldTool = 'block' | 'stone' | 'floor' | 'exit' | 'mat' | 'paint' | 'erase';
export type BlockTool = 'ice' | 'arrow' | 'layer' | 'key' | 'lock' | 'fuse' | 'crate';
export type ExitTool = 'shutter' | 'change' | 'count' | 'frost' | 'latch';
export type ToolId = FieldTool | BlockTool | ExitTool;
/** Those with a picture drawn by the game: all but the eraser. */
export type DrawnTool = Exclude<ToolId, 'erase'>;
export const FIELD: FieldTool[] = ['block', 'stone', 'floor', 'exit', 'mat', 'paint', 'erase'];
export const ON_BLOCKS: BlockTool[] = ['ice', 'arrow', 'layer', 'key', 'lock', 'fuse', 'crate'];
export const ON_EXITS: ExitTool[] = ['shutter', 'change', 'count', 'frost', 'latch'];
/** Those the chosen colour is for. */
export const COLOURED: ToolId[] = ['block', 'exit', 'mat', 'paint', 'layer', 'change'];
export const isTap = (id: ToolId): id is BlockTool | ExitTool => (ON_BLOCKS as string[]).includes(id) || (ON_EXITS as string[]).includes(id);

/** Side of the sheet. */
export const N = MAX_SIDE;
const CELLS = N * N;
export const EXITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const MOST_ICE = 9, MOST_FUSE = 15, MOST_COUNT = 9;
const xOf = (c: number) => c % N, yOf = (c: number) => Math.floor(c / N);
/** Not at the edge: there has to be room for the wall. */
const inside = (c: number) => xOf(c) > 0 && yOf(c) > 0 && xOf(c) < N - 1 && yOf(c) < N - 1;
const near = (c: number) => [yOf(c) > 0 ? c - N : -1, xOf(c) < N - 1 ? c + 1 : -1, yOf(c) < N - 1 ? c + N : -1, xOf(c) > 0 ? c - 1 : -1].filter((x) => x >= 0);
const at = (rows: string[], c: number) => rows[yOf(c)]![xOf(c)]!;
const put = (rows: string[], c: number, ch: string) => rows.map((r, y) => (y === yOf(c) ? r.slice(0, xOf(c)) + ch + r.slice(xOf(c) + 1) : r));
const isExit = (ch: string) => /[1-7A-Z]/.test(ch);

/** Only what is on the board keeps its entry. */
function tidy(l: Layout): Layout {
  const blocks = l.blocks.join(''), rows = l.rows.join('');
  return { ...l, kinds: l.kinds.filter((k) => blocks.includes(k[0]!)), exits: l.exits.filter((e) => rows.includes(e[0]!)) };
}

/** The part of the grid that is not wall: [x0, y0, x1, y1], the last ones included; null when all is wall. */
export function used(rows: string[]): [number, number, number, number] | null {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '#') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }));
  return x1 < 0 ? null : [x0, y0, x1, y1];
}

function moved(l: Layout, w: number, h: number, dx: number, dy: number): Layout {
  const grid = (from: string[], none: string) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => from[y - dy]?.[x - dx] ?? none).join(''));
  return { rows: grid(l.rows, '#'), blocks: grid(l.blocks, '.'), kinds: l.kinds, exits: l.exits };
}

/** A level put in the middle of the sheet. */
export function sheetOf(l: Layout): Layout {
  const box = used(l.rows) ?? [0, 0, 0, 0], floor = used(l.rows.map((r) => r.replace(/[1-7A-Z]/g, '#'))) ?? box;
  // a cell of wall stays free on every side of the floor, so an exit fits everywhere
  const by = (i: 0 | 1) => Math.min(N - 2 - floor[i + 2]!, Math.max(1 - floor[i]!, Math.floor((N - (box[i + 2]! - box[i]! + 1)) / 2) - box[i]!));
  return moved(l, N, N, by(0), by(1));
}

/** The level on the sheet without the wall it does not need. */
export function cropped(l: Layout): Layout {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let c = 0; c < CELLS; c++) {
    const ch = at(l.rows, c), ring = isFloor(ch) ? 1 : 0;
    if (ch === '#') continue;
    x0 = Math.min(x0, xOf(c) - ring); x1 = Math.max(x1, xOf(c) + ring); y0 = Math.min(y0, yOf(c) - ring); y1 = Math.max(y1, yOf(c) + ring);
  }
  if (x1 < 0) return { rows: ['###', '###', '###'], blocks: ['...', '...', '...'], kinds: [], exits: [] };
  return tidy(moved(l, x1 - x0 + 1, y1 - y0 + 1, -x0, -y0));
}

/** What a new level starts with: a field of 6 by 6. */
export const blank = (): Layout => sheetOf({ rows: ['########', ...Array.from({ length: 6 }, () => '#......#'), '########'], blocks: Array.from({ length: 8 }, () => '........'), kinds: [], exits: [] });

const LEAST = 10;
/** The square cells of the sheet that are shown: the level with two cells of room round it, at least 10 by 10. */
export function windowOf(l: Layout): { x: number; y: number; w: number; h: number } {
  const [x0, y0, x1, y1] = used(l.rows) ?? [N / 2, N / 2, N / 2, N / 2];
  const span = (a: number, b: number) => { const n = Math.min(N, Math.max(LEAST, b - a + 5)); return [Math.max(0, Math.min(N - n, Math.floor((a + b + 1 - n) / 2))), n] as const; };
  const [x, w] = span(x0, x1), [y, h] = span(y0, y1);
  return { x, y, w, h };
}

export const blockAt = (l: Layout, c: number): Kind | null => { const ch = at(l.blocks, c); return ch === '.' ? null : readKind(l.kinds.find((k) => k[0] === ch) ?? ''); };
const setKind = (l: Layout, k: Kind): Layout => ({ ...l, kinds: l.kinds.map((x) => (x[0] === k.letter ? writeKind(k) : x)) });
const cellsOf = (l: Layout, letter: string) => l.blocks.join('').split('').flatMap((ch, c) => (ch === letter ? [c] : []));

/** What a stroke goes on doing after its first cell: the letter of its block or the sign of its exit, or what it erases. */
export type Stroke = { tool: FieldTool; color: number; letter?: string; sign?: string; erases?: 'block' | 'exit' | 'floor' };
export type Drawn = { level: Layout; stroke: Stroke; full?: 'blocks' | 'cells' };

const floorAt = (l: Layout, c: number, ch: string): Layout => (inside(c) && at(l.rows, c) !== ch ? tidy({ ...l, rows: put(l.rows, c, ch) }) : l);

function drawBlock(l: Layout, s: Stroke, c: number, first: boolean): Drawn {
  const color = s.tool === 'stone' ? 0 : s.color, on = blockAt(l, c);
  if (first && on) {
    // on a block: it takes the colour, and the stroke makes it larger
    const kind = color ? { ...on, color, crate: 0, inner: on.inner === color ? 0 : on.inner } : { ...on, color, inner: 0, ice: 0, fuse: 0, crate: 0, key: false, lock: false };
    return { level: writeKind(kind) === writeKind(on) ? l : setKind(l, kind), stroke: { ...s, letter: on.letter } };
  }
  if (on || !inside(c) || isExit(at(l.rows, c))) return { level: l, stroke: s };
  const level = isFloor(at(l.rows, c)) ? l : floorAt(l, c, '.');
  if (!s.letter) {
    const letter = [...LETTERS].find((x) => !l.kinds.some((k) => k[0] === x));
    if (!letter || l.kinds.length >= MAX_BLOCKS) return { level: l, stroke: s, full: 'blocks' };
    return { level: { ...level, blocks: put(level.blocks, c, letter), kinds: [...level.kinds, `${letter}${color}`] }, stroke: { ...s, letter } };
  }
  const has = cellsOf(l, s.letter);
  if (!near(c).some((x) => has.includes(x))) return { level: l, stroke: s };
  if (has.length >= MAX_CELLS) return { level: l, stroke: s, full: 'cells' };
  return { level: { ...level, blocks: put(level.blocks, c, s.letter) }, stroke: s };
}

function drawExit(l: Layout, s: Stroke, c: number, first: boolean): Drawn {
  const ch = at(l.rows, c);
  if (first && /[A-Z]/.test(ch)) {
    const e = readExit(l.exits.find((x) => x[0] === ch) ?? '') as Exit | null;
    if (e) return { level: { ...l, exits: l.exits.map((x) => (x[0] === ch ? writeExit({ ...e, color: s.color, other: e.other === s.color ? e.color : e.other }) : x)) }, stroke: { ...s, sign: ch } };
  }
  const sign = s.sign ?? `${s.color}`, next: Stroke = { ...s, sign };
  if (isFloor(ch) || ch === sign || !near(c).some((x) => isFloor(at(l.rows, x)))) return { level: l, stroke: next };
  return { level: tidy({ ...l, rows: put(l.rows, c, sign) }), stroke: next };
}

function erase(l: Layout, s: Stroke, c: number): Drawn {
  const ch = at(l.rows, c), on = at(l.blocks, c);
  // the first cell says what goes: blocks, exits, or the field; the rest under the finger stays
  const erases = s.erases ?? (on !== '.' ? 'block' : isExit(ch) ? 'exit' : ch === '#' ? undefined : 'floor'), stroke = { ...s, erases };
  if (erases === 'block' && on !== '.') return { level: tidy({ ...l, blocks: l.blocks.map((r) => r.replaceAll(on, '.')) }), stroke };
  if (erases === 'exit' && isExit(ch)) return { level: tidy({ ...l, rows: put(l.rows, c, '#') }), stroke };
  if (erases === 'floor' && isFloor(ch) && on === '.') return { level: floorAt(l, c, ch === '.' ? '#' : '.'), stroke };
  return { level: l, stroke };
}

/** One cell of a stroke. */
export function draw(l: Layout, s: Stroke, c: number, first: boolean): Drawn {
  switch (s.tool) {
    case 'block': case 'stone': return drawBlock(l, s, c, first);
    case 'exit': return drawExit(l, s, c, first);
    case 'erase': return erase(l, s, c);
    case 'floor': return { level: floorAt(l, c, '.'), stroke: s };
    default: return { level: floorAt(l, c, String.fromCharCode((s.tool === 'mat' ? 96 : 115) + s.color)), stroke: s };
  }
}

const cycle = (n: number, most: number, back: boolean) => (n + (back ? most : 1)) % (most + 1);

/** A tap with an extra on the block there; null: there is none that can have it. The level as it was: a second
 * colour has to be another one than the block's own. `back`: the right button counts down. */
export function onBlock(l: Layout, tool: BlockTool, color: number, c: number, back = false): Layout | null {
  const k = blockAt(l, c);
  if (!k || (!k.color && tool !== 'crate' && (tool !== 'arrow' || k.crate))) return null;
  switch (tool) {
    case 'ice': return setKind(l, { ...k, ice: cycle(k.ice, MOST_ICE, back) });
    case 'fuse': return setKind(l, { ...k, fuse: cycle(k.fuse, MOST_FUSE, back) });
    // whatever it was, a crate has nothing else; counted down to none it is a stone
    case 'crate': return setKind(l, { letter: k.letter, color: 0, inner: 0, ice: 0, fuse: 0, axis: '', key: false, lock: false, crate: cycle(k.crate, MOST_ICE, back) });
    case 'arrow': return setKind(l, { ...k, axis: k.axis === '' ? 'h' : k.axis === 'h' ? 'v' : '' });
    case 'layer': return color === k.color ? l : setKind(l, { ...k, inner: color === k.inner ? 0 : color });
    case 'key': return setKind(l, { ...k, key: !k.key, lock: false });
    case 'lock': return setKind(l, { ...k, lock: !k.lock, key: false });
  }
}

/** The cells of the exit at `c`: those beside it in its line with the same sign. */
function exitCells(l: Layout, c: number): number[] {
  const ch = at(l.rows, c), line = (d: number) => { const out: number[] = []; for (let x = c + d; near(x - d).includes(x) && at(l.rows, x) === ch; x += d) out.push(x); return out; };
  const across = [...line(-1), ...line(1)], down = [...line(-N), ...line(N)];
  return [c, ...(across.length >= down.length ? across : down)];
}

/** A tap with an extra on the exit there; null: there is none. The level as it was: a second colour has to be another one. */
export function onExit(l: Layout, tool: ExitTool, color: number, c: number, back = false): Layout | 'full' | null {
  const ch = at(l.rows, c);
  if (!isExit(ch)) return null;
  const cells = exitCells(l, c), special = /[A-Z]/.test(ch);
  const was = (special && (readExit(l.exits.find((e) => e[0] === ch) ?? '') as Exit | null)) || { ...PLAIN_EXIT, color: Number(ch) || 1 };
  const plain = { ...PLAIN_EXIT, letter: was.letter, color: was.color };
  if (tool === 'change' && color === was.color) return l;
  const next = tool === 'shutter' ? { ...plain, shutter: ({ '': 'o', o: 'c', c: '' } as const)[was.shutter] }
    : tool === 'change' ? { ...plain, other: color === was.other ? 0 : color }
    : tool === 'count' ? { ...plain, count: cycle(was.count, MOST_COUNT, back) }
    : tool === 'frost' ? { ...plain, ice: cycle(was.ice, MOST_ICE, back) }
    : { ...plain, lock: !was.lock };
  const all = (sign: string) => cells.reduce((rows, x) => put(rows, x, sign), l.rows);
  if (!next.shutter && !next.other && !next.count && !next.ice && !next.lock) return tidy({ ...l, rows: all(`${was.color}`) });
  if (special) return { ...l, exits: l.exits.map((e) => (e[0] === ch ? writeExit(next) : e)) };
  const letter = [...EXITS].find((x) => !l.exits.some((e) => e[0] === x));
  return letter ? { ...l, rows: all(letter), exits: [...l.exits, writeExit({ ...next, letter })] } : 'full';
}

/** The numbers of the colours, for the tools' group. */
export const COLOUR_IDS = Array.from({ length: COLORS }, (_, i) => `${i + 1}`);
export const MIN_FILL = 16;
export const floorCells = (l: Layout) => [...l.rows.join('')].filter(isFloor).length;
