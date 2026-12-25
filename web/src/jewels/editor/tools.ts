// The tools of the Jewels editor and what each makes of a cell. A jewel's kind and what lies on it (a chain, a fuse, a
// lantern, the mark of a special jewel) are placed on their own: either keeps the other.
import { JEWELS } from '../core/cells.js';
import type { Cell } from './grid';

export type ToolId = '*' | 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'ember' | 'thunder' | 'aurora' | 'prism' | 'chain' | 'fuse' | 'stone' | 'key' | 'lantern' | 'treasure' | 'frost' | 'gap' | 'empty' | 'erase';

export const JEWEL_TOOLS = [...JEWELS] as ToolId[];
export const SPECIALS: ToolId[] = ['ember', 'thunder', 'aurora', 'prism'];
export const TOOLS: ToolId[] = ['*', ...JEWEL_TOOLS, ...SPECIALS, 'chain', 'fuse', 'stone', 'treasure', 'key', 'lantern', 'frost', 'gap', 'empty', 'erase'];
/** The most moves a fuse can have (core/cells.js: a letter). */
export const MOST_FUSE = 26;

/** The tools in the palette for a level or a puzzle, in groups. */
export const groupsFor = (puzzle: boolean, colors: number): { id: string; tools: ToolId[] }[] => (puzzle
  ? [{ id: 'jewels', tools: JEWEL_TOOLS }, { id: 'obstacles', tools: ['chain', 'fuse', 'stone', 'key', 'gap', 'empty'] }]
  : [{ id: 'jewels', tools: ['*', ...JEWEL_TOOLS.slice(0, colors)] }, { id: 'specials', tools: SPECIALS }, { id: 'obstacles', tools: ['frost', 'chain', 'fuse', 'stone', 'treasure', 'key', 'lantern', 'gap'] }]);

/** Chains, hits and layers a tool can place, and how many of them a cell has. */
const LEVELS: Partial<Record<ToolId, { most: number; of: (c: Cell) => number }>> = {
  chain: { most: 2, of: (c) => ' xy'.indexOf(/^[a-g*]/.test(c.text) ? c.text[1] : ' ') },
  stone: { most: 3, of: (c) => (c.text[0] === 'S' ? Number(c.text[1]) : 0) },
  treasure: { most: 3, of: (c) => (c.text[0] === 'T' ? Number(c.text[1]) : 0) },
  frost: { most: 2, of: (c) => c.frost },
};
/** How many a stroke places that begins on this cell: one more than it has, after the most one again. */
export function nextLevel(id: ToolId, c: Cell): number {
  const l = LEVELS[id];
  return l ? (Math.max(0, l.of(c)) % l.most) + 1 : 1;
}

/** `level`: chains, hits or layers; `fuse`: the moves of a fuse. */
export function brush(id: ToolId, c: Cell, o: { level: number; fuse: number; puzzle: boolean }): Cell {
  const jewel = /^[a-g*]/.test(c.text), kind = jewel ? c.text[0] : o.puzzle ? 'a' : '*';
  const put = (text: string): Cell => ({ ...c, text });
  switch (id) {
    case 'erase': return { text: o.puzzle ? '__' : '*.', frost: 0 };
    case 'gap': return { text: '##', frost: 0 };
    case 'empty': return put('__');
    case 'ember': return put(`${kind}e`);
    case 'thunder': return put(`${kind}b`);
    case 'aurora': return put(`${kind}u`);
    case 'lantern': return put(`${kind}l`);
    case 'prism': return put('P.');
    case 'chain': return put(kind + ' xy'[o.level]);
    case 'fuse': return put(kind + String.fromCharCode(64 + o.fuse));
    case 'stone': return put(`S${o.level}`);
    case 'treasure': return put(`T${o.level}`);
    case 'key': return put('K.');
    case 'frost': return c.text === '##' ? c : { ...c, frost: o.level };
    default: return put(id + (jewel ? c.text[1] : '.'));
  }
}
