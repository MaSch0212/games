// Bubbles: the picture of one bubble, plain or in a holiday's shape: a shining ornament (Christmas), a disco ball (New
// Year), an egg (Easter), a wrapped candy (Carnival), a chubby heart (Valentine's Day) or a pumpkin (Halloween). The
// colour and the symbol stay, so a bubble reads the same; only the shape changes. Drawn once per colour and size into a
// sprite: `g` its context, (h, h) the bubble's centre and `rr` its radius in the sprite's pixels. A shape may reach a
// little beyond rr (a cap, a wrapper): the sprite has room for that (PAD).
const TAU = Math.PI * 2;
/** How much bigger than a bubble its sprite is, for what a holiday shape puts outside the circle. */
export const PAD = 1.45;

function shade(g, h, rr, [lt, base, dk], fx = 0.32, fy = 0.38) {
  const grad = g.createRadialGradient(h - rr * fx, h - rr * fy, rr * 0.08, h, h, rr * 1.05);
  grad.addColorStop(0, lt); grad.addColorStop(0.45, base); grad.addColorStop(1, dk);
  return grad;
}
function shine(g, x, y, rx, ry, a = 0.75, rot = -0.6) {
  const hl = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  hl.addColorStop(0, `rgba(255, 255, 255, ${a})`); hl.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = hl;
  g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill();
}
function outline(g, rr, a = 0.28) {
  g.strokeStyle = `rgba(0, 0, 0, ${a})`; g.lineWidth = Math.max(1, rr * 0.06); g.stroke();
}
function star(g, x, y, s) { // a four-pointed glint
  g.beginPath(); g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s); g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.fill();
}
function heartPath(g, x, y, s) { // chubby: round lobes, a soft point
  g.beginPath();
  g.moveTo(x, y + s * 0.95);
  g.bezierCurveTo(x - s * 0.55, y + s * 0.55, x - s * 1.12, y + s * 0.15, x - s * 1.0, y - s * 0.38);
  g.bezierCurveTo(x - s * 0.9, y - s * 0.95, x - s * 0.12, y - s * 1.0, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.12, y - s * 1.0, x + s * 0.9, y - s * 0.95, x + s * 1.0, y - s * 0.38);
  g.bezierCurveTo(x + s * 1.12, y + s * 0.15, x + s * 0.55, y + s * 0.55, x, y + s * 0.95);
  g.closePath();
}
function eggPath(g, cx, cy, ew, eh) {
  const top = cy - eh / 2, bot = cy + eh / 2;
  g.beginPath(); g.moveTo(cx, top);
  g.bezierCurveTo(cx + ew * 0.4, top, cx + ew / 2, cy - eh * 0.08, cx + ew / 2, cy + eh * 0.1);
  g.bezierCurveTo(cx + ew / 2, cy + eh * 0.36, cx + ew * 0.28, bot, cx, bot);
  g.bezierCurveTo(cx - ew * 0.28, bot, cx - ew / 2, cy + eh * 0.36, cx - ew / 2, cy + eh * 0.1);
  g.bezierCurveTo(cx - ew / 2, cy - eh * 0.08, cx - ew * 0.4, top, cx, top);
  g.closePath();
}
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Draws bubble colour `c` (cols: its light, base and dark tone) in the shape of holiday `deco` (null: plain). */
export function paintBubble(g, deco, cols, h, rr, glyph, c) {
  const [lt, base, dk] = cols;
  const mark = (y = h + rr * 0.06, s = rr * 0.42, a = 0.22) => { g.fillStyle = `rgba(0, 0, 0, ${a})`; glyph(g, c, h, y, s); };
  switch (deco) {
    case 'christmas': { // a glass ornament: deep shine, a band of gold glitter, a cap and its loop
      const r = rr * 0.94, cy = h + rr * 0.06;
      g.fillStyle = shade(g, h, r, cols, 0.3, 0.3);
      g.beginPath(); g.arc(h, cy, r, 0, TAU); g.fill(); outline(g, rr, 0.3);
      g.save(); g.beginPath(); g.arc(h, cy, r, 0, TAU); g.clip();
      g.fillStyle = 'rgba(255, 224, 130, 0.85)';
      for (let k = 0; k <= 14; k++) { const a = (k / 14) * Math.PI, // the front half only: the glass is not see-through
         x = h + Math.cos(a) * r * 0.98, y = cy + rr * 0.16 + Math.sin(a) * r * 0.16; g.beginPath(); g.arc(x, y, rr * (0.035 + 0.025 * hash(k, c)), 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(255, 220, 120, 0.7)'; g.lineWidth = rr * 0.05;
      g.beginPath(); g.ellipse(h, cy + rr * 0.16, r, r * 0.18, 0, 0, Math.PI); g.stroke();
      g.restore();
      mark(cy - rr * 0.12, rr * 0.36, 0.2);
      shine(g, h - r * 0.36, cy - r * 0.4, r * 0.34, r * 0.22, 0.9);
      g.fillStyle = 'rgba(255, 255, 255, 0.9)'; star(g, h - r * 0.42, cy - r * 0.44, r * 0.16);
      shine(g, h + r * 0.45, cy + r * 0.5, r * 0.16, r * 0.08, 0.35, 0.7); // light from below
      // the cap: a fluted gold crown, and the wire loop above it
      const cw = rr * 0.4, ct = cy - r - rr * 0.14, chh = rr * 0.22;
      const gold = g.createLinearGradient(h - cw / 2, 0, h + cw / 2, 0);
      gold.addColorStop(0, '#8a5a0e'); gold.addColorStop(0.35, '#ffe9a6'); gold.addColorStop(0.6, '#e1aa3a'); gold.addColorStop(1, '#8a5a0e');
      g.fillStyle = gold;
      g.beginPath(); g.moveTo(h - cw / 2, ct + chh); g.lineTo(h - cw * 0.42, ct); g.lineTo(h + cw * 0.42, ct); g.lineTo(h + cw / 2, ct + chh);
      g.quadraticCurveTo(h, ct + chh * 1.35, h - cw / 2, ct + chh); g.fill();
      g.strokeStyle = 'rgba(90, 55, 5, 0.45)'; g.lineWidth = Math.max(1, rr * 0.025);
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(h + k * cw * 0.2, ct + chh * 0.15); g.lineTo(h + k * cw * 0.22, ct + chh * 0.95); g.stroke(); }
      g.strokeStyle = '#d6a640'; g.lineWidth = Math.max(1, rr * 0.05);
      g.beginPath(); g.arc(h, ct - rr * 0.06, rr * 0.1, Math.PI * 0.15, Math.PI * 0.85, true); g.stroke();
      return;
    }
    case 'newyear': { // a disco ball: mirror tiles in the colour, glints
      const r = rr * 0.95;
      g.fillStyle = shade(g, h, r, cols);
      g.beginPath(); g.arc(h, h, r, 0, TAU); g.fill();
      g.save(); g.beginPath(); g.arc(h, h, r, 0, TAU); g.clip();
      const rows = 7;
      for (let i = 0; i < rows; i++) {
        const y0 = -1 + (2 * i) / rows, y1 = y0 + 2 / rows, ym = (y0 + y1) / 2, wRow = Math.sqrt(Math.max(0, 1 - ym * ym));
        const n = Math.max(3, Math.round(9 * wRow));
        for (let j = 0; j < n; j++) {
          const x0 = -wRow + (2 * wRow * j) / n, x1 = x0 + (2 * wRow) / n, v = hash(i * 13 + j, c);
          g.fillStyle = v < 0.25 ? `rgba(255, 255, 255, ${0.35 + 0.3 * v})` : v > 0.8 ? 'rgba(0, 0, 0, 0.18)' : 'rgba(255, 255, 255, 0.06)';
          g.fillRect(h + x0 * r + 1, h + y0 * r + 1, (x1 - x0) * r - 2, (y1 - y0) * r - 2);
        }
      }
      g.restore();
      g.beginPath(); g.arc(h, h, r, 0, TAU); outline(g, rr);
      mark(h + rr * 0.06, rr * 0.4, 0.26);
      g.fillStyle = '#ffffff';
      star(g, h - r * 0.4, h - r * 0.45, r * 0.24); star(g, h + r * 0.48, h + r * 0.2, r * 0.13);
      g.fillStyle = '#ffe6a0'; star(g, h + r * 0.15, h - r * 0.7, r * 0.1);
      return;
    }
    case 'easter': { // a painted egg: a zigzag band and dots
      const ew = rr * 1.62, eh = rr * 2.0;
      eggPath(g, h, h, ew, eh);
      g.fillStyle = shade(g, h, rr, cols); g.fill(); outline(g, rr);
      g.save(); eggPath(g, h, h, ew, eh); g.clip();
      g.strokeStyle = lt; g.lineWidth = rr * 0.12; g.lineJoin = 'round';
      g.beginPath();
      for (let k = 0; k <= 8; k++) { const x = h - ew / 2 + (k * ew) / 8, y = h - rr * 0.42 + (k % 2 ? -rr * 0.12 : rr * 0.06); k ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      g.fillStyle = 'rgba(255, 255, 255, 0.75)';
      for (const [dx, dy] of [[-0.42, 0.55], [0, 0.72], [0.42, 0.55]]) { g.beginPath(); g.arc(h + dx * rr, h + dy * rr, rr * 0.08, 0, TAU); g.fill(); }
      g.restore();
      mark(h + rr * 0.12, rr * 0.36);
      shine(g, h - rr * 0.3, h - rr * 0.48, rr * 0.28, rr * 0.2, 0.7, -0.4);
      return;
    }
    case 'carnival': { // a wrapped candy: a round sweet with stripes, the wrapper twisted on both sides
      const r = rr * 0.8;
      for (const s of [-1, 1]) {
        g.fillStyle = lt; g.strokeStyle = 'rgba(0, 0, 0, 0.25)'; g.lineWidth = Math.max(1, rr * 0.04);
        g.beginPath();
        g.moveTo(h + s * r * 0.85, h - rr * 0.12);
        g.lineTo(h + s * rr * 1.38, h - rr * 0.5);
        g.quadraticCurveTo(h + s * rr * 1.22, h, h + s * rr * 1.38, h + rr * 0.5);
        g.lineTo(h + s * r * 0.85, h + rr * 0.12);
        g.closePath(); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        for (const f of [-0.25, 0, 0.25]) { g.beginPath(); g.moveTo(h + s * r, h + f * rr * 0.3); g.lineTo(h + s * rr * 1.3, h + f * rr * 1.4); g.stroke(); }
      }
      g.fillStyle = shade(g, h, r, cols);
      g.beginPath(); g.arc(h, h, r, 0, TAU); g.fill(); outline(g, rr);
      g.save(); g.beginPath(); g.arc(h, h, r, 0, TAU); g.clip();
      g.strokeStyle = 'rgba(255, 255, 255, 0.4)'; g.lineWidth = rr * 0.16;
      for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(h + k * rr * 0.5 - r, h + r); g.lineTo(h + k * rr * 0.5 + r, h - r); g.stroke(); }
      g.restore();
      mark(h + rr * 0.04, rr * 0.36);
      shine(g, h - r * 0.36, h - r * 0.42, r * 0.36, r * 0.22);
      return;
    }
    case 'valentine': { // a chubby heart
      heartPath(g, h, h + rr * 0.02, rr * 0.98);
      g.fillStyle = shade(g, h, rr, cols, 0.3, 0.3); g.fill(); outline(g, rr);
      mark(h + rr * 0.02, rr * 0.36);
      shine(g, h - rr * 0.48, h - rr * 0.4, rr * 0.24, rr * 0.16, 0.8, -0.8);
      shine(g, h + rr * 0.46, h - rr * 0.42, rr * 0.12, rr * 0.08, 0.5, 0.6);
      return;
    }
    case 'halloween': { // a pumpkin: lobes, ridges and a curly stem
      const lobes = [[-0.5, 0.52], [0.5, 0.52], [-0.24, 0.6], [0.24, 0.6], [0, 0.56]];
      const top = h - rr * 0.7;
      for (const [dx, w] of lobes) {
        g.fillStyle = shade(g, h + dx * rr, rr, cols, 0.25, 0.35);
        g.beginPath(); g.ellipse(h + dx * rr, h + rr * 0.08, w * rr, rr * 0.82, 0, 0, TAU); g.fill(); outline(g, rr, 0.22);
      }
      g.fillStyle = shade(g, h, rr, cols, 0.25, 0.35);
      g.beginPath(); g.ellipse(h, h + rr * 0.08, rr * 0.5, rr * 0.82, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(0, 0, 0, 0.16)'; g.lineWidth = Math.max(1, rr * 0.04);
      for (const dx of [-0.24, 0.24]) { g.beginPath(); g.ellipse(h + dx * rr, h + rr * 0.08, rr * 0.18, rr * 0.78, 0, 0, TAU); g.stroke(); }
      g.fillStyle = '#5a7a26'; g.strokeStyle = '#33461a'; g.lineWidth = Math.max(1, rr * 0.03);
      g.beginPath(); g.moveTo(h - rr * 0.08, top + rr * 0.06); g.quadraticCurveTo(h - rr * 0.06, top - rr * 0.3, h + rr * 0.14, top - rr * 0.34);
      g.lineTo(h + rr * 0.16, top - rr * 0.22); g.quadraticCurveTo(h + rr * 0.06, top - rr * 0.16, h + rr * 0.1, top + rr * 0.06); g.closePath(); g.fill(); g.stroke();
      mark(h + rr * 0.12, rr * 0.36);
      shine(g, h - rr * 0.4, h - rr * 0.3, rr * 0.18, rr * 0.3, 0.55, 0.1);
      return;
    }
    default: {
      g.fillStyle = shade(g, h, rr, cols);
      g.beginPath(); g.arc(h, h, rr, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(0, 0, 0, 0.28)'; g.lineWidth = Math.max(1, rr * 0.06);
      g.beginPath(); g.arc(h, h, rr - g.lineWidth / 2, 0, TAU); g.stroke();
      mark();
      shine(g, h - rr * 0.33, h - rr * 0.4, rr * 0.38, rr * 0.26);
    }
  }
}
