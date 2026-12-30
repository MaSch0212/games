// Marbles' machine on a canvas. The housing lies in a layer of its own, and so do the pieces that rest on the board: each is
// drawn again only when something on it changes; marbles, boxes and trays are pictures made once per size. Frames run only while
// something moves, at most MAX_FPS a second. Pim (pim.ts) has a canvas of his own over it: while he only breathes, his alone is
// drawn, IDLE_FPS times a second.
//
// The board shows what the rules say at once; what the trays do (a plate that counts them, a lock) follows the marbles
// (run.ts), which take a moment to get there. `settled` tells when all is quiet.
import { boardFrame } from '../../shared/frames';
import { holiday } from '../../shared/holiday';
import { calm } from '../../shared/motion';
import { createTape, REWIND_MS } from '../../shared/tape';
import { onThemeChange, theme } from '../../shared/theme';
import { MOON } from '../core/board.js';
import { catCell } from '../core/play.js';
import type { Board, Happened, State } from '../core/types';
import { drawOrnament } from './festive';
import { bigOf, DEPTH, drawBelt, drawBox, drawCarried, drawCat, drawHeart, drawCoupling, drawCover, drawDrain, drawFoot, drawGauge, drawHousing, drawKey, drawMarble, drawPieces, drawTrail, drawTray, geometryOf, GOLD, LANE, nineOf, STEEL, STEP, TONES, viewOf, WOOD, WOOL, type Geometry, type View, type ViewCover } from './paint';
import { ARM, createPim, CRANK, type PimMood } from './pim';
import { MOON_WAIT, createRun, type Heard, type Run } from './run';
import { couplings, pathOf } from './way';

type Ctx = CanvasRenderingContext2D;
/** A run that has not come to rest this many of its own seconds after the last tap is stuck (none is known to: run.test.ts). */
const STUCK_S = 40;
const MAX_TILE = 84, PULSE_MS = 1400, IDLE_FPS = 24, HISS_MS = 620, PET_MS = 900, HEART_MS = 1100, MAX_FPS = 60, SHAKE_MS = 320, GATE_MS = 340;
const TAU = 2 * Math.PI, MOST_ROWS = 6, LEAST_ROWS = 3;
const pixelRatio = () => Math.min(2, window.devicePixelRatio || 1);
const ease = (q: number) => 1 - (1 - q) ** 3;
const back = (q: number) => 1 + 2.4 * (q - 1) ** 3 + 1.4 * (q - 1) ** 2;

/** Something drawn over the board for a while, in cells; `q` goes from 0 to 1. */
type Passing = { t0: number; ms: number; draw: (ctx: Ctx, q: number, t: number) => void; over?: boolean };
type Bit = { x: number; y: number; vx: number; vy: number; fill: string; t0: number; ms: number; r: number };
/** A box that comes into its cell: from another one, or up from below. */
type Coming = { cell: number; from: number | null; t0: number; ms: number; arc: number };

/** What the help points at (help-scenes.ts), in cells: `wrong`: in red. */
export type Marks = { cells?: number[]; trays?: [number, number][]; belt?: boolean; /** the moon drain */ drain?: boolean; arrows?: [[number, number], [number, number]][]; ring?: number[]; wrong?: boolean };

