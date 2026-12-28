// The tools' pictures: what they make, cut out of little levels as the game draws them, in the chosen colour and the theme
// that is shown.
import type { JSX } from 'solid-js';
import { Icon } from '../../shared/Icon';
import type { Layout } from '../core/types';
import { levelPicture, pictureOf } from '../game/level-picture';
import { drawCoupling, drawMarble, drawTray, geometryOf } from '../game/paint';
import type { DrawnTool, Dealing, ToolId } from './tools';
import { isTrayTool } from './trays';

type Part = [Partial<Layout>, { x: number; y: number; w: number; h: number }];
const ONE = { x: 0.96, y: 0.94, w: 1.08, h: 1.1 };
const one = (kind: string): Part => [{ rows: ['...', '.A.', '...'], parts: [`A${kind}`] }, ONE];
/** A box that is not free: its lid is on. */
const shut = (kind: string): Part => [{ rows: ['...', '.A.', '222'], parts: [`A${kind}`] }, ONE];
const cover = (c: string, row = '.2.'): Part => [{ rows: ['...', row, '444'], covers: [c] }, ONE];

const OF: Record<DrawnTool, (c: number) => Part> = {
  box: (c) => one(`${c}`), empty: () => [{ rows: ['####', '#..#', '#..#', '####'] }, { x: 0.4, y: 0.4, w: 3.2, h: 3.2 }], tube: () => [{ rows: ['....', '.==.', '....'] }, { x: 0.9, y: 0.4, w: 2.2, h: 2.2 }],
  feeder: (c) => one(`Fv${c}${c}`), gear: (c) => one(`F+${c}${c}`), chest: (c) => one(`F!${c}${c}`),
  hidden: () => shut('2?'), arrow: () => one('5>'), key: () => one('1ks'), geode: () => shut('2*'),
  tied: () => [{ rows: ['....', '.AB.', '....'], parts: ['A1=B', 'B2=A'] }, { x: 0.9, y: 0.4, w: 2.2, h: 2.2 }],
  plate: () => cover('p1111:9'), crate: () => cover('c1111:3'), glass: () => cover('g1111:2'), chain: () => [{ rows: ['....', '.22.', '4444'], covers: ['l1121:1'] }, { x: 0.9, y: 0.4, w: 2.2, h: 2.2 }],
  bolt: () => [{ rows: ['....', '.22.', '4444'], covers: ['b1121:<'] }, { x: 0.9, y: 0.4, w: 2.2, h: 2.2 }], chameleon: () => [{ rows: ['....', '.AB.', '....'], parts: ['A1~', 'B2~'] }, ONE], big: () => [{ rows: ['....', '.2-.', '....'] }, { x: 0.9, y: 0.4, w: 2.2, h: 2.2 }],
  mixed: (c) => shut(`${c}+${(c % 9) + 1}${((c + 2) % 9) + 1}`), moon: () => one('2o'), ball: () => one('1ka'),
  roller: () => [{ rows: ['....', '.22.', '4444'], covers: ['r1121:<'] }, { x: 0.9, y: 0.4, w: 2.2, h: 2.2 }],
  cat: () => [{ rows: ['....', '.22.', '4444'], covers: ['n1111:>'] }, { x: 0.9, y: 0.4, w: 2.2, h: 2.2 }],
  gate: () => cover('d1111:x'), parcel: (c) => cover(`k1111:${c}2`), stack: (c) => [{ rows: ['...', '.2.', '...'], covers: [`s1111:${c}`] }, ONE],
};
const NOTHING: Layout = { rows: [], parts: [], covers: [], lanes: [], room: 9 };
export const toolPicture = (id: DrawnTool, color: number) => { const [l, box] = OF[id](color); return levelPicture({ ...NOTHING, ...l }, 52, 52, box); };
const TRAY = { trayPlain: 'plain', trayHidden: 'veiled', trayLock: 'lock', trayJoin: 'coupled', trayIce: 'ice', trayWool: 'wool', trayDuo: 'duo' } as const;
export const toolSign = (id: ToolId, color: number): string | JSX.Element => (isTrayTool(id) ? trayPicture(TRAY[id]) : id === 'erase' ? <Icon name="eraser" class="ui-i" /> : toolPicture(id, color));

/** One tray, plain, veiled or with a lock; two that are joined. */
export function trayPicture(kind: Dealing['trays'] | 'lock' | 'ice' | 'wool' | 'duo', size = 52): string {
  const two = kind === 'coupled' || kind === 'both';
  return pictureOf({ x: two ? -0.62 : -0.6, y: two ? -1.1 : -0.56, w: two ? 2.3 : 1.2, h: two ? 2.3 : 1.2 }, size, size, (g, t) => {
    drawTray(g, { color: 1, hidden: kind === 'veiled' || kind === 'both', lock: kind === 'lock', two: kind === 'duo' ? 2 : 0, ice: kind === 'ice' ? 2 : 0, wool: kind === 'wool' ? 1 : 0 }, t, false);
    if (!two) return;
    g.save(); g.translate(1.06 * t, 0); drawTray(g, { color: 2, hidden: kind === 'both', lock: false }, t, false); g.restore();
    drawCoupling(g, 0.33 * t, 0.02 * t, 0.73 * t, 0.02 * t, t);
  });
}
/** A belt with room for `room` threes. */
export function beltPicture(room: number): string {
  const g = geometryOf({ W: 3, H: 0, room, lanes: [[], []] }, 0), w = g.straight + 1.6;
  return pictureOf({ x: g.cx - w / 2, y: (g.top + g.low) / 2 - w / 2, w, h: w }, 52, 52, (c, t) => {
    // the belt as a dark loop, and as many marbles on it as there is room for threes
    c.strokeStyle = '#0d1220'; c.lineWidth = 0.75 * t; c.beginPath(); c.roundRect((g.cx - g.straight / 2 - (g.low - g.top) / 2) * t, g.top * t, (g.straight + g.low - g.top) * t, (g.low - g.top) * t, ((g.low - g.top) / 2) * t); c.stroke();
    c.lineWidth = 0.55 * t; c.strokeStyle = '#7f8db0'; c.stroke();
    for (let i = 0; i < room; i++) { const [x, y] = g.at((i * g.n) / room); drawMarble(c, 3, x * t, y * t, Math.max(g.r, 0.05 * w) * t); }
  });
}
/** Lanes of trays, more or less mixed. */
export function lanesPicture(lanes: number, colours: number[][]): string {
  const w = lanes * 1.06 + 0.16, h = Math.max(w, colours[0]!.length * 0.67 + 0.4);
  return pictureOf({ x: -0.6 - (h - w) / 2, y: -0.4 - (h - (colours[0]!.length * 0.67 + 0.4)) / 2, w: h, h }, 52, 52, (g, t) => { for (let l = 0; l < lanes; l++) colours[l % colours.length]!.forEach((color, i) => { g.save(); g.translate(l * 1.06 * t, i * 0.67 * t); drawTray(g, { color, hidden: false, lock: false }, t, false); g.restore(); }); });
}
