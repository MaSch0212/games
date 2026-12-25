// Canvas drawing of an Escape board: the field in its frame, the exits as gates in it, mats and paint on the floor, and the
// blocks with what is on them. Shared by the board in play, the editor, the small pictures and the help's scenes.
//
// The frame and the floor are Crates' walls and floor: stone lit from above, with a front side below each edge. Each colour
// has a shape of its own (its sign), on its blocks, gates, mats and paint, for players who turn that on in the settings.
import { aside, drawFloor, drawWallShadow, room, W_DOWN, W_LEFT, W_RIGHT, W_UP } from '../../crates/game/paint.js';
import type { HolidayId } from '../../shared/holiday';
import { colourShapes } from '../../shared/prefs';
import { theme } from '../../shared/theme';
import { DX, DY, isFloor, PLAIN_EXIT, readExit, readKind } from '../core/board.js';
import { burnt, colorOf, exitColor, exitOpen, iceLeft, keysLeft, lockedNow } from '../core/play.js';
import type { Board, Layout, State } from '../core/types';
import { festoon } from './festive';

type Ctx = CanvasRenderingContext2D;
/** light, base, dark, edge of a colour; 0 is stone */
export const TONES: [string, string, string, string][] = [
  ['#aab2c4', '#828ba1', '#666f85', '#474e60'],
  ['#ff8f8f', '#ee4f5b', '#cf3545', '#8f1f2f'], ['#8dbcff', '#4a87f5', '#2f69d6', '#1d4494'], ['#ffe48a', '#fcc430', '#e2a211', '#9a6a00'],
  ['#8be6ac', '#3fbd72', '#28995a', '#17663a'], ['#cda6ff', '#9d63f0', '#7d43cf', '#522890'], ['#ffba85', '#f97f33', '#d9611a', '#96400c'],
  ['#8cecec', '#25b8c0', '#12949c', '#08626a'],
];
/** The same of a crate's wood. */
export const WOOD = ['#dcae70', '#bd8a50', '#976536', '#55361a'] as const;
const INK = '#1b2130', ICE_INK = '#1c5f94';
const sheet = () => (theme() === 'dark' ? 'rgba(190,228,255,.62)' : 'rgba(214,240,255,.74)');
const LOOK = {
  dark: { slatEdge: '#141823', shadow: 'rgba(0,0,0,.42)', shut: '#262c3e' },
  light: { slatEdge: '#7886a3', shadow: 'rgba(40,52,84,.28)', shut: '#8a96b0' },
};
const look = () => LOOK[theme()];

export type ViewBlock = { cells: number[]; color: number; inner: number; ice: number; fuse: number; crate: number; axis: string; key: boolean; lock: boolean; hot?: boolean };
/** `seal`: what keeps it shut until `left` more blocks (keys, for a lock) have left. */
export type ViewExit = { cells: number[]; color: number; other: number; shutter: boolean; open: boolean; count: number; seal: '' | 'ice' | 'lock'; left: number; dir: number };
/** What is drawn. */
export type View = { W: number; H: number; floor: ArrayLike<number>; mat: ArrayLike<number>; paint: ArrayLike<number>; exits: ViewExit[]; blocks: (ViewBlock | null)[] };

/** Which way an exit leads. In a corner up or down, as core/board.js compile has it (`across`). */
const outward = (W: number, floor: ArrayLike<number>, cells: number[]) => { const d = [0, 2, 1, 3].find((k) => cells.every((c) => floor[c - DY[k]! * W - DX[k]!])); return d ?? 0; };

const sealOf = (e: { ice: number; lock: boolean }) => (e.ice ? 'ice' : e.lock ? 'lock' : '');

/** A board in play, as it stands. */
export function viewOf(B: Board, S: State): View {
  return {
    W: B.W, H: B.H, floor: B.floor, mat: B.mat, paint: B.paint,
    exits: B.exits.map((e, i) => ({ cells: e.cells, color: exitColor(B, S, i), other: e.other ? (exitColor(B, S, i) === e.color ? e.other : e.color) : 0, shutter: !!e.shutter, open: exitOpen(B, S, i), count: e.count ? e.count - S.used[i]! : 0, seal: sealOf(e), left: e.lock ? keysLeft(B, S) : Math.max(0, e.ice - S.out), dir: outward(B.W, B.floor, e.cells) })),
    blocks: B.blocks.map((b, i) => (S.pos[i]! < 0 ? null : {
      cells: b.cells.map((o) => S.pos[i]! + o), color: colorOf(S, i), inner: S.skin[i]! & 7, ice: iceLeft(B, S, i), fuse: b.fuse ? Math.max(0, b.fuse - S.moves) : 0, crate: Math.max(0, b.crate - S.out),
      axis: b.axis, key: b.key, lock: b.lock && lockedNow(B, S, i), hot: !!b.fuse && (b.fuse - S.moves <= 2 || burnt(B, S) === i),
    })),
  };
}

