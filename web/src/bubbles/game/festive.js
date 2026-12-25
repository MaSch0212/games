// Bubbles: the holiday looks of the board (shared/holiday.ts says which holiday it is). Only looks: a bubble keeps its
// colour and symbol. Everything is in the renderer's canvas units (one bubble = 1). The character's outfit comes from
// Crates (crates/game/paint.js setDeco), like the holiday itself.
const TAU = Math.PI * 2;
const BULBS = ['#ff5c5c', '#ffd23f', '#5ed39a', '#5aa9ff', '#ff7eb6'];
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** A garland across the top of the screen (behind the bubbles): bulbs, pennants or hearts. `w`: the room's width. */
function garland(c, deco, x0, w, y0, now) {
  const n = Math.round(w / 0.9), sag = 0.08;
  const yAt = (f) => y0 + Math.sin(f * Math.PI * n / 2) ** 2 * sag; // dips between the hooks
  c.strokeStyle = deco === 'christmas' ? 'rgba(30, 60, 30, 0.85)' : 'rgba(240, 240, 250, 0.55)';
  c.lineWidth = 0.025;
  c.beginPath();
  for (let i = 0; i <= 80; i++) { const f = i / 80; i ? c.lineTo(x0 + f * w, yAt(f)) : c.moveTo(x0, yAt(0)); }
  c.stroke();
  for (let i = 0; i < n * 2; i++) {
    const f = (i + 0.5) / (n * 2), x = x0 + f * w, y = yAt(f);
    if (deco === 'christmas') { // fairy lights that twinkle
      const on = 0.65 + 0.35 * Math.sin(now / 420 + i * 2.1);
      c.fillStyle = BULBS[i % BULBS.length];
      c.globalAlpha = on;
      c.beginPath(); c.ellipse(x, y + 0.07, 0.05, 0.075, 0, 0, TAU); c.fill();
      c.globalAlpha = 0.25 * on;
      c.beginPath(); c.arc(x, y + 0.07, 0.14, 0, TAU); c.fill();
      c.globalAlpha = 1;
    } else if (deco === 'valentine') {
      c.fillStyle = i % 2 ? '#ff7eb6' : '#e0435e';
      heart(c, x, y + 0.1, 0.09);
      c.fill();
    } else { // pennants
      const cols = deco === 'newyear' ? ['#ffd166', '#e6eaf3', '#c9962c'] : deco === 'halloween' ? ['#ff8a1c', '#5b2a86', '#1a1a22'] : BULBS;
      c.fillStyle = cols[i % cols.length];
      c.beginPath(); c.moveTo(x - 0.1, y); c.lineTo(x + 0.1, y); c.lineTo(x, y + 0.24); c.closePath(); c.fill();
    }
  }
}

export function heart(c, x, y, s) {
  c.beginPath();
  c.moveTo(x, y + s * 0.35);
  c.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.45, y - s * 1.05, x, y - s * 0.45);
  c.bezierCurveTo(x + s * 0.45, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
  c.closePath();
}

export function cobweb(c, ox, oy, sx, sy, r) {
  c.strokeStyle = 'rgba(225, 230, 240, 0.4)'; c.lineWidth = 0.015;
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * (Math.PI / 2); c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + sx * Math.cos(a) * r, oy + sy * Math.sin(a) * r); c.stroke(); }
  for (const f of [0.35, 0.65, 0.95]) {
    c.beginPath();
    for (let i = 0; i <= 4; i++) { const a = (i / 4) * (Math.PI / 2), q = f * r * (i % 4 ? 0.88 : 1); i ? c.lineTo(ox + sx * Math.cos(a) * q, oy + sy * Math.sin(a) * q) : c.moveTo(ox + sx * q, oy); }
    c.stroke();
  }
}

