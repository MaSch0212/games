// The animated board. A move of the drawing, animation and confetti code of the former crates.js.
import { stats } from './stats';
import { onThemeChange } from '../../shared/theme';
import { boardFrame } from '../../shared/frames';
import { K, pressedPlates, doorOpen, keysHeld, pullsHeld, DIRS, DIR_LIST } from '../core/engine.js';
import { use, setClock, pixelRatio, W_UP, W_DOWN, W_LEFT, W_RIGHT, drawWall, drawFloor, drawWallShadow, drawIce, drawGate, drawGateFlippers, drawHole, drawFilled, drawCrumble, drawCrumbleFalling, drawStuck, idColor, boxColor, drawPlate, drawLatch, drawDoor, drawTele, drawFence, drawSticky, drawPaint, drawKey, drawLock, drawKeysHeld, drawMagnet, drawPullsHeld, drawExit, drawBelt, drawDeflect, drawBoxTele, drawEmitter, drawBeam, drawTarget, drawBox, drawPlayer, drawTip, DOOR_LIFT, drawFloorDeco, drawWallDrift, drawWallSnow, deco, outfit } from './paint.js';
import { drawBurstPiece, hiddenEgg } from './holiday-paint.js';

const REDUCED = !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
const MOVE_MS = REDUCED ? 0 : 110;
// When nothing moves, the board only idles (the player breathes and blinks, targets pulse, belts flow): it is drawn
// IDLE_FPS times a second instead of at the display's rate. Phones grow warm when the whole board is drawn 60 to 120
// times a second for nothing.
const IDLE_FPS = 24;
// Moves and other real animations: at most MAX_FPS, also on 90 to 144 Hz screens.
const MAX_FPS = 60;
let clock = null; // a fixed time while bench() runs
const now = () => clock ?? performance.now();
const ease = (p) => 1 - Math.pow(1 - p, 3);
const easeBack = (p) => { const c = 1.7; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, p) => a + (b - a) * p;
const ROT_OF = [-Math.PI / 2, Math.PI / 2, Math.PI, 0]; // engine direction index -> angle
const VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const SWAY_MS = 900, HORN_MS = 800, EGG_MS = 700;

export const reducedMotion = REDUCED;

/** How much of an outer wall is left out where it holds nothing, in tiles: the room gets the space. */
const CROP = 0.43;
/** The sides of a level whose outermost row or column is nothing but wall: no part of the room, no laser emitter. */
export function cropOf(L, inside) {
  const plain = (n, cell) => { for (let i = 0; i < n; i++) { const k = cell(i); if (inside.has(k) || L.emit[k] >= 0) return 0; } return CROP; };
  return {
    left: plain(L.h, (y) => y * L.w), right: plain(L.h, (y) => y * L.w + L.w - 1),
    top: plain(L.w, (x) => x), bottom: plain(L.w, (x) => (L.h - 1) * L.w + x),
  };
}

/**
 * Draws a level on `canvas`, sized to fit `stage`. Does nothing visible without a 2D context. `opts.crop`: outer walls that hold nothing are cropped, and the room
 * fills the stage (its shadow runs over the edge). `opts.onFrame(ms)` is
 * called after every frame drawn: the page times its own small animations by the board's frames, so that the screen
 * is not updated more often than the board is.
 */
export function createRenderer(canvas, stage, opts = {}) {
  const ctx = canvas.getContext('2d');
  let L = null, S = null, tile = 32, pad = 10, inside = new Set(), won = false, stuck = false;
  let ox = 10, oy = 10; // where the level's first cell starts on the canvas
  let box = [0, 0, 0, 0, 0]; // what is shown of the level: x, y, width, height, and the radius of its corners (cropped)
  let walls = [];   // [k, neighbour bits] of the walls that border the room (others are not drawn)
  let bg = null;    // the floor and walls, drawn once per size
  let anim = null;  // { t0, dur, total, path, pEnd, tele, box, push }
  let pop = null;   // { t0, k }
  let bump = null;  // { t0, dir }: walked into something
  let zap = null;   // { t0, dir, cell, bp, it }: a move refused because a laser beam would hit the player there
  let wonT0 = 0, stuckT0 = 0, introT0 = 0, introMs = 0, particles = [], confetti = [], raf = 0;
  let face = [0, 1], look = [0, 0.2], blinkAt = 0;
  let idleTimer = 0; // the next idle frame
  let due = 0;       // when the next frame may be drawn (MAX_FPS)
  let halo = null;  // while stuck: a canvas under the board with the red glow round the room
  let tip = null;   // from findTip (core/hint.js), drawn until cleared
  let fx = null;    // a canvas over the whole window for the confetti, there while it flies
  let reacts = new Map(); // cell -> { t0, kind, dur }: a tile reacting to something (a deflector twanging, a door swinging)
  let hits = [];    // { t0, kind, dur, dx, dy }: what happens to the player on the way (bounces, hops, pickups)
  let swings = new Map(); // one-way gate cell * 2 (+ 1 for its way out) -> { t0, kind, hold }: its flippers moving (see swingAt)
  let nb = null;    // per cell: which neighbours are of the same kind (ice, fences), for joined drawing
  let belts = null; // per belt cell: { from, back, front, merges }
  let fillCol = new Map(); // filled hole -> the colour of the box in it
  let history = []; // the events of the moves shown, for animating an undo backwards
  let rewindT0 = -1e9, vhs = null;
  let swayT0 = -1e9, swayDir = [0, 0], hornT0 = -1e9; // an outfit swinging after a move; the party horn after a push
  let egg = -1, eggFoundT0 = -1; // the hidden Easter egg's cell (-1: none) and when it was found
  const REWIND_MS = 420;
  const cellX = (k) => (k % L.w) * tile;
  const cellY = (k) => ((k / L.w) | 0) * tile;
  const isWall = (x, y) => x >= 0 && y >= 0 && x < L.w && y < L.h && L.kind[y * L.w + x] === K.WALL;

function computeInside() {
  const seeds = [S.p, ...S.bp];
  for (let i = 0; i < L.n; i++) if (L.kind[i] === K.TELE || L.kind[i] === K.BTELE) seeds.push(i);
  const set = new Set(seeds);
  const stack = [...seeds];
  while (stack.length) {
    const k = stack.pop();
    const x = k % L.w, y = (k / L.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= L.w || ny >= L.h) continue;
      const nk = ny * L.w + nx;
      if (!set.has(nk) && L.kind[nk] !== K.WALL) { set.add(nk); stack.push(nk); }
    }
  }
  return set;
}

// The walls next to the room (diagonals included), with which of their sides are wall too.
function computeWalls() {
  const out = [];
  for (let k = 0; k < L.n; k++) {
    if (L.kind[k] !== K.WALL) continue;
    const x = k % L.w, y = (k / L.w) | 0;
    let near = false;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < L.w && ny < L.h && inside.has(ny * L.w + nx)) { near = true; break; }
    }
    if (!near && L.emit[k] < 0) continue;
    out.push(k);
  }
  // a wall's edge is open (rim light, front face) wherever its neighbour is not a drawn wall, even if the level has
  // a wall there that is too far from the room to be drawn
  const drawn = new Set(out);
  const has = (x, y) => x >= 0 && y >= 0 && x < L.w && y < L.h && drawn.has(y * L.w + x);
  return out.map((k) => {
    const x = k % L.w, y = (k / L.w) | 0;
    return [k, (has(x, y - 1) ? W_UP : 0) | (has(x, y + 1) ? W_DOWN : 0) | (has(x - 1, y) ? W_LEFT : 0) | (has(x + 1, y) ? W_RIGHT : 0)];
  });
}

// Which tiles join up with their neighbours: ice into one sheet, fences into one run (walls count for fences), and belts
// into lines with curves where they turn.
function computeJoins() {
  nb = new Uint8Array(L.n);
  belts = new Map();
  const at = (x, y) => (x >= 0 && y >= 0 && x < L.w && y < L.h ? y * L.w + x : -1);
  for (let k = 0; k < L.n; k++) {
    const kd = L.kind[k];
    if (kd !== K.ICE && kd !== K.FENCE && kd !== K.BELT) continue;
    const x = k % L.w, y = (k / L.w) | 0;
    const same = (c) => c >= 0 && L.kind[c] === kd;
    nb[k] = (same(at(x, y - 1)) ? W_UP : 0) | (same(at(x, y + 1)) ? W_DOWN : 0) | (same(at(x - 1, y)) ? W_LEFT : 0) | (same(at(x + 1, y)) ? W_RIGHT : 0);
    if (kd !== K.BELT) continue;
    const d = L.aux[k];
    const feeds = []; // the directions of the belts next to this one that run into it
    for (let di = 0; di < 4; di++) {
      const [dx, dy] = DIRS[DIR_LIST[di]];
      const c = at(x - dx, y - dy);
      if (c >= 0 && L.kind[c] === K.BELT && L.aux[c] === di && di !== (d ^ 1)) feeds.push(di);
    }
    const side = (di) => Math.round(Math.sin(ROT_OF[di] - ROT_OF[d])) * -1; // -1: comes in from the left of the way it runs
    const sides = feeds.filter((di) => di !== d);
    // fed from behind: straight, side feeds merge in; fed from one side only: a curve; from both sides: a T
    const from = L.beltFrom[k]; // as the engine has it: a curve's back is where the player cannot step off
    const merges = from === d || from < 0 ? sides.map(side) : [];
    const [dx, dy] = DIRS[DIR_LIST[d]];
    const next = at(x + dx, y + dy);
    belts.set(k, { from, merges, back: from < 0, front: !(next >= 0 && L.kind[next] === K.BELT && L.aux[next] !== (d ^ 1)) });
  }
}

