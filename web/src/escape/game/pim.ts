// Pim, who works the gates. He walks on the field's frame: runs to the gate that takes the block in hand and beckons, pulls
// it out and is glad, looks after what moves, points at what a tip says, starts at a refusal or a bomb, and bounces at a
// win. He never stops on a gate, so nothing that has to be read lies under him. With reduced motion he stays where he
// stands, and only his eyes and his face go along. He is drawn on a small canvas of his own, so the board can rest while he breathes.
import { aside, drawArm, drawPlayer } from '../../crates/game/paint.js';
import { wardrobe } from '../../crates/state/outfit';
import { calm } from '../../shared/motion';
import { DX, DY } from '../core/board.js';
import type { View, ViewExit } from './paint';
import { type Spot, type Walk, walkOf } from './walk';

type Point = readonly [number, number];
/** worried: the level cannot be won any more; lost: a bomb went off; won: all are out */
export type PimMood = 'fine' | 'worried' | 'lost' | 'won';

/** His radius: a share of a cell, and the least on a small board (px). */
const SIZE = 0.3, LEAST = 13;
const TUG_MS = 420, HOP_MS = 380, GLAD_MS = 900, WINCE_MS = 420, START_MS = 800, THUD_MS = 240, JUMP_MS = 420, WIN_MS = 1400;
/** Cells a second: a run for a block, a stroll. A long run is over in RUN_S all the same. */
const RUN = 7, STROLL = 1.6, RUN_S = 0.55;
/** How near a gate he has to stand to pull (cells), and the canvas round him, in radii. */
const REACH = 1.7, ROOM = 9;

const clamp = (n: number) => Math.max(-1, Math.min(1, n));
/** 0 to 1 while something that began at `t0` lasts, else -1. */
const through = (t0: number, ms: number, now: number) => (t0 >= 0 && now >= t0 && now - t0 < ms ? (now - t0) / ms : -1);