export function egg(c, x, y, w, h, col, band) {
  c.save();
  c.beginPath(); c.ellipse(x, y, w / 2, h / 2, 0, 0, TAU); c.fillStyle = col; c.fill();
  c.clip();
  c.fillStyle = band; c.fillRect(x - w, y - h * 0.08, 2 * w, h * 0.16);
  c.fillStyle = 'rgba(255, 255, 255, 0.4)'; c.beginPath(); c.ellipse(x - w * 0.18, y - h * 0.22, w * 0.12, h * 0.1, -0.5, 0, TAU); c.fill();
  c.restore();
}

export function pumpkin(c, x, y, s) {
  c.fillStyle = '#e8741a';
  for (const o of [-0.45, 0.45, 0]) { c.beginPath(); c.ellipse(x + o * s, y, s * 0.55, s * 0.62, 0, 0, TAU); c.fill(); }
  c.strokeStyle = 'rgba(120, 50, 0, 0.5)'; c.lineWidth = 0.02;
  for (const o of [-0.3, 0.3]) { c.beginPath(); c.ellipse(x + o * s, y, s * 0.3, s * 0.6, 0, 0, TAU); c.stroke(); }
  c.fillStyle = '#4f7a24'; c.fillRect(x - s * 0.08, y - s * 0.85, s * 0.16, s * 0.28);
  c.fillStyle = '#ffd23f'; // the face, lit from inside
  c.beginPath(); c.moveTo(x - s * 0.42, y - s * 0.12); c.lineTo(x - s * 0.22, y - s * 0.34); c.lineTo(x - s * 0.12, y - s * 0.08); c.fill();
  c.beginPath(); c.moveTo(x + s * 0.42, y - s * 0.12); c.lineTo(x + s * 0.22, y - s * 0.34); c.lineTo(x + s * 0.12, y - s * 0.08); c.fill();
  c.beginPath(); c.moveTo(x - s * 0.4, y + s * 0.12);
  for (let k = 0; k <= 4; k++) c.lineTo(x - s * 0.4 + (k * s * 0.8) / 4, y + s * (k % 2 ? 0.22 : 0.36));
  c.lineTo(x + s * 0.4, y + s * 0.12); c.quadraticCurveTo(x, y + s * 0.2, x - s * 0.4, y + s * 0.12); c.fill();
}