// The parts of the board that never change: floor, wall shadows and walls, with a soft shadow under the whole room.
function paintBackground() {
  bg = null;
  if (!ctx) return;
  const dpr = pixelRatio();
  const c = document.createElement('canvas');
  c.width = canvas.width; c.height = canvas.height;
  const g = c.getContext('2d');
  if (!g) return;
  use(g);
  setClock(0);
  g.setTransform(dpr, 0, 0, dpr, dpr * ox, dpr * oy);
  const t = tile;
  // the room's shadow on the page
  g.save();
  // it must end inside the margin around the room (pad, 0.35 tiles), or the canvas edge cuts it off; shadows are in
  // device pixels, whatever the transform
  g.shadowColor = document.documentElement.dataset.theme === 'light' ? 'rgba(30, 40, 70, 0.3)' : 'rgba(0, 0, 0, 0.55)';
  const off = 1e4; // the room is drawn far off the canvas: only its shadow falls on it
  g.shadowBlur = t * 0.2 * dpr; g.shadowOffsetY = t * 0.08 * dpr; g.shadowOffsetX = off * dpr;
  g.translate(-off, 0);
  g.fillStyle = '#10131c';
  g.beginPath();
  for (const k of inside) cellPath(g, k);
  for (const [k] of walls) cellPath(g, k);
  g.fill();
  g.restore();
  clipBox(g);
  for (const k of inside) {
    const x = k % L.w, y = (k / L.w) | 0;
    if (L.kind[k] === K.ICE) drawIce(x * t, y * t, t, x + y, nb[k]);
    else drawFloor(x * t, y * t, t, x, y);
    const wb = (isWall(x, y - 1) ? W_UP : 0) | (isWall(x - 1, y) ? W_LEFT : 0) | (isWall(x + 1, y) ? W_RIGHT : 0);
    drawWallShadow(x * t, y * t, t, wb);
    if (L.kind[k] === K.FLOOR && !L.target[k] && !L.paint[k] && !L.exit[k] && !L.sticky[k]) drawFloorDeco(x * t, y * t, t, x, y, wb);
  }
  for (const [k, nb] of walls) drawWall(cellX(k), cellY(k), t, nb, false); // their snow: with what stands behind them
  bg = c;
}

function startAnim(ev, dir) {
  if (!MOVE_MS) { anim = null; return; }
  const dist = Math.max(ev.path.length - 1, ev.box ? ev.box.path.length - 1 : 0);
  const dur = MOVE_MS * Math.min(3, 1 + (dist - 1) * 0.5);
  // then whatever the belts carry on, one after another (each starts a little before the one before has arrived)
  const carried = [];
  let at = dur, end = dur;
  for (const e of ev.carried ?? []) {
    const d = MOVE_MS * Math.min(3, 1 + (e.path.length - 2) * 0.5);
    carried.push({ e, t0: at, dur: d });
    end = Math.max(end, at + d + (e.teleport || e.jump >= 0 ? 160 : 0));
    at += d * 0.6;
  }
  const tele = ev.teleport && !carried.some((c) => c.e.player); // a teleport at the end of the player's own move
  anim = { t0: now(), dur, total: Math.max(dur + (tele || ev.btele ? 160 : 0), end), path: ev.path, pEnd: ev.to, tele, box: ev.box, dir, carried };
}

// The way a box (or the player) that ends on cell k got there in the move animated: [{ path, t0, dur }] in time
// order, the move itself first (t0 0), then what the belts carried on. Boxes are followed back through ev.carried;
// `first` is the part of the move itself, if any.
function trail(k, player, first) {
  const out = [];
  for (let i = (anim?.carried?.length ?? 0) - 1; i >= 0; i--) {
    const c = anim.carried[i], e = c.e;
    if (!!e.player !== player) continue;
    if (e.to === k && !e.consumed) { out.push({ path: e.path, t0: c.t0, dur: c.dur }); k = e.from; }
    else if (e.from === k) break;
  }
  if (first && (player || (!first.consumed && first.to === k))) out.push({ path: first.path, t0: 0, dur: anim.dur });
  return out.reverse();
}
// Where something following trail tr (from trail()) is at time tt after the move started: [x, y] of its cell's top
// left corner, or null once the trail is over.
function onTrail(tr, tt) {
  for (const seg of tr) {
    if (tt < seg.t0) return along(seg.path, 0);
    if (tt < seg.t0 + seg.dur) return along(seg.path, ease((tt - seg.t0) / seg.dur));
  }
  return null;
}

// When a move's animation reaches cell i of a path of n cells (the move eases out, so later cells come slower).
function arriveAt(i, n) {
  if (!anim || n < 2) return now();
  return anim.t0 + anim.dur * (1 - Math.cbrt(1 - i / (n - 1)));
}

// The direction from cell a to its neighbour b, as [dx, dy].
const stepVec = (a, b) => [(b % L.w) - (a % L.w), ((b / L.w) | 0) - ((a / L.w) | 0)];

// What the player and the box meet on the way: deflectors twang and bounce them, fences are hopped over, ice frosts up,
// teleporters swirl, keys fly into the pocket, doors swing, and so on.
function interactions(prev, ev, dir) {
  const t = tile, P = ev.path, n = P.length, T0 = now();
  const mid = (k) => [cellX(k) + t / 2, cellY(k) + t / 2];
  for (let i = 1; i < n; i++) {
    const c = P[i], kd = L.kind[c], at = arriveAt(i, n), [x, y] = mid(c);
    const [dx, dy] = stepVec(P[i - 1], c);
    if (kd === K.DEFLECT && i < n - 1) {
      const [ox, oy] = stepVec(c, P[i + 1]);
      reacts.set(c, { t0: at, kind: 'twang', dur: 520 });
      hits.push({ t0: at, kind: 'boing', dur: 300, dx, dy });
      puff(x - dx * t * 0.1 + ox * t * 0.1, y - dy * t * 0.1 + oy * t * 0.1, 6, { delay: at - T0, kind: 'spark', color: '#8ff0e5', speed: 1.2, size: 0.07, life: 380 });
      ring(x, y, 'rgba(143, 240, 229, 0.8)', at - T0);
    } else if (kd === K.FENCE) {
      const back = arriveAt(Math.max(0, i - 0.6), n), on = arriveAt(Math.min(n - 1, i + 0.6), n);
      hits.push({ t0: back, kind: 'hop', dur: Math.max(90, on - back) });
      reacts.set(c, { t0: at, kind: 'shake', dur: 300 });
    } else if (kd === K.ICE && i < n - 1) {
      puff(x - dx * t * 0.2, y - dy * t * 0.2 + t * 0.3, 3, { delay: at - T0, color: 'rgba(210, 240, 255, 0.75)', speed: 0.5, size: 0.06, dirX: -dx * 0.5, dirY: -dy * 0.5, life: 380 });
    } else if (kd === K.BELT && i < n - 1) {
      reacts.set(c, { t0: at, kind: 'rumble', dur: 260 });
    }
  }
  gateSwings(P, false);
  if (ev.box) gateSwings(ev.box.path, !ev.box.consumed);
  const end = ev.walkEnd, arrive = arriveAt(n - 1, n), [ex, ey] = mid(end), dly = arrive - T0;
  if (ev.key || ev.magnet) {
    reacts.set(end, { t0: arrive, kind: ev.key ? 'key' : 'magnet', dur: 520 });
    hits.push({ t0: arrive, kind: 'yay', dur: 480 });
    puff(ex, ey - t * 0.1, 9, { delay: dly, kind: 'spark', color: ev.key ? '#ffe27a' : '#ff9aa2', speed: 1.3, size: 0.08, life: 520 });
  }
  if (ev.lock) {
    reacts.set(end, { t0: arrive, kind: 'unlock', dur: 600 });
    hits.push({ t0: arrive, kind: 'yay', dur: 420 });
    ring(ex, ey, '#ffe27a', dly);
    puff(ex, ey, 8, { delay: dly, kind: 'spark', color: '#ffe27a', speed: 1.2, size: 0.07, life: 460 });
  }
  if (ev.crumble) {
    reacts.set(ev.from, { t0: T0, kind: 'crumble', dur: 520 });
    const [cx, cy] = mid(ev.from);
    puff(cx, cy, 10, { color: 'rgba(150, 160, 185, 0.55)', speed: 1.1, size: 0.06, life: 360 });
  }
  if (ev.teleport) {
    const col = idColor(L.aux[end]), [tx, ty] = mid(ev.to);
    puff(ex, ey, 10, { delay: dly, kind: 'spark', color: col, speed: 1.1, size: 0.07, life: 420 });
    ring(ex, ey, col, dly);
    ring(tx, ty, col, dly + 140);
    puff(tx, ty, 12, { delay: dly + 140, kind: 'spark', color: col, speed: 1.4, size: 0.08, life: 500 });
    reacts.set(end, { t0: arrive, kind: 'press', dur: 300 });
    reacts.set(ev.to, { t0: arrive + 140, kind: 'press', dur: 300 });
  }
  if (ev.latch) {
    const c = L.kind[end] === K.LATCH ? end : ev.box?.to;
    if (c != null && L.kind[c] === K.LATCH) {
      const d = c === end ? dly : anim ? anim.dur : 0, [lx, ly] = mid(c);
      reacts.set(c, { t0: T0 + d, kind: 'press', dur: 320 });
      ring(lx, ly, idColor(L.aux[c]), d);
    }
  }
  const b = ev.box;
  if (b) {
    const bn = b.path.length, bd = anim ? anim.dur : 0;
    for (let i = 1; i < bn - 1; i++) {
      const c = b.path[i];
      if (L.kind[c] !== K.DEFLECT) continue;
      const at = arriveAt(i, bn), [x, y] = mid(c);
      reacts.set(c, { t0: at, kind: 'twang', dur: 520 });
      ring(x, y, 'rgba(143, 240, 229, 0.8)', at - T0);
      puff(x, y, 5, { delay: at - T0, kind: 'spark', color: '#8ff0e5', speed: 1.1, size: 0.07, life: 360 });
    }
    const [bx, by] = mid(b.to);
    if (ev.paint) { // a splash of the new colour
      const col = boxColor(b.color);
      puff(bx, by, 12, { delay: bd * 0.8, color: col, speed: 1.3, size: 0.1, life: 480 });
    }
    if (ev.sticky && !b.consumed) {
      reacts.set(b.to, { t0: T0 + bd, kind: 'press', dur: 360 });
      puff(bx, by + t * 0.3, 6, { delay: bd, color: 'rgba(140, 220, 90, 0.8)', speed: 0.7, size: 0.08, life: 420 });
    }
    if (b.consumed) { ring(bx, by, 'rgba(170, 150, 110, 0.8)', bd); fillCol.set(b.to, b.color); }
    if (b.jump >= 0) {
      const col = idColor(L.aux[b.jump]), [jx, jy] = mid(b.jump);
      ring(jx, jy, col, bd); ring(bx, by, col, bd + 120);
      puff(bx, by, 8, { delay: bd + 120, kind: 'spark', color: col, speed: 1.2, size: 0.07, life: 420 });
    }
  }
  for (const c of anim?.carried ?? []) { // what the belts carried on after the move
    const e = c.e, m = e.path.length;
    for (let i = 0; i < m - 1; i++) if (L.kind[e.path[i]] === K.BELT) reacts.set(e.path[i], { t0: T0 + c.t0 + (c.dur * i) / Math.max(1, m - 1), kind: 'rumble', dur: 260 });
    const [x, y] = mid(e.to), late = c.t0 + c.dur;
    if (e.player) continue;
    if (e.consumed) { ring(x, y, 'rgba(170, 150, 110, 0.8)', late); fillCol.set(e.to, e.color); puff(x, y, 10, { delay: late, color: 'rgba(120, 110, 90, 0.6)', speed: 1.1, size: 0.11 }); }
    else if (L.target[e.to] && L.target[e.to] - 1 === e.color) {
      ring(x, y, '#5ed39a', late);
      puff(x, y, 10, { delay: late, kind: 'spark', color: '#ffe27a', speed: 1.6, size: 0.1, life: 650 });
    }
  }
  doorChanges(prev, anim ? anim.dur : 0);
}