/** `max`: the largest a cell gets, px; `pim`: the canvas for Pim (none: he is not there); `festive`: the board shows the holiday; `rows`: trays seen of each lane, when it is not for the room to say; `hear`: what the marbles do. */
export function createRenderer(canvas: HTMLCanvasElement, stage: HTMLElement, { max = MAX_TILE, pim: pimCanvas, festive = false, rows: fixed, hear = () => {} }: { max?: number; pim?: HTMLCanvasElement; festive?: boolean; rows?: number; hear?: (h: Heard) => void } = {}) {
  const ctx = canvas.getContext('2d'), pim = pimCanvas && createPim();
  let stars: { three: number; two: number } | null = null, gauge = -1;
  let B: Board, S: State, view: View, g: Geometry, run: Run, tile = 40, raf = 0, due = 0, last = 0, idle: ReturnType<typeof setTimeout> | undefined, stale = true;
  let housing: HTMLCanvasElement | null = null, resting: { pic: HTMLCanvasElement; view: View; key: string } | null = null;
  let passing: Passing[] = [], bits: Bit[] = [], coming: Coming[] = [], turning: { cover: number; t0: number; from: number; to: number }[] = [], shake: { cell: number; t0: number } | null = null, hissT0 = -Infinity, petT0 = -Infinity, heartT0 = -Infinity;
  let mood: PimMood = 'fine', marks: Marks | null = null, tip = -1, cursor = -1, over = false, rewindT0 = -1e9, spin = 0, done = 0;
  /** Wool whose ball was found: it lies there until the ball arrives. */
  let loosened = new Map<number, number>();
  let waiting: { f: () => void; timer: ReturnType<typeof setTimeout> }[] = [];
  /** the silver keys that are found and not used yet, as they are seen */
  const silver = () => S.a[B.silver]!;
  const tape = createTape(), pimTape = createTape(), pictures = new Map<string, HTMLCanvasElement>();

  /** A part as a picture, made once: `w` by `h` cells with (ox, oy) as its origin. */
  function stamp(to: Ctx, key: string, x: number, y: number, w: number, h: number, ox: number, oy: number, draw: (c: Ctx) => void) {
    const dpr = pixelRatio();
    let pic = pictures.get(key);
    if (!pic) {
      pic = document.createElement('canvas');
      pic.width = Math.ceil(w * tile * dpr); pic.height = Math.ceil(h * tile * dpr);
      const c = pic.getContext('2d');
      if (c) { c.setTransform(dpr, 0, 0, dpr, ox * tile * dpr, oy * tile * dpr); draw(c); }
      pictures.set(key, pic);
    }
    to.drawImage(pic, (x - ox) * tile, (y - oy) * tile, pic.width / dpr, pic.height / dpr);
  }
  const marble = (c: Ctx, color: number, x: number, y: number, r: number) => { const k = Math.round(r * 100) / 100; stamp(c, `m${color} ${k}`, x, y, 2.2 * k, 2.2 * k, 1.1 * k, 1.1 * k, (to) => drawMarble(to, color, 0, 0, k * tile)); };

  const forget = () => { housing = resting = null; pictures.clear(); };
  function resize() {
    if (!B) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    // as many trays as fit without making the board smaller, three at least (and the top of a fourth), also where that makes the board smaller
    let best = geometryOf(view, fixed ?? LEAST_ROWS);
    const fit = (k: Geometry) => Math.min(max, (w - 6) / k.box.w, (h - 6) / k.box.h);
    if (fixed === undefined) for (let k = LEAST_ROWS + 1; k <= MOST_ROWS; k++) { const more = geometryOf(view, k); if (fit(more) >= Math.min(fit(best), Math.max(fit(best) * 0.93, k <= 4 ? 0 : 1e9)) - 1e-6 || fit(more) >= fit(best) - 1e-6) best = more; }
    g = best;
    tile = Math.max(8, Math.floor(fit(g) * 4) / 4);
    const dpr = pixelRatio(), cw = Math.ceil(g.box.w * tile), ch = Math.ceil(g.box.h * tile);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`;
    stage.style.setProperty('--board', `${cw}px`);
    forget();
    pim?.place([g.pim.x, g.pim.y], tile);
    draw();
    wake();
  }
  const place = (c: Ctx) => { const dpr = pixelRatio(); c.setTransform(dpr, 0, 0, dpr, -g.box.x * tile * dpr, -g.box.y * tile * dpr); };
  const layer = (paint: (c: Ctx) => void, was?: HTMLCanvasElement) => { const pic = was ?? document.createElement('canvas'); pic.width = canvas.width; pic.height = canvas.height; const c = pic.getContext('2d'); if (c) { place(c); paint(c); } return pic; };
  const middle = (c: number): [number, number] => [(c % B.W) + 0.5, Math.floor(c / B.W) + 0.45];
  const pointAt = (x: number, y: number): [number, number] => [canvas.offsetLeft + (x - g.box.x) * tile, canvas.offsetTop + (y - g.box.y) * tile];
  const cellOf = (b: number) => view.boxes.find((x) => x.box === b)?.cell ?? -1;

  function draw(now = performance.now()) {
    if (!ctx || !view || !g) return;
    const t = tile, still = calm(), pulse = still ? 0.6 : 0.5 + 0.5 * Math.sin((now / PULSE_MS) * TAU);
    housing ??= layer((c) => { drawHousing(c, view, t, g); if (festive && !B.moons) drawOrnament(c, holiday(), (g.cx - (g.pim.x - g.cx)) * t, (g.pim.y + 0.24) * t, t); });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(housing, 0, 0);
    const tipped = tip < 0 ? -1 : cellOf(tip), apart = new Set([...coming.map((c) => c.cell), shake?.cell ?? -1, tipped, cursor < 0 ? -1 : cellOf(cursor)].filter((c) => c >= 0)), cat = view.covers.findIndex((k) => k.kind === 'n'), gates = [...turning.map((a) => a.cover), ...(cat < 0 ? [] : [cat])].map((i) => -1 - i), key = [...apart, ...gates].sort((a, b) => a - b).join();
    if (resting?.view !== view || resting.key !== key) resting = { pic: layer((c) => drawPieces(c, view, t, new Set([...apart, ...gates])), resting?.pic), view, key };
    ctx.drawImage(resting.pic, 0, 0);
    place(ctx);
    for (const a of turning) { // a gate or a roller on its way; a gate that shut and opened again goes there and back
      const k = view.covers[a.cover], q = Math.max(0, Math.min(1, (now - a.t0) / GATE_MS)), e = q * q * (3 - 2 * q);
      if (k && a.cover !== cat) { ctx.save(); ctx.translate(k.x * t, k.y * t); drawCover(ctx, { ...k, left: a.from === a.to ? Math.abs(a.from - Math.sin(Math.PI * q)) : a.from + (a.to - a.from) * e }, t); ctx.restore(); }
    }
    for (const p of passing) if (!p.over && now >= p.t0) { ctx.save(); p.draw(ctx, Math.min(1, (now - p.t0) / p.ms), t); ctx.restore(); }
    for (const c of apart) {
      const b = view.boxes.find((x) => x.cell === c);
      if (!b) continue;
      let x = c % B.W, y = Math.floor(c / B.W), k = 1;
      const come = coming.find((a) => a.cell === c);
      if (come) {
        const q = Math.max(0, Math.min(1, (now - come.t0) / come.ms));
        if (come.from === null) k = 0.4 + 0.6 * back(q);
        else { const e = ease(q), fx = come.from % B.W, fy = Math.floor(come.from / B.W); x = fx + (x - fx) * e; y = fy + (y - fy) * e - Math.sin(Math.PI * e) * come.arc; if (!q) continue; }
      }
      if (shake?.cell === c) { const q = (now - shake.t0) / SHAKE_MS; if (q < 1) x += Math.sin(q * 18) * (1 - q) * 0.09; }
      ctx.save(); ctx.translate((x + 0.5) * t, (y + 0.45) * t); if (k !== 1) ctx.scale(k, k); ctx.translate(-0.5 * t, -0.45 * t);
      if (c === tipped || b.box === cursor) { // a ring round it
        const gold = c === tipped;
        ctx.strokeStyle = gold ? `rgba(255,214,84,${0.5 + 0.5 * pulse})` : theme() === 'dark' ? '#fff' : '#1b2130'; ctx.lineWidth = 0.1 * t; ctx.shadowColor = gold ? '#ffd654' : 'transparent'; ctx.shadowBlur = gold ? 0.5 * t * pulse : 0;
        ctx.beginPath(); ctx.roundRect(0, 0, (b.big === 1 ? 2 : 1) * t, ((b.big === 2 ? 2 : 1) - DEPTH + 0.1) * t, 0.17 * t); ctx.stroke(); ctx.shadowBlur = 0;
      }
      drawBox(ctx, b, t);
      ctx.restore();
    }
    if (cat >= 0) { // over every box, also one that is shaken under it
      const k = view.covers[cat]!, a = turning.find((x) => x.cover === cat), q = a ? Math.max(0, Math.min(1, (now - a.t0) / GATE_MS)) : 1, left = a ? a.from + (a.to - a.from) * q : k.left, hiss = (now - hissT0) / HISS_MS, mood = hiss < 1 ? 'cross' : now - petT0 < PET_MS ? 'happy' : 'asleep';
      ctx.save(); ctx.translate(k.x * t, k.y * t); drawTrail(ctx, k, t); if (!calm()) ctx.translate(hiss < 1 ? Math.sin(hiss * 34) * (1 - hiss) * 0.035 * t : 0, mood === 'happy' ? Math.sin(now / 75) * 0.006 * t : 0); drawCat(ctx, { ...k, left }, t, mood); ctx.restore();
    }
    drawMachine(ctx, now, t);
    if (marks) drawMarks(ctx, marks, pulse, t);
    for (const p of bits) {
      const s = (now - p.t0) / 1000, q = (now - p.t0) / p.ms;
      if (q >= 1 || q < 0) continue;
      ctx.globalAlpha = 1 - q * q; ctx.fillStyle = p.fill;
      ctx.beginPath(); ctx.arc((p.x + p.vx * s) * t, (p.y + p.vy * s + 7 * s * s) * t, p.r * (1 - q * 0.5) * t, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of passing) if (p.over && now >= p.t0) { ctx.save(); p.draw(ctx, Math.min(1, (now - p.t0) / p.ms), t); ctx.restore(); }
    if (over) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = theme() === 'dark' ? 'rgba(20,23,31,.5)' : 'rgba(238,241,247,.5)'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.globalCompositeOperation = 'source-over'; }
    if (now - rewindT0 < REWIND_MS) tape.draw(ctx, Math.max(0, now - rewindT0) / REWIND_MS, pixelRatio());
  }

  function drawMarks(c: Ctx, m: Marks, pulse: number, t: number) {
    const tone = m.wrong ? '255,80,80' : '255,214,84', stroke = `rgba(${tone},${0.6 + 0.4 * pulse})`;
    const frame = (x: number, y: number, w: number, h: number, r: number) => { for (const [width, color] of [[0.13, 'rgba(20,16,30,.55)'], [0.08, stroke]] as const) { c.strokeStyle = color; c.lineWidth = width * t; c.beginPath(); c.roundRect(x * t, y * t, w * t, h * t, r * t); c.stroke(); } };
    // cells of one wide thing (a cover, a doubler) are framed together, so the frame leaves its number alone
    const cells = m.cells ?? [], whole = cells.length > 1 && (cells.every((k) => B.tube[k]) || (cells.length === 2 && B.boxes.some((b) => b.cell === cells[0] && b.half === cells[1])) || (!!B.over[cells[0]!] && B.over[cells[0]!] !== B.cat + 1 && cells.every((k) => B.over[k] === B.over[cells[0]!])));
    if (whole) { const xs = cells.map((k) => k % B.W), ys = cells.map((k) => Math.floor(k / B.W)), x = Math.min(...xs), y = Math.min(...ys); frame(x + 0.02, y + 0.02, Math.max(...xs) - x + 0.96, Math.max(...ys) - y + 0.96, 0.17); }
    for (const k of whole ? [] : cells) { const x = k % B.W, y = Math.floor(k / B.W); c.fillStyle = `rgba(${tone},.07)`; c.beginPath(); c.roundRect(x * t, y * t, t, t, 0.17 * t); c.fill(); frame(x + 0.02, y + 0.02, 0.96, 0.96, 0.17); }
    for (const k of m.ring ?? []) frame((k % B.W) - 0.02, Math.floor(k / B.W) - 0.02, 1.04, 1.04, 0.2);
    for (const [l, i] of m.trays ?? []) frame(g.laneX(l) - 0.52, g.trays + i * STEP - 0.3, 1.04, 0.7, 0.14);
    if (m.belt) { const q = 0.4 + g.r + 0.05; frame(g.x0 - q, (g.top + g.low) / 2 - q, g.straight + 2 * q, 2 * q, q); }
    if (m.drain && B.moons) { const q = g.drain.r + 0.06; frame(g.drain.x - q, g.drain.y - q, 2 * q, 2 * q, q); }
    for (const [[ax, ay], [bx, by]] of m.arrows ?? []) {
      const a = Math.atan2(by - ay, bx - ax), sx = ax + Math.cos(a) * 0.18, sy = ay + Math.sin(a) * 0.18, ex = bx - Math.cos(a) * 0.1, ey = by - Math.sin(a) * 0.1, hx = ex - Math.cos(a) * 0.24, hy = ey - Math.sin(a) * 0.24;
      for (const [w, color] of [[0.2, 'rgba(20,16,30,.7)'], [0.11, `rgb(${tone})`]] as const) {
        c.strokeStyle = c.fillStyle = color; c.lineWidth = w * t; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(sx * t, sy * t); c.lineTo(hx * t, hy * t); c.stroke();
        c.beginPath(); c.moveTo(ex * t, ey * t); c.lineTo((hx - Math.sin(a) * 0.17) * t, (hy + Math.cos(a) * 0.17) * t); c.lineTo((hx + Math.sin(a) * 0.17) * t, (hy - Math.cos(a) * 0.17) * t); c.closePath(); c.fill(); c.lineWidth = (w - 0.09) * t; if (w > 0.15) c.stroke();
      }
    }
  }
  /** The belt, the marbles, the trays and the crank. */
  function drawMachine(c: Ctx, now: number, t: number) {
    drawBelt(c, g, t, run.phase);
    // full is not lost: gold until nothing helps any more
    const full = run.over || (run.resting && run.ring.every(Boolean));
    if (full) { c.strokeStyle = `rgba(${run.over || mood === 'worried' ? '255,86,86' : '255,201,60'},${run.over ? 0.95 : 0.55 + 0.25 * Math.sin(now / 200)})`; c.lineWidth = 0.05 * t; const q = 0.4 + g.r + 0.05; c.beginPath(); c.roundRect((g.x0 - q) * t, ((g.top + g.low) / 2 - q) * t, (g.straight + 2 * q) * t, 2 * q * t, q * t); c.stroke(); }
    // the lanes, the trays behind the foot out of sight
    if (B.moons) {
      const all = B.moons * 3, first = run.flying[0]?.q, last = run.flying.at(-1)?.q ?? 1;
      // all of them are gone: no box holds one any more, and none is on its way
      const gone = !run.moons() && !run.loose.some((m) => m.color === MOON) && !B.boxes.some((b, i) => b.moon && S.a.indexOf(i + 2, B.cells) >= 0);
      drawDrain(c, g, t, first !== undefined || gone ? all : run.moons(), all, first === undefined ? 0 : ease(Math.min(1, Math.max(0, first + MOON_WAIT) / MOON_WAIT)) * (1 - ease(Math.min(1, Math.max(0, (last - 0.85) / 0.15)))));
    }
    if (stars) drawGauge(c, g, t, gauge, S.peak * 3, stars);
    c.save(); c.beginPath(); c.rect(g.box.x * t, (g.trays - 0.5) * t, g.box.w * t, (g.foot + 0.02 - g.trays + 0.5) * t); c.clip();
    B.lanes.forEach((lane, l) => {
      const at = run.shown[l]!, up = run.slide[l]!;
      for (let i = g.rows; i >= 0; i--) {
        const tr = lane[at + i];
        if (!tr) continue;
        const y = g.trays + (i + up * up) * STEP, open = at + i <= run.pos[l]! && i < 2 && (i === 0 || run.pos[l]! > at), [has, more] = run.lying(l, at + i), lock = tr.lock && locked(l, at + i), ice = run.iceOn(l, at + i), wool = woolOn(tr.wool, now), on = !!wool && lane[at + i + 1]?.wool === wool;
        const id = `t${tr.color}/${tr.two}${tr.hidden && !open ? '?' : ''}${lock ? '!' : ''}*${ice}w${wool}${on}${open ? `o${has} ${more}` : ''}`;
        stamp(c, id, g.laneX(l), y, 1.04, on ? 1 : 0.8, 0.52, 0.32, (to) => drawTray(to, { ...tr, lock, ice, wool }, t, open, has, false, more, on));
      }
    });
    const yOf = (l: number, i: number) => (g.trays + (i - run.shown[l]! + run.slide[l]! ** 2) * STEP + 0.02) * t;
    for (const k of couplings(B, run.shown, g.rows)) drawCoupling(c, (g.laneX(k.lane) + 0.33) * t, yOf(k.lane, k.tray), (g.laneX(k.to) - 0.33) * t, yOf(k.to, k.other), t);
    c.restore();
    drawFoot(c, g, t, B.lanes.map((l, i) => l.length - run.shown[i]! - g.rows));

    run.ring.forEach((color, i) => {
      if (!color) return;
      const e = run.entering.get(i), [x, y] = g.at(i + run.phase), q = e ? ease(Math.min(1, e.q)) : 1;
      marble(c, color, e ? e.from[0] + (x - e.from[0]) * q : x, e ? e.from[1] + (y - e.from[1]) * q : y, e ? e.r + (g.r - e.r) * q : g.r);
    });
    for (const m of run.loose) if (m.wait <= 0) marble(c, m.color, m.x, m.y, m.r);
    for (const h of run.hops) {
      const j = h.tray - run.shown[h.lane]!, two = !!B.lanes[h.lane]![h.tray]!.two, tx = g.laneX(h.lane) + ((h.hole % 3) - 1) * (two ? 0.28 : 0.3), ty = g.trays + Math.max(0, j) * STEP + (two ? (h.hole > 2 ? 0.115 : -0.135) : -0.015), q = h.q;
      marble(c, h.color, h.from[0] + (tx - h.from[0]) * q, h.from[1] + (ty - h.from[1]) * q - Math.sin(Math.PI * q) * 0.2, h.r + ((two ? 0.1 : 0.13) - h.r) * q);
    }
    for (const f of run.going) { // a full tray jumps up and is gone
      const q = f.q, tr = B.lanes[f.lane]![f.tray]!, k = 1 + 0.22 * Math.sin(Math.PI * Math.min(1, q * 1.2));
      c.save(); c.globalAlpha = q < 0.55 ? 1 : 1 - (q - 0.55) / 0.45; c.translate(g.laneX(f.lane) * t, (g.trays - 0.34 * ease(q)) * t); c.scale(k * (1 - 0.35 * q * q), k * (1 - 0.35 * q * q)); drawTray(c, { ...tr, hidden: false, lock: false, ice: 0, wool: 0 }, t, true, 3, false, 3); c.restore();
    }
    for (const f of run.flying) { // the moons leap from the belt into their drain, one after the other
      const q = Math.max(0, f.q), k = ease(q), x = f.from[0] + (g.drain.x - f.from[0]) * k, y = f.from[1] + (g.drain.y - f.from[1]) * k - 0.7 * Math.sin(Math.PI * k);
      marble(c, MOON, x, y, g.r * (q < 0.8 ? 1 + 0.25 * Math.sin((Math.PI * q) / 0.8) : 1 - 0.6 * ((q - 0.8) / 0.2)));
    }
    for (const m of run.spilt) if (m.wait <= 0) marble(c, m.color, m.x, m.y, m.r);

    if (pim) { // the crank: a post, a wheel with a handle
      const x = (g.pim.x + CRANK[0]) * t, y = (g.pim.y + CRANK[1]) * t, r = 0.2 * t;
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x + 0.02 * t, y + 0.27 * t, r, 0.07 * t, 0, 0, TAU); c.fill();
      c.fillStyle = STEEL[3]; c.beginPath(); c.roundRect(x - 0.06 * t, y, 0.12 * t, 0.28 * t, 0.03 * t); c.fill();
      c.strokeStyle = GOLD[3]; c.lineWidth = 0.09 * t; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.strokeStyle = GOLD[1]; c.lineWidth = 0.05 * t; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
      c.strokeStyle = GOLD[2]; c.lineWidth = 0.045 * t; for (let k = 0; k < 3; k++) { const a = spin + (k * Math.PI) / 3; c.beginPath(); c.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.stroke(); }
      const hx = x + Math.cos(spin) * ARM * t, hy = y + Math.sin(spin) * ARM * t;
      c.fillStyle = WOOD[3]; c.beginPath(); c.arc(hx, hy + 0.015 * t, 0.085 * t, 0, TAU); c.fill(); c.fillStyle = '#ff8f8f'; c.beginPath(); c.arc(hx, hy, 0.065 * t, 0, TAU); c.fill();
    }
    const keys = silver();
    for (let i = 0; i < keys; i++) { const [kx, ky] = keySpot(i); drawKey(c, kx * t, ky * t, 0.4 * t, 3); }
  }
  /** Whether a tray still has its lock: the rules open it when it is at the front and a key was found. */
  const locked = (l: number, i: number) => { const at = S.a[B.pos + l]!; return i > at || (i === at && !(S.a[B.open + l]! & 1)); };
  const woolOn = (wool: number, now: number) => (wool && (!(S.a[B.keys]! & (4 << wool)) || now < (loosened.get(wool) ?? 0)) ? wool : 0);
  /** The first tray under a wool that is seen, else the foot. */
  const woolSpot = (wool: number): [number, number] => {
    let best: [number, number] = [g.cx, g.foot];
    B.lanes.forEach((lane, l) => { const r = lane.findIndex((tr, j) => tr.wool === wool && j >= run.shown[l]!) - run.shown[l]!; if (r >= 0 && r < g.rows && g.trays + r * STEP < best[1]) best = [g.laneX(l), g.trays + r * STEP]; });
    return best;
  };
  const keySpot = (i: number): [number, number] => [g.cx - (g.pim.x - g.cx) + 0.2 + i * 0.3, g.pim.y - 0.02 + 0.14];

  function frame(now: number) {
    raf = 0;
    if (now < due - 2) { raf = requestAnimationFrame(frame); return; } // too soon after the last frame (a fast screen)
    due = now - due > 1000 / MAX_FPS ? now + 1000 / MAX_FPS : due + 1000 / MAX_FPS;
    if (stale) board(now); else last = now;
    if (pimCanvas && view && g) {
      pim!.crank(spin, run.moving);
      pim!.draw(pimCanvas, now, pixelRatio(), pointAt);
      const c = now - rewindT0 < REWIND_MS && pimCanvas.getContext('2d');
      if (c) pimTape.draw(c, Math.max(0, now - rewindT0) / REWIND_MS, pixelRatio(), false);
    }
    boardFrame(now);
    if (stale || pim?.lively(now)) next();
    else if ((pim || tip >= 0 || marks) && !calm()) idle = setTimeout(() => { if (tip >= 0 || marks) stale = true; next(); }, Math.max(0, now + 1000 / IDLE_FPS - performance.now()));
  }
  function board(now: number) {
    stale = false;
    if (!run) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (run.moving) spin += dt * 9;
    if (now - rewindT0 >= REWIND_MS) run.step(dt);
    passing = passing.filter((p) => now - p.t0 < p.ms);
    bits = bits.filter((p) => now - p.t0 < p.ms);
    coming = coming.filter((p) => now - p.t0 < p.ms);
    turning = turning.filter((p) => now - p.t0 < GATE_MS);
    if (shake && now - shake.t0 >= SHAKE_MS) shake = null;
    const most = Math.min(g.n, S.peak * 3);
    gauge = gauge < 0 || calm() || Math.abs(most - gauge) < 0.05 ? most : gauge + (most - gauge) * Math.min(1, dt * 7);
    draw(now);
    if (stars && gauge !== most) stale = true;
    if (now - rewindT0 < REWIND_MS || run.lively || passing.length || bits.length || coming.length || turning.length || shake || now - hissT0 < HISS_MS || now - petT0 < PET_MS) stale = true;
  }
  function next() { clearTimeout(idle); if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
  function wake() { if (!stale) last = performance.now(); stale = true; next(); }
  // while nobody looks, the marbles do not wait
  const awake = () => { if (document.hidden) run?.finish(); else { last = performance.now(); wake(); } };

  const pass = (ms: number, draw: Passing['draw'], { wait = 0, over: above = false } = {}) => passing.push({ t0: performance.now() + wait, ms, draw, over: above });
  function burst(x: number, y: number, w: number, h: number, fills: readonly string[], n: number, wait = 0) {
    for (let i = 0; i < n; i++) bits.push({ x: x + Math.random() * w, y: y + Math.random() * h, vx: (Math.random() - 0.5) * 4, vy: -Math.random() * 3.4, fill: fills[i % fills.length]!, t0: performance.now() + wait, ms: 380 + Math.random() * 280, r: 0.035 + Math.random() * 0.055 });
  }
  /** What of the covers is gone or was hit since `was`. */
  function uncover(was: View) {
    const same = (a: ViewCover) => view.covers.find((b) => a.kind === b.kind && a.x === b.x && a.y === b.y);
    for (const k of was.covers) {
      const now = same(k);
      if (now) { if (now.left !== k.left && k.kind !== 'p' && k.kind !== 'd' && k.kind !== 'r' && k.kind !== 'n') burst(k.x, k.y, k.w, k.h, k.kind === 'k' ? TONES[k.color]! : k.kind === 'c' ? WOOD : ['#eaf8ff', '#bfe3f7'], 7); continue; }
      const at = (f: (c: Ctx, q: number, t: number) => void) => (c: Ctx, q: number, t: number) => { c.globalAlpha = 1 - q * q; c.translate(k.x * t, k.y * t); f(c, q, t); drawCover(c, { ...k, left: k.kind === 'p' ? 0 : 1 }, t); };
      if (k.kind === 'r') { pass(260, (c, q, t) => { c.translate(k.x * t, k.y * t); c.globalAlpha = 1 - q * q; c.translate((k.w * t) / 2, (k.h * t) / 2); c.scale(1 + 0.1 * q, 1 + 0.1 * q); c.translate((-k.w * t) / 2, (-k.h * t) / 2); drawCover(c, { ...k, left: 1 }, t); }); burst(k.x + (k.dir === 1 ? k.w - 0.8 : 0.2), k.y + (k.dir === 2 ? k.h - 0.8 : 0.2), 0.6, 0.6, ['#f2694a', '#fff4e0', GOLD[1]], 12); }
      else if (k.kind === 'p') pass(420, at((c, q, t) => c.translate(0, -ease(q) * 0.9 * t)), { over: true });
      else if (k.kind === 'c' || k.kind === 'k') { burst(k.x, k.y, k.w, k.h, k.kind === 'c' ? WOOD : ['#ead2ac', '#cfa877', TONES[k.color]![1]], 12 * k.w * k.h); pass(200, at((c, q, t) => { c.translate((k.w * t) / 2, (k.h * t) / 2); c.scale(1 + 0.12 * q, 1 + 0.12 * q); c.translate((-k.w * t) / 2, (-k.h * t) / 2); })); }
      else if (k.kind === 'g') { burst(k.x, k.y, k.w, k.h, ['#ffffff', '#cfeeff', '#9ed2f0'], 16 * k.w * k.h); }
      else if (k.kind === 'l') pass(480, at((c, q, t) => c.translate(0, q * q * 1.3 * t)), { wait: 300, over: true });
      else if (k.kind === 'b') pass(420, at((c, q, t) => c.translate([0, 1, 0, -1][k.dir]! * ease(q) * 1.1 * t, [-1, 0, 1, 0][k.dir]! * ease(q) * 1.1 * t)), { over: true });
    }
  }
  /** The marbles did something. */
  function heard(h: Heard) {
    if (h.kind === 'full') {
      pim?.glad();
      burst(g.laneX(h.lane) - 0.3, g.trays - 0.45, 0.6, 0.2, [TONES[B.lanes[h.lane]![run.shown[h.lane]! - 1]!.color]![0], '#fff'], 5);
      // a plate counts what is seen to be full
      done = run.done();
      if (view.covers.some((k) => k.kind === 'p')) { const was = view; view = viewOf(B, S, done); uncover(was); }
    } else if (h.kind === 'crack') burst(g.laneX(h.lane) - 0.4, g.trays - 0.25, 0.8, 0.4, ['#ffffff', '#cfeeff', '#9ed2f0'], h.left ? 8 : 18);
    else if (h.kind === 'moons') { pim?.glad(); burst(g.drain.x - 0.3, g.drain.y - 0.3, 0.6, 0.6, ['#ffd85e', '#fff6c8', '#8b97cf'], 16); }
    else if (h.kind === 'over') pim?.startle();
    else if (h.kind === 'rest') { const all = waiting; waiting = []; for (const w of all) { clearTimeout(w.timer); w.f(); } }
    hear(h);
  }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  ro?.observe(stage);
  const offTheme = onThemeChange(() => { forget(); wake(); });
  document.addEventListener('visibilitychange', awake);
  const fonts = document.fonts, lettered = () => { forget(); wake(); }; // the numbers, once their font is there
  fonts?.addEventListener?.('loadingdone', lettered);

  const clear = () => { passing = []; bits = []; coming = []; turning = []; loosened = new Map(); shake = null; hissT0 = petT0 = -Infinity; for (const w of waiting) clearTimeout(w.timer); waiting = []; };
  function still(state: State) { S = state; view = viewOf(B, S); run.snap(S); done = run.done(); clear(); }

  return {
    load(b: Board, state: State) {
      gauge = -1;
      B = b; view = viewOf(B, state); g = geometryOf(view, fixed ?? 4); run = createRun(B, g, heard);
      still(state); tip = -1; rewindT0 = -1e9; resize(); wake();
    },
    /** A tap: from the state before to the one after it, with what it did. With reduced motion all is there at once. */
    show(state: State, ev?: Happened) {
      const was = view, before = S, now = performance.now();
      if (!ev || calm()) { still(state); if (ev) { hear({ kind: 'rest' }); } wake(); return; }
      S = state;
      view = viewOf(B, S, done);
      const pours = ev.opened.map((o, i) => ({ nine: nineOf({ ...B.boxes[o.box]!, color: o.color }), cell: o.cell, half: B.boxes[o.box]!.half < 0 ? undefined : B.boxes[o.box]!.half, n: o.sets * 3, way: pathOf(B, before, o.cell), wait: i * 0.12 }));
      ev.opened.forEach((o, i) => { // the empty box shrinks away; a key in it flies to where it is needed
        const box = { ...B.boxes[o.box]!, color: o.color }, big = bigOf(B, o.box), mx = big === 1 ? 1 : 0.5, my = big === 2 ? 1 : 0.5, x = o.cell % B.W, y = Math.floor(o.cell / B.W);
        if (ev.burst.includes(o.box)) burst(x, y, 1, 1, ['#6b6874', '#8d8a94', TONES[box.color]![1]], 18, i * 120);
        else pass(200, (c, q, t) => { c.globalAlpha = 1 - q; c.translate((x + mx) * t, (y + my) * t); c.scale(1 - 0.3 * q, 1 - 0.3 * q); c.translate(-mx * t, -my * t); drawBox(c, { ...box, big, swap: false, hidden: false, free: true, key: 0 }, t); });
        if (box.key) {
          const k = box.key >= 3 ? null : was.covers.find((v) => v.key === box.key), to: [number, number] = k ? [k.x + k.w / 2, k.y + k.h / 2] : box.key > 3 ? woolSpot(box.key - 3) : ev.unlocked.length ? [g.laneX(ev.unlocked[0]!), g.trays] : keySpot(silver() - 1);
          pass(380, (c, q, t) => { const e = q * q * (3 - 2 * q); drawCarried(c, (x + 0.7 + (to[0] - x - 0.7) * e) * t, (y + 0.66 + (to[1] - y - 0.66) * e - Math.sin(Math.PI * e) * 0.5) * t, (0.3 + 0.25 * Math.sin(Math.PI * e)) * t, box.key); }, { over: true });
          if (box.key > 3) { // the wool comes off as its ball gets there
            const wool = box.key - 3;
            loosened.set(wool, now + 380);
            B.lanes.forEach((lane, l) => lane.forEach((tr, j) => { const r = j - run.shown[l]!; if (tr.wool === wool && r >= 0 && r < g.rows) burst(g.laneX(l) - 0.34, g.trays + r * STEP - 0.25, 0.68, 0.45, WOOL[wool]!.slice(0, 3), 9, 380); }));
          }
        }
      });
      uncover(was);
      for (const gv of ev.given) coming.push({ cell: gv.cell, from: gv.from, t0: now + 60, ms: 260, arc: B.rows[Math.floor(gv.from / B.W)] && was.givers.find((k) => k.cell === gv.from)?.kind === 'chest' ? 0.8 : 0 });
      for (const i of ev.raised) for (const cell of B.covers[i]!.cells) coming.push({ cell, from: null, t0: now + 80, ms: 300, arc: 0 });
      const first = new Map(was.boxes.map((b) => [b.box, b]));
      for (const i of new Set(ev.rolled)) {
        const g0 = B.covers[i]!, own = (v: ViewCover) => v.kind === 'r' && v.x === g0.x && v.y === g0.y, at = view.covers.findIndex(own), old = was.covers.find(own);
        if (at >= 0 && old) turning.push({ cover: at, t0: now + 40, from: old.left, to: view.covers[at]!.left });
      }
      if (ev.walked.length) { const at = view.covers.findIndex((v) => v.kind === 'n'), from = was.covers.find((v) => v.kind === 'n'); if (at >= 0 && from) turning.push({ cover: at, t0: now + 60, from: from.left, to: from.left + ev.walked.length }); }
      // gates that turn, boxes that change their colour: the old one fades from the new one
      for (const i of new Set(ev.turned)) {
        const g0 = B.covers[i]!, own = (v: ViewCover) => v.kind === 'd' && v.x === g0.x && v.y === g0.y, at = view.covers.findIndex(own), old = was.covers.find(own);
        if (at >= 0 && old) turning.push({ cover: at, t0: now + 60, from: old.left, to: view.covers[at]!.left });
      }
      for (const i of ev.changed) {
        const w = first.get(i), b = view.boxes.find((v) => v.box === i);
        if (!w || !b || w.color === b.color || (b.hidden && w.hidden)) continue;
        const x = b.cell % B.W, y = Math.floor(b.cell / B.W);
        pass(360, (c, q, t) => { c.globalAlpha = 1 - q; c.translate(x * t, y * t); drawBox(c, { ...w, free: b.free, key: b.key }, t); });
        burst(x + 0.2, y + 0.2, 0.6, 0.5, [TONES[b.color]![0], TONES[b.color]![1]], 6);
      }
      // lids of the boxes that are free now
      for (const b of view.boxes) {
        const w = first.get(b.box);
        if (!b.free || b.geode || !w || w.free) continue;
        const x = b.cell % B.W, y = Math.floor(b.cell / B.W), side = (b.box % 2 ? 1 : -1) * 0.5, mx = b.big === 1 ? 1 : 0.5, my = b.big === 2 ? 1 : 0.5;
        pass(320, (c, q, t) => { c.globalAlpha = 1 - q; c.translate((x + mx + side * q) * t, (y + my - 0.05 - 0.7 * ease(q)) * t); c.rotate(side * q); c.scale(1 - 0.2 * q, 1 - 0.2 * q); c.translate(-mx * t, -(my - 0.05) * t); drawBox(c, { ...w, swap: false, arrow: -1, key: 0, under: [] }, t); }, { over: true });
      }
      const o = ev.opened[0];
      if (o) pim?.watch(middle(o.cell));
      run.pour(S, pours, ev);
      wake();
    },
    /** An undo or a restart: shows a state through the tape's rewind (`quiet`: without). */
    rewind(state: State, quiet = false) { still(state); if (!calm() && !quiet) rewindT0 = performance.now(); wake(); },
    /** Calls `f` once the marbles have come to rest, which they do faster and faster from now on. They are put there at once only when no frames come any more or the run got stuck: it cuts off what is still on its way. */
    settled(f: () => void) {
      if (!run || run.resting) { f(); return; }
      run.end();
      const w = { f, timer: setTimeout(look, 2000) };
      function look() {
        if (performance.now() - last < 1500 && run.ended < STUCK_S) { w.timer = setTimeout(look, 2000); return; }
        run.finish(); wake();
      }
      waiting.push(w);
    },
    refuse(cell: number) { if (cell >= 0) pim?.refused(middle(cell)); if (!calm() && cell >= 0) shake = { cell, t0: performance.now() }; wake(); },
    /** The cat hisses at a tap. */
    hiss() { const c = catCell(B, S); if (c < 0) return; pim?.refused(middle(c)); hissT0 = performance.now(); petT0 = -Infinity; wake(); },
    /** The cat is being stroked (called again while it goes on): it smiles, and hearts rise. */
    pet() {
      const c = catCell(B, S), now = performance.now();
      if (c < 0) return;
      petT0 = now; hissT0 = -Infinity;
      if (!calm() && now - heartT0 > 260) {
        heartT0 = now;
        const x = (c % B.W) + 0.25 + Math.random() * 0.5, y = Math.floor(c / B.W) + 0.15, side = Math.random() < 0.5 ? -1 : 1, size = 0.2 + Math.random() * 0.1;
        pass(HEART_MS, (ctx, q, t) => { ctx.globalAlpha = Math.min(1, 8 * q) * (1 - q * q); ctx.translate((x + side * 0.09 * Math.sin(q * 7)) * t, (y - 0.95 * ease(q)) * t); drawHeart(ctx, size * t); }, { over: true });
      }
      wake();
    },
    /** Where on the board a point of the window is, in cells, when it is over the cat; else null. */
    onCat(x: number, y: number): [number, number] | null {
      const c = run ? catCell(B, S) : -1;
      if (c < 0) return null;
      const r = canvas.getBoundingClientRect(), cx = (x - r.left) / tile + g.box.x, cy = (y - r.top) / tile + g.box.y;
      return Math.floor(cx) === c % B.W && Math.floor(cy) === Math.floor(c / B.W) ? [cx, cy] : null;
    },
    setTip(b: number) { tip = b; pim?.pointAt(b < 0 ? null : middle(cellOf(b))); wake(); },
    /** The most marbles for three and for two stars: shown on the belt, on a bar that gets shorter the fuller the belt was. */
    setStars(m: { three: number; two: number } | null) { stars = m; wake(); },
    /** Whether a point of the window is over the lanes with the trays. */
    onTrays(x: number, y: number): boolean {
      const r = canvas.getBoundingClientRect(), cx = (x - r.left) / tile + g.box.x, cy = (y - r.top) / tile + g.box.y;
      return !!run && cx >= g.laneX(0) - LANE / 2 && cx <= g.laneX(g.L - 1) + LANE / 2 && cy >= g.trays - 0.3 && cy <= g.foot + 0.4;
    },
    setMood(m: PimMood) { mood = m; pim?.setMood(m); stale = true; wake(); },
    cheer() { pim?.cheer(); wake(); },
    /** The help: what its step speaks of. */
    setMarks(m: Marks | null) { marks = m; wake(); },
    setCursor(b: number) { if (cursor !== b) { cursor = b; wake(); } },
    setOver(on: boolean) { if (over !== on) { over = on; wake(); } },
    /** The cell at a point of the window, or -1; a box that is nearly hit counts. */
    cellAt(x: number, y: number): number {
      const r = canvas.getBoundingClientRect(), cx = (x - r.left) / tile + g.box.x, cy = (y - r.top) / tile + g.box.y;
      const inside = cx >= 0 && cy >= 0 && cx < B.W && cy < B.H ? Math.floor(cy) * B.W + Math.floor(cx) : -1;
      const whole = inside < 0 ? undefined : view.boxes.find((b) => B.boxes[b.box]!.half === inside);
      if (whole) return whole.cell;
      if (inside >= 0 && S.a[B.cells + inside]) return inside;
      let best = -1, near = 0.3;
      for (const b of view.boxes) { const bx = b.cell % B.W, by = Math.floor(b.cell / B.W), d = Math.hypot(Math.max(0, bx - cx, cx - bx - 1), Math.max(0, by - cy, cy - by - 1)); if (d < near) { near = d; best = b.cell; } }
      return best;
    },
    /** Where a point of the grid is, in px from the stage's corner. */
    pointAt,
    /** Where a tray of a lane and the belt's middle are, in cells. */
    spots: () => ({ g, tray: (l: number, i = 0): [number, number] => [g.laneX(l), g.trays + i * STEP] }),
    /** Draws again: Pim wears something else, a holiday came or went, or the shapes on the colours went on or off. */
    dress() { forget(); wake(); },
    destroy() { clear(); ro?.disconnect(); offTheme(); document.removeEventListener('visibilitychange', awake); fonts?.removeEventListener?.('loadingdone', lettered); cancelAnimationFrame(raf); clearTimeout(idle); },
  };
}
export type Renderer = ReturnType<typeof createRenderer>;
