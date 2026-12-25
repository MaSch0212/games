// Escape's board on a canvas. The field lies in a layer of its own, and so do the blocks that rest: each is drawn again only
// when something on it changes. Frames run only while something moves, at most MAX_FPS a second, also on fast screens (phones
// grow warm else); a tip pulses at IDLE_FPS, and without one the canvas rests. Pim (pim.ts) has a canvas of his own over it:
// while he only breathes, his alone is drawn, IDLE_FPS times a second. Without him the holiday background keeps its own time.
import { boardFrame } from '../../shared/frames';
import { holiday } from '../../shared/holiday';
import { calm } from '../../shared/motion';
import { createTape, REWIND_MS } from '../../shared/tape';
import { onThemeChange, theme } from '../../shared/theme';
import { DX, DY } from '../core/board.js';
import type { Board, Happened, Move, State } from '../core/types';
import { BAND, behindWalls, boundsOf, drawBlock, drawExit, drawField, inFront, TONES, viewOf, WOOD, type View, type ViewBlock, type ViewExit } from './paint';
import { createPim, type PimMood } from './pim';

const MAX_TILE = 92, LEAVE_MS = 380, RETURN_MS = 200, STEP_MS = 55, FLASH_MS = 420, SLAT_MS = 240, TURN_MS = 420, SHAKE_MS = 320, OPEN_MS = 260, PULSE_MS = 1400, IDLE_FPS = 24, MAX_FPS = 60;
/** Room above and below the board for Pim's head and hat, cells. */
const HEADROOM = 0.6;
const pixelRatio = () => Math.min(2, window.devicePixelRatio || 1);
const ease = (q: number) => 1 - (1 - q) ** 3;

type Moving = { b: number; path: [number, number][]; t0: number; ms: number };
/** `back`: the block with this number comes in again (an undo). */
type Leaving = { block: ViewBlock; exit: number; dir: number; t0: number; ms: number; from: [number, number]; home: [number, number]; peeled: boolean; back?: number };
/** A crate that falls apart. */
type Opening = { block: ViewBlock; t0: number };
type Bit = { x: number; y: number; vx: number; vy: number; tone: readonly string[]; t0: number; ms: number; r: number };

