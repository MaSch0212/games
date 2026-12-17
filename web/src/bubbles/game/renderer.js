// Bubbles: the board on a canvas. Draws on demand and runs frames only while something moves (a shot, pops, falls,
// the view scrolling). Everything is laid out in level units (one bubble = 1) and scaled to the stage.
import { onThemeChange, theme } from '../../shared/theme';
import { cannonX, cannonY, cellX, cellY, LOW_ROW, MIN_ANGLE, RH, trace, VIEW_ROWS } from '../core/engine.js';

export const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const pixelRatio = () => Math.min(2, window.devicePixelRatio || 1);

const WALL = 0.34; // side walls
const TOP = 0.62; // the centre of the screen's first row, below the ceiling bar
const FOOT = 1.15; // below the cannon's centre
const SPEED = 24; // of a shot, units per second
const RELOAD_MS = 520; // the cannon swapping a colour that left the board
const R = 0.5; // a bubble's radius
// light, base and dark tone of each colour
const COLS = [null,
  ['#ffa0a8', '#e35d6a', '#8f2633'], ['#9ccbff', '#4f9bff', '#1f5aa8'], ['#ffdc97', '#ffb547', '#b5741c'],
  ['#a8f3cc', '#5ed39a', '#1f7a52'], ['#d6c0ff', '#a97cff', '#5f3bb0'], ['#a3f1f8', '#38d0e0', '#13808c']];
const ROOMS = {
  dark: { floor: ['#262d40', '#1b2030'], dot: 'rgba(255, 255, 255, 0.035)', wall: ['#4e5878', '#3f4764'], rim: '#76819f', rimDark: 'rgba(25, 29, 46, 0.55)',
    ceiling: ['#5a6584', '#2f364f'], aim: 'rgba(255, 255, 255, ', base: ['#3f4764', '#232839'], barrel: ['#ffc768', '#c9822a'], fade: '20, 23, 31' },
  light: { floor: ['#e4e8f0', '#d3d9e5'], dot: 'rgba(60, 72, 105, 0.07)', wall: ['#8c97b3', '#7c87a4'], rim: '#b3bcd2', rimDark: 'rgba(40, 48, 75, 0.35)',
    ceiling: ['#9aa4bd', '#6b7592'], aim: 'rgba(40, 48, 75, ', base: ['#7c87a4', '#545e7b'], barrel: ['#ffc768', '#d98a1e'], fade: '216, 221, 232' },
};

/** A small mark inside each colour, so the colours can be told apart without seeing them. */
function glyph(g, c, x, y, s) {
  g.beginPath();
  if (c === 1) g.arc(x, y, s * 0.5, 0, Math.PI * 2);
  else if (c === 2) { g.moveTo(x, y - s * 0.62); g.lineTo(x + s * 0.58, y + s * 0.42); g.lineTo(x - s * 0.58, y + s * 0.42); g.closePath(); }
  else if (c === 3) g.rect(x - s * 0.45, y - s * 0.45, s * 0.9, s * 0.9);
  else if (c === 4) { g.moveTo(x, y - s * 0.65); g.lineTo(x + s * 0.55, y); g.lineTo(x, y + s * 0.65); g.lineTo(x - s * 0.55, y); g.closePath(); }
  else if (c === 5) { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? s * 0.28 : s * 0.66; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); } g.closePath(); }
  else { g.arc(x, y, s * 0.55, 0, Math.PI * 2); g.moveTo(x + s * 0.25, y); g.arc(x, y, s * 0.25, 0, Math.PI * 2, true); }
  g.fill();
}

