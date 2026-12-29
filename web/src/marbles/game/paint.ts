// Canvas drawing of a Marbles machine: the board of boxes in its housing, the funnel, the belt and the lanes of trays, and what
// lies on the boxes. Shared by the board in play, the editor, the small pictures and the help's scenes.
//
// Everything is measured in cells of the board; (0, 0) is the grid's corner. The housing is Crates' stone, lit from above: each
// piece has a top and, below it, its front side; the board, the funnel, the belt and the lanes are cut into it. Each colour has
// a shape of its own (its sign), on boxes, marbles and trays, for players who turn that on in the settings.
import { aside, drawFloor, room } from '../../crates/game/paint.js';
import { colourShapes } from '../../shared/prefs';
import { theme } from '../../shared/theme';
import { compile, ICE, MOON, placesOf, readCover, readLane, readPart } from '../core/board.js';
import { colorOf, filled, openable, placeOn, start } from '../core/play.js';
import type { Board, CoverKind, CoverPart, Layout, State } from '../core/types';

type Ctx = CanvasRenderingContext2D;
const TAU = 2 * Math.PI;
/** light, base, dark, edge of a colour; 0 is what nobody knows yet */
export const TONES: [string, string, string, string][] = [
  ['#b9c1d3', '#8f99b0', '#6d778f', '#454d61'],
  ['#ff8f8f', '#ee4456', '#c92f42', '#86192a'], ['#8dbcff', '#3f7df2', '#2a60cb', '#1a3d86'], ['#ffee9a', '#ffd02e', '#e0a60f', '#8f6500'],
  ['#8df0a8', '#35bd62', '#1f9449', '#0f5c2b'], ['#cfa8ff', '#9a5cf0', '#7739cb', '#4a228a'], ['#ffc08a', '#fb8426', '#d9610d', '#8f3b06'],
  ['#a2f4f6', '#2cc4d4', '#1498a8', '#07616d'], ['#ffd0ec', '#f783c6', '#d9559f', '#91296a'], ['#ffffff', '#ece8dc', '#c6bfae', '#7d7667'],
  ['#8b97cf', '#343c68', '#1d2344', '#0b0e20'], // a moon
];
/** Wool a, b and c. */
export const WOOL = [[], ['#ffb3d0', '#e0598f', '#b53a6d', '#6f1a3f'], ['#a5ebdf', '#35a596', '#217c70', '#0d443d'], ['#ffe0a0', '#dfa136', '#b27a1c', '#6a4507']] as const;
export const WOOD = ['#dcae70', '#bd8a50', '#976536', '#55361a'] as const;
export const STEEL = ['#e4eaf4', '#aab5ca', '#7c88a1', '#464f64'] as const;
export const GOLD = ['#fff0a8', '#ffc93c', '#d6940f', '#7d5200'] as const;
const COPPER = ['#ffd2b0', '#f08a4b', '#c4602a', '#75340f'] as const;
/** What the keys of a chain and its lock are made of: 1 gold, 2 copper, 3 silver (for the trays). */
export const METAL = [STEEL, GOLD, COPPER, STEEL] as const;
const INK = '#1b2130';

export type ViewBox = { box: number; cell: number; color: number; mix?: number[] | null; moon?: boolean; hidden: boolean; free: boolean; arrow: number; key: number; geode: boolean; tie: number; under: number[]; /** a big box: its other half is to the right (1) or below (2) */ big: Big; /** a chameleon: the colour it gets when another box is opened; 0: none any more */ next: number; swap: boolean };
export type Big = 0 | 1 | 2;
export type ViewGiver = { kind: 'feeder' | 'gear' | 'chest'; cell: number; dir: number; left: number[] };
/** `left`: what it still counts; a gate: how far it is shut, 0 to 1; a roller: cells, counted from its head; a cat: 1 and the steps it has gone (a part of one: on its way); `trail`: the cells it goes over, from its first; `lines`: bolts and chains lie along their longer side. */
export type ViewCover = { kind: CoverKind; x: number; y: number; w: number; h: number; left: number; key: number; dir: number; color: number; trail?: [number, number][]; };
/** A double floor: `next`: the colours waiting right below its places, in reading order; `pits`: its places that are empty already, where they can be seen. */
export type ViewFloor = { x: number; y: number; w: number; h: number; next: number[]; pits: number[] };
/** `two`: its other colour; `ice`: trays it still waits for; `wool`: which lies over it. 0: none. */
export type ViewTray = { color: number; two?: number; hidden: boolean; lock: boolean; ice?: number; wool?: number; lane: number; other: number };
/** What is drawn. `lanes` whole, `pos`: the number of the tray at the front of each. */
export type View = { W: number; H: number; room: number; wall: ArrayLike<number>; /** doublers: the first cell, how many it is wide */ tubes: [number, number][]; boxes: ViewBox[]; givers: ViewGiver[]; covers: ViewCover[]; floors: ViewFloor[]; lanes: ViewTray[][]; pos: number[]; known?: boolean };

/** The colours of the nine marbles as they lie in a box (`NINE`). */
export const nineOf = (b: Pick<ViewBox, 'color' | 'mix' | 'moon'>) => NINE.map((_, i) => (b.mix ? [b.color, ...b.mix][Math.floor(i / 3)]! : b.moon && i > 2 && i < 6 ? MOON : b.color));
/** Where the other half of box b is. */
export const bigOf = (B: Board, b: number): Big => { const x = B.boxes[b]!; return x.half < 0 ? 0 : x.half - x.cell === B.W ? 2 : 1; };
/** A board in play, as it stands. `done`: trays filled, where the show is behind the rules. */
export function viewOf(B: Board, S: State, done = filled(B, S)): View {
  const a = S.a, open = new Set(openable(B, S).map((o) => o.box)), boxes: ViewBox[] = [], over = B.over;
  const swaps = B.swaps.filter((_, i) => a[B.hue + i]), nextOf = (b: number) => { const i = swaps.indexOf(b); return i < 0 || swaps.length < 2 ? 0 : colorOf(B, S, swaps[(i + swaps.length - 1) % swaps.length]!); };
  for (let c = 0; c < B.n; c++) {
    const b = a[B.cells + c]! - 2;
    if (b < 0) continue;
    const box = B.boxes[b]!, k = over[c]! ? B.covers[over[c]! - 1]! : null, at = k ? k.cells.indexOf(c) : -1, left = k?.kind === 's' ? a[B.cov + over[c]! - 1]! : 0;
    boxes.push({ box: b, cell: c, color: colorOf(B, S, b), mix: box.mix, moon: box.moon, big: bigOf(B, b), swap: box.swap >= 0, next: nextOf(b), hidden: box.hidden && !open.has(b), free: open.has(b), arrow: box.arrow, key: box.key, geode: box.geode, tie: box.tie >= 0 ? a.indexOf(box.tie + 2, B.cells) - B.cells : -1, under: k ? k.layers.slice(k.layers.length - left).map((l) => Number(l[at])) : [] });
  }
  return {
    W: B.W, H: B.H, room: B.room, wall: B.wall, tubes: tubesOf(B.tube, B.W), boxes,
    givers: B.givers.flatMap((g, i) => (a[B.cells + g.cell] ? [{ kind: g.kind, cell: g.cell, dir: g.dir, left: g.colors.slice(a[B.giv + i]!) }] : [])),
    covers: B.covers.flatMap((k, i) => {
      const left = k.kind === 'p' ? Math.max(0, k.count - done) : a[B.cov + i]!;
      return k.kind === 's' || (!left && k.kind !== 'd') ? [] : [{ kind: k.kind, x: k.x, y: k.y, w: k.w, h: k.h, left, key: k.key, dir: k.dir, color: k.color, trail: trailOf(k) }];
    }),
    floors: B.covers.flatMap((k, i) => {
      const left = a[B.cov + i]!;
      return k.kind !== 's' || !left ? [] : [{ x: k.x, y: k.y, w: k.w, h: k.h, next: [...k.layers[k.layers.length - left]!].map(Number), pits: k.cells.flatMap((c, j) => (a[B.cells + c] ? [] : [j])) }];
    }),
    lanes: B.lanes.map((l, k) => l.map(({ color, two, hidden, lock, ice, wool, lane, other }, i) => ({ color, two, hidden, lock, ice: !ice ? 0 : i === a[B.pos + k] ? Math.max(0, ICE - (a[B.open + k]! >> 3)) : ICE, wool: wool && !(a[B.keys]! & (4 << wool)) ? wool : 0, lane, other }))), pos: B.lanes.map((_, l) => a[B.pos + l]!),
  };
}
const trailOf = (k: CoverPart) => (k.kind === 'n' ? placesOf(k).map(([x, y]): [number, number] => [x - k.x, y - k.y]) : undefined);
/** The cells of a row that lie side by side are one doubler. */
const tubesOf = (tube: ArrayLike<number>, W: number) => { const out: [number, number][] = []; for (let c = 0; c < tube.length; c++) if (tube[c]) { if (c % W && tube[c - 1]) out.at(-1)![1]++; else out.push([c, 1]); } return out; };

/** A layout as it is written, right or wrong (the editor draws what does not make a level yet). `known`: what a player has to find out is shown too. */
export function viewOfLayout(l: Layout, known = false): View {
  const H = l.rows.length, W = l.rows[0]?.length ?? 0, text = l.rows.join(''), parts = new Map(l.parts.flatMap((p) => { const r = readPart(p); return r ? [[r.letter, r] as const] : []; }));
  const boxes: ViewBox[] = [], givers: ViewGiver[] = [], covers: ViewCover[] = [], under = new Map<number, number[]>(), floors: ViewFloor[] = [];
  for (const s of l.covers) {
    const k = readCover(s);
    if (!k) continue;
    if (k.kind !== 's') { covers.push({ kind: k.kind, x: k.x, y: k.y, w: k.w, h: k.h, left: k.kind === 'd' ? Number(k.shut) : k.kind === 'r' ? k.w * k.h : k.count || 1, key: k.key, dir: k.dir, color: k.color, trail: trailOf(k) }); continue; }
    floors.push({ x: k.x, y: k.y, w: k.w, h: k.h, next: [...k.layers[0]!].map(Number), pits: [] });
    for (let i = 0; i < k.w * k.h; i++) under.set((k.y + Math.floor(i / k.w)) * W + k.x + (i % k.w), k.layers.map((x: string) => Number(x[i])));
  }
  let board: Board | null = compile(l), free = new Set<number>();
  if (board.errors) board = compile(l, { free: true });
  if (!board.errors) { const S = start(board); free = new Set(openable(board, S).map((o) => o.cell)); }
  for (let c = 0; c < text.length; c++) {
    const ch = text[c]!, plain = { box: boxes.length, cell: c, hidden: false, free: free.has(c), arrow: -1, key: 0, geode: false, tie: -1, under: under.get(c) ?? [], big: ((c % W < W - 1 && text[c + 1] === '-') ? 1 : text[c + W] === '|' ? 2 : 0) as Big, next: 0, swap: false };
    if (/[1-9]/.test(ch)) { boxes.push({ ...plain, color: Number(ch) }); continue; }
    const p = parts.get(ch);
    if (!p) continue;
    if (p.gives) givers.push({ kind: p.gives, cell: c, dir: p.dir, left: p.colors });
    else boxes.push({ ...plain, color: p.color, mix: p.mix, moon: p.moon, hidden: p.hidden && (known || !free.has(c)), arrow: p.arrow, key: p.key, geode: p.geode, swap: p.swap, tie: p.tie ? text.indexOf(p.tie) : -1 });
  }
  const swaps = boxes.filter((b) => b.swap);
  if (swaps.length > 1) swaps.forEach((b, i) => { b.next = swaps[(i || swaps.length) - 1]!.color; });
  const lanes: ViewTray[][] = l.lanes.map((x) => (readLane(x) ?? []).map((t) => ({ color: t.color, two: t.two, hidden: t.hidden, lock: t.lock, ice: t.ice ? ICE : 0, wool: t.wool, lane: -1, other: -1, link: t.link }))) as never;
  lanes.forEach((x, i) => x.forEach((t) => { const link = (t as { link?: string }).link; if (link) lanes.forEach((y, k) => y.forEach((o, m) => { if (k !== i && (o as { link?: string }).link === link) { t.lane = k; t.other = m; } })); }));
  return { W, H, room: l.room, wall: Array.from(text, (ch) => (ch === '#' ? 1 : 0)), tubes: tubesOf(Array.from(text, (ch) => (ch === '=' ? 1 : 0)), W), boxes, givers, covers, floors, lanes, pos: lanes.map(() => 0), known };
}

