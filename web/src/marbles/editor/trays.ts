// The trays set by hand: dragged to another place, and made mystery, locked or joined ones with a tap. As in tools.ts nothing here
// changes a level: each function answers a new one, or why not. A silver key and its lock, and a joined pair, always stay whole.
import { compile, readLane, supply, writeLane } from '../core/board.js';
import type { Layout } from '../core/types';
import { cropped } from './tools';

export type TrayTool = 'trayPlain' | 'trayHidden' | 'trayLock' | 'trayJoin';
export const TRAY_TOOLS: TrayTool[] = ['trayPlain', 'trayHidden', 'trayLock', 'trayJoin'];
export const isTrayTool = (id: string): id is TrayTool => (TRAY_TOOLS as string[]).includes(id);
/** A tray: its lane, and how many are before it. */
export type Spot = { lane: number; i: number };
/** Why a tap or a drag did nothing: strings.ts `tray.*`. */
export type Refused = 'last' | 'locked' | 'noKey' | 'noMate';

type Tray = { color: number; hidden: boolean; lock: boolean; link: string };
const lanesOf = (l: Layout): Tray[][] => l.lanes.map((x) => readLane(x) ?? []);
const withLanes = (l: Layout, lanes: Tray[][]): Layout => ({ ...l, lanes: lanes.map(writeLane) });
const unlink = (lanes: Tray[][], link: string) => { if (link) for (const t of lanes.flat()) if (t.link === link) t.link = ''; };
const spotOf = (lanes: Tray[][], t: Tray): Spot => { const lane = lanes.findIndex((x) => x.includes(t)); return { lane, i: lanes[lane]!.indexOf(t) }; };

/** A tray dragged: in front of the one that is number `to.i` of lane `to.lane` (behind them all: as many as there are). A joined one that comes to lie away from its partner's lane is loose again. */
export function moveTray(l: Layout, from: Spot, to: Spot): Layout | Refused {
  const lanes = lanesOf(l), t = lanes[from.lane]?.[from.i];
  if (!t || !lanes[to.lane] || (from.lane === to.lane && (to.i === from.i || to.i === from.i + 1))) return l;
  if (from.lane !== to.lane && lanes[from.lane]!.length === 1) return 'last';
  lanes[from.lane]!.splice(from.i, 1);
  lanes[to.lane]!.splice(from.lane === to.lane && to.i > from.i ? to.i - 1 : to.i, 0, t);
  const mate = t.link && lanes.flat().find((x) => x !== t && x.link === t.link);
  if (mate && Math.abs(spotOf(lanes, mate).lane - to.lane) !== 1) unlink(lanes, t.link);
  return withLanes(l, lanes);
}

/** A tap on a tray with one of the tray tools; a second one takes a mystery back and joins with the next one that can be. */
export function tapTray(l: Layout, tool: TrayTool, at: Spot): Layout | Refused {
  const lanes = lanesOf(l), t = lanes[at.lane]?.[at.i];
  if (!t) return l;
  if (tool === 'trayLock') {
    if (t.lock) return 'locked';
    // there are as many locks as silver keys, so one comes over: the nearest
    const locked = lanes.flatMap((x, lane) => x.flatMap((o, i) => (o.lock ? [{ o, far: Math.abs(lane - at.lane) + Math.abs(i - at.i) }] : []))).sort((a, b) => a.far - b.far)[0];
    if (!locked) return 'noKey';
    unlink(lanes, t.link);
    locked.o.lock = false; t.lock = true; t.hidden = false; t.link = '';
    return withLanes(l, lanes);
  }
  if (t.lock) return 'locked';
  if (tool === 'trayHidden') t.hidden = !t.hidden;
  else if (tool === 'trayPlain') { t.hidden = false; unlink(lanes, t.link); }
  else return join(l, lanes, t, at);
  return withLanes(l, lanes);
}
function join(l: Layout, lanes: Tray[][], t: Tray, at: Spot): Layout | Refused {
  // those beside it in both lanes, the nearest first
  const near = [0, 1, -1].flatMap((d) => [1, -1].map((s) => lanes[at.lane + s]?.[at.i + d])), mate = t.link ? lanes.flat().find((x) => x !== t && x.link === t.link) : undefined;
  const link = t.link || [...'abcdefghijklmnopqrstuvwxyz'].find((ch) => !lanes.flat().some((x) => x.link === ch));
  unlink(lanes, t.link);
  if (!link) return 'noMate';
  for (const o of near.slice(mate ? near.indexOf(mate) + 1 : 0)) {
    if (!o || o.lock || o.link) continue;
    const to = spotOf(lanes, o);
    // two pairs between the same lanes may not cross, or neither could ever be filled
    const crosses = lanes[at.lane]!.some((x, i) => { const y = x.link && lanes[to.lane]!.findIndex((z) => z.link === x.link); return typeof y === 'number' && y >= 0 && (i - at.i) * (y - to.i) <= 0; });
    if (crosses) continue;
    t.link = o.link = link;
    return withLanes(l, lanes);
  }
  return mate ? withLanes(l, lanes) : 'noMate'; // after the last one it is loose again
}

/**
 * Trays somebody has put in order, after the boxes have changed: they stay where they are; of a colour there are too many of now the last ones
 * go, and what is missing comes behind the shortest lane. The same where the board cannot be told yet, or already fits.
 */
export function mended(sheet: Layout): Layout {
  const l = cropped(sheet), B = compile(l, { free: true });
  if (B.errors || !compile(l).errors) return sheet;
  const lanes = lanesOf(sheet), need: number[] = supply(B), keys = B.boxes.filter((b) => b.key === 3).length;
  for (const t of lanes.flat()) need[t.color]!--;
  need.forEach((n, color) => {
    for (; n < 0; n++) {
      const of = lanes.flatMap((x, lane) => x.flatMap((t, i) => (t.color === color ? [{ lane, i, t }] : []))).sort((a, b) => Number(a.t.lock) - Number(b.t.lock) || b.i - a.i)[0]!;
      unlink(lanes, of.t.link);
      lanes[of.lane]!.splice(of.i, 1);
    }
    for (; n > 0; n--) lanes.reduce((a, b) => (b.length < a.length ? b : a)).push({ color, hidden: false, lock: false, link: '' });
  });
  const all = lanes.flatMap((x) => x.map((t, i) => ({ t, i }))).sort((a, b) => b.i - a.i).map((x) => x.t);
  let locks = all.filter((t) => t.lock).length;
  for (const t of all) if (t.lock && locks > keys) { t.lock = false; locks--; }
  for (const t of all) if (!t.lock && !t.link && locks < keys) { t.lock = true; t.hidden = false; locks++; }
  // no lane stays empty
  for (const x of lanes) if (!x.length) { const long = lanes.reduce((a, b) => (b.length > a.length ? b : a)); if (long.length > 1) { const t = long.pop()!; unlink(lanes, t.link); x.push(t); } }
  return withLanes(sheet, lanes.filter((x) => x.length));
}
