// Bubbles: the pictures on the tutorial's cards (game/Game.tsx). Each is a short scene that plays in a loop: the aim
// dots, a shot flying (bouncing off a wall or a peg), what it pops and what falls. A line of text under it says the
// rest. With reduced motion, a still frame of the moment before the shot lands.
import { BLAST, BOMB, colorOf, PEG_BAR, ROW, STONE, WILD } from '../core/engine.js';
import { PAD, paintBreaker, paintBreakerBeam, paintBubble, paintSpecial } from './bubble-art.js';
import { COLS, glyph, LITE, reducedMotion } from './renderer.js';

const W = 6, H = 3.6, U = 54; // the scene in bubble units (one bubble = 1), and css pixels per unit
const RH = Math.sqrt(3) / 2;
const LOOP = 4.2; // s: one round of a scene
const SPEED = 7; // of a shot, units per second
const AIM = 0.7; // s: the aim dots show before the shot flies
const SHOT_Y = 3.25; // where shots start: the cannon's mouth

/** The centre of cell `col` of `row` (rows from the top; odd rows sit half a bubble to the right). */
const at = (col, row) => [0.5 + col + (row % 2 ? 0.5 : 0), 0.5 + row * RH];

/** A polyline's length, and the point `d` along it. */
const lengthOf = (pts) => pts.slice(1).reduce((s, p, k) => s + Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1]), 0);
function along(pts, d) {
  for (let k = 1; k < pts.length; k++) {
    const [ax, ay] = pts[k - 1], [bx, by] = pts[k], l = Math.hypot(bx - ax, by - ay);
    if (d <= l) return [ax + ((bx - ax) * d) / l, ay + ((by - ay) * d) / l];
    d -= l;
  }
  return pts[pts.length - 1];
}
/** The point where a shot from `c` must bounce off the line through a, b (shifted `off` toward c) to reach `t`. */
function bounce(c, a, b, t, off) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
  let nx = -dy / l, ny = dx / l;
  if ((c[0] - a[0]) * nx + (c[1] - a[1]) * ny < 0) { nx = -nx; ny = -ny; }
  const ox = a[0] + nx * off, oy = a[1] + ny * off; // a point on the shifted line
  const dist = (t[0] - ox) * nx + (t[1] - oy) * ny, m = [t[0] - 2 * dist * nx, t[1] - 2 * dist * ny]; // t mirrored
  const dc = (c[0] - ox) * nx + (c[1] - oy) * ny, dm = (m[0] - ox) * nx + (m[1] - oy) * ny, f = dc / (dc - dm);
  return [c[0] + (m[0] - c[0]) * f, c[1] + (m[1] - c[1]) * f];
}

/**
 * The scenes. `cells`: [value, col, row, pop?, fall?] (pop / fall: seconds after the shot lands; for the board's own
 * bubbles). `shot`: its colour, its path and when it pops. `extra(g, t, land)`: what else the scene draws.
 */
