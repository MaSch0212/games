// The Jewels editor's level: its cells to paint on, its size, its kinds of jewels and its goals. Every function gives a
// new level; what is in one that it cannot hold (frost on a gap, a goal of nothing) is never there.
import { JEWELS } from '../core/cells.js';
import type { Goals } from '../levels';
import { copyLayout, type Layout } from '../state/mine';

/** What the editor changes, and Undo brings back. */
export type Draft = Layout;
/** `text`: as in the level's rows (core/cells.js); `frost`: its layers */
export type Cell = { text: string; frost: number };

export const LEAST = 3, MOST = 9; // cells of a side
export const LEAST_COLORS = 3;
const COLORS = 6, POINTS = 1500; // of a new level

export const colsOf = (d: Draft) => d.rows[0].length / 2;
export const isPuzzle = (d: Draft) => !!d.goals.clear;
/** Where nothing was placed: a jewel of any kind falls in, in a puzzle the cell is empty. */
const fillOf = (puzzle: boolean) => (puzzle ? '__' : '*.');

export const blank = (seed: number): Draft => ({ rows: Array.from({ length: 8 }, () => '*.'.repeat(8)), colors: COLORS, seed, goals: { points: POINTS } });

export function cellsOf(d: Draft): Cell[] {
  return d.rows.flatMap((row, y) => row.match(/../g)!.map((text, x) => ({ text, frost: Number(d.frost?.[y][x] ?? 0) })));
}
export function withCells(d: Draft, cells: Cell[], cols = colsOf(d)): Draft {
  const rows: string[] = [], frost: string[] = [];
  for (let i = 0; i < cells.length; i += cols) {
    const row = cells.slice(i, i + cols);
    rows.push(row.map((c) => c.text).join(''));
    frost.push(row.map((c) => (c.text === '##' ? 0 : c.frost)).join(''));
  }
  return copyLayout({ ...d, rows, frost });
}
const mapCells = (d: Draft, f: (c: Cell) => Cell) => withCells(d, cellsOf(d).map(f));

/** Keeps the lower left corner: what falls lands where it did. */
export function resize(d: Draft, cols: number, rows: number): Draft {
  const was = cellsOf(d), w = colsOf(d), up = rows - d.rows.length;
  return withCells(d, Array.from({ length: cols * rows }, (_, i) => {
    const x = i % cols, y = Math.floor(i / cols) - up;
    return y >= 0 && x < w ? was[y * w + x] : { text: fillOf(isPuzzle(d)), frost: 0 };
  }), cols);
}

/** Jewels of a kind that is no longer there become any, and are no goal. */
export function recolor(d: Draft, colors: number): Draft {
  const gone = (c: string) => JEWELS.indexOf(c) >= colors;
  const collect = Object.fromEntries(Object.entries(d.goals.collect ?? {}).filter(([c]) => !gone(c)));
  return { ...mapCells({ ...d, goals: { ...d.goals, collect } }, (c) => (gone(c.text[0]) ? { ...c, text: `*${c.text[1]}` } : c)), colors };
}

export const setGoals = (d: Draft, goals: Goals): Draft => copyLayout({ ...d, goals: { ...d.goals, ...goals } });

/** To be cleared, without refill: only jewels one can see, no special ones, no lanterns or treasures, no frost. */
export function asPuzzle(d: Draft): Draft {
  const text = (t: string) => (t[0] === '*' || t[0] === 'P' ? '__' : t.replace(/^([a-g])[ebul]$/, '$1.').replace(/^T/, 'S'));
  return { ...mapCells(d, (c) => ({ text: text(c.text), frost: 0 })), colors: JEWELS.length, goals: { clear: true } };
}
export const asLevel = (d: Draft): Draft => recolor({ ...mapCells(d, (c) => (c.text === '__' ? { ...c, text: '*.' } : c)), goals: { points: POINTS } }, COLORS);

export const cleared = (d: Draft): Draft => mapCells(d, () => ({ text: fillOf(isPuzzle(d)), frost: 0 }));
export const isClear = (d: Draft) => cellsOf(d).every((c) => c.text === fillOf(isPuzzle(d)) && !c.frost);
