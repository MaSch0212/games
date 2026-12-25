// The light of what goes off: lightning, fire, sunbeams, and the shards of jewels. All in cells, times from 0 to 1 or in ms.
const TAU = Math.PI * 2;
/** A number from 0 to 1 that is always the same for the same n: flames and lightning that need no state. */
export const noise = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** The colours of the fire (core, middle, edge) and the lightning (halo, light). */
export const FIRE = { ember: ['255, 250, 214', '255, 176, 46', '236, 66, 14'], aurora: ['240, 255, 246', '72, 232, 176', '122, 78, 240'] };
export const VOLT = { thunder: ['72, 92, 255', '150, 196, 255'], aurora: ['110, 60, 235', '92, 240, 196'] };

/** The corners of a bolt from one point to another; `seed` gives its shape, `jag` how far it strays. */
export function boltPoints(x0, y0, x1, y1, seed, jag = 0.16, part = 0.32) {
  const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / part)), nx = -(y1 - y0) / (len || 1), ny = (x1 - x0) / (len || 1), out = [];
  for (let k = 0; k <= n; k++) {
    const off = k === 0 || k === n ? 0 : (noise(seed + k * 7.3) - 0.5) * 2 * jag;
    out.push([x0 + ((x1 - x0) * k) / n + nx * off, y0 + ((y1 - y0) * k) / n + ny * off]);
  }
  return out;
}
const trace = (g, points) => { g.beginPath(); points.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x, y)); };
/** Draws a bolt: a wide halo, its light, and a white core. */
export function strokeBolt(g, points, width, [halo, light], alpha = 1) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [w, color, a] of [[5, halo, 0.22], [2.6, halo, 0.6], [1.5, light, 0.95], [0.65, '255, 255, 255', 1]]) {
    g.strokeStyle = `rgba(${color}, ${a * alpha})`; g.lineWidth = width * w; trace(g, points); g.stroke();
  }
}

/** The bolt out of the sky into (x, y), with branches. `k` from 0 to 1. */
export function skyBolt(g, x, y, k, seed, colors) {
  const a = k < 0.45 ? 1 : 1 - (k - 0.45) / 0.55, shape = seed + Math.floor(k * 4) * 31, top = -0.2, down = Math.min(1, k * 9);
  const points = boltPoints(x + (noise(seed) - 0.5) * 2.4, top, x, top + (y - top) * down, shape, 0.3, 0.5);
  strokeBolt(g, points, 0.075, colors, a);
  for (let b = 0; b < 3; b++) {
    const from = points[1 + Math.floor(noise(shape + b * 13) * (points.length - 2))], way = noise(shape + b * 5) < 0.5 ? -1 : 1;
    if (from) strokeBolt(g, boltPoints(from[0], from[1], from[0] + way * (0.5 + noise(shape + b) * 0.7), from[1] + 0.4 + noise(shape + b * 3) * 0.6, shape + b * 17, 0.12, 0.25), 0.03, colors, a * 0.8);
  }
  if (down === 1) flare(g, x, y, 1.1 * (1 - k * 0.4), a, colors[1]);
}
/** A soft light around (x, y). */
export function flare(g, x, y, r, a, color = '255, 255, 255') {
  if (r <= 0 || a <= 0) return;
  const l = g.createRadialGradient(x, y, 0, x, y, r);
  l.addColorStop(0, `rgba(255, 255, 255, ${0.95 * a})`); l.addColorStop(0.35, `rgba(${color}, ${0.6 * a})`); l.addColorStop(1, `rgba(${color}, 0)`);
  g.fillStyle = l; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}

