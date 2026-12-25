// The pictures of the jewels: seven silhouettes of our own (flower, drop, leaf, shell, moon, star, cloud), each with its
// colour, so none needs its colour to be told apart. Glossy and rounded like everything in the app. `outline` gives a
// jewel's path around (0, 0) with a radius of 1; the board, the help and the small pictures all draw from here.
import { AURORA, BEACON, chained, colorOf, EMBER, fuseOf, hasTime, holdsOf, isKey, isStone, kindOf, PRISM } from '../core/cells.js';

const TAU = Math.PI * 2;
/** Light, base and dark tone of each jewel, a to g. */
export const TONES = [null,
  ['#ff9cc0', '#e23f7d', '#8c1846'], ['#ffd2a0', '#ff9a4a', '#a8500f'], ['#dcf79a', '#93cf2f', '#456f0c'],
  ['#9df5ea', '#25c4b8', '#0b6d69'], ['#9db8ff', '#3f68ea', '#1b3192'], ['#e6ccff', '#b47cf0', '#6635a3'], ['#ffffff', '#f3e8cf', '#a8946a']];

/** Traces the jewel of a colour (1-7); `to` takes the path (a canvas context or a Path2D). */
export function outline(to, color) {
  if (color === 1) { // petal: five round petals
    for (let k = 0; k <= 120; k++) { const a = (k / 120) * TAU - Math.PI / 2, r = 0.6 + 0.36 * Math.sqrt(Math.abs(Math.cos(2.5 * (a + Math.PI / 2)))); to[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  } else if (color === 2) { // drop
    to.moveTo(0, -0.98);
    to.bezierCurveTo(0.26, -0.5, 0.74, -0.2, 0.74, 0.26);
    to.bezierCurveTo(0.74, 0.7, 0.4, 0.94, 0, 0.94);
    to.bezierCurveTo(-0.4, 0.94, -0.74, 0.7, -0.74, 0.26);
    to.bezierCurveTo(-0.74, -0.2, -0.26, -0.5, 0, -0.98);
  } else if (color === 3) { // leaf, from the lower left to the upper right
    to.moveTo(-0.8, 0.8);
    to.bezierCurveTo(-1.08, -0.14, -0.4, -0.9, 0.84, -0.84);
    to.bezierCurveTo(0.9, 0.4, 0.14, 1.08, -0.8, 0.8);
  } else if (color === 4) { // shell: a fan of five ribs on a small foot
    to.moveTo(-0.24, 0.86);
    to.lineTo(-0.3, 0.6);
    to.quadraticCurveTo(-0.96, 0.34, -0.94, -0.1);
    const at = [[-0.94, -0.1], [-0.68, -0.6], [-0.25, -0.84], [0.25, -0.84], [0.68, -0.6], [0.94, -0.1]];
    for (let k = 1; k < at.length; k++) { const [x0, y0] = at[k - 1], [x1, y1] = at[k]; to.quadraticCurveTo((x0 + x1) * 0.66, (y0 + y1) * 0.62 - 0.08, x1, y1); }
    to.quadraticCurveTo(0.96, 0.34, 0.3, 0.6);
    to.lineTo(0.24, 0.86);
    to.quadraticCurveTo(0, 0.98, -0.24, 0.86);
  } else if (color === 5) { // moon: a fat crescent open to the right
    to.moveTo(0.42, -0.86);
    to.bezierCurveTo(-0.4, -1.16, -1.02, -0.56, -0.96, 0.08);
    to.bezierCurveTo(-0.9, 0.84, -0.06, 1.18, 0.72, 0.62);
    to.bezierCurveTo(0.84, 0.52, 0.76, 0.38, 0.6, 0.4);
    to.bezierCurveTo(-0.02, 0.44, -0.3, -0.24, 0.46, -0.62);
    to.bezierCurveTo(0.6, -0.7, 0.58, -0.82, 0.42, -0.86);
  } else if (color === 6) { // spark: four points, waisted
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 - Math.PI / 2, b = a + Math.PI / 2, m = a + Math.PI / 4;
      if (!k) to.moveTo(Math.cos(a), Math.sin(a));
      to.quadraticCurveTo(Math.cos(m) * 0.42, Math.sin(m) * 0.42, Math.cos(b), Math.sin(b));
    }
  } else { // cloud: three lobes on a flat foot
    to.moveTo(-0.6, 0.62);
    to.bezierCurveTo(-1.08, 0.62, -1.12, -0.06, -0.66, -0.1);
    to.bezierCurveTo(-0.7, -0.82, 0.24, -0.98, 0.42, -0.36);
    to.bezierCurveTo(0.98, -0.5, 1.2, 0.62, 0.6, 0.62);
  }
  to.closePath();
}

function gloss(g, x, y, rx, ry, a) {
  const l = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  l.addColorStop(0, `rgba(255, 255, 255, ${a})`); l.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = l; g.beginPath(); g.ellipse(x, y, rx, ry, -0.5, 0, TAU); g.fill();
}
function body(g, color) {
  const [light, base, dark] = TONES[color];
  g.save();
  g.translate(0, 0.07); g.fillStyle = 'rgba(0, 0, 0, 0.3)'; g.beginPath(); outline(g, color); g.fill(); // what it stands on
  g.restore();
  const fill = g.createLinearGradient(-0.4, -1, 0.4, 1);
  fill.addColorStop(0, light); fill.addColorStop(0.5, base); fill.addColorStop(1, dark);
  g.fillStyle = fill; g.beginPath(); outline(g, color); g.fill();
  g.save();
  g.beginPath(); outline(g, color); g.clip();
  g.scale(0.68, 0.68); // the raised middle
  const top = g.createLinearGradient(0, -1, 0, 1);
  top.addColorStop(0, 'rgba(255, 255, 255, 0.42)'); top.addColorStop(0.55, 'rgba(255, 255, 255, 0.06)'); top.addColorStop(1, 'rgba(0, 0, 0, 0.1)');
  g.fillStyle = top; g.beginPath(); outline(g, color); g.fill();
  g.scale(1 / 0.68, 1 / 0.68);
  gloss(g, -0.3, -0.5, 0.5, 0.3, 0.75);
  g.restore();
  g.strokeStyle = dark; g.globalAlpha = 0.65; g.lineWidth = 0.07; g.lineJoin = 'round'; g.beginPath(); outline(g, color); g.stroke(); g.globalAlpha = 1;
}
function prism(g) { // a round of seven wedges in every colour, turning (see drawJewel)
  for (let k = 0; k < 7; k++) {
    g.fillStyle = TONES[k + 1][1];
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 0.86, (k / 7) * TAU, ((k + 1) / 7) * TAU); g.closePath(); g.fill();
  }
  g.strokeStyle = 'rgba(255, 255, 255, 0.9)'; g.lineWidth = 0.1; g.beginPath(); g.arc(0, 0, 0.86, 0, TAU); g.stroke();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, 0.26, 0, TAU); g.fill();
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
/** What makes a special jewel one, over its own body: a shape as well as a light. */
function mark(g, kind) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  const lines = (color, width) => {
    g.strokeStyle = color; g.lineWidth = width; g.beginPath();
    if (kind === EMBER) { g.arc(0, 0, 0.36, 0, TAU); }
    if (kind === BEACON) { g.moveTo(-0.62, 0); g.lineTo(0.62, 0); g.moveTo(0, -0.62); g.lineTo(0, 0.62); }
    if (kind === AURORA) for (const d of [-0.3, 0, 0.3]) { g.moveTo(-0.55, d + 0.12); g.quadraticCurveTo(-0.2, d - 0.22, 0.05, d); g.quadraticCurveTo(0.3, d + 0.2, 0.55, d - 0.12); }
    g.stroke();
  };
  lines('rgba(30, 14, 0, 0.75)', kind === AURORA ? 0.24 : 0.32);
  lines('#fffbe0', kind === AURORA ? 0.12 : 0.17);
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

