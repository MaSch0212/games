// The Hive editor's tools and the edits they make on a level ({ w, h, rows, marks, lines }, core/rules.js): cells of
// honey or empty comb with their clue, gaps, caps taken off or put back, and line clues on the spots the comb leaves
// for them. Pure functions: every edit returns a new level (or the same one when nothing changed), always tidy (no
// line clue where none may be).
import { MAX_H, MAX_W, step } from '../core/grid.js';
import { BEHIND, linesClash } from '../core/rules.js';

export type Line = [number, number, string, string];
export type EdLevel = { w: number; h: number; rows: string[]; marks: string[]; lines: Line[] };
export type Slot = { x: number; y: number; dir: string };

export type ToolId = 'honey' | 'empty' | 'together' | 'apart' | 'hidden' | 'radius' | 'gap' | 'cap' | 'line' | 'lineTogether' | 'lineApart';

/** The tools in the palette's order, in groups; `title`: the string key of its name. */
export const TOOL_GROUPS: { title: string; tools: { id: ToolId; title: string }[] }[] = [
  { title: 'edGroup.cells', tools: [
    { id: 'honey', title: 'tool.honey' }, { id: 'empty', title: 'tool.empty' }, { id: 'gap', title: 'tool.gap' }, { id: 'cap', title: 'tool.cap' },
  ] },
  { title: 'edGroup.clues', tools: [
    { id: 'together', title: 'feat.together.title' }, { id: 'apart', title: 'feat.apart.title' }, { id: 'hidden', title: 'feat.hidden.title' },
    { id: 'radius', title: 'feat.radius.title' },
  ] },
  { title: 'edGroup.lines', tools: [
    { id: 'line', title: 'tool.line' }, { id: 'lineTogether', title: 'tool.lineTogether' }, { id: 'lineApart', title: 'tool.lineApart' },
  ] },
];
export const TOOLS = TOOL_GROUPS.flatMap((g) => g.tools);
/** The tools that place line clues (a tap on a spot), not cells. */
export const isLineTool = (t: ToolId) => t === 'line' || t === 'lineTogether' || t === 'lineApart';
const LINE_MOD: Record<string, string> = { line: '', lineTogether: 'c', lineApart: 'a' };

const isCell = (lv: EdLevel, x: number, y: number) => x >= 0 && y >= 0 && x < lv.w && y < lv.h && lv.rows[y][x] !== '.';
const setAt = (s: string, x: number, ch: string) => s.slice(0, x) + ch + s.slice(x + 1);

/** A level of w × h gaps. */
export function blank(w: number, h: number): EdLevel {
  return { w, h, rows: Array.from({ length: h }, () => '.'.repeat(w)), marks: Array.from({ length: h }, () => '.'.repeat(w)), lines: [] };
}

/** A new level's start: a small comb of capped empty cells, its middle open. */
export function startLevel(): EdLevel {
  const rows = ['.eeeee.', 'eeeeeee', 'eeeEeee', 'eeeeeee', '.e.e.e.'];
  return { w: 7, h: 5, rows, marks: rows.map((r) => r.replace(/[eE]/g, 'n')), lines: [] };
}

/** Whether a line clue may sit on (x, y) along dir: a cell there, and no cell on the edge it is drawn on. */
export function slotFree(lv: EdLevel, x: number, y: number, dir: string): boolean {
  if (!isCell(lv, x, y) || !BEHIND[dir]) return false;
  const p = step(lv.w, lv.h, x, y, BEHIND[dir]);
  return !p || !isCell(lv, p[0], p[1]);
}

/** Whether a line clue on the spot would sit clear of every other line clue's number (rules.js linesClash). */
export function slotClear(lv: EdLevel, x: number, y: number, dir: string): boolean {
  return lv.lines.every(([a, b, d]) => (a === x && b === y && d === dir) || !linesClash([x, y, dir], [a, b, d]));
}

/** Every spot a line clue may go: free, and clear of the others (a spot that has one stays offered, to change it). */
export function lineSlots(lv: EdLevel): Slot[] {
  const out: Slot[] = [];
  for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) for (const dir of ['s', 'se', 'sw']) if (slotFree(lv, x, y, dir) && slotClear(lv, x, y, dir)) out.push({ x, y, dir });
  return out;
}

/** The level without line clues where none may be (twice on one spot, or on another's number: the first stays). */
export function tidy(lv: EdLevel): EdLevel {
  const kept: EdLevel['lines'] = [];
  const lines = lv.lines.filter((l) => {
    const [x, y, dir] = l;
    if (!slotFree(lv, x, y, dir) || kept.some(([a, b, d]) => (a === x && b === y && d === dir) || linesClash([x, y, dir], [a, b, d]))) return false;
    kept.push(l);
    return true;
  });
  return lines.length === lv.lines.length ? lv : { ...lv, lines };
}

function withCell(lv: EdLevel, x: number, y: number, ch: string, mark: string): EdLevel {
  if (lv.rows[y][x] === ch && lv.marks[y][x] === mark) return lv;
  const rows = [...lv.rows], marks = [...lv.marks];
  rows[y] = setAt(rows[y], x, ch);
  marks[y] = setAt(marks[y], x, mark);
  return tidy({ ...lv, rows, marks });
}

/**
 * A cell tool used on position (x, y). `tap`: the first position of a stroke (a tap on a cell that already has what the
 * tool places takes it back: a run mark or ? back to a plain count, a honey count back to plain honey). `open`: for the
 * cap tool, whether the stroke takes caps off (true) or puts them back. A new cell is capped; a cell changed keeps its
 * cap or its lack of one.
 */
export function paint(lv: EdLevel, tool: ToolId, x: number, y: number, tap: boolean, open = true): EdLevel {
  if (x < 0 || y < 0 || x >= lv.w || y >= lv.h || isLineTool(tool)) return lv;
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

/** The level on a frame of w × h (columns and rows added or taken away at the right and the bottom). */
export function resized(lv: EdLevel, w: number, h: number): EdLevel {
  w = Math.max(1, Math.min(MAX_W, w));
  h = Math.max(1, Math.min(MAX_H, h));
  if (w === lv.w && h === lv.h) return lv;
  const fit = (s: string) => (s.length >= w ? s.slice(0, w) : s + '.'.repeat(w - s.length));
  const rows = Array.from({ length: h }, (_, y) => fit(lv.rows[y] ?? ''));
  const marks = Array.from({ length: h }, (_, y) => fit(lv.marks[y] ?? ''));
  return tidy({ w, h, rows, marks, lines: lv.lines.filter(([x, y]) => x < w && y < h) });
}

/** How many cells the level has. */
export const cellCount = (lv: EdLevel) => lv.rows.reduce((k, r) => k + r.replace(/\./g, '').length, 0);

/** The same level? (for the history and saving) */
export const sameLevel = (a: EdLevel, b: EdLevel) => JSON.stringify([a.w, a.h, a.rows, a.marks, a.lines]) === JSON.stringify([b.w, b.h, b.rows, b.marks, b.lines]);