const SCENES = {
  match: () => ({
    cells: [[4, 0, 0], [2, 1, 0], [1, 2, 0, 0.12], [1, 3, 0, 0.18], [3, 4, 0], [2, 5, 0], [4, 0, 1], [3, 4, 1]],
    shot: { v: 1, path: [[3, SHOT_Y], at(2, 1)], pop: 0.06 },
  }),
  drop: () => ({
    ceiling: true,
    cells: [[3, 0, 0], [2, 1, 0], [1, 2, 0, 0.12], [1, 3, 0, 0.18], [3, 4, 0], [4, 5, 0], [4, 2, 1, null, 0.35], [5, 3, 2, null, 0.4], [4, 2, 2, null, 0.4]],
    shot: { v: 1, path: [[1.2, SHOT_Y], at(1, 1)], pop: 0.06 },
  }),
  swap: () => ({ swap: true, cells: [] }),
  bounce: () => {
    const t = at(1, 1), c = [4.2, SHOT_Y];
    return {
      wall: true,
      cells: [[3, 0, 0], [4, 1, 0], [2, 2, 0, 0.12], [2, 3, 0, 0.18], [5, 4, 0], [3, 5, 0], [5, 4, 1]],
      shot: { v: 2, path: [c, bounce(c, [0.12, 0], [0.12, 1], t, 0.5), t], pop: 0.06 },
    };
  },
  tall: () => {
    const cells = [];
    const pick = [3, 1, 4, 2, 5, 1, 2, 4, 3, 5, 1, 3, 2, 5, 4, 1, 3, 2, 4, 5, 2, 1, 5, 3, 4, 2, 1, 3, 5, 4];
    for (let r = -2; r <= 2; r++) for (let k = 0; k < (r & 1 ? 5 : 6); k++) cells.push([pick[(r + 2) * 6 + k], k, r, r === 2 ? 0.1 + k * 0.08 : null]);
    return { cells, scroll: true };
  },
  stars: () => ({ cells: [], meter: true }),
  stone: () => ({
    ceiling: true,
    cells: [[3, 0, 0], [2, 1, 0], [1, 2, 0, 0.12], [1, 3, 0, 0.18], [4, 4, 0], [3, 5, 0], [STONE, 2, 1, null, 0.35], [4, 3, 2, null, 0.4]],
    shot: { v: 1, path: [[1.2, SHOT_Y], at(1, 1)], pop: 0.06 },
  }),
  blast: () => ({
    cells: [[2, 0, 0], [3, 1, 0], [1, 2, 0, 0.32], [4, 3, 0, 0.32], [2, 4, 0], [3, 5, 0],
      [1, 0, 1], [4, 1, 1, 0.3], [BLAST, 2, 1, 0.12], [3, 3, 1, 0.3], [2, 4, 1], [5, 3, 2, 0.34]],
    shot: { v: 5, path: [[2.5, SHOT_Y], at(2, 2)], pop: 0.34 },
    ring: { cell: [2, 1], at: 0.12, r: 1.6 },
  }),
  breaker: () => ({
    cells: [[3, 0, 0, 0.42], [1, 1, 0, 0.34], [4, 2, 0, 0.26], [ROW + 2, 3, 0, 0.16], [1, 4, 0, 0.26], [3, 5, 0, 0.34],
      [4, 0, 1, null, 0.55], [2, 2, 1, 0.12], [5, 4, 1, null, 0.55]],
    shot: { v: 2, path: [[4.0, SHOT_Y], at(3, 1)], pop: 0.06 },
    bolt: { row: 0, at: 0.16 },
  }),
  wild: () => ({
    cells: [[3, 0, 0], [1, 1, 0, 0.14], [1, 2, 0, 0.1], [WILD, 3, 0, 0.22], [2, 4, 0, 0.32], [2, 5, 0, 0.38], [2, 4, 1, null, 0.6]],
    shot: { v: 1, path: [[2.0, SHOT_Y], at(1, 1)], pop: 0.06 },
  }),
  bomb: () => {
    const c = at(2, 1), cells = [[3, 0, 0], [1, 1, 0], [2, 2, 0], [4, 3, 0], [1, 4, 0], [3, 5, 0], [2, 0, 1], [4, 1, 1], [BOMB, 2, 1, 0.1], [3, 3, 1], [2, 4, 1], [1, 1, 2], [2, 4, 2]];
    for (const cell of cells) if (cell[0] !== BOMB) { const [x, y] = at(cell[1], cell[2]); cell[3] = 0.2 + Math.hypot(x - c[0], y - c[1]) * 0.09; }
    return { cells, shot: { v: 4, path: [[2.5, SHOT_Y], at(2, 2)], pop: 0.24 }, ring: { cell: [2, 1], at: 0.1, r: 3.2 } };
  },
  pegs: () => {
    // a steep bar on the left: the shot goes up-left, strikes its middle and bounces up into the red pair
    const a = [0.7, 1.8], b = [1.14, 3.02], t = at(1, 1), c = [4.2, SHOT_Y];
    return {
      peg: [a, b],
      cells: [[3, 0, 0], [1, 1, 0, 0.12], [1, 2, 0, 0.18], [4, 3, 0], [5, 4, 0], [3, 5, 0]],
      shot: { v: 1, path: [c, bounce(c, a, b, t, 0.5 + PEG_BAR), t], pop: 0.06 },
    };
  },
};