// The flippers of the one-way gates on a path swing open ahead of whatever moves along it and fall shut behind it. A
// box fills a gate's cell: the flippers it has come through stay open against its sides while it stands there, and only
// fall shut once it moves on.
function gateSwings(path, box) {
  const n = path.length, at = (f) => arriveAt(Math.max(0, Math.min(n - 1, f)), n);
  for (let i = 0; i < n; i++) {
    const c = path[i];
    if (L.kind[c] !== K.ARROW) continue;
    if (box && i === n - 1 && i > 0) swings.set(c * 2, { t0: at(i - 0.7), kind: 'hold' });
    else if (i > 0) { const t0 = at(i - 0.7); swings.set(c * 2, { t0, kind: 'pass', hold: Math.max(0, at(i + 0.15) - t0) }); }
    else if (box) swings.set(c * 2, { t0: at(0.45), kind: 'release' });
    if (i < n - 1) { const t0 = at(i + 0.3); swings.set(c * 2 + 1, { t0, kind: 'pass', hold: Math.max(0, at(i + 1.15) - t0) }); }
  }
}
const ZAP_MS = 450; // how long a refused move's laser zap shows
const GATE_SQUEEZE = 0.2; // how much smaller a box is in a one-way gate, to fit between its open flippers
const SWING_OPEN = 70, SWING_SHUT = 200, SWING_WOBBLE = 260, RATTLE = 420;
const swingEnd = (w) => w.t0 + (w.kind === 'rattle' ? RATTLE : w.kind === 'hold' ? SWING_OPEN : w.kind === 'release' ? SWING_SHUT + SWING_WOBBLE : SWING_OPEN + w.hold + SWING_SHUT + SWING_WOBBLE);

// Walked into a one-way gate the wrong way: the flippers in the way rattle against their stop and its arrow flashes. The
// player stands on it and turned back, or walks into its way out, or pushes a box into one of those (sideways there
// are only rails, which do not move).
function gateRattle(dir) {
  const di = DIR_LIST.indexOf(dir), [dx, dy] = VEC[dir];
  const next = (c) => { const x = (c % L.w) + dx, y = ((c / L.w) | 0) + dy; return c < 0 || x < 0 || y < 0 || x >= L.w || y >= L.h ? -1 : y * L.w + x; };
  const back = (c) => c >= 0 && L.kind[c] === K.ARROW && L.aux[c] === (di ^ 1); // a gate whose arrow points against dir
  const rattle = (c, out) => swings.set(c * 2 + out, { t0: now(), kind: 'rattle' });
  const n = next(S.p), box = n >= 0 && S.bp.includes(n);
  if (back(S.p)) rattle(S.p, 0); // turned back on it: its way in
  else if (back(n)) rattle(n, box ? 0 : 1); // a box on it pushed back, or walking into its way out
  else if (box && back(next(n))) rattle(next(n), 1); // a box pushed into its way out
}

// How far a pair of flippers stands open now (see drawGateFlippers), `held` (0 or 1) where they rest: 'pass' snaps
// open, holds while something passes and falls shut with a little rebound off the stop; 'hold' snaps open and stays
// (a box has come to stand in the gate); 'release' falls shut from open (that box moves on); 'rattle' shakes them
// against their stop (pushed the wrong way; a pair held open by a box only shivers).
function swingAt(w, tNow, held) {
  if (!w) return held;
  const a = tNow - w.t0;
  if (w.kind === 'rattle') { const q = clamp01(a / RATTLE), r = Math.abs(Math.sin(q * Math.PI * 3)) * (1 - q); return held ? 1 - 0.25 * r : -r; }
  if (a < 0) return w.kind === 'release' ? 1 : 0;
  if (w.kind === 'hold') return a < SWING_OPEN ? ease(a / SWING_OPEN) : 1;
  if (w.kind === 'pass' && a < SWING_OPEN) return ease(a / SWING_OPEN);
  if (w.kind === 'pass' && a < SWING_OPEN + w.hold) return 1;
  const c = w.kind === 'release' ? a : a - SWING_OPEN - w.hold;
  if (c < SWING_SHUT) { const q = c / SWING_SHUT; return 1 - q * q; }
  const q = (c - SWING_SHUT) / SWING_WOBBLE;
  return q >= 1 ? 0 : -0.5 * Math.sin(q * Math.PI * 2) * (1 - q);
}

// Plates going down or up slide their doors; the exit opens once every box is home (after a move, or an undo).
function doorChanges(prev, late) {
  const t = tile, T0 = now(), mid = (k) => [cellX(k) + t / 2, cellY(k) + t / 2];
  const before = pressedPlates(L, prev), after = pressedPlates(L, S);
  for (let k = 0; k < L.n; k++) {
    const kd = L.kind[k];
    if (kd === K.DOOR && doorOpen(L, before, k) !== doorOpen(L, after, k)) {
      reacts.set(k, { t0: T0 + late, kind: 'slide', dur: 380 });
      const [x, y] = mid(k);
      puff(x, y + t * 0.35, 6, { delay: late + 250, speed: 0.6, size: 0.07, life: 380 });
    } else if (kd === K.PLATE && held(prev, k) !== held(S, k)) {
      reacts.set(k, { t0: T0 + late, kind: 'press', dur: 300 });
      const [x, y] = mid(k);
      if (held(S, k)) ring(x, y, idColor(L.aux[k]), late);
    }
  }
  if (L.exits.length && allHome(S) && !allHome(prev)) {
    for (const q of L.exits) {
      const k = q, [x, y] = mid(k);
      reacts.set(k, { t0: T0 + late, kind: 'door', dur: 520 });
      ring(x, y, '#ffe27a', late);
      puff(x, y, 14, { delay: late, kind: 'spark', color: '#ffe27a', speed: 1.5, size: 0.08, life: 600 });
    }
  }
}
function held(st, k) { return st.p === k || st.bp.includes(k); }
function allHome(st) { return L.targets.every((q) => st.bp.some((c, i) => c === q.pos && st.bc[i] === q.col)); }

// How far a door stands up (0 flat in its slot and open, 1 up and closed): it flattens into its slot when it opens and
// stands back up when it closes.
function doorRise(k, re, pr) {
  const open = doorOpen(L, pr, k);
  if (re?.kind !== 'slide') return open ? 0 : 1;
  return open ? Math.max(0, 1 - ease(re.p)) : Math.max(0, easeBack(re.p));
}

// How far into its reaction a cell is: { kind, p (0-1) }, or null.
function reaction(k, tNow) {
  const r = reacts.get(k);
  if (!r) return null;
  const p = Math.max(0, (tNow - r.t0) / r.dur); // waiting to start: held at its first frame
  if (p >= 1) { reacts.delete(k); return null; }
  return { kind: r.kind, p };
}

// The point at fraction sp (0-1) of the way along a path of cells (belts can turn a move round a corner): [x, y] of the
// cell's top left corner.
function along(path, sp) {
  if (path.length < 2) return [cellX(path[0]), cellY(path[0])];
  const f = sp * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), r = f - i;
  return [lerp(cellX(path[i]), cellX(path[i + 1]), r), lerp(cellY(path[i]), cellY(path[i + 1]), r)];
}

// Board particles: dust puffs, sparkles and rings. `delay` holds them back until a move's animation has arrived.
function puff(x, y, n, opts = {}) {
  const { color = 'rgba(190, 200, 225, 0.55)', speed = 0.9, size = 0.09, dirX = 0, dirY = 0, delay = 0, life = 420, kind = 'dust' } = opts;
  const t0 = now() + delay;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = tile * speed * (0.4 + Math.random() * 0.8);
    particles.push({
      kind, x, y, color, t0, life: life * (0.7 + Math.random() * 0.6),
      vx: Math.cos(a) * v + dirX * tile * speed, vy: Math.sin(a) * v + dirY * tile * speed - (kind === 'spark' ? tile * 0.8 : 0),
      size: tile * size * (0.6 + Math.random() * 0.8), rot: Math.random() * 3,
    });
  }
}
function ring(x, y, color, delay = 0) {
  particles.push({ kind: 'ring', x, y, color, t0: now() + delay, life: 450, vx: 0, vy: 0, size: tile * 0.3, rot: 0 });
}

function confettiCanvas() {
  if (!fx) {
    fx = document.createElement('canvas');
    fx.className = 'confetti';
    fx.setAttribute('aria-hidden', 'true');
    document.body.appendChild(fx);
  }
  const dpr = pixelRatio(), w = window.innerWidth, h = window.innerHeight;
  if (fx.width !== Math.round(w * dpr) || fx.height !== Math.round(h * dpr)) { fx.width = Math.round(w * dpr); fx.height = Math.round(h * dpr); }
  return fx.getContext('2d');
}
function dropConfettiCanvas() { fx?.remove(); fx = null; }