/** A layout as it is written, right or wrong (the editor draws what does not make a level yet). */
export function viewOfLayout(l: Layout): View {
  const H = l.rows.length, W = l.rows[0]?.length ?? 0, text = l.rows.join(''), n = W * H;
  const floor = Array.from({ length: n }, (_, c) => (isFloor(text[c]!) ? 1 : 0));
  const code = (c: number, from: number, to: number) => { const k = text.charCodeAt(c); return k >= from && k <= to ? k - from + 1 : 0; };
  const keys = l.kinds.filter((k) => readKind(k)?.key).length, exits: ViewExit[] = [], seen = new Set<number>();
  for (let c = 0; c < n; c++) {
    const ch = text[c]!;
    if (seen.has(c) || !/[1-7A-Z]/.test(ch)) continue;
    const spec = /\d/.test(ch) ? { ...PLAIN_EXIT, color: Number(ch) } : readExit(l.exits.find((e) => e[0] === ch) ?? '') ?? { ...PLAIN_EXIT, color: 1 };
    const cells = [c], step = text[c + 1] === ch && (c + 1) % W ? 1 : W;
    while (text[cells.at(-1)! + step] === ch && (step === W || (cells.at(-1)! + 1) % W)) cells.push(cells.at(-1)! + step);
    cells.forEach((x) => seen.add(x));
    exits.push({ cells, color: spec.color, other: spec.other, shutter: !!spec.shutter, open: spec.shutter !== 'c' && !spec.ice && !spec.lock, count: spec.count, seal: sealOf(spec), left: spec.lock ? keys : spec.ice, dir: outward(W, floor, cells) });
  }
  const on = l.blocks.join('');
  const blocks = l.kinds.flatMap((text): ViewBlock[] => {
    const k = readKind(text), cells = k ? [...on].flatMap((ch, c) => (ch === k.letter ? [c] : [])) : [];
    return k && cells.length ? [{ cells, color: k.color, inner: k.inner, ice: k.ice, fuse: k.fuse, crate: k.crate, axis: k.axis, key: k.key, lock: k.lock }] : [];
  });
  return { W, H, floor, mat: Array.from({ length: n }, (_, c) => code(c, 97, 103)), paint: Array.from({ length: n }, (_, c) => code(c, 116, 122)), exits, blocks };
}

/** How wide the band of a changing exit's next colour is, in cells. */
export const BAND = 0.18;
/** In cells: how wide the frame is, how high its front side, and the part of the grid that is shown round the floor (`FOOT`: more below, for the front side and its shadow). */
const FRAME = 0.5, LIP = 0.2, RIM = 0.62, FOOT = 0.17;
export function boundsOf(v: Pick<View, 'W' | 'H' | 'floor'>) {
  let x0 = v.W, y0 = v.H, x1 = 0, y1 = 0;
  for (let c = 0; c < v.W * v.H; c++) if (v.floor[c]) { const x = c % v.W, y = (c / v.W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  if (x1 <= x0) { x0 = y0 = 0; x1 = v.W; y1 = v.H; }
  return { x: x0 - RIM, y: y0 - RIM, w: x1 - x0 + 2 * RIM, h: y1 - y0 + 2 * RIM + FOOT };
}

/** A corner of an outline, in cells, and the direction its next edge runs in (clockwise, the inside to its right). */
export type Corner = [x: number, y: number, dir: number];
/** The outlines of a set of cells: one round each piece, one round each hole. */
export function loopsOf(cells: Iterable<number>, W: number): Corner[][] {
  const loops: Corner[][] = [], set = new Set(cells), next = new Map<string, [number, number, number][]>();
  // the edges clockwise round each cell, the inside to their right
  const edge = (x: number, y: number, d: number) => { const k = `${x},${y}`; (next.get(k) ?? next.set(k, []).get(k)!).push([x, y, d]); };
  for (const c of set) {
    const x = c % W, y = Math.floor(c / W);
    if (!set.has(c - W)) edge(x, y, 1);
    if (!set.has(c + 1) || x === W - 1) edge(x + 1, y, 2);
    if (!set.has(c + W)) edge(x + 1, y + 1, 3);
    if (!set.has(c - 1) || x === 0) edge(x, y + 1, 0);
  }
  for (const list of next.values()) while (list.length) {
    const loop: [number, number, number][] = [];
    let e: [number, number, number] | undefined = list.pop();
    while (e) {
      if (loop.at(-1)?.[2] !== e[2]) loop.push(e);
      const x: number = e[0] + DX[e[2]]!, y: number = e[1] + DY[e[2]]!, from: number = e[2], out: [number, number, number][] = next.get(`${x},${y}`) ?? [];
      // two cells that only touch at a corner stay apart: the turn to the right first
      const i = [1, 0, 3].map((turn) => out.findIndex((o) => o[2] === (from + turn) % 4)).find((k) => k >= 0);
      e = i === undefined ? undefined : out.splice(i, 1)[0];
    }
    if (loop.length > 1 && loop[0]![2] === loop.at(-1)![2]) loop.shift();
    loops.push(loop);
  }
  return loops;
}
/** An outline's corners in px of `t` a cell, each moved in along both of its edges' normals. */
export const cornersAt = (loop: Corner[], t: number, inset: number) => loop.map(([x, y, d], i) => {
  const before = loop[(i + loop.length - 1) % loop.length]![2], nx = DX[(d + 1) % 4]! + DX[(before + 1) % 4]!, ny = DY[(d + 1) % 4]! + DY[(before + 1) % 4]!;
  return [x * t + nx * inset, y * t + ny * inset] as const;
});
/** The outline of a set of cells as a path of round corners, `inset` px inside it (negative: outside), in px of `t` a cell. */
export function outline(ctx: Ctx, cells: Iterable<number>, W: number, t: number, inset: number, r: number) {
  for (const loop of loopsOf(cells, W)) {
    const at = cornersAt(loop, t, inset);
    at.forEach(([x, y], i) => {
      const [px, py] = at[(i + at.length - 1) % at.length]!, [qx, qy] = at[(i + 1) % at.length]!;
      if (!i) ctx.moveTo((px + x) / 2, (py + y) / 2);
      const round = Math.max(0, Math.min(r, Math.hypot(px - x, py - y) / 2, Math.hypot(qx - x, qy - y) / 2));
      ctx.arcTo(x, y, qx, qy, round);
      if (i === at.length - 1) ctx.closePath();
    });
  }
}

/** A colour's sign, `s` px across, as a path round (x, y); an empty path while the shapes are off. */
function sign(ctx: Ctx, color: number, x: number, y: number, s: number) {
  const h = s / 2, poly = (n: number, turn: number, inner = 1) => { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI + turn, q = i % 2 ? inner : 1; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * h * q, y + Math.sin(a) * h * q); } ctx.closePath(); };
  ctx.beginPath();
  if (!colourShapes()) return;
  switch (color) {
    case 1: ctx.moveTo(x, y + h * 0.95); ctx.bezierCurveTo(x - h * 1.7, y - h * 0.2, x - h * 0.75, y - h * 1.35, x, y - h * 0.4); ctx.bezierCurveTo(x + h * 0.75, y - h * 1.35, x + h * 1.7, y - h * 0.2, x, y + h * 0.95); ctx.closePath(); break;
    case 2: ctx.arc(x, y, h * 0.86, 0, 2 * Math.PI); break;
    case 3: poly(10, -Math.PI / 2, 0.46); break;
    case 4: poly(3, -Math.PI / 2); break;
    case 5: poly(4, 0); break;
    case 6: { const a = h * 0.32, b = h * 0.92; ctx.moveTo(x - a, y - b); for (const [px, py] of [[a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]]) ctx.lineTo(x + px!, y + py!); ctx.closePath(); break; }
    case 7: ctx.rect(x - h * 0.74, y - h * 0.74, h * 1.48, h * 1.48); break;
  }
}

