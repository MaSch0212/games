// The editor's tiles: one character of the level format (core/engine.js) each, in groups for the palette, and how
// placing one changes a cell.
import type { ToolGroup } from '../../shared/edit/ToolSheet';
import { t } from '../i18n';

type Columns = ToolGroup['columns'];
/** Short groups stand side by side where the tiles have no names below them. */
const columns = (desktop: number): Columns => ({ desktop });
export const GROUPS: { id: string; tiles: string[]; columns?: Columns }[] = [
  { id: 'gBasics', tiles: ['#', ' ', '@', '$', '.'], columns: columns(3) },
  { id: 'gFloors', tiles: ['~', 'O', '=', '_', ':', '%'], columns: columns(3) },
  { id: 'gColours', tiles: ['A', 'B', 'C', 'a', 'b', 'c', 'p', 'q', 'r'] },
  { id: 'gMoving', tiles: ['^', 'v', '<', '>', 'n', 's', 'w', 'e', '/', '\\'] },
  { id: 'gDoors', tiles: ['x', 'y', 'z', 'X', 'Y', 'Z', 'I', 'J', 'K', 'E', 'F', 'G', 'f', 'g', 'h'] },
  { id: 'gTeleporters', tiles: ['1', '2', '3', '4', '5', '6'], columns: columns(3) },
  { id: 'gItems', tiles: ['k', 'H', 'm', 'U', 'D', 'L', 'R'], columns: columns(4) },
];
export const TILES = GROUPS.flatMap((g) => g.tiles);

// tile -> [name key, colour index or direction key]
const NAMES: Record<string, [string, string?]> = {
  '#': ['tile.wall'], ' ': ['tile.floor'], '@': ['tile.player'], '$': ['tile.box'], '.': ['tile.target'],
  A: ['tile.cbox', 'box.1'], B: ['tile.cbox', 'box.2'], C: ['tile.cbox', 'box.3'],
  a: ['tile.ctarget', 'box.1'], b: ['tile.ctarget', 'box.2'], c: ['tile.ctarget', 'box.3'],
  p: ['tile.paint', 'box.1'], q: ['tile.paint', 'box.2'], r: ['tile.paint', 'box.3'],
  '~': ['feat.ice'], O: ['tile.hole'], '=': ['tile.step'], _: ['tile.sticky'], ':': ['feat.crumble'], '%': ['feat.exit'],
  '^': ['tile.gate', 'dir.up'], v: ['tile.gate', 'dir.down'], '<': ['tile.gate', 'dir.left'], '>': ['tile.gate', 'dir.right'],
  n: ['tile.belt', 'dir.up'], s: ['tile.belt', 'dir.down'], w: ['tile.belt', 'dir.left'], e: ['tile.belt', 'dir.right'],
  '/': ['tile.deflect', '/'], '\\': ['tile.deflect', '\\'],
  x: ['tile.plate', 'id.1'], y: ['tile.plate', 'id.2'], z: ['tile.plate', 'id.3'],
  X: ['tile.door', 'id.1'], Y: ['tile.door', 'id.2'], Z: ['tile.door', 'id.3'],
  I: ['tile.invdoor', 'id.1'], J: ['tile.invdoor', 'id.2'], K: ['tile.invdoor', 'id.3'],
  E: ['tile.alldoor', 'id.1'], F: ['tile.alldoor', 'id.2'], G: ['tile.alldoor', 'id.3'],
  f: ['tile.latch', 'id.1'], g: ['tile.latch', 'id.2'], h: ['tile.latch', 'id.3'],
  1: ['tile.tele', 'id.1'], 2: ['tile.tele', 'id.2'], 3: ['tile.tele', 'id.3'],
  4: ['tile.btele', 'id.1'], 5: ['tile.btele', 'id.2'], 6: ['tile.btele', 'id.3'],
  k: ['tile.key'], H: ['tile.lock'], m: ['tile.magnet'],
  U: ['tile.laser', 'dir.up'], D: ['tile.laser', 'dir.down'], L: ['tile.laser', 'dir.left'], R: ['tile.laser', 'dir.right'],
};

/** The tile's name, as the palette shows it. */
export function tileName(ch: string): string {
  const [key, part] = NAMES[ch] ?? ['tile.floor'];
  return t(key, { x: part ? (part.length === 1 ? part : t(part)) : '' });
}

/** What it does, in a line. */
export const tileAbout = (ch: string): string => t(`about.${(NAMES[ch] ?? NAMES[' '])[0].replace(/^\w+\./, '')}`);

/**
 * The cell after placing `tool` on a cell holding `cell`. The level format has one character per cell, so the player
 * and boxes can only share a cell with a plain target ('+' and '*'); anything else replaces what was there.
 */
export function place(cell: string, tool: string): string {
  if (tool === '@') return cell === '.' || cell === '+' || cell === '*' ? '+' : '@';
  if (tool === '$') return cell === '.' || cell === '+' || cell === '*' ? '*' : '$';
  if (tool === '.') return cell === '@' || cell === '+' ? '+' : cell === '$' || cell === '*' ? '*' : '.';
  return tool;
}

/** What is left of a cell when its player leaves it (there is only one player). */
export const withoutPlayer = (cell: string) => (cell === '+' ? '.' : cell === '@' ? ' ' : cell);