// ---- where everything is ----

/** The housing round what is cut into it, its front side, the front side of an edge inside; a tray and the way to the next. */
const RIM = 0.46, LIP = 0.2, FUNNEL = 1.2, GAP = 0.8, TRAY_H = 0.5, TRAY_D = 0.13;
export const STEP = 0.67, LANE = 1.02;
export type Geometry = ReturnType<typeof geometryOf>;
/** `rows`: how many trays of a lane are seen. */
export function geometryOf(v: Pick<View, 'W' | 'H' | 'room'> & { lanes: unknown[] }, rows = 4) {
  const { W, H } = v, cx = W / 2, L = Math.max(1, v.lanes.length), n = v.room * 3, laneW = L * LANE;
  // the belt is as long as its places need, and never narrower than the lanes below it
  const least = Math.max(laneW - 0.5, 1.6), most = Math.max(least, W - 0.9, 3.7), straight = Math.max(least, Math.min(most, (n * 0.33 - Math.PI * GAP) / 2)), length = 2 * straight + Math.PI * GAP;
  const pitch = length / n, r = Math.min(0.155, pitch * 0.49), inner = Math.max(W, laneW + 0.1, straight + GAP + 0.5, 4.1);
  const neck = H + FUNNEL, top = neck + 0.36, low = top + GAP, x0 = cx - straight / 2, x1 = cx + straight / 2;
  const trays = low + 0.42, foot = trays + rows * STEP + 0.02, half = inner / 2 + RIM;
  return {
    W, H, cx, n, r, pitch, rows, neck, top, low, x0, x1, trays, foot, straight, length,
    laneX: (l: number) => cx + (l - (L - 1) / 2) * LANE, L,
    /** The whole machine with its shadow. */
    box: { x: cx - half, y: -RIM, w: 2 * half, h: foot + 0.4 + LIP + RIM + 0.08 },
    pim: { x: cx + Math.min(inner / 2 - 0.42, Math.max(1.5, W / 2 - 0.62)), y: top - 0.72 }, half,
    /** The middle of the moon drain and its size (only on levels with moons). */
    drain: { x: Math.min(cx - 1.5, 0.05), y: H + 0.86, r: 0.41 },
    /** Where place s of the belt is (0: under the funnel; then to the left, round, and back along the bottom to the right). */
    at(s: number): [number, number] {
      let d = (((s % n) + n) % n) * pitch;
      const a = straight / 2, arc = (Math.PI * GAP) / 2, my = (top + low) / 2, q = GAP / 2;
      if (d < a) return [cx - d, top];
      d -= a;
      if (d < arc) { const k = -Math.PI / 2 - d / q; return [x0 + Math.cos(k) * q, my + Math.sin(k) * q]; }
      d -= arc;
      if (d < straight) return [x0 + d, low];
      d -= straight;
      if (d < arc) { const k = Math.PI / 2 - d / q; return [x1 + Math.cos(k) * q, my + Math.sin(k) * q]; }
      return [x1 - (d - arc), top];
    },
  };
}
/** The board alone, without the machine below it (small pictures, the editor). */
export const fieldBox = (v: Pick<View, 'W' | 'H'>) => ({ x: -RIM, y: -RIM, w: v.W + 2 * RIM, h: v.H + 2 * RIM + LIP + 0.08 });

// ---- parts ----

const rounded = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); };
const down = (ctx: Ctx, y0: number, y1: number, ...stops: string[]) => { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
const font = (px: number) => `700 ${px}px Fredoka, system-ui, sans-serif`;
function write(ctx: Ctx, text: string, x: number, y: number, px: number, fill: string, edge = '') {
  ctx.font = font(px); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = px * 0.24; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y + px * 0.06); }
  ctx.fillStyle = fill; ctx.fillText(text, x, y + px * 0.06);
}
function badge(ctx: Ctx, x: number, y: number, r: number, text: string, fill = '#fff', ink = INK) {
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.arc(x, y + r * 0.14, r * 1.06, 0, TAU); ctx.fill();
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  write(ctx, text, x, y, r * (text.length > 1 ? 1.15 : 1.4), ink);
}

/** A colour's sign, `s` across, filled round (x, y); nothing while the shapes are off. */
export function sign(ctx: Ctx, color: number, x: number, y: number, s: number, fill: string) {
  if (color === MOON) return;
  if (!colourShapes() || !color) return;
  const h = s / 2, poly = (n: number, turn: number, inner = 1) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn, q = i % 2 ? inner : 1; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * h * q, y + Math.sin(a) * h * q); } ctx.closePath(); };
  ctx.beginPath();
  switch (color) {
    case 1: ctx.moveTo(x, y + h * 0.95); ctx.bezierCurveTo(x - h * 1.7, y - h * 0.2, x - h * 0.75, y - h * 1.35, x, y - h * 0.4); ctx.bezierCurveTo(x + h * 0.75, y - h * 1.35, x + h * 1.7, y - h * 0.2, x, y + h * 0.95); break;
    case 2: ctx.arc(x, y, h * 0.86, 0, TAU); break;
    case 3: poly(10, -Math.PI / 2, 0.46); break;
    case 4: poly(3, -Math.PI / 2); break;
    case 5: poly(4, 0); break;
    case 6: { const a = h * 0.32, b = h * 0.92; ctx.rect(x - a, y - b, 2 * a, 2 * b); ctx.rect(x - b, y - a, 2 * b, 2 * a); break; }
    case 7: ctx.rect(x - h * 0.74, y - h * 0.74, h * 1.48, h * 1.48); break;
    case 8: for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - Math.PI / 2; ctx.moveTo(x + Math.cos(a) * h * 0.5 + h * 0.42, y + Math.sin(a) * h * 0.5); ctx.arc(x + Math.cos(a) * h * 0.5, y + Math.sin(a) * h * 0.5, h * 0.42, 0, TAU); } break;
    case 9: ctx.arc(x, y, h * 0.92, 0, TAU); ctx.moveTo(x + h * 0.48, y); ctx.arc(x, y, h * 0.48, 0, TAU, true); break;
  }
  ctx.fillStyle = fill; ctx.fill();
}

/** The golden crescent on a moon marble, which no tray takes. */
function crescent(ctx: Ctx, x: number, y: number, r: number) {
  ctx.fillStyle = '#ffd85e'; ctx.beginPath(); ctx.arc(x, y, r, 0.35, TAU - 1.25); ctx.arc(x + r * 0.42, y - r * 0.2, r * 0.74, TAU - 1.6, 0.78, true); ctx.closePath(); ctx.fill();
}
/** A glass marble. */
export function drawMarble(ctx: Ctx, color: number, x: number, y: number, r: number) {
  const [light, base, dark, edge] = TONES[color]!;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.02);
  g.addColorStop(0, light); g.addColorStop(0.42, base); g.addColorStop(0.86, dark); g.addColorStop(1, edge);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.ellipse(x + r * 0.22, y + r * 0.5, r * 0.45, r * 0.24, -0.5, 0, TAU); ctx.fill();
  if (color === MOON) crescent(ctx, x, y, r * 0.66);
  if (colourShapes()) sign(ctx, color, x, y + r * 0.04, r * 1.12, color === 9 || color === 3 ? 'rgba(60,45,10,.78)' : 'rgba(255,255,255,.92)');
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.ellipse(x - r * 0.36, y - r * 0.44, r * 0.25, r * 0.16, -0.7, 0, TAU); ctx.fill();
}

export const DEPTH = 0.12;
const EDGE = 0.035;
/** Where the nine marbles of a box lie in its cell. */
export const NINE: [number, number][] = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x): [number, number] => [0.5 + (x - 1) * 0.25, 0.445 + (y - 1) * 0.25]));
export const IN_BOX = 0.122;

/** A block standing in a cell: its shadow, its front side and its top. The top's rectangle in px. */
function block(ctx: Ctx, t: number, tones: readonly string[], under: number[] = [], w = 1, tall = 1) {
  const m = EDGE * t, D = DEPTH * t, bw = w * t - 2 * m, bh = tall * t - 2 * m - D, r = 0.13 * t, more = Math.min(3, under.length) * 0.055 * t;
  ctx.fillStyle = theme() === 'dark' ? 'rgba(0,0,0,.4)' : 'rgba(35,45,75,.28)'; rounded(ctx, m, m + D + 0.05 * t, bw + 0.03 * t, bh + 0.02 * t, r); ctx.fill();
  under.slice(0, 3).reverse().forEach((c, i, all) => { ctx.fillStyle = TONES[c]![2]; rounded(ctx, m, m + D - (i * more) / all.length, bw, bh, r); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(m + r * 0.4, m + D - (i * more) / all.length + bh - Math.max(1, 0.012 * t), bw - r * 0.8, Math.max(1, 0.012 * t)); });
  const y = m - more, front = more ? D * 0.6 : D;
  ctx.fillStyle = tones[3]!; rounded(ctx, m, y + front, bw, bh, r); ctx.fill();
  ctx.fillStyle = down(ctx, y + bh - r, y + front + bh, tones[2]!, tones[3]!); rounded(ctx, m + 0.012 * t, y + front - 0.012 * t, bw - 0.024 * t, bh, r); ctx.fill();
  return { x: m, y, w: bw, h: bh, r };
}

