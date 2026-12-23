// The Hive editor's tools and the edits they make on a level ({ w, h, rows, marks, lines, patches? }, core/rules.js):
// cells of honey or empty comb with their clue, gaps, caps taken off or put back, line clues on the spots the comb
// leaves for them, and patches (groups of cells that show the honey among them). Pure functions: every edit returns a new level (or the same one when nothing changed), always tidy (no
// line clue where none may be).
import { DIRS, MAX_H, MAX_W, step } from '../core/grid.js';
import { BEHIND, linesClash } from '../core/rules.js';
import { BLOCK_SIZES } from '../core/tilings/blocks.js';
import { geometryOf } from '../core/tilings/index.js';

export type Line = [number, number, string, string];
/**
 * `patches`: per row '.' or the letter of the patch a cell belongs to (core/rules.js); left out when there are none.
 * `tiling`: octagons or blocks (none: hexagons), `blocks` per row the block a unit belongs to (rules.js).
 */
export type Tiling = 'oct' | 'blocks';
export type EdLevel = { w: number; h: number; rows: string[]; marks: string[]; lines: Line[]; patches?: string[]; tiling?: Tiling; blocks?: string[] };
export type Slot = { x: number; y: number; dir: string };
/**
 * A gap (or a position beyond the frame) next to the comb, where one line clue may be drawn: `cells` the clues it may
 * take, in the order taps turn through them (top clue, upper-left, upper-right), `dirs` their directions. Two clues on
 * one gap would always sit on each other's number, so a gap holds one.
 */
export type Spot = { x: number; y: number; cells: Slot[]; dirs: string[] };

export type ToolId = 'honey' | 'empty' | 'together' | 'apart' | 'hidden' | 'radius' | 'gap' | 'cap' | 'block' | 'line' | 'lineTogether' | 'lineApart' | 'patch';

/** The tools in the palette's order, in groups; `title`: the string key of its name, `full`: of the one it has away from its group. */
export const TOOL_GROUPS: { id: string; title: string; tools: { id: ToolId; title: string; full?: string }[] }[] = [
  { id: 'cells', title: 'edGroup.cells', tools: [
    { id: 'honey', title: 'tool.honey' }, { id: 'empty', title: 'tool.empty' }, { id: 'cap', title: 'tool.cap' }, { id: 'gap', title: 'tool.gap' },
    { id: 'block', title: 'tool.block', full: 'tool.block.full' }, // blocks levels only
  ] },
  { id: 'clues', title: 'edGroup.clues', tools: [
    { id: 'together', title: 'tool.together' }, { id: 'apart', title: 'tool.apart' }, { id: 'hidden', title: 'tool.hidden' },
    { id: 'radius', title: 'tool.radius' }, { id: 'patch', title: 'tool.patch' },
  ] },
  { id: 'lines', title: 'edGroup.lines', tools: [
    { id: 'line', title: 'tool.line', full: 'tool.line.full' }, { id: 'lineTogether', title: 'tool.lineTogether', full: 'tool.lineTogether.full' }, { id: 'lineApart', title: 'tool.lineApart', full: 'tool.lineApart.full' },
  ] },
];
export const TOOLS = TOOL_GROUPS.flatMap((g) => g.tools);
/** The tools that place line clues (a tap on a spot), not cells. */
export const isLineTool = (t: ToolId) => t === 'line' || t === 'lineTogether' || t === 'lineApart';
const LINE_MOD: Record<string, string> = { line: '', lineTogether: 'c', lineApart: 'a' };

const isCell = (lv: EdLevel, x: number, y: number) => x >= 0 && y >= 0 && x < lv.w && y < lv.h && lv.rows[y][x] !== '.';
const setAt = (s: string, x: number, ch: string) => s.slice(0, x) + ch + s.slice(x + 1);

/** A level of w × h gaps (of a tiling: none for hexagons). */
export function blank(w: number, h: number, tiling?: Tiling): EdLevel {
  const empty = () => Array.from({ length: h }, () => '.'.repeat(w));
  return { w, h, rows: empty(), marks: empty(), lines: [], ...(tiling ? { tiling } : {}), ...(tiling === 'blocks' ? { blocks: empty() } : {}) };
}

/** What a level adds to hexagons' fields: its tiling and, on blocks, the blocks grid (as it is; none for hexagons). */
const tilingOf = (lv: { tiling?: Tiling; blocks?: string[] }) => (lv.tiling ? { tiling: lv.tiling, ...(lv.blocks ? { blocks: [...lv.blocks] } : {}) } : {});

