// Pim, who turns the belt's crank beside the funnel. He cranks while marbles run, looks after the box that was opened, is glad
// about a tray that is full, watches the belt when it gets full and frowns when it is nearly over, starts at a refusal,
// points at a tip's box, is frightened when the belt runs over and bounces at a win. With reduced motion only his eyes and
// his face go along. He is drawn on a small canvas of his own, so the board can rest while he breathes.
import { aside, drawArm, drawPlayer } from '../../crates/game/paint.js';
import { wardrobe } from '../../crates/state/outfit';
import { calm } from '../../shared/motion';

type Point = readonly [number, number];
/** full: the belt has little room left; worried: the level cannot be won any more; lost: the belt ran over; won: all boxes are open */
export type PimMood = 'fine' | 'full' | 'worried' | 'lost' | 'won';

/** His radius: a share of a cell, and the least on a small board (px). */
const SIZE = 0.31, LEAST = 11;
const HOP_MS = 380, GLAD_MS = 900, WINCE_MS = 420, START_MS = 900, WIN_MS = 1800;
/** The canvas round him, in radii; the crank's middle and the length of its arm, in cells from his own middle. */
const ROOM = 9;
export const CRANK: Point = [-0.6, 0.16], ARM = 0.17;

const clamp = (n: number) => Math.max(-1, Math.min(1, n));
/** 0 to 1 while something that began at `t0` lasts, else -1. */
const through = (t0: number, ms: number, now: number) => (t0 >= 0 && now >= t0 && now - t0 < ms ? (now - t0) / ms : -1);

