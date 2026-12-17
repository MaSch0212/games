// Bubbles: the holiday looks of the board (shared/holiday.ts says which holiday it is). Only looks: a bubble keeps its
// colour and symbol. Everything is in the renderer's canvas units (one bubble = 1). The character's outfit comes from
// Sokoban (sokoban/game/paint.js setDeco), like the holiday itself.
const TAU = Math.PI * 2;
const BULBS = ['#ff5c5c', '#ffd23f', '#5ed39a', '#5aa9ff', '#ff7eb6'];
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** On a bubble's picture, drawn into it (h: its centre, rr: its radius in the picture's pixels): a bauble's cap at Christmas. */
export function bubbleDeco(g, deco, h, rr) {
  if (deco !== 'christmas') return;
  const w = rr * 0.42, top = h - rr * 0.97, ch = rr * 0.24;
  const gold = g.createLinearGradient(h - w / 2, 0, h + w / 2, 0);
  gold.addColorStop(0, '#9c6a12'); gold.addColorStop(0.4, '#ffe08a'); gold.addColorStop(1, '#b07a12');
  g.fillStyle = gold;
  g.beginPath(); g.roundRect(h - w / 2, top, w, ch, rr * 0.05); g.fill();
  g.fillStyle = 'rgba(80, 50, 0, 0.35)';
  for (let k = 1; k < 4; k++) g.fillRect(h - w / 2 + (w * k) / 4 - rr * 0.01, top + ch * 0.2, rr * 0.02, ch * 0.7);
}

/** A garland across the top of the screen (behind the bubbles): bulbs, pennants or hearts. `w`: the room's width. */
function garland(c, deco, x0, w, now) {
  const n = Math.round(w / 0.9), sag = 0.08, y0 = 0;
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

function heart(c, x, y, s) {
  c.beginPath();
  c.moveTo(x, y + s * 0.35);
  c.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.45, y - s * 1.05, x, y - s * 0.45);
  c.bezierCurveTo(x + s * 0.45, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
  c.closePath();
}

function cobweb(c, ox, oy, sx, sy, r) {
  c.strokeStyle = 'rgba(225, 230, 240, 0.4)'; c.lineWidth = 0.015;
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * (Math.PI / 2); c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + sx * Math.cos(a) * r, oy + sy * Math.sin(a) * r); c.stroke(); }
  for (const f of [0.35, 0.65, 0.95]) {
    c.beginPath();
    for (let i = 0; i <= 4; i++) { const a = (i / 4) * (Math.PI / 2), q = f * r * (i % 4 ? 0.88 : 1); i ? c.lineTo(ox + sx * Math.cos(a) * q, oy + sy * Math.sin(a) * q) : c.moveTo(ox + sx * q, oy); }
    c.stroke();
  }
}

function egg(c, x, y, w, h, col, band) {
  c.save();
  c.beginPath(); c.ellipse(x, y, w / 2, h / 2, 0, 0, TAU); c.fillStyle = col; c.fill();
  c.clip();
  c.fillStyle = band; c.fillRect(x - w, y - h * 0.08, 2 * w, h * 0.16);
  c.fillStyle = 'rgba(255, 255, 255, 0.4)'; c.beginPath(); c.ellipse(x - w * 0.18, y - h * 0.22, w * 0.12, h * 0.1, -0.5, 0, TAU); c.fill();
  c.restore();
}

function pumpkin(c, x, y, s) {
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

function googly(c, x, y, r) {
  for (const s of [-1, 1]) {
    c.fillStyle = '#ffffff'; c.strokeStyle = '#111111'; c.lineWidth = 0.02;
    c.beginPath(); c.arc(x + s * r * 1.1, y, r, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#111111';
    c.beginPath(); c.arc(x + s * r * 1.1 + r * 0.3 * s, y + r * 0.35, r * 0.48, 0, TAU); c.fill();
  }
}

/**
 * The garland across the top of the screen, over the top edge of the first row. `room`: { x0, w } (the room between the walls).
 */
export function drawBackDeco(c, deco, room, now) {
  if (!deco || deco === 'aprilfools' || deco === 'easter') return;
  garland(c, deco, room.x0, room.w, now);
}

/**
 * In front of the room's floor, around the cannon: snow, grass, eggs, a pumpkin, confetti, cobwebs. `at`: { x0, w,
 * floor (y of the floor), cannon: { x, y }, spot: { x } (a free spot between the reserve and the cannon) }.
 */
export function drawFloorDeco(c, deco, at, now) {
  if (!deco) return;
  const { x0, w, floor } = at;
  if (deco === 'christmas') {
    // snow drifts along the floor
    c.fillStyle = 'rgba(244, 248, 255, 0.92)';
    c.beginPath(); c.moveTo(x0, floor);
    for (let i = 0; i <= 24; i++) { const x = x0 + (i / 24) * w; c.lineTo(x, floor - 0.06 - 0.1 * hash(i, 3) - (i % 6 === 0 ? 0.06 : 0)); }
    c.lineTo(x0 + w, floor); c.closePath(); c.fill();
  } else if (deco === 'easter') {
    c.strokeStyle = '#5fae4a'; c.lineWidth = 0.03; c.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      const gx = x0 + (i + 0.5) * (w / 22) + (hash(i, 1) - 0.5) * 0.2;
      for (const a of [-0.45, 0, 0.45]) { c.beginPath(); c.moveTo(gx, floor); c.lineTo(gx + Math.sin(a) * 0.16, floor - Math.cos(a) * (0.14 + 0.1 * hash(i, 2))); c.stroke(); }
    }
    egg(c, at.spot.x - 0.2, floor - 0.2, 0.3, 0.4, '#ffd23f', '#ff7eb6');
    egg(c, at.spot.x + 0.17, floor - 0.16, 0.26, 0.33, '#9ccbff', '#ffffff');
  } else if (deco === 'halloween') {
    pumpkin(c, at.spot.x, floor - 0.27, 0.42);
    cobweb(c, x0, floor, 1, -1, 0.75);
    cobweb(c, x0 + w, floor, -1, -1, 0.75);
  } else if (deco === 'carnival' || deco === 'newyear' || deco === 'valentine') {
    for (let i = 0; i < 26; i++) {
      const x = x0 + hash(i, 7) * w, y = floor - 0.05 - hash(i, 8) * 0.5;
      c.save(); c.translate(x, y); c.rotate(hash(i, 9) * 6); c.globalAlpha = 0.6;
      if (deco === 'valentine') { c.fillStyle = i % 2 ? '#e0435e' : '#ff9ec4'; c.beginPath(); c.ellipse(0, 0, 0.06, 0.035, 0, 0, TAU); c.fill(); }
      else { c.fillStyle = deco === 'newyear' ? (i % 2 ? '#ffd166' : '#e6eaf3') : BULBS[i % BULBS.length]; c.fillRect(-0.04, -0.02, 0.08, 0.04); }
      c.restore();
    }
  }
}

/** In front of everything near the cannon: April Fools' googly eyes on its dome; cobwebs in the top corners at Halloween. */
export function drawFrontDeco(c, deco, at) {
  if (deco === 'aprilfools') googly(c, at.cannon.x, at.cannon.y + 0.62, 0.13);
  if (deco === 'halloween') {
    cobweb(c, at.x0, 0, 1, 1, 0.7);
    cobweb(c, at.x0 + at.w, 0, -1, 1, 0.7);
  }
}
