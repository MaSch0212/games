// A holiday's looks on Escape's board: a few small things on the frame, always on the same places of a level. They never
// lie on the floor or a gate, so nothing that matters is covered, and lights and hearts are pale: a colour in the wall is an exit.
import type { HolidayId } from '../../shared/holiday';
import type { View } from './paint';

type Ctx = CanvasRenderingContext2D;
type Draw = (ctx: Ctx, s: number, i: number) => void;
const dot = (ctx: Ctx, x: number, y: number, r: number, fill: string) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill(); };
const PARTY = ['#ff7b9c', '#ffd24a', '#5fd0ff', '#5ed39a', '#c58bff'];

const DRAW: Record<HolidayId, Draw> = {
  // lights on a string: a bulb with its glow
  christmas: (ctx, s) => { const c = '#fff0c9'; ctx.globalAlpha = 0.35; dot(ctx, 0, 0, s * 0.26, c); ctx.globalAlpha = 1; dot(ctx, 0, 0, s * 0.13, c); dot(ctx, -s * 0.04, -s * 0.05, s * 0.035, '#ffffff'); ctx.fillStyle = '#2c4a41'; ctx.fillRect(-s * 0.05, -s * 0.2, s * 0.1, s * 0.08); },
  newyear: (ctx, s, i) => { ctx.strokeStyle = PARTY[i % 5]!; ctx.lineWidth = s * 0.045; ctx.lineCap = 'round'; for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI; ctx.beginPath(); ctx.moveTo(Math.cos(a) * s * 0.07, Math.sin(a) * s * 0.07); ctx.lineTo(Math.cos(a) * s * 0.19, Math.sin(a) * s * 0.19); ctx.stroke(); } },
  easter: (ctx, s, i) => { ctx.fillStyle = ['#ffb3c9', '#b9e8ff', '#ffe48a', '#c9f0b4'][i % 4]!; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.13, s * 0.17, 0.3, 0, 2 * Math.PI); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = s * 0.035; ctx.beginPath(); ctx.moveTo(-s * 0.11, 0); ctx.lineTo(-s * 0.04, -s * 0.05); ctx.lineTo(s * 0.04, s * 0.04); ctx.lineTo(s * 0.11, 0); ctx.stroke(); },
  carnival: (ctx, s, i) => { for (let k = 0; k < 4; k++) dot(ctx, Math.cos(k * 1.7 + i) * s * 0.15, Math.sin(k * 2.3 + i) * s * 0.13, s * 0.05, PARTY[(i + k) % 5]!); },
  valentine: (ctx, s) => { const h = s * 0.15; ctx.fillStyle = '#ffd3de'; ctx.beginPath(); ctx.moveTo(0, h); ctx.bezierCurveTo(-h * 1.8, -h * 0.2, -h * 0.8, -h * 1.4, 0, -h * 0.4); ctx.bezierCurveTo(h * 0.8, -h * 1.4, h * 1.8, -h * 0.2, 0, h); ctx.fill(); },
  halloween: (ctx, s) => { ctx.fillStyle = '#ff9f43'; for (const x of [-0.07, 0.07, 0]) { ctx.beginPath(); ctx.ellipse(x * s, s * 0.01, s * 0.1, s * 0.13, 0, 0, 2 * Math.PI); ctx.fill(); } ctx.fillStyle = '#3f7f43'; ctx.fillRect(-s * 0.02, -s * 0.19, s * 0.045, s * 0.08); ctx.fillStyle = '#3a1a00'; for (const x of [-0.06, 0.06]) { ctx.beginPath(); ctx.moveTo(x * s, -s * 0.05); ctx.lineTo((x - 0.035) * s, s * 0.01); ctx.lineTo((x + 0.035) * s, s * 0.01); ctx.fill(); } ctx.fillRect(-s * 0.07, s * 0.055, s * 0.14, s * 0.025); },
  aprilfools: (ctx, s) => { ctx.strokeStyle = '#1b2130'; ctx.lineWidth = s * 0.035; for (const x of [-0.08, 0.08]) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x * s, 0, s * 0.065, 0, 2 * Math.PI); ctx.fill(); ctx.stroke(); } dot(ctx, 0, s * 0.07, s * 0.055, '#ff8a6a'); },
};

/** Every third or so outer side of the frame gets one, away from the gates. */
export function decorate(ctx: Ctx, v: View, t: number, h: HolidayId | null, date: Date) {
  if (!h) return;
  const gates = new Set(v.exits.flatMap((e) => e.cells));
  let i = date.getFullYear() % 4;
  for (let c = 0, at = 0; c < v.W * v.H; c++) {
    if (!v.floor[c]) continue;
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const a = c + dx + dy * v.W;
      if (v.floor[a] || gates.has(a) || at++ % 3) continue;
      ctx.save();
      ctx.translate(((c % v.W) + 0.5 + dx * 0.73) * t, (Math.floor(c / v.W) + 0.5 + dy * 0.73) * t);
      DRAW[h](ctx, t, i++);
      ctx.restore();
    }
  }
}