/** A new level's start: a small comb of capped empty cells, its middle open. */
export function startLevel(): EdLevel {
  const rows = ['.eeeee.', 'eeeeeee', 'eeeEeee', 'eeeeeee', '.e.e.e.'];
  return { w: 7, h: 5, rows, marks: rows.map((r) => r.replace(/[eE]/g, 'n')), lines: [] };
}

/** The level's tiling (core/tilings): its line directions, where clues start and what lies behind them. */
const geoOf = (lv: EdLevel) => geometryOf(lv);
/** The directions a line clue may count in (hexagons: down, down-right, down-left; the order taps turn through). */
const dirsOf = (lv: EdLevel) => (lv.tiling ? geoOf(lv).lineDirs : ['s', 'se', 'sw']);
const clash = (lv: EdLevel, a: [number, number, string], b: [number, number, string]) => (lv.tiling ? linesClash(a, b, geoOf(lv)) : linesClash(a, b));

/**
 * Whether a line clue may sit on (x, y) along dir: a cell there that may start one (octagons: not a square along a row
 * or column), and no cell on the edge it is drawn on (on blocks, a unit of the same block is a cell: a clue sits on a
 * block's outer side). Octagons and blocks: the edge must face a position of the workspace.
 */
export function slotFree(lv: EdLevel, x: number, y: number, dir: string): boolean {
  if (!isCell(lv, x, y)) return false;
  if (!lv.tiling) {
    if (!BEHIND[dir]) return false;
    const p = step(lv.w, lv.h, x, y, BEHIND[dir]);
    return !p || !isCell(lv, p[0], p[1]);
  }
  const geo = geoOf(lv);
  if (!geo.lineDirs.includes(dir) || !geo.starts(x, y, dir)) return false;
  const p = geo.behind(x, y, dir);
  return !!p && !isCell(lv, p[0], p[1]);
}

/** Whether a line clue on the spot would sit clear of every other line clue's number (rules.js linesClash). */
export function slotClear(lv: EdLevel, x: number, y: number, dir: string): boolean {
  return lv.lines.every(([a, b, d]) => (a === x && b === y && d === dir) || !clash(lv, [x, y, dir], [a, b, d]));
}

// [dx, dy] per direction, for even and odd columns (core/grid.js), here also beyond the frame
const EVEN: Record<string, [number, number]> = { n: [0, -1], ne: [1, -1], se: [1, 0], s: [0, 1], sw: [-1, 0], nw: [-1, -1] };
const ODD: Record<string, [number, number]> = { n: [0, -1], ne: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], nw: [-1, 0] };
const toward = (x: number, y: number, dir: string): [number, number] => { const [dx, dy] = (x & 1 ? ODD : EVEN)[dir]; return [x + dx, y + dy]; };

/** The gap a line clue is drawn on: the position beyond its cell's edge (octagons and blocks: given the level). */
export const spotOf = (s: Slot, lv?: EdLevel): [number, number] =>
  (lv?.tiling ? (geoOf(lv).behind(s.x, s.y, s.dir) as [number, number]) : toward(s.x, s.y, BEHIND[s.dir]));

/** The line clues on a spot's gap (indexes into lv.lines). */
const linesAt = (lv: EdLevel, x: number, y: number) =>
  lv.lines.flatMap((l, i) => { const p = spotOf({ x: l[0], y: l[1], dir: l[2] }, lv); return p && p[0] === x && p[1] === y ? [i] : []; });

/** Every gap a line clue may go on, with the clues it may take (clear of the clues on other gaps). */
export function lineSpots(lv: EdLevel): Spot[] {
  const by = new Map<string, Spot>();
  const dirs = dirsOf(lv);
  for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) for (const dir of dirs) {
    if (!slotFree(lv, x, y, dir)) continue;
    const [px, py] = spotOf({ x, y, dir }, lv);
    const here = linesAt(lv, px, py);
    const others = lv.lines.filter((_, i) => !here.includes(i));
    if (others.some(([a, b, d]) => clash(lv, [x, y, dir], [a, b, d]))) continue;
    const k = `${px},${py}`;
    if (!by.has(k)) by.set(k, { x: px, y: py, cells: [], dirs: [] });
    by.get(k)!.cells.push({ x, y, dir });
  }
  const order = (d: string) => dirs.indexOf(d);
  for (const s of by.values()) { s.cells.sort((a, b) => order(a.dir) - order(b.dir)); s.dirs = s.cells.map((c) => c.dir); }
  return [...by.values()];
}

