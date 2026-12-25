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

/**
 * Draws bubble colour `c` (cols: its light, base and dark tone) in the shape of holiday `deco` (null: plain). `tilt`
 * (radians) hangs a Christmas ornament askew: its shape turns, its light stays where it is (top left).
 */
export function paintBubble(g, deco, cols, h, rr, glyph, c, tilt = 0) {
  const [lt, base, dk] = cols;
  const mark = (y = h + rr * 0.06, s = rr * 0.42, a = 0.22) => { g.fillStyle = `rgba(0, 0, 0, ${a})`; glyph(g, c, h, y, s); };
  switch (deco) {
    case 'christmas': { // a glass ornament: deep shine, a band of gold glitter, a cap and its loop
      const r = rr * 0.94, cy = h + rr * 0.06, sn = Math.sin(tilt), cs = Math.cos(tilt);
      // the shape is drawn turned by the tilt around the sprite's centre; a point of light at (x, y) on the sprite
      // is at still(x, y) in the turned drawing, so the light does not turn with it
      const still = (x, y) => [h + (x - h) * cs + (y - h) * sn, h - (x - h) * sn + (y - h) * cs];
      const ox = h - (cy - h) * sn, oy = h + (cy - h) * cs; // the ornament's centre on the sprite
      g.save(); g.translate(h, h); g.rotate(tilt); g.translate(-h, -h);
      const [fx, fy] = still(ox - r * 0.3, oy - r * 0.3), body = g.createRadialGradient(fx, fy, r * 0.08, h, cy, r * 1.05);
      body.addColorStop(0, lt); body.addColorStop(0.45, base); body.addColorStop(1, dk);
      g.fillStyle = body;
      g.beginPath(); g.arc(h, cy, r, 0, TAU); g.fill(); outline(g, rr, 0.3);
      g.save(); g.beginPath(); g.arc(h, cy, r, 0, TAU); g.clip();
      g.fillStyle = 'rgba(255, 224, 130, 0.85)';
      for (let k = 0; k <= 14; k++) { const a = (k / 14) * Math.PI, // the front half only: the glass is not see-through
         x = h + Math.cos(a) * r * 0.98, y = cy + rr * 0.16 + Math.sin(a) * r * 0.16; g.beginPath(); g.arc(x, y, rr * (0.035 + 0.025 * hash(k, c)), 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(255, 220, 120, 0.7)'; g.lineWidth = rr * 0.05;
      g.beginPath(); g.ellipse(h, cy + rr * 0.16, r, r * 0.18, 0, 0, Math.PI); g.stroke();
      g.restore();
      mark(cy - rr * 0.12, rr * 0.36, 0.2);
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
      g.restore();
      // the shine, level: on the upper left whatever the tilt
      shine(g, ox - r * 0.36, oy - r * 0.4, r * 0.34, r * 0.22, 0.9);
      g.fillStyle = 'rgba(255, 255, 255, 0.9)'; star(g, ox - r * 0.42, oy - r * 0.44, r * 0.16);
      shine(g, ox + r * 0.45, oy + r * 0.5, r * 0.16, r * 0.08, 0.35, 0.7); // light from below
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

/**
 * The special bubbles (core/engine.js): `kind` 'stone' (grey rock), 'blast' (dark, with a glowing amber core), 'wild'
 * (a rainbow; turned by the renderer as time goes on, so its sheen moves). They keep their look at every holiday: they
 * must read as what they do.
 */
export function paintSpecial(g, kind, h, rr) { // also 'cloud' and 'turn' (a turning breaker's body)
  if (kind === 'stone') {
    // a faceted rock: a broad face on top, toward the light, and a ring of flat facets around it down to an uneven
    // outline; shaded like the bubbles (one gradient over it all), each facet a little lighter or darker by the way
    // it faces, with soft seams and a lit edge along the upper ones
    const lx = -0.6, ly = -0.8; // the light comes from the upper left, as on the bubbles
    const N = 9, outer = [];
    for (let k = 0; k < N; k++) {
      const a = ((k + 0.35 * (hash(k, 11) - 0.5)) / N) * TAU - Math.PI / 2, r = rr * (0.9 + 0.09 * hash(k, 12));
      outer.push([h + Math.cos(a) * r, h + Math.sin(a) * r, a]);
    }
    const M = 5, cx = h - rr * 0.12, cy = h - rr * 0.16, inner = [];
    for (let k = 0; k < M; k++) {
      const a = ((k + 0.3 * (hash(k, 13) - 0.5)) / M) * TAU - Math.PI / 2 + 0.3, r = rr * (0.44 + 0.1 * hash(k, 14));
      inner.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9, a]);
    }
    // each inner corner reaches the outer corner nearest its direction: the facets lie between two such spokes
    const near = inner.map(([, , a]) => {
      let best = 0, d = 9;
      outer.forEach(([, , b], k) => { const e = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); if (e < d) { d = e; best = k; } });
      return best;
    });
    const poly = (pts) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
    poly(outer);
    g.fillStyle = shade(g, h, rr, ['#dfe3ea', '#9aa1ae', '#4b505d'], 0.3, 0.36); g.fill();
    g.save(); g.clip();
    const facets = [];
    for (let k = 0; k < M; k++) {
      const pts = [inner[k]];
      for (let o = near[k]; ; o = (o + 1) % N) { pts.push(outer[o]); if (o === near[(k + 1) % M]) break; }
      pts.push(inner[(k + 1) % M]);
      facets.push(pts);
    }
    for (const pts of facets) { // facing the light: lighter; away: darker
      const mx = pts.reduce((v, p) => v + p[0], 0) / pts.length - h, my = pts.reduce((v, p) => v + p[1], 0) / pts.length - h;
      const len = Math.hypot(mx, my) || 1, lit = (mx * lx + my * ly) / len;
      poly(pts);
      g.fillStyle = lit > 0 ? `rgba(255, 255, 255, ${0.26 * lit})` : `rgba(15, 18, 28, ${0.42 * -lit})`;
      g.fill();
    }
    poly(inner); // the top face: the lightest, a soft glow toward the light
    const top = g.createLinearGradient(cx - rr * 0.4, cy - rr * 0.4, cx + rr * 0.4, cy + rr * 0.4);
    top.addColorStop(0, 'rgba(255, 255, 255, 0.32)'); top.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
    g.fillStyle = top; g.fill();
    // seams between the facets, and a lit edge along the seams that face up
    g.lineJoin = 'round'; g.lineCap = 'round';
    const seam = (a, b) => {
      g.strokeStyle = 'rgba(30, 34, 46, 0.32)'; g.lineWidth = Math.max(1, rr * 0.045);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      const nx = b[1] - a[1], ny = a[0] - b[0], up = (nx * lx + ny * ly) / (Math.hypot(nx, ny) || 1);
      if (up > 0.2) {
        g.strokeStyle = `rgba(255, 255, 255, ${0.35 * up})`; g.lineWidth = Math.max(1, rr * 0.03);
        const ox = lx * rr * 0.035, oy = ly * rr * 0.035;
        g.beginPath(); g.moveTo(a[0] + ox, a[1] + oy); g.lineTo(b[0] + ox, b[1] + oy); g.stroke();
      }
    };
    for (let k = 0; k < M; k++) { seam(inner[k], inner[(k + 1) % M]); seam(inner[k], outer[near[k]]); }
    const rim = g.createRadialGradient(h, h, rr * 0.6, h, h, rr * 1.02); // a darker rim: round, not flat
    rim.addColorStop(0, 'rgba(0, 0, 0, 0)'); rim.addColorStop(1, 'rgba(10, 12, 20, 0.3)');
    g.fillStyle = rim; g.fillRect(h - rr, h - rr, 2 * rr, 2 * rr);
    g.restore();
    poly(outer); outline(g, rr, 0.4);
    shine(g, cx - rr * 0.14, cy - rr * 0.16, rr * 0.26, rr * 0.13, 0.4);
    return;
  }
  if (kind === 'blast') {
    // a dark iron shell with bolts, and an amber core showing through a ring
    g.fillStyle = shade(g, h, rr, ['#6a6f7e', '#33363f', '#121318']);
    g.beginPath(); g.arc(h, h, rr * 0.97, 0, TAU); g.fill(); outline(g, rr, 0.5);
    const core = g.createRadialGradient(h, h, 0, h, h, rr * 0.52);
    core.addColorStop(0, '#fff3c4'); core.addColorStop(0.35, '#ffc247'); core.addColorStop(0.8, '#e0700f'); core.addColorStop(1, 'rgba(140, 50, 0, 0.9)');
    g.fillStyle = core; g.beginPath(); g.arc(h, h, rr * 0.5, 0, TAU); g.fill();
    g.strokeStyle = '#1b1c22'; g.lineWidth = rr * 0.1; g.stroke();
    // a star of slits over the core
    g.strokeStyle = 'rgba(30, 20, 10, 0.55)'; g.lineWidth = rr * 0.06; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 4; g.beginPath(); g.moveTo(h + Math.cos(a) * rr * 0.18, h + Math.sin(a) * rr * 0.18); g.lineTo(h - Math.cos(a) * rr * 0.18, h - Math.sin(a) * rr * 0.18); g.stroke(); }
    g.fillStyle = '#8d93a3';
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.5; g.beginPath(); g.arc(h + Math.cos(a) * rr * 0.75, h + Math.sin(a) * rr * 0.75, rr * 0.06, 0, TAU); g.fill(); }
    shine(g, h - rr * 0.38, h - rr * 0.48, rr * 0.3, rr * 0.16, 0.45);
    return;
  }
  if (kind === 'cloud') {
    // a cloud: white puffs on a soft blue-grey underside, no outline of a bubble (it is no bubble)
    const puffs = [[-0.42, 0.12, 0.42], [0.4, 0.14, 0.44], [0, -0.16, 0.52], [-0.12, 0.28, 0.4], [0.18, 0.3, 0.38]];
    g.fillStyle = 'rgba(40, 60, 100, 0.25)';
    for (const [x, y, r] of puffs) { g.beginPath(); g.arc(h + x * rr, h + (y + 0.08) * rr, r * rr, 0, TAU); g.fill(); }
    const body = g.createLinearGradient(0, h - rr * 0.7, 0, h + rr * 0.75);
    body.addColorStop(0, '#ffffff'); body.addColorStop(0.6, '#eef3fb'); body.addColorStop(1, '#b9c6dc');
    g.fillStyle = body;
    for (const [x, y, r] of puffs) { g.beginPath(); g.arc(h + x * rr, h + y * rr, r * rr, 0, TAU); g.fill(); }
    shine(g, h - rr * 0.12, h - rr * 0.42, rr * 0.26, rr * 0.12, 0.7);
    return;
  }
  if (kind === 'glass') {
    // a clear bubble: glass with no colour, a light rim, the back wall seen through it
    const body = g.createRadialGradient(h - rr * 0.3, h - rr * 0.35, rr * 0.1, h, h, rr);
    body.addColorStop(0, 'rgba(255, 255, 255, 0.55)'); body.addColorStop(0.7, 'rgba(200, 225, 240, 0.22)'); body.addColorStop(1, 'rgba(160, 200, 225, 0.5)');
    g.fillStyle = body; g.beginPath(); g.arc(h, h, rr * 0.97, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(235, 248, 255, 0.9)'; g.lineWidth = rr * 0.07;
    g.beginPath(); g.arc(h, h, rr * 0.93, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(60, 90, 120, 0.45)'; g.lineWidth = rr * 0.04;
    g.beginPath(); g.arc(h, h, rr * 0.99, 0, TAU); g.stroke();
    shine(g, h - rr * 0.36, h - rr * 0.46, rr * 0.32, rr * 0.16, 0.85);
    return;
  }
  if (kind === 'turn') {
    // a turning line breaker: a glassy steel-blue shell with a dark ring; the game draws its bar on top
    g.fillStyle = shade(g, h, rr, ['#a9c6dc', '#4d6a86', '#1b2738']);
    g.beginPath(); g.arc(h, h, rr * 0.97, 0, TAU); g.fill(); outline(g, rr, 0.5);
    g.strokeStyle = 'rgba(160, 225, 255, 0.55)'; g.lineWidth = rr * 0.08;
    g.beginPath(); g.arc(h, h, rr * 0.66, 0, TAU); g.stroke();
    shine(g, h - rr * 0.38, h - rr * 0.48, rr * 0.3, rr * 0.16, 0.5);
    return;
  }
  if (kind === 'count') {
    // a countdown: a brass stopwatch, ticks around its face; the game draws the number on top
    g.fillStyle = shade(g, h, rr, ['#f3dc9a', '#b98a2e', '#4e3510']);
    g.beginPath(); g.arc(h, h, rr * 0.97, 0, TAU); g.fill(); outline(g, rr, 0.5);
    g.fillStyle = shade(g, h, rr * 0.74, ['#fffaf0', '#e9e1cf', '#b7ab92']);
    g.beginPath(); g.arc(h, h, rr * 0.72, 0, TAU); g.fill();
    g.strokeStyle = '#4e3a1a'; g.lineCap = 'round';
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU, long = k % 3 === 0;
      g.lineWidth = rr * (long ? 0.07 : 0.04);
      g.beginPath(); g.moveTo(h + Math.cos(a) * rr * (long ? 0.5 : 0.56), h + Math.sin(a) * rr * (long ? 0.5 : 0.56));
      g.lineTo(h + Math.cos(a) * rr * 0.66, h + Math.sin(a) * rr * 0.66); g.stroke();
    }
    shine(g, h - rr * 0.36, h - rr * 0.48, rr * 0.3, rr * 0.15, 0.55);
    return;
  }
  if (kind === 'bomb') {
    // a big bomb: a glossy black ball in a red band with a brass cap, a short fuse and its spark
    g.fillStyle = shade(g, h, rr, ['#5b5f6e', '#24262e', '#0a0a0e']);
    g.beginPath(); g.arc(h, h + rr * 0.06, rr * 0.9, 0, TAU); g.fill(); outline(g, rr, 0.55);
    g.save(); g.beginPath(); g.arc(h, h + rr * 0.06, rr * 0.9, 0, TAU); g.clip();
    const band = g.createLinearGradient(0, h - rr * 0.05, 0, h + rr * 0.3);
    band.addColorStop(0, '#ff5a4a'); band.addColorStop(1, '#a3161a');
    g.fillStyle = band; g.fillRect(h - rr, h - rr * 0.02, 2 * rr, rr * 0.3);
    g.fillStyle = 'rgba(255, 255, 255, 0.85)'; star(g, h, h + rr * 0.13, rr * 0.12);
    g.restore();
    // the cap and the fuse
    const cap = g.createLinearGradient(h - rr * 0.25, 0, h + rr * 0.25, 0);
    cap.addColorStop(0, '#8a6420'); cap.addColorStop(0.5, '#f1cd6a'); cap.addColorStop(1, '#7a5418');
    g.fillStyle = cap; g.fillRect(h - rr * 0.24, h - rr * 0.98, rr * 0.48, rr * 0.2);
    g.strokeStyle = '#3a2a18'; g.lineWidth = rr * 0.09; g.lineCap = 'round';
    g.beginPath(); g.moveTo(h, h - rr * 0.98); g.quadraticCurveTo(h + rr * 0.15, h - rr * 1.2, h + rr * 0.38, h - rr * 1.12); g.stroke();
    const sp = g.createRadialGradient(h + rr * 0.4, h - rr * 1.12, 0, h + rr * 0.4, h - rr * 1.12, rr * 0.26);
    sp.addColorStop(0, '#fffbe0'); sp.addColorStop(0.4, '#ffcf4a'); sp.addColorStop(1, 'rgba(255, 120, 20, 0)');
    g.fillStyle = sp; g.beginPath(); g.arc(h + rr * 0.4, h - rr * 1.12, rr * 0.26, 0, TAU); g.fill();
    shine(g, h - rr * 0.36, h - rr * 0.32, rr * 0.3, rr * 0.17, 0.5);
    return;
  }
  // wild: a rainbow swirl under a glassy shine, with a white star. 'wildbody' leaves the shine out and 'wildshine' is
  // the shine alone: the game turns the swirl and lays the shine over it level, so the light stays on the upper left
  if (kind === 'wildshine') { shine(g, h - rr * 0.34, h - rr * 0.42, rr * 0.34, rr * 0.2, 0.85); return; }
  const cols = ['#ff2e55', '#ff8c1a', '#ffd60a', '#4fd11f', '#1f7dff', '#9447ff', '#ff2e55'];
  const cg = g.createConicGradient ? g.createConicGradient(0, h, h) : null;
  if (cg) { cols.forEach((c, k) => cg.addColorStop(k / (cols.length - 1), c)); g.fillStyle = cg; } else g.fillStyle = '#ffb547';
  g.beginPath(); g.arc(h, h, rr * 0.97, 0, TAU); g.fill();
  const veil = g.createRadialGradient(h, h, 0, h, h, rr);
  veil.addColorStop(0, 'rgba(255, 255, 255, 0.55)'); veil.addColorStop(0.35, 'rgba(255, 255, 255, 0.05)'); veil.addColorStop(0.75, 'rgba(0, 0, 0, 0)'); veil.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
  g.fillStyle = veil; g.fill(); outline(g, rr, 0.3);
  g.fillStyle = '#ffffff'; star(g, h, h, rr * 0.42);
  if (kind !== 'wildbody') shine(g, h - rr * 0.34, h - rr * 0.42, rr * 0.34, rr * 0.2, 0.85);
}

/**
 * A row breaker's bar: a broad double arrow across the bubble with large tips, and the colour's symbol (`glyph(g, col,
 * x, y, size)`) on a plate in its middle, in the colour's dark tone (`cols`: light, base, dark), so the colour can be
 * told without seeing it (`glyph` null: without it, the shapes are off). Drawn on its own, over the bubble, so a holiday shape that tilts the bubble leaves it level.
 */
export function paintBreaker(g, h, rr, glyph, col, cols) {
  const y = h + rr * 0.02, w = rr * 1.16, t = rr * 0.15, hl = rr * 0.46, hh = rr * 0.42; // past the bubble's edge
  // a dark slot across the bubble behind the arrow: white on a light bubble still stands out
  g.fillStyle = cols ? cols[2] : 'rgba(20, 24, 36, 0.6)'; g.globalAlpha = 0.7;
  g.beginPath(); g.roundRect(h - rr * 0.92, y - rr * 0.3, rr * 1.84, rr * 0.6, rr * 0.3); g.fill();
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(255, 255, 255, 0.96)'; g.strokeStyle = 'rgba(20, 24, 36, 0.7)'; g.lineWidth = Math.max(1, rr * 0.06); g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(h - w, y); g.lineTo(h - w + hl, y - hh); g.lineTo(h - w + hl, y - t);
  g.lineTo(h + w - hl, y - t); g.lineTo(h + w - hl, y - hh); g.lineTo(h + w, y);
  g.lineTo(h + w - hl, y + hh); g.lineTo(h + w - hl, y + t);
  g.lineTo(h - w + hl, y + t); g.lineTo(h - w + hl, y + hh); g.closePath();
  g.fill(); g.stroke();
  if (!glyph) return;
  g.beginPath(); g.arc(h, y, rr * 0.33, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = cols ? cols[2] : 'rgba(20, 24, 36, 0.8)';
  glyph(g, col, h, y, rr * 0.42);
}

/** The beam behind a row breaker's bar: a soft band of light across the bubble and a little past it (it pulses). */
export function paintBreakerBeam(g, h, rr, cols) {
  const y = h + rr * 0.02, W = rr * 1.38; // reaches onto the neighbours, like a hint of the laser
  g.save();
  g.translate(h, y); g.scale(W / rr, 0.62);
  const gl = g.createRadialGradient(0, 0, 0, 0, 0, rr);
  gl.addColorStop(0, 'rgba(255, 255, 255, 1)'); gl.addColorStop(0.3, 'rgba(255, 255, 255, 0.85)');
  gl.addColorStop(0.55, cols ? cols[0] : 'rgba(255, 255, 255, 0.5)'); gl.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = gl;
  g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.fill();
  g.restore();
  const line = g.createLinearGradient(h - W, 0, h + W, 0); // a bright thin core along it
  line.addColorStop(0, 'rgba(255, 255, 255, 0)'); line.addColorStop(0.2, 'rgba(255, 255, 255, 0.9)');
  line.addColorStop(0.8, 'rgba(255, 255, 255, 0.9)'); line.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = line; g.fillRect(h - W, y - rr * 0.05, 2 * W, rr * 0.1);
}