// What a holiday's win burst is made of: [shape, colour] for piece i (shapes: see drawBurstPiece), or null for confetti.
const BURST = {
  christmas: (i) => (i % 3 === 0 ? ['star', '#ffd23f'] : ['flake', i % 2 ? '#ffffff' : '#bfe6ff']),
  easter: (i) => (i % 4 === 0 ? ['chick', '#ffd84d'] : ['egg', ...EGGS[i % EGGS.length]]),
  valentine: (i) => ['heart', ['#ff4d6d', '#ff8fab', '#ffffff', '#e0435e'][i % 4]],
  halloween: (i) => (i % 3 === 0 ? ['bat', '#1d1628'] : [null, ['#ff9f1c', '#8f5bff', '#5ed39a'][i % 3]]),
  carnival: (i) => [i % 4 === 0 ? 'streamer' : null, ['#ff5c8a', '#ffd23f', '#5aa9ff', '#5ed39a', '#c58bff'][i % 5]],
};
const EGGS = [['#ffe27a', '#e0901a'], ['#ffc2dc', '#d9487f'], ['#bfe9ff', '#2f8fd6'], ['#d4f7a8', '#5aa02c'], ['#e2c9ff', '#7d4fd6']];
const FIREWORK = ['#ffd23f', '#ff5c8a', '#5aa9ff', '#5ed39a', '#c58bff', '#ffffff'];

function spawnConfetti(stars) {
  const colors = ['#ffb547', '#5ed39a', '#5aa9ff', '#ff7b9c', '#e8ebf3', '#c58bff'];
  if (!confettiCanvas()) return;
  const cw = window.innerWidth, ch = window.innerHeight;
  const r = canvas.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height / 2;
  const d = deco();
  if (d === 'newyear') { spawnFireworks(stars, cw, ch, mx, my); return; }
  const n = (40 + stars * 40) * (d === 'carnival' ? 1.5 : 1);
  for (let i = 0; i < n; i++) {
    // two cannons from the bottom corners, and a burst from the middle
    const side = i % 3, burst = side === 2;
    const a = burst ? Math.random() * Math.PI * 2 : -Math.PI / 2 + (side ? -1 : 1) * (0.25 + Math.random() * 0.45);
    const v = burst ? 160 + Math.random() * 420 : (520 + Math.random() * 520) * Math.min(1.6, Math.max(0.8, ch / 800));
    const [shape, color, dark] = BURST[d]?.(i) ?? [null, colors[i % colors.length]];
    confetti.push({
      x: burst ? mx : side ? cw : 0, y: burst ? my : ch,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - (burst ? 150 : 0),
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * (shape && shape !== 'streamer' && shape !== 'flake' ? 4 : 14), wob: Math.random() * 6,
      size: shape ? 6 + Math.random() * 5 : 5 + Math.random() * 6, color, shape, pattern: i, dark,
      t0: now() + (burst ? 0 : Math.random() * 180),
      life: 1400 + Math.random() * 900, round: Math.random() < 0.3,
    });
  }
}

// New Year: rockets rise from the bottom and burst into falling sparks, one after another
function spawnFireworks(stars, cw, ch, mx, my) {
  const shots = 2 + stars * 2;
  for (let s = 0; s < shots; s++) {
    const x0 = cw * (0.15 + 0.7 * Math.random()), x1 = s === 0 ? mx : x0 + (Math.random() - 0.5) * cw * 0.2;
    const y1 = s === 0 ? my - ch * 0.15 : ch * (0.12 + 0.3 * Math.random());
    const t0 = now() + s * 260 + Math.random() * 120, rise = 520 + Math.random() * 200;
    const color = FIREWORK[s % FIREWORK.length];
    confetti.push({ shape: 'rocket', x: x0, y: ch, x1, y1, t0, life: rise, size: 3, color, vx: 0, vy: 0, rot: 0, vr: 0, wob: 0 });
    const n = 34 + Math.floor(Math.random() * 14);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.2, v = 180 + Math.random() * 160;
      confetti.push({
        shape: 'spark', x: x1, y: y1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 90, t0: t0 + rise, life: 1100 + Math.random() * 500,
        size: 1.6 + Math.random() * 1.6, color: i % 5 ? color : '#ffffff', rot: 0, vr: 0, wob: 0,
      });
    }
  }
}

// The part of a cell that is shown, as part of the path: whatever a crop leaves of it.
function cellPath(g, k) {
  const x0 = Math.max(cellX(k), box[0]), y0 = Math.max(cellY(k), box[1]);
  g.rect(x0, y0, Math.min(cellX(k) + tile, box[0] + box[2]) - x0, Math.min(cellY(k) + tile, box[1] + box[3]) - y0);
}
function clipBox(g) { if (opts.crop) { g.beginPath(); g.roundRect(...box); g.clip(); } }

function resize() {
  if (!L) return;
  const c = opts.crop ? cropOf(L, inside) : { left: 0, right: 0, top: 0, bottom: 0 }, margin = opts.crop ? 0 : 0.7;
  const across = L.w - c.left - c.right, down = L.h - c.top - c.bottom;
  const fit = Math.floor(Math.min(stage.clientWidth / (across + margin), stage.clientHeight / (down + margin)));
  tile = Math.max(12, Math.min(opts.crop ? 84 : 64, fit));
  pad = Math.round(tile * 0.35);
  const cut = (n) => Math.round(n * tile);
  ox = pad - cut(c.left); oy = pad - cut(c.top);
  // at the edges of a phone's screen the walls simply go on: no round corners there
  const round = opts.crop && c.left && c.right && c.top && c.bottom && tile * across < stage.clientWidth - 6 ? Math.min(14, tile * 0.2) : 0;
  box = [cut(c.left), cut(c.top), tile * L.w - cut(c.left) - cut(c.right), tile * L.h - cut(c.top) - cut(c.bottom), round];
  const dpr = pixelRatio();
  const cw = box[2] + 2 * pad, ch = box[3] + 2 * pad;
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  canvas.width = cw * dpr;
  canvas.height = ch * dpr;
  paintBackground();
  draw();
  paintHalo();
}

// The red glow round the room while it is stuck, drawn once (a CSS filter on the board was worked out anew for every
// frame the board drew).
const HALO = 28; // how far it reaches past the board, in CSS pixels
function paintHalo() {
  if (!stuck || won || !L || !ctx || !inside.size) { halo?.remove(); halo = null; return; }
  if (!halo) {
    halo = document.createElement('canvas');
    halo.className = 'board-halo';
    halo.setAttribute('aria-hidden', 'true');
    canvas.before(halo);
  }
  const dpr = pixelRatio(), w = canvas.width / dpr + 2 * HALO, h = canvas.height / dpr + 2 * HALO;
  halo.style.width = w + 'px'; halo.style.height = h + 'px';
  const r = canvas.getBoundingClientRect(), s = stage.getBoundingClientRect();
  halo.style.left = r.left - s.left - stage.clientLeft - HALO + 'px'; halo.style.top = r.top - s.top - stage.clientTop - HALO + 'px';
  halo.width = Math.round(w * dpr); halo.height = Math.round(h * dpr);
  const g = halo.getContext('2d');
  if (!g) return;
  const off = 1e4; // the room is drawn far off the canvas: only its glow falls on it
  for (const [blur, col] of [[14, 'rgba(255, 92, 92, 0.55)'], [3, '#ff5c5c']]) {
    g.setTransform(dpr, 0, 0, dpr, dpr * (HALO + ox - off), dpr * (HALO + oy));
    g.shadowColor = col; g.shadowBlur = blur * dpr; g.shadowOffsetX = off * dpr;
    g.fillStyle = '#000';
    g.beginPath();
    for (const k of inside) cellPath(g, k);
    for (const [k] of walls) cellPath(g, k);
    g.fill();
  }
}

// Something moved or changed: draw at full rate again.
function kick() {
  if (idleTimer) { clearTimeout(idleTimer); idleTimer = 0; }
  if (!raf) raf = requestAnimationFrame(frame);
}
function scheduleIdle(drawnAt) {
  if (raf || idleTimer) return;
  idleTimer = setTimeout(() => { idleTimer = 0; kick(); }, Math.max(0, drawnAt + 1000 / IDLE_FPS - now()));
}

function busy(t) {
  if (outfit() && (t - swayT0 < SWAY_MS || t - hornT0 < HORN_MS)) return true;
  if (eggFoundT0 >= 0 && t - eggFoundT0 < EGG_MS) return true;
  return anim || pop || bump || zap || swings.size || t - rewindT0 < REWIND_MS || reacts.size || hits.length || (stuck && t - stuckT0 < 900) || particles.length || confetti.length || t - introT0 < introMs || (won && t - wonT0 < 1600);
}

function frame() {
  raf = 0;
  if (!L || !ctx) return;
  const t = now();
  // too soon after the last frame (a fast screen): wait for the next one; the cadence is kept, so a 90 Hz screen
  // draws two frames out of three
  if (t < due - 2) { raf = requestAnimationFrame(frame); return; }
  due = t - due > 1000 / MAX_FPS ? t + 1000 / MAX_FPS : due + 1000 / MAX_FPS;
  if (anim && t - anim.t0 >= anim.total + 140) anim = null; // + the landing squash
  if (pop && t - pop.t0 >= 300) pop = null;
  if (bump && t - bump.t0 >= 220) bump = null;
  if (zap && t - zap.t0 >= ZAP_MS) zap = null;
  hits = hits.filter((h) => t - h.t0 < h.dur);
  for (const [k, r] of reacts) if (t - r.t0 >= r.dur) reacts.delete(k);
  for (const [k, w] of swings) if (t >= swingEnd(w)) swings.delete(k);
  particles = particles.filter((p) => t - p.t0 < p.life);
  confetti = confetti.filter((p) => t - p.t0 < p.life);
  if (stats.on) { const a = performance.now(); draw(); stats.drawMs += performance.now() - a; stats.frames++; } // the ?stats overlay
  else draw();
  opts.onFrame?.(t);
  boardFrame(t); // the holiday background draws in the same frames
  // real animations at full rate; the idling (without reduced motion) and a tip's pulse at IDLE_FPS
  if (busy(t)) kick();
  else if (!REDUCED || tip) scheduleIdle(t);
}

