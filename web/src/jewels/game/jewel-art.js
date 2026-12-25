// The pictures of the jewels: seven cut gems of our own (heart, drop, navette, baguette, trillion, star, hexagon), each with
// its own silhouette and colour, so none needs its colour to be told apart. A gem is a polygon: its rim, the flat table in
// the middle, and between them the facets, each as bright as it faces the light. The board, the help and the small
// pictures all draw from here.
import { AURORA, chained, colorOf, EMBER, fuseOf, hasTime, hasTreasure, holdsOf, isKey, isLantern, isStone, kindOf, PRISM, THUNDER } from '../core/cells.js';
import { boltPoints, FIRE, flare, noise, strokeBolt, sunrays, VOLT } from './blast-art.js';

const TAU = Math.PI * 2;
/** Light, base and dark tone of each jewel, a to g. */
export const TONES = [null,
  ['#ffb3cd', '#e8306f', '#7a0b38'], ['#ffe0a8', '#ff9326', '#8f3d05'], ['#e6ffa6', '#86cc22', '#33590a'],
  ['#b8fff5', '#16bfb2', '#07534f'], ['#b5caff', '#335fee', '#12236f'], ['#f0dcff', '#ab68f2', '#4c1f85'], ['#ffffff', '#f1dfb0', '#80622c']];

/** The right half of a shape, from the top round to the bottom, and its mirror image. */
const mirrored = (half) => [...half, ...half.filter(([x]) => x).reverse().map(([x, y]) => [-x, y])];
const round = (n, r, from = -Math.PI / 2) => Array.from({ length: n }, (_, k) => { const a = from + (k / n) * TAU, d = typeof r === 'function' ? r(k) : r; return [Math.cos(a) * d, Math.sin(a) * d]; });
/** The rim of each gem, clockwise, around (0, 0) in a circle of 1. */
const RIMS = [null,
  mirrored([[0, -0.5], [0.34, -0.84], [0.72, -0.8], [0.95, -0.42], [0.82, 0.08], [0.44, 0.52], [0, 0.94]]), // heart
  mirrored([[0, -0.99], [0.34, -0.48], [0.68, 0.04], [0.74, 0.46], [0.46, 0.84], [0, 0.96]]), // drop
  [[1.06, 0], [0.6, 0.45], [0, 0.64], [-0.6, 0.45], [-1.06, 0], [-0.6, -0.45], [0, -0.64], [0.6, -0.45]].map(([x, y]) => [(x + y) * Math.SQRT1_2, (y - x) * Math.SQRT1_2]), // navette
  mirrored([[0.36, -0.94], [0.7, -0.62], [0.7, 0.62], [0.36, 0.94]]), // baguette
  mirrored([[0, -0.94], [0.32, -0.62], [0.7, 0.02], [0.96, 0.6], [0.72, 0.82], [0, 0.88]]), // trillion
  round(8, (k) => (k % 2 ? 0.5 : 1)), // star
  round(6, 0.94), // hexagon
];

