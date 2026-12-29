// The show below the board: marbles that run through the funnel onto the belt and into the trays. The rules have worked a tap
// out to its end already (core/play.js); here the marbles only get there. So a tray takes marbles only up to where the rules
// say its lane ends up, and once everything rests the belt holds what the rules say it holds. No canvas and no clock in here:
// `step` moves everything on by a time, in cells of the board (paint.ts geometryOf).
import { ICE, MOON } from '../core/board.js';
import { copy, load } from '../core/play.js';
import type { Board, Happened, State } from '../core/types';
import { IN_BOX, NINE, type Geometry } from './paint';

export type Point = [number, number];
type Loose = { color: number; x: number; y: number; vx: number; vy: number; wait: number; r: number; way: Point[] | null; turn: number };
type Hop = { color: number; lane: number; tray: number; hole: number; from: Point; r: number; s: number; q: number };
/** How long the moons wait for the lid of their drain, in the time one leaps. */
export const MOON_WAIT = 0.4;
export type Heard = { kind: 'in'; lane: number } | { kind: 'full'; lane: number } | { kind: 'crack'; lane: number; left: number } | { kind: 'moons' } | { kind: 'over' } | { kind: 'rest' };
/** A box whose marbles run: `nine` their colours as they lie in it (paint.ts nineOf), where from (`half`: the second nine of a big one), `ways` how they get to the funnel, `n` how many, `wait` seconds until they go. */
export type Pour = { nine: number[]; cell: number; half?: number; n: number; way: Point[]; wait: number };

/** Places of the belt that pass the funnel in a second, slow enough to follow every marble (faster: `hurry`); how long a marble jumps into its tray; how long the next tray moves up. */
const PACE = 7.5, HOP_S = 0.15, SLIDE_S = 0.16, GRAVITY = 30, NECK = 0.27;
/** In a crowd: as many marbles as the funnel holds at their full size, how small they get when there are more, how often in a step they are pushed apart, and how far at most in all of it, however fast it goes (without that limit a heap throws its marbles about). */
const FIT = 60, LEAST_R = 0.7, PUSHES = 4, MOST_PUSH = 0.5;

/** How much faster the belt runs: a third at most for a few boxes at once; well more only when a heap waits (`waiting` marbles above the belt) or it has run for long (`since` seconds), so nobody has to wait for it. */
const upTo = (most: number, x: number) => Math.min(most, Math.max(0, x));
export const hurry = (waiting: number, since: number) => (1 + upTo(0.35, (waiting - 9) / 75) + upTo(4, (waiting - 36) / 15)) * (1 + upTo(0.6, (since - 5) / 6));

/** How many times as fast all of it goes `s` seconds after the last tap of a level: at its own pace first, then faster and faster, so the end is seen in full without a long wait. */
export const outro = (s: number) => 1 + upTo(2, (s - 3) / 2.5);

