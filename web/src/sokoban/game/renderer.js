// The animated board. A move of the drawing, animation and confetti code of the former sokoban.js.
import { K, pressedPlates, doorOpen, keysHeld, pullsHeld, DIRS, DIR_LIST } from '../core/engine.js';
import { use, drawWall, drawIce, drawArrow, drawHole, drawFilled, drawCrumble, drawPlate, drawLatch, drawDoor, drawTele, drawFence, drawSticky, drawPaint, drawKey, drawLock, drawKeysHeld, drawMagnet, drawPullsHeld, drawExit, drawBelt, drawDeflect, drawBoxTele, drawEmitter, drawBeam, drawTarget, drawBox, drawPlayer, drawTip } from './paint.js';

const REDUCED = !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
const MOVE_MS = REDUCED ? 0 : 110;
const now = () => performance.now();
const ease = (p) => 1 - Math.pow(1 - p, 3);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, p) => a + (b - a) * p;

export const reducedMotion = REDUCED;

/** Draws a level on `canvas`, sized to fit `stage`. Does nothing visible without a 2D context. */
export function createRenderer(canvas, stage) {
  const ctx = canvas.getContext('2d');
  let L = null, S = null, tile = 32, inside = new Set(), won = false, stuck = false;
  let anim = null;  // { t0, dur, total, path, pEnd, tele, box }
  let pop = null;   // { t0, k }
  let introT0 = 0, particles = [], raf = 0;
  let tip = null;   // from findTip (core/hint.js), drawn until cleared
  const cellX = (k) => (k % L.w) * tile;
  const cellY = (k) => ((k / L.w) | 0) * tile;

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

function startAnim(ev) {
  if (!MOVE_MS) { anim = null; return; }
  const dist = Math.max(ev.path.length - 1, ev.box ? ev.box.path.length - 1 : 0);
  const dur = MOVE_MS * Math.min(3, 1 + (dist - 1) * 0.5);
  anim = { t0: now(), dur, total: dur + (ev.teleport || ev.btele ? 160 : 0), path: ev.path, pEnd: ev.to, tele: ev.teleport, box: ev.box };
}

// The point at fraction sp (0-1) of the way along a path of cells (belts can turn a move round a corner): [x, y] of the
// cell's top left corner.
function along(path, sp) {
  if (path.length < 2) return [cellX(path[0]), cellY(path[0])];
  const f = sp * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), r = f - i;
  return [lerp(cellX(path[i]), cellX(path[i + 1]), r), lerp(cellY(path[i]), cellY(path[i + 1]), r)];
}

function spawnConfetti(stars) {
  const colors = ['#ffb547', '#5ed39a', '#5aa9ff', '#ff7b9c', '#e8ebf3'];
  const cx = canvas.clientWidth / 2, cy = canvas.clientHeight / 2;
  const n = 30 + stars * 30;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 380;
    particles.push({
      x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 150,
      rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
      size: 4 + Math.random() * 5, color: colors[i % colors.length], t0: now(), life: 1100 + Math.random() * 600,
    });
  }
}

function resize() {
  if (!L) return;
  tile = Math.max(12, Math.min(64, Math.floor(Math.min(stage.clientWidth / L.w, stage.clientHeight / L.h))));
  const dpr = window.devicePixelRatio || 1;
  const cw = tile * L.w, ch = tile * L.h;
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  canvas.width = cw * dpr;
  canvas.height = ch * dpr;
  draw();
}

function kick() {
  if (!raf) raf = requestAnimationFrame(frame);
}

function frame() {
  raf = 0;
  const t = now();
  if (anim && t - anim.t0 >= anim.total) anim = null;
  if (pop && t - pop.t0 >= 300) pop = null;
  particles = particles.filter((p) => t - p.t0 < p.life);
  draw();
  if (anim || pop || particles.length || t - introT0 < 400 || (tip && !REDUCED)) kick(); // a tip breathes
}