export function createRenderer(canvas, stage, L) {
  const ctx = canvas.getContext('2d');
  const TW = L.W + 2 * WALL, TH = TOP + VIEW_ROWS * RH + FOOT;
  let C = ROOMS[theme()];
  let scale = 40, frame = 0;
  let st = null; // the state shown
  let view = 0; // the view's top row (animated)
  let aim = null; // degrees, or null
  let flying = null; // { color, path, len, t0, done }
  let effects = []; // pops and falls
  let scroll = null; // { from, to, t0, dur }
  let reload = null; // the cannon swapping a colour that left the board: { from, t0 }
  const sprites = new Map();

  const sx = (x) => WALL + x; // level x to canvas units
  const sy = (y) => TOP + y - view * RH; // level y to canvas units

  function sprite(c, r) {
    const dpr = pixelRatio(), px = Math.ceil(2 * r * scale * dpr) + 2, key = `${c}|${px}`;
    let pic = sprites.get(key);
    if (pic) return pic;
    pic = document.createElement('canvas');
    pic.width = pic.height = px;
    const g = pic.getContext('2d');
    if (g) {
      const h = px / 2, rr = h - 1, [lt, base, dk] = COLS[c];
      const grad = g.createRadialGradient(h - rr * 0.32, h - rr * 0.38, rr * 0.08, h, h, rr);
      grad.addColorStop(0, lt); grad.addColorStop(0.45, base); grad.addColorStop(1, dk);
      g.fillStyle = grad;
      g.beginPath(); g.arc(h, h, rr, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(0, 0, 0, 0.28)'; g.lineWidth = Math.max(1, rr * 0.06);
      g.beginPath(); g.arc(h, h, rr - g.lineWidth / 2, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(0, 0, 0, 0.22)';
      glyph(g, c, h, h + rr * 0.06, rr * 0.42);
      const hl = g.createRadialGradient(h - rr * 0.35, h - rr * 0.42, 0, h - rr * 0.35, h - rr * 0.42, rr * 0.42);
      hl.addColorStop(0, 'rgba(255, 255, 255, 0.75)'); hl.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = hl;
      g.beginPath(); g.ellipse(h - rr * 0.33, h - rr * 0.4, rr * 0.38, rr * 0.26, -0.6, 0, Math.PI * 2); g.fill();
    }
    sprites.set(key, pic);
    return pic;
  }
  function bubble(c, x, y, r = R * 0.98, alpha = 1) {
    if (!c) return;
    const pic = sprite(c, r);
    ctx.globalAlpha = alpha;
    ctx.drawImage(pic, x - r - 1 / scale, y - r - 1 / scale, 2 * r + 2 / scale, 2 * r + 2 / scale);
    ctx.globalAlpha = 1;
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    scale = Math.max(8, Math.min(w / TW, h / TH));
    const dpr = pixelRatio();
    canvas.style.width = `${TW * scale}px`;
    canvas.style.height = `${TH * scale}px`;
    canvas.width = Math.round(TW * scale * dpr);
    canvas.height = Math.round(TH * scale * dpr);
    sprites.clear();
    draw();
  }

  const cy = () => sy(cannonY(view));
  const nextAt = () => ({ x: WALL + 1.0, y: cy() + 0.42, r: 0.36 });

  function drawRoom() {
    const g = ctx.createLinearGradient(0, 0, 0, TH);
    g.addColorStop(0, C.floor[0]); g.addColorStop(1, C.floor[1]);
    ctx.fillStyle = g;
    ctx.fillRect(WALL, 0, L.W, TH);
    // faint dots where bubbles can sit, so the grid can be read
    ctx.fillStyle = C.dot;
    const r0 = Math.floor(view), r1 = Math.ceil(view) + VIEW_ROWS;
    for (let r = Math.max(0, r0); r <= r1; r++) {
      const y = sy(r * RH);
      if (y > cy() - 0.8) break;
      for (let c = 0; c < L.rowW(r); c++) { ctx.beginPath(); ctx.arc(sx(c + 0.5 + (r & 1 ? 0.5 : 0)), y, 0.06, 0, Math.PI * 2); ctx.fill(); }
    }
    // the side walls: stone with a lit inner edge
    for (const x of [0, WALL + L.W]) {
      const w = ctx.createLinearGradient(x, 0, x + WALL, 0);
      w.addColorStop(0, C.wall[x ? 0 : 1]); w.addColorStop(1, C.wall[x ? 1 : 0]);
      ctx.fillStyle = w;
      ctx.fillRect(x, 0, WALL, TH);
      ctx.fillStyle = C.rim;
      ctx.fillRect(x ? x : x + WALL - 0.05, 0, 0.05, TH);
      ctx.fillStyle = C.rimDark;
      ctx.fillRect(x ? x + WALL - 0.04 : x, 0, 0.04, TH);
    }
    // the ceiling, while it is on screen
    const ceil = sy(0) - R;
    if (ceil > -0.3) {
      const cg = ctx.createLinearGradient(0, ceil - 0.2, 0, ceil);
      cg.addColorStop(0, C.ceiling[0]); cg.addColorStop(1, C.ceiling[1]);
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, TW, Math.max(0, ceil));
      ctx.fillStyle = C.rim;
      ctx.fillRect(0, ceil - 0.04, TW, 0.04);
    }
  }

  function drawBoard() {
    if (!st) return;
    const fading = new Set(effects.map((e) => e.cell));
    for (let i = 0; i < L.N; i++) {
      const c = st.cells[i];
      if (!c || fading.has(i)) continue;
      const y = sy(cellY(L, i));
      if (y < -R || y > TH) continue;
      bubble(c, sx(cellX(L, i)), y);
    }
    // the rows above the screen fade out (the notes above the board say how many there are)
    if (sy(0) - R < -0.3) {
      const fg = ctx.createLinearGradient(0, 0, 0, 1.2);
      fg.addColorStop(0, `rgba(${C.fade}, 0.85)`); fg.addColorStop(1, `rgba(${C.fade}, 0)`);
      ctx.fillStyle = fg;
      ctx.fillRect(WALL, 0, L.W, 1.2);
    }
  }

  function drawAim() {
    if (aim == null || flying || !st || st.left === 0) return;
    const tr = trace(L, { ...st, top: view }, aim);
    ctx.fillStyle = `${C.aim}0.55)`;
    let carry = 0.4; // distance to the next dot
    for (let k = 1; k < tr.path.length; k++) {
      const a = tr.path[k - 1], b = tr.path[k];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      let d = carry;
      for (; d < len; d += 0.42) {
        const f = d / len;
        ctx.beginPath(); ctx.arc(sx(a.x + (b.x - a.x) * f), sy(a.y + (b.y - a.y) * f), 0.075, 0, Math.PI * 2); ctx.fill();
      }
      carry = d - len;
    }
    if (tr.cell >= 0) {
      ctx.strokeStyle = `${C.aim}0.7)`; ctx.lineWidth = 0.05; ctx.setLineDash([0.12, 0.1]);
      ctx.beginPath(); ctx.arc(sx(cellX(L, tr.cell)), sy(cellY(L, tr.cell)), R * 0.9, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      bubble(st.cur, sx(cellX(L, tr.cell)), sy(cellY(L, tr.cell)), R * 0.9, 0.28);
    }
  }

  function drawCannon(now) {
    const x = sx(cannonX(L)), y = cy();
    // the base: a stone dome
    const base = ctx.createRadialGradient(x - 0.2, y - 0.2, 0.1, x, y, 0.85);
    base.addColorStop(0, C.base[0]); base.addColorStop(1, C.base[1]);
    ctx.fillStyle = base;
    ctx.beginPath(); ctx.arc(x, y + 0.25, 0.82, Math.PI, 0); ctx.lineTo(x + 0.82, TH); ctx.lineTo(x - 0.82, TH); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.rim;
    ctx.beginPath(); ctx.arc(x, y + 0.25, 0.82, Math.PI * 1.15, Math.PI * 1.55); ctx.arc(x, y + 0.25, 0.77, Math.PI * 1.55, Math.PI * 1.15, true); ctx.fill();
    // the barrel, turned to the aim
    const a = ((aim ?? 90) * Math.PI) / 180;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-a + Math.PI / 2);
    const bg = ctx.createLinearGradient(-0.32, 0, 0.32, 0);
    bg.addColorStop(0, C.barrel[1]); bg.addColorStop(0.45, C.barrel[0]); bg.addColorStop(1, C.barrel[1]);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect(-0.36, -1.15, 0.72, 1.15, 0.12); ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(-0.36, -1.15, 0.72, 0.1);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(-0.2, -1.0, 0.06, 0.8);
    ctx.restore();
    if (!st) return;
    // the bubble in the cannon (waiting until the shot in flight has landed)
    if (!flying && st.left > 0) {
      const t = reload ? (now - reload.t0) / RELOAD_MS : 1;
      if (t >= 1) { reload = null; bubble(st.cur, x, y, R * 0.92); }
      else if (t < 0) bubble(reload.from, x, y, R * 0.92); // until the pops on the board begin
      else {
        // the old colour bursts like a popped bubble, then the new one grows in with a small overshoot
        const a = Math.min(1, t / 0.4);
        if (a < 1) {
          bubble(reload.from, x, y, R * 0.92 * (1 + 0.5 * a), 1 - a);
          ctx.fillStyle = COLS[reload.from][0];
          ctx.globalAlpha = 1 - a;
          for (let k = 0; k < 6; k++) {
            const ang = (k * Math.PI) / 3 + 0.4, d = 0.45 + a * 0.55;
            ctx.beginPath(); ctx.arc(x + Math.cos(ang) * d, y + Math.sin(ang) * d, 0.08 * (1 - a), 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        const g = Math.max(0, (t - 0.3) / 0.7);
        if (g > 0) bubble(st.cur, x, y, R * 0.92 * (g < 0.7 ? (g / 0.7) * 1.12 : 1.12 - 0.12 * ((g - 0.7) / 0.3)));
      }
    }
    // the next bubble and the swap arrows
    const n = nextAt();
    if (st.left > 0 && st.next) {
      bubble(st.next, n.x, n.y, n.r);
      ctx.strokeStyle = `${C.aim}0.6)`; ctx.lineWidth = 0.05;
      ctx.beginPath(); ctx.arc(n.x + 0.45, n.y - 0.05, 0.55, Math.PI * 1.1, Math.PI * 1.55); ctx.stroke();
      const tx = n.x + 0.45 + 0.55 * Math.cos(Math.PI * 1.55), ty = n.y - 0.05 + 0.55 * Math.sin(Math.PI * 1.55);
      ctx.beginPath(); ctx.moveTo(tx + 0.12, ty + 0.02); ctx.lineTo(tx, ty); ctx.lineTo(tx + 0.06, ty + 0.13); ctx.stroke();
    }
    // the shot in flight
    if (flying) {
      const p = at(flying, Math.min(1, (now - flying.t0) / flying.dur));
      bubble(flying.color, sx(p.x), sy(p.y), R * 0.92);
    }
  }

  // the point a fraction f along a path
  function at(fl, f) {
    let d = f * fl.len;
    for (let k = 1; k < fl.path.length; k++) {
      const a = fl.path[k - 1], b = fl.path[k], len = Math.hypot(b.x - a.x, b.y - a.y);
      if (d <= len || k === fl.path.length - 1) { const u = len ? Math.min(1, d / len) : 1; return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; }
      d -= len;
    }
    return fl.path[fl.path.length - 1];
  }

  function drawEffects(now) {
    effects = effects.filter((e) => now - e.t0 < e.dur);
    for (const e of effects) {
      const t = (now - e.t0) / e.dur;
      if (t < 0) { bubble(e.color, sx(e.x), sy(e.y)); continue; }
      if (e.kind === 'pop') {
        bubble(e.color, sx(e.x), sy(e.y), R * (1 + 0.45 * t), 1 - t);
        ctx.fillStyle = COLS[e.color][0];
        ctx.globalAlpha = 1 - t;
        for (let k = 0; k < 6; k++) {
          const a = e.spin + (k * Math.PI) / 3, d = 0.45 + t * 0.6;
          ctx.beginPath(); ctx.arc(sx(e.x + Math.cos(a) * d), sy(e.y + Math.sin(a) * d), 0.08 * (1 - t), 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else {
        const s = (now - e.t0) / 1000;
        bubble(e.color, sx(e.x + e.vx * s), sy(e.y + e.vy * s + 22 * s * s), R * 0.98, Math.min(1, 2.2 * (1 - t)));
      }
    }
  }

  function draw() {
    const now = performance.now();
    if (scroll) {
      const t = Math.min(1, (now - scroll.t0) / scroll.dur);
      if (t >= 0) view = scroll.from + (scroll.to - scroll.from) * (1 - Math.pow(1 - t, 3));
      if (t >= 1) { view = scroll.to; scroll = null; }
    }
    const dpr = pixelRatio();
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    ctx.clearRect(0, 0, TW, TH);
    drawRoom();
    drawBoard();
    drawEffects(now);
    drawAim();
    drawCannon(now);
  }

  function loop() {
    cancelAnimationFrame(frame);
    const tick = () => {
      draw();
      if (flying || effects.length || scroll || reload) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  observer?.observe(stage);
  const offTheme = onThemeChange((th) => { C = ROOMS[th]; sprites.clear(); draw(); });

  return {
    /** Shows a state at once (a new level, undo, restart). */
    load(state) { st = state; view = state.top; flying = null; effects = []; scroll = null; reload = null; resize(); },
    /** Shows a state where nothing moved (a swap). */
    show(state) { st = state; if (!flying) draw(); },
    setAim(deg) { aim = deg == null ? null : Math.min(180 - MIN_ANGLE, Math.max(MIN_ANGLE, deg)); if (!flying) draw(); },
    /**
     * Plays a shot: the flight along `shot.path`, then the pops, the falls and the view moving to the new state.
     * Resolves when the board can be played again.
     */
    play(shot, after) {
      return new Promise((done) => {
        const len = shot.path.reduce((s, p, k) => (k ? s + Math.hypot(p.x - shot.path[k - 1].x, p.y - shot.path[k - 1].y) : 0), 0);
        const flight = reducedMotion ? 0 : (len / SPEED) * 1000;
        flying = { color: shot.color, path: shot.path, len, t0: performance.now(), dur: Math.max(1, flight) };
        loop();
        setTimeout(() => {
          flying = null;
          const now = performance.now();
          st = { ...after, cells: after.cells.slice() };
          if (!reducedMotion) {
            // pops ripple out from where the shot landed; falls start a moment later
            const lx = cellX(L, shot.cell), ly = cellY(L, shot.cell);
            for (const i of shot.popped) {
              const x = cellX(L, i), y = cellY(L, i);
              effects.push({ kind: 'pop', cell: i, color: shot.before[i] || shot.color, x, y, t0: now + Math.hypot(x - lx, y - ly) * 35, dur: 260, spin: Math.random() * 3 });
            }
            const popEnd = shot.popped.length ? 140 : 0;
            for (const i of shot.dropped) {
              effects.push({ kind: 'fall', cell: i, color: shot.before[i], x: cellX(L, i), y: cellY(L, i), t0: now + popEnd + Math.random() * 60, dur: 900, vx: (Math.random() - 0.5) * 1.6, vy: -1 - Math.random() * 2 });
            }
          }
          // the colour coming up left the board: the cannon swaps it, while the pops run
          if (shot.reloaded && !reducedMotion) reload = { from: shot.reloaded, t0: now + 90 };
          const settle = reducedMotion ? 0 : shot.popped.length || shot.dropped.length ? 220 : 0;
          if (after.top !== view) scroll = { from: view, to: after.top, t0: now + settle, dur: reducedMotion ? 1 : 450 };
          loop();
          setTimeout(done, settle + (scroll && !reducedMotion ? 200 : 0));
        }, flight);
      });
    },
    /** What a point on the screen means: { swap } on the next bubble, else the angle to it and whether it is below the cannon. */
    pointAt(clientX, clientY) {
      const b = canvas.getBoundingClientRect();
      const x = ((clientX - b.left) / b.width) * TW, y = ((clientY - b.top) / b.height) * TH;
      const n = nextAt();
      if (Math.hypot(x - n.x, y - n.y) < n.r + 0.3) return { swap: true, deg: null, below: true };
      const dx = x - sx(cannonX(L)), dy = cy() - y;
      return { swap: false, deg: (Math.atan2(Math.max(dy, 0.01), dx) * 180) / Math.PI, below: dy < 0.4 };
    },
    destroy() { cancelAnimationFrame(frame); observer?.disconnect(); offTheme(); },
  };
}

/** Rows above the screen that still hold bubbles. */
export function rowsAbove(L, st) {
  for (let i = 0; i < st.top * L.W; i++) if (st.cells[i]) return st.top - Math.floor(i / L.W);
  return 0;
}
export { LOW_ROW };
