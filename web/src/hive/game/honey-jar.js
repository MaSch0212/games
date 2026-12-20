// Hive: a honey jar, for the sign of the honey left over Pim (renderer.js). A round glass jar of golden honey with a
// light on its glass, a brown cloth over its lid tied with a cream string and a bow, honey running down from under
// the cloth and a wooden dipper lying in front. Empty (no honey left): the glass alone, the cloth and string still on.
const TAU = Math.PI * 2;

/** The jar's width against its height. */
export const JAR_ASPECT = 1.02; // the dipper reaches out on the right

/** The glass's outline: from the neck round the belly to the flat foot, `s` its height, (x, y) its foot's middle. */
function glass(g, x, y, s) {
  const neck = s * 0.27, belly = s * 0.45, foot = s * 0.3, top = y - s * 0.86;
  g.beginPath();
  g.moveTo(x - neck, top);
  g.lineTo(x - neck, top + s * 0.06); // the neck, straight down a little, then the shoulder out to the belly
  g.bezierCurveTo(x - belly * 1.2, top + s * 0.12, x - belly * 1.12, y - s * 0.12, x - foot, y - s * 0.02);
  g.quadraticCurveTo(x - foot * 0.9, y, x - foot * 0.7, y);
  g.lineTo(x + foot * 0.7, y);
  g.quadraticCurveTo(x + foot * 0.9, y, x + foot, y - s * 0.02);
  g.bezierCurveTo(x + belly * 1.12, y - s * 0.12, x + belly * 1.2, top + s * 0.12, x + neck, top + s * 0.06);
  g.lineTo(x + neck, top);
  g.closePath();
}

/**
 * Draws the jar standing at (x, y) (its foot's middle), `s` tall. `full`: honey in it (else empty glass).
 */