export function googly(c, x, y, r) {
  for (const s of [-1, 1]) {
    c.fillStyle = '#ffffff'; c.strokeStyle = '#111111'; c.lineWidth = 0.02;
    c.beginPath(); c.arc(x + s * r * 1.1, y, r, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#111111';
    c.beginPath(); c.arc(x + s * r * 1.1 + r * 0.3 * s, y + r * 0.35, r * 0.48, 0, TAU); c.fill();
  }
}

/**
 * The garland under the level's ceiling: only while the ceiling is on screen, so it never hides a row coming down.
 * `room`: { x0, w (between the walls), ceiling (its y; above the screen while the level is scrolled) }.
 */
export function drawBackDeco(c, deco, room, now) {
  if (!deco || deco === 'aprilfools' || deco === 'easter' || room.ceiling < -0.5) return;
  garland(c, deco, room.x0, room.w, room.ceiling, now);
}

/**
 * Down both side walls, on the walls only: a strand of fairy lights at Christmas, of small hearts, flags, stars or
 * flowers at the other holidays. `walls`: { left, right (the walls' middles), top, bottom (y) }.
 */
export function drawWallDeco(c, deco, walls, now) {
  if (!deco || deco === 'aprilfools') return;
  const { top, bottom } = walls, step = 0.72, n = Math.floor((bottom - top) / step);
  for (const [side, x] of [[0, walls.left], [1, walls.right]]) {
    // the wire, winding a little
    c.strokeStyle = deco === 'christmas' ? 'rgba(40, 80, 40, 0.9)' : 'rgba(230, 232, 245, 0.45)';
    c.lineWidth = 0.022;
    c.beginPath();
    for (let i = 0; i <= n * 6; i++) { const y = top + (i / 6) * step, xx = x + Math.sin(i * 0.52 + side) * 0.07; i ? c.lineTo(xx, y) : c.moveTo(xx, y); }
    c.stroke();
    for (let i = 0; i < n; i++) {
      const y = top + (i + 0.5) * step, xx = x + Math.sin((i + 0.5) * 6 * 0.52 + side) * 0.07, k = i + side * 3;
      if (deco === 'christmas') {
        const on = 0.6 + 0.4 * Math.sin(now / 420 + k * 2.1);
        c.fillStyle = BULBS[k % BULBS.length];
        c.globalAlpha = 0.3 * on; c.beginPath(); c.arc(xx, y, 0.15, 0, TAU); c.fill();
        c.globalAlpha = on; c.beginPath(); c.ellipse(xx, y, 0.065, 0.085, 0, 0, TAU); c.fill();
        c.globalAlpha = 1;
      } else if (deco === 'valentine') {
        c.fillStyle = k % 2 ? '#ff7eb6' : '#e0435e'; heart(c, xx, y + 0.04, 0.11); c.fill();
      } else if (deco === 'easter') {
        c.fillStyle = ['#ffd23f', '#ff9ec4', '#9ccbff', '#c9a2ff'][k % 4];
        for (let p = 0; p < 5; p++) { const a = (p / 5) * TAU; c.beginPath(); c.arc(xx + Math.cos(a) * 0.06, y + Math.sin(a) * 0.06, 0.05, 0, TAU); c.fill(); }
        c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(xx, y, 0.04, 0, TAU); c.fill();
      } else if (deco === 'newyear') {
        c.fillStyle = k % 2 ? '#ffd166' : '#e6eaf3';
        c.globalAlpha = 0.7 + 0.3 * Math.sin(now / 350 + k * 1.3);
        const r = 0.1; c.beginPath();
        for (let p = 0; p < 10; p++) { const a = -Math.PI / 2 + (p * Math.PI) / 5, q = p % 2 ? r * 0.45 : r; c.lineTo(xx + Math.cos(a) * q, y + Math.sin(a) * q); }
        c.closePath(); c.fill(); c.globalAlpha = 1;
      } else { // little flags
        const cols = deco === 'halloween' ? ['#ff8a1c', '#5b2a86', '#1a1a22'] : BULBS, d = side ? -1 : 1;
        c.fillStyle = cols[k % cols.length];
        c.beginPath(); c.moveTo(xx, y - 0.09); c.lineTo(xx, y + 0.09); c.lineTo(xx + d * 0.16, y); c.closePath(); c.fill();
      }
    }
  }
}

/** Confetti lying on the floor: flat pieces, squashed by the floor's slant; some curled streamers. */
function confetti(c, at, cols, n, seed) {
  const { x0, w, back, front } = at;
  for (let i = 0; i < n; i++) {
    const x = x0 + 0.2 + hash(i, seed) * (w - 0.4), d = hash(i, seed + 1), y = back + 0.08 + d * (front - back - 0.12);
    c.save(); c.translate(x, y); c.scale(1, 0.45); c.rotate(hash(i, seed + 2) * 6);
    c.fillStyle = cols[i % cols.length]; c.globalAlpha = 0.65 + 0.35 * d; // nearer is brighter
    if (i % 3 === 0) { c.beginPath(); c.arc(0, 0, 0.045, 0, TAU); c.fill(); } else c.fillRect(-0.06, -0.03, 0.12, 0.06);
    c.restore();
  }
  c.lineWidth = 0.03; c.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const x = x0 + 0.5 + hash(i, seed + 5) * (w - 1), y = back + 0.15 + hash(i, seed + 6) * (front - back - 0.25);
    c.strokeStyle = cols[(i + 1) % cols.length]; c.globalAlpha = 0.85;
    c.beginPath(); c.moveTo(x - 0.3, y);
    for (let k = 1; k <= 6; k++) c.quadraticCurveTo(x - 0.3 + k * 0.1 - 0.05, y + (k % 2 ? -0.09 : 0.09), x - 0.3 + k * 0.1, y);
    c.stroke();
  }
  c.globalAlpha = 1;
}

/**
 * On the floor the cannon and the character stand on. `at`: { x0, w (the floor's width), back, front (y of its back
 * and front edge), cannon: { x, y }, props: { x0, x1 } (free floor on the cannon's other side, for a pumpkin or eggs) }.
 */