/** A five-pointed star path around (x, y), radius s. */
function starPath(g, x, y, s) {
  g.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? s * 0.45 : s; g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); }
  g.closePath();
}

/**
 * Plays scene `id` on `canvas` in a loop until the canvas leaves the page; while `active()` is false (a card not shown)
 * it waits, and it starts from the beginning each time it is shown again.
 */
export function playScene(canvas, id, active = () => true) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * U * dpr; canvas.height = H * U * dpr;
  canvas.style.width = '100%'; canvas.style.maxWidth = `${W * U}px`; canvas.style.height = 'auto'; // shrinks with its card
  const g = canvas.getContext('2d');
  const make = SCENES[id];
  if (!g || !make) return;
  const sc = make();
  const pics = new Map();
  const pic = (v) => {
    let p = pics.get(v);
    if (p) return p;
    const px = Math.ceil(2 * 0.46 * PAD * U * dpr) + 2;
    p = document.createElement('canvas'); p.width = p.height = px;
    const q = p.getContext('2d');
    if (q) {
      const h = px / 2, rr = (px / 2 - 1) / PAD, col = colorOf(v);
      if (v === STONE || v === BLAST || v === WILD || v === BOMB) paintSpecial(q, v === STONE ? 'stone' : v === BLAST ? 'blast' : v === BOMB ? 'bomb' : 'wild', h, rr);
      else if (v > ROW) { paintBubble(q, null, LITE[col], h, rr, glyph, col); paintBreakerBeam(q, h, rr, COLS[col]); paintBreaker(q, h, rr, glyph, col, COLS[col]); }
      else paintBubble(q, null, COLS[col], h, rr, glyph, col);
    }
    pics.set(v, p);
    return p;
  };
  const bub = (v, x, y, scale = 1, alpha = 1) => {
    if (alpha <= 0) return;
    const s = 0.46 * PAD * scale;
    g.globalAlpha = alpha; g.drawImage(pic(v), x - s, y - s, 2 * s, 2 * s); g.globalAlpha = 1;
  };
  const shotLen = sc.shot ? lengthOf(sc.shot.path) : 0, land = AIM + shotLen / SPEED;

  /** A bubble that pops `p` s after the shot landed, or falls `f` s after: drawn at time t. */
  const board = (v, x, y, p, f, t) => {
    const s = t - land;
    if (p != null && s >= p) { const k = (s - p) / 0.25; if (k < 1) bub(v, x, y, 1 + 0.45 * k, 1 - k); return; }
    if (f != null && s >= f) { const u = s - f; bub(v, x, y + 9 * u * u, 1, Math.max(0, 1 - u * 1.6)); return; }
    bub(v, x, y);
  };

  function frame(t) {
    g.setTransform(U * dpr, 0, 0, U * dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const fade = t > LOOP - 0.35 ? (LOOP - t) / 0.35 : t < 0.2 ? t / 0.2 : 1;
    g.save(); g.globalAlpha = 1;
    if (sc.ceiling) { g.fillStyle = 'rgba(150, 160, 190, 0.5)'; g.fillRect(0, 0, W, 0.08); }
    if (sc.wall) { g.fillStyle = 'rgba(150, 160, 190, 0.45)'; g.fillRect(0, 0, 0.12, H); }
    if (sc.peg) { // a metal bar with a bolt at each end, as in the game
      const [[ax, ay], [bx, by]] = sc.peg;
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(0, 0, 0, 0.3)'; g.lineWidth = 2 * PEG_BAR + 0.06; g.beginPath(); g.moveTo(ax, ay + 0.08); g.lineTo(bx, by + 0.08); g.stroke();
      g.strokeStyle = '#c8cfdf'; g.lineWidth = 2 * PEG_BAR; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
      for (const [x, y] of sc.peg) { g.fillStyle = '#1a1e2b'; g.beginPath(); g.arc(x, y, PEG_BAR * 0.7, 0, Math.PI * 2); g.fill(); }
    }
    let dy = 0;
    if (sc.scroll) { // the bottom row clears, then the view moves down a row and the next rows come into sight
      const s = t - 1.6;
      dy = s <= 0 ? 0 : s >= 0.6 ? RH : RH * (1 - Math.cos((s / 0.6) * Math.PI)) / 2;
    }
    const lt = sc.scroll ? t - 1.0 + land : t; // the scroll scene has no shot: its row pops at 1.0 s
    for (const [v, col, row, p, f] of sc.cells) { const [x, y] = at(col, row); board(v, x, y + dy, p, f, lt); }
    if (sc.scroll) { // the rows above the screen, faded
      const fg = g.createLinearGradient(0, 0, 0, 1.3);
      fg.addColorStop(0, 'rgba(32, 37, 52, 1)'); fg.addColorStop(1, 'rgba(32, 37, 52, 0)');
      g.fillStyle = fg; g.fillRect(0, 0, W, 1.3);
    }
    if (sc.ring && t >= land + sc.ring.at) { // the blast: a flash and a ring going out
      const k = (t - land - sc.ring.at) / 0.4;
      if (k < 1) {
        const [x, y] = at(...sc.ring.cell), r = sc.ring.r * (0.3 + 0.7 * k);
        const fl = g.createRadialGradient(x, y, 0, x, y, r);
        fl.addColorStop(0, `rgba(255, 245, 200, ${0.9 * (1 - k)})`); fl.addColorStop(0.6, `rgba(255, 170, 60, ${0.45 * (1 - k)})`); fl.addColorStop(1, 'rgba(255, 120, 30, 0)');
        g.fillStyle = fl; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
    }
    if (sc.bolt && t >= land + sc.bolt.at) { // the row breaker's lightning along its row
      const k = (t - land - sc.bolt.at) / 0.45;
      if (k < 1) {
        const y = at(0, sc.bolt.row)[1], n = 14;
        g.lineJoin = 'round'; g.globalAlpha = k < 0.6 ? 1 : (1 - k) / 0.4;
        for (const [w, col] of [[0.3, 'rgba(120, 170, 255, 0.35)'], [0.12, 'rgba(170, 205, 255, 0.85)'], [0.04, '#ffffff']]) {
          g.strokeStyle = col; g.lineWidth = w; g.beginPath();
          for (let i = 0; i <= n; i++) { const x = (i / n) * W, j = i === 0 || i === n ? 0 : Math.sin(i * 12.9 + Math.floor(t * 22) * 7.3) * 0.1; i ? g.lineTo(x, y + j) : g.moveTo(x, y + j); }
          g.stroke();
        }
        g.globalAlpha = 1;
      }
    }
    if (sc.shot) {
      const { v, path, pop } = sc.shot;
      g.fillStyle = 'rgba(200, 208, 228, 0.75)';
      if (t < land) { // the aim dots, then the shot along them
        const gone = t < AIM ? 0 : (t - AIM) * SPEED;
        for (let d = 0.35; d < shotLen; d += 0.28) if (d > gone) { const [x, y] = along(path, d); g.beginPath(); g.arc(x, y, 0.045, 0, Math.PI * 2); g.fill(); }
      }
      // the cannon's mouth
      const [cx] = path[0];
      g.fillStyle = 'rgba(70, 78, 104, 0.9)'; g.beginPath(); g.arc(cx, SHOT_Y + 0.55, 0.5, Math.PI, 0); g.fill();
      if (t < AIM) bub(v, cx, SHOT_Y);
      else { const [x, y] = along(path, Math.min(shotLen, (t - AIM) * SPEED)); board(v, x, y, pop, null, t); }
    }
    if (sc.swap) { // the cannon's bubble and the next one trade places, and back
      const k = (s0, s1) => (t < s0 ? 0 : t > s1 ? 1 : (1 - Math.cos(((t - s0) / (s1 - s0)) * Math.PI)) / 2);
      const p = k(0.9, 1.3) - k(2.6, 3.0), a = [2.0, 2.3], b = [4.0, 2.3];
      const lerp = (u) => [a[0] + (b[0] - a[0]) * u, a[1] - Math.sin(u * Math.PI) * 0.7];
      g.fillStyle = 'rgba(70, 78, 104, 0.9)'; g.beginPath(); g.arc(a[0], a[1] + 0.75, 0.62, Math.PI, 0); g.fill();
      g.strokeStyle = 'rgba(200, 208, 228, 0.6)'; g.lineWidth = 0.06; g.lineCap = 'round';
      g.beginPath(); g.arc(3, 2.6, 1.15, Math.PI * 1.2, Math.PI * 1.8); g.stroke();
      g.beginPath(); g.arc(3, 1.9, 1.15, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
      const [x1, y1] = lerp(p), [x2, y2] = lerp(1 - p);
      bub(1, x1, y1, 1.1); bub(2, x2, 2 * 2.3 - y2 + 0.0, 0.85);
    }
    if (sc.meter) { // points fill the bar; the bubbles left fly up and add theirs; each star fills when reached
      const x0 = 0.5, x1 = 5.5, y = 2.4, marks = [0.3, 0.55, 0.85];
      const tosses = [1.9, 2.25, 2.6];
      let fill = Math.min(0.62, Math.max(0, (t - 0.3) / 1.4) * 0.62);
      for (const s of tosses) if (t > s + 0.25) fill += 0.1;
      g.fillStyle = 'rgba(255, 255, 255, 0.1)'; g.beginPath(); g.roundRect(x0, y - 0.13, x1 - x0, 0.26, 0.13); g.fill();
      const fl = g.createLinearGradient(x0, 0, x1, 0); fl.addColorStop(0, '#f6b73c'); fl.addColorStop(1, '#ffd76a');
      g.fillStyle = fl; g.beginPath(); g.roundRect(x0, y - 0.13, Math.max(0.26, (x1 - x0) * fill), 0.26, 0.13); g.fill();
      marks.forEach((m, k) => {
        const x = x0 + (x1 - x0) * m, on = fill >= m;
        g.fillStyle = on ? '#b5741c' : 'rgba(200, 208, 228, 0.5)'; g.fillRect(x - 0.03, y - 0.5, 0.06, 0.65);
        for (let i = 0; i <= k; i++) {
          starPath(g, x + (i - k / 2) * 0.32, y - 0.72, 0.16);
          if (on) { g.fillStyle = '#f6b73c'; g.fill(); } else { g.strokeStyle = 'rgba(200, 208, 228, 0.7)'; g.lineWidth = 0.04; g.stroke(); }
        }
      });
      tosses.forEach((s, k) => { // a bubble left in the cannon flies up: +500
        const u = t - s;
        if (u < 0) { bub([3, 4, 2][k], 1.0 + k * 0.45, 3.2, 0.7); return; }
        if (u > 0.9) return;
        const x = 1.0 + k * 0.45 + u * 2.2, yy = 3.2 - 3.4 * u + 2.6 * u * u;
        bub([3, 4, 2][k], x, yy, 0.7, 1 - u);
        g.globalAlpha = Math.min(1, 1.6 * (1 - u)); g.fillStyle = '#ffd76a'; g.font = 'bold 0.36px sans-serif'; g.textAlign = 'center';
        g.fillText('+500', x, yy - 0.45); g.globalAlpha = 1;
      });
    }
    g.restore();
    if (fade < 1) { g.globalCompositeOperation = 'destination-out'; g.fillStyle = `rgba(0, 0, 0, ${1 - fade})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  }

  if (reducedMotion) { frame(sc.shot ? Math.max(0, land - 0.12) : sc.meter ? LOOP - 0.6 : 1.4); return; }
  let t0 = -1;
  frame(0);
  const tick = () => {
    if (!canvas.isConnected) return;
    if (!active()) t0 = -1;
    else { if (t0 < 0) t0 = performance.now(); frame(((performance.now() - t0) / 1000) % LOOP); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
