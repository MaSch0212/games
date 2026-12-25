// What a holiday leaves on Escape's board, quieter than in Crates: it lies on the frame's stone and on plain floor, pale (a strong
// colour in the wall is an exit), never on an exit, a mat or paint, and it does not move. The renderer draws it into the
// field's layer, so it costs nothing while the board rests, and the blocks slide over it. Most levels start full, so some of
// it is on the frame, where it always shows. A field always gets the same.
import type { HolidayId } from '../../shared/holiday';
import { theme } from '../../shared/theme';
import { outline, type View } from './paint';

type Ctx = CanvasRenderingContext2D;
type Field = Pick<View, 'W' | 'H' | 'floor' | 'mat' | 'paint' | 'exits'>;
const TAU = 2 * Math.PI;
const PALE = ['#f3c6d0', '#f2e3b3', '#c3def0', '#c8e6cf', '#dccdf2'];
/** The same for the light theme's floor. */
const DUSTY = ['#c98a9b', '#c2a45c', '#7fa3bf', '#86ab8f', '#a08bc0'];

/** A number from 0 to 1 that stays with a cell. */
const hash = (c: number, k: number) => { const q = Math.sin(c * 127.1 + k * 311.7) * 43758.5453; return q - Math.floor(q); };
/** The `n` cells of a list that the hash picks. */
const pick = (cells: number[], n: number, k: number) => [...cells].sort((a, b) => hash(a, k) - hash(b, k)).slice(0, n);
const dot = (ctx: Ctx, x: number, y: number, r: number, fill: string) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };

/** Where something may lie: `plain` floor, the floor under a `wall`, and the `sides` of the floor the frame runs along ([cell, dx, dy]); no exit at any of these walls. */
export function placesOf(v: Field) {
  const { W, H } = v, gates = new Set(v.exits.flatMap((e) => e.cells)), plain: number[] = [], sides: [number, number, number][] = [];
  const stone = (c: number, dx: number, dy: number) => {
    const x = (c % W) + dx, y = Math.floor(c / W) + dy, a = y * W + x;
    return x < 0 || y < 0 || x >= W || y >= H || (!v.floor[a] && !gates.has(a));
  };
  for (let c = 0; c < W * H; c++) {
    if (!v.floor[c]) continue;
    if (!v.mat[c] && !v.paint[c]) plain.push(c);
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]] as const) if (stone(c, dx, dy)) sides.push([c, dx, dy]);
  }
  return { plain, wall: plain.filter((c) => stone(c, 0, -1)), sides };
}

/** The frame's open top edges in cells, [x, y, width], without those of exits; `rim`: how wide the frame is. */
export function ledges(v: Field, solid: number[], rim: number): [number, number, number][] {
  const { W } = v, set = new Set(solid), gates = new Set(v.exits.flatMap((e) => e.cells)), out: [number, number, number][] = [];
  const has = (x: number, y: number) => x >= 0 && x < W && y >= 0 && set.has(y * W + x);
  for (const c of [...solid].sort((a, b) => a - b)) {
    const x = c % W, y = Math.floor(c / W);
    if (has(x, y - 1) || has(x, y - 2) || (y > 0 && gates.has(c - W))) continue;
    const from = has(x - 1, y - 1) ? x + rim : has(x - 1, y) ? x : x - rim, to = has(x + 1, y - 1) ? x + 1 - rim : has(x + 1, y) ? x + 1 : x + 1 + rim, last = out.at(-1);
    if (to <= from) continue;
    if (last && last[1] === y - rim && Math.abs(last[0] + last[2] - from) < 1e-6) last[2] = to - last[0]; else out.push([from, y - rim, to - from]);
  }
  return out;
}

function snow(ctx: Ctx, v: Field, t: number, solid: number[], rim: number) {
  ctx.fillStyle = '#eef3fc';
  for (const [x, y, w] of ledges(v, solid, rim)) {
    const n = Math.max(2, Math.round(w * 2.5)), at = (i: number) => (x + (w * i) / n) * t, y0 = y * t;
    ctx.beginPath(); ctx.moveTo(at(0), y0 + 0.04 * t);
    ctx.quadraticCurveTo(at(0), y0 - 0.035 * t, at(0) + 0.1 * t, y0 - 0.035 * t);
    ctx.lineTo(at(n) - 0.1 * t, y0 - 0.035 * t);
    ctx.quadraticCurveTo(at(n), y0 - 0.035 * t, at(n), y0 + 0.04 * t);
    for (let i = n; i > 0; i--) ctx.quadraticCurveTo((at(i) + at(i - 1)) / 2, y0 + (0.08 + 0.12 * hash(i + y * 31, 3)) * t, at(i - 1), y0 + 0.05 * t);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(130, 160, 205, 0.4)'; ctx.fillRect(at(0), y0 + 0.035 * t, w * t, Math.max(1, 0.02 * t)); ctx.fillStyle = '#eef3fc';
  }
  // blown against the foot of the wall
  const { wall } = placesOf(v);
  ctx.globalAlpha = 0.6;
  for (const c of pick(wall, Math.ceil(wall.length / 2), 5)) {
    const x = ((c % v.W) + 0.1 + 0.2 * hash(c, 6)) * t, y = Math.floor(c / v.W) * t, w = (0.4 + 0.25 * hash(c, 7)) * t;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + w * 0.25, y + 0.03 * t, x + w * 0.3, y + 0.13 * t, x + w * 0.55, y + 0.1 * t); ctx.quadraticCurveTo(x + w * 0.85, y + 0.07 * t, x + w, y); ctx.fill();
  }
}