export function createRun(B: Board, g: Geometry, hear: (h: Heard) => void = () => {}, random: () => number = Math.random) {
  const n = g.n, L = B.L;
  let ring: number[] = Array(n).fill(0), phase = 0, loose: Loose[] = [], hops: Hop[] = [], spilt: Loose[] = [], entering = new Map<number, { from: Point; r: number; s: number; q: number }>();
  /** The tray of each lane that is seen at the front, the one that takes marbles, what lies in each, and where the rules say it ends. */
  let shown: number[] = [], pos: number[] = [], has: Uint8Array[] = [], goal: number[] = [], slide: number[] = [], going: { lane: number; tray: number; q: number }[] = [];
  /** What lies in the second half of a tray for two colours, which halves of the last tray the rules have full (bits 2 and 4), the ice: cracks that were there and those that come once the lanes beside are so far. */
  let more: Uint8Array[] = [], half: number[] = [], cracks = new Map<string, { had: number; to: [number, number][] }>();
  /** All the moons are there, or on their way, and go together; those that leap into the drain (`q` below 0: not yet). */
  let due = false, flying: { from: Point; q: number }[] = [];
  let S: State, still = 0, since = 0, resting = true, over = false, ending = false, ended = 0;

  const iceOn = (l: number, i: number) => { const t = B.lanes[l]![i], c = cracks.get(`${l} ${i}`); return !t?.ice ? 0 : Math.max(0, ICE - (c ? c.had + c.to.filter(([a, b]) => (shown[l - 1] ?? 0) >= a && (shown[l + 1] ?? 0) >= b).length : 0)); };
  /** The colours the front tray of a lane still takes, as far as the rules say (`now`: those it can take already). */
  function wants(l: number, now = true): number[] {
    const i = pos[l]!, t = B.lanes[l]![i];
    if (!t || i > goal[l]! || (now && ((t.lane >= 0 && pos[t.lane]! < t.other) || iceOn(l, i)))) return [];
    const part = i < goal[l]! ? 6 : t.two ? half[l]! : 0, out: number[] = [];
    if (part & 2 && has[l]![i]! < 3) out.push(t.color);
    if (t.two && part & 4 && more[l]![i]! < 3) out.push(t.two);
    return out;
  }
  const behind = () => pos.some((p, l) => p < goal[l]! || wants(l, false).length > 0);
  /** How long a marble flies: one from deep in a heap takes its time, so it is seen where it goes. */
  const flight = (least: number, [ax, ay]: Point, [bx, by]: Point) => Math.max(least, Math.hypot(bx - ax, by - ay) / 9);
  function take(l: number, color: number, from: Point, r = g.r) {
    const tray = pos[l]!, t = B.lanes[l]![tray]!, hole = t.two === color ? 3 + more[l]![tray]!++ : has[l]![tray]!++;
    hops.push({ color, lane: l, tray, hole, from, r, s: flight(HOP_S, from, [g.laneX(l), g.trays]), q: 0 });
    if (has[l]![tray] === 3 && (!t.two || more[l]![tray] === 3)) pos[l]!++;
    still = 0;
  }
  /** The belt as the rules have it, what lies there already kept in its place. */
  function lay(at: State) {
    const want = Array.from({ length: MOON + 1 }, (_, k) => (k ? at.a[B.belt + k]! * 3 : 0));
    ring = ring.map((c) => (c && want[c]! > 0 ? (want[c]!--, c) : 0));
    // the rest side by side, from where the belt runs to the left on
    let i = 0;
    want.forEach((m, k) => { for (; m > 0 && i < n; i++) if (!ring[i]) { ring[i] = k; m--; } });
  }
  function snap(at: State) {
    S = at;
    goal = B.lanes.map((_, l) => at.a[B.pos + l]!);
    shown = [...goal]; pos = [...goal]; has = B.lanes.map((l) => new Uint8Array(l.length + 1)); slide = goal.map(() => 0);
    more = B.lanes.map((l) => new Uint8Array(l.length + 1)); half = goal.map((_, l) => at.a[B.open + l]! & 6); cracks = new Map();
    goal.forEach((i, l) => { if (half[l]! & 2) has[l]![i] = 3; if (half[l]! & 4) more[l]![i] = 3; cracks.set(`${l} ${i}`, { had: at.a[B.open + l]! >> 3, to: [] }); });
    loose = []; hops = []; going = []; spilt = []; due = false; flying = []; entering.clear();
    lay(at);
    ending = false; ended = 0; still = 0; resting = true; over = load(B, at) > B.room;
  }

  /** How wide the way is at a height, from the middle. */
  const top = g.H + 0.12, end = g.neck - 0.1;
  const halfAt = (y: number) => (y <= top ? g.W / 2 : y >= end ? NECK : g.W / 2 + ((NECK - g.W / 2) * (y - top)) / (end - top));
  const run = NECK - g.W / 2, fall = end - top, len = Math.hypot(run, fall), nx = -fall / len, ny = run / len; // the right side's normal, inwards and up

  function roll(m: Loose, dt: number) {
    m.vy += GRAVITY * dt;
    if (m.y > g.neck - 0.55) m.vx += (g.cx - m.x) * 60 * dt;
    m.vx *= 1 - 0.6 * dt;
    m.x += m.vx * dt; m.y += m.vy * dt;
    inside(m);
  }
  /** Keeps a marble between the walls. */
  function inside(m: Loose) {
    const s = m.x < g.cx ? -1 : 1, dx = (m.x - g.cx) * s;
    if (m.y > top - m.r && m.y < end + 0.1) { // on a slope
      const depth = m.r - ((dx - g.W / 2) * nx + (m.y - top) * ny);
      if (depth > 0) {
        m.x += nx * depth * s; m.y += ny * depth;
        const v = m.vx * s * nx + m.vy * ny;
        if (v < 0) { m.vx -= 1.25 * v * nx * s; m.vy -= 1.25 * v * ny; }
      }
    }
    const half = halfAt(m.y) - m.r;
    if (Math.abs(m.x - g.cx) > Math.max(0, half) && (m.y <= top || m.y >= end)) { m.x = g.cx + Math.sign(m.x - g.cx) * Math.max(0, half); m.vx *= -0.25; }
    const floor = g.neck + 0.1 - m.r;
    if (m.y > floor) { m.y = floor; m.vy *= -0.1; }
  }
  /** Pushes marbles that lie in each other apart, from the lowest up, so a heap grows upwards; `left`: how far each may still be pushed in this step. */
  function apart(all: Loose[], left: Map<Loose, number>) {
    all.sort((a, b) => b.y - a.y);
    const push = (m: Loose, x: number, y: number) => {
      const far = Math.sqrt(x * x + y * y), may = left.get(m)!, q = far > may ? may / far : 1;
      m.x += x * q; m.y += y * q; left.set(m, may - far * q);
    };
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i]!, b = all[j]!, dy = b.y - a.y, reach = a.r + b.r;
      if (dy < -2.2 * g.r) break; // none further up touches it
      const dx = b.x - a.x, dd = dx * dx + dy * dy;
      if (dd >= reach * reach) continue;
      const d = Math.sqrt(dd) || 1e-4, ux = dd ? dx / d : i % 2 ? 1 : -1, uy = dy / d, gap = (reach - d) * 0.8, v = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      push(a, -ux * gap * 0.3, -uy * gap * 0.3); push(b, ux * gap * 0.7, uy * gap * 0.7);
      if (v < 0) { a.vx += ux * v * 0.5; a.vy += uy * v * 0.5; b.vx -= ux * v * 0.5; b.vy -= uy * v * 0.5; }
    }
    for (const m of all) inside(m);
  }

  /** Everything goes on by `dt` seconds; several times as fast with half a level in the funnel, for a player who taps as fast as they can. */
  function step(dt: number) {
    if (ending) ended += dt;
    const times = Math.min(4, 1 + Math.floor(loose.length / 60)) * outro(ended), n = Math.ceil(times);
    for (let k = 0; k < n; k++) move((dt * times) / n, MOST_PUSH / n);
  }
  function move(dt: number, most: number) {
    if (resting && !spilt.length) return;
    const rolling = loose.filter((m) => !m.way), pace = PACE * hurry(loose.length, since), moving = loose.length > 0 || due || behind();
    since += dt;
    for (const m of loose) {
      if (m.wait > 0) { m.wait -= dt; continue; }
      if (!m.way) continue;
      m.vy = Math.min(12, m.vy + 26 * dt); m.r = Math.min(g.r, m.r + dt * 0.3);
      let far = m.vy * dt;
      while (far > 0 && m.way) {
        const [x, y] = m.way[m.turn]!, d = Math.hypot(x - m.x, y - m.y);
        if (d <= far) { m.x = x; m.y = y; far -= d; if (++m.turn >= m.way.length) { m.way = null; m.vx = (random() - 0.5) * 3; m.vy *= 0.5; } }
        else { m.x += ((x - m.x) / d) * far; m.y += ((y - m.y) / d) * far; far = 0; }
      }
    }
    const size = g.r * Math.max(LEAST_R, Math.min(1, Math.sqrt(FIT / Math.max(1, rolling.length))));
    for (const m of rolling) m.r += Math.max(-0.25 * dt, Math.min(0.25 * dt, size - m.r));
    const left = new Map(rolling.map((m) => [m, most]));
    for (let k = 0; k < PUSHES; k++) { for (const m of rolling) roll(m, dt / PUSHES); apart(rolling, left); }

    if (moving) {
      const by = Math.min(0.95, pace * dt);
      const wanted = pos.flatMap((_, l) => wants(l)), room = ring.filter((c) => !c).length;
      phase = (phase + by) % n;
      still += dt;
      for (let i = 0; i < n; i++) {
        const s = (i + phase) % n;
        if (!ring[i] && s < by) { // an empty place comes by below the funnel
          const next = rolling.filter((m) => loose.includes(m) && (m.y > g.neck - 0.4 || still > 0.25 || room < 4)).sort((a, b) => (room < 4 ? Number(wanted.includes(b.color)) - Number(wanted.includes(a.color)) : 0) || b.y - a.y)[0];
          if (next) { ring[i] = next.color; entering.set(i, { from: [next.x, next.y], r: next.r, s: flight(0.09, [next.x, next.y], g.at(s)), q: 0 }); loose.splice(loose.indexOf(next), 1); still = 0; }
        }
        const color = ring[i];
        if (!color || entering.has(i)) continue;
        const [x, y] = g.at(s);
        if (y !== g.low) continue;
        for (let l = 0; l < L; l++) if (Math.abs(x - g.laneX(l)) < 0.34 && wants(l).includes(color)) { take(l, color, [x, y]); ring[i] = 0; break; }
      }
      // a full belt with nothing for the front trays on it: what they wait for lies in the funnel, and is handed over
      if (rolling.length && room < 2 && !ring.some((c) => c && wanted.includes(c))) help(rolling);
      else if (still > n / pace + 0.4) help(rolling);
    }
    if (due && !entering.size && !loose.some((m) => m.color === MOON && (m.way || m.wait > 0)) && (!loose.some((m) => m.color === MOON) || ring.every(Boolean) || still > 0.8)) { // all of them are there: off they go
      ring.forEach((c, i) => { if (c === MOON) { flying.push({ from: g.at(i + phase), q: 0 }); ring[i] = 0; } });
      for (const m of loose) if (m.color === MOON) flying.push({ from: [m.x, m.y], q: 0 });
      flying.forEach((f, i) => { f.q = -MOON_WAIT - Math.min(0.12, 1.2 / flying.length) * i; }); // the lid first, then one by one
      loose = loose.filter((m) => m.color !== MOON);
      due = false; still = 0;
      hear({ kind: 'moons' });
    }
    for (const f of flying) f.q += dt / 0.6;
    flying = flying.filter((f) => f.q < 1);
    for (const [i, e] of entering) if ((e.q += dt / e.s) >= 1) entering.delete(i);
    for (const h of hops) if ((h.q += dt / h.s) >= 1) hear({ kind: 'in', lane: h.lane });
    hops = hops.filter((h) => h.q < 1);
    for (let l = 0; l < L; l++) {
      slide[l] = Math.max(0, slide[l]! - dt / SLIDE_S);
      if (!slide[l] && shown[l]! < pos[l]! && !hops.some((h) => h.lane === l && h.tray === shown[l])) {
        const was = [l - 1, l + 1].map((m) => (m in shown ? iceOn(m, shown[m]!) : 0));
        going.push({ lane: l, tray: shown[l]!, q: 0 }); shown[l]!++; slide[l] = 1; hear({ kind: 'full', lane: l });
        [l - 1, l + 1].forEach((m, k) => { const left = was[k] ? iceOn(m, shown[m]!) : 0; if (left < was[k]!) hear({ kind: 'crack', lane: m, left }); });
      }
    }
    for (const t of going) t.q += dt / 0.3;
    going = going.filter((t) => t.q < 1);
    for (const m of spilt) { if (m.wait > 0) { m.wait -= dt; continue; } m.vy += GRAVITY * 0.8 * dt; m.x += m.vx * dt; m.y += m.vy * dt; }
    spilt = spilt.filter((m) => m.y < g.foot + 1);

    if (!resting && !behind() && !hops.length && !going.length && !entering.size && !due && !flying.length && !loose.some((m) => m.way) && shown.every((s, l) => s === pos[l]) && !slide.some(Boolean)) {
      if (!loose.length) rest();
      else if (ring.every(Boolean)) { // more than it holds: it runs over
        over = true;
        spilt = loose.map((m, i) => ({ ...m, wait: i * 0.035, vx: (random() < 0.5 ? -1 : 1) * (1.5 + random() * 3.5), vy: -4 - random() * 4 }));
        loose = [];
        hear({ kind: 'over' });
        rest();
      }
    }
  }
  function help(rolling: Loose[]) {
    still = 0;
    for (let l = 0; l < L; l++) {
      for (const c of wants(l)) {
        const m = rolling.find((x) => x.color === c && loose.includes(x));
        if (m) { take(l, c, [m.x, m.y], m.r); loose.splice(loose.indexOf(m), 1); break; }
        const i = ring.findIndex((x, k) => x === c && !entering.has(k));
        if (i >= 0) { take(l, c, g.at(i + phase)); ring[i] = 0; break; }
      }
    }
  }
  /** The doublers a box in this cell pours through, as places on its way (way.ts: a cell for each row below it). */
  const pipesBelow = (cell: number) => { const out: number[] = []; if (!B.legacy) for (let c = cell + B.W, k = 0; c < B.n; c += B.W, k++) if (B.tube[c]) out.push(k); return out; };
  function rest() { resting = true; hear({ kind: 'rest' }); }

  return {
    /** Shows a state as it rests. */
    snap,
    /** A tap: `pours` run now, and in the end it is as `next` says; `ev`: what else came of it. */
    pour(next: State, pours: Pour[], ev?: Pick<Happened, 'iced' | 'collected'>) {
      S = copy(next);
      goal = B.lanes.map((_, l) => next.a[B.pos + l]!);
      half = B.lanes.map((_, l) => next.a[B.open + l]! & 6);
      for (const c of ev?.iced ?? []) { const id = `${c.lane} ${c.tray}`; if (!cracks.has(id)) cracks.set(id, { had: 0, to: [] }); cracks.get(id)!.to.push(c.beside); }
      if (ev?.collected) due = true;
      for (const p of pours) { const out = pipesBelow(p.cell); for (let i = 0; i < p.n; i++) {
        const [dx, dy] = NINE[8 - (i % 9)]!, jitter = (random() - 0.5) * 0.3, cell = i >= 9 && p.half !== undefined ? p.half : p.cell;
        loose.push({ color: p.nine[8 - (i % 9)]!, x: (cell % B.W) + dx, y: Math.floor(cell / B.W) + dy, vx: 0, vy: 3, wait: p.wait + i * 0.02, r: IN_BOX, way: p.way.map(([x, y]): Point => [x + jitter, y]), turn: 0 });
        if (i < 9 || !out.length) continue;
        // what a doubler adds comes out of it, as the marble it is made from falls through: the second nine in the first one, the third and the fourth in the next
        const m = loose.at(-1)!, turn = out[Math.min(out.length - 1, Math.floor(Math.log2(Math.floor(i / 9))))]!, [x, y] = m.way![turn]!;
        m.wait = p.wait + (i % 9) * 0.02 + (Math.sqrt(9 + 52 * (y - m.y)) - 3) / 26;
        Object.assign(m, { x, y, vy: 6, turn: turn + 1 });
      } }
      if (resting) since = 0;
      resting = false; still = 0;
    },
    step,
    /** No tap comes after this: what is left goes on faster and faster (`outro`). */
    end() { ending = true; },
    /** Seconds since then. */
    get ended() { return ended; },
    /** Skips to the end. */
    finish() { if (!resting) { const spill = load(B, S) > B.room; snap(S); if (spill) hear({ kind: 'over' }); hear({ kind: 'rest' }); } },
    get resting() { return resting; }, get over() { return over; }, get moving() { return !resting && (loose.length > 0 || due || behind()); }, get lively() { return !resting || spilt.length > 0; },
    get ring() { return ring; }, get phase() { return phase; }, get loose() { return loose; }, get hops() { return hops; }, get spilt() { return spilt; }, get entering() { return entering; },
    get shown() { return shown; }, get pos() { return pos; }, get has() { return has; }, get slide() { return slide; }, get going() { return going; }, get flying() { return flying; },
    /** What lies in a tray (without what still jumps), in each of its halves; the ice left on it; how many moons are on the belt. */
    lying: (l: number, i: number): [number, number] => { const off = (second: boolean) => hops.filter((h) => h.lane === l && h.tray === i && h.hole > 2 === second).length; return [has[l]![i]! - off(false), more[l]![i]! - off(true)]; },
    iceOn, moons: () => ring.reduce((n, c) => n + Number(c === MOON), 0),
    /** How many trays are filled in what is seen. */
    done: () => shown.reduce((a, b) => a + b, 0),
  };
}
export type Run = ReturnType<typeof createRun>;
