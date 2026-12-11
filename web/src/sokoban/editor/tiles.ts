// The editor's tiles: one character of the level format (core/engine.js) each, in groups for the palette, and how
// placing one changes a cell.
import { t } from '../i18n';

export const GROUPS: { label: string; tiles: string[] }[] = [
  { label: 'ed.gBasics', tiles: ['#', ' ', '@', '$', '.'] },
  { label: 'ed.gColours', tiles: ['A', 'B', 'C', 'a', 'b', 'c', 'p', 'q', 'r'] },
  { label: 'ed.gFloors', tiles: ['~', 'O', '=', '_', ':', '%'] },
  { label: 'ed.gMoving', tiles: ['^', 'v', '<', '>', 'n', 's', 'w', 'e', '/', '\\'] },
  { label: 'ed.gDoors', tiles: ['x', 'y', 'z', 'X', 'Y', 'Z', 'I', 'J', 'K', 'E', 'F', 'G', 'f', 'g', 'h'] },
  { label: 'ed.gTeleporters', tiles: ['1', '2', '3', '4', '5', '6'] },
  { label: 'ed.gItems', tiles: ['k', 'H', 'm', 'U', 'D', 'L', 'R'] },
];
export const TILES = GROUPS.flatMap((g) => g.tiles);

// tile -> [name key, colour index or direction key]
const NAMES: Record<string, [string, string?]> = {
  '#': ['tile.wall'], ' ': ['tile.floor'], '@': ['tile.player'], '$': ['tile.box'], '.': ['tile.target'],
  A: ['tile.cbox', 'box.1'], B: ['tile.cbox', 'box.2'], C: ['tile.cbox', 'box.3'],
  a: ['tile.ctarget', 'box.1'], b: ['tile.ctarget', 'box.2'], c: ['tile.ctarget', 'box.3'],
  p: ['tile.paint', 'box.1'], q: ['tile.paint', 'box.2'], r: ['tile.paint', 'box.3'],
  '~': ['feat.ice'], O: ['tile.hole'], '=': ['tile.step'], _: ['tile.sticky'], ':': ['feat.crumble'], '%': ['feat.exit'],
  '^': ['tile.ramp', 'dir.up'], v: ['tile.ramp', 'dir.down'], '<': ['tile.ramp', 'dir.left'], '>': ['tile.ramp', 'dir.right'],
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

/** The rows at a new size: columns and rows are added (as walls) or taken away at the right and the bottom. */
export function resize(rows: string[], w: number, h: number): string[] {
  const out = rows.slice(0, h).map((r) => (r.length >= w ? r.slice(0, w) : r + '#'.repeat(w - r.length)));
  while (out.length < h) out.push('#'.repeat(w));
  return out;
}

export const MIN_SIZE = 3;
export const MAX_W = 24;
export const MAX_H = 20;

/** A new level: an empty room with the player in the middle. */
export function emptyRoom(w = 9, h = 7): string[] {
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return '#';
    return x === Math.floor(w / 2) && y === Math.floor(h / 2) ? '@' : ' ';
  }).join(''));
}

/** rows (a level no bigger than w x h) in the middle of a w x h room of walls. */
export function centered(rows: string[], w: number, h: number): string[] {
  const sq = squared(rows), x0 = Math.max(0, (w - sq[0].length) >> 1), y0 = Math.max(0, (h - sq.length) >> 1);
  return Array.from({ length: h }, (_, y) => {
    const r = sq[y - y0] ?? '';
    return ('#'.repeat(x0) + r).padEnd(w, '#').slice(0, w);
  });
}

/** Rows of equal width (levels from elsewhere may have short rows; the engine reads the missing cells as walls). */
export const squared = (rows: string[]) => {
  const w = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => r.padEnd(w, '#'));
};