/** What the frame runs round: the floor and what lies enclosed in it (pillars, a ring's middle), which is all wall. */
export function solidOf(v: Pick<View, 'W' | 'H' | 'floor'>): number[] {
  const n = v.W * v.H, open = new Set<number>(), q: number[] = [];
  for (let c = 0; c < n; c++) if (!v.floor[c] && (c % v.W === 0 || c % v.W === v.W - 1 || c < v.W || c >= n - v.W)) { open.add(c); q.push(c); }
  while (q.length) { const c = q.pop()!; for (let d = 0; d < 4; d++) { const x = c % v.W + DX[d]!, y = Math.floor(c / v.W) + DY[d]!, a = y * v.W + x; if (x >= 0 && y >= 0 && x < v.W && y < v.H && !v.floor[a] && !open.has(a)) { open.add(a); q.push(a); } } }
  const solid: number[] = [];
  for (let c = 0; c < n; c++) if (!open.has(c)) solid.push(c);
  return solid;
}

/** The floor in its frame, with mats and paint, and what a holiday leaves there. (0, 0) is the grid's corner. */
export function drawField(ctx: Ctx, v: View, t: number, deco: HolidayId | null = null) {
  const { W, H } = v, R = room(), n = W * H, floor: number[] = [];
  for (let c = 0; c < n; c++) if (v.floor[c]) floor.push(c);
  if (!floor.length) return;
  const solid = solidOf(v), inside = new Set(solid), rim = FRAME * t, lip = LIP * t, line = Math.max(1, t * 0.03), at = (c: number) => [(c % W) * t, Math.floor(c / W) * t] as const;
  const path = (cells: number[], out: number, dx: number, dy: number) => { ctx.save(); ctx.translate(dx, dy); outline(ctx, cells, W, t, -out, out ? 0.08 * t : 0); ctx.restore(); };
  const shape = (cells: number[], out: number, dy: number, fill: string | CanvasGradient) => { ctx.beginPath(); path(cells, out, 0, dy); ctx.fillStyle = fill; ctx.fill(); };
  /** The front side below an edge: bricks, darker towards the ground. */
  const front = (x: number, y: number, w: number, seam: number) => {
    const g = ctx.createLinearGradient(0, y, 0, y + lip);
    g.addColorStop(0, R.wallFront[0]!); g.addColorStop(1, R.wallFront[1]!);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, lip);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'; ctx.fillRect(x, y, w, line); ctx.fillRect(seam, y, line, lip);
  };
  /** What of an outline's edges looks up, left and right: the light along them. */
  const lights = (cells: number[], out: number) => {
    for (const [dx, dy, style] of [[Math.max(1, t * 0.04), 0, R.rimSide], [-Math.max(1, t * 0.04), 0, R.rimDark], [0, Math.max(1.5, t * 0.05), R.rim]] as const) {
      ctx.beginPath(); path(cells, out, 0, 0); path(cells, out, dx, dy); ctx.fillStyle = style; ctx.fill('evenodd');
    }
  };
  const seamAt = (c: number) => ((c % W) + (c % W % 2 ? 0.3 : 0.7)) * t;

  shape(solid, rim, lip + 0.07 * t, look().shadow);
  shape(solid, rim, lip, R.wallFront[1]!);
  ctx.save(); // the outer front sides
  ctx.beginPath(); path(solid, rim, 0, lip); ctx.clip();
  for (const c of solid) if (!inside.has(c + W)) { const [x, y] = at(c); front(x - rim, y + t + rim, t + 2 * rim, seamAt(c)); }
  ctx.restore();

  const top = ctx.createLinearGradient(0, -rim, 0, H * t); // the top: slabs with a few specks
  top.addColorStop(0, R.wallTop[0]!); top.addColorStop(1, R.wallTop[1]!);
  shape(solid, rim, 0, top);
  ctx.save();
  ctx.beginPath(); path(solid, rim, 0, 0); ctx.clip();
  ctx.fillStyle = R.seam;
  for (let x = 0; x <= W; x++) ctx.fillRect(x * t, -t, Math.max(1, t * 0.025), (H + 2) * t);
  for (let y = 0; y <= H; y++) ctx.fillRect(-t, y * t, (W + 2) * t, Math.max(1, t * 0.025));
  ctx.fillStyle = R.wallSpeck;
  const spot = (x: number, y: number, k: number) => { const q = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return q - Math.floor(q); };
  for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc((x + spot(x, y, k)) * t, (y + spot(y, x, k + 5)) * t, t * 0.03, 0, 2 * Math.PI); ctx.fill(); }
  lights(solid, rim);
  lights(floor, 0);
  ctx.restore();

  for (const c of floor) if (!v.floor[c - W]) { const [x, y] = at(c); front(x, y - lip, t, seamAt(c)); } // the inner front sides, over the floor
  aside(ctx, null, () => {
    for (const c of floor) {
      const [x, y] = at(c), wall = (d: number) => !v.floor[c + d];
      drawFloor(x, y, t, c % W, Math.floor(c / W));
      if (v.mat[c]) mat(ctx, v.mat[c]!, x, y, t);
      if (v.paint[c]) puddle(ctx, v.paint[c]!, x, y, t);
      drawWallShadow(x, y, t, (wall(-W) ? W_UP : 0) | (wall(W) ? W_DOWN : 0) | (c % W === 0 || wall(-1) ? W_LEFT : 0) | (c % W === W - 1 || wall(1) ? W_RIGHT : 0));
    }
  });
  if (deco) festoon(ctx, v, t, deco, solid, FRAME);
}