// The player's squash and stretch, hop and where it looks.
function playerPose(tNow) {
  const o = { sx: 1, sy: 1, lookX: look[0], lookY: look[1], blink: 0, lift: 0, ox: 0, oy: 0, happy: false, shock: 0, tilt: 0, sway: 0, bob: 0, horn: 0 };
  if (REDUCED) { o.shock = stuck && !won ? 1 : 0; return o; }
  // a hat's tip lags behind a move, then swings back and forth until it settles
  const sw = tNow - swayT0;
  if (sw < SWAY_MS) { const k = Math.exp(-sw / 260) * Math.cos(sw / 75); o.sway = -swayDir[0] * k; o.bob = swayDir[1] * k; }
  const hn = tNow - hornT0;
  if (hn >= 0 && hn < HORN_MS) o.horn = hn < 150 ? hn / 150 : hn < 550 ? 1 : 1 - (hn - 550) / (HORN_MS - 550);
  // eyes turn towards where it last went
  look = [lerp(look[0], face[0], 0.25), lerp(look[1], face[1] * 0.7 + 0.15, 0.25)];
  o.lookX = look[0]; o.lookY = look[1];
  const breathe = Math.sin(tNow / 420);
  o.sy = 1 + 0.035 * breathe; o.sx = 1 - 0.025 * breathe;
  if (tNow > blinkAt) blinkAt = tNow + 2200 + Math.random() * 3000;
  const b = (blinkAt - tNow);
  if (b < 130) o.blink = Math.sin(Math.PI * (1 - b / 130));
  if (anim) {
    const p = clamp01((tNow - anim.t0) / anim.dur);
    if (p < 1) {
      const s = Math.sin(Math.PI * p);
      const horiz = anim.dir === 'left' || anim.dir === 'right';
      const stretch = anim.box ? 0.1 : 0.16;
      if (horiz) { o.sx = 1 + stretch * s; o.sy = 1 - stretch * 0.7 * s; } else { o.sy = 1 + stretch * s; o.sx = 1 - stretch * 0.7 * s; }
      o.lift = anim.box ? 0 : 0.07 * s;
    } else { // landing
      const q = clamp01((tNow - anim.t0 - anim.total) / 140);
      const s = Math.sin(Math.PI * q) * (1 - q);
      o.sy = 1 - 0.14 * s; o.sx = 1 + 0.12 * s;
    }
  }
  if (anim && anim.path.length > 2) { // carried along: surfing over ice, wobbling on a belt
    const P = anim.path, n = P.length, p = clamp01((tNow - anim.t0) / anim.dur);
    if (p < 1) {
      const f = ease(p) * (n - 1), i = Math.min(n - 2, Math.floor(f));
      const [dx, dy] = stepVec(P[i], P[i + 1]);
      const ck = i >= 1 ? L.kind[P[i]] : -1;
      if (ck === K.ICE) { o.lift = 0; o.sx = 1 + 0.06 * Math.abs(dx); o.sy = 1 + 0.06 * Math.abs(dy); o.tilt = dx * 0.25; }
      else if (ck === K.BELT) { o.lift = 0; o.sx = o.sy = 1; o.ox += Math.sin(tNow / 28) * tile * 0.02; o.tilt = Math.sin(tNow / 40) * 0.08 - dx * 0.12; }
      if (ck >= 0) face = [dx, dy];
    }
  }
  for (const h of hits) {
    const q = (tNow - h.t0) / h.dur;
    if (q < 0 || q >= 1) continue;
    if (h.kind === 'boing') { // sprung off a deflector
      const v = Math.sin(q * Math.PI * 2) * (1 - q);
      if (h.dx) { o.sx *= 1 - 0.32 * v; o.sy *= 1 + 0.22 * v; } else { o.sy *= 1 - 0.32 * v; o.sx *= 1 + 0.22 * v; }
      o.lift += 0.12 * Math.sin(Math.PI * q);
      o.blink = Math.max(o.blink, 0.8 * Math.sin(Math.PI * q));
    } else if (h.kind === 'hop') { o.lift += 0.4 * Math.sin(Math.PI * q); o.sy *= 1 + 0.08 * Math.sin(Math.PI * q); }
    else if (h.kind === 'yay') { o.happy = true; o.lift += 0.16 * Math.abs(Math.sin(Math.PI * q * 2)) * (1 - q); }
  }
  if (bump) {
    const p = clamp01((tNow - bump.t0) / 220), s = Math.sin(Math.PI * p);
    const [dx, dy] = VEC[bump.dir];
    o.ox = dx * tile * 0.12 * s; o.oy = dy * tile * 0.12 * s;
    if (dx) { o.sx = 1 - 0.16 * s; o.sy = 1 + 0.1 * s; } else { o.sy = 1 - 0.16 * s; o.sx = 1 + 0.1 * s; }
    o.blink = Math.max(o.blink, s);
  }
  if (zap) { // zapped: a flinch back from the beam and a shocked face that fades
    const a = tNow - zap.t0, q = clamp01(a / ZAP_MS), s = Math.sin(Math.PI * Math.min(1, a / 260));
    const [dx, dy] = VEC[zap.dir];
    o.ox -= dx * tile * 0.08 * s; o.oy -= dy * tile * 0.08 * s;
    o.shock = Math.max(o.shock, 1 - q); o.blink = 0;
    if (a < 300) o.ox += Math.sin(a / 18) * tile * 0.03 * (1 - a / 300);
  }
  if (stuck && !won) { // startled: a jump and a shiver, then the shocked face stays until an undo
    const a = tNow - stuckT0;
    o.shock = clamp01(a / 220);
    o.blink = 0;
    if (a < 420) { const s = Math.sin(Math.PI * a / 420); o.lift = Math.max(o.lift, 0.22 * s); o.sy *= 1 + 0.12 * s; o.sx *= 1 - 0.08 * s; }
    if (a < 900) o.ox += Math.sin(a / 22) * tile * 0.035 * (1 - a / 900);
  }
  if (won) {
    o.happy = true;
    const w = tNow - wonT0;
    if (w < 1100) { const h = Math.abs(Math.sin(Math.PI * w / 360)) * (1 - w / 1100); o.lift = 0.3 * h; o.sy = 1 + 0.1 * h; o.sx = 1 - 0.08 * h; }
  }
  return o;
}

// The squash, wobble or shake of a reacting tile, about its centre.
function reactTransform(re, px, py, t) {
  const p = re.p, cx = px + t / 2, cy = py + t / 2;
  let sx = 1, sy = 1, ox = 0, rot = 0;
  if (re.kind === 'press') { const s = Math.sin(Math.PI * p) * (1 - p * 0.5); sx = 1 + 0.08 * s; sy = 1 - 0.12 * s; }
  else if (re.kind === 'slide') return;
  else if (re.kind === 'door') { const s = Math.sin(p * Math.PI * 3) * (1 - p); sx = 1 + 0.1 * s; sy = 1 - 0.1 * s; }
  else if (re.kind === 'shake') ox = Math.sin(p * Math.PI * 6) * (1 - p) * t * 0.05;
  else if (re.kind === 'rumble') { ox = Math.sin(p * Math.PI * 8) * (1 - p) * t * 0.02; }
  else if (re.kind === 'twang') rot = Math.sin(p * Math.PI * 5) * (1 - p) * 0.12;
  else return;
  ctx.translate(cx + ox, cy); ctx.rotate(rot); ctx.scale(sx, sy); ctx.translate(-cx, -cy);
}