/**
 * A line tool tapped on a spot: an empty gap takes the first clue it may hold, in the tool's kind; a clue there of the
 * tool's kind turns to the next direction, and after the last is taken away; one of another kind takes the tool's.
 */
export function tapSpot(lv: EdLevel, tool: ToolId, spot: Spot): EdLevel {
  if (!isLineTool(tool) || !spot.cells.length) return lv;
  const mod = LINE_MOD[tool];
  const here = linesAt(lv, spot.x, spot.y);
  const rest = lv.lines.filter((_, i) => !here.includes(i));
  const put = (c: Slot): EdLevel => ({ ...lv, lines: [...rest, [c.x, c.y, c.dir, mod]] });
  if (!here.length) return put(spot.cells[0]);
  const [x, y, dir, m] = lv.lines[here[0]];
  if (m !== mod) return { ...lv, lines: lv.lines.map((l, i) => (i === here[0] ? [x, y, dir, mod] : l)) };
  const k = spot.cells.findIndex((c) => c.x === x && c.y === y && c.dir === dir);
  return k >= 0 && k + 1 < spot.cells.length ? put(spot.cells[k + 1]) : { ...lv, lines: rest };
}

/** Erase on a spot: its line clue goes. */
export function clearSpot(lv: EdLevel, spot: Spot): EdLevel {
  const here = linesAt(lv, spot.x, spot.y);
  return here.length ? { ...lv, lines: lv.lines.filter((_, i) => !here.includes(i)) } : lv;
}

/** Every spot a line clue may go: free, and clear of the others (a spot that has one stays offered, to change it). */
export function lineSlots(lv: EdLevel): Slot[] {
  const out: Slot[] = [];
  for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) for (const dir of dirsOf(lv)) if (slotFree(lv, x, y, dir) && slotClear(lv, x, y, dir)) out.push({ x, y, dir });
  return out;
}

/**
 * The level without line clues where none may be (twice on one spot, or on another's number: the first stays), and
 * with its patches whole: a letter only on cells, each patch one connected group (a piece cut off becomes a patch of
 * its own) of two cells or more (`keep`: a patch being drawn, which may still be one cell).
 */
export function tidy(lv: EdLevel, keep?: string): EdLevel {
  return tidyPatches(tidyLines(lv), keep);
}

function tidyLines(lv: EdLevel): EdLevel {
  const kept: EdLevel['lines'] = [];
  const lines = lv.lines.filter((l) => {
    const [x, y, dir] = l;
    if (!slotFree(lv, x, y, dir) || kept.some(([a, b, d]) => (a === x && b === y && d === dir) || clash(lv, [x, y, dir], [a, b, d]))) return false;
    kept.push(l);
    return true;
  });
  return lines.length === lv.lines.length ? lv : { ...lv, lines };
}

/**
 * The units of the cell at (x, y), its anchor (top-left unit) first: on blocks all of a block's units, else (x, y) alone.
 */
function unitsOf(lv: EdLevel, x: number, y: number): [number, number][] {
  if (lv.tiling !== 'blocks' || !isCell(lv, x, y)) return [[x, y]];
  const { idx } = geoOf(lv).cells(lv), c = idx[y * lv.w + x], out: [number, number][] = [];
  for (let j = 0; j < lv.h; j++) for (let i = 0; i < lv.w; i++) if (idx[j * lv.w + i] === c) out.push([i, j]);
  return out;
}

/** The cell at (x, y) (all of a block) set to ch, its mark on its anchor; a gap takes a block's units out of it. */
function withCell(lv: EdLevel, x: number, y: number, ch: string, mark: string): EdLevel {
  const units = unitsOf(lv, x, y);
  if (units.every(([i, j], k) => lv.rows[j][i] === ch && lv.marks[j][i] === (k ? '.' : mark))) return lv;
  const rows = [...lv.rows], marks = [...lv.marks], blocks = lv.blocks && [...lv.blocks];
  units.forEach(([i, j], k) => {
    rows[j] = setAt(rows[j], i, ch);
    marks[j] = setAt(marks[j], i, k ? '.' : mark);
    if (blocks && ch === '.') blocks[j] = setAt(blocks[j], i, '.');
  });
  return tidy({ ...lv, rows, marks, ...(blocks ? { blocks } : {}) });
}