export function createPim() {
  let at: Point = [0, 0], tile = 40, r = LEAST, turn = 0, running = false;
  let mood: PimMood = 'fine', wonT0 = -1, gladT0 = -1, winceT0 = -1, startT0 = -1;
  let look: Point | null = null, lookUntil = 0, point: Point | null = null, glance: Point = [-0.4, 0.4], glanceAt = 0, blinkAt = 0;

  /** How he stands at `now`: his hand when he uses it (from his middle, in cells), and what drawPlayer takes. */
  function pose(now: number) {
    const still = calm();
    let hand: Point | null = null, happy = false;
    const o = { sx: 1, sy: 1, lookX: glance[0], lookY: glance[1], tilt: 0, lift: 0, blink: 0, shock: 0, bang: false, wince: false, happy: false, sway: 0, bob: 0 };
    const to = point ?? (look && now < lookUntil ? look : null);
    if (to) { const dx = to[0] - at[0], dy = to[1] - at[1], d = Math.hypot(dx, dy) || 1; o.lookX = clamp((dx / d) * 1.1); o.lookY = clamp((dy / d) * 1.1); }
    if (!still) {
      const breathe = Math.sin(now / 460);
      o.sy = 1 + 0.03 * breathe; o.sx = 1 - 0.02 * breathe;
      if (now > blinkAt) blinkAt = now + 2200 + Math.random() * 3000;
      if (blinkAt - now < 130) o.blink = Math.sin(Math.PI * (1 - (blinkAt - now) / 130));
      if (now > glanceAt) { glanceAt = now + 1800 + Math.random() * 3200; glance = mood === 'full' || Math.random() < 0.5 ? [-0.7, 0.75] : [Math.random() * 1.6 - 0.8, Math.random() * 1.2 - 0.5]; }
      if (running) { // his hand goes round with the crank, his body with his hand
        const s = Math.sin(turn), c = Math.cos(turn);
        hand = [CRANK[0] + c * ARM, CRANK[1] + s * ARM];
        o.tilt = -0.09 + 0.06 * c; o.sy *= 1 - 0.05 * s; o.lift = 0.02 * (1 - s);
        if (!to) { o.lookX = -0.7; o.lookY = 0.5; }
      } else if (point) {
        const dx = point[0] - at[0], dy = point[1] - at[1], d = Math.hypot(dx, dy) || 1, far = (r / tile) * (1.6 + 0.2 * Math.sin(now / 190));
        hand = [(dx / d) * far, (dy / d) * far]; o.tilt = clamp(dx) * 0.08;
      }
      if (through(gladT0, GLAD_MS, now) >= 0) happy = true;
      const hop = through(gladT0, HOP_MS, now);
      if (hop >= 0 && !running) { const b = Math.sin(Math.PI * hop); o.lift = Math.max(o.lift, 0.26 * b); o.sy *= 1 + 0.08 * b; }
      const wince = through(winceT0, WINCE_MS, now);
      if (wince >= 0) { o.wince = true; happy = false; o.tilt += Math.sin(wince * Math.PI * 5) * (1 - wince) * 0.16; }
      const start = through(startT0, START_MS, now);
      if (start >= 0) { o.shock = 1; o.bang = true; o.wince = false; happy = false; hand = null; o.lift = Math.max(o.lift, Math.sin(Math.PI * Math.min(1, start * 3)) * 0.14); }
    } else if (point) hand = [clamp(point[0] - at[0]) * 0.4, -0.4];
    if (mood === 'worried' && !hand && !o.shock) { o.lookY = 0.8; o.blink = Math.max(o.blink, 0.35); happy = false; if (!still) o.tilt += Math.sin(now / 700) * 0.04; }
    if (mood === 'full' && !still && !hand && !happy) o.tilt += Math.sin(now / 260) * 0.03;
    if (mood === 'lost') { o.shock = 1; o.wince = false; happy = false; hand = null; }
    if (mood === 'won') {
      const w = through(wonT0, WIN_MS, now);
      if (w >= 0 && !running) { const b = Math.abs(Math.sin(((now - wonT0) * Math.PI) / 350)) * (1 - w); o.lift = 0.42 * b; o.sy = 1 + 0.1 * b; o.sx = 1 - 0.08 * b; }
      happy = true; if (!running) o.lookY = -0.3;
    }
    o.happy = happy; o.bob = o.lift * 3;
    return { hand, o };
  }

  return {
    pose,
    place(spot: Point, px: number) { at = spot; tile = px; r = Math.max(LEAST, SIZE * tile); },
    /** The crank as it stands (radians), and whether it turns. */
    crank(angle: number, on: boolean) { turn = angle; running = on; },
    /** Something happens at a point of the board. */
    watch(p: Point, ms = 900) { look = p; lookUntil = performance.now() + ms; },
    /** A tray is full. */
    glad() { if (!calm() && mood !== 'lost') gladT0 = performance.now(); },
    refused(p: Point) { this.watch(p); if (!calm()) winceT0 = performance.now(); },
    startle() { if (!calm()) startT0 = performance.now(); },
    pointAt(p: Point | null) { point = p; },
    setMood(m: PimMood) {
      if (m === mood) return;
      mood = m; glanceAt = 0;
      wonT0 = m === 'won' && !calm() ? performance.now() : -1;
      if (m === 'lost') { startT0 = -1; gladT0 = -1; }
    },
    /** The win's bounce starts now (the last marbles are in). */
    cheer() { if (mood === 'won' && !calm()) wonT0 = performance.now(); },
    /** Whether he needs every frame; else he only breathes. */
    lively: (now: number) => !calm() && (running || [[gladT0, GLAD_MS], [winceT0, WINCE_MS], [startT0, START_MS], [wonT0, WIN_MS]].some(([t0, ms]) => t0! >= 0 && now - t0! < ms!)),
    /** Draws him on his canvas and puts it where he is; `toStage`: a point of the grid in px from the stage's corner. */
    draw(canvas: HTMLCanvasElement, now: number, dpr: number, toStage: (x: number, y: number) => [number, number]) {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const { hand, o } = pose(now), size = Math.ceil(r * ROOM), px = Math.round(size * dpr), [sx, sy] = toStage(at[0], at[1]);
      if (canvas.width !== px || canvas.height !== px) { // (a new canvas is 300 by 150: its width alone may fit already)
        canvas.width = canvas.height = px; canvas.style.width = canvas.style.height = `${size}px`;
      }
      canvas.style.transform = `translate(${sx - size / 2}px, ${sy - size / 2}px)`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const c = size / 2, t = r / 0.33;
      aside(ctx, wardrobe.worn(), () => {
        drawPlayer(c, c, t, 1, o);
        if (!hand) return;
        const hx = c + hand[0] * tile, hy = c + hand[1] * tile, d = Math.hypot(hx - c, hy - c) || 1, lift = o.lift * t;
        drawArm(c + ((hx - c) / d) * r * 0.8, c - lift + ((hy - c) / d) * r * 0.6, hx, hy, r * 0.3);
      });
    },
  };
}
export type Pim = ReturnType<typeof createPim>;
