// Hive: the picture on the sign of the honey left over Pim (renderer.js): a piece of honeycomb, its cells still under
// their wax caps (the board's colours), honey seeping from under each, a few drops of its own: honey still to find. With
// none left the caps fade and nothing seeps.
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
    // honey under every cap: an amber seam along its lower edges, and drops hanging from them over the cell's side
    // (the upper cell's onto the two below)
    // each cell its own few drops: where on the lower edges (-1 its left corner, 0 its bottom point, 1 its right
    // corner) and how long
    const drops = [[[-0.45, 0.8], [0.6, 0.35]], [[-0.7, 0.4], [0.15, 1]], [[0.4, 0.65]]];
    cells.forEach(([cx, cy], i) => {
      const at = (f) => { // a point on the lower edges: from the left corner down to the bottom point and up to the right
        const lx = cx - (r * SQ3) / 2, rx = cx + (r * SQ3) / 2, sideY = cy + r / 2, by = cy + r;
        return f < 0 ? [cx + (lx - cx) * -f, by + (sideY - by) * -f] : [cx + (rx - cx) * f, by + (sideY - by) * f];
      };
      // the seam: only where the drops are, a little to each side
      const fs = drops[i].map(([f]) => f), lo = Math.max(-1, Math.min(...fs) - 0.25), hi = Math.min(1, Math.max(...fs) + 0.25);
      g.strokeStyle = '#f2a516'; g.lineWidth = Math.max(1, s * 0.035); g.lineCap = 'round';
      g.beginPath();
      for (let k = 0; k <= 8; k++) { const [px, py] = at(lo + (k / 8) * (hi - lo)); k ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.stroke();
      for (const [f, len] of drops[i]) { const [px, py] = at(f); drop(g, px, py, s * (0.05 + 0.11 * len), s * 0.04, s); }
    });
  }
  g.restore();
}

/** A drop of honey hanging from (x, y): a thin neck down to a round bulb `len` lower, `w` its bulb's radius. */
function drop(g, x, y, len, w, s) {
  g.beginPath();
  g.moveTo(x - w * 0.55, y);
  g.quadraticCurveTo(x - w * 0.5, y + len * 0.6, x - w, y + len);
  g.arc(x, y + len, w, Math.PI, 0, true);
  g.quadraticCurveTo(x + w * 0.5, y + len * 0.6, x + w * 0.55, y);
  g.closePath();
  g.fillStyle = '#f2a516'; g.fill();
  g.strokeStyle = 'rgba(140, 70, 0, 0.55)'; g.lineWidth = Math.max(0.8, s * 0.015); g.stroke();
  g.fillStyle = 'rgba(255, 245, 200, 0.8)';
  g.beginPath(); g.ellipse(x - w * 0.35, y + len - w * 0.2, w * 0.25, w * 0.4, 0, 0, Math.PI * 2); g.fill();
}
