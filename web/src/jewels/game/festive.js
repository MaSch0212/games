// Jewels: a holiday's looks on the board (shared/holiday.ts says which it is; Pim's outfit comes with him). Little of it,
// and only on the tray's frame and on Pim's ledge, never over a cell: something along the frame's top edge, something on
// the ledge and one thing at the ledge's free end. It stands still and is painted once, with the tray (renderer.js), so
// it takes no battery. Units: a cell = 1.
import { cobweb, egg, googly, heart, pumpkin } from '../../bubbles/game/festive.js';

const TAU = Math.PI * 2;
const PARTY = ['#ff5c5c', '#ffd23f', '#5ed39a', '#5aa9ff', '#ff7eb6'], GOLD = ['#ffd166', '#e6eaf3', '#c9962c'], SNOW = 'rgba(243, 248, 255, 0.96)';
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** `n` places along the frame's top edge, clear of its round corners. */
const along = (w, n, draw) => { for (let i = 0; i < n; i++) draw(0.5 + ((i + 0.5) / n) * (w - 1), i); };

function star(c, x, y, r) {
  c.beginPath();
  for (let p = 0; p < 10; p++) { const a = -Math.PI / 2 + (p * Math.PI) / 5, q = p % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath(); c.fill();
}
function flower(c, x, y, r, color) {
  c.fillStyle = color;
  for (let p = 0; p < 5; p++) { const a = (p / 5) * TAU - Math.PI / 2; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.5, 0, TAU); c.fill(); }
  c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(x, y, r * 0.38, 0, TAU); c.fill();
}
/** Snow lying from x0 to x1 on an edge at y: `high` above it, hanging over it by up to `over`. */
function snow(c, x0, x1, y, high, over, seed) {
  const n = Math.max(6, Math.round((x1 - x0) * 1.6)), step = (x1 - x0) / n;
  c.fillStyle = SNOW; c.beginPath(); c.moveTo(x0, y);
  for (let i = 0; i < n; i++) c.quadraticCurveTo(x0 + (i + 0.5) * step, y - high * (0.9 + 1.1 * hash(i, seed)), x0 + (i + 1) * step, y - (i === n - 1 ? 0 : high * 0.55));
  for (let i = n - 1; i >= 0; i--) c.quadraticCurveTo(x0 + (i + 0.5) * step, y + over * (0.5 + 1.5 * hash(i, seed + 1)), x0 + i * step, y + (i ? over * 0.3 : 0));
  c.closePath(); c.fill();
}
/** Confetti or petals lying on the ledge. */
function strewn(c, x0, x1, y, n, colors, petals) {
  for (let i = 0; i < n; i++) {
    c.save(); c.translate(x0 + ((i + hash(i, 3)) / n) * (x1 - x0), y - 0.015 + 0.11 * hash(i, 4)); c.rotate(hash(i, 5) * 6); c.scale(1, 0.6);
    c.fillStyle = colors[i % colors.length]; c.beginPath();
    if (petals || i % 3 === 0) c.ellipse(0, 0, petals ? 0.08 : 0.045, 0.045, 0, 0, TAU); else c.rect(-0.05, -0.028, 0.1, 0.056);
    c.fill(); c.restore();
  }
}
function tree(c, x, y) {
  c.fillStyle = '#7a4f2c'; c.fillRect(x - 0.05, y - 0.14, 0.1, 0.14);
  for (const [top, wide, low] of [[0.46, 0.34, 0.12], [0.68, 0.27, 0.34], [0.88, 0.19, 0.56]]) {
    c.fillStyle = '#2f7d4a'; c.beginPath(); c.moveTo(x, y - top); c.lineTo(x + wide, y - low); c.quadraticCurveTo(x, y - low + 0.07, x - wide, y - low); c.closePath(); c.fill();
    c.strokeStyle = SNOW; c.lineWidth = 0.03; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - wide * 0.45, y - low - (top - low) * 0.5); c.lineTo(x - wide * 0.8, y - low - 0.05); c.stroke();
  }
  [[-0.16, 0.2], [0.13, 0.23], [-0.04, 0.38], [0.1, 0.46], [-0.06, 0.6]].forEach(([dx, up], i) => { c.fillStyle = PARTY[i]; c.beginPath(); c.arc(x + dx, y - up, 0.035, 0, TAU); c.fill(); });
  c.fillStyle = '#ffd23f'; star(c, x, y - 0.88, 0.09);
}
function rocket(c, x, y) {
  c.save(); c.translate(x, y); c.rotate(0.16);
  c.strokeStyle = '#b98a56'; c.lineWidth = 0.035; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -0.5); c.stroke();
  c.fillStyle = '#d9333f'; c.fillRect(-0.09, -0.72, 0.18, 0.4);
  c.fillStyle = '#ffd166'; c.fillRect(-0.09, -0.6, 0.18, 0.06); c.fillRect(-0.09, -0.46, 0.18, 0.06);
  c.beginPath(); c.moveTo(-0.13, -0.72); c.lineTo(0.13, -0.72); c.lineTo(0, -0.92); c.closePath(); c.fill();
  c.restore();
}
function balloon(c, x, y, dx, up, color) {
  c.strokeStyle = 'rgba(200, 205, 220, 0.8)'; c.lineWidth = 0.02; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - dx * 0.4, y - up * 0.4, x + dx, y - up + 0.17); c.stroke();
  c.fillStyle = color; c.beginPath(); c.ellipse(x + dx, y - up, 0.15, 0.18, 0, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.45)'; c.beginPath(); c.ellipse(x + dx - 0.05, y - up - 0.07, 0.03, 0.05, 0.5, 0, TAU); c.fill();
}