function mat(ctx: Ctx, color: number, x: number, y: number, t: number) {
  const [, base, dark] = TONES[color]!;
  ctx.save();
  ctx.globalAlpha = 0.3; ctx.fillStyle = base; ctx.fillRect(x, y, t, t);
  ctx.globalAlpha = 0.9; ctx.strokeStyle = base; ctx.lineWidth = Math.max(1, t * 0.045); ctx.setLineDash([t * 0.14, t * 0.1]);
  ctx.strokeRect(x + t * 0.1, y + t * 0.1, t * 0.8, t * 0.8);
  ctx.setLineDash([]); ctx.fillStyle = theme() === 'dark' ? base : dark;
  sign(ctx, color, x + t / 2, y + t / 2, t * 0.34); ctx.fill();
  ctx.restore();
}

function puddle(ctx: Ctx, color: number, x: number, y: number, t: number) {
  const [light, base, dark] = TONES[color]!, blob = (cx: number, cy: number, r: number) => { ctx.beginPath(); ctx.arc(x + cx * t, y + cy * t, r * t, 0, 2 * Math.PI); ctx.fill(); };
  ctx.fillStyle = dark; for (const [cx, cy, r] of [[0.5, 0.54, 0.34], [0.22, 0.34, 0.13], [0.8, 0.72, 0.13], [0.76, 0.24, 0.1], [0.24, 0.8, 0.09]]) blob(cx!, cy!, r!);
  ctx.fillStyle = base; for (const [cx, cy, r] of [[0.5, 0.5, 0.34], [0.22, 0.31, 0.13], [0.8, 0.69, 0.13], [0.76, 0.21, 0.1], [0.24, 0.77, 0.09]]) blob(cx!, cy!, r!);
  ctx.fillStyle = light; blob(0.4, 0.37, 0.07);
  ctx.fillStyle = 'rgba(255,255,255,.85)'; sign(ctx, color, x + t / 2, y + t * 0.52, t * 0.3); ctx.fill();
}

