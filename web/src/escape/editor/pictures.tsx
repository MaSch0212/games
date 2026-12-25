// The tools' pictures: what they make, cut out of little levels as the game draws them, in the chosen colour and the theme
// that is shown.
import type { JSX } from 'solid-js';
import { Icon } from '../../shared/Icon';
import type { Layout } from '../core/types';
import { levelPicture } from '../game/level-picture';
import type { DrawnTool, ToolId } from './tools';

type Part = [Layout, { x: number; y: number; w: number; h: number }];
const EMPTY = ['...', '...', '...'];
const one = (kind: string): Part => [{ rows: ['###', '###', '###'], blocks: ['...', '.A.', '...'], kinds: [`A${kind}`], exits: [] }, { x: 0.98, y: 0.95, w: 1.04, h: 1.1 }];
const floor = (ch: string): Part => [{ rows: ['###', `#${ch}#`, '###'], blocks: EMPTY, kinds: [], exits: [] }, { x: 1, y: 1, w: 1, h: 1 }];
const exit = (entry?: string, color = 1): Part => [{ rows: ['###', '#.#', `#${entry ? 'A' : color}#`], blocks: EMPTY, kinds: [], exits: entry ? [`A${entry}`] : [] }, { x: 0.95, y: 1.75, w: 1.1, h: 0.95 }];
const FIELD: Part = [{ rows: ['####', '#..#', '#..#', '####'], blocks: Array(4).fill('....'), kinds: [], exits: [] }, { x: 0.5, y: 0.5, w: 3, h: 3 }];

const other = (c: number) => (c % 7) + 1;
const OF: Record<DrawnTool, (c: number) => Part> = {
  block: (c) => one(`${c}`), stone: () => one('0'), floor: () => FIELD, exit: (c) => exit(undefined, c),
  mat: (c) => floor(String.fromCharCode(96 + c)), paint: (c) => floor(String.fromCharCode(115 + c)),
  ice: () => one('2i3'), arrow: () => one('5h'), layer: (c) => one(`${other(c)}${c}`), key: () => one('3k'), lock: () => one('3l'), fuse: () => one('1f8'), crate: () => one('0c5'),
  shutter: () => exit('4c'), change: (c) => exit(`${other(c)}${c}`), count: () => exit('2x3'), frost: () => exit('2i4'), latch: () => exit('3l'),
};
export const toolPicture = (id: DrawnTool, color: number) => levelPicture(OF[id](color)[0], 52, 52, OF[id](color)[1]);
export const toolSign = (id: ToolId, color: number): string | JSX.Element => (id === 'erase' ? <Icon name="eraser" class="ui-i" /> : toolPicture(id, color));