/** `max`: the largest a cell gets, px; `pim`: the canvas for Pim (none: he is not there); `festive`: the board shows the holiday. */
export function createRenderer(canvas: HTMLCanvasElement, stage: HTMLElement, { max = MAX_TILE, pim: pimCanvas, festive = false }: { max?: number; pim?: HTMLCanvasElement; festive?: boolean } = {}) {
  const ctx = canvas.getContext('2d'), pim = pimCanvas && createPim();
  let B: Board, S: State, view: View, tile = 40, box = { x: 0, y: 0, w: 1, h: 1 }, layer: HTMLCanvasElement | null = null, raf = 0, due = 0, idle: ReturnType<typeof setTimeout> | undefined, stale = true;
  /** the blocks that rest, and what the layer was drawn for */
  let resting: { pic: HTMLCanvasElement; view: View; key: string } | null = null;
  let held: { b: number; at: () => [number, number]; exits: () => number[] } | null = null, shown: [number, number] | null = null;
  let moving: Moving | null = null, leaving: Leaving[] = [], flashes: { b: number; t0: number }[] = [], shake: { b: number; t0: number } | null = null, bits: Bit[] = [], opening: Opening[] = [];
  let slats: { was: boolean[]; t0: number } | null = null;
  /** changing gates that take their next colour, as they were */
  let turning: { was: ViewExit[]; t0: number } | null = null;
  let tip: Move | null = null, cursor = -1, over = false, rewindT0 = -1e9;
  const tape = createTape(), pimTape = createTape();

  const home = (b: number): [number, number] => [S.pos[b]! % B.W, Math.floor(S.pos[b]! / B.W)];

  /** The middle of a block in cells, where it is drawn: in hand, or in its place. */
  const spotOf = (i: number): [number, number] => { const [x, y] = middle(view.blocks[i]!), [hx, hy] = home(i), [ax, ay] = held?.b === i ? held.at() : [hx, hy]; return [x / tile + ax - hx, y / tile + ay - hy]; };
  const pointAt = (x: number, y: number): [number, number] => [canvas.offsetLeft + (x - box.x) * tile, canvas.offsetTop + (y - box.y) * tile];
  /** Pim points at the tip's block, while no block is in hand. */
  const pimTip = () => pim?.pointAt(tip && !held && view.blocks[tip[0]] ? spotOf(tip[0]) : null);

  function resize(fresh = false) {
    if (!B) return;
    box = boundsOf(B);
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    tile = Math.max(12, Math.min(max, Math.floor(Math.min((w - 8) / box.w, (h - 8) / (box.h + (pim ? HEADROOM : 0))))));
    const dpr = pixelRatio(), cw = Math.ceil(box.w * tile), ch = Math.ceil(box.h * tile);
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`;
    stage.style.setProperty('--board', `${cw}px`);
    layer = resting = null;
    pim?.place(view, tile, fresh);
    pimTip();
    draw();
    wake();
  }

  /** The field and the gates as they rest. */
  function base(): HTMLCanvasElement {
    if (layer) return layer;
    layer = document.createElement('canvas');
    layer.width = canvas.width; layer.height = canvas.height;
    const g = layer.getContext('2d')!;
    place(g);
    drawField(g, view, tile, festive ? holiday() : null);
    return layer;
  }
  /** The blocks but those in `apart` (they move, or change from frame to frame), in one picture. */
  function rest(apart: Set<number | undefined>): HTMLCanvasElement {
    const key = [...apart].sort().join();
    if (resting?.view === view && resting.key === key) return resting.pic;
    const pic = resting?.pic ?? document.createElement('canvas'), g = pic.getContext('2d')!;
    pic.width = canvas.width; pic.height = canvas.height; // (empties it too)
    place(g);
    behindWalls(g, view, tile);
    view.blocks.forEach((b, i) => { if (b && !apart.has(i)) drawBlock(g, b, B.W, tile); });
    resting = { pic, view, key };
    return pic;
  }
  const place = (g: CanvasRenderingContext2D) => { const dpr = pixelRatio(); g.setTransform(dpr, 0, 0, dpr, -box.x * tile * dpr, -box.y * tile * dpr); };

  function draw(now = performance.now()) {
    if (!ctx || !view) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base(), 0, 0);
    place(ctx);
    const still = calm(), pulse = still ? 0.6 : 0.5 + 0.5 * Math.sin((now / PULSE_MS) * 2 * Math.PI);
    // the block that leaves goes under its gate
    for (const l of leaving) {
      const at = Math.min(1, (now - l.t0) / l.ms), q = l.back === undefined ? at : 1 - at, e = view.exits[l.exit]!, across = e.dir % 2 === 0, c0 = e.cells[0]!, size = across ? Math.max(...l.block.cells.map((c) => Math.floor(c / B.W))) - Math.min(...l.block.cells.map((c) => Math.floor(c / B.W))) + 1 : Math.max(...l.block.cells.map((c) => c % B.W)) - Math.min(...l.block.cells.map((c) => c % B.W)) + 1;
      const way = q * q * (size + 0.6);
      ctx.save();
      // nothing of it is seen beyond the gate
      const ex = c0 % B.W, ey = Math.floor(c0 / B.W), big = 99;
      ctx.beginPath();
      if (l.dir === 0) ctx.rect(-big * tile, (ey + 0.6) * tile, 2 * big * tile, big * tile); else if (l.dir === 2) ctx.rect(-big * tile, (ey + 0.4 - big) * tile, 2 * big * tile, big * tile);
      else if (l.dir === 1) ctx.rect((ex + 0.4 - big) * tile, -big * tile, big * tile, 2 * big * tile); else ctx.rect((ex + 0.6) * tile, -big * tile, big * tile, 2 * big * tile);
      ctx.clip();
      const back = 1 - ease(Math.min(1, q * 3));
      ctx.translate(((l.from[0] - l.home[0]) * back + DX[l.dir]! * way) * tile, ((l.from[1] - l.home[1]) * back + DY[l.dir]! * way) * tile);
      if (l.peeled) ctx.globalAlpha = 1 - q * 0.6;
      drawBlock(ctx, l.block, B.W, tile);
      ctx.restore();
    }
    const takes = new Set(held?.exits() ?? []);
    const gates = (front: boolean) => view.exits.forEach((e, i) => {
      if (inFront(e) !== front) return;
      let shut = e.open ? 0 : 1;
      if (slats && slats.was[i] !== e.open) { const q = Math.min(1, (now - slats.t0) / SLAT_MS); shut = e.open ? 1 - q : q; }
      const lit = !held && tip?.[2] !== undefined && tipExit() === i ? 0.4 + 0.6 * pulse : takes.has(i) ? 1 : leaving.some((l) => l.exit === i) ? 1 : 0;
      const turn = turning && turning.was[i]!.color !== e.color ? Math.max(0, Math.min(1, (now - turning.t0) / TURN_MS)) : 1;
      // the band spreads over the gate, then the colour before comes in as the new band
      if (turn < 0.65) drawExit(ctx!, view, { ...e, color: turning!.was[i]!.color, other: turning!.was[i]!.other }, tile, lit, shut, BAND + (0.5 - BAND) * ease(turn / 0.65));
      else drawExit(ctx!, view, e, tile, lit, shut, turn < 1 ? BAND * ease((turn - 0.65) / 0.35) : BAND);
    });
    gates(false);
    for (const o of opening) {
      const q = Math.min(1, (now - o.t0) / OPEN_MS), [cx, cy] = middle(o.block), k = 1 + 0.12 * q;
      ctx.save(); ctx.globalAlpha = 1 - q; ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy); drawBlock(ctx, o.block, B.W, tile, { shadow: false }); ctx.restore();
    }
    const returning = leaving.map((l) => l.back), apart = new Set([shake?.b, ...flashes.map((f) => f.b), tip?.[0], cursor, ...returning, moving?.b, held?.b].filter((i) => i !== undefined && i >= 0));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(rest(apart), 0, 0);
    place(ctx);
    ctx.save();
    behindWalls(ctx, view, tile);
    // the one that moves over the others, the one in hand over all
    for (const i of [...[...apart].filter((k) => k !== moving?.b && k !== held?.b), moving?.b, held?.b === moving?.b ? undefined : held?.b]) {
      if (i === undefined || returning.includes(i)) continue;
      const b = view.blocks[i];
      if (!b) continue;
      const [hx, hy] = home(i);
      let [x, y] = [hx, hy], lift = 0;
      if (held?.b === i) { [x, y] = shown ?? held.at(); lift = 1; }
      else if (moving?.b === i) [x, y] = along(moving, now);
      ctx.save();
      ctx.translate((x - hx) * tile, (y - hy) * tile);
      if (shake?.b === i) { const q = (now - shake.t0) / SHAKE_MS; if (q < 1) ctx.translate(Math.sin(q * 18) * (1 - q) * 0.09 * tile, 0); }
      const f = flashes.find((k) => k.b === i);
      if (f) { const q = Math.min(1, (now - f.t0) / FLASH_MS), [cx, cy] = middle(b), k = 1 + 0.1 * Math.sin(q * Math.PI); ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy); }
      const ring = !held && tip?.[0] === i ? `rgba(255,224,122,${0.45 + 0.55 * pulse})` : cursor === i ? (theme() === 'dark' ? '#ffffff' : '#1b2130') : '';
      drawBlock(ctx, b, B.W, tile, { lift, ring });
      ctx.restore();
    }
    ctx.restore();
    gates(true); // over the blocks, also one that is pushed into it
    if (tip && !held) drawTip(pulse); // out of the way while a block is held
    for (const p of bits) {
      const s = (now - p.t0) / 1000, q = (now - p.t0) / p.ms;
      if (q >= 1) continue;
      ctx.globalAlpha = 1 - q; ctx.fillStyle = p.tone[q < 0.4 ? 0 : 1]!;
      ctx.beginPath(); ctx.arc(p.x + p.vx * s, p.y + p.vy * s + 260 * s * s, p.r * (1 - q * 0.5), 0, 2 * Math.PI); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (over) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = theme() === 'dark' ? 'rgba(20,23,31,.5)' : 'rgba(238,241,247,.5)'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.globalCompositeOperation = 'source-over'; }
    if (now - rewindT0 < REWIND_MS) tape.draw(ctx, Math.max(0, now - rewindT0) / REWIND_MS, pixelRatio());
  }
  const middle = (b: ViewBlock) => [(b.cells.reduce((a, c) => a + (c % B.W), 0) / b.cells.length + 0.5) * tile, (b.cells.reduce((a, c) => a + Math.floor(c / B.W), 0) / b.cells.length + 0.5) * tile] as const;
  const along = (m: Moving, now: number): [number, number] => {
    const q = Math.max(0, Math.min(1, (now - m.t0) / m.ms)) * (m.path.length - 1), i = Math.min(m.path.length - 2, Math.floor(q)), k = q - i, [ax, ay] = m.path[i]!, [bx, by] = m.path[i + 1]!;
    return [ax + (bx - ax) * k, ay + (by - ay) * k];
  };
  const tipExit = () => { const [b, p, d] = tip!; return B.shapes[B.blocks[b]!.shape]!.lanes[p]?.find((l) => l.dir === d)?.exit ?? -1; };

  /** Where the tip's block goes: its outline there, or an arrow to the gate. */
  function drawTip(pulse: number) {
    const [b, p, d] = tip!, block = view.blocks[b];
    if (!block || !ctx) return;
    const cells = B.blocks[b]!.cells.map((o) => p + o), [mx, my] = middle(block), [tx, ty] = middle({ ...block, cells });
    if (p !== S.pos[b]) { ctx.save(); ctx.globalAlpha = 0.35 + 0.25 * pulse; drawBlock(ctx, { ...block, cells }, B.W, tile, { shadow: false }); ctx.restore(); }
    const ex = d === undefined ? tx : tx + DX[d]! * tile * 0.95, ey = d === undefined ? ty : ty + DY[d]! * tile * 0.95;
    if (Math.hypot(ex - mx, ey - my) < tile * 0.4) return;
    const a = Math.atan2(ey - my, ex - mx), s = 0.2 * tile;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [style, w] of [['#5a3500', 0.16], ['#ffe07a', 0.09]] as const) {
      ctx.strokeStyle = style; ctx.lineWidth = w * tile;
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(ex, ey);
      ctx.moveTo(ex - Math.cos(a - 0.6) * s, ey - Math.sin(a - 0.6) * s); ctx.lineTo(ex, ey); ctx.lineTo(ex - Math.cos(a + 0.6) * s, ey - Math.sin(a + 0.6) * s); ctx.stroke();
    }
    ctx.restore();
  }

  function frame(now: number) {
    raf = 0;
    // too soon after the last frame (a fast screen): wait for the next one; the cadence is kept, so a 90 Hz screen draws
    // two frames out of three
    if (now < due - 2) { raf = requestAnimationFrame(frame); return; }
    due = now - due > 1000 / MAX_FPS ? now + 1000 / MAX_FPS : due + 1000 / MAX_FPS;
    if (stale) board(now);
    if (pimCanvas && view) {
      pim!.draw(pimCanvas, now, pixelRatio(), pointAt);
      const g = now - rewindT0 < REWIND_MS && pimCanvas.getContext('2d');
      if (g) pimTape.draw(g, Math.max(0, now - rewindT0) / REWIND_MS, pixelRatio(), false);
    }
    boardFrame(now);
    if (stale || pim?.lively(now)) next();
    else if ((pim || pulsing()) && !calm()) idle = setTimeout(() => { if (pulsing()) stale = true; next(); }, Math.max(0, now + 1000 / IDLE_FPS - performance.now()));
  }
  /** A tip glows up and down, while no block is in hand. */
  const pulsing = () => !!tip && !held;
  function board(now: number) {
    stale = false;
    if (held) { // a little behind the finger, so steps from cell to cell glide
      const [x, y] = held.at();
      shown = shown && !calm() ? [shown[0] + (x - shown[0]) * 0.45, shown[1] + (y - shown[1]) * 0.45] : [x, y];
      if (Math.hypot(x - shown[0], y - shown[1]) < 0.01) shown = [x, y];
    }
    if (moving && now - moving.t0 >= moving.ms) moving = null;
    leaving = leaving.filter((l) => now - l.t0 < l.ms);
    flashes = flashes.filter((f) => now - f.t0 < FLASH_MS);
    bits = bits.filter((p) => now - p.t0 < p.ms);
    opening = opening.filter((o) => now - o.t0 < OPEN_MS);
    if (shake && now - shake.t0 >= SHAKE_MS) shake = null;
    if (slats && now - slats.t0 >= SLAT_MS) slats = null;
    if (turning && now - turning.t0 >= TURN_MS) turning = null;
    draw(now);
    const at = held?.at();
    if (now - rewindT0 < REWIND_MS || moving || leaving.length || flashes.length || bits.length || opening.length || shake || slats || turning || (at && shown && (at[0] !== shown[0] || at[1] !== shown[1]))) stale = true;
  }
  function next() { clearTimeout(idle); if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
  function wake() { stale = true; next(); }
  const awake = () => { if (!document.hidden) wake(); };

  /** Gates that changed their colour take it from `t0` on: after the block that leaves is through. */
  function turned(before: View, t0: number) { turning = view.exits.some((e, i) => e.color !== before.exits[i]!.color) ? { was: before.exits, t0 } : null; }
  /** What of a block changed that is worth a jump (thawed, unlocked, painted, peeled), and the crates that open. */
  function changed(before: View) {
    const now = performance.now();
    view.blocks.forEach((b, i) => { const a = before.blocks[i]; if (a && b && ((a.ice && !b.ice) || (a.lock && !b.lock) || a.color !== b.color)) flashes.push({ b: i, t0: now }); if (a?.crate && !b) crumble(a); });
  }
  function crumble(b: ViewBlock) {
    const now = performance.now();
    opening.push({ block: b, t0: now });
    for (const c of b.cells) for (let k = 0; k < 7; k++) bits.push({ x: ((c % B.W) + Math.random()) * tile, y: (Math.floor(c / B.W) + Math.random()) * tile, vx: (Math.random() - 0.5) * 3 * tile, vy: (Math.random() - 0.8) * 2.4 * tile, tone: WOOD, t0: now, ms: 380 + Math.random() * 260, r: (0.05 + Math.random() * 0.06) * tile });
  }
  function burst(b: ViewBlock, exit: number) {
    const e = view.exits[exit]!, now = performance.now();
    for (const c of e.cells) for (let k = 0; k < 5; k++) {
      const x = ((c % B.W) + 0.2 + Math.random() * 0.6 - DX[e.dir]! * 0.5) * tile, y = (Math.floor(c / B.W) + 0.2 + Math.random() * 0.6 - DY[e.dir]! * 0.5) * tile;
      bits.push({ x, y, vx: (-DX[e.dir]! + (Math.random() - 0.5) * 1.6) * 2.4 * tile, vy: (-DY[e.dir]! + (Math.random() - 0.5) * 1.6) * 2.4 * tile - 40, tone: TONES[b.color]!, t0: now + 60, ms: 380 + Math.random() * 260, r: (0.04 + Math.random() * 0.05) * tile });
    }
  }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  ro?.observe(stage);
  const offTheme = onThemeChange(() => { layer = resting = null; wake(); });
  document.addEventListener('visibilitychange', awake);
  const fonts = document.fonts, lettered = () => { resting = null; wake(); }; // the numbers on blocks, once their font is there
  fonts?.addEventListener?.('loadingdone', lettered);

  return {
    load(board: Board, state: State) { B = board; S = state; view = viewOf(B, S); moving = null; turning = null; leaving = []; flashes = []; bits = []; opening = []; held = null; shown = null; tip = null; rewindT0 = -1e9; pim?.drop(false); resize(true); wake(); },
    /**
     * Shows a state. After a move (`move`, with what it did): the block goes there, from where it is held or along `path`,
     * and out through its gate.
     */
    show(state: State, move?: Move, ev?: Happened, path?: number[]) {
      const before = view, from: [number, number] | null = move && held?.b === move[0] ? shown ?? held.at() : null, now = performance.now(), quick = calm();
      const was = before.exits.map((e) => e.open), block = move && before.blocks[move[0]];
      held = null; shown = null;
      S = state; view = viewOf(B, S);
      if (move && block && !quick) {
        const [b, p, dir] = move, to: [number, number] = [p % B.W, Math.floor(p / B.W)], way = from ? [from, to] : (path ?? []).map((c): [number, number] => [c % B.W, Math.floor(c / B.W)]);
        if (dir !== undefined && ev?.exit !== undefined) {
          const cells = B.blocks[b]!.cells.map((o) => p + o);
          leaving.push({ block: { ...block, cells }, exit: ev.exit, dir, t0: now, ms: LEAVE_MS, from: from ?? to, home: to, peeled: !!ev.peeled });
          burst(block, ev.exit);
        } else if (way.length > 1) moving = { b, path: way, t0: now, ms: from ? 90 : Math.min(420, STEP_MS * (way.length - 1) + 40) };
      } else moving = null;
      if (ev?.exit !== undefined) pim?.pull(view.exits[ev.exit]!, B.W); else pim?.drop(!!move);
      if (move && view.blocks.some((b, i) => b?.hot && !before.blocks[i]?.hot)) pim?.startle();
      if (!quick) { changed(before); if (view.exits.some((e, i) => e.open !== was[i])) slats = { was, t0: now }; turned(before, now + (leaving.length ? LEAVE_MS * 0.7 : 0)); }
      wake();
    },
    /**
     * An undo: shows a state through the tape's rewind. With the move taken back, and the `path` it went, its block goes
     * back the same way: in through its gate first, if it had left.
     */
    rewind(state: State, move?: Move, path: number[] = []) {
      const before = view, was = view.exits.map((e) => e.open), now = performance.now();
      held = null; shown = null; moving = null; shake = null; slats = null; turning = null; leaving = []; flashes = []; bits = []; opening = [];
      S = state; view = viewOf(B, S);
      pim?.drop(false);
      if (!calm()) {
        rewindT0 = now;
        turned(before, now);
        if (view.exits.some((e, i) => e.open !== was[i])) slats = { was, t0: now };
        const block = move && view.blocks[move[0]];
        if (block) {
          const [b, p, dir] = move, exit = B.shapes[B.blocks[b]!.shape]!.lanes[p]?.find((l) => l.dir === dir)?.exit, at: [number, number] = [p % B.W, Math.floor(p / B.W)];
          if (dir !== undefined && exit !== undefined) leaving.push({ block: { ...block, cells: B.blocks[b]!.cells.map((o) => p + o) }, exit, dir, t0: now, ms: RETURN_MS, from: at, home: at, peeled: false, back: b });
          if (path.length > 1) moving = { b, path: path.map((c): [number, number] => [c % B.W, Math.floor(c / B.W)]).reverse(), t0: now + (leaving.length ? RETURN_MS : 0), ms: Math.min(REWIND_MS - RETURN_MS, STEP_MS * (path.length - 1) + 40) };
        }
      }
      wake();
    },
    hold(h: typeof held) {
      held = h; shown = null;
      if (h) { leaving = leaving.filter((l) => l.back !== h.b); if (moving?.b === h.b) moving = null; } // taken while it still goes back
      if (h && pim) {
        const { color } = view.blocks[h.b]!, fits = new Set(B.shapes[B.blocks[h.b]!.shape]!.lanes.flatMap((l) => l?.map((k) => k.exit) ?? []));
        pim.take(spotOf(h.b), view.exits.filter((e, i) => e.open && e.color === color && fits.has(i)), B.W);
      }
      wake();
    },
    /** The held block has moved. */
    moved() { if (held) { const out = held.exits()[0]; pim?.follow(spotOf(held.b), out === undefined ? null : view.exits[out]!, B.W); } wake(); },
    letGo() { if (held) { const b = held.b, at = shown ?? held.at(); held = null; shown = null; if (!calm()) moving = { b, path: [at, home(b)], t0: performance.now(), ms: 120 }; pim?.drop(false); pimTip(); wake(); } },
    refuse(b: number) { pim?.refused(spotOf(b)); if (!calm()) shake = { b, t0: performance.now() }; wake(); },
    setTip(t: Move | null) { tip = t; pimTip(); wake(); },
    setMood(m: PimMood) { pim?.setMood(m); wake(); },
    setCursor(b: number) { if (cursor !== b) { cursor = b; wake(); } },
    setOver(on: boolean) { if (over !== on) { over = on; wake(); } },
    /** Where a point of the window is, in cells from the grid's corner. */
    cellAt(x: number, y: number): [number, number] { const r = canvas.getBoundingClientRect(); return [(x - r.left) / tile + box.x, (y - r.top) / tile + box.y]; },
    /** Where a point of the grid is, in px from the stage's corner. */
    pointAt,
    /** The block at a point of the window, or the nearest one within a third of a cell; -1: none. */
    blockAt(x: number, y: number): number {
      const [cx, cy] = this.cellAt(x, y);
      let best = -1, near = 0.34;
      view.blocks.forEach((b, i) => b?.cells.forEach((c) => { const dx = Math.max(0, (c % B.W) - cx, cx - (c % B.W) - 1), dy = Math.max(0, Math.floor(c / B.W) - cy, cy - Math.floor(c / B.W) - 1), d = Math.hypot(dx, dy); if (d < near) { near = d; best = i; } }));
      return best;
    },
    /** Draws again: Pim wears something else, a holiday came or went, or the shapes on the colours went on or off. */
    dress() { layer = resting = null; wake(); },
    destroy() { ro?.disconnect(); offTheme(); document.removeEventListener('visibilitychange', awake); fonts?.removeEventListener?.('loadingdone', lettered); cancelAnimationFrame(raf); clearTimeout(idle); },
  };
}
export type Renderer = ReturnType<typeof createRenderer>;