// ---- blocks ----

/**
 * The units of the rectangle (x0, y0)-(x1, y1) joined into one block (blocks levels): it needs an allowed block size
 * bigger than one unit, a cell on every unit, and every block already on it inside it. The block takes its top-left
 * unit's state, clue (on that unit only) and patch. Null when it may not be.
 */
export function joinBlock(lv: EdLevel, x0: number, y0: number, x1: number, y1: number): EdLevel | null {
  if (lv.tiling !== 'blocks') return null;
  [x0, x1] = [Math.min(x0, x1), Math.max(x0, x1)];
  [y0, y1] = [Math.min(y0, y1), Math.max(y0, y1)];
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  if (bw * bh < 2 || !BLOCK_SIZES.some(([a, b]) => a === bw && b === bh)) return null;
  const inside = (i: number, j: number) => i >= x0 && i <= x1 && j >= y0 && j <= y1;
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    if (!isCell(lv, i, j) || unitsOf(lv, i, j).some(([a, b]) => !inside(a, b))) return null;
  }
  // a letter no block uses yet (letters may repeat for blocks apart, but a fresh one never merges with a neighbour)
  const used = new Set((lv.blocks ?? []).join(''));
  const around = new Set<string>();
  for (let j = y0 - 1; j <= y1 + 1; j++) for (let i = x0 - 1; i <= x1 + 1; i++) if (!inside(i, j)) around.add(lv.blocks?.[j]?.[i] ?? '.');
  const letter = [...LETTERS].find((c) => !used.has(c)) ?? [...LETTERS].find((c) => !around.has(c))!;
  const ch = lv.rows[y0][x0], mark = lv.marks[y0][x0], patch = patchAt(lv, x0, y0) ?? '.';
  const rows = [...lv.rows], marks = [...lv.marks], blocks = [...(lv.blocks ?? blank(lv.w, lv.h).rows)];
  const patches = lv.patches && [...lv.patches];
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    rows[j] = setAt(rows[j], i, ch);
    marks[j] = setAt(marks[j], i, i === x0 && j === y0 ? mark : '.');
    blocks[j] = setAt(blocks[j], i, letter);
    if (patches) patches[j] = setAt(patches[j].padEnd(lv.w, '.'), i, patch);
  }
  return tidy({ ...lv, rows, marks, blocks, ...(patches ? { patches } : {}) });
}

/** The block at (x, y) split into single cells of its state: the clue stays on the anchor, the others count. */
export function splitBlock(lv: EdLevel, x: number, y: number): EdLevel {
  const units = unitsOf(lv, x, y);
  if (units.length < 2 || !lv.blocks) return lv;
  const rows = lv.rows, marks = [...lv.marks], blocks = [...lv.blocks];
  units.forEach(([i, j], k) => {
    blocks[j] = setAt(blocks[j], i, '.');
    if (k) marks[j] = setAt(marks[j], i, rows[j][i] === 'e' || rows[j][i] === 'E' ? 'n' : '.');
  });
  return tidy({ ...lv, marks, blocks });
}

// ---- patches ----

const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The letter of the patch the cell at (x, y) belongs to, or null. */
export function patchAt(lv: EdLevel, x: number, y: number): string | null {
  const ch = lv.patches?.[y]?.[x];
  return ch && ch !== '.' ? ch : null;
}

const withPatches = (lv: EdLevel, grid: string[][]): EdLevel => {
  const patches = grid.map((r) => r.join(''));
  const out: EdLevel = { ...lv, patches };
  if (!patches.some((r) => /[^.]/.test(r))) delete out.patches;
  return out;
};
const gridOf = (lv: EdLevel) => Array.from({ length: lv.h }, (_, y) => (lv.patches?.[y] ?? '.'.repeat(lv.w)).padEnd(lv.w, '.').slice(0, lv.w).split(''));

/**
 * The cell at (x, y) put into patch `id`, or into a new patch (the first unused letter) when id is null. A gap, a cell
 * of another patch, or a new patch when all letters are used: the level unchanged.
 */
export function addToPatch(lv: EdLevel, x: number, y: number, id: string | null): EdLevel {
  if (!isCell(lv, x, y)) return lv;
  const now = patchAt(lv, x, y);
  if (now) return lv;
  const grid = gridOf(lv);
  const used = new Set(grid.flat());
  const letter = id ?? [...LETTERS].find((c) => !used.has(c));
  if (!letter) return lv;
  for (const [i, j] of unitsOf(lv, x, y)) grid[j][i] = letter;
  return withPatches(lv, grid);
}

