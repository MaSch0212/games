// What a holiday leaves on Marbles' machine: one ornament on the housing, across the funnel from Pim. It lies in the housing's layer, so
// it costs nothing while marbles run.
import type { HolidayId } from '../../shared/holiday';

type Ctx = CanvasRenderingContext2D;
const TAU = 2 * Math.PI;
const disc = (c: Ctx, x: number, y: number, r: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const shape = (c: Ctx, fill: string, ...pts: number[]) => { c.fillStyle = fill; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i]!, pts[i + 1]!); c.closePath(); c.fill(); };
const egg = (c: Ctx, x: number, y: number, h: number, fill: string, band: string) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y - h / 2, h * 0.37, h / 2, 0, 0, TAU); c.fill(); c.save(); c.clip(); c.fillStyle = band; c.fillRect(x - h, y - h * 0.62, 2 * h, h * 0.13); c.fillRect(x - h, y - h * 0.36, 2 * h, h * 0.13); c.restore(); };
const heart = (c: Ctx, x: number, y: number, s: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - s * 1.3, y - s * 0.8, x - s * 0.6, y - s * 1.7, x, y - s * 0.95); c.bezierCurveTo(x + s * 0.6, y - s * 1.7, x + s * 1.3, y - s * 0.8, x, y); c.fill(); };

/** Each stands on (0, 0), about a unit high and wide. */
const ORNAMENTS: Record<HolidayId, (c: Ctx) => void> = {
  christmas(c) {
    shape(c, '#6b4423', -0.07, 0, 0.07, 0, 0.07, -0.16, -0.07, -0.16);
    for (const [y, w, h] of [[-0.1, 0.42, 0.42], [-0.34, 0.33, 0.38], [-0.58, 0.24, 0.34]] as const) { shape(c, '#1c6b3c', -w, y, w, y, 0, y - h); shape(c, '#2f9a58', -w, y, 0, y - 0.04, 0, y - h); }
    for (const [x, y, f] of [[-0.22, -0.16, '#ff6b6b'], [0.17, -0.2, '#ffd654'], [-0.08, -0.38, '#7cc4ff'], [0.14, -0.46, '#ff6b6b'], [-0.04, -0.64, '#ffd654']] as const) disc(c, x, y, 0.045, f);
    disc(c, 0, -0.94, 0.07, '#ffe07a');
  },
  newyear(c) {
    shape(c, '#c9d1e4', -0.02, 0, 0.02, 0, 0.02, -0.34, -0.02, -0.34); shape(c, '#ee4456', -0.13, -0.26, 0.13, -0.26, 0.13, -0.7, -0.13, -0.7); shape(c, '#fff', -0.13, -0.42, 0.13, -0.42, 0.13, -0.52, -0.13, -0.52);
    shape(c, '#ffd654', -0.17, -0.7, 0.17, -0.7, 0, -0.96); shape(c, '#2a60cb', -0.13, -0.44, -0.24, -0.22, -0.13, -0.26); shape(c, '#2a60cb', 0.13, -0.44, 0.24, -0.22, 0.13, -0.26);
  },
  easter(c) { egg(c, -0.24, 0, 0.5, '#f7a8c9', '#fff3b0'); egg(c, 0.24, 0, 0.46, '#8fc9ff', '#ffffff'); egg(c, 0, 0.03, 0.6, '#ffd97a', '#8bd8a0'); },
  carnival(c) {
    c.fillStyle = '#9a5cf0'; c.beginPath(); c.moveTo(-0.45, -0.62); c.quadraticCurveTo(0, -0.5, 0.45, -0.62); c.quadraticCurveTo(0.45, -0.14, 0.17, -0.16); c.quadraticCurveTo(0, -0.3, -0.17, -0.16); c.quadraticCurveTo(-0.45, -0.14, -0.45, -0.62); c.fill();
    for (const s of [-1, 1]) { c.fillStyle = '#1b2130'; c.beginPath(); c.ellipse(s * 0.2, -0.4, 0.11, 0.07, s * -0.2, 0, TAU); c.fill(); }
    for (const [x, f] of [[-0.12, '#ffd654'], [0, '#ff6b6b'], [0.12, '#35bd62']] as const) { c.fillStyle = f; c.beginPath(); c.ellipse(x, -0.75, 0.06, 0.2, x * 2, 0, TAU); c.fill(); }
  },
  valentine(c) { heart(c, -0.18, 0, 0.32, '#c92f42'); heart(c, 0.16, 0.02, 0.4, '#ff6f8a'); disc(c, 0.04, -0.42, 0.05, 'rgba(255,255,255,.7)'); },
  halloween(c) {
    for (const x of [-0.22, 0.22, 0]) { c.fillStyle = x ? '#d9610d' : '#fb8426'; c.beginPath(); c.ellipse(x, -0.28, 0.23, 0.3, 0, 0, TAU); c.fill(); }
    shape(c, '#3d7a35', -0.05, -0.54, 0.05, -0.54, 0.09, -0.74, 0, -0.7);
    shape(c, '#ffe98a', -0.24, -0.28, -0.08, -0.28, -0.16, -0.42); shape(c, '#ffe98a', 0.24, -0.28, 0.08, -0.28, 0.16, -0.42); shape(c, '#ffe98a', -0.25, -0.2, -0.1, -0.13, 0, -0.19, 0.1, -0.13, 0.25, -0.2, 0.12, -0.04, -0.12, -0.04);
  },
  aprilfools(c) {
    shape(c, '#ee4456', -0.36, -0.12, 0, -0.12, 0, -0.5, -0.34, -0.72); shape(c, '#35bd62', 0.36, -0.12, 0, -0.12, 0, -0.5, 0.34, -0.72); shape(c, '#ffd02e', -0.18, -0.12, 0.18, -0.12, 0, -0.85);
    shape(c, '#2a60cb', -0.38, 0, 0.38, 0, 0.36, -0.15, -0.36, -0.15); for (const [x, y] of [[-0.34, -0.74], [0.34, -0.74], [0, -0.88]] as const) disc(c, x, y, 0.07, '#ffe98a');
  },
};

/** The holiday's ornament, standing on (x, y); `t`: px a cell. */
export function drawOrnament(ctx: Ctx, holiday: HolidayId | null, x: number, y: number, t: number) {
  if (!holiday) return;
  const s = 0.72 * t;
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(0.02 * t, 0.02 * t, 0.32 * t, 0.07 * t, 0, 0, TAU); ctx.fill();
  ctx.scale(s, s); ORNAMENTS[holiday](ctx); ctx.restore();
}
