// Hive: the picture on the sign of the honey left over Pim (renderer.js): a piece of honeycomb, its cells still under
// their wax caps (the board's colours) and honey seeping from under them: honey still to find. With none left the caps
// fade and nothing seeps.
const TAU = Math.PI * 2;
const SQ3 = Math.sqrt(3);

/** The picture's width against its height. */
export const COMB_ASPECT = 0.95;

function hex(g, x, y, r) {
  g.beginPath(); // pointy-topped, as on the board
  for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k + Math.PI / 6; g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); }
  g.closePath();
}

/**
 * Draws the comb piece with its middle at (x, y), `s` tall. `C`: the board's palette (cap, capEdge, capSide). `full`:
 * honey left (else faded, dry).
 */
export function drawComb(g, x, y, s, C, full) {
  // three cells as on the board: two side by side below, one above between them
  const r = s * 0.25, dx = ((r * SQ3) / 2) * 1.05, dy = r * 0.75 * 1.05, rise = r * 0.28;
  const cells = [[x, y - dy - rise / 2], [x - dx, y + dy - rise / 2], [x + dx, y + dy - rise / 2]];
  g.save();
  if (!full) g.globalAlpha = 0.45;
  g.lineJoin = 'round';
  for (const [cx, cy] of cells) {
    // its side, set down under the cap
    hex(g, cx, cy + rise, r); g.fillStyle = C.capSide[1]; g.fill();
    g.strokeStyle = C.capEdge; g.lineWidth = Math.max(1, s * 0.03); g.stroke();
    // the wax cap: light at the upper left, a sheen
    const grad = g.createLinearGradient(cx - r, cy - r, cx + r * 0.6, cy + r);
    grad.addColorStop(0, C.cap[0]); grad.addColorStop(0.55, C.cap[1]); grad.addColorStop(1, C.cap[2]);
    hex(g, cx, cy, r * 0.97); g.fillStyle = grad; g.fill();
    g.lineWidth = Math.max(1, s * 0.035); g.strokeStyle = C.capEdge; g.stroke();
    const sheen = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, 0, cx - r * 0.3, cy - r * 0.35, r * 0.75);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.6)'); sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    hex(g, cx, cy, r * 0.85); g.fillStyle = sheen; g.fill();
  }
  if (full) {
    // honey seeping out under the two lower caps, and a drop about to fall
    const drip = (hx, top, len, wid) => {
      g.beginPath();
      g.moveTo(hx - wid, top);
      g.lineTo(hx - wid * 0.8, top + len);
      g.arc(hx, top + len, wid * 0.85, Math.PI, 0, true);
      g.lineTo(hx + wid, top);
      g.closePath();
      g.fillStyle = '#f2a516'; g.fill();
      g.strokeStyle = 'rgba(140, 70, 0, 0.55)'; g.lineWidth = Math.max(0.8, s * 0.02); g.stroke();
      g.fillStyle = 'rgba(255, 245, 200, 0.75)';
      g.beginPath(); g.ellipse(hx - wid * 0.3, top + len * 0.75, wid * 0.22, wid * 0.55, 0, 0, TAU); g.fill();
    };
    const low = y + dy - rise / 2 + r * 0.5 + rise;
    drip(x - dx + r * 0.2, low - s * 0.05, s * 0.1, s * 0.05);
    drip(x + dx - r * 0.3, low - s * 0.05, s * 0.06, s * 0.04);
    g.fillStyle = '#f2a516';
    g.beginPath(); g.ellipse(x - dx + r * 0.2, low + s * 0.15, s * 0.03, s * 0.04, 0, 0, TAU); g.fill();
  }
  g.restore();
}
