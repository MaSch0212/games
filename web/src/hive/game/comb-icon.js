// Hive: the picture on the sign of the honey left over Pim (renderer.js): a piece of honeycomb, its cells still under
// their wax caps (the board's colours), honey welling out from under each and running down: honey still to find. With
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
  // its honey: `base` is how far it wells out all along the lower edges, each run [where (-1 left corner, 0 the point,
  // 1 right corner), half its width, how long], in r
  const cells = [
    { x: x - dx, y: y + dy - rise / 2, runs: [[-0.58, 0.19, 0.3], [0.1, 0.22, 0.72]] },
    { x: x + dx, y: y + dy - rise / 2, runs: [[-0.34, 0.21, 0.42], [0.42, 0.17, 0.16]] },
    { x, y: y - dy - rise / 2, runs: [[-0.42, 0.18, 0.22], [0.16, 0.22, 0.5]] },
  ];
  g.save();
  if (!full) g.globalAlpha = 0.45;
  g.lineJoin = 'round'; g.lineCap = 'round';
  for (const c of cells) { // the sides, set down under the caps
    hex(g, c.x, c.y + rise, r); g.fillStyle = C.capSide[1]; g.fill();
    g.strokeStyle = C.capEdge; g.lineWidth = Math.max(1, s * 0.03); g.stroke();
  }
  // each cap over its honey, which so comes out from under it; the upper one last: its honey runs over the two below
  for (const c of cells) {
    if (full) honey(g, c.x, c.y, r, c.runs, s);
    cap(g, c.x, c.y, r, s, C);
  }
  g.restore();
}

/** The wax cap: light at the upper left, a sheen. */
function cap(g, x, y, r, s, C) {
  const grad = g.createLinearGradient(x - r, y - r, x + r * 0.6, y + r);
  grad.addColorStop(0, C.cap[0]); grad.addColorStop(0.55, C.cap[1]); grad.addColorStop(1, C.cap[2]);
  hex(g, x, y, r * 0.97); g.fillStyle = grad; g.fill();
  g.lineWidth = Math.max(1, s * 0.03); g.strokeStyle = C.capEdge; g.stroke();
  const sheen = g.createRadialGradient(x - r * 0.3, y - r * 0.35, 0, x - r * 0.3, y - r * 0.35, r * 0.75);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.6)'); sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  hex(g, x, y, r * 0.85); g.fillStyle = sheen; g.fill();
}

/** Honey welling out along the lower edges of the cell at (x, y), in one piece, with its runs. */
function honey(g, x, y, r, runs, s) {
  const half = (r * SQ3) / 2, STEPS = 96;
  const edge = (f) => y + r - (r / 2) * Math.abs(f); // the lower edges, over f from the left corner (-1) to the right (1)
  const low = (f) => {
    let d = 0.17 * Math.sqrt(Math.max(0, 1 - f ** 6)); // thin along the edge, nothing at the corners
    for (const [at, w, len] of runs) {
      const u = Math.abs(f - at) / w;
      d += 0.13 * Math.exp(-((u / 1.5) ** 2)); // it gathers above a run,
      if (u < 1) d = Math.max(d, 0.17 + len * Math.sqrt(1 - u ** 3)); // which ends round and heavy
    }
    return edge(f) + d * r;
  };
  g.beginPath();
  g.moveTo(x - half, y); g.lineTo(x - half, edge(-1));
  for (let k = 0; k <= STEPS; k++) { const f = -1 + (2 * k) / STEPS; g.lineTo(x + f * half, low(f)); }
  g.lineTo(x + half, y);
  g.closePath();
  const grad = g.createLinearGradient(0, y + r * 0.45, 0, y + r * 1.95);
  grad.addColorStop(0, '#ffc63a'); grad.addColorStop(0.45, '#f7a014'); grad.addColorStop(1, '#d97706');
  g.fillStyle = grad; g.fill();
  g.strokeStyle = 'rgba(112, 52, 0, 0.75)'; g.lineWidth = Math.max(0.8, s * 0.018); g.stroke();
  // its gloss: a streak down the left of each run
  g.strokeStyle = 'rgba(255, 246, 205, 0.85)'; g.lineWidth = Math.max(0.9, s * 0.022);
  for (const [at, w, len] of runs) {
    if (len < 0.4) continue;
    const f = at - w * 0.38, top = edge(f) + r * 0.16, to = low(f) - r * 0.17;
    if (to > top) { g.beginPath(); g.moveTo(x + f * half, top); g.lineTo(x + f * half, to); g.stroke(); }
  }
}