function draw() {
  if (!L || !ctx) return;
  const tNow = now();
  use(ctx);
  setClock(REDUCED ? 0 : tNow);
  const dpr = pixelRatio();
  const t = tile;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, dpr * ox, dpr * oy);
  ctx.save();

  // the level drops in tile by tile, along the diagonals
  const introAt = tNow - introT0, intro = introAt < introMs;
  const step = Math.min(22, 420 / (L.w + L.h));
  const cellIntro = (x, y) => {
    if (!intro) return null;
    const p = clamp01((introAt - (x + y) * step) / 320);
    return p >= 1 ? null : p;
  };
  const withIntro = (x, y, fn) => {
    const p = cellIntro(x, y);
    if (p === null) { fn(); return; }
    if (p <= 0) return;
    ctx.save();
    ctx.globalAlpha = p;
    const s = 0.6 + 0.4 * easeBack(p);
    ctx.translate((x + 0.5) * t, (y + 0.5) * t - (1 - ease(p)) * t * 0.6);
    ctx.scale(s, s);
    ctx.translate(-(x + 0.5) * t, -(y + 0.5) * t);
    fn();
    ctx.restore();
  };
  if (bg) {
    if (!intro) ctx.drawImage(bg, -ox, -oy, canvas.width / dpr, canvas.height / dpr);
    else {
      const piece = (k) => withIntro(k % L.w, (k / L.w) | 0, () =>
        ctx.drawImage(bg, (cellX(k) + ox) * dpr, (cellY(k) + oy) * dpr, t * dpr, t * dpr, cellX(k), cellY(k), t, t));
      for (const k of inside) piece(k);
      for (const [k] of walls) piece(k);
    }
  }

  const pr = pressedPlates(L, S);
  const home = L.exits.length > 0 && allHome(S); // exits light up
  const openHole = (x, y) => {
    if (x < 0 || y < 0 || x >= L.w || y >= L.h) return false;
    const c = y * L.w + x;
    return (L.kind[c] === K.HOLE || (L.kind[c] === K.CRUMB && S.it.includes(c))) && !S.fl.includes(c);
  };
  const holeNb = (x, y) => (openHole(x, y - 1) ? W_UP : 0) | (openHole(x, y + 1) ? W_DOWN : 0) | (openHole(x - 1, y) ? W_LEFT : 0) | (openHole(x + 1, y) ? W_RIGHT : 0);

  for (const k of inside) {
    const x = k % L.w, y = (k / L.w) | 0;
    const px = x * t, py = y * t;
    const kind = L.kind[k];
    const re = reaction(k, tNow);
    withIntro(x, y, () => {
      if (kind === K.ICE && !REDUCED) drawIce(px, py, t, x + y, nb[k]); // for its glint
      ctx.save();
      if (re) reactTransform(re, px, py, t);
      if (S.fl.includes(k)) drawFilled(px, py, t, fillCol.get(k) ?? 0);
      else if (kind === K.HOLE) drawHole(px, py, t, holeNb(x, y));
      else if (kind === K.CRUMB) {
        if (!S.it.includes(k)) drawCrumble(px, py, t, S.p === k && !REDUCED ? 1 : 0);
        else {
          drawHole(px, py, t, holeNb(x, y));
          if (re?.kind === 'crumble') drawCrumbleFalling(px, py, t, ease(re.p));
        }
      }
      else if (kind === K.ARROW) {
        const wi = swings.get(k * 2), wo = swings.get(k * 2 + 1);
        const rattle = wi?.kind === 'rattle' ? wi : wo?.kind === 'rattle' ? wo : null;
        drawGate(px, py, t, L.aux[k], rattle ? Math.max(0, 1 - (tNow - rattle.t0) / RATTLE) : 0);
        drawGateFlippers(px, py, t, L.aux[k], swingAt(wi, tNow, S.bp.includes(k) ? 1 : 0), swingAt(wo, tNow, 0));
      }
      else if (kind === K.PLATE) drawPlate(px, py, t, L.aux[k], held(S, k));
      else if (kind === K.LATCH) drawLatch(px, py, t, L.aux[k], S.it.includes(k));
      else if (kind === K.DOOR) { // down in the floor here; standing up, it is drawn with the boxes (it is as tall as one)
        if (doorRise(k, re, pr) === 0) drawDoor(px, py, t, L.aux[k], true, L.dmode[k], L.plates[L.aux[k]].length, pr.count[L.aux[k]], 0);
      }
      else if (kind === K.TELE) drawTele(px, py, t, L.aux[k]);
      else if (kind === K.BTELE) drawBoxTele(px, py, t, L.aux[k]);
      else if (kind === K.FENCE) drawFence(px, py, t, nb[k]);
      else if (kind === K.BELT) { const b = belts.get(k); drawBelt(px, py, t, L.aux[k], b.from, b.back, b.front, b.merges); }
      else if (kind === K.DEFLECT) drawDeflect(px, py, t, L.aux[k], re?.kind === 'twang' ? Math.sin(re.p * Math.PI * 5) * (1 - re.p) : 0);
      else if (kind === K.KEY || kind === K.MAGNET) {
        const draw = kind === K.KEY ? drawKey : drawMagnet;
        if (!S.it.includes(k)) draw(px, py, t);
        else if (re && (re.kind === 'key' || re.kind === 'magnet')) { // flying up into the pocket
          const q = ease(re.p);
          ctx.globalAlpha = 1 - re.p * re.p;
          ctx.translate(px + t / 2, py + t / 2 - q * t * 0.7);
          ctx.rotate(q * 0.8);
          ctx.scale(1 + 0.3 * Math.sin(Math.PI * re.p) - 0.5 * q, 1 + 0.3 * Math.sin(Math.PI * re.p) - 0.5 * q);
          draw(-t / 2, -t / 2, t);
        }
      }
      else if (kind === K.LOCK) {
        drawLock(px, py, t, S.it.includes(k));
        if (re?.kind === 'unlock') { // the closed padlock pops off and fades
          const q = ease(re.p);
          ctx.globalAlpha = 1 - re.p;
          ctx.translate(px + t / 2, py + t / 2 - Math.sin(Math.PI * re.p) * t * 0.4);
          ctx.rotate(q * 0.6);
          ctx.scale(1 - 0.4 * q, 1 - 0.4 * q);
          drawLock(-t / 2, -t / 2, t, false);
        }
      }
      ctx.restore();
      if (L.paint[k]) drawPaint(px, py, t, L.paint[k]);
      if (L.exit[k]) { ctx.save(); if (re) reactTransform(re, px, py, t); drawExit(px, py, t, home); ctx.restore(); }
      if (L.sticky[k]) { ctx.save(); if (re) reactTransform(re, px, py, t); drawSticky(px, py, t); ctx.restore(); }
      if (L.target[k]) drawTarget(px, py, t, L.target[k] - 1);
      if ((kind === K.FLOOR || kind === K.ICE) && isWall(x, y - 1)) drawWallDrift(px, py, t, x, y);
      if (k === egg) {
        const p = eggFoundT0 < 0 ? 0 : clamp01((tNow - eggFoundT0) / EGG_MS);
        if (p < 1) hiddenEgg(ctx, px, py, t, REDUCED && p > 0 ? 1 : p);
      }
    });
  }

  // laser emitters, their lens throbbing with the beam
  for (const [k] of walls) if (L.emit[k] >= 0) {
    const x = k % L.w, y = (k / L.w) | 0;
    withIntro(x, y, () => drawEmitter(x * t, y * t, t, L.emit[k], REDUCED ? 0.5 : 0.5 + 0.5 * Math.sin(tNow / 60 + x + y)));
  }

  // laser beams: from the emitter along the cells the engine traced (turning on deflectors) to the first box or shut
  // door (drawn for the current position)
  if (L.beams.length) {
    let b = 0;
    for (let k = 0; k < L.n; k++) if (L.emit[k] >= 0) {
      const cells = L.beams[b], dirs = L.beamDirs[b];
      b++;
      const hum = REDUCED ? 1 : 0.85 + 0.15 * Math.sin(tNow / 60 + (k % L.w) + ((k / L.w) | 0)); // the whole beam hums with its emitter
      for (let i = 0, din = L.emit[k]; i < cells.length; din = dirs[i], i++) {
        const c = cells[i], x = c % L.w, y = (c / L.w) | 0, dout = dirs[i];
        const blocked = S.bp.includes(c) || (L.kind[c] === K.DOOR && !doorOpen(L, pr, c));
        const ci = cellIntro(x, y); // during the intro, it fades in with its cell
        if (ci !== null && ci <= 0) { if (blocked) break; continue; }
        ctx.globalAlpha = hum * (ci === null ? 1 : ci);
        // the half a beam comes in by (din) and the half it leaves by (dout), as fractions along the cell's axis
        const inHalf = din === 1 || din === 3 ? [0, 0.5] : [0.5, 1], outHalf = dout === 1 || dout === 3 ? [0.5, 1] : [0, 0.5];
        if (blocked) { // a box or a shut door stops the beam at its near edge
          const edge = inHalf[0] === 0 ? [0, 0.12] : [0.88, 1];
          drawBeam(x * t, y * t, t, din < 2, edge[0], edge[1]);
        } else if (din === dout) drawBeam(x * t, y * t, t, din < 2, 0, 1);
        else { drawBeam(x * t, y * t, t, din < 2, inHalf[0], inHalf[1]); drawBeam(x * t, y * t, t, dout < 2, outHalf[0], outHalf[1]); }
        ctx.globalAlpha = 1;
        if (blocked) break;
      }
    }
  }

  // things standing on the floor drop in last, once their cell has arrived
  const late = (k) => {
    if (!intro) return 1;
    const p = clamp01((introAt - ((k % L.w) + ((k / L.w) | 0)) * step - 200) / 380);
    return p;
  };

  const sp = anim ? ease(clamp01((tNow - anim.t0) / anim.dur)) : 1;
  const mv = anim?.box;
  const matches = (k, col) => L.target[k] === col + 1;
  // Everything that stands up off the floor (boxes, doors that are up, the player) is drawn in one pass, from the
  // back row to the front: each by where its foot is now (bottom edge in pixels, so a moving box or the player sorts
  // by where it has got to), then left to right. Whatever stands in front overlaps what is behind it.
  const standing = []; // [foot y, x, draw]
  // a door that shuts while a box or the player stands in it lifts them up with it (in tiles)
  const doorLift = (c) => (L.kind[c] === K.DOOR ? DOOR_LIFT * doorRise(c, reaction(c, tNow), pr) : 0);
  for (const k of inside) if (L.kind[k] === K.DOOR) {
    const r = doorRise(k, reaction(k, tNow), pr);
    if (r <= 0) continue;
    const x = k % L.w, y = (k / L.w) | 0, id = L.aux[k];
    standing.push([(y + 1) * t, x * t, () => withIntro(x, y, () => drawDoor(x * t, y * t, t, id, false, L.dmode[k], L.plates[id].length, pr.count[id], r))]);
  }
  for (let i = 0; i < S.bp.length; i++) {
    const k = S.bp[i], col = S.bc[i];
    let x = cellX(k), y = cellY(k), scale = 1, shown = col, lift = 0;
    let inGate = L.kind[k] === K.ARROW ? 1 : 0; // how far it is in a one-way gate: it squeezes in between the flippers
    const tr = anim?.carried?.length ? trail(k, false, mv) : [];
    if (tr.length && tr[tr.length - 1].t0 > 0) { // the belts carried it on after the move
      const q = onTrail(tr, tNow - anim.t0);
      if (q) [x, y] = q;
      if (tr[0].t0 === 0 && sp < 0.8) shown = mv.was;
    } else if (mv && !mv.consumed && k === mv.to && col === mv.color) {
      if (mv.jump < 0) {
        [x, y] = along(mv.path, sp);
        const P = mv.path, f = sp * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), g = (c) => (L.kind[c] === K.ARROW ? 1 : 0);
        inGate = P.length < 2 ? g(P[0]) : lerp(g(P[i]), g(P[i + 1]), ease(clamp01((f - i - 0.15) / 0.7)));
      }
      else if (tNow - anim.t0 < anim.dur) { [x, y] = along(mv.path, sp); scale = 1 - 0.7 * sp * sp; } // into the box teleporter
      else scale = ease(clamp01((tNow - anim.t0 - anim.dur) / 160)); // and out of its twin
      if (sp < 0.8) shown = mv.was; // painted when it arrives on the paint tile
    }
    scale *= 1 - GATE_SQUEEZE * inGate;
    if (pop && pop.k === k) {
      const p = clamp01((tNow - pop.t0) / 300);
      scale = 1 + 0.22 * Math.sin(Math.PI * p);
      lift = 0.12 * Math.sin(Math.PI * p);
    }
    if (won && !REDUCED) { // a wave of happy hops, left to right
      const w = tNow - wonT0 - (k % L.w) * 70;
      if (w > 0 && w < 420) lift = 0.22 * Math.sin(Math.PI * w / 420);
    }
    const l = late(k);
    if (l <= 0) continue;
    standing.push([y + t, x, () => {
      if (L.sticky[k] && l >= 1 && x === cellX(k) && y === cellY(k) && !lift) drawStuck(x, y, t); // glue squeezed out under it
      drawBox(x, y, t, shown, matches(k, shown), scale * (l < 1 ? 0.5 + 0.5 * easeBack(l) : 1), l < 1 ? l : 1, lift + doorLift(k) + (l < 1 ? (1 - ease(l)) * 0.8 : 0));
    }]);
  }
  if (mv && mv.consumed) { // box falling into a hole
    const fall = clamp01((sp - 0.5) / 0.5);
    const [bx, by] = along(mv.path, sp);
    standing.push([by + t, bx, () => drawBox(bx, by, t, mv.color, false, 1 - fall * 0.9, 1 - fall)]);
  }
  if (anim?.carried) for (const c of anim.carried) { // a box the belts carried into a hole: there until it has fallen in
    const e = c.e, tt = tNow - anim.t0;
    if (e.player || !e.consumed || tt >= c.t0 + c.dur) continue;
    const tr = [...trail(e.from, false, mv), { path: e.path, t0: c.t0, dur: c.dur }];
    const [bx, by] = onTrail(tr, tt) ?? [cellX(e.to), cellY(e.to)];
    const fall = tt < c.t0 ? 0 : clamp01(((tt - c.t0) / c.dur - 0.5) / 0.5);
    standing.push([by + t, bx, () => drawBox(bx, by, t, e.color, false, 1 - fall * 0.9, 1 - fall)]);
  }

  let px = cellX(S.p) + t / 2, py = cellY(S.p) + t / 2, pScale = 1;
  const ptr = anim?.carried?.some((c) => c.e.player) ? trail(S.p, true, { path: anim.path }) : null;
  if (ptr) { // the belt carried the player on after the move
    const q = onTrail(ptr, tNow - anim.t0);
    if (q) { px = q[0] + t / 2; py = q[1] + t / 2; }
  } else if (anim) {
    const walkDone = clamp01((tNow - anim.t0) / anim.dur);
    if (tNow - anim.t0 < anim.dur || !anim.tele) {
      const [ax, ay] = along(anim.path, sp);
      px = ax + t / 2; py = ay + t / 2;
      if (anim.tele) pScale = 1 - 0.7 * walkDone * walkDone;
    } else {
      pScale = ease(clamp01((tNow - anim.t0 - anim.dur) / 160)); // pop in at the other teleporter
    }
  }
  const pose = playerPose(tNow);
  if (S.p >= 0) { // lifted by a shut door, or stepping down off one
    const P = anim && !ptr && tNow - anim.t0 < anim.dur ? anim.path : null;
    if (P && P.length > 1) {
      const f = sp * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f));
      pose.lift += lerp(doorLift(P[i]), doorLift(P[i + 1]), f - i);
    } else pose.lift += doorLift(S.p);
  }
  const pl = S.p < 0 ? 0 : late(S.p);
  if (pl > 0) {
    if (pl < 1) { pScale *= 0.4 + 0.6 * easeBack(pl); pose.lift += (1 - ease(pl)) * 1.2; }
    standing.push([py + t / 2, px - t / 2, () => {
      drawPlayer(px + pose.ox, py + pose.oy, t, pScale, pose);
      if (S.it.length) { drawKeysHeld(px, py, t, keysHeld(L, S)); drawPullsHeld(px, py, t, pullsHeld(L, S)); }
    }]);
  }
  // the snow on a wall's top edge reaches into the tile behind it: drawn just in front of what stands there
  if (deco() === 'christmas') for (const [k, nb] of walls) if (!(nb & W_UP)) {
    const x = k % L.w, y = (k / L.w) | 0;
    // on a cropped wall it lies on the edge that is shown
    standing.push([y * t + 0.5, x * t, () => withIntro(x, y, () => {
      if (!opts.crop) { drawWallSnow(x * t, y * t, t, nb); return; }
      ctx.save();
      ctx.beginPath(); ctx.rect(box[0], -1e4, box[2], 2e4); ctx.clip();
      drawWallSnow(x * t, Math.max(y * t, box[1]), t, nb);
      ctx.restore();
    })]);
  }
  standing.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [, , fn] of standing) fn();

  // a refused move's zap: the beam, as it would have run, flashes up to where it would have hit the player
  // (over everything: it shows what would have happened)
  if (zap) {
    const q = clamp01((tNow - zap.t0) / ZAP_MS), zpr = pressedPlates(L, { p: zap.cell, bp: zap.bp, it: zap.it });
    let b = 0;
    for (let k = 0; k < L.n; k++) if (L.emit[k] >= 0) {
      const cells = L.beams[b], dirs = L.beamDirs[b];
      b++;
      const end = cells.findIndex((c, i) => c === zap.cell && cells.slice(0, i).every((x) => !zap.bp.includes(x) && !(L.kind[x] === K.DOOR && !doorOpen(L, zpr, x))));
      if (end < 0 || zap.bp.includes(zap.cell)) continue;
      ctx.globalAlpha = (1 - q) * (0.75 + 0.25 * Math.sin(tNow / 25));
      for (let i = 0, din = L.emit[k]; i <= end; din = dirs[i], i++) {
        const c = cells[i], x = c % L.w, y = (c / L.w) | 0, dout = dirs[i];
        const inHalf = din === 1 || din === 3 ? [0, 0.5] : [0.5, 1], outHalf = dout === 1 || dout === 3 ? [0.5, 1] : [0, 0.5];
        drawBeam(x * t, y * t, t, din < 2, inHalf[0], inHalf[1]);
        if (i < end) drawBeam(x * t, y * t, t, dout < 2, outHalf[0], outHalf[1]);
      }
      ctx.globalAlpha = 1;
    }
  }


  if (tip && !won) { // also while the player walks along it: the game shortens its route after each step
    const c = (k) => [cellX(k) + t / 2, cellY(k) + t / 2];
    const [dx, dy] = DIRS[DIR_LIST[tip.dir & 3]];
    const from = c(tip.from);
    const next = [from[0] + dx * t, from[1] + dy * t];
    const end = tip.kind === 'push' ? c(tip.box.to) : tip.kind === 'walk' ? c(tip.to) : next;
    const pulse = REDUCED ? 1 : 0.5 + 0.5 * Math.sin(tNow / 220);
    drawTip(tip.route.map(c), from, end, tip.kind === 'teleport' ? c(tip.to) : null, t, pulse);
  }

  // dust, sparkles and rings
  for (const p of particles) {
    const a = tNow - p.t0;
    if (a < 0) continue;
    const f = a / p.life, s = a / 1000;
    ctx.save();
    if (p.kind === 'ring') {
      ctx.globalAlpha = 1 - f;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.5, t * 0.08 * (1 - f));
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size + t * 0.45 * ease(f), 0, Math.PI * 2); ctx.stroke();
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = 1 - f * f;
      ctx.translate(p.x + p.vx * s, p.y + p.vy * s + t * 2.2 * s * s);
      ctx.rotate(p.rot + s * 6);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color; ctx.shadowBlur = t * 0.15;
      const r = p.size * (1 - f * 0.5);
      ctx.beginPath(); // a four-pointed star
      for (let i = 0; i < 8; i++) { const ang = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.35 : r; ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); }
      ctx.closePath(); ctx.fill();
    } else {
      const drag = 1 - Math.exp(-s * 6); // dust slows down quickly
      ctx.globalAlpha = (1 - f) * 0.8;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x + p.vx * drag / 6, p.y + p.vy * drag / 6, p.size * (1 + f * 1.4), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  if (stuck && !won) { // a red wash over the room (the page adds a red glow round it): no longer solvable
    const pulse = REDUCED ? 1 : 0.75 + 0.25 * Math.sin(tNow / 260);
    ctx.fillStyle = `rgba(255, 70, 70, ${0.14 * pulse})`;
    ctx.beginPath();
    for (const k of inside) cellPath(ctx, k);
    for (const [k] of walls) cellPath(ctx, k);
    ctx.fill();
  }
  ctx.restore();

  if (tNow - rewindT0 < REWIND_MS) drawRewind((tNow - rewindT0) / REWIND_MS);
  drawConfetti(tNow);
}