/** Something small, `onFloor` times on the plain floor and `onFrame` times on the frame's stone. `draw` gets a number that stays with the place, and whether it is the frame. */
function scatter(ctx: Ctx, v: Field, t: number, onFloor: number, onFrame: number, draw: (k: number, frame: boolean) => void) {
  const { plain, sides } = placesOf(v);
  const put = (x: number, y: number, k: number, frame: boolean) => { ctx.save(); ctx.translate(x * t, y * t); ctx.rotate(hash(k, 14) * TAU); draw(k, frame); ctx.restore(); };
  for (const c of pick(plain, onFloor, 11)) put((c % v.W) + 0.25 + 0.5 * hash(c, 12), Math.floor(c / v.W) + 0.3 + 0.45 * hash(c, 13), c, false);
  for (const i of pick(sides.map((_, i) => i), onFrame, 17)) {
    const [c, dx, dy] = sides[i]!, along = 0.2 + 0.6 * hash(i, 18), k = 1000 + i;
    // (the frame above the floor shows its front side at the bottom)
    if (dy) put((c % v.W) + along, Math.floor(c / v.W) + (dy < 0 ? -0.35 : 1.25), k, true); else put((c % v.W) + (dx < 0 ? -0.25 : 1.25), Math.floor(c / v.W) + along, k, true);
  }
}

function confetti(ctx: Ctx, v: Field, t: number) {
  const { plain, sides } = placesOf(v);
  ctx.globalAlpha = 0.75;
  scatter(ctx, v, t, Math.max(3, Math.round(plain.length / 4)), Math.max(3, Math.round(sides.length / 3)), (k, frame) => {
    const tones = frame || theme() === 'dark' ? PALE : DUSTY;
    for (let i = 0; i < 2; i++) { ctx.fillStyle = tones[Math.floor(hash(k, 20 + i) * tones.length)]!; ctx.fillRect((i * 0.17 - 0.05) * t, (i * 0.07 - 0.025) * t, 0.1 * t, 0.05 * t); ctx.rotate(0.6); }
  });
}

function petals(ctx: Ctx, v: Field, t: number) {
  ctx.globalAlpha = 0.85;
  scatter(ctx, v, t, 3, 4, (_, frame) => {
    const light = !frame && theme() === 'light';
    ctx.fillStyle = light ? '#d58c9e' : '#f0bcc8'; ctx.beginPath(); ctx.moveTo(-0.11 * t, 0); ctx.quadraticCurveTo(0, -0.12 * t, 0.1 * t, -0.03 * t); ctx.quadraticCurveTo(0.075 * t, 0, 0.1 * t, 0.03 * t); ctx.quadraticCurveTo(0, 0.12 * t, -0.11 * t, 0); ctx.fill();
    ctx.fillStyle = light ? '#b96d82' : '#d592a3'; ctx.fillRect(-0.08 * t, -0.008 * t, 0.1 * t, Math.max(1, 0.016 * t));
  });
}

/** Tufts along the top of the frame, two with a flower. */
function grass(ctx: Ctx, v: Field, t: number, solid: number[], rim: number) {
  const spots = ledges(v, solid, rim).flatMap(([x, y, w]) => Array.from({ length: Math.floor(w) }, (_, i) => [x + ((i + 0.2 + 0.6 * hash(x + i, 9)) * w) / Math.floor(w), y] as const));
  ctx.lineCap = 'round';
  pick(spots.map((_, i) => i), Math.max(2, Math.ceil(spots.length / 2)), 8).forEach((k, i) => {
    const x = spots[k]![0] * t, y = (spots[k]![1] + 0.11) * t;
    ctx.strokeStyle = theme() === 'dark' ? '#8fae86' : '#5f8259'; ctx.lineWidth = Math.max(1, 0.034 * t);
    for (const a of [-0.75, -0.3, 0.1, 0.45, 0.85]) { ctx.beginPath(); ctx.moveTo(x + a * 0.1 * t, y); ctx.lineTo(x + Math.sin(a) * 0.2 * t, y - Math.cos(a) * (0.13 + 0.07 * hash(k, a * 10)) * t); ctx.stroke(); }
    if (i > 1) return;
    const fx = x + 0.17 * t, fy = y - 0.03 * t;
    for (let p = 0; p < 5; p++) dot(ctx, fx + Math.cos((p / 5) * TAU) * 0.045 * t, fy + Math.sin((p / 5) * TAU) * 0.045 * t, 0.034 * t, i ? '#f6efdc' : '#f3d2dc');
    dot(ctx, fx, fy, 0.028 * t, '#d9b45c');
  });
}