/** A box in the cell at (0, 0): shut with its lid, or free, its nine marbles in sight. */
export function drawBox(ctx: Ctx, b: Pick<ViewBox, 'color' | 'hidden' | 'free' | 'arrow' | 'key' | 'geode'> & Partial<Pick<ViewBox, 'mix' | 'moon' | 'under' | 'big' | 'next' | 'swap'>>, t: number, known = false) {
  if (b.geode) { geode(ctx, b.color, t); return; }
  const tones = b.hidden && !known ? TONES[0]! : TONES[b.color]!, [light, base, dark, edge] = tones, wide = b.big === 1 ? 2 : 1, tall = b.big === 2 ? 2 : 1, p = block(ctx, t, tones, b.under, wide, tall);
  const line = Math.max(1, 0.02 * t);
  if (b.free) {
    ctx.fillStyle = down(ctx, p.y, p.y + p.h, light, base); rounded(ctx, p.x, p.y, p.w, p.h, p.r); ctx.fill();
    const q = 0.062 * t;
    ctx.fillStyle = down(ctx, p.y, p.y + p.h, edge, dark); rounded(ctx, p.x + q, p.y + q, p.w - 2 * q, p.h - 2 * q, p.r * 0.7); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.28)'; rounded(ctx, p.x + q, p.y + q, p.w - 2 * q, 0.09 * t, p.r * 0.5); ctx.fill();
    const dy = p.y - EDGE * t, nine = nineOf(b);
    for (let k = 0; k < (b.big ? 2 : 1); k++) for (const [i, [x, y]] of NINE.entries()) drawMarble(ctx, nine[i]!, (x + (k && wide > 1 ? 1 : 0)) * t, (y + (k && tall > 1 ? 1 : 0)) * t + dy, IN_BOX * t);
  } else {
    ctx.fillStyle = down(ctx, p.y, p.y + p.h, light, base); rounded(ctx, p.x, p.y, p.w, p.h, p.r); ctx.fill();
    const q = 0.075 * t; // the lid's raised middle
    ctx.fillStyle = down(ctx, p.y, p.y + p.h, base, dark); rounded(ctx, p.x + q, p.y + q, p.w - 2 * q, p.h - 2 * q, p.r * 0.75); ctx.fill();
    const told = !b.hidden || known;
    if (b.mix && told) { // a band of each colour, as its marbles lie
      const h = (p.h - 2 * q) / 3;
      ctx.save(); rounded(ctx, p.x + q, p.y + q, p.w - 2 * q, p.h - 2 * q, p.r * 0.75); ctx.clip();
      [b.color, ...b.mix].forEach((c, i) => { const y = p.y + q + i * h; ctx.fillStyle = down(ctx, y, y + h, TONES[c]![0], TONES[c]![1], TONES[c]![2]); ctx.fillRect(p.x, y, p.w, h + 1); if (b.arrow < 0) sign(ctx, c, p.x + p.w / 2, y + h / 2, h * 0.8, c === 9 || c === 3 ? 'rgba(70,52,10,.7)' : 'rgba(255,255,255,.85)'); });
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.32)'; ctx.lineWidth = line; rounded(ctx, p.x + q, p.y + q, p.w - 2 * q, p.h - 2 * q, p.r * 0.75); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.16)'; rounded(ctx, p.x + q * 1.5, p.y + q * 1.4, p.w - 3 * q, (p.h * 0.28) / tall, p.r * 0.5); ctx.fill();
    if (b.big) { ctx.strokeStyle = edge; ctx.globalAlpha = 0.45; ctx.lineWidth = 0.05 * t; ctx.beginPath(); if (wide > 1) { ctx.moveTo(t, p.y + q); ctx.lineTo(t, p.y + p.h - q); } else { ctx.moveTo(p.x + q, p.y + p.h / 2); ctx.lineTo(p.x + p.w - q, p.y + p.h / 2); } ctx.stroke(); ctx.globalAlpha = 1; }
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2, pale = b.color === 9 || b.color === 3 ? 'rgba(70,52,10,.7)' : 'rgba(255,255,255,.85)';
    if (b.hidden) write(ctx, '?', known ? p.x + p.w * 0.8 : cx, known ? p.y + p.h * 0.27 : cy, (known ? 0.32 : 0.56) * t, '#fff', edge);
    if (b.moon && told) drawMarble(ctx, MOON, 0.27 * t, p.y + 0.24 * t, 0.15 * t);
    if (told && b.arrow < 0 && !b.mix) { if (b.big) badge(ctx, cx, cy, 0.24 * t, '×2', '#fff', edge); sign(ctx, b.color, cx - (wide - 1) * 0.55 * t, cy - (tall - 1) * 0.5 * t, 0.36 * t, pale); }
  }
  if (b.swap && (!b.hidden || known)) chameleon(ctx, b.next ?? 0, t);
  if (b.arrow >= 0) arrow(ctx, p.x + p.w / 2, p.y + p.h / 2, b.arrow, t);
  if (b.key) { const [x, y] = b.arrow >= 0 ? [0.76, 0.27] : [0.7, 0.66]; ctx.fillStyle = 'rgba(12,16,26,.72)'; ctx.beginPath(); ctx.arc(x * t, y * t, 0.2 * t, 0, TAU); ctx.fill(); drawCarried(ctx, x * t, y * t, 0.3 * t, b.key); }
}
/** A chameleon's corner: two arrows that go round, and in them the colour it gets next. */
function chameleon(ctx: Ctx, next: number, t: number) {
  const x = 0.27 * t, y = 0.25 * t, r = 0.185 * t;
  ctx.fillStyle = '#1b2130'; ctx.beginPath(); ctx.arc(x, y, r * 1.2, 0, TAU); ctx.fill();
  if (next) drawMarble(ctx, next, x, y, r * 0.56);
  ctx.strokeStyle = ctx.fillStyle = next ? '#fff' : '#7c88a1'; ctx.lineWidth = 0.035 * t; ctx.lineCap = 'butt';
  for (const a of [0, Math.PI]) {
    ctx.beginPath(); ctx.arc(x, y, r * 0.84, a + 0.35, a + 2.35); ctx.stroke();
    ctx.save(); ctx.translate(x + Math.cos(a + 2.45) * r * 0.84, y + Math.sin(a + 2.45) * r * 0.84); ctx.rotate(a + 2.45 + Math.PI / 2);
    ctx.beginPath(); ctx.moveTo(0.075 * t, 0); ctx.lineTo(-0.035 * t, -0.06 * t); ctx.lineTo(-0.035 * t, 0.06 * t); ctx.fill(); ctx.restore();
  }
}
function arrow(ctx: Ctx, x: number, y: number, dir: number, t: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate((dir * Math.PI) / 2); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [style, w] of [['#20283c', 0.2], ['#ffffff', 0.105]] as const) { ctx.strokeStyle = style; ctx.lineWidth = w * t; ctx.beginPath(); ctx.moveTo(0, 0.23 * t); ctx.lineTo(0, -0.22 * t); ctx.moveTo(-0.18 * t, -0.05 * t); ctx.lineTo(0, -0.23 * t); ctx.lineTo(0.18 * t, -0.05 * t); ctx.stroke(); }
  ctx.restore();
}
/** A key, `s` long; `key` 1: gold with a round bow, 2: copper with a square one, 3: silver. */
export function drawKey(ctx: Ctx, x: number, y: number, s: number, key: number) {
  const m = METAL[key]!;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 4); ctx.lineCap = 'round';
  for (const [style, w] of [[m[3], 0.3], [m[1], 0.17]] as const) {
    ctx.strokeStyle = style; ctx.lineWidth = s * w;
    ctx.beginPath(); if (key === 2) ctx.rect(-s * 0.52, -s * 0.2, s * 0.4, s * 0.4); else ctx.arc(-s * 0.32, 0, s * 0.21, 0, TAU);
    ctx.moveTo(-s * 0.1, 0); ctx.lineTo(s * 0.5, 0); ctx.moveTo(s * 0.46, 0); ctx.lineTo(s * 0.46, s * 0.2); ctx.moveTo(s * 0.22, 0); ctx.lineTo(s * 0.22, s * 0.17); ctx.stroke();
  }
  ctx.restore();
}
/** A ball of wool, `s` across, its thread hanging off it. */
export function drawBall(ctx: Ctx, x: number, y: number, s: number, wool: number) {
  const [light, base, dark, edge] = WOOL[wool] as readonly string[], r = s / 2;
  ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
  ctx.strokeStyle = base!; ctx.lineWidth = s * 0.09; ctx.beginPath(); ctx.moveTo(r * 0.3, r * 0.86); ctx.quadraticCurveTo(r * 0.9, r * 1.25, r * 1.2, r * 0.75); ctx.stroke();
  ctx.fillStyle = edge!; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.fillStyle = base!; ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, TAU); ctx.fill(); ctx.clip();
  for (const [a, tone] of [[0.6, dark!], [-0.7, light!]] as const) { ctx.save(); ctx.rotate(a); ctx.strokeStyle = tone; ctx.lineWidth = s * 0.06; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(k * r * 0.12, k * r * 0.4, r * 1.05, r * 0.42, 0, Math.PI, TAU); ctx.stroke(); } ctx.restore(); }
  ctx.fillStyle = ctx.strokeStyle = '#fff6e4'; ctx.lineWidth = s * 0.11; // the pattern of its wool (knit)
  if (wool === 2) for (const k of [-0.35, 0.35]) { ctx.beginPath(); ctx.moveTo(-r, k * r); ctx.lineTo(r, k * r); ctx.stroke(); }
  if (wool === 3) for (const [a, b] of [[-0.4, -0.35], [0.4, -0.2], [0, 0.45]] as const) { ctx.beginPath(); ctx.arc(a * r, b * r, s * 0.09, 0, TAU); ctx.fill(); }
  ctx.restore();
}
/** What a box carries: a key, or a ball of wool. */
export const drawCarried = (ctx: Ctx, x: number, y: number, s: number, key: number) => (key > 3 ? drawBall(ctx, x, y, s, key - 3) : drawKey(ctx, x, y, s, key));
/** A padlock round (x, y), `s` high. */
export function drawLock(ctx: Ctx, x: number, y: number, s: number, key: number) {
  const m = METAL[key]!;
  ctx.lineCap = 'butt';
  for (const [style, w] of [[m[3], 0.2], [m[0], 0.1]] as const) { ctx.strokeStyle = style; ctx.lineWidth = s * w; ctx.beginPath(); ctx.arc(x, y - s * 0.14, s * 0.22, Math.PI, 0); ctx.lineTo(x + s * 0.22, y + s * 0.02); ctx.moveTo(x - s * 0.22, y - s * 0.14); ctx.lineTo(x - s * 0.22, y + s * 0.02); ctx.stroke(); }
  ctx.fillStyle = m[3]!; rounded(ctx, x - s * 0.4, y - s * 0.06, s * 0.8, s * 0.6, s * 0.12); ctx.fill();
  ctx.fillStyle = down(ctx, y - s * 0.06, y + s * 0.5, m[0]!, m[1]!, m[2]!); rounded(ctx, x - s * 0.35, y - s * 0.02, s * 0.7, s * 0.49, s * 0.09); ctx.fill();
  ctx.fillStyle = m[3]!; ctx.beginPath(); if (key === 2) ctx.rect(x - s * 0.09, y + s * 0.08, s * 0.18, s * 0.17); else ctx.arc(x, y + s * 0.17, s * 0.095, 0, TAU); ctx.fill(); ctx.fillRect(x - s * 0.035, y + s * 0.18, s * 0.07, s * 0.2);
}

/** A rock with crystals of its colour in its cracks. */
function geode(ctx: Ctx, color: number, t: number) {
  const [light, base, dark] = TONES[color]!, rock = ['#8d8a94', '#6b6874', '#45434e'], pts = [[0.2, 0.1], [0.55, 0.05], [0.84, 0.14], [0.95, 0.45], [0.88, 0.78], [0.6, 0.86], [0.25, 0.84], [0.06, 0.6], [0.08, 0.3]];
  const path = (dy: number, k = 1) => { ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo']((0.5 + (x! - 0.5) * k) * t, (0.46 + (y! - 0.46) * k + dy) * t)); ctx.closePath(); };
  ctx.fillStyle = 'rgba(0,0,0,.35)'; path(0.13); ctx.fill();
  ctx.fillStyle = rock[2]!; path(0.09); ctx.fill();
  ctx.fillStyle = down(ctx, 0, t, rock[0]!, rock[1]!); path(0); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.moveTo(0.2 * t, 0.1 * t); ctx.lineTo(0.55 * t, 0.05 * t); ctx.lineTo(0.34 * t, 0.26 * t); ctx.lineTo(0.08 * t, 0.3 * t); ctx.fill();
  ctx.fillStyle = '#2b2833'; path(0.01, 0.62); ctx.fill();
  for (const [x, y, a, h] of [[0.36, 0.6, -0.5, 0.26], [0.64, 0.6, 0.5, 0.26], [0.5, 0.64, 0, 0.36]] as const) {
    ctx.save(); ctx.translate(x * t, y * t); ctx.rotate(a);
    const w = 0.09 * t, H = h * t;
    ctx.fillStyle = base; ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w, -H * 0.7); ctx.lineTo(0, -H); ctx.lineTo(0, 0); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w, -H * 0.7); ctx.lineTo(0, -H); ctx.lineTo(0, 0); ctx.fill();
    ctx.strokeStyle = light; ctx.lineWidth = Math.max(1, 0.018 * t); ctx.beginPath(); ctx.moveTo(-w, -H * 0.7); ctx.lineTo(0, -H); ctx.lineTo(w, -H * 0.7); ctx.stroke();
    ctx.restore();
  }
  if (colourShapes()) { ctx.fillStyle = 'rgba(20,20,30,.75)'; ctx.beginPath(); ctx.arc(0.76 * t, 0.7 * t, 0.15 * t, 0, TAU); ctx.fill(); sign(ctx, color, 0.76 * t, 0.7 * t, 0.2 * t, light); }
}