// An undo plays like rewinding a video tape: the picture tears into shifted bands, colour fringes, scan lines and a
// rolling bar of noise, with a rewind sign in the corner.
function drawRewind(p) {
  const W = canvas.width, H = canvas.height, dpr = pixelRatio(), k = 1 - p;
  if (!vhs) vhs = document.createElement('canvas');
  if (vhs.width !== W || vhs.height !== H) { vhs.width = W; vhs.height = H; }
  const v = vhs.getContext('2d');
  if (!v) return;
  v.clearRect(0, 0, W, H); v.drawImage(canvas, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  // torn bands
  for (let y = 0; y < H;) {
    const bh = Math.round((6 + Math.random() * 26) * dpr), dx = (Math.random() - 0.5) * 18 * dpr * k * (Math.random() < 0.3 ? 2.5 : 1);
    ctx.drawImage(vhs, 0, y, W, bh, dx, y, W, bh);
    y += bh;
  }
  // colour fringes
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.22 * k;
  ctx.drawImage(vhs, 4 * dpr * k, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = `rgba(120, 160, 255, ${0.12 * k})`; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.25 * k})`; // scan lines
  for (let y = 0; y < H; y += 3 * dpr) ctx.fillRect(0, y, W, dpr);
  const bar = H * (1 - ((p * 1.6) % 1)), bh = 26 * dpr; // the rolling noise bar
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.45 * k})`;
    ctx.fillRect(Math.random() * W, bar + Math.random() * bh - bh / 2, (4 + Math.random() * 30) * dpr, dpr * (1 + Math.random() * 2));
  }
  ctx.globalCompositeOperation = 'source-over';
  // ◀◀
  const s = 11 * dpr, x0 = 14 * dpr, y0 = 14 * dpr;
  ctx.globalAlpha = Math.min(1, k * 2);
  ctx.fillStyle = '#ffffff'; ctx.shadowColor = 'rgba(0, 0, 0, 0.7)'; ctx.shadowBlur = 6 * dpr;
  for (const o of [0, s]) { ctx.beginPath(); ctx.moveTo(x0 + o, y0 + s / 2); ctx.lineTo(x0 + o + s, y0); ctx.lineTo(x0 + o + s, y0 + s); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}

