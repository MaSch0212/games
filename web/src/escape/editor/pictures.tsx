// The tools' pictures: little levels drawn as the game draws them, in the chosen colour and the theme that is shown.
import type { JSX } from 'solid-js';
import { Icon } from '../../shared/Icon';
import type { Layout } from '../core/types';
import { levelPicture } from '../game/level-picture';
import type { ToolId } from './tools';

const one = (kind: string): Layout => ({ rows: ['####', '#..#', '#..#', '####'], blocks: ['....', '.AA.', '.AA.', '....'], kinds: [`A${kind}`], exits: [] });
const floor = (ch: string): Layout => ({ rows: ['####', `#${ch}${ch}#`, `#${ch}${ch}#`, '####'], blocks: ['....', '....', '....', '....'], kinds: [], exits: [] });
const exit = (entry?: string, color = 1): Layout => { const ch = entry ? 'A' : `${color}`; return { rows: ['####', '#..#', '#..#', `#${ch}${ch}#`], blocks: ['....', '....', '....', '....'], kinds: [], exits: entry ? [`A${entry}`] : [] }; };

const other = (c: number) => (c % 7) + 1;
const OF: Record<Exclude<ToolId, 'erase'>, (c: number) => Layout> = {
  block: (c) => one(`${c}`), stone: () => one('0'), floor: () => floor('.'), exit: (c) => exit(undefined, c),
  mat: (c) => floor(String.fromCharCode(96 + c)), paint: (c) => floor(String.fromCharCode(115 + c)),
  ice: () => one('2i3'), arrow: () => one('5h'), layer: (c) => one(`${other(c)}${c}`), key: () => one('3k'), lock: () => one('3l'), fuse: () => one('1f8'),
  shutter: () => exit('4c'), change: (c) => exit(`${other(c)}${c}`), count: () => exit('2x3'),
};
export const toolPicture = (id: ToolId, color: number): string | JSX.Element => (id === 'erase' ? <Icon name="eraser" class="ui-i" /> : levelPicture(OF[id](color), 52));
