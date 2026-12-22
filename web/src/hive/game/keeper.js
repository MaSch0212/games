// The beekeeper's things around Pim: his hat with its veil, his smoker, and the bees. Drawn by the board's renderer and,
// large, by the home page's cover (scripts/hive-cover.cjs), so both always look alike.

/** The hat on Pim's head: `top` is the top of his body, r his radius. A straw brim, a veil at the back and the sides. */
export function drawHat(g, px, top, r) {
  g.fillStyle = 'rgba(240, 240, 235, 0.3)';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(px + s * r * 1.25, top + r * 0.2); g.lineTo(px + s * r * 0.86, top + r * 0.2);
    g.quadraticCurveTo(px + s * r * 1.02, top + r * 0.8, px + s * r * 0.95, top + r * 1.25); g.lineTo(px + s * r * 1.2, top + r * 1.15);
    g.closePath(); g.fill();
  }
  g.strokeStyle = 'rgba(60, 60, 60, 0.25)'; g.lineWidth = 0.8;
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const x = px + s * r * (0.92 + k * 0.11); g.beginPath(); g.moveTo(x, top + r * 0.22); g.lineTo(x + s * r * 0.04, top + r * 1.2); g.stroke(); }
  g.fillStyle = '#e9cf8a'; g.strokeStyle = 'rgba(120, 90, 30, 0.6)'; g.lineWidth = 1;
  g.beginPath(); g.ellipse(px, top + r * 0.16, r * 1.3, r * 0.22, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#d7b866';
  g.beginPath(); g.ellipse(px, top - r * 0.08, r * 0.62, r * 0.36, 0, Math.PI, 0);
  g.lineTo(px + r * 0.62, top + r * 0.14); g.lineTo(px - r * 0.62, top + r * 0.14); g.closePath(); g.fill();
  g.fillStyle = '#8a5a1c'; g.fillRect(px - r * 0.62, top + r * 0.02, r * 1.24, r * 0.08);
}

/**
 * The smoker: a tin can with a hinged spout lid, and its leather bellows. bx: the can's middle, base: the ground it
 * stands on, r: Pim's radius (it is made to his size).
 */
export function drawSmokerCan(g, bx, base, r) {
  const h = r * 1.15, w = r * 0.72;
  // bellows behind the can: two boards and the leather between them
  g.fillStyle = '#7b4a22'; g.strokeStyle = '#3d2410'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(bx + w * 0.45, base - h * 0.15); g.lineTo(bx + w * 1.25, base - h * 0.3); g.lineTo(bx + w * 1.15, base - h * 0.95); g.lineTo(bx + w * 0.45, base - h * 0.85); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(40, 20, 6, 0.5)';
  for (const f of [0.35, 0.55, 0.75]) { g.beginPath(); g.moveTo(bx + w * (0.5 + f * 0.7), base - h * (0.18 + f * 0.1)); g.lineTo(bx + w * (0.5 + f * 0.62), base - h * (0.88 - f * 0.05)); g.stroke(); }
  g.fillStyle = '#c99a5b';
  g.beginPath(); g.roundRect(bx + w * 1.12, base - h * 1.0, w * 0.2, h * 0.75, 2); g.fill(); g.stroke();
  // the can
  const tin = g.createLinearGradient(bx - w / 2, 0, bx + w / 2, 0);
  tin.addColorStop(0, '#7d8794'); tin.addColorStop(0.35, '#e3e8ee'); tin.addColorStop(1, '#8c96a3');
  g.fillStyle = tin; g.strokeStyle = '#4b535e';
  g.beginPath(); g.roundRect(bx - w / 2, base - h * 0.78, w, h * 0.78, r * 0.08); g.fill(); g.stroke();
  g.fillStyle = 'rgba(60, 66, 76, 0.45)'; g.fillRect(bx - w / 2, base - h * 0.3, w, h * 0.07);
  // the lid: a cone up to a spout bent toward the comb
  g.fillStyle = tin;
  g.beginPath(); g.moveTo(bx - w / 2, base - h * 0.78); g.quadraticCurveTo(bx - w * 0.2, base - h * 1.12, bx + w * 0.02, base - h * 1.18);
  g.lineTo(bx + w * 0.22, base - h * 1.22); g.lineTo(bx + w * 0.26, base - h * 1.08); g.quadraticCurveTo(bx + w * 0.4, base - h * 0.95, bx + w / 2, base - h * 0.78); g.closePath(); g.fill(); g.stroke();
}

/** A bee around (x, y), s: its size, a: the way it leans. */
export function drawBee(g, x, y, s, a) {
  g.save();
  g.translate(x, y); g.rotate(a);
  g.fillStyle = 'rgba(255, 255, 255, 0.75)';
  g.beginPath(); g.ellipse(-s * 0.1, -s * 0.55, s * 0.35, s * 0.2, -0.4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(s * 0.15, -s * 0.55, s * 0.35, s * 0.2, 0.4, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f6c22e';
  g.beginPath(); g.ellipse(0, 0, s * 0.6, s * 0.4, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2a1d0e';
  for (const k of [-0.2, 0.15]) g.fillRect(s * k, -s * 0.38, s * 0.14, s * 0.76);
  g.restore();
}