/** The cell at (x, y) taken out of its patch; what is left falls into pieces as tidy says. */
export function removeFromPatch(lv: EdLevel, x: number, y: number): EdLevel {
  if (!patchAt(lv, x, y)) return lv;
  const grid = gridOf(lv);
  for (const [i, j] of unitsOf(lv, x, y)) grid[j][i] = '.';
  return tidyPatches(withPatches(lv, grid));
}

function tidyPatches(lv: EdLevel, keep?: string): EdLevel {
  if (!lv.patches) return lv;
  const grid = gridOf(lv);
  for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) if (grid[y][x] !== '.' && (!isCell(lv, x, y) || !LETTERS.includes(grid[y][x]))) grid[y][x] = '.';
  const seen = new Set<number>(), used = new Set<string>(), pieces: { ch: string; cells: [number, number][] }[] = [];
  // neighbours by the level's tiling (blocks: by an edge or a corner); a piece's size in cells (a block once)
  const geo = lv.tiling ? geoOf(lv) : null, idx = lv.tiling === 'blocks' ? geo!.cells(lv).idx : null;
  const near = (x: number, y: number) => (geo ? geo.positionsAround(x, y) : DIRS.map((d) => step(lv.w, lv.h, x, y, d) as [number, number] | null));
  const size = (cells: [number, number][]) => (idx ? new Set(cells.map(([x, y]) => idx[y * lv.w + x])).size : cells.length);
  for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
    const ch = grid[y][x];
    if (ch === '.' || seen.has(y * lv.w + x)) continue;
    const cells: [number, number][] = [[x, y]];
    seen.add(y * lv.w + x);
    for (let i = 0; i < cells.length; i++) for (const p of near(cells[i][0], cells[i][1])) {
      if (!p || seen.has(p[1] * lv.w + p[0]) || grid[p[1]][p[0]] !== ch) continue;
      seen.add(p[1] * lv.w + p[0]);
      cells.push(p);
    }
    pieces.push({ ch, cells });
  }
  // the first piece of a letter keeps it; later ones take unused letters; pieces of one cell go (but the one drawn)
  const out = grid.map((r) => r.map(() => '.'));
  const later: typeof pieces = [];
  for (const pc of pieces) {
    if (size(pc.cells) < 2 && pc.ch !== keep) continue;
    if (used.has(pc.ch)) { later.push(pc); continue; }
    used.add(pc.ch);
    for (const [x, y] of pc.cells) out[y][x] = pc.ch;
  }
  for (const pc of later) {
    const ch = [...LETTERS].find((c) => !used.has(c));
    if (!ch) break;
    used.add(ch);
    for (const [x, y] of pc.cells) out[y][x] = ch;
  }
  const next = withPatches(lv, out);
  return JSON.stringify(next.patches) === JSON.stringify(lv.patches) ? lv : next;
}

/**
 * A cell tool used on position (x, y). `tap`: the first position of a stroke (a tap on a cell that already has what the
 * tool places takes it back: a run mark or ? back to a plain count, a honey count back to plain honey). `open`: for the
 * cap tool, whether the stroke takes caps off (true) or puts them back. A new cell is capped; a cell changed keeps its
 * cap or its lack of one.
 */
export function paint(lv: EdLevel, tool: ToolId, x: number, y: number, tap: boolean, open = true): EdLevel {
  if (x < 0 || y < 0 || x >= lv.w || y >= lv.h || isLineTool(tool)) return lv;
  if (tool !== 'gap' && !canPlace(lv, x, y)) return lv;
  [x, y] = unitsOf(lv, x, y)[0]; // a block: its anchor holds its clue
  const ch = lv.rows[y][x], mark = lv.marks[y][x];
  const isOpen = ch === 'E' || ch === 'H';
  const honey = (on: boolean) => (on ? (isOpen ? 'H' : 'h') : isOpen ? 'E' : 'e');
  switch (tool) {
    case 'gap': return withCell(lv, x, y, '.', '.');
    case 'honey': return withCell(lv, x, y, honey(true), ch === 'h' || ch === 'H' ? mark : '.');
    case 'radius': {
      if (tap && (ch === 'h' || ch === 'H') && mark === 'r') return withCell(lv, x, y, ch, '.');
      return withCell(lv, x, y, honey(true), 'r');
    }
    case 'empty': return withCell(lv, x, y, honey(false), ch === 'e' || ch === 'E' ? mark : 'n');
    case 'together': case 'apart': case 'hidden': {
      const m = tool === 'together' ? 'c' : tool === 'apart' ? 'a' : 'q';
      if (tap && (ch === 'e' || ch === 'E') && mark === m) return withCell(lv, x, y, ch, 'n');
      return withCell(lv, x, y, honey(false), m);
    }
    case 'cap': {
      if (ch === '.') return lv;
      const next = open ? ch.toUpperCase() : ch.toLowerCase();
      return withCell(lv, x, y, next, mark);
    }
  }
  return lv;
}