/** An explosion: a flash, a ball of fire that tears open, and the ring of its shock. */
export function explosion(g, x, y, size, k, seed, [core, middle, edge]) {
  const e = 1 - (1 - k) ** 3, r = (0.5 + 1.35 * e) * size, a = 1 - k;
  if (k < 0.58) {
    const fade = Math.min(1, (1 - k / 0.58) * 1.5), f = g.createRadialGradient(x, y, r * e * 0.55, x, y, r);
    f.addColorStop(0, `rgba(${core}, ${fade * (1 - e * 0.8)})`); f.addColorStop(0.45, `rgba(${middle}, ${0.95 * fade})`); f.addColorStop(0.8, `rgba(${edge}, ${0.75 * fade})`); f.addColorStop(1, `rgba(${edge}, 0)`);
    g.fillStyle = f; g.beginPath();
    for (let n = 0; n <= 36; n++) { const v = (n / 36) * TAU, d = r * (0.8 + 0.3 * noise(seed + (n % 36) * 3.7) * (0.4 + e)); g[n ? 'lineTo' : 'moveTo'](x + Math.cos(v) * d, y + Math.sin(v) * d); }
    g.closePath(); g.fill();
  }
  if (k < 0.3) flare(g, x, y, 1.5 * size, 1 - k / 0.3, core);
  const ring = (0.6 + 2.9 * e) * size;
  for (const [w, color, o] of [[0.34, middle, 0.35], [0.1, core, 0.9]]) { g.strokeStyle = `rgba(${color}, ${o * a * a})`; g.lineWidth = w * (1 - k * 0.6); g.beginPath(); g.arc(x, y, ring, 0, TAU); g.stroke(); }
}

/** A beam of sunlight from one jewel to the next, and the sun it lights there. */
export function sunbeam(g, x0, y0, x1, y1, k, seed) {
  const head = Math.min(1, k * 7), a = k < 0.3 ? 1 : 1 - (k - 0.3) / 0.7, x = x0 + (x1 - x0) * head, y = y0 + (y1 - y0) * head;
  g.lineCap = 'round';
  for (const [w, color, o] of [[0.5, '255, 170, 30', 0.2], [0.27, '255, 190, 50', 0.5], [0.13, '255, 232, 130', 0.95], [0.05, '255, 255, 255', 1]]) {
    g.strokeStyle = `rgba(${color}, ${o * a})`; g.lineWidth = w * (0.55 + 0.45 * a); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke();
  }
  if (head === 1) { sunrays(g, x1, y1, 0.95 * (0.7 + 0.3 * a), seed + k, a, 9); flare(g, x1, y1, 0.6, a, '255, 214, 90'); }
}
/** The rays of a small sun: long and short ones, from (x, y). */
export function sunrays(g, x, y, r, turn, a, n = 12) {
  const l = g.createRadialGradient(x, y, r * 0.2, x, y, r);
  l.addColorStop(0, `rgba(255, 244, 190, ${0.95 * a})`); l.addColorStop(0.6, `rgba(255, 196, 60, ${0.7 * a})`); l.addColorStop(1, 'rgba(255, 170, 30, 0)');
  g.fillStyle = l; g.beginPath();
  for (let k = 0; k < n; k++) {
    const v = turn + (k / n) * TAU, w = (0.32 * TAU) / n, d = k % 2 ? r * 0.78 : r;
    g.moveTo(x, y); g.lineTo(x + Math.cos(v - w) * d, y + Math.sin(v - w) * d); g.lineTo(x + Math.cos(v + w) * d, y + Math.sin(v + w) * d); g.closePath();
  }
  g.fill();
}

/** A shard of a jewel (or a spark): `s` as the renderer throws it, `ms` since then. */
export function shard(g, s, ms) {
  const e = ms / 1000, k = ms / s.dur, slow = (1 - Math.exp(-2.6 * e)) / 2.6; // the air slows it down
  const x = s.x + s.vx * slow, y = s.y + s.vy * slow + 4.5 * e * e * (s.floats ? -0.3 : 1), r = s.size * (1 - k * 0.55);
  g.globalAlpha = Math.min(1, (1 - k) * 2); g.fillStyle = s.color; g.beginPath();
  if (s.round) g.arc(x, y, r, 0, TAU);
  else for (let c = 0; c < 3; c++) { const v = s.turn + s.spin * e + (c / 3) * TAU, d = r * (c ? 1 : 1.7); g[c ? 'lineTo' : 'moveTo'](x + Math.cos(v) * d, y + Math.sin(v) * d); }
  g.closePath(); g.fill(); g.globalAlpha = 1;
}
