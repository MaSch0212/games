// The trays set by hand: dragged to another place, and made mystery, locked or joined ones with a tap. As in tools.ts nothing here
// changes a level: each function answers a new one, or why not. A silver key and its lock, and a joined pair, always stay whole.
import { compile, readLane, readPart, supply, writeLane } from '../core/board.js';
import type { Layout, TrayPart } from '../core/types';
import { cropped } from './tools';

export type TrayTool = 'trayPlain' | 'trayHidden' | 'trayLock' | 'trayJoin' | 'trayIce' | 'trayWool' | 'trayDuo';
export const TRAY_TOOLS: TrayTool[] = ['trayPlain', 'trayHidden', 'trayLock', 'trayJoin', 'trayIce', 'trayWool', 'trayDuo'];
export const isTrayTool = (id: string): id is TrayTool => (TRAY_TOOLS as string[]).includes(id);
/** A tray: its lane, and how many are before it. */
export type Spot = { lane: number; i: number };
/** Why a tap or a drag did nothing: strings.ts `tray.*`. */
export type Refused = 'last' | 'locked' | 'noKey' | 'noMate' | 'noBall' | 'lastWool' | 'noDuo';

type Tray = TrayPart;
const lanesOf = (l: Layout): Tray[][] => l.lanes.map((x) => readLane(x) ?? []);
/** The balls of wool that lie in boxes, 1 to 3. */
const ballsOf = (l: Layout) => [1, 2, 3].filter((w) => l.parts.some((p) => { const r = readPart(p); return !!r && !r.gives && r.key === w + 3; }));
const NOTHING = { hidden: false, lock: false, ice: false, wool: 0 };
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
    if (lastWool(lanes, t)) return 'lastWool';
    locked.o.lock = false; Object.assign(t, NOTHING, { lock: true, link: '' });
    return withLanes(l, lanes);
  }
  if (t.lock) return 'locked';
  if (tool === 'trayWool') {
    const balls = ballsOf(l), next = balls[t.wool ? balls.indexOf(t.wool) + 1 : 0] ?? 0;
    if (!balls.length) return 'noBall';
    if (lastWool(lanes, t)) return 'lastWool';
    Object.assign(t, NOTHING, { wool: next });
    return withLanes(l, lanes);
  }
  if (tool === 'trayDuo') return pair(l, lanes, t, at);
  if (tool !== 'trayJoin' && lastWool(lanes, t)) return 'lastWool';
  if (tool === 'trayHidden') Object.assign(t, NOTHING, { hidden: !t.hidden });
  else if (tool === 'trayIce') Object.assign(t, NOTHING, { ice: !t.ice });
  else if (tool === 'trayPlain') { Object.assign(t, NOTHING); unlink(lanes, t.link); }
  else return join(l, lanes, t, at);
  return withLanes(l, lanes);
}
/** Whether a wool would lie nowhere without this tray. */
const lastWool = (lanes: Tray[][], t: Tray) => !!t.wool && lanes.flat().filter((x) => x.wool === t.wool).length === 1;
/** One tray for two colours, out of this one and the next of another colour close behind it; or two again. */
function pair(l: Layout, lanes: Tray[][], t: Tray, at: Spot): Layout | Refused {
  const lane = lanes[at.lane]!;
  if (t.two) { lane.splice(at.i + 1, 0, { ...NOTHING, color: t.two, two: 0, link: '' }); t.two = 0; return withLanes(l, lanes); }
  const i = lane.findIndex((o, k) => k > at.i && k <= at.i + 4 && o.color !== t.color && !o.two && !o.lock && !o.link && !o.ice && !o.wool);
  if (i < 0) return 'noDuo';
  t.two = lane[i]!.color;
  lane.splice(i, 1);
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
  if (B.errors || !compile(l, { now: true }).errors) return sheet;
  const lanes = lanesOf(sheet), need: number[] = supply(B), keys = B.boxes.filter((b) => b.key === 3).length;
  for (const t of lanes.flat()) { need[t.color]!--; if (t.two) need[t.two]!--; }
  need.forEach((n, color) => {
    for (; n < 0; n++) {
      const of = lanes.flatMap((x, lane) => x.flatMap((t, i) => (t.color === color || t.two === color ? [{ lane, i, t }] : []))).sort((a, b) => Number(a.t.lock) - Number(b.t.lock) || b.i - a.i)[0]!;
      if (of.t.two) { if (of.t.color === color) of.t.color = of.t.two; of.t.two = 0; continue; } // (its other half stays)
      unlink(lanes, of.t.link);
      lanes[of.lane]!.splice(of.i, 1);
    }
    for (; n > 0; n--) lanes.reduce((a, b) => (b.length < a.length ? b : a)).push({ ...NOTHING, color, two: 0, link: '' });
  });
  const all = lanes.flatMap((x) => x.map((t, i) => ({ t, i }))).sort((a, b) => b.i - a.i).map((x) => x.t);
  let locks = all.filter((t) => t.lock).length;
  for (const t of all) if (t.lock && locks > keys) { t.lock = false; locks--; }
  for (const t of all) if (!t.lock && !t.link && !t.wool && locks < keys) { Object.assign(t, NOTHING, { lock: true }); locks++; }
  // wool goes with its ball, and a new ball gets a tray at the back
  const balls = ballsOf(l);
  for (const t of all) if (!balls.includes(t.wool)) t.wool = 0;
  for (const w of balls) if (!all.some((t) => t.wool === w)) { const t = all.find((x) => !x.lock && !x.wool && !x.link); if (t) Object.assign(t, NOTHING, { wool: w }); }
  // no lane stays empty
  for (const x of lanes) if (!x.length) { const long = lanes.reduce((a, b) => (b.length > a.length ? b : a)); if (long.length > 1) { const t = long.pop()!; unlink(lanes, t.link); x.push(t); } }
  return withLanes(sheet, lanes.filter((x) => x.length));
}