// Animates the move in ev backwards (for an undo).
function startRewind(ev) {
  rewindT0 = now();
  anim = null;
  if (!MOVE_MS || !ev || ev.teleport) return;
  const box = ev.box ? { ...ev.box, from: ev.box.to, to: ev.box.from, color: ev.box.was, was: ev.box.color, consumed: false, jump: -1, path: [...ev.box.path].reverse() } : null;
  const back = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const path = [...ev.path].reverse();
  const dist = Math.max(path.length - 1, box ? box.path.length - 1 : 0);
  const dur = MOVE_MS * Math.min(2.5, 1 + (dist - 1) * 0.4);
  anim = { t0: now(), dur, total: dur, path, pEnd: ev.from, tele: false, box, dir: ev.dir ? back[ev.dir] : undefined, rewind: true };
}

function drawConfetti(tNow) {
  if (!confetti.length) { dropConfettiCanvas(); return; }
  const ctx = confettiCanvas();
  if (!ctx) return;
  const dpr = pixelRatio();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, fx.width, fx.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const p of confetti) {
    const a = tNow - p.t0;
    if (a < 0) continue;
    const s = a / 1000;
    ctx.save();
    if (p.shape === 'rocket') { // rising, with a short trail
      const q = ease(clamp01(a / p.life)), x = lerp(p.x, p.x1, q), y = lerp(p.y, p.y1, q);
      ctx.strokeStyle = p.color; ctx.lineWidth = 2; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lerp(p.x, p.x1, Math.max(0, q - 0.08)), lerp(p.y, p.y1, Math.max(0, q - 0.08))); ctx.stroke();
      ctx.fillStyle = '#fff6d0'; ctx.beginPath(); ctx.arc(x, y, p.size, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      continue;
    }
    ctx.globalAlpha = Math.max(0, 1 - a / p.life);
    const drag = (1 - Math.exp(-s * 1.6)) / 1.6; // air slows them, gravity wins
    ctx.translate(p.x + p.vx * drag + (p.shape === 'spark' ? 0 : Math.sin(s * 5 + p.wob) * 8), p.y + p.vy * drag + (p.g ?? 260) * s * s);
    ctx.rotate(p.rot + p.vr * s);
    if (!p.shape || p.shape === 'streamer' || p.shape === 'heart' || p.shape === 'star') ctx.scale(1, Math.cos(s * 9 + p.wob)); // flutter
    if (p.shape) drawBurstPiece(ctx, p);
    else {
      ctx.fillStyle = p.color;
      if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.size / 2.4, 0, Math.PI * 2); ctx.fill(); }
      else ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    }
    ctx.restore();
  }
}

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  // the room's shadow depends on the theme
  const stopTheme = onThemeChange(() => { if (L) { paintBackground(); draw(); } });
  observer?.observe(stage);

  return {
    /**
     * A new or restarted level. opts.intro false: no drop-in animation; opts.all: draw every cell that is not a wall,
     * whether the player can reach it or not (the editor, where a level may have no player yet).
     */
    load(level, state, opts = {}) {
      L = level;
      S = state;
      inside = opts.all || S.p < 0 ? new Set(Array.from({ length: L.n }, (_, k) => k).filter((k) => L.kind[k] !== K.WALL)) : computeInside();
      walls = computeWalls();
      computeJoins();
      anim = pop = bump = zap = null;
      reacts = new Map(); hits = []; swings = new Map(); fillCol = new Map(); history = []; rewindT0 = -1e9;
      particles = []; confetti = [];
      dropConfettiCanvas();
      won = stuck = false;
      paintHalo();
      tip = null;
      face = [0, 1];
      introT0 = REDUCED ? 0 : now();
      introMs = REDUCED || opts.intro === false ? 0 : Math.min(22, 420 / (L.w + L.h)) * (L.w + L.h) + 620;
      resize();
      kick();
    },
    /** The state after a move (with its event, which is animated) or after an undo. `dir` is the direction moved. */
    show(state, ev, dir) {
      const prev = S;
      S = state;
      if (ev) {
        if (dir) face = VEC[dir];
        startAnim(ev, dir);
        if (dir) { swayT0 = now(); swayDir = VEC[dir]; }
        if (ev.box) hornT0 = now() + (anim ? anim.dur * 0.5 : 0);
        if (!REDUCED && prev) interactions(prev, ev, dir);
        history.push({ ...ev, dir });
        if (history.length > 200) history.shift();
        if (ev.box && !REDUCED) {
          const b = ev.box, t = tile, dur = anim ? anim.dur : 0;
          const [fx, fy] = [cellX(b.path[0]) + t / 2, cellY(b.path[0]) + t / 2];
          const [dx, dy] = dir ? VEC[dir] : [0, 0];
          // a scrape of dust behind the box as it starts to slide
          puff(fx - dx * t * 0.35, fy - dy * t * 0.35 + t * 0.3, 4, { dirX: -dx * 0.4, dirY: -dy * 0.4, speed: 0.7 });
          const ex = cellX(b.to) + t / 2, ey = cellY(b.to) + t / 2;
          if (b.consumed) puff(ex, ey, 10, { delay: dur, color: 'rgba(120, 110, 90, 0.6)', speed: 1.1, size: 0.11 });
          else if (L.target[b.to] && L.target[b.to] - 1 === b.color) {
            ring(ex, ey, '#5ed39a', dur);
            puff(ex, ey, 10, { delay: dur, kind: 'spark', color: '#ffe27a', speed: 1.6, size: 0.1, life: 650 });
            puff(ex, ey, 5, { delay: dur, kind: 'spark', color: '#7ee8b5', speed: 1.3, size: 0.08, life: 600 });
          }
        }
        if (ev.box && !ev.box.consumed) {
          const t = L.target[ev.box.to];
          if (t && t - 1 === ev.box.color) pop = { t0: now() + (anim ? anim.dur : 0), k: ev.box.to };
        }
      } else { // an undo: find the move undone (the last one, unless several went at once) and play it backwards
        reacts.clear(); hits = []; swings.clear();
        let undone = null;
        while (history.length) {
          const h = history.pop();
          if (h.from === state.p && (!h.box || state.bp.includes(h.box.from))) { undone = h; break; }
        }
        if (REDUCED) anim = null; else { startRewind(undone); if (prev) doorChanges(prev, 0); }
      }
      kick();
    },
    /**
     * The move was refused because a laser beam would hit the player (engine.laserRefusal()): the beam flashes up to
     * where it would have hit and the player flinches.
     */
    zap(dir, why) {
      if (!L) return;
      if (REDUCED) { zap = { t0: now(), dir, ...why }; kick(); return; }
      if (anim) return;
      zap = { t0: now(), dir, ...why };
      face = VEC[dir];
      puff(cellX(why.cell) + tile / 2, cellY(why.cell) + tile / 2, 8, { kind: 'spark', color: '#ff6b6b', speed: 1.4, size: 0.08, life: 380 });
      kick();
    },
    /** The player walked into something: a little bump. */
    bump(dir) {
      if (REDUCED || !L || anim) return;
      bump = { t0: now(), dir };
      face = VEC[dir];
      gateRattle(dir);
      const [dx, dy] = VEC[dir];
      puff(cellX(S.p) + tile / 2 + dx * tile * 0.45, cellY(S.p) + tile / 2 + dy * tile * 0.45, 3, { speed: 0.4, size: 0.06 });
      kick();
    },
    setStuck(v) {
      if (v && !stuck) stuckT0 = now();
      stuck = v;
      paintHalo();
      kick();
    },
    /** The cell of a hidden Easter egg (-1: none). */
    setEgg(k) { egg = k; eggFoundT0 = -1; kick(); },
    /** The player found the egg: it hops out of the grass and fades, with a sparkle. */
    findEgg() {
      if (egg < 0) return;
      eggFoundT0 = now();
      if (!REDUCED) { ring(cellX(egg) + tile / 2, cellY(egg) + tile / 2, '#ffd23f'); ring(cellX(egg) + tile / 2, cellY(egg) + tile / 2, '#ff9ec4', 120); }
      kick();
    },
    /** Shows a tip (null hides it). */
    setTip(v) { tip = v; kick(); },
    win(stars) { won = true; wonT0 = now() + (anim ? anim.dur : 0); if (!REDUCED) spawnConfetti(stars); paintHalo(); kick(); },
    /** The cell under a point in client coordinates, or -1. */
    cellAt(clientX, clientY) {
      if (!L) return -1;
      const r = canvas.getBoundingClientRect();
      const x = Math.floor((clientX - r.left - ox) / tile), y = Math.floor((clientY - r.top - oy) / tile);
      return x >= 0 && y >= 0 && x < L.w && y < L.h ? y * L.w + x : -1;
    },
    /** The size of a tile and the margin around the board, in CSS pixels. */
    geometry: () => ({ tile, pad }),
    /**
     * Draws `frames` frames in a row, the clock moving on 1/60 s each (the idle animation runs), and returns the
     * real milliseconds per frame. After each frame one pixel of the board is copied and read back, which makes the
     * browser finish the frame, the GPU's share included (reading back the board itself could make the browser
     * move it off the GPU).
     */
    bench(frames) {
      if (!L || !ctx) return NaN;
      const probe = document.createElement('canvas');
      probe.width = probe.height = 1;
      const pc = probe.getContext('2d', { willReadFrequently: true });
      const start = performance.now();
      for (let i = 0; i < frames; i++) {
        clock = start + (i * 1000) / 60;
        draw();
        pc?.drawImage(canvas, 0, 0, 1, 1, 0, 0, 1, 1);
        pc?.getImageData(0, 0, 1, 1);
      }
      clock = null;
      return (performance.now() - start) / frames;
    },
    /** The player's centre in client coordinates, and the tile size (for taps). */
    player() {
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ox + cellX(S.p) + tile / 2, y: r.top + oy + cellY(S.p) + tile / 2, tile };
    },
    destroy() {
      stopTheme();
      observer?.disconnect();
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(idleTimer);
      raf = idleTimer = 0;
      L = null;
      dropConfettiCanvas();
      halo?.remove(); halo = null;
    },
  };
}