/** Whether the cap tool's stroke starting on (x, y) takes caps off (the cell is capped) or puts them back. */
export const capsOff = (lv: EdLevel, x: number, y: number) => lv.rows[y]?.[x] === 'e' || lv.rows[y]?.[x] === 'h';

/**
 * A line tool used on a spot: a line clue of the tool's kind is put there; one of that kind there already is taken
 * away; one of another kind becomes the tool's.
 */
export function placeLine(lv: EdLevel, tool: ToolId, s: Slot): EdLevel {
  if (!isLineTool(tool) || !slotFree(lv, s.x, s.y, s.dir) || !slotClear(lv, s.x, s.y, s.dir)) return lv;
  const mod = LINE_MOD[tool];
  const i = lv.lines.findIndex(([x, y, dir]) => x === s.x && y === s.y && dir === s.dir);
  if (i < 0) return { ...lv, lines: [...lv.lines, [s.x, s.y, s.dir, mod]] };
  const lines = [...lv.lines];
  if (lines[i][3] === mod) lines.splice(i, 1);
  else lines[i] = [s.x, s.y, s.dir, mod];
  return { ...lv, lines };
}

// ---- the workspace ----
// The editor draws on a workspace twice the largest level's size, so a comb may start anywhere and grow either way;
// what is saved, checked and played is the comb trimmed out of it (trim). A comb never grows past MAX_W × MAX_H.

export const WORK_W = 2 * MAX_W + 1;
export const WORK_H = 2 * MAX_H + 1;
/** The largest level of a tiling (hexagons 33 × 17, octagons 29 × 17, blocks 33 × 17). */
const maxOf = (tiling?: Tiling) => { const g = geometryOf({ tiling, w: 1, h: 1 }); return { w: g.maxW, h: g.maxH }; };
/** The workspace of a tiling: twice its largest level and one more (odd: octagons sit at even/even on it). */
export function workspace(tiling?: Tiling): { w: number; h: number } {
  const m = maxOf(tiling);
  return { w: 2 * m.w + 1, h: 2 * m.h + 1 };
}
/** Where a trimmed level sat in the workspace: its leftmost column and, after the shift below, its top row. */
export type Place = { mx: number; my: number };

/**
 * Moving a comb left by an odd number of columns turns its high columns into low ones (odd-q: odd columns sit half a
 * cell lower); the columns that were odd then move a row down so every cell keeps its neighbours.
 */
const down = (mx: number, x: number, tiling?: Tiling) => (!tiling && (mx & 1) && (x & 1) ? 1 : 0);
// octagons move by even steps only (an octagon stays an octagon, a square a square)
const even = (v: number) => v - (v & 1);

export function cellsOf(lv: EdLevel): [number, number][] {
  const out: [number, number][] = [];
  for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) if (lv.rows[y][x] !== '.') out.push([x, y]);
  return out;
}

/**
 * How a comb is cut out: moved left by `sx` columns (its leftmost column, or one more: then an empty column comes first
 * and every column's offset swaps, which can save a row), and the size that gives. The first way that fits
 * MAX_W × MAX_H is taken, else the plain one.
 */