function draw() {
  if (!L || !ctx) return;
  use(ctx);
  const dpr = window.devicePixelRatio || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const t = tile;
  const tNow = now();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  const intro = Math.min(1, (tNow - introT0) / 400);
  if (intro < 1) {
    const e = ease(intro);
    ctx.globalAlpha = e;
    ctx.translate(canvas.clientWidth / 2, canvas.clientHeight / 2);
    ctx.scale(0.92 + 0.08 * e, 0.92 + 0.08 * e);
    ctx.translate(-canvas.clientWidth / 2, -canvas.clientHeight / 2);
  }
  const pr = pressedPlates(L, S);
  const home = L.exits.length > 0 && L.targets.every((q) => S.bp.some((c, i) => c === q.pos && S.bc[i] === q.col)); // exits light up

  for (let y = 0; y < L.h; y++) {
    for (let x = 0; x < L.w; x++) {
      const k = y * L.w + x;
      const px = x * t, py = y * t;
      const kind = L.kind[k];
      if (kind === K.WALL) { drawWall(px, py, t); if (L.emit[k] >= 0) drawEmitter(px, py, t, L.emit[k]); continue; }
      if (!inside.has(k)) continue;
      if (kind === K.ICE) drawIce(px, py, t, x + y);
      else {
        ctx.fillStyle = (x + y) % 2 ? '#222838' : '#1f2433';
        ctx.fillRect(px, py, t, t);
      }
      if (S.fl.includes(k)) drawFilled(px, py, t);
      else if (kind === K.HOLE) drawHole(px, py, t);
      else if (kind === K.CRUMB) { if (S.it.includes(k)) drawHole(px, py, t); else drawCrumble(px, py, t); }
      else if (kind === K.ARROW) drawArrow(px, py, t, L.aux[k]);
      else if (kind === K.PLATE) drawPlate(px, py, t, L.aux[k], pr[L.aux[k]]);
      else if (kind === K.LATCH) drawLatch(px, py, t, L.aux[k], S.it.includes(k));
      else if (kind === K.DOOR) drawDoor(px, py, t, L.aux[k], doorOpen(L, pr, k), L.dmode[k], L.plates[L.aux[k]].length);
      else if (kind === K.TELE) drawTele(px, py, t, L.aux[k]);
      else if (kind === K.BTELE) drawBoxTele(px, py, t, L.aux[k]);
      else if (kind === K.FENCE) drawFence(px, py, t);
      else if (kind === K.BELT) drawBelt(px, py, t, L.aux[k]);
      else if (kind === K.DEFLECT) drawDeflect(px, py, t, L.aux[k]);
      else if (kind === K.KEY) { if (!S.it.includes(k)) drawKey(px, py, t); }
      else if (kind === K.MAGNET) { if (!S.it.includes(k)) drawMagnet(px, py, t); }
      else if (kind === K.LOCK) drawLock(px, py, t, S.it.includes(k));
      if (L.paint[k]) drawPaint(px, py, t, L.paint[k]);
      if (L.exit[k]) drawExit(px, py, t, home);
      if (L.sticky[k]) drawSticky(px, py, t);
      if (L.target[k]) drawTarget(px, py, t, L.target[k] - 1);
    }
  }

  // laser beams: from the emitter to the first box (drawn for the current position)
  if (L.beams.length) {
    for (let k = 0; k < L.n; k++) if (L.emit[k] >= 0) {
      const [dx, dy] = DIRS[DIR_LIST[L.emit[k]]];
      for (let x = (k % L.w) + dx, y = ((k / L.w) | 0) + dy; x >= 0 && y >= 0 && x < L.w && y < L.h; x += dx, y += dy) {
        const c = y * L.w + x;
        if (L.kind[c] === K.WALL || L.kind[c] === K.DOOR) break;
        const blocked = S.bp.includes(c);
        // a box stops the beam at its near edge
        const half = blocked ? (dx + dy > 0 ? [0, 0.12] : [0.88, 1]) : [0, 1];
        drawBeam(x * t, y * t, t, dx === 0, half[0], half[1]);
        if (blocked) break;
      }
    }
  }

  const sp = anim ? ease(clamp01((tNow - anim.t0) / anim.dur)) : 1;
  const mv = anim?.box;
  const matches = (k, col) => L.target[k] === col + 1;
  for (let i = 0; i < S.bp.length; i++) {
    const k = S.bp[i], col = S.bc[i];
    let x = cellX(k), y = cellY(k), scale = 1, shown = col;
    if (mv && !mv.consumed && k === mv.to && col === mv.color) {
      if (mv.jump < 0) [x, y] = along(mv.path, sp);
      else if (tNow - anim.t0 < anim.dur) { [x, y] = along(mv.path, sp); scale = 1 - 0.7 * sp * sp; } // into the box teleporter
      else scale = ease(clamp01((tNow - anim.t0 - anim.dur) / 160)); // and out of its twin
      if (sp < 0.8) shown = mv.was; // painted when it arrives on the paint tile
    }
    if (pop && pop.k === k) scale = 1 + 0.25 * Math.sin(Math.PI * clamp01((tNow - pop.t0) / 300));
    drawBox(x, y, t, shown, matches(k, shown), scale);
  }
  if (mv && mv.consumed) { // box falling into a hole
    const fall = clamp01((sp - 0.5) / 0.5);
    const [bx, by] = along(mv.path, sp);
    drawBox(bx, by, t, mv.color, false, 1 - fall * 0.9, 1 - fall);
  }

  let px = cellX(S.p) + t / 2, py = cellY(S.p) + t / 2, pScale = 1;
  if (anim) {
    const walkDone = clamp01((tNow - anim.t0) / anim.dur);
    if (tNow - anim.t0 < anim.dur || !anim.tele) {
      const [ax, ay] = along(anim.path, sp);
      px = ax + t / 2; py = ay + t / 2;
      if (anim.tele) pScale = 1 - 0.7 * walkDone * walkDone;
    } else {
      pScale = ease(clamp01((tNow - anim.t0 - anim.dur) / 160)); // pop in at the other teleporter
    }
  }
  if (tip && !won && !anim) {
    const c = (k) => [cellX(k) + t / 2, cellY(k) + t / 2];
    const [dx, dy] = DIRS[DIR_LIST[tip.dir & 3]];
    const from = c(tip.from);
    const next = [from[0] + dx * t, from[1] + dy * t];
    const end = tip.kind === 'push' ? c(tip.box.to) : tip.kind === 'walk' ? c(tip.to) : next;
    const pulse = REDUCED ? 1 : 0.5 + 0.5 * Math.sin(tNow / 220);
    drawTip(tip.route.map(c), from, end, tip.kind === 'teleport' ? c(tip.to) : null, t, pulse);
  }
  drawPlayer(px, py, t, pScale);
  if (S.it.length) { drawKeysHeld(px, py, t, keysHeld(L, S)); drawPullsHeld(px, py, t, pullsHeld(L, S)); }
  if (stuck && !won) { // red wash and frame: this position can no longer be solved
    ctx.fillStyle = 'rgba(255, 70, 70, 0.10)';
    ctx.fillRect(0, 0, L.w * t, L.h * t);
    ctx.strokeStyle = '#ff5c5c';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, L.w * t - 3, L.h * t - 3);
  }
  ctx.restore();

  for (const p of particles) {
    const s = (tNow - p.t0) / 1000;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - (tNow - p.t0) / p.life);
    ctx.translate(p.x + p.vx * s, p.y + p.vy * s + 500 * s * s);
    ctx.rotate(p.rot + p.vr * s);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
}

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  observer?.observe(stage);

  return {
    /** A new or restarted level. */
    load(level, state) {
      L = level;
      S = state;
      inside = computeInside();
      anim = pop = null;
      particles = [];
      won = stuck = false;
      tip = null;
      introT0 = REDUCED ? 0 : now();
      resize();
      kick();
    },
    /** The state after a move (with its event, which is animated) or after an undo. */
    show(state, ev) {
      S = state;
      if (ev) {
        startAnim(ev);
        if (ev.box && !ev.box.consumed) {
          const t = L.target[ev.box.to];
          if (t && t - 1 === ev.box.color) pop = { t0: now(), k: ev.box.to };
        }
      } else anim = null;
      kick();
    },
    setStuck(v) { stuck = v; kick(); },
    /** Shows a tip (null hides it). */
    setTip(v) { tip = v; kick(); },
    win(stars) { won = true; if (!REDUCED) spawnConfetti(stars); kick(); },
    /** The player's centre in client coordinates, and the tile size (for taps). */
    player() {
      const r = canvas.getBoundingClientRect();
      return { x: r.left + cellX(S.p) + tile / 2, y: r.top + cellY(S.p) + tile / 2, tile };
    },
    destroy() {
      observer?.disconnect();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      L = null;
    },
  };
}