/** Paints a cell around (0, 0) with a radius of 1. `spin`: the Prism's turn. */
export function paintCell(g, v, spin = 0) {
  const kind = kindOf(v);
  if (isStone(v)) { stone(g, holdsOf(v)); return; }
  if (isKey(v)) { key(g); return; }
  if (kind === PRISM) { g.save(); g.rotate(spin); prism(g); g.restore(); gloss(g, -0.3, -0.45, 0.45, 0.28, 0.7); return; }
  if (!colorOf(v)) return;
  body(g, colorOf(v));
  if (kind) mark(g, kind);
  if (chained(v)) chain(g, holdsOf(v));
  if (hasTime(v)) tag(g, () => { g.strokeStyle = '#10324a'; g.lineWidth = 0.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -0.24); g.lineTo(0, 0); g.lineTo(0.17, 0.1); g.stroke(); }, '#e9f8ff', '#2b7fb0');
  const fuse = fuseOf(v);
  if (fuse) tag(g, () => { // at a real font size, scaled down: a font below a pixel is not drawn everywhere
    g.scale(0.015, 0.015); g.fillStyle = '#ffffff'; g.font = '800 40px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(fuse), 0, 3);
  }, fuse <= 3 ? '#d02a35' : '#3a2140', '#ffffff');
}