/** What a holiday does to the board: `frame(c, w)` its top edge (w wide), `ledge(c, x0, x1, y)` along the ledge, `prop(c, x, y)` at its free end. */
const DECO = {
  christmas: {
    frame: (c, w) => snow(c, 0.3, w - 0.3, 0.13, 0.06, 0.05, 1),
    ledge: (c, x0, x1, y) => snow(c, x0, x1, y + 0.03, 0.05, 0.06, 7),
    prop: tree,
  },
  newyear: {
    frame: (c, w) => along(w, 9, (x, i) => { c.fillStyle = GOLD[i % 3]; star(c, x, 0.14, i % 2 ? 0.07 : 0.095); }),
    ledge: (c, x0, x1, y) => strewn(c, x0, x1, y, 22, [...GOLD, '#ff7eb6', '#5aa9ff']),
    prop: rocket,
  },
  carnival: {
    frame: (c, w) => along(w, 15, (x, i) => { c.fillStyle = PARTY[i % 5]; c.beginPath(); c.moveTo(x - 0.1, 0.05); c.lineTo(x + 0.1, 0.05); c.lineTo(x, 0.23); c.closePath(); c.fill(); }),
    ledge: (c, x0, x1, y) => strewn(c, x0, x1, y, 26, PARTY),
    prop: (c, x, y) => { balloon(c, x, y, -0.17, 0.66, PARTY[3]); balloon(c, x, y, 0.17, 0.6, PARTY[1]); balloon(c, x, y, 0, 0.82, PARTY[0]); },
  },
  valentine: {
    frame: (c, w) => along(w, 9, (x, i) => { c.fillStyle = i % 2 ? '#ff7eb6' : '#e0435e'; heart(c, x, 0.17, 0.1); c.fill(); }),
    ledge: (c, x0, x1, y) => strewn(c, x0, x1, y, 18, ['#e0435e', '#ff9ec4'], true),
    prop: (c, x, y) => {
      c.fillStyle = '#e0435e'; heart(c, x, y - 0.13, 0.36); c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.4)'; c.beginPath(); c.ellipse(x - 0.13, y - 0.33, 0.06, 0.035, -0.6, 0, TAU); c.fill();
    },
  },
  aprilfools: { frame: (c, w) => googly(c, w / 2, 0.14, 0.1), ledge: () => {}, prop: (c, x, y) => googly(c, x, y + 0.12, 0.08) },
  easter: {
    frame: (c, w) => along(w, 7, (x, i) => flower(c, x, 0.14, 0.1, ['#ffd23f', '#ff9ec4', '#9ccbff', '#c9a2ff'][i % 4])),
    ledge: (c, x0, x1, y) => {
      c.lineWidth = 0.035; c.lineCap = 'round';
      const n = Math.round((x1 - x0) * 5);
      for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) / n) * (x1 - x0), a = (hash(i, 2) - 0.5) * 0.12; c.strokeStyle = i % 3 ? '#5fae4a' : '#7cc95a'; c.beginPath(); c.moveTo(x, y + 0.03); c.lineTo(x + a, y - 0.06 - 0.09 * hash(i, 1)); c.stroke(); }
    },
    prop: (c, x, y) => { egg(c, x - 0.17, y - 0.19, 0.3, 0.4, '#ffd23f', '#ff7eb6'); egg(c, x + 0.17, y - 0.16, 0.27, 0.35, '#9ccbff', '#ffffff'); },
  },
  halloween: {
    frame: (c, w) => along(w, 11, (x, i) => { c.fillStyle = ['#ff8a1c', '#7a45a8'][i % 2]; c.beginPath(); c.moveTo(x - 0.1, 0.05); c.lineTo(x + 0.1, 0.05); c.lineTo(x, 0.23); c.closePath(); c.fill(); }),
    ledge: () => {},
    prop: (c, x, y) => pumpkin(c, x, y - 0.2, 0.33),
  },
};
export const DECORATED = Object.keys(DECO);

/** Dresses the board up. `at`: { w: the board's width, tray: the tray's lower edge, ledge: the ledge's top, left: whether Pim stands on the left }. */
export function drawFestive(c, deco, { w, tray, ledge, left }) {
  const d = DECO[deco];
  if (!d) return;
  c.save(); d.frame(c, w); d.ledge(c, 0.16, w - 0.16, ledge); d.prop(c, left ? w - 0.75 : 0.75, ledge); c.restore();
  if (deco === 'halloween') { c.save(); if (left) cobweb(c, w - 0.3, tray, -1, 1, 0.55); else cobweb(c, 0.3, tray, 1, 1, 0.55); c.restore(); }
}