/** Applies a tool to cell (x, y) of rows. Returns the new rows, or the same array when nothing changed. */
export function paint(rows: string[], x: number, y: number, tool: string): string[] {
  const cell = rows[y]?.[x];
  if (cell === undefined) return rows;
  const next = place(cell, tool);
  if (next === cell) return rows;
  let out = rows;
  if (tool === '@') out = out.map((r) => (r.includes('@') || r.includes('+') ? [...r].map(withoutPlayer).join('') : r));
  const row = out[y];
  out = out.map((r, i) => (i === y ? row.slice(0, x) + next + row.slice(x + 1) : r));
  return out;
}

export const MAX_W = 24;
export const MAX_H = 20;
const MIN = 3; // a cell and its walls

/** From the first to the last column (or row). */
type Span = [from: number, to: number];
/**
 * How far a room reaches: everything that is not a wall, with a wall on each side. A laser stands in a wall and needs none
 * behind it. null: there are only walls. Of a room from before it had walls of its own all round, it may lie outside the rows.
 */
export function reach(rows: string[]): { x: Span; y: Span } | null {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) {
    if (row[x] === '#') continue;
    const wall = 'UDLR'.includes(row[x]) ? 0 : 1;
    x0 = Math.min(x0, x - wall); x1 = Math.max(x1, x + wall); y0 = Math.min(y0, y - wall); y1 = Math.max(y1, y + wall);
  } });
  if (x1 < x0) return null;
  while (x1 - x0 + 1 < MIN) { x0--; x1++; }
  while (y1 - y0 + 1 < MIN) { y0--; y1++; }
  return { x: [x0, x1], y: [y0, y1] };
}
const length = ([a, b]: Span) => b - a + 1;

/** Where a tile may be placed that has walls round it: the room can be made that large, and no larger. */
export function drawable(rows: string[]): { x: Span; y: Span } {
  const r = reach(rows) ?? { x: [0, rows[0].length - 1] as Span, y: [0, rows.length - 1] as Span };
  const along = ([a, b]: Span, most: number, now: number): Span => [Math.min(0, b - most + 2), Math.max(now - 1, a + most - 2)];
  return { x: along(r.x, MAX_W, rows[0].length), y: along(r.y, MAX_H, rows.length) };
}

/** The columns from `x` and the rows from `y` on, as many as told; what was not there is wall. */
const cut = (rows: string[], [x0, x1]: Span, [y0, y1]: Span) =>
  Array.from({ length: y1 - y0 + 1 }, (_, y) => Array.from({ length: x1 - x0 + 1 }, (_, x) => rows[y + y0]?.[x + x0] ?? '#').join(''));

/** New rows, and how many columns and rows came at the left and at the top (fewer than none: went). */
export type Drawn = { rows: string[]; left: number; top: number };

/**
 * Places a tile on cell (x, y), which may lie outside the room: the room grows to it, with its walls, and shrinks to what is left when
 * its edge becomes wall. The same rows when nothing changes; null when the room would be larger than it may be.
 */
export function draw(rows: string[], x: number, y: number, tool: string): Drawn | null {
  const there = rows[y]?.[x] !== undefined, same = { rows, left: 0, top: 0 };
  if (!there && tool === '#') return same;
  // with the cell in it
  const x0 = Math.min(0, x), y0 = Math.min(0, y);
  const wide = there ? rows : cut(rows, [x0, Math.max(rows[0].length - 1, x)], [y0, Math.max(rows.length - 1, y)]);
  const painted = paint(wide, x - x0, y - y0, tool);
  if (painted === wide && there) return same;
  const now = reach(painted) ?? { x: [x - x0 - 1, x - x0 + 1] as Span, y: [y - y0 - 1, y - y0 + 1] as Span }, before = reach(wide);
  // (a room from before may have floor at its edge and be too large with its walls: it stays as it is there, but does not grow)
  const fits = (s: Span, was: Span | undefined, most: number) => length(s) <= most || (!!was && length(s) <= length(was));
  if (!fits(now.x, before?.x, MAX_W) || !fits(now.y, before?.y, MAX_H)) return null;
  const inside = (s: Span, most: number, size: number): Span => (length(s) <= most ? s : [Math.max(0, s[0]), Math.min(size - 1, s[1])]);
  const nx = inside(now.x, MAX_W, painted[0].length), ny = inside(now.y, MAX_H, painted.length);
  return { rows: cut(painted, nx, ny), left: 0 - x0 - nx[0], top: 0 - y0 - ny[0] };
}

/** A level from elsewhere (Generate) as the editor would have made it: walls all round and no more. */
export function trimmed(rows: string[]): string[] {
  const sq = squared(rows), r = reach(sq);
  return r && length(r.x) <= MAX_W && length(r.y) <= MAX_H ? cut(sq, r.x, r.y) : sq;
}

/** A new level: an empty room with the player in the middle. */
export function emptyRoom(w = 9, h = 7): string[] {
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return '#';
    return x === Math.floor(w / 2) && y === Math.floor(h / 2) ? '@' : ' ';
  }).join(''));
}

/** Rows of equal width (levels from elsewhere may have short rows; the engine reads the missing cells as walls). */
export const squared = (rows: string[]) => {
  const w = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => r.padEnd(w, '#'));
};