function cutOf(cells: [number, number][], tiling?: Tiling): { sx: number; my: number; w: number; h: number } {
  let mx = Infinity, Mx = -Infinity;
  for (const [x] of cells) { mx = Math.min(mx, x); Mx = Math.max(Mx, x); }
  if (tiling) {
    // octagons and blocks: no column offsets; octagons cut at even positions
    let my = Infinity, My = -Infinity;
    for (const [, y] of cells) { my = Math.min(my, y); My = Math.max(My, y); }
    const sx = tiling === 'oct' ? even(mx) : mx, sy = tiling === 'oct' ? even(my) : my;
    // octagon boards have odd sizes (an octagon at each corner's lattice, core/lattice.js mirrors them so)
    const odd = (n: number) => (tiling === 'oct' ? n | 1 : n);
    return { sx, my: sy, w: odd(Mx - sx + 1), h: odd(My - sy + 1) };
  }
  const ways = [mx, mx - 1].map((sx) => {
    let my = Infinity, My = -Infinity;
    for (const [x, y] of cells) { const v = y + down(sx, x); my = Math.min(my, v); My = Math.max(My, v); }
    return { sx, my, w: Mx - sx + 1, h: My - my + 1 };
  });
  return ways.find((c) => c.w <= MAX_W && c.h <= MAX_H) ?? ways[0];
}

/** The size of the comb trimmed out of its frame (0 × 0 for none). */
export function extent(lv: EdLevel, extra?: [number, number]): { w: number; h: number } {
  const cells = cellsOf(lv);
  if (extra) cells.push(extra);
  if (!cells.length) return { w: 0, h: 0 };
  const { w, h } = cutOf(cells, lv.tiling);
  return { w, h };
}

/**
 * Whether a cell may be on (x, y): one is there already, or the comb with it still fits its tiling's largest level
 * (and on octagons, (x, y) is on the lattice).
 */
export function canPlace(lv: EdLevel, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= lv.w || y >= lv.h) return false;
  if (lv.rows[y][x] !== '.') return true;
  if (lv.tiling === 'oct' && (x + y) % 2) return false;
  const e = extent(lv, [x, y]), m = maxOf(lv.tiling);
  return e.w <= m.w && e.h <= m.h;
}

/** The comb cut out of the workspace (blank 1 × 1 for none), and where it sat. */
export function trim(work: EdLevel): { lv: EdLevel; at: Place } {
  const cells = cellsOf(work);
  if (!cells.length) return { lv: blank(1, 1), at: { mx: 0, my: 0 } };
  const { sx: mx, my, w, h } = cutOf(cells, work.tiling);
  const rows = Array.from({ length: h }, () => '.'.repeat(w).split('')), marks = rows.map((r) => [...r]);
  const patches = rows.map((r) => r.map(() => '.')), blocks = rows.map((r) => r.map(() => '.'));
  // while editing a block's patch letter is on all its units; the level has it on its top-left unit (core/rules.js)
  const anchors = anchorsOf(work);
  for (const [x, y] of cells) {
    const Y = y + down(mx, x, work.tiling) - my, X = x - mx;
    rows[Y][X] = work.rows[y][x]; marks[Y][X] = work.marks[y][x];
    patches[Y][X] = !anchors || anchors(x, y)[0] === x && anchors(x, y)[1] === y ? patchAt(work, x, y) ?? '.' : '.';
    blocks[Y][X] = work.blocks?.[y]?.[x] ?? '.';
  }
  const lines = work.lines.map(([x, y, d, m]) => [x - mx, y + down(mx, x, work.tiling) - my, d, m] as Line);
  const lv = withPatches({ w, h, rows: rows.map((r) => r.join('')), marks: marks.map((r) => r.join('')), lines, ...tilingOf({ tiling: work.tiling, blocks: work.tiling === 'blocks' ? blocks.map((r) => r.join('')) : undefined }) }, patches);
  return { lv, at: { mx, my } };
}

/** A trimmed level put back where it sat, on a workspace of w × h (the inverse of trim). */
/** A level the generator filled the comb with, placed back on the work area where the comb was cut from (its patches too). */
export function filled(g: { w: number; h: number; rows: string[]; marks: string[]; lines: EdLevel['lines']; patches?: string[]; tiling?: Tiling; blocks?: string[] }, at: Place): EdLevel {
  return untrim({ w: g.w, h: g.h, rows: g.rows, marks: g.marks, lines: g.lines, ...(g.patches ? { patches: g.patches } : {}), ...tilingOf(g) }, at);
}

/** On blocks: the top-left unit of the cell at each unit (one look over the level); null for other tilings. */
function anchorsOf(lv: EdLevel): ((x: number, y: number) => [number, number]) | null {
  if (lv.tiling !== 'blocks') return null;
  const { idx, pos } = geoOf(lv).cells(lv);
  return (x, y) => { const c = idx[y * lv.w + x]; return c >= 0 ? pos[c] as [number, number] : [x, y]; };
}

