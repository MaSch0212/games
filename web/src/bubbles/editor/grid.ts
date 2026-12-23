// The Bubbles editor's board: the rows of a level as cells to paint on, how large a bubble is and how many rows are shown.
import { EDITOR_COLS, MAX_ROWS } from '../core/check.js';
import { cellChar, charCell, RH } from '../core/engine.js';
import { FOOT, TOP, WALL } from '../game/renderer.js';

/** What the editor changes, and Undo brings back. */
export type Draft = { rows: string[]; seed: number; powers: boolean };

export const emptyRow = (r: number) => '.'.repeat(r & 1 ? EDITOR_COLS - 1 : EDITOR_COLS);
/** Nothing on the board: one row, the least the rows of a level keep. */
export const EMPTY = [emptyRow(0)];
export const isEmpty = (rows: string[]) => !rows.some((r) => /[^.]/.test(r));

/** Rows from `count` rows of cells, without the empty ones at the bottom. */
export function rowsOf(cells: number[], count: number): string[] {
  const rows = Array.from({ length: count }, (_, r) => Array.from(emptyRow(r), (_dot, c) => cellChar(cells[r * EDITOR_COLS + c] ?? 0)).join(''));
  while (rows.length > 1 && /^\.*$/.test(rows[rows.length - 1])) rows.pop();
  return rows;
}
export function cellsOf(rows: string[], count: number): number[] {
  const cells = new Array<number>(count * EDITOR_COLS).fill(0);
  rows.slice(0, count).forEach((row, r) => [...row].forEach((ch, c) => { cells[r * EDITOR_COLS + c] = charCell(ch); }));
  return cells;
}

const LEAST = 12; // rows in view, however low the screen is
const LARGEST = 55; // px of a bubble
const FREE = 4; // rows to build on below the level

/** The px of one bubble in a stage this large. The level's height does not matter: a tall one is scrolled, never made smaller. */
export const unitFor = (width: number, height: number) =>
  Math.max(8, Math.min(LARGEST, width / (EDITOR_COLS + 2 * WALL), height / (TOP + (LEAST + 1) * RH + FOOT)));
/** How many rows (not a whole number) lie above the cannon when the board is as high as the stage. */
const fill = (height: number, unit: number) => (height / unit - TOP - FOOT) / RH;

/** The rows to paint on: the level with room below it, and at least what the stage shows. */
export const rowsShown = (level: number, height: number, unit: number) => Math.min(MAX_ROWS, Math.max(LEAST, level + FREE, Math.floor(fill(height, unit) + 0.001) - 1));
/** The board's height for the renderer, in rows: it ends at the stage's lower edge, or below it and scrolls. */
export const viewFor = (rows: number, height: number, unit: number) => Math.max(rows + 1, fill(height, unit));