export function createPim() {
  let walk: Walk | null = null, r = LEAST, tile = 40, loop = 0, s = 0, goal: Spot | null = null, speed = RUN, gone = 0, last = -1;
  let jump: { from: Point; t0: number } | null = null;
  let mood: PimMood = 'fine', wonT0 = -1, eager = false, gate: Point | null = null, tugT0 = -1, gladT0 = -1, gladThere = false, winceT0 = -1, startT0 = -1, thudT0 = -1;
  let look: Point | null = null, point: Point | null = null, glance: Point = [0, 0.3], glanceAt = 0, blinkAt = 0, strollAt = 0;

  const here = (): Point => (walk ? walk.at(loop, s) : [0, 0]);
  const there = () => !goal && !jump;
  function go(spot: Spot | null | undefined, fast = true) {
    if (!walk || !spot || calm()) return;
    if (goal === spot || (!goal && spot.loop === loop && Math.abs(walk.way(loop, s, spot.s)) < 0.01)) return;
    if (spot.loop !== loop) { jump = { from: here(), t0: performance.now() }; loop = spot.loop; s = spot.s; goal = null; return; } // over to another piece of the field
    goal = spot;
    speed = fast ? Math.max(RUN, Math.abs(walk.way(loop, s, spot.s)) / RUN_S) : STROLL;
  }
  const cells = (e: ViewExit, W: number) => e.cells.map((c): Point => [(c % W) + 0.5, Math.floor(c / W) + 0.5]);
  /** Beside a gate, and where his hand goes on it. */
  function beside(e: ViewExit, W: number) {
    const spot = walk?.near(cells(e, W), { loop, s });
    if (!spot) return null;
    const [x, y] = cells(e, W).reduce((a, b) => (Math.hypot(a[0] - spot.x, a[1] - spot.y) <= Math.hypot(b[0] - spot.x, b[1] - spot.y) ? a : b));
    return { spot, hand: [x - DX[e.dir]! * 0.25, y - DY[e.dir]! * 0.25] as Point };
  }
  /** Not strolling off for a while. */
  const busyNow = (now: number) => { strollAt = now + 14000 + Math.random() * 10000; };

  function step(now: number) {
    const dt = last < 0 ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    if (jump && now - jump.t0 >= JUMP_MS) jump = null;
    if (!walk || calm()) return;
    if (goal) {
      const left = walk.way(loop, s, goal.s), far = Math.abs(left), by = Math.min(speed, 2 + far * 14) * dt;
      gone += Math.min(by, far);
      if (by >= far) { s = goal.s; goal = null; gone = 0; } else s = walk.wrap(loop, s + Math.sign(left) * by);
    }
    if (there() && gladThere) { gladThere = false; gladT0 = now; }
    if (now > strollAt) {
      if (strollAt && there() && !look && !point && mood === 'fine') {
        const near = walk.spots.filter((p) => { const d = p.loop === loop && Math.abs(walk!.way(loop, s, p.s)); return p.free && d && d > 1 && d < 4; });
        go(near[Math.floor(Math.random() * near.length)], false);
      }
      busyNow(now);
    }
  }

  /** How he stands at `now`: his body's middle in cells, his hand when he uses it, and what drawPlayer takes. */
  function pose(now: number) {
    const still = calm();
    step(now);
    let [x, y] = here(), hand: Point | null = null, happy = false;
    const o = { sx: 1, sy: 1, lookX: glance[0], lookY: glance[1], tilt: 0, lift: 0, blink: 0, shock: 0, bang: false, wince: false, happy: false, sway: 0, bob: 0 };
    const at = look ?? point;
    if (at) { const dx = at[0] - x, dy = at[1] - y, d = Math.hypot(dx, dy) || 1; o.lookX = clamp((dx / d) * 1.1); o.lookY = clamp((dy / d) * 1.1); }
    if (!still) {
      const breathe = Math.sin(now / 460);
      o.sy = 1 + 0.03 * breathe; o.sx = 1 - 0.02 * breathe;
      if (now > blinkAt) blinkAt = now + 2200 + Math.random() * 3000;
      if (blinkAt - now < 130) o.blink = Math.sin(Math.PI * (1 - (blinkAt - now) / 130));
      if (now > glanceAt) { glanceAt = now + 1800 + Math.random() * 3200; glance = Math.random() < 0.4 ? [0, 0.3] : [Math.random() * 1.6 - 0.8, Math.random() * 1.2 - 0.4]; }
      if (goal && walk) { // small hops along the frame
        const [ax, ay] = walk.at(loop, walk.wrap(loop, s + Math.sign(walk.way(loop, s, goal.s)) * 0.1)), dx = clamp((ax - x) * 10), dy = clamp((ay - y) * 10);
        o.lift = Math.abs(Math.sin(gone * Math.PI * 0.9)) * 0.13; o.tilt = dx * 0.12; o.sway = -dx * 0.7;
        if (!look) { o.lookX = dx; o.lookY = dy * 0.7 || 0.1; }
      }
      const j = jump ? Math.min(1, (now - jump.t0) / JUMP_MS) : -1;
      if (jump && j >= 0) { x = jump.from[0] + (x - jump.from[0]) * j; y = jump.from[1] + (y - jump.from[1]) * j; o.lift = Math.sin(Math.PI * j) * 0.7; }
      const tug = there() ? through(tugT0, TUG_MS, now) : -1;
      if (tug >= 0 && gate) { // leans away from the gate, his hand on it, and lets go at the end
        const pull = Math.sin(Math.PI * Math.min(1, tug * 1.25)), away = Math.sign(x - gate[0]) * Math.min(1, Math.abs(x - gate[0]) * 2);
        hand = tug < 0.85 ? gate : null;
        o.tilt = away * 0.34 * pull; o.sy *= 1 - 0.1 * pull; o.sx *= 1 + 0.08 * pull; o.wince = pull > 0.35;
        o.lookX = -away; y += Math.sign(y - gate[1]) * (Math.abs(away) < 0.5 ? 0.1 * pull : 0);
      } else if (there() && eager) { // here it goes out: he beckons
        const q = (now % 640) / 640;
        o.lift = Math.abs(Math.sin(Math.PI * 2 * q)) * 0.09; happy = true;
        if (gate) hand = [gate[0] + (x - gate[0]) * (0.25 + 0.2 * Math.sin(Math.PI * 4 * q)), gate[1] + (y - gate[1]) * (0.25 + 0.2 * Math.sin(Math.PI * 4 * q)) - 0.08];
      } else if (there() && point) { // a tip: his arm out towards the block, nudging
        const dx = point[0] - x, dy = point[1] - y, d = Math.hypot(dx, dy) || 1, far = (r / tile) * (1.55 + 0.2 * Math.sin(now / 190));
        hand = [x + (dx / d) * far, y + (dy / d) * far]; o.tilt = clamp(dx) * 0.08;
      }
      const glad = through(gladT0, GLAD_MS, now), hop = through(gladT0, HOP_MS, now);
      if (glad >= 0) happy = true;
      if (hop >= 0) { const b = Math.sin(Math.PI * hop); o.lift = Math.max(o.lift, 0.3 * b); o.sy *= 1 + 0.08 * b; }
      const thud = through(thudT0, THUD_MS, now);
      if (thud >= 0) { const b = Math.sin(Math.PI * thud); o.sy *= 1 - 0.1 * b; o.sx *= 1 + 0.07 * b; }
      const wince = through(winceT0, WINCE_MS, now);
      if (wince >= 0) { o.wince = true; happy = false; o.tilt += Math.sin(wince * Math.PI * 5) * (1 - wince) * 0.16; }
      const start = through(startT0, START_MS, now);
      if (start >= 0 && !goal) { o.shock = 1; o.bang = true; o.wince = false; happy = false; hand = null; o.lift = Math.max(o.lift, Math.sin(Math.PI * Math.min(1, start * 3)) * 0.12); }
    }
    if (mood === 'worried' && !hand && !o.shock) { o.lookY = 0.8; o.blink = Math.max(o.blink, 0.35); happy = false; if (!still) o.tilt += Math.sin(now / 700) * 0.04; }
    if (mood === 'lost') { o.shock = 1; o.wince = false; happy = false; hand = null; }
    if (mood === 'won') {
      const w = through(wonT0, WIN_MS, now);
      if (w >= 0 && there() && tugT0 + TUG_MS < now) { const b = Math.abs(Math.sin(((now - wonT0) * Math.PI) / 350)) * (1 - w); o.lift = 0.45 * b; o.sy = 1 + 0.1 * b; o.sx = 1 - 0.08 * b; }
      happy = true; o.lookY = -0.3;
    }
    o.happy = happy; o.bob = o.lift * 3;
    return { x, y, hand, o };
  }

  return {
    pose,
    /** Another board, or another size of it: he keeps his place on the way where there is one. */
    place(v: View, px: number, fresh: boolean) {
      tile = px;
      r = Math.max(LEAST, SIZE * tile);
      const was = here(), before = walk;
      walk = walkOf(v, Math.min(0.46, Math.max(SIZE, r / tile)));
      goal = null; jump = null; gladThere = false;
      const spot = walk.near([fresh || !before ? [v.W / 2, -v.H] : was]);
      if (!spot) { walk = null; return; } // no field yet
      ({ loop, s } = spot);
    },
    /** A block is in hand, with its middle at `at`: he runs to the nearest gate that takes its colour. */
    take(at: Point, gates: ViewExit[], W: number) {
      look = at; point = null; eager = false; gate = null; startT0 = winceT0 = -1;
      busyNow(performance.now());
      const e = gates.map((g) => ({ g, d: Math.min(...cells(g, W).map(([x, y]) => Math.hypot(x - at[0], y - at[1]))) })).sort((a, b) => a.d - b.d)[0];
      const to = e && beside(e.g, W);
      if (to) { gate = to.hand; go(to.spot); }
    },
    /** The block in hand moved; `out`: the gate it could leave through from here. */
    follow(at: Point, out: ViewExit | null, W: number) {
      look = at;
      eager = !!out;
      const to = out && beside(out, W);
      if (to) { gate = to.hand; go(to.spot); }
    },
    /** It was put down (`moved`), or went back. */
    drop(moved: boolean) { look = null; eager = false; gate = null; if (moved && !calm()) thudT0 = performance.now(); },
    /** A block goes out through a gate. */
    pull(e: ViewExit, W: number) {
      look = null; eager = false;
      if (calm() || mood === 'lost') return; // nothing to be glad about
      const to = beside(e, W), now = performance.now();
      if (!to) return;
      const [x, y] = here();
      gate = to.hand; gladThere = true;
      if (Math.hypot(x - gate[0], y - gate[1]) < REACH) { goal = null; tugT0 = now; gladThere = false; gladT0 = now + TUG_MS; } else go(to.spot);
    },
    refused(at: Point) { look = null; glance = [clamp(at[0] - here()[0]), clamp(at[1] - here()[1])]; glanceAt = performance.now() + 900; if (!calm()) winceT0 = performance.now(); },
    /** A bomb is about to go off. */
    startle() { if (!calm()) startT0 = performance.now() + 250; },
    /** A tip: he goes near its block and points at it; null: it is gone. */
    pointAt(at: Point | null) { point = at; if (at && walk) { busyNow(performance.now()); go(walk.near([at], { loop, s })); } },
    setMood(m: PimMood) {
      if (m === mood) return;
      mood = m;
      wonT0 = m === 'won' && !calm() ? performance.now() : -1;
      if (m === 'lost') { startT0 = -1; gladT0 = -1; }
    },
    /** Whether he needs every frame; else he only breathes, looks after a block that is held still, or points at a tip's. */
    lively: (now: number) => !calm() && (!!goal || !!jump || eager || [[tugT0, TUG_MS], [gladT0, GLAD_MS], [winceT0, WINCE_MS], [startT0, START_MS], [thudT0, THUD_MS], [wonT0, WIN_MS]].some(([t0, ms]) => t0! >= 0 && now - t0! < ms!)),
    /** Draws him on his canvas and puts it where he is; `toStage`: a point of the grid in px from the stage's corner. */
    draw(canvas: HTMLCanvasElement, now: number, dpr: number, toStage: (x: number, y: number) => [number, number]) {
      const ctx = canvas.getContext('2d');
      canvas.hidden = !walk;
      if (!ctx || !walk) return;
      const { x, y, hand, o } = pose(now), size = Math.ceil(r * ROOM), px = Math.round(size * dpr), [sx, sy] = toStage(x, y);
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
        const hx = c + (hand[0] - x) * tile, hy = c + (hand[1] - y) * tile, d = Math.hypot(hx - c, hy - c) || 1, lift = o.lift * t;
        drawArm(c + ((hx - c) / d) * r * 0.8, c - lift + ((hy - c) / d) * r * 0.6, hx, hy, r * 0.3);
      });
    },
  };
}
export type Pim = ReturnType<typeof createPim>;