/** A gate in the frame: its colour and signs, arrows out, and what is special about it. `glow` (0-1): it takes the block that is held. */
export function drawExit(ctx: Ctx, v: View, e: ViewExit, t: number, glow = 0, shut = e.open ? 0 : 1, band = BAND) {
  const L = look(), across = e.dir % 2 === 0, first = e.cells[0]!, len = e.cells.length * t, deep = 0.5 * t;
  ctx.save();
  // drawn as if it were at the bottom, its way out down
  ctx.translate(((first % v.W) + (across ? e.cells.length / 2 : 0.5)) * t, (Math.floor(first / v.W) + (across ? 0.5 : e.cells.length / 2)) * t);
  ctx.rotate(((e.dir - 2) * Math.PI) / 2);
  ctx.translate(-len / 2, -t / 2);
  const [light, base, dark, edge] = e.color ? TONES[e.color]! : TONES[0]!, over = 0.02 * t, box = (x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  if (glow) { ctx.shadowColor = light; ctx.shadowBlur = 0.5 * t * glow; }
  ctx.fillStyle = edge; box(over, -0.06 * t, len - 2 * over, deep + 0.06 * t, 0.1 * t); ctx.fill();
  ctx.shadowBlur = 0;
  if (e.dir === 2) { // its front side, as the frame's
    const f = ctx.createLinearGradient(0, deep, 0, (FRAME + LIP) * t); f.addColorStop(0, dark); f.addColorStop(1, edge);
    ctx.fillStyle = f; box(over, deep - 0.12 * t, len - 2 * over, (FRAME + LIP + 0.12) * t - deep, 0.05 * t); ctx.fill();
    ctx.fillStyle = edge; box(over, -0.06 * t, len - 2 * over, deep + 0.06 * t, 0.1 * t); ctx.fill();
  }
  const g = ctx.createLinearGradient(0, 0, 0, deep); g.addColorStop(0, dark); g.addColorStop(1, light);
  ctx.fillStyle = g; box(over + 0.05 * t, -0.04 * t, len - 2 * over - 0.1 * t, deep - 0.02 * t, 0.08 * t); ctx.fill();
  if (e.dir === 0) { // the front side looks into the field
    const f = ctx.createLinearGradient(0, LIP * t, 0, -0.04 * t); f.addColorStop(0, dark); f.addColorStop(1, edge);
    ctx.fillStyle = f; ctx.fillRect(over, -0.04 * t, len - 2 * over, (LIP + 0.04) * t);
    ctx.fillStyle = edge; ctx.fillRect(over, LIP * t, len - 2 * over, 0.03 * t);
  }
  if (e.other && band > 0) { // the colour it takes next: a band along its outer edge, also down its front side
    const [l2, b2, d2, e2] = TONES[e.other]!, y = deep - band * t, h = band * t, foot = LIP * t * Math.min(1, band / BAND);
    if (e.dir === 2) { const f = ctx.createLinearGradient(0, deep, 0, (FRAME + LIP) * t); f.addColorStop(0, d2); f.addColorStop(1, e2); ctx.fillStyle = f; ctx.fillRect(over, (FRAME + LIP) * t - foot, len - 2 * over, foot); }
    ctx.fillStyle = e2; box(over, y, len - 2 * over, h, Math.min(0.06 * t, h / 2)); ctx.fill();
    const f = ctx.createLinearGradient(0, y, 0, deep), rim = 0.028 * t; f.addColorStop(0, l2); f.addColorStop(1, b2);
    if (h > 2 * rim) { ctx.fillStyle = f; box(over + rim, y + rim, len - 2 * over - 2 * rim, h - 2 * rim, 0.035 * t); ctx.fill(); }
  }
  // an arrow out in every cell but the one with the sign; a sealed one shows its sign over the seal
  const shapes = colourShapes(), my = (e.other ? (e.dir === 0 ? 0.08 : 0.155) : e.dir === 0 ? 0.35 : 0.225) * t, k = e.other && e.dir === 0 ? 0.9 : 1, // (clear of the band: at the top on the front side)
    mid = (e.cells.length - 1) / 2, middle = Math.floor(mid), upright = () => ctx.rotate((-(e.dir - 2) * Math.PI) / 2), sealed = !!e.seal && shut > 0.5;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (!sealed) for (let i = 0; i < e.cells.length; i++) {
    const x = (i + 0.5) * t, y = my;
    if (shapes && i === middle && e.cells.length > 1) continue;
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 0.075 * t * k;
    const dx = shapes && e.cells.length === 1 ? 0.3 * t : 0;
    for (const at of dx ? (e.other ? [x - dx] : [x - dx, x + dx]) : [x]) { ctx.beginPath(); ctx.moveTo(at - 0.1 * t * k, y - 0.06 * t * k); ctx.lineTo(at, y + 0.06 * t * k); ctx.lineTo(at + 0.1 * t * k, y - 0.06 * t * k); ctx.stroke(); }
  }
  const signAt = (x: number, ink: string) => { ctx.save(); ctx.translate(x, my); upright(); ctx.fillStyle = ink; sign(ctx, e.color, 0, 0, (e.other ? 0.22 : e.dir === 0 ? 0.28 : 0.34) * t); ctx.fill(); ctx.restore(); };
  if (!sealed) signAt((middle + 0.5) * t, '#fff');
  if (e.other && shapes) { // the next colour's sign, on a tab of its own: the band is too narrow for it
    const [, b2, , e2] = TONES[e.other]!, x = len - 0.14 * t;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, deep * 0.82, 0.215 * t, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = b2; ctx.strokeStyle = e2; ctx.lineWidth = 0.03 * t; ctx.beginPath(); ctx.arc(x, deep * 0.82, 0.17 * t, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    ctx.translate(x, deep * 0.82); upright(); ctx.fillStyle = '#fff'; sign(ctx, e.other, 0, 0, 0.18 * t); ctx.fill();
  }
  const number = (n: number, fill: string, ink = INK) => badge(ctx, len - 0.24 * t, deep * 0.8, 0.2 * t, String(n), fill, ink, upright);
  if (e.count) number(e.count, '#fff');
  if (e.seal && shut) { // ice or a barred, locked gate; it fades once it opens
    // on a gate of one cell the sign makes room for the lock
    const one = e.cells.length === 1, ice = e.seal === 'ice';
    ctx.globalAlpha = shut;
    ctx.fillStyle = ice ? sheet() : 'rgba(18,22,32,.2)'; box(over, -0.06 * t, len - 2 * over, deep + 0.05 * t, 0.1 * t); ctx.fill();
    if (ice) {
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 0.035 * t;
      for (let i = 0; i < e.cells.length; i++) { ctx.beginPath(); ctx.moveTo((i + 0.1) * t, 0.3 * t); ctx.lineTo((i + 0.26) * t, 0.04 * t); ctx.moveTo((i + 0.64) * t, 0.4 * t); ctx.lineTo((i + 0.86) * t, 0.06 * t); ctx.stroke(); }
    } else for (const y of [0.02, 0.33]) for (const [style, h] of [['#2a3040', 0.1], ['#c3cbdc', 0.055]] as const) { ctx.fillStyle = style; box(over, y * t, len - 2 * over, h * t, 0.03 * t); ctx.fill(); }
    if (sealed) signAt(!ice && one ? 0.24 * t : (middle + 0.5) * t, ice ? edge : '#fff');
    if (ice && e.left) number(e.left, '#fff', ICE_INK);
    if (!ice) { ctx.save(); ctx.translate(one ? 0.71 * t : len - 0.5 * t, deep * 0.36); upright(); lock(ctx, 0, 0, one ? 0.76 * t : t, e.left); ctx.restore(); }
    ctx.globalAlpha = 1;
  } else if (e.shutter || shut) { // slats that slide in from both sides; a shutter's ends stay in sight when it is open
    const w = (0.12 + 0.38 * shut) * len;
    for (const x of [0, len - w]) {
      ctx.fillStyle = L.slatEdge; box(x, -0.08 * t, w, deep + 0.1 * t, 0.06 * t); ctx.fill();
      ctx.fillStyle = L.shut; for (let y = -0.04; y < 0.44; y += 0.125) { box(x + 0.03 * t, y * t, Math.max(0, w - 0.06 * t), 0.09 * t, 0.03 * t); ctx.fill(); }
    }
    if (shut > 0.5) { ctx.save(); ctx.translate(len / 2, deep * 0.42); upright(); ctx.fillStyle = L.slatEdge; ctx.beginPath(); ctx.arc(0, 0, 0.21 * t, 0, 2 * Math.PI); ctx.fill(); ctx.fillStyle = base; if (shapes) sign(ctx, e.color, 0, 0, 0.26 * t); else { ctx.beginPath(); ctx.arc(0, 0, 0.14 * t, 0, 2 * Math.PI); } ctx.fill(); ctx.restore(); }
    if (!e.shutter && !e.count) number(0, '#aeb6c8'); // it has taken all it can: shut for good
  }
  ctx.restore();
}

function badge(ctx: Ctx, x: number, y: number, r: number, text: string, fill: string, ink: string, turn?: () => void) {
  ctx.save();
  ctx.translate(x, y); turn?.();
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(0, r * 0.12, r * 1.08, 0, 2 * Math.PI); ctx.fill();
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, 0, r, 0, 2 * Math.PI); ctx.fill();
  ctx.fillStyle = ink; ctx.font = `700 ${r * 1.35}px Fredoka, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, r * 0.08);
  ctx.restore();
}

/** The cells in order of how well they carry a sign: nearest to the block's middle first. */
export function middleOut(cells: number[], W: number) {
  const mx = cells.reduce((a, c) => a + (c % W), 0) / cells.length, my = cells.reduce((a, c) => a + Math.floor(c / W), 0) / cells.length;
  const far = (c: number) => Math.hypot((c % W) - mx, Math.floor(c / W) - my);
  return [...cells].sort((a, b) => far(a) - far(b) || a - b);
}

/** A block where its cells say. `lift` (0-1): held up; `ring`: outlined (the keyboard's, a tip's). */
export function drawBlock(ctx: Ctx, b: ViewBlock, W: number, t: number, { lift = 0, ring = '', shadow = true }: { lift?: number; ring?: string; shadow?: boolean } = {}) {
  const [light, base, dark, edge] = TONES[b.color]!, gap = 0.045 * t, r = 0.2 * t, up = lift * 0.09 * t, L = look();
  const fill = (inset: number, dy: number, style: string | CanvasGradient, round = r) => { ctx.save(); ctx.translate(0, dy); ctx.beginPath(); outline(ctx, b.cells, W, t, inset, round); ctx.fillStyle = style; ctx.fill(); ctx.restore(); };
  if (shadow) fill(gap, 0.1 * t + 1.6 * up, L.shadow);
  if (b.crate) { crate(ctx, b, W, t, fill); return; }
  ctx.save();
  ctx.translate(0, -up);
  const y0 = Math.min(...b.cells.map((c) => Math.floor(c / W))) * t, y1 = (Math.max(...b.cells.map((c) => Math.floor(c / W))) + 1) * t;
  const top = ctx.createLinearGradient(0, y0, 0, y1); top.addColorStop(0, light); top.addColorStop(0.35, base); top.addColorStop(1, base);
  fill(gap, 0.055 * t, edge);
  fill(gap, -0.02 * t, dark);
  fill(gap + 0.035 * t, -0.035 * t, top, r * 0.85);
  if (b.inner) { // the second colour shows through a window in the first
    fill(gap + 0.17 * t, -0.03 * t, TONES[b.color]![3], r * 0.6);
    fill(gap + 0.2 * t, -0.01 * t, TONES[b.inner]![1], r * 0.5);
  }
  ctx.save(); // a light along the upper edge
  ctx.translate(0, -0.035 * t); ctx.beginPath(); outline(ctx, b.cells, W, t, gap + 0.075 * t, r * 0.7); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 0.03 * t; ctx.stroke();
  ctx.restore();
  const [m, second, third] = middleOut(b.cells, W), at = (c: number) => [((c % W) + 0.5) * t, (Math.floor(c / W) + 0.47) * t] as const;
  const [mx, my] = at(m!);
  if (b.color === 0) { // pitted, like stone
    ctx.fillStyle = dark;
    for (const c of b.cells) { const [x, y] = at(c), side = c % 2 ? 1 : -1; for (const [dx, dy, q] of [[-0.17, -0.12, 0.05], [0.13, 0.02, 0.07], [-0.08, 0.17, 0.04]]) { ctx.beginPath(); ctx.arc(x + side * dx! * t, y + dy! * t, q! * t, 0, 2 * Math.PI); ctx.fill(); } }
  }
  // the sign in the middle; a key, a lock or a fuse beside it, or in its place on a block of one cell (then the sign is
  // small in the corner, as is the upper colour's when another one shows through)
  const extra = b.key || b.lock || b.fuse > 0 || b.hot, signAt = extra && second === undefined ? null : m!;
  const s = b.inner ? 0.36 * t : 0.4 * t;
  if (b.color && signAt !== null) {
    if (b.inner) { ctx.fillStyle = '#fff'; sign(ctx, b.inner, mx, my + 0.02 * t, s * 0.85); ctx.fill(); }
    else { ctx.fillStyle = edge; sign(ctx, b.color, mx, my + 0.025 * t, s); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.92)'; sign(ctx, b.color, mx, my, s); ctx.fill(); }
  }
  const corner = (color: number, c: number, dx: number, dy: number) => {
    const x = ((c % W) + dx) * t, y = (Math.floor(c / W) + dy) * t;
    ctx.fillStyle = TONES[color]![3]; sign(ctx, color, x, y + 0.02 * t, 0.24 * t); ctx.fill(); ctx.fillStyle = '#fff'; sign(ctx, color, x, y, 0.21 * t); ctx.fill();
  };
  const corners = () => { corner(b.color, Math.min(...b.cells), 0.24, 0.22); if (b.inner && signAt === null) corner(b.inner, m!, 0.75, 0.72); };
  if (b.axis) for (const c of b.cells) arrows(ctx, ...at(c), t, b.axis, b.cells.length > 1 && c === m ? 0.37 : 0.3, edge, b.cells.length > 1 && c !== m && c !== second);
  const [ex, ey] = at(second ?? m!), [fx, fy] = at((b.key || b.lock) && third !== undefined ? third : second ?? m!);
  if (b.key) key(ctx, ex, ey, t);
  if (b.lock) lock(ctx, ex, ey, t);
  if (b.fuse || b.hot) bomb(ctx, fx, fy, t, b.fuse, !!b.hot);
  const small = b.color > 0 && (signAt === null || b.inner > 0);
  if (small && !b.ice) corners();
  if (b.ice) { // under a sheet of ice, with how many blocks still have to leave
    fill(gap, -0.02 * t, sheet());
    ctx.save(); ctx.beginPath(); outline(ctx, b.cells, W, t, gap, r); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 0.035 * t;
    for (const c of b.cells) { const [x, y] = at(c); ctx.beginPath(); ctx.moveTo(x - 0.4 * t, y + 0.1 * t); ctx.lineTo(x - 0.1 * t, y - 0.36 * t); ctx.moveTo(x + 0.06 * t, y + 0.42 * t); ctx.lineTo(x + 0.4 * t, y - 0.06 * t); ctx.stroke(); }
    ctx.restore();
    if (small) corners();
    else if (b.color) { ctx.fillStyle = edge; sign(ctx, b.color, mx, my, s); ctx.fill(); }
    badge(ctx, mx + 0.24 * t, my + 0.21 * t, 0.2 * t, String(b.ice), '#ffffff', ICE_INK);
  }
  if (ring) { ctx.beginPath(); outline(ctx, b.cells, W, t, gap - 0.035 * t, r); ctx.strokeStyle = ring; ctx.lineWidth = 0.085 * t; ctx.stroke(); }
  ctx.restore();
}

type Fill = (inset: number, dy: number, style: string, round?: number) => void;
/** Boards in a frame, with how many blocks still have to leave. */
function crate(ctx: Ctx, b: ViewBlock, W: number, t: number, fill: Fill) {
  const [light, base, dark, edge] = WOOD, gap = 0.045 * t, r = 0.09 * t, cell = (c: number) => [(c % W) * t, Math.floor(c / W) * t] as const;
  fill(gap, 0.055 * t, edge, r);
  fill(gap, -0.02 * t, dark, r);
  fill(gap + 0.03 * t, -0.03 * t, light, r);
  fill(gap + 0.16 * t, -0.03 * t, dark, r * 0.5);
  fill(gap + 0.18 * t, -0.015 * t, base, r * 0.5);
  ctx.save();
  ctx.beginPath(); outline(ctx, b.cells, W, t, gap + 0.18 * t, r * 0.5); ctx.clip();
  ctx.strokeStyle = dark; ctx.lineWidth = 0.035 * t;
  for (const c of b.cells) { const [x, y] = cell(c); for (const k of [0, 0.25, 0.5, 0.75]) { ctx.beginPath(); ctx.moveTo(x, y + k * t); ctx.lineTo(x + t, y + k * t); ctx.stroke(); } }
  ctx.restore();
  const [mx, my] = cell(middleOut(b.cells, W)[0]!);
  badge(ctx, mx + 0.5 * t, my + 0.47 * t, 0.27 * t, String(b.crate), '#fff', edge);
}

function arrows(ctx: Ctx, x: number, y: number, t: number, axis: string, from: number, ink: string, quiet: boolean) {
  if (quiet) return;
  ctx.save();
  ctx.translate(x, y); if (axis === 'v') ctx.rotate(Math.PI / 2);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [style, w, dy] of [[ink, 0.13, 0.015], ['#ffffff', 0.07, 0]] as const) {
    ctx.strokeStyle = style; ctx.lineWidth = w * t;
    for (const s of [-1, 1]) { const tip = s * Math.max(from, 0.33) * t; ctx.beginPath(); ctx.moveTo(tip - s * 0.1 * t, (dy - 0.11) * t); ctx.lineTo(tip, dy * t); ctx.lineTo(tip - s * 0.1 * t, (dy + 0.11) * t); ctx.stroke(); }
  }
  ctx.restore();
}

function key(ctx: Ctx, x: number, y: number, t: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 4); ctx.lineCap = 'round';
  for (const [style, w] of [['#6b4300', 0.17], ['#ffe07a', 0.09]] as const) {
    ctx.strokeStyle = style; ctx.lineWidth = w * t;
    ctx.beginPath(); ctx.arc(-0.14 * t, 0, 0.1 * t, 0, 2 * Math.PI); ctx.moveTo(-0.03 * t, 0); ctx.lineTo(0.27 * t, 0); ctx.moveTo(0.25 * t, 0); ctx.lineTo(0.25 * t, 0.1 * t); ctx.moveTo(0.13 * t, 0); ctx.lineTo(0.13 * t, 0.08 * t); ctx.stroke();
  }
  ctx.restore();
}

/** A padlock; `left`: how many keys it waits for (0: a keyhole instead). */
function lock(ctx: Ctx, x: number, y: number, t: number, left = 0) {
  ctx.save(); ctx.translate(x, y + 0.04 * t);
  for (const [style, w] of [['#3a2600', 0.15], ['#e8edf7', 0.08]] as const) { ctx.strokeStyle = style; ctx.lineWidth = w * t; ctx.beginPath(); ctx.arc(0, -0.08 * t, 0.125 * t, Math.PI, 0); ctx.lineTo(0.125 * t, 0.02 * t); ctx.moveTo(-0.125 * t, -0.08 * t); ctx.lineTo(-0.125 * t, 0.02 * t); ctx.stroke(); }
  ctx.fillStyle = '#3a2600'; ctx.beginPath(); ctx.roundRect(-0.245 * t, -0.05 * t, 0.49 * t, 0.34 * t, 0.07 * t); ctx.fill();
  ctx.fillStyle = '#ffc93d'; ctx.beginPath(); ctx.roundRect(-0.21 * t, -0.02 * t, 0.42 * t, 0.27 * t, 0.05 * t); ctx.fill();
  ctx.fillStyle = '#3a2600';
  if (left) { ctx.font = `700 ${0.27 * t}px Fredoka, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(left), 0, 0.13 * t); }
  else { ctx.beginPath(); ctx.arc(0, 0.09 * t, 0.045 * t, 0, 2 * Math.PI); ctx.fill(); ctx.fillRect(-0.02 * t, 0.1 * t, 0.04 * t, 0.09 * t); }
  ctx.restore();
}