/** Traces the jewel of a colour (1-7); `to` takes the path (a canvas context). */
export function outline(to, color) {
  RIMS[color].forEach(([x, y], k) => to[k ? 'lineTo' : 'moveTo'](x, y));
  to.closePath();
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** A tone from dark (-1) over the base (0) to light (1). */
function shade([light, base, dark], v) {
  const a = rgb(base), b = rgb(v > 0 ? light : dark), k = Math.min(1, Math.abs(v));
  return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(', ')})`;
}
function gloss(g, x, y, rx, ry, a) {
  const l = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  l.addColorStop(0, `rgba(255, 255, 255, ${a})`); l.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = l; g.beginPath(); g.ellipse(x, y, rx, ry, -0.5, 0, TAU); g.fill();
}
/** A glint of light: four thin rays. */
function glint(g, x, y, r, alpha = 1) {
  g.fillStyle = `rgba(255, 255, 255, ${alpha})`; g.beginPath();
  round(8, (k) => (k % 2 ? r * 0.16 : r)).forEach(([dx, dy], k) => g[k ? 'lineTo' : 'moveTo'](x + dx, y + dy));
  g.closePath(); g.fill();
}
function facet(g, points, fill) {
  g.fillStyle = fill; g.strokeStyle = fill; g.lineWidth = 0.02; g.lineJoin = 'round'; // (the stroke closes the seams between facets)
  g.beginPath(); points.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); g.stroke();
}
const TABLE = 0.54;
/** A cut gem: `tones` of the facet at each edge of the rim. */
function gem(g, rim, tones) {
  const n = rim.length, trace = (k = 1, dy = 0) => { g.beginPath(); rim.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * k, y * k + dy)); g.closePath(); };
  g.lineJoin = 'round';
  g.fillStyle = 'rgba(0, 0, 0, 0.32)'; trace(1, 0.09); g.fill(); // what it stands on
  const inner = rim.map(([x, y]) => [x * TABLE, y * TABLE]);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [x0, y0] = rim[i], [x1, y1] = rim[j], len = Math.hypot(x1 - x0, y1 - y0) || 1;
    // the outward normal against the light from the upper left
    const lit = ((y1 - y0) * -0.5 + (x1 - x0) * 0.86) / len, t = tones(i);
    facet(g, [rim[i], rim[j], inner[i]], shade(t, lit * 0.8 + 0.12));
    facet(g, [rim[j], inner[j], inner[i]], shade(t, lit * 0.62 - 0.14));
    facet(g, [inner[i], inner[j], [0, 0]], shade(t, 0.34 - lit * 0.5 + (i % 2 ? 0.12 : -0.08))); // through the table: the far side, lit the other way round
  }
  g.strokeStyle = 'rgba(255, 255, 255, 0.5)'; g.lineWidth = 0.035; trace(TABLE); g.stroke();
  g.save(); // the light on the table's upper left half
  trace(TABLE); g.clip();
  const shine = g.createLinearGradient(-0.5, -0.5, 0.2, 0.25);
  shine.addColorStop(0, 'rgba(255, 255, 255, 0.85)'); shine.addColorStop(0.55, 'rgba(255, 255, 255, 0.28)'); shine.addColorStop(0.56, 'rgba(255, 255, 255, 0)');
  g.fillStyle = shine; g.fillRect(-1, -1, 2, 2);
  g.restore();
  g.strokeStyle = shade(tones(0), -1); g.globalAlpha = 0.8; g.lineWidth = 0.065; trace(); g.stroke(); g.globalAlpha = 1;
}
function body(g, color) {
  gem(g, RIMS[color], () => TONES[color]);
  const [x, y] = RIMS[color].reduce((a, b) => (b[0] + b[1] * 1.2 < a[0] + a[1] * 1.2 ? b : a)); // where the light comes from
  glint(g, x * 0.72, y * 0.72, 0.3, 0.95);
}
function prism(g, spin) { // a round gem with every colour in its facets, turning
  const rim = round(14, 0.8, spin);
  gem(g, rim, (i) => TONES[(i >> 1) + 1]);
  gloss(g, 0, 0, 0.42, 0.42, 0.95);
  glint(g, -0.45, -0.5, 0.36);
}
function stone(g, hits) {
  const fill = g.createLinearGradient(0, -1, 0, 1);
  fill.addColorStop(0, '#a4acc0'); fill.addColorStop(1, '#535c74');
  g.fillStyle = fill; g.strokeStyle = '#363d50'; g.lineWidth = 0.08;
  g.beginPath(); g.roundRect(-0.9, -0.86, 1.8, 1.76, 0.42); g.fill(); g.stroke();
  gloss(g, -0.35, -0.55, 0.5, 0.22, 0.45);
  g.strokeStyle = 'rgba(38, 44, 60, 0.85)'; g.lineWidth = 0.09; g.lineCap = 'round'; g.lineJoin = 'round';
  // the fewer hits it still takes, the more cracks
  if (hits < 3) { g.beginPath(); g.moveTo(-0.2, -0.8); g.lineTo(0.05, -0.3); g.lineTo(-0.25, 0.05); g.stroke(); }
  if (hits < 2) { g.beginPath(); g.moveTo(-0.25, 0.05); g.lineTo(0.2, 0.3); g.lineTo(0.1, 0.84); g.moveTo(0.05, -0.3); g.lineTo(0.55, -0.15); g.lineTo(0.85, -0.35); g.stroke(); }
}
function key(g) {
  const path = () => { g.beginPath(); g.arc(0, -0.46, 0.34, 0, TAU); g.moveTo(0, -0.12); g.lineTo(0, 0.82); g.moveTo(0, 0.74); g.lineTo(0.36, 0.74); g.moveTo(0, 0.4); g.lineTo(0.3, 0.4); g.stroke(); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = '#6b4300'; g.lineWidth = 0.42; path();
  g.strokeStyle = '#ffcf4d'; g.lineWidth = 0.25; path();
  g.strokeStyle = 'rgba(255, 255, 255, 0.7)'; g.lineWidth = 0.07; g.beginPath(); g.arc(-0.02, -0.48, 0.34, Math.PI * 0.95, Math.PI * 1.6); g.stroke();
}
/** The rim as a path, `k` times as large. */
const rimPath = (g, color, k = 1) => { g.beginPath(); RIMS[color].forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * k, y * k)); g.closePath(); };
/** The point of the rim at `at` (0 to 1, once round). */
function onRim(color, at) {
  const rim = RIMS[color], p = (((at % 1) + 1) % 1) * rim.length, i = Math.floor(p), [x0, y0] = rim[i], [x1, y1] = rim[(i + 1) % rim.length], k = p - i;
  return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
}
function halo(g, r, color, a) {
  const l = g.createRadialGradient(0, 0, 0.45, 0, 0, r);
  l.addColorStop(0, `rgba(${color}, ${a})`); l.addColorStop(1, `rgba(${color}, 0)`);
  g.fillStyle = l; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
}
/** Flames that lick up around the jewel. t in seconds. */
function flames(g, color, t, [core, middle, edge], n = 13) {
  for (const [size, tone, a] of [[1, edge, 0.95], [0.66, middle, 1], [0.34, core, 0.95]]) {
    g.fillStyle = `rgba(${tone}, ${a})`; g.beginPath();
    for (let k = 0; k < n; k++) {
      const [x, y] = onRim(color, k / n + 0.02), up = 0.62 - y * 0.42; // longer at the top, none below
      if (up < 0.4) continue;
      const flick = 0.5 + 0.5 * Math.sin(t * (5 + noise(k) * 4) + k * 2.4), h = (0.16 + 0.62 * up * (0.45 + 0.55 * flick)) * size, w = 0.25 * (0.7 + 0.3 * size);
      const bx = x * 0.93, by = y * 0.93, tipX = bx + x * 0.2 * size + 0.1 * Math.sin(t * 4 + k * 1.7), tipY = by - h + y * 0.12;
      g.moveTo(bx - w, by + 0.05); g.quadraticCurveTo(bx - w * 0.9, by - h * 0.45, tipX, tipY); g.quadraticCurveTo(bx + w * 0.9, by - h * 0.35, bx + w, by + 0.05); g.quadraticCurveTo(bx, by + 0.2, bx - w, by + 0.05);
    }
    g.fill();
  }
}
/** The jewel glows from within, as if it were molten: its colour stays at the rim. */
function molten(g, color, t, [core, middle, edge]) {
  const p = 0.5 + 0.5 * Math.sin(t * 3.1);
  g.save(); rimPath(g, color, 0.95); g.clip();
  const l = g.createRadialGradient(0, 0.12, 0, 0, 0.12, 0.66 + 0.1 * p);
  l.addColorStop(0, `rgba(${core}, 1)`); l.addColorStop(0.3, `rgba(${core}, 0.85)`); l.addColorStop(0.58, `rgba(${middle}, 0.75)`); l.addColorStop(1, `rgba(${edge}, 0)`);
  g.fillStyle = l; g.fillRect(-1.1, -1.1, 2.2, 2.2);
  g.restore();
}
/** Lightning inside the jewel, from its heart to the rim, and arcs that jump along the outside. It changes shape by itself. */
function charged(g, color, t, colors, inside) {
  const beat = t * 7;
  g.save(); rimPath(g, color, 0.97); g.clip();
  for (let k = 0; k < inside; k++) {
    const seed = Math.floor(beat + k * 0.37) * 17 + k * 101, [x, y] = onRim(color, k / inside + 0.07 * Math.sin(t * 0.9 + k));
    strokeBolt(g, boltPoints(0, 0, x * 0.96, y * 0.96, seed, 0.17, 0.26), 0.052, colors);
  }
  flare(g, 0, 0, 0.36 + 0.05 * Math.sin(t * 9), 1, colors[1]);
  g.restore();
  for (let k = 0; k < 3; k++) {
    const seed = Math.floor(beat * 0.8 + k * 0.33) * 23 + k * 57, from = noise(seed), [x0, y0] = onRim(color, from), [x1, y1] = onRim(color, from + 0.16 + 0.08 * noise(seed + 1));
    const points = boltPoints(x0, y0, x1, y1, seed, 0.12, 0.2).map(([x, y]) => { const d = Math.hypot(x, y) || 1; return [x + (x / d) * 0.13, y + (y / d) * 0.13]; });
    strokeBolt(g, points, 0.04, colors, 0.95);
  }
}
/** A Thunder at rest: one thin bolt through the jewel that slowly changes shape, a small light at its heart, and now and then an arc at the rim. */
function thundery(g, color, t, colors) {
  const beat = t * 2.2, seed = Math.floor(beat) * 17 + color, soft = 0.75 + 0.25 * Math.sin((beat % 1) * Math.PI);
  g.save(); rimPath(g, color, 0.9); g.clip();
  const top = onRim(color, 0.08), low = onRim(color, 0.55);
  strokeBolt(g, [...boltPoints(top[0] * 0.85, top[1] * 0.85, 0, 0, seed, 0.13, 0.36), ...boltPoints(0, 0, low[0] * 0.85, low[1] * 0.85, seed + 5, 0.13, 0.36)], 0.05, colors, soft);
  flare(g, 0, 0, 0.26, 0.7 * soft, colors[1]);
  g.restore();
  const turn = Math.floor(t * 1.1), k = (t * 1.1 - turn) / 0.35;
  if (k >= 1) return;
  const from = noise(turn + color * 7), [x0, y0] = onRim(color, from), [x1, y1] = onRim(color, from + 0.14);
  strokeBolt(g, boltPoints(x0 * 1.1, y0 * 1.1, x1 * 1.1, y1 * 1.1, turn * 23, 0.09, 0.2), 0.03, colors, Math.sin(k * Math.PI));
}
/** The curtains of a northern light that drift through the jewel. */
function curtains(g, color, t) {
  g.save(); rimPath(g, color, 0.95); g.clip();
  g.lineCap = 'round'; g.lineWidth = 0.26;
  ['72, 232, 176', '92, 214, 255', '186, 110, 255'].forEach((tone, k) => {
    g.strokeStyle = `rgba(${tone}, 0.72)`; g.beginPath();
    for (let x = -1.1; x <= 1.11; x += 0.2) { const y = -0.42 + k * 0.42 + 0.17 * Math.sin(x * 3.2 + t * 1.6 + k * 1.9); g[x === -1.1 ? 'moveTo' : 'lineTo'](x, y); }
    g.stroke();
  });
  g.restore();
}
/**
 * What charges a special jewel: `under` its body (flames, rays) and over it (the glow within, lightning). `t` in seconds;
 * the pictures that stand still take one moment of it.
 */
export function paintCharge(g, v, t, under) {
  const kind = kindOf(v), color = colorOf(v);
  g.lineJoin = 'round';
  if (kind === PRISM && under) { halo(g, 1.4, '255, 206, 84', 0.75); sunrays(g, 0, 0, 1.5 + 0.1 * Math.sin(t * 2.4), t * 0.35, 1, 14); }
  if (!color) return;
  if (kind === EMBER) { if (under) { halo(g, 1.45, FIRE.ember[2], 0.5 + 0.12 * Math.sin(t * 3.1)); flames(g, color, t, FIRE.ember); } else molten(g, color, t, FIRE.ember); }
  if (kind === THUNDER) { if (under) halo(g, 1.4, VOLT.thunder[0], 0.6 + 0.1 * Math.sin(t * 2.2)); else thundery(g, color, t, VOLT.thunder); }
  if (kind === AURORA) { if (under) { halo(g, 1.5, FIRE.aurora[2], 0.75); flames(g, color, t, FIRE.aurora); } else { curtains(g, color, t); charged(g, color, t, VOLT.aurora, 4); } }
}
/** A band of light that passes over a jewel, `k` from -1 (before it) to 1 (past it). */
export function sheen(g, color, k) {
  g.save(); rimPath(g, color, 0.96); g.clip();
  const c = k * 1.5, l = g.createLinearGradient(c - 0.35, c - 0.35, c + 0.35, c + 0.35);
  l.addColorStop(0, 'rgba(255, 255, 255, 0)'); l.addColorStop(0.5, 'rgba(255, 255, 255, 0.75)'); l.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = l; g.fillRect(-1.1, -1.1, 2.2, 2.2); g.restore();
}
/** A paper lantern with its jewel inside, which lights it in its colour. */
function lantern(g, color) {
  const [light, base, dark] = TONES[color], paper = () => { g.beginPath(); g.ellipse(0, 0, 0.98, 0.84, 0, 0, TAU); };
  g.fillStyle = 'rgba(0, 0, 0, 0.32)'; g.beginPath(); g.ellipse(0, 0.09, 0.98, 0.84, 0, 0, TAU); g.fill();
  const glow = g.createRadialGradient(0, 0.05, 0.1, 0, 0, 1);
  glow.addColorStop(0, '#fffbe6'); glow.addColorStop(0.55, light); glow.addColorStop(1, base);
  g.fillStyle = glow; paper(); g.fill();
  g.save(); paper(); g.clip();
  g.strokeStyle = dark; g.globalAlpha = 0.38; g.lineWidth = 0.05; g.beginPath();
  for (const rx of [0.34, 0.7]) g.ellipse(0, 0, rx, 0.84, 0, 0, TAU);
  g.stroke(); g.restore();
  g.strokeStyle = dark; g.lineWidth = 0.08; paper(); g.stroke();
  g.fillStyle = '#5b3414'; g.strokeStyle = '#ffcf4d'; g.lineWidth = 0.05;
  for (const y of [-0.98, 0.74]) { g.beginPath(); g.roundRect(-0.42, y, 0.84, 0.24, 0.1); g.fill(); g.stroke(); }
  g.save(); g.translate(0, -0.01); g.scale(0.6, 0.6); body(g, color); g.restore();
}
function chain(g, links) {
  for (const turn of links > 1 ? [1, -1] : [1]) for (let k = -2; k <= 2; k++) {
    g.save(); g.translate(k * 0.42, k * 0.42 * turn); g.rotate((Math.PI / 4) * turn);
    g.strokeStyle = '#262b38'; g.lineWidth = 0.2; g.beginPath(); g.ellipse(0, 0, 0.25, 0.13, 0, 0, TAU); g.stroke();
    g.strokeStyle = '#cfd6e6'; g.lineWidth = 0.1; g.beginPath(); g.ellipse(0, 0, 0.25, 0.13, 0, 0, TAU); g.stroke();
    g.restore();
  }
}
function tag(g, draw, fill, line) { // a small round sign at the lower right
  g.save(); g.translate(0.52, 0.52);
  g.fillStyle = fill; g.strokeStyle = line; g.lineWidth = 0.09; g.beginPath(); g.arc(0, 0, 0.44, 0, TAU); g.fill(); g.stroke();
  draw(); g.restore();
}

/** The colour of frost on a well. */
export const ICE = { dark: '#c9ecff', light: '#5fb8ea' };
/** Frost (1 or 2 layers) on the cell whose corner is (x, y), one unit wide. */
export function paintIce(g, x, y, layers, color) {
  g.globalAlpha = layers > 1 ? 0.8 : 0.42; g.fillStyle = color; g.beginPath(); g.roundRect(x + 0.02, y + 0.02, 0.96, 0.96, 0.2); g.fill();
  g.globalAlpha = 0.95; g.strokeStyle = '#ffffff'; g.lineWidth = 0.035; g.lineCap = 'round'; g.beginPath();
  for (const s of [0, 1]) for (let k = 0; k < layers + 1; k++) { const d = 0.14 + k * 0.1, far = s ? 1 - d : d, near = s ? 0.93 : 0.07; g.moveTo(x + far, y + near); g.lineTo(x + near, y + far); }
  g.stroke(); g.globalAlpha = 1;
}

/** A golden brooch with a ruby. */
function treasure(g) {
  const gold = g.createLinearGradient(-0.5, -0.7, 0.5, 0.7);
  gold.addColorStop(0, '#fff3b0'); gold.addColorStop(0.45, '#ffc233'); gold.addColorStop(1, '#a85f07');
  g.fillStyle = gold; g.strokeStyle = '#6b3a04'; g.lineWidth = 0.06; g.lineJoin = 'round';
  g.beginPath(); round(16, (k) => (k % 2 ? 0.56 : 0.72)).forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); g.stroke();
  g.save(); g.scale(0.4, 0.4); gem(g, RIMS[7], () => TONES[1]); g.restore();
  glint(g, -0.36, -0.4, 0.26, 0.95);
}
/** The moment the pictures that stand still show of what charges a special jewel. */
const STILL = 0.4;
/** Paints a cell around (0, 0) with a radius of 1. `t`: the time in seconds, for the special jewels. */
export function paintCell(g, v, t = STILL) {
  const kind = kindOf(v);
  if (isStone(v)) {
    const hits = holdsOf(v);
    if (hits) stone(g, hits);
    // small in its stone, so the cracks are seen; without a hit left it is the treasure alone
    if (hasTreasure(v)) { g.save(); if (hits) g.scale(0.66, 0.66); treasure(g); g.restore(); }
    return;
  }
  if (isKey(v)) { key(g); return; }
  if (kind === PRISM) { paintCharge(g, v, t, true); prism(g, t * 0.55); return; }
  if (!colorOf(v)) return;
  if (isLantern(v)) { lantern(g, colorOf(v)); return; }
  if (kind) paintCharge(g, v, t, true);
  body(g, colorOf(v));
  if (kind) paintCharge(g, v, t, false);
  if (chained(v)) chain(g, holdsOf(v));
  if (hasTime(v)) tag(g, () => { g.strokeStyle = '#10324a'; g.lineWidth = 0.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -0.24); g.lineTo(0, 0); g.lineTo(0.17, 0.1); g.stroke(); }, '#e9f8ff', '#2b7fb0');
  const fuse = fuseOf(v);
  if (fuse) tag(g, () => { // at a real font size, scaled down: a font below a pixel is not drawn everywhere
    g.scale(0.015, 0.015); g.fillStyle = '#ffffff'; g.font = '800 40px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(fuse), 0, 3);
  }, fuse <= 3 ? '#d02a35' : '#3a2140', '#ffffff');
}