/** What gives out boxes, in the cell at (0, 0). `turn`: how far a turntable has turned. */
export function drawGiver(ctx: Ctx, g: Pick<ViewGiver, 'kind' | 'dir' | 'left'>, t: number, turn = 0) {
  const next = g.left[0];
  if (g.kind === 'chest') {
    const p = block(ctx, t, ['#ff9aa0', '#e8505c', '#bf3340', '#7b1a25']);
    ctx.save(); rounded(ctx, p.x, p.y, p.w, p.h, p.r); ctx.clip();
    ctx.fillStyle = '#e8505c'; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#f7f1e4'; for (let i = -1; i < 5; i += 2) { ctx.beginPath(); ctx.moveTo(p.x + i * 0.2 * t, p.y); ctx.lineTo(p.x + (i + 1) * 0.2 * t, p.y); ctx.lineTo(p.x + (i + 2) * 0.2 * t, p.y + p.h); ctx.lineTo(p.x + (i + 1) * 0.2 * t, p.y + p.h); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(p.x, p.y, p.w, 0.1 * t);
    ctx.restore();
    ctx.fillStyle = GOLD[3]; ctx.fillRect(p.x, p.y + p.h * 0.43, p.w, 0.13 * t); ctx.fillStyle = GOLD[1]; ctx.fillRect(p.x, p.y + p.h * 0.45, p.w, 0.08 * t);
    badge(ctx, t / 2, p.y + p.h / 2 + 0.01 * t, 0.215 * t, String(g.left.length));
    g.left.slice(0, 5).forEach((c, i, all) => drawMarble(ctx, c, t / 2 + (i - (all.length - 1) / 2) * 0.15 * t, p.y + p.h - 0.09 * t, 0.07 * t));
    return;
  }
  const p = block(ctx, t, STEEL), cx = t / 2, cy = p.y + p.h / 2;
  ctx.fillStyle = down(ctx, p.y, p.y + p.h, STEEL[1], STEEL[2]); rounded(ctx, p.x, p.y, p.w, p.h, p.r); ctx.fill();
  if (g.kind === 'gear') {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(turn);
    ctx.fillStyle = STEEL[3]; for (let i = 0; i < 8; i++) { ctx.rotate(TAU / 8); rounded(ctx, -0.075 * t, -0.42 * t, 0.15 * t, 0.2 * t, 0.03 * t); ctx.fill(); }
    ctx.beginPath(); ctx.arc(0, 0, 0.33 * t, 0, TAU); ctx.fill();
    ctx.fillStyle = STEEL[0]; ctx.beginPath(); ctx.arc(0, 0, 0.29 * t, 0, TAU); ctx.fill();
    ctx.restore();
  } else { // its mouth, on the side it pushes the next box out
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((g.dir * Math.PI) / 2);
    ctx.fillStyle = STEEL[3]; rounded(ctx, -0.32 * t, -0.46 * t, 0.64 * t, 0.26 * t, 0.05 * t); ctx.fill();
    ctx.fillStyle = next ? TONES[next]![1] : '#10141f'; rounded(ctx, -0.27 * t, -0.44 * t, 0.54 * t, 0.17 * t, 0.04 * t); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-0.09 * t, -0.32 * t); ctx.lineTo(0, -0.41 * t); ctx.lineTo(0.09 * t, -0.32 * t); ctx.fill();
    ctx.restore();
  }
  if (!next) { ctx.fillStyle = STEEL[3]; ctx.beginPath(); ctx.arc(cx, cy, 0.16 * t, 0, TAU); ctx.fill(); return; }
  const off = g.kind === 'feeder' ? [[0, 0.09], [-0.09, 0], [0, -0.09], [0.09, 0]][g.dir]! : [0, 0];
  drawMarble(ctx, next, cx + off[0]! * t, cy + off[1]! * t, 0.19 * t);
  write(ctx, String(g.left.length), cx + off[0]! * t, cy + off[1]! * t, 0.27 * t, '#fff', '#1b2130');
}

/** A doubler: a pipe `w` cells wide, open at the top and at the bottom of each. */
export function drawTube(ctx: Ctx, t: number, w = 2) {
  const p = block(ctx, t, ['#c9f5d8', '#45c98a', '#239a63', '#0e5b38'], [], w);
  ctx.fillStyle = down(ctx, p.y, p.y + p.h, '#7fe5b0', '#2fae74'); rounded(ctx, p.x, p.y, p.w, p.h, p.r); ctx.fill();
  for (let x = 0.5; x < w; x++) {
    ctx.fillStyle = '#0e3b28'; rounded(ctx, (x - 0.33) * t, p.y - 0.01 * t, 0.66 * t, 0.2 * t, 0.09 * t); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect((x - 0.3) * t, p.y + 0.24 * t, 0.07 * t, p.h - 0.3 * t);
    ctx.fillStyle = '#0e3b28'; ctx.beginPath(); ctx.moveTo((x - 0.13) * t, p.y + p.h - 0.14 * t); ctx.lineTo((x + 0.13) * t, p.y + p.h - 0.14 * t); ctx.lineTo(x * t, p.y + p.h - 0.02 * t); ctx.fill();
  }
  badge(ctx, (w / 2) * t, p.y + p.h * 0.52, 0.27 * t, '×2', '#fff', '#0e5b38');
}