function bomb(ctx: Ctx, x: number, y: number, t: number, left: number, hot: boolean) {
  ctx.save(); ctx.translate(x, y + 0.03 * t);
  ctx.strokeStyle = '#e9d9b8'; ctx.lineWidth = 0.05 * t; ctx.beginPath(); ctx.moveTo(0.12 * t, -0.2 * t); ctx.quadraticCurveTo(0.2 * t, -0.36 * t, 0.3 * t, -0.3 * t); ctx.stroke();
  ctx.fillStyle = '#ff9f43'; ctx.beginPath(); ctx.arc(0.31 * t, -0.3 * t, 0.075 * t, 0, 2 * Math.PI); ctx.fill(); ctx.fillStyle = '#fff0a8'; ctx.beginPath(); ctx.arc(0.31 * t, -0.3 * t, 0.035 * t, 0, 2 * Math.PI); ctx.fill();
  ctx.fillStyle = hot ? '#b0202c' : '#20242f'; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 0.035 * t; ctx.beginPath(); ctx.arc(0, 0, 0.26 * t, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `700 ${(left > 9 ? 0.29 : 0.35) * t}px Fredoka, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(left), 0, 0.02 * t);
  ctx.restore();
}

/** Whether a gate stands in front of the blocks: one in a wall below the floor, nearer to who looks at it. */
export const inFront = (e: ViewExit) => e.dir === 2;
/** Clips what follows to where a block is seen: a wall below the floor stands in front of it and hides its foot and its shadow. */
export function behindWalls(ctx: Ctx, v: View, t: number) {
  const far = 99 * t;
  ctx.beginPath();
  ctx.rect(-far, -far, 2 * far, 2 * far);
  for (let c = 0; c < v.W * v.H; c++) {
    const low = (k: number) => v.floor[k] && !v.floor[k + v.W];
    if (!low(c) || (c % v.W && low(c - 1))) continue;
    let n = 1;
    while ((c + n) % v.W && low(c + n)) n++;
    ctx.rect((c % v.W) * t, (Math.floor(c / v.W) + 1) * t, n * t, t);
  }
  ctx.clip('evenodd');
}

/** The whole board at once, still. */
export function drawBoard(ctx: Ctx, v: View, t: number) {
  drawField(ctx, v, t);
  for (const e of v.exits) if (!inFront(e)) drawExit(ctx, v, e, t);
  ctx.save();
  behindWalls(ctx, v, t);
  for (const b of v.blocks) if (b) drawBlock(ctx, b, v.W, t);
  ctx.restore();
  for (const e of v.exits) if (inFront(e)) drawExit(ctx, v, e, t);
}