/** Webs over the frame's upper corners, one with its spider. */
function cobwebs(ctx: Ctx, v: Field, t: number, solid: number[], rim: number) {
  const set = new Set(solid), has = (x: number, y: number) => x >= 0 && x < v.W && y >= 0 && set.has(y * v.W + x), corners: [number, number, number][] = [];
  for (const c of solid) {
    const x = c % v.W, y = Math.floor(c / v.W);
    if (has(x, y - 1)) continue;
    for (const s of [1, -1]) if (!has(x - s, y) && !has(x - s, y - 1)) corners.push([s > 0 ? x - rim : x + 1 + rim, y - rim, s]);
  }
  pick(corners.map((_, i) => i), 2, 15).forEach((k, i) => {
    const [cx, cy, s] = corners[k]!, x = (cx + s * 0.03) * t, y = (cy + 0.05) * t, r = 0.62 * t;
    const on = (a: number, q: number) => [x + s * Math.cos((a / 4) * (Math.PI / 2)) * q, y + Math.sin((a / 4) * (Math.PI / 2)) * q] as const;
    ctx.save();
    ctx.beginPath(); outline(ctx, solid, v.W, t, -rim * t, 0.08 * t); ctx.clip();
    ctx.beginPath(); ctx.rect((s > 0 ? cx : cx - 1.1) * t, cy * t, 1.1 * t, rim * t); ctx.rect((s > 0 ? cx : cx - rim) * t, cy * t, rim * t, 1.1 * t); ctx.clip(); // on the stone, not over the floor
    ctx.strokeStyle = 'rgba(236, 240, 250, 0.55)'; ctx.lineWidth = Math.max(0.75, 0.016 * t);
    ctx.beginPath();
    for (let a = 0; a <= 4; a++) { ctx.moveTo(x, y); ctx.lineTo(...on(a, r)); }
    for (const f of [0.35, 0.62, 0.9]) for (let a = 0; a < 4; a++) { ctx.moveTo(...on(a, r * f)); ctx.quadraticCurveTo(...on(a + 0.5, r * f * 0.86), ...on(a + 1, r * f)); }
    ctx.stroke();
    if (!i) {
      const [bx, by] = on(2, r * 0.6);
      ctx.strokeStyle = '#12141c'; ctx.lineWidth = Math.max(0.75, 0.018 * t);
      ctx.beginPath();
      for (const a of [-0.7, 0, 0.7]) for (const d of [-1, 1]) { ctx.moveTo(bx, by); ctx.lineTo(bx + d * Math.cos(a) * 0.1 * t, by + Math.sin(a) * 0.1 * t); }
      ctx.stroke();
      dot(ctx, bx, by, 0.05 * t, '#12141c');
    }
    ctx.restore();
  });
}

/** One stone of the frame looks at the board. */
function eyes(ctx: Ctx, v: Field, t: number) {
  const beside = placesOf(v).sides.filter(([, dx]) => dx), at = beside[Math.floor(hash(v.W * v.H + beside.length, 16) * beside.length)];
  if (!at) return;
  const [c, dx0] = at, x = ((c % v.W) + (dx0 > 0 ? 1.25 : -0.25)) * t, y = (Math.floor(c / v.W) + 0.5) * t, look = -dx0;
  for (const [dx, up] of [[-0.108, 0.035], [0.108, -0.02]] as const) {
    dot(ctx, x + dx * t, y, 0.112 * t, 'rgba(20, 24, 36, 0.55)');
    dot(ctx, x + dx * t, y, 0.098 * t, '#f1f3f8');
    dot(ctx, x + (dx + look * 0.026) * t, y + up * t, 0.047 * t, '#1b2130');
  }
}

/** Puts holiday `h` on a field that is drawn. `solid`: what the frame runs round (paint.ts solidOf), `rim`: how wide it is, in cells. */
export function festoon(ctx: Ctx, v: Field, t: number, h: HolidayId, solid: number[], rim: number) {
  ctx.save();
  if (h === 'christmas') snow(ctx, v, t, solid, rim);
  else if (h === 'newyear' || h === 'carnival') confetti(ctx, v, t);
  else if (h === 'valentine') petals(ctx, v, t);
  else if (h === 'easter') grass(ctx, v, t, solid, rim);
  else if (h === 'halloween') cobwebs(ctx, v, t, solid, rim);
  else eyes(ctx, v, t);
  ctx.restore();
}