/** The bar that ties two boxes, between the middles of their cells. */
export function drawTie(ctx: Ctx, a: number, b: number, W: number, t: number) {
  const [ax, ay, bx, by] = [(a % W) + 0.5, Math.floor(a / W) + 0.46, (b % W) + 0.5, Math.floor(b / W) + 0.46], flat = ay === by, mx = ((ax + bx) / 2) * t, my = ((ay + by) / 2) * t, w = 0.46 * t, h = 0.19 * t;
  ctx.save(); ctx.translate(mx, my); if (!flat) ctx.rotate(Math.PI / 2);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; rounded(ctx, -w / 2, -h / 2 + (flat ? 0.05 * t : 0), w, h, h / 2); ctx.fill();
  ctx.fillStyle = GOLD[3]; rounded(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = GOLD[1]; rounded(ctx, -w / 2 + 0.025 * t, -h / 2 + 0.025 * t, w - 0.05 * t, h - 0.05 * t, h / 2); ctx.fill();
  ctx.fillStyle = GOLD[3]; for (const x of [-1, 1]) { ctx.beginPath(); ctx.arc(x * (w / 2 - h / 2), 0, 0.035 * t, 0, TAU); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fillRect(-w * 0.25, -h * 0.3, w * 0.5, Math.max(1, 0.02 * t));
  ctx.restore();
}

/** What lies over cells, at (0, 0) with its size. */
export function drawCover(ctx: Ctx, k: ViewCover, t: number) {
  if (k.kind === 'n') { drawTrail(ctx, k, t); drawCat(ctx, k, t); return; }
  const w = k.w * t, h = k.h * t, m = 0.02 * t, D = 0.1 * t, r = 0.1 * t, cx = w / 2, cy = (h - D) / 2, big = Math.min(0.3, 0.2 + 0.04 * Math.min(k.w, k.h)) * t;
  const lid = (tones: readonly string[]) => {
    ctx.fillStyle = 'rgba(0,0,0,.35)'; rounded(ctx, m, m + 0.06 * t, w - m, h - m, r); ctx.fill();
    ctx.fillStyle = tones[3]!; rounded(ctx, m, m, w - 2 * m, h - 2 * m, r); ctx.fill();
    ctx.fillStyle = down(ctx, 0, h, tones[0]!, tones[1]!); rounded(ctx, m, m - 0.02 * t, w - 2 * m, h - 2 * m - D, r); ctx.fill();
  };
  if (k.kind === 'p') {
    lid(STEEL);
    ctx.strokeStyle = 'rgba(70,79,100,.5)'; ctx.lineWidth = Math.max(1, 0.025 * t); rounded(ctx, 0.13 * t, 0.11 * t, w - 0.26 * t, h - 0.26 * t - D, r * 0.7); ctx.stroke();
    ctx.save(); rounded(ctx, m, m, w - 2 * m, h - 2 * m - D, r); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.3)'; for (const x of [0.2, 0.34]) { ctx.beginPath(); ctx.moveTo(w * x, 0); ctx.lineTo(w * x + 0.12 * t, 0); ctx.lineTo(w * x + 0.12 * t - h * 0.4, h); ctx.lineTo(w * x - h * 0.4, h); ctx.fill(); } ctx.restore();
    for (const [x, y] of [[0.1, 0.1], [w / t - 0.1, 0.1], [0.1, h / t - 0.21], [w / t - 0.1, h / t - 0.21]]) { ctx.fillStyle = STEEL[3]; ctx.beginPath(); ctx.arc(x! * t, y! * t + 0.012 * t, 0.045 * t, 0, TAU); ctx.fill(); ctx.fillStyle = STEEL[0]; ctx.beginPath(); ctx.arc(x! * t, y! * t, 0.035 * t, 0, TAU); ctx.fill(); }
    // a little tray under its number: filled trays are what it counts
    write(ctx, String(k.left), cx, cy - 0.06 * t, big * 1.75, '#fff', '#39425a');
    ctx.fillStyle = '#39425a'; rounded(ctx, cx - 0.21 * t, cy + big * 0.72, 0.42 * t, 0.14 * t, 0.04 * t); ctx.fill();
    ctx.fillStyle = '#fff'; for (const x of [-1, 0, 1]) { ctx.beginPath(); ctx.arc(cx + x * 0.12 * t, cy + big * 0.72 + 0.07 * t, 0.042 * t, 0, TAU); ctx.fill(); }
  } else if (k.kind === 'd') {
    // bars that come down from a rail; open, only their tips show
    const n = Math.round(k.w * 3.4), long = 0.16 * t + k.left * (h - 0.34 * t), at = (i: number) => ((i + 0.5) / n) * w;
    ctx.strokeStyle = GOLD[3]; ctx.lineWidth = 0.07 * t; rounded(ctx, 0.035 * t, 0.035 * t, w - 0.07 * t, h - 0.07 * t, r); ctx.stroke();
    ctx.strokeStyle = GOLD[1]; ctx.lineWidth = 0.03 * t; rounded(ctx, 0.035 * t, 0.035 * t, w - 0.07 * t, h - 0.07 * t, r); ctx.stroke();
    if (k.left) { ctx.fillStyle = `rgba(14,18,32,${0.42 * k.left})`; rounded(ctx, 0.07 * t, 0.07 * t, w - 0.14 * t, h - 0.14 * t, r * 0.7); ctx.fill(); }
    for (let i = 0; i < n; i++) {
      const x = at(i);
      ctx.fillStyle = STEEL[3]; rounded(ctx, x - 0.062 * t, 0.06 * t, 0.124 * t, long + 0.03 * t, 0.04 * t); ctx.fill();
      const g = ctx.createLinearGradient(x - 0.045 * t, 0, x + 0.045 * t, 0); g.addColorStop(0, STEEL[1]); g.addColorStop(0.4, '#fff'); g.addColorStop(1, STEEL[2]);
      ctx.fillStyle = g; rounded(ctx, x - 0.042 * t, 0.06 * t, 0.084 * t, long, 0.03 * t); ctx.fill();
    }
    if (k.left > 0.6) for (let y = 0.55; y < k.h - 0.2; y += 0.62) { ctx.fillStyle = STEEL[3]; ctx.fillRect(0.08 * t, y * t, w - 0.16 * t, 0.1 * t); ctx.fillStyle = STEEL[1]; ctx.fillRect(0.08 * t, y * t, w - 0.16 * t, 0.06 * t); }
    ctx.fillStyle = GOLD[3]; rounded(ctx, 0.02 * t, 0.01 * t, w - 0.04 * t, 0.17 * t, 0.06 * t); ctx.fill();
    ctx.fillStyle = down(ctx, 0, 0.15 * t, GOLD[0], GOLD[1]); rounded(ctx, 0.04 * t, 0.02 * t, w - 0.08 * t, 0.11 * t, 0.05 * t); ctx.fill();
  } else if (k.kind === 'r') {
    // drawn as if its head were on the left: striped cloth that runs off to the right, as long as is left of it
    const len = Math.max(k.w, k.h) * t, end = Math.max(0.5, k.left) * t, y0 = 0.09 * t, y1 = 0.82 * t;
    ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate([Math.PI / 2, Math.PI, -Math.PI / 2, 0][k.dir]!); ctx.translate(-len / 2, -t / 2);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; rounded(ctx, 0.1 * t, y0 + 0.08 * t, end - 0.08 * t, y1 - y0, 0.06 * t); ctx.fill();
    ctx.save(); rounded(ctx, 0.08 * t, y0, end - 0.12 * t, y1 - y0, 0.06 * t); ctx.clip();
    for (let i = 0; i * 0.2 * t < end; i++) { ctx.fillStyle = i % 2 ? '#fff4e0' : '#f2694a'; ctx.fillRect(i * 0.2 * t, 0, 0.2 * t + 1, t); }
    ctx.fillStyle = down(ctx, y0, y1, 'rgba(255,255,255,.3)', 'rgba(255,255,255,0)', 'rgba(60,20,10,.22)'); ctx.fillRect(0, 0, len, t);
    ctx.restore();
    ctx.fillStyle = WOOD[3]; rounded(ctx, end - 0.13 * t, y0 - 0.03 * t, 0.12 * t, y1 - y0 + 0.08 * t, 0.05 * t); ctx.fill(); ctx.fillStyle = WOOD[0]; rounded(ctx, end - 0.11 * t, y0 - 0.02 * t, 0.07 * t, y1 - y0 + 0.04 * t, 0.03 * t); ctx.fill();
    // the drum it is wound onto
    ctx.fillStyle = 'rgba(0,0,0,.35)'; rounded(ctx, 0.08 * t, 0.07 * t, 0.62 * t, 0.9 * t, 0.12 * t); ctx.fill();
    ctx.fillStyle = STEEL[3]; rounded(ctx, 0.04 * t, 0.02 * t, 0.6 * t, 0.92 * t, 0.1 * t); ctx.fill();
    const g = ctx.createLinearGradient(0.07 * t, 0, 0.61 * t, 0); g.addColorStop(0, '#c9452a'); g.addColorStop(0.35, '#ff9a78'); g.addColorStop(1, '#a93218');
    ctx.fillStyle = g; ctx.fillRect(0.07 * t, 0.12 * t, 0.54 * t, 0.72 * t);
    ctx.fillStyle = 'rgba(255,244,224,.85)'; for (const y of [0.24, 0.62]) ctx.fillRect(0.07 * t, y * t, 0.54 * t, 0.1 * t);
    ctx.fillStyle = GOLD[1]; for (const y of [0.04, 0.84]) { rounded(ctx, 0.06 * t, y * t, 0.56 * t, 0.08 * t, 0.03 * t); ctx.fill(); }
    ctx.restore();
    const [x, y] = [[w / 2, 0.34 * t], [w - 0.34 * t, h / 2], [w / 2, h - 0.34 * t], [0.34 * t, h / 2]][k.dir]!;
    badge(ctx, x!, y!, 0.2 * t, String(Math.ceil(k.left)), '#fff6e4', '#7a2412');
  } else if (k.kind === 'k') {
    const [light, base, dark, edge] = TONES[k.color]!, band = 0.2 * t;
    lid(['#ead2ac', '#cfa877', '#a67c4c', '#6b4a26']);
    ctx.save(); rounded(ctx, m, m - 0.02 * t, w - 2 * m, h - 2 * m - D, r); ctx.clip();
    for (const [x, y, bw, bh] of [[cx - band / 2, 0, band, h], [0, cy - band / 2, w, band]] as const) { ctx.fillStyle = dark; ctx.fillRect(x - 0.02 * t, y - 0.02 * t, bw + 0.04 * t, bh + 0.04 * t); ctx.fillStyle = base; ctx.fillRect(x, y, bw, bh); ctx.fillStyle = light; ctx.globalAlpha = 0.5; if (bw < bh) ctx.fillRect(x + band * 0.18, y, band * 0.16, bh); else ctx.fillRect(x, y + band * 0.18, bw, band * 0.16); ctx.globalAlpha = 1; }
    ctx.restore();
    // a box of that colour, and how many of them
    const s = big * 1.45;
    ctx.fillStyle = edge; rounded(ctx, cx - s, cy - s + 0.07 * t, 2 * s, 2 * s, 0.1 * t); ctx.fill();
    ctx.fillStyle = down(ctx, cy - s, cy + s, light, base); rounded(ctx, cx - s, cy - s, 2 * s, 2 * s, 0.1 * t); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, 0.04 * t); ctx.stroke();
    sign(ctx, k.color, cx + s * 0.6, cy - s * 0.58, s * 0.62, k.color === 9 || k.color === 3 ? 'rgba(70,52,10,.7)' : 'rgba(255,255,255,.85)');
    write(ctx, String(k.left), cx, cy, big * 1.75, '#fff', k.color === 9 || k.color === 3 ? '#5b4306' : edge);
  } else if (k.kind === 'c') {
    lid(WOOD);
    const n = Math.max(3, Math.round((h / t) * 2.4)), step = (h - D - 0.06 * t) / n;
    for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? WOOD[1] : '#cc9a5e'; rounded(ctx, 0.05 * t, 0.03 * t + i * step, w - 0.1 * t, step - 0.02 * t, 0.03 * t); ctx.fill(); ctx.fillStyle = 'rgba(85,54,26,.35)'; ctx.fillRect(0.2 * t, 0.03 * t + (i + 0.45) * step, w * 0.45, Math.max(1, 0.012 * t)); }
    ctx.strokeStyle = WOOD[2]; ctx.lineWidth = 0.13 * t; rounded(ctx, 0.09 * t, 0.07 * t, w - 0.18 * t, h - 0.18 * t - D * 0.7, r * 0.6); ctx.stroke();
    ctx.fillStyle = WOOD[3]; for (const [x, y] of [[0.09, 0.07], [w / t - 0.09, 0.07], [0.09, (h - D) / t - 0.05], [w / t - 0.09, (h - D) / t - 0.05]]) { ctx.beginPath(); ctx.arc(x! * t, y! * t, 0.03 * t, 0, TAU); ctx.fill(); }
    badge(ctx, cx, cy, big, String(k.left), '#fff6e4', WOOD[3]);
  } else if (k.kind === 'g') {
    ctx.fillStyle = 'rgba(190,232,255,.34)'; rounded(ctx, m, m, w - 2 * m, h - 2 * m - 0.03 * t, r); ctx.fill();
    ctx.strokeStyle = 'rgba(235,250,255,.95)'; ctx.lineWidth = 0.045 * t; rounded(ctx, m * 2, m * 2, w - 4 * m, h - 4 * m - 0.03 * t, r); ctx.stroke();
    ctx.save(); rounded(ctx, m, m, w - 2 * m, h - 2 * m, r); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.42)';
    for (const x of [0.12, 0.42]) { ctx.beginPath(); ctx.moveTo(x * t, h); ctx.lineTo((x + 0.12) * t, h); ctx.lineTo((x + 0.12) * t + h * 0.6, 0); ctx.lineTo(x * t + h * 0.6, 0); ctx.fill(); } ctx.restore();
    if (k.left === 1) { ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = Math.max(1, 0.022 * t); ctx.beginPath(); ctx.moveTo(0.2 * t, 0.12 * t); ctx.lineTo(0.38 * t, 0.34 * t); ctx.lineTo(0.3 * t, 0.52 * t); ctx.moveTo(0.38 * t, 0.34 * t); ctx.lineTo(0.6 * t, 0.3 * t); ctx.stroke(); }
    badge(ctx, w - 0.24 * t, 0.25 * t, 0.17 * t, String(k.left), '#eaf8ff', '#1c5f94');
  } else if (k.kind === 'l') {
    const m1 = METAL[k.key]!, across = k.w >= k.h, len = across ? w : h, n = Math.max(3, Math.round(len / (0.2 * t))), at = (i: number) => ((i + 0.5) / n) * len;
    ctx.save(); if (!across) { ctx.translate(w, 0); ctx.rotate(Math.PI / 2); }
    const y0 = (across ? h : w) / 2 - 0.04 * t;
    for (const dy of [0.055 * t, 0]) for (let i = 0; i < n; i++) {
      ctx.strokeStyle = dy ? 'rgba(0,0,0,.4)' : m1[3]!; ctx.lineWidth = 0.1 * t; const link = () => { if (i % 2) { ctx.beginPath(); ctx.moveTo(at(i) - 0.12 * t, y0 + dy); ctx.lineTo(at(i) + 0.12 * t, y0 + dy); ctx.stroke(); } else { rounded(ctx, at(i) - 0.13 * t, y0 + dy - 0.1 * t, 0.26 * t, 0.2 * t, 0.1 * t); ctx.stroke(); } };
      ctx.lineCap = 'round'; link(); if (!dy) { ctx.strokeStyle = m1[1]!; ctx.lineWidth = 0.052 * t; link(); }
    }
    ctx.restore();
    drawLock(ctx, cx, h / 2 - 0.1 * t, 0.56 * t, k.key);
  } else if (k.kind === 'b') {
    // a rod drawn as if it pointed up, its ring at that end
    const up = k.dir % 2 === 0, len = up ? h : w;
    ctx.save(); ctx.translate(w / 2, h / 2 - 0.04 * t); ctx.rotate((k.dir * Math.PI) / 2);
    const y0 = -len / 2;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; rounded(ctx, -0.13 * t, y0 + 0.16 * t, 0.32 * t, len - 0.2 * t, 0.1 * t); ctx.fill();
    ctx.fillStyle = STEEL[3]; rounded(ctx, -0.16 * t, y0 + 0.12 * t, 0.32 * t, len - 0.2 * t, 0.1 * t); ctx.fill();
    const g = ctx.createLinearGradient(-0.12 * t, 0, 0.12 * t, 0); g.addColorStop(0, STEEL[1]); g.addColorStop(0.4, '#fff'); g.addColorStop(1, STEEL[2]);
    ctx.fillStyle = g; rounded(ctx, -0.12 * t, y0 + 0.16 * t, 0.24 * t, len - 0.28 * t, 0.07 * t); ctx.fill();
    ctx.fillStyle = GOLD[3]; for (let y = y0 + 0.62 * t; y < len / 2 - 0.2 * t; y += 0.5 * t) { rounded(ctx, -0.18 * t, y, 0.36 * t, 0.1 * t, 0.03 * t); ctx.fill(); }
    for (const [style, lw] of [[GOLD[3], 0.17], [GOLD[1], 0.1]] as const) { ctx.strokeStyle = style; ctx.lineWidth = lw * t; ctx.beginPath(); ctx.arc(0, y0 + 0.24 * t, 0.16 * t, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = GOLD[1]; ctx.strokeStyle = GOLD[3]; ctx.lineWidth = 0.03 * t; ctx.beginPath(); ctx.moveTo(-0.13 * t, y0 + 0.04 * t); ctx.lineTo(0, y0 - 0.1 * t); ctx.lineTo(0.13 * t, y0 + 0.04 * t); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

/** The paw prints between the cells of a cat's trail: away from it, those it goes over next in gold. */
export function drawTrail(ctx: Ctx, k: ViewCover, t: number) {
  const trail = k.trail!, gone = Math.round(k.left) - 1, p = placeOn(trail.length, gone), to = placeOn(trail.length, gone + 1);
  for (let i = 0; i + 1 < trail.length; i++) {
    const [a, b] = i >= p ? [trail[i]!, trail[i + 1]!] : [trail[i + 1]!, trail[i]!], next = Math.min(p, to) === i, dx = b[0] - a[0], dy = b[1] - a[1], s = next ? 1.2 : 1, on = next ? 0.58 : 0.5; // (out from under it)
    ctx.save(); ctx.translate((a[0] + dx * on + 0.5) * t, (a[1] + dy * on + 0.47) * t); ctx.rotate(Math.atan2(dx, -dy));
    for (const side of [-1, 1]) for (const [fill, more] of [['#3a2416', 0.03], [next ? GOLD[1] : '#fff4df', 0]] as const) {
      const x = side * 0.105 * t, y = -side * 0.1 * t;
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.ellipse(x, y + 0.035 * t, (0.062 * s + more) * t, (0.05 * s + more) * t, 0, 0, TAU); ctx.fill();
      for (const [tx, ty] of [[-0.062, -0.028], [0, -0.056], [0.062, -0.028]]) { ctx.beginPath(); ctx.arc(x + tx! * s * t, y + ty! * s * t, (0.026 * s + more) * t, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
  }
}
const FUR = ['#fffaf0', '#f3e3c8', '#d9bd95', '#4a2d1a'] as const, GINGER = ['#f7ab5c', '#dd8433', '#b5611d'] as const;
export type CatMood = 'asleep' | 'happy' | 'cross';
/** A heart that rises from a stroked cat, `s` across, its middle at (0, 0). */
export function drawHeart(ctx: Ctx, s: number) {
  ctx.beginPath(); ctx.moveTo(0, 0.42 * s); ctx.bezierCurveTo(-0.75 * s, -0.1 * s, -0.4 * s, -0.62 * s, 0, -0.22 * s); ctx.bezierCurveTo(0.4 * s, -0.62 * s, 0.75 * s, -0.1 * s, 0, 0.42 * s); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = 0.22 * s; ctx.strokeStyle = '#7d1f3a'; ctx.stroke(); ctx.fillStyle = '#ff6f91'; ctx.fill();
}
/** The cat: curled up where it sleeps, or on its way to the next cell. Stroked it smiles, tapped it hisses. */
export function drawCat(ctx: Ctx, k: ViewCover, t: number, mood: CatMood = 'asleep') {
  const trail = k.trail!, gone = k.left - 1, q = gone - Math.floor(gone), [ax, ay] = trail[placeOn(trail.length, Math.floor(gone))]!, [bx, by] = trail[placeOn(trail.length, Math.floor(gone) + 1)]!;
  const shape = (fill: string | CanvasGradient, path: () => void, line = 0.035) => { ctx.beginPath(); path(); ctx.lineJoin = 'round'; ctx.lineWidth = 2 * line * t; ctx.strokeStyle = FUR[3]; ctx.stroke(); ctx.fillStyle = fill; ctx.fill(); };
  const oval = (x: number, y: number, rx: number, ry: number, turn = 0) => () => ctx.ellipse(x * t, y * t, rx * t, ry * t, turn, 0, TAU);
  const curve = (points: number[], width: number, color: string) => { const [x0, y0, x1, y1, x2, y2, x3, y3] = points.map((v) => v * t); ctx.beginPath(); ctx.moveTo(x0!, y0!); ctx.bezierCurveTo(x1!, y1!, x2!, y2!, x3!, y3!); ctx.lineCap = 'round'; ctx.lineWidth = width * t; ctx.strokeStyle = color; ctx.stroke(); };
  /** Its head, its middle at (x, y). */
  const head = (x: number, y: number, face: CatMood | 'awake') => {
    const cross = face === 'cross', open = cross || face === 'awake';
    for (const s of [-1, 1]) {
      if (cross) { shape(s < 0 ? GINGER[0] : FUR[1], () => { ctx.moveTo((x + s * 0.09) * t, (y - 0.13) * t); ctx.lineTo((x + s * 0.27) * t, (y - 0.15) * t); ctx.lineTo((x + s * 0.17) * t, (y - 0.01) * t); ctx.closePath(); }); continue; } // laid back
      shape(s < 0 ? GINGER[0] : FUR[1], () => { ctx.moveTo((x + s * 0.165) * t, (y - 0.03) * t); ctx.lineTo((x + s * 0.155) * t, (y - 0.225) * t); ctx.lineTo((x + s * 0.025) * t, (y - 0.13) * t); ctx.closePath(); });
      ctx.fillStyle = '#f0a0a0'; ctx.beginPath(); ctx.moveTo((x + s * 0.137) * t, (y - 0.08) * t); ctx.lineTo((x + s * 0.133) * t, (y - 0.175) * t); ctx.lineTo((x + s * 0.065) * t, (y - 0.12) * t); ctx.closePath(); ctx.fill();
    }
    shape(down(ctx, (y - 0.15) * t, (y + 0.15) * t, FUR[0], FUR[1]), oval(x, y, 0.185, 0.155));
    ctx.save(); ctx.beginPath(); oval(x, y, 0.185, 0.155)(); ctx.clip(); ctx.fillStyle = GINGER[0]; ctx.beginPath(); oval(x - 0.13, y - 0.1, 0.13, 0.11, 0.5)(); ctx.fill(); ctx.restore();
    ctx.lineCap = 'round'; ctx.strokeStyle = ctx.fillStyle = FUR[3]; ctx.lineWidth = Math.max(1, 0.022 * t);
    for (const s of [-1, 1]) { ctx.beginPath(); if (open) { ctx.arc((x + s * 0.075) * t, (y + 0.005) * t, 0.026 * t, 0, TAU); ctx.fill(); } else { const up = face === 'happy' ? 1 : 0; ctx.arc((x + s * 0.078) * t, (y - 0.005 + 0.025 * up) * t, 0.037 * t, (0.15 + up) * Math.PI, (0.85 + up) * Math.PI); ctx.stroke(); } }
    if (cross) { // its brows down, its mouth wide open with two teeth
      ctx.lineWidth = Math.max(1, 0.03 * t); for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo((x + s * 0.125) * t, (y - 0.065) * t); ctx.lineTo((x + s * 0.035) * t, (y - 0.02) * t); ctx.stroke(); }
      ctx.fillStyle = '#8e2436'; ctx.beginPath(); oval(x, y + 0.1, 0.062, 0.052)(); ctx.fill(); ctx.lineWidth = Math.max(0.8, 0.015 * t); ctx.stroke();
      ctx.fillStyle = '#fff'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo((x + s * 0.045) * t, (y + 0.065) * t); ctx.lineTo((x + s * 0.012) * t, (y + 0.06) * t); ctx.lineTo((x + s * 0.028) * t, (y + 0.108) * t); ctx.closePath(); ctx.fill(); }
    } else if (face === 'happy') { ctx.fillStyle = 'rgba(240,120,130,.45)'; for (const s of [-1, 1]) { ctx.beginPath(); oval(x + s * 0.125, y + 0.05, 0.035, 0.022)(); ctx.fill(); } }
    ctx.fillStyle = '#e8788a'; ctx.beginPath(); ctx.moveTo((x - 0.022) * t, (y + 0.045) * t); ctx.lineTo((x + 0.022) * t, (y + 0.045) * t); ctx.lineTo(x * t, (y + 0.07) * t); ctx.closePath(); ctx.fill();
    ctx.lineWidth = Math.max(0.8, 0.012 * t); for (const s of [-1, 1]) for (const dy of [-0.012, 0.018]) { ctx.beginPath(); ctx.moveTo((x + s * 0.105) * t, (y + 0.055 + dy / 2) * t); ctx.lineTo((x + s * 0.215) * t, (y + 0.05 + 2 * dy) * t); ctx.stroke(); }
  };
  ctx.save();
  ctx.translate((ax + (bx - ax) * q) * t, (ay + (by - ay) * q) * t);
  if (q) { // side on, in one long leap
    const up = Math.sin(Math.PI * q), left = bx < ax || (bx === ax && ay > by), swing = 0.09 * Math.sin(q * 2 * TAU);
    if (left) { ctx.translate(t, 0); ctx.scale(-1, 1); }
    ctx.fillStyle = `rgba(0,0,0,${0.32 - 0.12 * up})`; ctx.beginPath(); oval(0.5, 0.82, 0.32 - 0.05 * up, 0.07)(); ctx.fill();
    ctx.translate(0, -0.16 * up * t);
    for (const [w, c] of [[0.13, FUR[3]], [0.065, GINGER[1]]] as const) curve([0.24, 0.52, 0.02, 0.46, 0.1, 0.26, 0.04, 0.12], w, c);
    for (const [x, s] of [[0.27, 1], [0.38, -1], [0.62, -1], [0.72, 1]] as const) for (const [w, c] of [[0.145, FUR[3]], [0.08, FUR[1]]] as const) curve([x, 0.62, x, 0.68, x + s * swing, 0.72, x + s * swing, 0.77], w, c);
    shape(down(ctx, 0.36 * t, 0.7 * t, FUR[0], FUR[1]), oval(0.48, 0.55, 0.3, 0.155));
    ctx.save(); ctx.beginPath(); oval(0.48, 0.55, 0.3, 0.155)(); ctx.clip(); ctx.fillStyle = GINGER[0]; ctx.beginPath(); oval(0.36, 0.44, 0.19, 0.12)(); ctx.fill(); ctx.restore();
    head(0.76, 0.42, 'awake');
    ctx.restore();
    return;
  }
  ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.beginPath(); oval(0.52, 0.6, 0.42, 0.29)(); ctx.fill();
  if (mood === 'cross') shape(FUR[1], () => { for (let i = 0; i <= 22; i++) { const a = (i / 22) * TAU, r = i % 2 ? 1.24 : 0.98; ctx[i ? 'lineTo' : 'moveTo']((0.53 + 0.37 * r * Math.cos(a)) * t, (0.48 + 0.275 * r * Math.sin(a)) * t); } ctx.closePath(); }); // its fur on end
  const body = oval(0.53, 0.48, 0.37, 0.275);
  shape(down(ctx, 0.2 * t, 0.76 * t, FUR[0], FUR[1], FUR[2]), body, 0.04);
  ctx.save(); ctx.beginPath(); body(); ctx.clip();
  ctx.fillStyle = GINGER[0]; ctx.beginPath(); oval(0.68, 0.3, 0.27, 0.2, 0.35)(); ctx.fill();
  for (const [x, y] of [[0.6, 0.22], [0.71, 0.25], [0.81, 0.32]]) curve([x!, y!, x! + 0.03, y! + 0.04, x! + 0.02, y! + 0.09, x! - 0.01, y! + 0.13], 0.035, GINGER[2]);
  ctx.restore();
  // its tail comes round in front, up to its chin
  for (const [w, c] of [[0.19, FUR[3]], [0.12, GINGER[1]]] as const) curve([0.85, 0.52, 0.86, 0.76, 0.62, 0.78, 0.46, 0.725], w, c);
  curve([0.52, 0.742, 0.5, 0.738, 0.48, 0.73, 0.46, 0.725], 0.12, FUR[0]);
  head(0.32, 0.5, mood);
  if (mood === 'asleep') for (const [x, y, s] of [[0.52, 0.2, 0.2], [0.66, 0.08, 0.27]]) write(ctx, 'z', x! * t, y! * t, s! * t, '#fff', FUR[3]);
  ctx.restore();
}

/** A tray whose middle is at (0, 0) of its top. `open`: it is at the front and takes marbles; `has` lie in it, `more` in the half of its second colour; `on`: the wool goes on over the next one. */
export function drawTray(ctx: Ctx, tr: Pick<ViewTray, 'color' | 'hidden' | 'lock'> & Partial<Pick<ViewTray, 'two' | 'ice' | 'wool'>>, t: number, open: boolean, has = 0, known = false, more = 0, on = false) {
  const tones = tr.hidden && !open && !known ? TONES[0]! : TONES[tr.color]!, [light, base, dark, edge] = tones, w = 0.96 * t, h = TRAY_H * t, D = TRAY_D * t, r = 0.1 * t, x = -w / 2, y = -h / 2;
  ctx.fillStyle = edge; rounded(ctx, x, y + D, w, h, r); ctx.fill();
  ctx.fillStyle = down(ctx, y + h - r, y + h + D, dark, edge); rounded(ctx, x + 0.012 * t, y + D - 0.012 * t, w - 0.024 * t, h, r); ctx.fill();
  ctx.fillStyle = down(ctx, y, y + h, light, base); rounded(ctx, x, y, w, h, r); ctx.fill();
  const paleOn = (c: number) => (c === 9 || c === 3 ? 'rgba(70,52,10,.7)' : 'rgba(255,255,255,.85)'), pale = paleOn(tr.color), told = !tr.hidden || open || known, second = tr.two && told ? tr.two : 0;
  if (second) { // its lower half has the other colour, down to its front side
    const [l2, b2, d2, e2] = TONES[second]!;
    ctx.save(); ctx.beginPath(); ctx.rect(x, 0, w, h); ctx.clip();
    ctx.fillStyle = e2; rounded(ctx, x, y + D, w, h, r); ctx.fill();
    ctx.fillStyle = down(ctx, y + h - r, y + h + D, d2, e2); rounded(ctx, x + 0.012 * t, y + D - 0.012 * t, w - 0.024 * t, h, r); ctx.fill();
    ctx.fillStyle = down(ctx, 0, y + h, l2, b2); rounded(ctx, x, y, w, h, r); ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(12,16,28,.55)'; ctx.fillRect(x, -0.012 * t, w, 0.024 * t);
  }
  if (open && second) {
    for (const [c, n, cy] of [[tr.color, has, -0.125], [second, more, 0.125]] as const) for (let i = 0; i < 3; i++) {
      const cx = (i - 1) * 0.28 * t, [, , dark2, edge2] = TONES[c]!;
      ctx.fillStyle = edge2; ctx.beginPath(); ctx.arc(cx, cy * t, 0.104 * t, 0, TAU); ctx.fill();
      ctx.fillStyle = dark2; ctx.beginPath(); ctx.arc(cx, (cy + 0.015) * t, 0.086 * t, 0, TAU); ctx.fill();
      if (i < n) drawMarble(ctx, c, cx, (cy - 0.01) * t, 0.1 * t); else sign(ctx, c, cx, (cy + 0.015) * t, 0.12 * t, paleOn(c));
    }
  } else if (second) {
    if (tr.hidden) write(ctx, '?', 0.32 * t, 0, 0.36 * t, '#fff', edge);
    for (const [c, cy] of [[tr.color, -0.125], [second, 0.125]] as const) { ctx.fillStyle = 'rgba(255,255,255,.2)'; rounded(ctx, x + 0.09 * t, (cy - 0.075) * t, w - 0.18 * t, 0.06 * t, 0.03 * t); ctx.fill(); sign(ctx, c, 0, cy * t, 0.18 * t, paleOn(c)); }
  } else if (open) {
    for (let i = 0; i < 3; i++) {
      const cx = (i - 1) * 0.3 * t;
      ctx.fillStyle = edge; ctx.beginPath(); ctx.arc(cx, 0, 0.137 * t, 0, TAU); ctx.fill();
      ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(cx, 0.02 * t, 0.112 * t, 0, TAU); ctx.fill();
      if (i < has) drawMarble(ctx, tr.color, cx, -0.015 * t, 0.13 * t); else sign(ctx, tr.color, cx, 0.02 * t, 0.15 * t, pale);
    }
  } else {
    ctx.fillStyle = down(ctx, y, y + h, base, dark); rounded(ctx, x + 0.06 * t, y + 0.06 * t, w - 0.12 * t, h - 0.12 * t, r * 0.7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; rounded(ctx, x + 0.09 * t, y + 0.08 * t, w - 0.18 * t, 0.12 * t, r * 0.6); ctx.fill();
    if (tr.hidden) write(ctx, '?', known ? 0.32 * t : 0, 0, 0.36 * t, '#fff', edge);
    if (!tr.hidden || known) sign(ctx, tr.color, 0, 0, 0.27 * t, pale);
  }
  if (tr.lock) { ctx.fillStyle = 'rgba(16,20,32,.42)'; rounded(ctx, x, y, w, h, r); ctx.fill(); drawLock(ctx, 0, -0.03 * t, 0.5 * t, 3); }
  if (tr.ice) {
    const big = h + D;
    ctx.fillStyle = 'rgba(186,228,255,.42)'; rounded(ctx, x - 0.015 * t, y - 0.03 * t, w + 0.03 * t, big + 0.04 * t, r); ctx.fill();
    ctx.strokeStyle = '#f2fbff'; ctx.lineWidth = 0.035 * t; ctx.stroke();
    ctx.save(); rounded(ctx, x, y, w, big, r); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.5)';
    for (const q of [0.1, 0.3]) { ctx.beginPath(); ctx.moveTo(x + q * t, y + big); ctx.lineTo(x + (q + 0.1) * t, y + big); ctx.lineTo(x + (q + 0.36) * t, y); ctx.lineTo(x + (q + 0.26) * t, y); ctx.fill(); } ctx.restore();
    ctx.fillStyle = '#f2fbff'; for (const [q, l] of [[-0.36, 0.13], [-0.22, 0.08], [0.1, 0.11], [0.3, 0.07]] as const) { ctx.beginPath(); ctx.moveTo((q - 0.045) * t, y + big - 0.01 * t); ctx.lineTo((q + 0.045) * t, y + big - 0.01 * t); ctx.lineTo(q * t, y + big + (l - 0.02) * t); ctx.fill(); }
    if (tr.ice < ICE) { ctx.strokeStyle = '#3f87b5'; ctx.lineWidth = Math.max(1, 0.022 * t); ctx.beginPath(); ctx.moveTo(-0.4 * t, y); ctx.lineTo(-0.27 * t, -0.04 * t); ctx.lineTo(-0.36 * t, 0.14 * t); ctx.moveTo(-0.27 * t, -0.04 * t); ctx.lineTo(-0.1 * t, 0.06 * t); ctx.lineTo(-0.04 * t, 0.22 * t); ctx.stroke(); }
    badge(ctx, 0.34 * t, 0.02 * t, 0.155 * t, String(tr.ice), '#eaf8ff', '#1c5f94');
  }
  if (tr.wool) knit(ctx, tr.wool, t, y, on ? STEP * t + 0.02 * t : h + D * 0.7);
}
/** Wool over the middle of a tray (its ends keep showing its colour), `h` high. */
function knit(ctx: Ctx, wool: number, t: number, y: number, h: number) {
  const [light, base, dark, edge] = WOOL[wool] as readonly string[], w = 0.68 * t, x = -w / 2, n = 6, s = w / n, rows = Math.round(h / (0.115 * t));
  ctx.fillStyle = edge!; rounded(ctx, x - 0.02 * t, y - 0.045 * t, w + 0.04 * t, h + 0.05 * t, 0.07 * t); ctx.fill();
  ctx.save(); rounded(ctx, x, y - 0.03 * t, w, h + 0.02 * t, 0.06 * t); ctx.clip();
  ctx.fillStyle = base!; ctx.fillRect(x, y - 0.03 * t, w, h + 0.02 * t);
  ctx.lineCap = 'round'; ctx.lineWidth = 0.045 * t;
  for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) { // stitch by stitch; b has rows of another tone, c dots
    const cx = x + (i + 0.5) * s, cy = y + j * 0.115 * t, odd = wool === 2 ? j % 3 === 1 : wool === 3 ? (i + j * 2) % 4 === 0 : false;
    ctx.strokeStyle = odd ? '#fff6e4' : j % 2 ? dark! : light!; ctx.beginPath(); ctx.moveTo(cx - s * 0.34, cy - 0.035 * t); ctx.lineTo(cx, cy + 0.03 * t); ctx.lineTo(cx + s * 0.34, cy - 0.035 * t); ctx.stroke();
  }
  ctx.restore();
}
/**
 * The moon drain, let into the housing across the funnel from Pim: a light for each moon (of many, one for three), lit when it lies on the
 * belt (`n` of `all`), round a lid that slides away once all are there (`open`: 0 shut to 1).
 */
export function drawDrain(ctx: Ctx, g: Geometry, t: number, n: number, all: number, open: number) {
  const x = g.drain.x * t, y = g.drain.y * t, R = g.drain.r * t, disc = (r: number, fill: string | CanvasGradient, dy = 0) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y + dy, r, 0, TAU); ctx.fill(); };
  disc(R, 'rgba(0,0,0,.35)', 0.05 * t);
  disc(R, STEEL[3], 0.02 * t); disc(R, down(ctx, y - R, y + R, STEEL[1], STEEL[2])); disc(R * 0.92, '#232a45');
  const each = all > 12 ? 3 : 1, lights = Math.ceil(all / each), r = Math.min(R * 0.15, (Math.PI * R * 0.73) / lights - 0.008 * t);
  for (let i = 0; i < lights; i++) {
    const a = -Math.PI / 2 + (i * TAU) / lights, lx = x + Math.cos(a) * R * 0.74, ly = y + Math.sin(a) * R * 0.74, on = n >= Math.min(all, (i + 1) * each);
    if (on) { ctx.fillStyle = 'rgba(255,216,94,.3)'; ctx.beginPath(); ctx.arc(lx, ly, r * 1.5, 0, TAU); ctx.fill(); }
    ctx.fillStyle = on ? '#ffd85e' : '#0b0e20'; ctx.beginPath(); ctx.arc(lx, ly, r, 0, TAU); ctx.fill();
  }
  const k = R * 0.52;
  disc(k, '#05070f');
  if (open < 1) { // the lid, sliding aside into the housing
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, k, 0, TAU); ctx.clip(); ctx.translate(-2 * k * open, 0);
    disc(k, down(ctx, y - k, y + k, '#4a548a', '#2a3260')); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 0.02 * t; ctx.beginPath(); ctx.arc(x, y, k * 0.93, 0, TAU); ctx.stroke();
    crescent(ctx, x, y, k * 0.62); ctx.restore();
  }
}
/** The bar between two trays that go together, from the middle of one to that of the other. */
export function drawCoupling(ctx: Ctx, ax: number, ay: number, bx: number, by: number, t: number) {
  ctx.lineCap = 'round';
  for (const [style, w] of [['rgba(0,0,0,.35)', 0.2], [GOLD[3], 0.17], [GOLD[1], 0.1]] as const) { ctx.strokeStyle = style; ctx.lineWidth = w * t; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
  for (const [x, y] of [[ax, ay], [bx, by]] as const) { ctx.fillStyle = GOLD[3]; ctx.beginPath(); ctx.arc(x, y, 0.125 * t, 0, TAU); ctx.fill(); ctx.fillStyle = GOLD[0]; ctx.beginPath(); ctx.arc(x, y - 0.01 * t, 0.07 * t, 0, TAU); ctx.fill(); }
}

// ---- the housing ----

/** Something cut into the housing: dark front sides below its upper edges, a lit line along its lower ones, and `fill` as its floor. */
function hollow(ctx: Ctx, path: Path2D, t: number, lip: number, fill: () => void) {
  const R = room();
  ctx.save(); ctx.translate(0, Math.max(1, 0.035 * t)); ctx.fillStyle = R.rim; ctx.fill(path); ctx.restore();
  ctx.save(); ctx.clip(path);
  ctx.fillStyle = R.wallFront[0]!; ctx.fill(path);
  ctx.translate(0, lip * t); ctx.clip(path); ctx.translate(0, -lip * t);
  fill();
  // the shade along the edges it lies below
  ctx.translate(0, lip * t); ctx.strokeStyle = `rgba(${R.shade}, ${R.shadeA[2]! * 0.8})`;
  for (const w of [0.34, 0.2, 0.09]) { ctx.lineWidth = w * t; ctx.stroke(path); }
  ctx.restore();
}

/** The housing with the board, and (`g`) the funnel, the belt's bed and the lanes cut into it. */
export function drawHousing(ctx: Ctx, v: View, t: number, g: Geometry | null) {
  const { W, H } = v, R = room(), box = g?.box ?? fieldBox(v), x = box.x * t, y = box.y * t, w = box.w * t, h = (box.h - LIP - 0.08) * t, r = 0.42 * t;
  ctx.fillStyle = theme() === 'dark' ? 'rgba(0,0,0,.42)' : 'rgba(40,52,84,.28)'; rounded(ctx, x, y + (LIP + 0.08) * t, w, h, r); ctx.fill();
  ctx.fillStyle = down(ctx, y + h - r, y + h + LIP * t, R.wallFront[0]!, R.wallFront[1]!); rounded(ctx, x, y + LIP * t, w, h, r); ctx.fill();
  ctx.fillStyle = down(ctx, y, y + h, R.wallTop[0]!, R.wallTop[1]!); rounded(ctx, x, y, w, h, r); ctx.fill();
  ctx.save(); rounded(ctx, x, y, w, h, r); ctx.clip();
  const spot = (a: number, b: number) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
  ctx.fillStyle = R.wallSpeck; for (let i = 0; i < box.w * box.h * 2.2; i++) { ctx.beginPath(); ctx.arc(x + spot(i, 1) * w, y + spot(i, 2) * h, t * 0.028, 0, TAU); ctx.fill(); }
  ctx.restore();
  ctx.strokeStyle = R.rim; ctx.lineWidth = Math.max(1.5, 0.045 * t); ctx.save(); rounded(ctx, x, y, w, h, r); ctx.clip(); rounded(ctx, x, y + ctx.lineWidth / 2, w, h + r, r); ctx.stroke(); ctx.restore();

  const cells = new Path2D(), grow = 0.02 * t;
  for (let c = 0; c < W * H; c++) if (!v.wall[c]) cells.rect((c % W) * t - grow, Math.floor(c / W) * t - grow, t + 2 * grow, t + 2 * grow);
  const field = new Path2D(); field.addPath(cells);
  if (g) { // the funnel hangs below the whole board, and a pillar of housing between is no wall to it
    // (on a board of one column there is hardly more room than the neck takes: smaller shoulders, or its sides would cross)
    const l = 0, rr = W * t, a = (H - 0.05) * t, f = 0.27 * t, n = g.neck * t, c = g.cx * t, k = Math.min(1, (W / 2 - 0.27) / 0.48), out = 0.3 * k * t, into = 0.18 * k * t;
    field.moveTo(l, a); field.lineTo(rr, a); field.lineTo(rr, a + 0.2 * t); field.quadraticCurveTo(rr - 0.02 * t, a + 0.36 * t, rr - out, a + 0.46 * t);
    field.lineTo(c + f + into, n - 0.12 * t); field.quadraticCurveTo(c + f, n - 0.04 * t, c + f, n + 0.1 * t); field.lineTo(c + f, g.top * t); field.lineTo(c - f, g.top * t); field.lineTo(c - f, n + 0.1 * t);
    field.quadraticCurveTo(c - f, n - 0.04 * t, c - f - into, n - 0.12 * t); field.lineTo(l + out, a + 0.46 * t); field.quadraticCurveTo(l + 0.02 * t, a + 0.36 * t, l, a + 0.2 * t); field.closePath();
  }
  hollow(ctx, field, t, LIP, () => {
    ctx.fillStyle = g ? down(ctx, 0, g.top * t, R.floor[0]!, R.floor[1]!) : R.floor[0]!; ctx.fillRect(x, y, w, h);
    aside(ctx, null, () => { for (let c = 0; c < W * H; c++) if (!v.wall[c]) drawFloor((c % W) * t, Math.floor(c / W) * t, t, c % W, Math.floor(c / W)); });
    ctx.fillStyle = `rgba(${R.shade}, ${R.shadeA[2]! * 0.55})`; // a shallow place for each box
    for (let c = 0; c < W * H; c++) if (!v.wall[c]) { rounded(ctx, ((c % W) + 0.09) * t, (Math.floor(c / W) + 0.09) * t, 0.82 * t, 0.82 * t, 0.12 * t); ctx.fill(); }
  });
  if (!g) return;
  const belt = new Path2D(), q = GAP / 2 + g.r + 0.09, my = (g.top + g.low) / 2;
  belt.roundRect((g.x0 - q) * t, (my - q) * t, (g.straight + 2 * q) * t, 2 * q * t, q * t);
  hollow(ctx, belt, t, 0.09, () => { ctx.fillStyle = theme() === 'dark' ? '#171b28' : '#5a6480'; ctx.fillRect(x, y, w, h); });
  // the island in its middle
  const k = GAP / 2 - g.r - 0.07;
  if (k > 0.05) {
    ctx.fillStyle = R.wallFront[1]!; rounded(ctx, (g.x0 - k) * t, (my - k + 0.06) * t, (g.straight + 2 * k) * t, 2 * k * t, k * t); ctx.fill();
    ctx.fillStyle = down(ctx, (my - k) * t, (my + k) * t, R.wallTop[0]!, R.wallTop[1]!); rounded(ctx, (g.x0 - k) * t, (my - k) * t, (g.straight + 2 * k) * t, 2 * k * t, k * t); ctx.fill();
  }
  const lanes = new Path2D();
  lanes.roundRect((g.laneX(0) - LANE / 2 - 0.03) * t, (g.trays - TRAY_H / 2 - 0.09) * t, (g.L * LANE + 0.06) * t, (g.foot - g.trays + TRAY_H / 2 + 0.12) * t, 0.12 * t);
  hollow(ctx, lanes, t, 0.09, () => {
    ctx.fillStyle = theme() === 'dark' ? '#1c2130' : '#a9b2c8'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = `rgba(${R.shade}, .25)`; for (let l = 1; l < g.L; l++) ctx.fillRect((g.laneX(l) - LANE / 2) * t - Math.max(1, 0.02 * t), 0, Math.max(2, 0.04 * t), y + h);
  });
}
/** The empty places of the belt, moved on by `phase` places, and the arrows of its way in the middle. */
export function drawBelt(ctx: Ctx, g: Geometry, t: number, phase: number) {
  ctx.fillStyle = theme() === 'dark' ? 'rgba(150,168,214,.2)' : 'rgba(225,232,248,.34)';
  ctx.beginPath();
  for (let i = 0; i < g.n; i++) { const [x, y] = g.at(i + phase); ctx.moveTo((x + g.r * 0.72) * t, y * t); ctx.arc(x * t, y * t, g.r * 0.72 * t, 0, TAU); }
  ctx.fill();
}
/** Where the stars stand on the bar in the belt's middle, the same on every level. */
export const STARS_AT = [0, 0.38, 0.76];
/**
 * How far that bar reaches, 0 to 1 of its length, and which stars are lit: it is full while the belt was
 * always empty, and the fuller the belt was at its fullest, the shorter it gets. A star it still reaches is one a win has. `n`: the
 * belt's places, `peak`: the most marbles so far.
 */
export function gaugeOf(n: number, peak: number, stars: { three: number; two: number }) {
  const [, second, third] = STARS_AT as [number, number, number];
  // what is left of the belt's room, and how far the bar reaches then (never below a star that no win can lose)
  const points: [number, number][] = [[0, stars.three >= n ? third : stars.two >= n ? second : 0]];
  if (stars.two < n) points.push([n - stars.two, second]);
  if (stars.three < n) points.push([n - stars.three, third]);
  points.push([n, 1]);
  const left = Math.min(n, Math.max(0, n - peak)), i = Math.max(1, points.findIndex(([x]) => left <= x)), [a, from] = points[i - 1]!, [b, to] = points[i]!;
  return { lit: [peak <= n, peak <= stars.two, peak <= stars.three], reach: from + ((to - from) * (left - a)) / (b - a) };
}
/** That bar. `shown`: the most marbles as they are drawn, on their way to `peak`. */
export function drawGauge(ctx: Ctx, g: Geometry, t: number, shown: number, peak: number, stars: { three: number; two: number }) {
  const x = (g.x0 + 0.02) * t, w = (g.straight - 0.04) * t, h = 0.15 * t, y = ((g.top + g.low) / 2) * t - h / 2, r = 0.17 * t;
  const { lit } = gaugeOf(g.n, peak, stars), { reach } = gaugeOf(g.n, shown, stars);
  ctx.fillStyle = 'rgba(10,14,30,.6)'; rounded(ctx, x, y, w, h, h / 2); ctx.fill();
  if (peak <= g.n) { ctx.fillStyle = down(ctx, y, y + h, '#ffe07a', '#e0a020'); rounded(ctx, x, y, Math.min(w, reach * (w - 2 * r) + 2 * r), h, h / 2); ctx.fill(); }
  STARS_AT.forEach((k, n) => {
    const cx = x + r + k * (w - 2 * r), cy = y + h / 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.5 : r; ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
    ctx.closePath(); ctx.lineJoin = 'round';
    ctx.strokeStyle = '#141a2e'; ctx.lineWidth = 0.07 * t; ctx.stroke();
    ctx.fillStyle = lit[n] ? '#ffc93c' : '#59617c'; ctx.fill();
  });
}
/** The cover over the lanes' lower end: the trays that wait behind it, counted. */
export function drawFoot(ctx: Ctx, g: Geometry, t: number, waiting: number[]) {
  const R = room(), y = g.foot * t, x = (g.laneX(0) - LANE / 2 - 0.06) * t, w = (g.L * LANE + 0.12) * t, h = 0.36 * t;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(x + 0.05 * t, y - 0.07 * t, w - 0.1 * t, 0.08 * t);
  ctx.fillStyle = down(ctx, y, y + h, R.wallTop[0]!, R.wallTop[1]!); rounded(ctx, x, y, w, h, 0.08 * t); ctx.fill();
  ctx.fillStyle = R.rim; ctx.fillRect(x + 0.05 * t, y, w - 0.1 * t, Math.max(1, 0.035 * t));
  waiting.forEach((n, l) => { if (n <= 0) return; ctx.fillStyle = 'rgba(10,14,30,.4)'; rounded(ctx, (g.laneX(l) - 0.33) * t, y + 0.055 * t, 0.66 * t, 0.26 * t, 0.13 * t); ctx.fill(); write(ctx, `+${n}`, g.laneX(l) * t, y + 0.18 * t, 0.24 * t, theme() === 'dark' ? '#dfe6f7' : '#ffffff', R.wallFront[1]!); });
}

/** A double floor's empty places: in each the closed box that waits a floor lower. */
export function drawStack(ctx: Ctx, f: ViewFloor, t: number) {
  const e = 0.02 * t, w = f.w * t, h = f.h * t;
  ctx.fillStyle = 'rgba(14,20,40,.5)'; rounded(ctx, e, e, w - 2 * e, h - 2 * e, 0.16 * t); ctx.fill();
  for (const j of f.pits) {
    const x = (j % f.w) * t, y = Math.floor(j / f.w) * t, [, base, dark, edge] = TONES[f.next[j]!]!, m = 0.08 * t, q = 0.19 * t, s = t - 2 * q;
    ctx.fillStyle = '#10162a'; rounded(ctx, x + m, y + m, t - 2 * m, t - 2 * m, 0.13 * t); ctx.fill();
    ctx.fillStyle = edge; rounded(ctx, x + q, y + q + 0.05 * t, s, s, 0.1 * t); ctx.fill();
    ctx.fillStyle = down(ctx, y + q, y + q + s, dark, base); rounded(ctx, x + q, y + q, s, s, 0.1 * t); ctx.fill();
    sign(ctx, f.next[j]!, x + t / 2, y + t / 2, 0.28 * t, 'rgba(255,255,255,.6)');
    ctx.fillStyle = down(ctx, y + m, y + t - m, 'rgba(8,12,26,.62)', 'rgba(8,12,26,.12)'); rounded(ctx, x + m, y + m, t - 2 * m, t - 2 * m, 0.13 * t); ctx.fill(); // the shadow of the edge above
  }
}
/** The frame round the places of a double floor: they come up together. It lies over the edges of their boxes. */
function drawStackFrame(ctx: Ctx, f: ViewFloor, t: number) {
  const e = 0.005 * t;
  ctx.lineWidth = Math.max(2, 0.075 * t); ctx.strokeStyle = '#1d2f78'; rounded(ctx, e, e, f.w * t - 2 * e, f.h * t - 2 * e, 0.16 * t); ctx.stroke();
  ctx.lineWidth = Math.max(1.5, 0.055 * t); ctx.setLineDash([0.17 * t, 0.13 * t]); ctx.strokeStyle = '#8fd8ff'; ctx.stroke(); ctx.setLineDash([]);
}
/** Everything on the board but what moves: pipes, boxes, givers, ties and covers. `skip`: cells whose box is drawn elsewhere, and covers (-1 less their number). */
export function drawPieces(ctx: Ctx, v: View, t: number, skip?: Set<number>) {
  const at = (c: number, f: () => void) => { ctx.save(); ctx.translate((c % v.W) * t, Math.floor(c / v.W) * t); f(); ctx.restore(); };
  for (const [c, w] of v.tubes) at(c, () => drawTube(ctx, t, w));
  for (const f of v.floors) { ctx.save(); ctx.translate(f.x * t, f.y * t); drawStack(ctx, f, t); ctx.restore(); }
  for (const g of v.givers) at(g.cell, () => drawGiver(ctx, g, t));
  for (const b of v.boxes) if (!skip?.has(b.cell)) at(b.cell, () => drawBox(ctx, b, t, v.known));
  for (const f of v.floors) { ctx.save(); ctx.translate(f.x * t, f.y * t); drawStackFrame(ctx, f, t); ctx.restore(); }
  for (const b of v.boxes) if (b.tie > b.cell) drawTie(ctx, b.cell, b.tie, v.W, t);
  v.covers.forEach((k, i) => { if (skip?.has(-1 - i)) return; ctx.save(); ctx.translate(k.x * t, k.y * t); drawCover(ctx, k, t); ctx.restore(); });
}
/** The board without the machine below it. */
export function drawField(ctx: Ctx, v: View, t: number) { drawHousing(ctx, v, t, null); drawPieces(ctx, v, t); }
/** A lane's trays from `from` on, as they rest. */
export function drawLanes(ctx: Ctx, v: View, g: Geometry, t: number) {
  ctx.save(); ctx.beginPath(); ctx.rect(g.box.x * t, 0, g.box.w * t, (g.foot + 0.02) * t); ctx.clip();
  // (from behind, so wool lies over the next tray)
  v.lanes.forEach((lane, l) => lane.slice(v.pos[l]!, v.pos[l]! + g.rows + 1).map((tr, i) => [tr, i] as const).reverse().forEach(([tr, i]) => { ctx.save(); ctx.translate(g.laneX(l) * t, (g.trays + i * STEP) * t); drawTray(ctx, tr, t, i === 0, 0, v.known, 0, !!tr.wool && lane[v.pos[l]! + i + 1]?.wool === tr.wool); ctx.restore(); }));
  ctx.restore();
}