export function drawFloorDeco(c, deco, at, now) {
  if (!deco) return;
  const { x0, w, back, front } = at, mid = (at.props.x0 + at.props.x1) / 2, stand = (back + front) / 2 + 0.05;
  if (deco === 'christmas') {
    // snow heaped against the back wall, drifts on the tiles, a soft edge along the front
    c.fillStyle = 'rgba(240, 246, 255, 0.95)';
    c.beginPath(); c.moveTo(x0, back + 0.2);
    for (let i = 0; i <= 30; i++) { const x = x0 + (i / 30) * w; c.lineTo(x, back - 0.1 - 0.12 * hash(i, 3)); }
    c.lineTo(x0 + w, back + 0.2);
    for (let i = 30; i >= 0; i--) { const x = x0 + (i / 30) * w; c.lineTo(x, back + 0.1 + 0.12 * hash(i, 4)); }
    c.closePath(); c.fill();
    for (let i = 0; i < 7; i++) {
      const x = x0 + (i + 0.5) * (w / 7) + (hash(i, 5) - 0.5) * 0.8, y = back + 0.3 + hash(i, 6) * (front - back - 0.4);
      c.beginPath(); c.ellipse(x, y, 0.35 + 0.3 * hash(i, 9), 0.06 + 0.03 * hash(i, 10), 0, 0, TAU); c.fill();
    }
    c.beginPath(); c.moveTo(x0, front + 0.05);
    for (let i = 0; i <= 40; i++) { const x = x0 + (i / 40) * w; c.lineTo(x, front - 0.03 - 0.05 * hash(i, 11)); }
    c.lineTo(x0 + w, front + 0.05);
    for (let i = 40; i >= 0; i--) { const x = x0 + (i / 40) * w; c.lineTo(x, front + 0.05 + (i % 5 === 2 ? 0.12 * hash(i, 12) : 0)); } // icicle-ish drips
    c.closePath(); c.fill();
    c.fillStyle = '#ffffff'; // glitter
    for (let i = 0; i < 14; i++) { c.globalAlpha = 0.5 + 0.5 * Math.sin(now / 300 + i * 1.7); c.fillRect(x0 + hash(i, 7) * w, back + hash(i, 8) * (front - back), 0.03, 0.03); }
    c.globalAlpha = 1;
    // a little snowman beside the cannon
    const sx = mid, sy = stand;
    c.save(); c.translate(sx, sy); c.scale(1.35, 1.35); c.translate(-sx, -sy);
    c.fillStyle = 'rgba(0, 0, 0, 0.25)'; c.beginPath(); c.ellipse(sx, sy, 0.32, 0.07, 0, 0, TAU); c.fill();
    for (const [dy, r] of [[-0.26, 0.28], [-0.68, 0.2], [-0.98, 0.14]]) {
      const g = c.createRadialGradient(sx - r * 0.3, sy + dy - r * 0.3, r * 0.1, sx, sy + dy, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#b9c8e2');
      c.fillStyle = g; c.beginPath(); c.arc(sx, sy + dy, r, 0, TAU); c.fill();
    }
    c.fillStyle = '#1b1f2c'; for (const dx of [-0.05, 0.05]) { c.beginPath(); c.arc(sx + dx, sy - 1.01, 0.022, 0, TAU); c.fill(); }
    for (const dy of [-0.6, -0.72]) { c.beginPath(); c.arc(sx, sy + dy, 0.022, 0, TAU); c.fill(); }
    c.fillStyle = '#ff8a2a'; c.beginPath(); c.moveTo(sx, sy - 0.98); c.lineTo(sx - 0.17, sy - 0.95); c.lineTo(sx, sy - 0.94); c.fill();
    c.fillStyle = '#d9333f'; c.fillRect(sx - 0.17, sy - 0.88, 0.34, 0.06); c.fillRect(sx + 0.06, sy - 0.86, 0.07, 0.2);
    c.restore();
  } else if (deco === 'easter') {
    // grass along the back and the front edge of the floor, eggs in it
    c.lineCap = 'round';
    for (const [y, n, hgt] of [[back + 0.04, 30, 0.22], [front + 0.02, 36, 0.16]]) {
      for (let i = 0; i < n; i++) {
        const gx = x0 + (i + 0.5) * (w / n) + (hash(i, y) - 0.5) * 0.2;
        c.strokeStyle = i % 3 ? '#5fae4a' : '#7cc95a'; c.lineWidth = 0.035;
        for (const a of [-0.45, 0, 0.45]) { c.beginPath(); c.moveTo(gx, y); c.lineTo(gx + Math.sin(a) * 0.16, y - Math.cos(a) * (hgt * (0.7 + 0.5 * hash(i, 2)))); c.stroke(); }
      }
    }
    c.fillStyle = 'rgba(0, 0, 0, 0.25)'; c.beginPath(); c.ellipse(mid, stand, 0.9, 0.09, 0, 0, TAU); c.fill();
    egg(c, mid - 0.52, stand - 0.34, 0.5, 0.68, '#ffd23f', '#ff7eb6');
    egg(c, mid + 0.52, stand - 0.3, 0.46, 0.6, '#c9a2ff', '#ffd23f');
    egg(c, mid, stand - 0.26, 0.44, 0.56, '#9ccbff', '#ffffff');
  } else if (deco === 'halloween') {
    c.fillStyle = 'rgba(0, 0, 0, 0.3)'; c.beginPath(); c.ellipse(mid, stand, 0.5, 0.09, 0, 0, TAU); c.fill();
    // a glow from the pumpkin's face on the floor
    const glow = c.createRadialGradient(mid, stand, 0.05, mid, stand, 1.1);
    glow.addColorStop(0, `rgba(255, 170, 50, ${0.25 + 0.06 * Math.sin(now / 180)})`); glow.addColorStop(1, 'rgba(255, 140, 30, 0)');
    c.fillStyle = glow; c.beginPath(); c.ellipse(mid, stand, 1.1, 0.3, 0, 0, TAU); c.fill();
    pumpkin(c, mid, stand - 0.32, 0.46);
    cobweb(c, x0, back, 1, -1, 0.8);
    cobweb(c, x0 + w, back, -1, -1, 0.8);
  } else if (deco === 'newyear') {
    confetti(c, at, ['#ffd166', '#e6eaf3', '#c9962c', '#ff7eb6', '#5aa9ff'], 46, 7);
  } else if (deco === 'carnival') {
    confetti(c, at, BULBS, 46, 17);
  } else if (deco === 'valentine') {
    for (let i = 0; i < 26; i++) { // rose petals
      const x = x0 + 0.2 + hash(i, 7) * (w - 0.4), y = back + 0.06 + hash(i, 8) * (front - back - 0.1);
      c.save(); c.translate(x, y); c.scale(1, 0.5); c.rotate(hash(i, 9) * 6);
      c.fillStyle = i % 2 ? '#e0435e' : '#ff9ec4';
      c.beginPath(); c.ellipse(0, 0, 0.08, 0.05, 0, 0, TAU); c.fill();
      c.restore();
    }
    c.fillStyle = '#e0435e'; heart(c, mid, stand - 0.3, 0.45); c.fill(); // a big heart leaning on the wall
    c.fillStyle = 'rgba(255, 255, 255, 0.35)'; c.beginPath(); c.ellipse(mid - 0.15, stand - 0.5, 0.08, 0.05, -0.6, 0, TAU); c.fill();
  }
}

/** In front of everything near the cannon: April Fools' googly eyes on its dome; cobwebs in the top corners at Halloween. */
export function drawFrontDeco(c, deco, at) {
  if (deco === 'aprilfools') googly(c, at.cannon.x, at.cannon.y + 0.78, 0.13);
  if (deco === 'halloween') {
    cobweb(c, at.x0, 0, 1, 1, 0.7);
    cobweb(c, at.x0 + at.w, 0, -1, 1, 0.7);
  }
}