export function untrim(lv: EdLevel, at: Place, w = workspace(lv.tiling).w, h = workspace(lv.tiling).h): EdLevel {
  if (lv.tiling === 'oct') at = { mx: even(at.mx), my: even(at.my) };
  const out = blank(w, h, lv.tiling);
  const rows = out.rows.map((r) => r.split('')), marks = out.marks.map((r) => r.split('')), patches = out.rows.map((r) => r.split(''));
  const blocks = out.rows.map((r) => r.split(''));
  const to = (x: number, y: number): [number, number] => { const X = x + at.mx; return [X, y + at.my - down(at.mx, X, lv.tiling)]; };
  // a block's patch letter (on its top-left unit) goes on all its units while editing
  const anchors = anchorsOf(lv);
  for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) {
    if (lv.rows[y][x] === '.') continue;
    const [X, Y] = to(x, y);
    if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
    rows[Y][X] = lv.rows[y][x]; marks[Y][X] = lv.marks[y][x]; const [ax, ay] = anchors ? anchors(x, y) : [x, y];
    patches[Y][X] = patchAt(lv, ax, ay) ?? '.';
    blocks[Y][X] = lv.blocks?.[y]?.[x] ?? '.';
  }
  const lines = lv.lines.map(([x, y, d, m]) => [...to(x, y), d, m] as Line);
  const tiled = tilingOf({ tiling: lv.tiling, blocks: lv.tiling === 'blocks' ? blocks.map((r) => r.join('')) : undefined });
  return tidy(withPatches({ w, h, rows: rows.map((r) => r.join('')), marks: marks.map((r) => r.join('')), lines, ...tiled }, patches));
}

/** A level put in the middle of a fresh workspace (moved by an even number of columns: its shape stays as stored). */
export function toWork(lv: EdLevel): EdLevel {
  const ws = workspace(lv.tiling);
  const mx = Math.floor((ws.w - lv.w) / 4) * 2, my = lv.tiling === 'oct' ? Math.floor((ws.h - lv.h) / 4) * 2 : Math.floor((ws.h - lv.h) / 2);
  return untrim(lv, { mx, my });
}

/**
 * The positions outlined on the workspace to draw on: the gaps up to two steps from the comb that a cell may go on,
 * or with no comb a patch in the middle.
 */
export function frameAround(lv: EdLevel): [number, number][] {
  const cells = cellsOf(lv);
  if (!cells.length) {
    const out: [number, number][] = [];
    const x0 = Math.floor((lv.w - 9) / 4) * 2, y0 = lv.tiling === 'oct' ? Math.floor((lv.h - 7) / 4) * 2 : Math.floor((lv.h - 7) / 2);
    for (let x = x0; x < x0 + 9; x++) for (let y = y0; y < y0 + 7; y++) if (x >= 0 && y >= 0 && x < lv.w && y < lv.h && !(lv.tiling === 'oct' && (x + y) % 2)) out.push([x, y]);
    return out;
  }
  const seen = new Set(cells.map(([x, y]) => y * lv.w + x));
  const geo = lv.tiling ? geometryOf(lv) : null;
  const near = (x: number, y: number) => (geo ? geo.positionsAround(x, y) : ['n', 'ne', 'se', 's', 'sw', 'nw'].map((d) => step(lv.w, lv.h, x, y, d) as [number, number] | null));
  let ring = cells;
  const out: [number, number][] = [];
  for (let k = 0; k < 2; k++) {
    const next: [number, number][] = [];
    for (const [x, y] of ring) for (const p of near(x, y)) {
      if (!p || seen.has(p[1] * lv.w + p[0])) continue;
      seen.add(p[1] * lv.w + p[0]);
      next.push(p);
      if (canPlace(lv, p[0], p[1])) out.push(p);
    }
    ring = next;
  }
  return out;
}

/** How many cells the level has (a block once; one letter may name blocks apart from each other). */
export function cellCount(lv: EdLevel): number {
  if (lv.tiling === 'blocks') return geoOf(lv).cells(lv).pos.length;
  return lv.rows.reduce((k, r) => k + r.replace(/\./g, '').length, 0);
}

/** The same level? (for the history and saving) */
const keyOf = (l: EdLevel) => JSON.stringify([l.w, l.h, l.rows, l.marks, l.lines, l.patches?.some((r) => /[^.]/.test(r)) ? l.patches : null, ...(l.tiling ? [l.tiling, l.blocks ?? null] : [])]);
export const sameLevel = (a: EdLevel, b: EdLevel) => keyOf(a) === keyOf(b);