export function drawHoneyJar(g, x, y, s, full) {
  const lw = Math.max(1, s * 0.035), top = y - s * 0.86;
  g.save();
  g.lineJoin = 'round';
  // the glass: a faint fill, so that an empty jar still shows
  glass(g, x, y, s);
  g.fillStyle = full ? 'rgba(255, 236, 190, 0.35)' : 'rgba(230, 240, 250, 0.22)'; g.fill();
  if (full) {
    // the honey: up to below the neck, darker to the bottom and the right, its surface a lighter band
    g.save(); glass(g, x, y, s); g.clip();
    const level = top + s * 0.25; // below the neck: clear glass above it
    const honey = g.createLinearGradient(x - s * 0.45, level, x + s * 0.45, y);
    honey.addColorStop(0, '#ffd84a'); honey.addColorStop(0.45, '#f7a913'); honey.addColorStop(1, '#c46f04');
    g.fillStyle = honey; g.fillRect(x - s, level, 2 * s, y - level + 1);
    g.fillStyle = 'rgba(255, 236, 150, 0.7)';
    g.beginPath(); g.ellipse(x, level, s * 0.44, s * 0.04, 0, 0, TAU); g.fill();
    // a warm glow in the honey's middle
    const glow = g.createRadialGradient(x - s * 0.05, y - s * 0.4, 0, x - s * 0.05, y - s * 0.4, s * 0.35);
    glow.addColorStop(0, 'rgba(255, 240, 170, 0.55)'); glow.addColorStop(1, 'rgba(255, 240, 170, 0)');
    g.fillStyle = glow; g.fillRect(x - s, top, 2 * s, s);
    g.restore();
  }
  glass(g, x, y, s);
  g.strokeStyle = full ? '#9a5a06' : 'rgba(150, 130, 100, 0.8)'; g.lineWidth = lw; g.stroke();
  // the light on the glass: a long stroke down the left of the belly and a small one on the right
  g.strokeStyle = 'rgba(255, 255, 255, 0.75)'; g.lineCap = 'round'; g.lineWidth = Math.max(1.2, s * 0.06);
  g.beginPath(); g.moveTo(x - s * 0.3, y - s * 0.6); g.quadraticCurveTo(x - s * 0.4, y - s * 0.38, x - s * 0.29, y - s * 0.15); g.stroke();
  g.lineWidth = Math.max(1, s * 0.035);
  g.beginPath(); g.moveTo(x + s * 0.3, y - s * 0.5); g.quadraticCurveTo(x + s * 0.34, y - s * 0.42, x + s * 0.32, y - s * 0.34); g.stroke();
  // the cloth over the lid: a dome on top, its hem hanging in waves over the neck
  const cw = s * 0.37, hem = top + s * 0.1, crown = top - s * 0.1;
  g.fillStyle = '#9c5a2a'; g.strokeStyle = '#5c3112'; g.lineWidth = lw;
  g.beginPath();
  g.moveTo(x - cw, hem);
  g.quadraticCurveTo(x - cw * 1.02, crown, x, crown - s * 0.02);
  g.quadraticCurveTo(x + cw * 1.02, crown, x + cw, hem);
  const waves = 5;
  for (let i = waves; i > 0; i--) { // the hem, right to left: a wave per fold
    const xa = x - cw + (2 * cw * i) / waves, xb = x - cw + (2 * cw * (i - 1)) / waves;
    g.quadraticCurveTo((xa + xb) / 2, hem + s * (i % 2 ? 0.07 : 0.03), xb, hem);
  }
  g.closePath(); g.fill(); g.stroke();
  // its sheen and a fold
  g.fillStyle = 'rgba(255, 220, 180, 0.25)';
  g.beginPath(); g.ellipse(x - cw * 0.35, crown + s * 0.05, cw * 0.35, s * 0.03, -0.15, 0, TAU); g.fill();
  // the string round the neck, and its bow
  const sy = top + s * 0.06;
  g.strokeStyle = '#f3ead2'; g.lineWidth = Math.max(1, s * 0.035);
  g.beginPath(); g.moveTo(x - cw * 0.96, sy); g.quadraticCurveTo(x, sy + s * 0.04, x + cw * 0.96, sy); g.stroke();
  const bx = x + cw * 0.15, by = sy + s * 0.02;
  g.beginPath(); g.ellipse(bx - s * 0.07, by - s * 0.02, s * 0.07, s * 0.04, -0.4, 0, TAU); g.stroke();
  g.beginPath(); g.ellipse(bx + s * 0.07, by - s * 0.02, s * 0.07, s * 0.04, 0.4, 0, TAU); g.stroke();
  g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - s * 0.05, by + s * 0.12); g.moveTo(bx, by); g.lineTo(bx + s * 0.06, by + s * 0.11); g.stroke();
  // honey running down from under the cloth
  dipper(g, x, y, s);
  if (full) {
    g.fillStyle = '#f2a516'; g.strokeStyle = 'rgba(150, 80, 0, 0.5)'; g.lineWidth = Math.max(0.8, s * 0.02);
    const dx = x - cw * 0.55, dy = hem + s * 0.04;
    g.beginPath();
    g.moveTo(dx - s * 0.05, dy - s * 0.03);
    g.lineTo(dx - s * 0.04, dy + s * 0.14);
    g.arc(dx, dy + s * 0.15, s * 0.045, Math.PI, 0, true);
    g.lineTo(dx + s * 0.05, dy - s * 0.03);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255, 245, 200, 0.7)';
    g.beginPath(); g.ellipse(dx - s * 0.015, dy + s * 0.12, s * 0.012, s * 0.03, 0, 0, TAU); g.fill();
  }
  g.restore();
}

/** A wooden honey dipper lying in front of the jar's foot: its ridged head on the left, its handle out to the right. */
function dipper(g, x, y, s) {
  const hx = x - s * 0.3, hy = y - s * 0.03, ex = x + s * 0.5, ey = y - s * 0.07, a = Math.atan2(ey - hy, ex - hx);
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = '#6e3f16'; g.lineWidth = Math.max(2, s * 0.075);
  g.beginPath(); g.moveTo(hx, hy); g.lineTo(ex, ey); g.stroke();
  g.strokeStyle = '#d99a52'; g.lineWidth = Math.max(1.2, s * 0.045);
  g.beginPath(); g.moveTo(hx, hy); g.lineTo(ex, ey); g.stroke();
  // the head: a barrel of rings
  g.translate(hx, hy); g.rotate(a);
  const L = s * 0.2, R = s * 0.085;
  g.fillStyle = '#e0a45c'; g.strokeStyle = '#6e3f16'; g.lineWidth = Math.max(1, s * 0.022);
  g.beginPath(); g.ellipse(0, 0, L / 2, R, 0, 0, TAU); g.fill(); g.stroke();
  for (const f of [-0.28, 0, 0.28]) {
    g.beginPath(); g.moveTo(f * L, -R * 0.92); g.quadraticCurveTo(f * L + R * 0.25, 0, f * L, R * 0.92); g.stroke();
  }
  g.fillStyle = 'rgba(255, 235, 190, 0.5)';
  g.beginPath(); g.ellipse(-L * 0.05, -R * 0.45, L * 0.32, R * 0.18, 0, 0, TAU); g.fill();
  g.restore();
}
