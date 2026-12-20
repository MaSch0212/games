// The cell grids a Hive level may have (its `tiling`): hexagons (no tiling given), octagons with squares, or blocks. Each
// gives its geometry; nothing outside these modules knows the shape of a cell.
import { hexGeometry } from './hex.js';
import { blocksGeometry } from './blocks.js';
import { octGeometry } from './oct.js';

/** @typedef {'hex' | 'oct' | 'blocks'} TilingId */
/** @typedef {[number, number]} Pt */
/**
 * A tiling bound to a level's w × h positions.
 * @typedef {object} Geometry
 * @property {TilingId} id
 * @property {number} w
 * @property {number} h
 * @property {string[]} lineDirs the directions a line clue may count in
 * @property {(level: any) => { pos: Pt[], idx: Int16Array }} cells each cell's anchor position (a block's top-left
 *   unit); idx: every position to its cell or -1 (all units of a block to the block)
 * @property {(board: any) => number[][]} rings the neighbours clockwise from the top, -1 for a gap or off the board
 * @property {(board: any) => number[][]} radius the cells at distance 1 or 2 (over the whole lattice, gaps included)
 * @property {(board: any, cell: number, dir: string, from?: Pt) => number[]} lineCells from the cell (at position from,
 *   by default its anchor) to the board's end, each cell once
 * @property {(x: number, y: number, dir: string) => Pt | null} next the position one line step on along dir, or null
 *   off the board
 * @property {(board: any, a: number, b: number) => number} cellSteps steps between two cells over the whole lattice
 *   (gaps count as positions; 1 for neighbours)
 * @property {(board: any, c: number, dir: string) => string[]} lineKeys the lines along dir through cell c: cells that
 *   share a key lie on one line
 * @property {(x: number, y: number) => boolean} onLattice whether a cell could stand at (x, y) (octagon boards: not at
 *   mixed parity; such positions are never gaps nor holes)
 * @property {(x: number, y: number, dir: string) => boolean} starts whether a line clue may start on the cell at (x, y)
 *   counting along dir (it needs an edge facing back along it)
 * @property {(x: number, y: number, dir: string) => Pt | null} behind the position a clue's edge faces; null off the board
 * @property {(x: number, y: number) => Pt[]} positionsAround the positions next to a position (gaps too), on the board
 * @property {(x: number, y: number) => Pt} at a position's centre in board units
 * @property {(board: any, c: number) => Pt} centre a cell's centre in board units (a hexagon's radius is 1)
 * @property {(board: any, c: number) => { key: string, points: Pt[] }} outline corners relative to the centre,
 *   clockwise from the top-left; key names the shape (sprites are kept per shape)
 * @property {(board: any, c: number) => { a: Pt, b: Pt, nb: number, n: Pt }[]} edges relative to the centre, n the
 *   outward unit normal, nb the cell across or -1
 * @property {(x: number, y: number, dir: string) => { x: number, y: number, rot: number, w?: number, h?: number }} tab
 *   where a line clue on the cell at (x, y) sits (board units), how its number turns, and its size (1 × 0.72 unless given)
 * @property {(board: any) => Record<string, unknown>} fields what a level of this tiling stores beyond hexagons'
 * @property {(a: [number, number, string], b: [number, number, string]) => boolean} clash whether two line clues'
 *   numbers (cell position and direction) would sit on each other
 * @property {number} maxW
 * @property {number} maxH
 */

/** @type {Record<string, (w: number, h: number) => Geometry>} */
const MAKERS = { hex: hexGeometry, oct: octGeometry, blocks: blocksGeometry };

/** The geometry of a level (`tiling` absent: hexagons). @param {{ tiling?: string, w: number, h: number }} level */
export function geometryOf(level) {
  const make = MAKERS[level.tiling ?? 'hex'];
  if (!make) throw new Error(`unknown tiling ${level.tiling}`);
  return make(level.w, level.h);
}
