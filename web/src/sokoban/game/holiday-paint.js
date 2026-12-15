// Holiday looks on the board: the player's outfits, boxes as presents, eggs or pumpkins, snow on the walls, cobwebs in
// the corners, the hidden Easter egg and the shapes of the holiday win bursts. Only looks: a box keeps its colour and
// its shape keeps the green glow and the check mark of a box at home, so nothing that matters is harder to read.
// paint.js calls these with `kit`: { ctx, T (the animation clock), cached, reach, mix, hash } (see paint.js).
const TAU = Math.PI * 2;
const GLOW = '#5ed39a';

/** A green badge with a white check mark: a box at home, where the crate's check mark would not show. */
function homeBadge(c, cx, cy, t) {
  c.fillStyle = GLOW;
  c.beginPath(); c.arc(cx, cy, t * 0.12, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(0, 40, 20, 0.35)'; c.lineWidth = Math.max(1, t * 0.02); c.stroke();
  c.strokeStyle = '#eafff3'; c.lineWidth = Math.max(1.5, t * 0.045); c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(cx - t * 0.055, cy); c.lineTo(cx - t * 0.015, cy + t * 0.045); c.lineTo(cx + t * 0.06, cy - t * 0.045); c.stroke();
}

// ---- boxes ----

/** A present wrapped in the box's colour, a golden ribbon round it and a bow on top. */
function present(kit, x, y, t, col, light, dark, home) {
  const c = kit.ctx, m = t * 0.08, w = t - 2 * m, bx = x + m, by = y + m - t * 0.04, h = w + t * 0.02, face = t * 0.16, r = t * 0.08;
  const blur = home ? Math.round(t * (0.35 + 0.12 * Math.sin(kit.T / 300))) : 0;
  kit.cached(home ? `present|${col}|${blur}` : null, bx + w / 2, by + h / 2, w / 2 + kit.reach(blur), () => {
    if (home) { kit.ctx.shadowColor = GLOW; kit.ctx.shadowBlur = blur; }
    kit.ctx.fillStyle = dark;
    kit.ctx.beginPath(); kit.ctx.roundRect(bx, by, w, h, r); kit.ctx.fill();
    kit.ctx.shadowBlur = 0;
  });
  const lid = h - face;
  const g = c.createLinearGradient(0, by, 0, by + lid);
  g.addColorStop(0, light); g.addColorStop(1, kit.mix(light, dark, 0.3));
  c.fillStyle = g;
  c.beginPath(); c.roundRect(bx, by, w, lid, r); c.fill();
  // the paper's pattern: little stars of light
  c.fillStyle = 'rgba(255, 255, 255, 0.28)';
  for (const [fx, fy] of [[0.18, 0.2], [0.8, 0.25], [0.22, 0.78], [0.75, 0.8]]) {
    const sx = bx + w * fx, sy = by + lid * fy, s = t * 0.035;
    c.beginPath(); c.moveTo(sx, sy - s); c.lineTo(sx + s * 0.35, sy - s * 0.35); c.lineTo(sx + s, sy); c.lineTo(sx + s * 0.35, sy + s * 0.35);
    c.lineTo(sx, sy + s); c.lineTo(sx - s * 0.35, sy + s * 0.35); c.lineTo(sx - s, sy); c.lineTo(sx - s * 0.35, sy - s * 0.35); c.fill();
  }
  // the ribbon: round the lid both ways and down the front
  const rw = t * 0.12, cx = bx + w / 2, cy = by + lid / 2;
  c.fillStyle = '#ffd166';
  c.fillRect(cx - rw / 2, by, rw, lid);
  c.fillRect(bx, cy - rw / 2, w, rw);
  c.fillStyle = '#c9962c';
  c.fillRect(cx - rw / 2, by + lid, rw, face);
  c.fillStyle = 'rgba(255, 255, 255, 0.35)';
  c.fillRect(cx - rw / 2, by, Math.max(1, rw * 0.25), lid);
  // the bow: two loops and their tails
  c.fillStyle = '#ffc23d'; c.strokeStyle = '#b07a12'; c.lineWidth = Math.max(1, t * 0.02);
  for (const s of [-1, 1]) {
    c.beginPath(); c.ellipse(cx + s * t * 0.11, cy - t * 0.05, t * 0.11, t * 0.065, s * -0.5, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + s * t * 0.12, cy + t * 0.13); c.lineTo(cx + s * t * 0.05, cy + t * 0.12); c.closePath(); c.fill();
  }
  if (home) homeBadge(c, cx, cy, t);
  else {
    c.fillStyle = '#ffd166';
    c.beginPath(); c.arc(cx, cy, t * 0.055, 0, TAU); c.fill(); c.stroke();
  }
  c.strokeStyle = 'rgba(255, 255, 255, 0.3)'; c.lineWidth = Math.max(1, t * 0.03);
  c.beginPath(); c.moveTo(bx + r, by + c.lineWidth / 2); c.lineTo(bx + w - r, by + c.lineWidth / 2); c.stroke();
}

function eggPath(c, cx, cy, ew, eh) {
  const top = cy - eh / 2, bot = cy + eh / 2;
  c.beginPath();
  c.moveTo(cx, top);
  c.bezierCurveTo(cx + ew * 0.4, top, cx + ew / 2, cy - eh * 0.08, cx + ew / 2, cy + eh * 0.1);
  c.bezierCurveTo(cx + ew / 2, cy + eh * 0.36, cx + ew * 0.28, bot, cx, bot);
  c.bezierCurveTo(cx - ew * 0.28, bot, cx - ew / 2, cy + eh * 0.36, cx - ew / 2, cy + eh * 0.1);
  c.bezierCurveTo(cx - ew / 2, cy - eh * 0.08, cx - ew * 0.4, top, cx, top);
  c.closePath();
}

/** A painted Easter egg in its colour: a white band with a zigzag, dots and a shine. `pattern` picks one of three. */
export function paintEgg(c, cx, cy, ew, eh, light, dark, pattern = 0) {
  const g = c.createRadialGradient(cx - ew * 0.18, cy - eh * 0.22, ew * 0.05, cx, cy, eh * 0.62);
  g.addColorStop(0, light); g.addColorStop(1, dark);
  eggPath(c, cx, cy, ew, eh);
  c.fillStyle = g; c.fill();
  c.save();
  c.clip();
  const lw = Math.max(1, ew * 0.05);
  c.fillStyle = 'rgba(255, 255, 255, 0.85)';
  c.fillRect(cx - ew, cy + eh * 0.02, ew * 2, eh * 0.16);
  c.strokeStyle = dark; c.lineWidth = lw; c.lineJoin = 'round';
  c.beginPath();
  for (let i = 0; i <= 8; i++) c.lineTo(cx - ew / 2 + (i * ew) / 8, cy + eh * (i % 2 ? 0.05 : 0.15));
  c.stroke();
  c.fillStyle = 'rgba(255, 255, 255, 0.8)';
  if (pattern % 3 === 0) for (const f of [-0.25, 0, 0.25]) { c.beginPath(); c.arc(cx + ew * f, cy - eh * 0.18, ew * 0.06, 0, TAU); c.fill(); }
  else if (pattern % 3 === 1) c.fillRect(cx - ew, cy - eh * 0.2, ew * 2, eh * 0.05);
  else for (const f of [-0.2, 0.2]) { c.beginPath(); c.arc(cx + ew * f, cy - eh * 0.2, ew * 0.08, 0, TAU); c.fill(); }
  c.fillRect(cx - ew, cy + eh * 0.27, ew * 2, eh * 0.04);
  c.restore();
  c.fillStyle = 'rgba(255, 255, 255, 0.4)';
  c.beginPath(); c.ellipse(cx - ew * 0.2, cy - eh * 0.25, ew * 0.08, eh * 0.12, -0.4, 0, TAU); c.fill();
  eggPath(c, cx, cy, ew, eh);
  c.strokeStyle = 'rgba(0, 0, 0, 0.3)'; c.lineWidth = lw * 0.6; c.stroke();
}

function egg(kit, x, y, t, col, light, dark, home) {
  const c = kit.ctx, ew = t * 0.66, eh = t * 0.84, cx = x + t / 2, cy = y + t - t * 0.08 - eh / 2;
  const blur = home ? Math.round(t * (0.35 + 0.12 * Math.sin(kit.T / 300))) : 0;
  if (home) {
    kit.cached(`egg|${col}|${blur}`, cx, cy, eh / 2 + kit.reach(blur), () => {
      kit.ctx.shadowColor = GLOW; kit.ctx.shadowBlur = blur;
      eggPath(kit.ctx, cx, cy, ew, eh); kit.ctx.fillStyle = dark; kit.ctx.fill();
      kit.ctx.shadowBlur = 0;
    });
  }
  paintEgg(c, cx, cy, ew, eh, light, dark, col);
  if (home) homeBadge(c, cx, cy + eh * 0.1, t);
}

/** A pumpkin in the box's colour with a carved face that glows (green at home). */
function pumpkin(kit, x, y, t, col, light, dark, home) {
  const c = kit.ctx, pw = t * 0.84, ph = t * 0.68, cx = x + t / 2, cy = y + t - t * 0.08 - ph / 2;
  const blur = home ? Math.round(t * (0.35 + 0.12 * Math.sin(kit.T / 300))) : 0;
  if (home) {
    kit.cached(`pumpkin|${col}|${blur}`, cx, cy, pw / 2 + kit.reach(blur), () => {
      kit.ctx.shadowColor = GLOW; kit.ctx.shadowBlur = blur;
      kit.ctx.fillStyle = dark;
      kit.ctx.beginPath(); kit.ctx.ellipse(cx, cy, pw / 2, ph / 2, 0, 0, TAU); kit.ctx.fill();
      kit.ctx.shadowBlur = 0;
    });
  }
  // the stem first: the lobes cover its foot
  c.fillStyle = '#5f7f2e'; c.strokeStyle = '#33461a'; c.lineWidth = Math.max(1, t * 0.02);
  c.beginPath(); c.moveTo(cx - t * 0.04, cy - ph * 0.38); c.quadraticCurveTo(cx - t * 0.03, cy - ph / 2 - t * 0.1, cx + t * 0.06, cy - ph / 2 - t * 0.12);
  c.lineTo(cx + t * 0.07, cy - ph / 2 - t * 0.07); c.quadraticCurveTo(cx + t * 0.03, cy - ph / 2 - t * 0.04, cx + t * 0.04, cy - ph * 0.38); c.closePath(); c.fill(); c.stroke();
  const lobe = (ox, rx) => {
    const g = c.createLinearGradient(0, cy - ph / 2, 0, cy + ph / 2);
    g.addColorStop(0, light); g.addColorStop(1, dark);
    c.fillStyle = g;
    c.beginPath(); c.ellipse(cx + ox, cy, rx, ph / 2, 0, 0, TAU); c.fill();
    c.strokeStyle = kit.mix(dark, '#000000', 0.25); c.lineWidth = Math.max(1, t * 0.025); c.stroke();
  };
  lobe(-pw * 0.25, pw * 0.25); lobe(pw * 0.25, pw * 0.25); lobe(0, pw * 0.26);
  // the carved face
  c.fillStyle = home ? '#b8ffd6' : '#ffd36b';
  const eye = (s) => { c.beginPath(); c.moveTo(cx + s * t * 0.05, cy - ph * 0.02); c.lineTo(cx + s * t * 0.2, cy - ph * 0.02); c.lineTo(cx + s * t * 0.13, cy - ph * 0.24); c.closePath(); c.fill(); };
  eye(-1); eye(1);
  c.beginPath();
  c.moveTo(cx - t * 0.22, cy + ph * 0.1);
  for (let i = 1; i <= 6; i++) c.lineTo(cx - t * 0.22 + (i * t * 0.44) / 6, cy + ph * (i % 2 ? 0.2 : 0.1));
  c.quadraticCurveTo(cx, cy + ph * 0.45, cx - t * 0.22, cy + ph * 0.1);
  c.fill();
}

/** Googly eyes stuck on the crate's lid, the pupils hanging down and wobbling. */
function googly(kit, x, y, t) {
  const c = kit.ctx, m = t * 0.08, w = t - 2 * m, bx = x + m, by = y + m - t * 0.04;
  for (const s of [-1, 1]) {
    const ex = bx + w / 2 + s * w * 0.19, ey = by + w * 0.3, r = t * 0.1;
    c.fillStyle = '#ffffff'; c.strokeStyle = 'rgba(0, 0, 0, 0.6)'; c.lineWidth = Math.max(1, t * 0.02);
    c.beginPath(); c.arc(ex, ey, r, 0, TAU); c.fill(); c.stroke();
    const a = Math.PI / 2 + Math.sin(kit.T / 380 + x * 0.1 + s) * 0.7;
    c.fillStyle = '#111111';
    c.beginPath(); c.arc(ex + Math.cos(a) * r * 0.45, ey + Math.sin(a) * r * 0.45, r * 0.5, 0, TAU); c.fill();
  }
}

/** Draws a box in the holiday's shape and returns true, or returns false for the plain crate. */
export function holidayBox(kit, deco, x, y, t, col, light, dark, home) {
  if (deco === 'christmas') present(kit, x, y, t, col, light, dark, home);
  else if (deco === 'easter') egg(kit, x, y, t, col, light, dark, home);
  else if (deco === 'halloween') pumpkin(kit, x, y, t, col, light, dark, home);
  else return false;
  return true;
}

/** What goes on top of the plain crate (April Fools' googly eyes). */
export function crateExtras(kit, deco, x, y, t) {
  if (deco === 'aprilfools') googly(kit, x, y, t);
}

// ---- the room ----

const W_UP = 1, W_DOWN = 2, W_LEFT = 4, W_RIGHT = 8;
const BULBS = ['#ff5c5c', '#ffd23f', '#5ed39a', '#5aa9ff', '#ff7eb6'];

/**
 * Snow on the open top edge of a wall (Christmas). It reaches a little into the tile behind the wall, so it is drawn
 * with what stands there (boxes, the player), just in front of them, and over the ice there.
 */
export function wallSnow(kit, px, py, t, nb) {
  const c = kit.ctx, x = Math.round(px / t), y = Math.round(py / t);
  const h = t * 0.16, l = nb & W_LEFT ? 0 : t * 0.03, r = nb & W_RIGHT ? 0 : t * 0.03;
  c.fillStyle = '#f4f8ff';
  c.beginPath();
  c.moveTo(px - l, py + h * 0.4);
  c.quadraticCurveTo(px - l, py - h * 0.35, px + t * 0.2, py - h * 0.3);
  c.lineTo(px + t * 0.8, py - h * 0.3);
  c.quadraticCurveTo(px + t + r, py - h * 0.35, px + t + r, py + h * 0.4);
  // a wavy lower edge, a drop hanging here and there
  for (let i = 4; i >= 0; i--) {
    const sx = px + (i / 4) * t, drop = kit.hash(x * 5 + i, y, 3) < 0.3 ? h * 0.5 : 0;
    c.quadraticCurveTo(sx + t * 0.125, py + h * (0.9 + 0.3 * kit.hash(x, y + i, 7)) + drop, sx, py + h * 0.55);
  }
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(160, 190, 230, 0.45)';
  c.fillRect(px - l, py + h * 0.45, t + l + r, Math.max(1, t * 0.02));
}

/** On a wall: fairy lights along its front (Christmas). */
export function wallExtras(kit, deco, px, py, t, nb, lip) {
  if (deco !== 'christmas') return;
  const c = kit.ctx, x = Math.round(px / t), y = Math.round(py / t);
  if (lip > 0) {
    const wy = py + t - lip + lip * 0.25;
    c.strokeStyle = 'rgba(20, 30, 20, 0.7)'; c.lineWidth = Math.max(1, t * 0.015);
    c.beginPath(); c.moveTo(px, wy); c.quadraticCurveTo(px + t / 4, wy + lip * 0.3, px + t / 2, wy); c.quadraticCurveTo(px + t * 0.75, wy + lip * 0.3, px + t, wy); c.stroke();
    for (let i = 0; i < 2; i++) {
      const bx = px + t * (0.25 + i * 0.5), col = BULBS[(x * 2 + i + y) % BULBS.length];
      c.fillStyle = col;
      c.beginPath(); c.ellipse(bx, wy + lip * 0.3, t * 0.035, t * 0.05, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.6)';
      c.beginPath(); c.arc(bx - t * 0.01, wy + lip * 0.25, t * 0.012, 0, TAU); c.fill();
    }
  }
}

/**
 * Snow blown against the foot of a wall, on the floor tile below it (Christmas). Drawn after what marks the tile (a
 * target, paint, an exit, ice), so it lies on top of them like part of the wall.
 */
export function wallDrift(kit, px, py, t, x, y) {
  const c = kit.ctx;
  c.fillStyle = 'rgba(240, 246, 255, 0.85)';
  c.beginPath(); c.moveTo(px, py);
  for (let i = 0; i <= 4; i++) c.quadraticCurveTo(px + (i - 0.5) * t / 4, py + t * (0.08 + 0.06 * kit.hash(x + i, y, 5)), px + (i * t) / 4, py + t * 0.03);
  c.lineTo(px + t, py); c.closePath(); c.fill();
}

/**
 * On a plain floor tile (no target, nothing on it): cobwebs in corners, grass and flowers, confetti or a petal. `wb`
 * (W_* bits): which neighbours are walls.
 */
export function floorExtras(kit, deco, px, py, t, x, y, wb) {
  const c = kit.ctx, h = kit.hash(x, y, 11);
  if (deco === 'halloween' && wb & W_UP && wb & (W_LEFT | W_RIGHT) && h < 0.7) {
    const s = wb & W_LEFT ? 1 : -1, ox = s > 0 ? px : px + t, r = t * 0.42;
    c.strokeStyle = 'rgba(225, 230, 240, 0.45)'; c.lineWidth = Math.max(0.6, t * 0.012);
    for (let i = 0; i <= 4; i++) { const a = (i / 4) * (Math.PI / 2); c.beginPath(); c.moveTo(ox, py); c.lineTo(ox + s * Math.cos(a) * r, py + Math.sin(a) * r); c.stroke(); }
    for (const f of [0.35, 0.65, 0.95]) {
      c.beginPath();
      for (let i = 0; i <= 4; i++) {
        const a = (i / 4) * (Math.PI / 2), q = f * r * (i % 4 ? 0.9 : 1);
        if (i === 0) c.moveTo(ox + s * q, py); else c.lineTo(ox + s * Math.cos(a) * q, py + Math.sin(a) * q);
      }
      c.stroke();
    }
    if (h < 0.25) { // its spider
      c.fillStyle = '#1a1a22';
      c.beginPath(); c.arc(ox + s * r * 0.55, py + r * 0.5, t * 0.04, 0, TAU); c.fill();
    }
  } else if (deco === 'easter' && wb & W_UP && h < 0.45) {
    const gx = px + t * (0.2 + 0.6 * kit.hash(y, x, 2));
    c.strokeStyle = '#5fae4a'; c.lineWidth = Math.max(1, t * 0.025); c.lineCap = 'round';
    for (const a of [-0.5, -0.15, 0.2, 0.5]) { c.beginPath(); c.moveTo(gx, py + t * 0.2); c.lineTo(gx + Math.sin(a) * t * 0.16, py + t * 0.2 - Math.cos(a) * t * 0.16); c.stroke(); }
    if (h < 0.2) {
      c.fillStyle = h < 0.1 ? '#ffd23f' : '#ff9ec4';
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; c.beginPath(); c.arc(gx + t * 0.07 + Math.cos(a) * t * 0.03, py + t * 0.06 + Math.sin(a) * t * 0.03, t * 0.025, 0, TAU); c.fill(); }
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(gx + t * 0.07, py + t * 0.06, t * 0.018, 0, TAU); c.fill();
    }
  } else if ((deco === 'carnival' || deco === 'newyear') && h < 0.35) {
    for (let i = 0; i < 3; i++) {
      c.fillStyle = BULBS[(x + y + i) % BULBS.length];
      c.save();
      c.translate(px + t * (0.15 + 0.7 * kit.hash(x, y, i + 20)), py + t * (0.15 + 0.7 * kit.hash(y, x, i + 30)));
      c.rotate(kit.hash(x, y, i) * 6);
      c.globalAlpha = 0.55;
      c.fillRect(-t * 0.03, -t * 0.015, t * 0.06, t * 0.03);
      c.restore();
    }
  } else if (deco === 'valentine' && h < 0.15) {
    c.save();
    c.translate(px + t * (0.25 + 0.5 * kit.hash(x, y, 4)), py + t * (0.25 + 0.5 * kit.hash(y, x, 4)));
    c.rotate(h * 40);
    c.globalAlpha = 0.6;
    c.fillStyle = '#e0435e';
    c.beginPath(); c.ellipse(0, 0, t * 0.06, t * 0.035, 0, 0, TAU); c.fill();
    c.restore();
  }
}

/** The hidden Easter egg on a floor tile: small, half in a tuft of grass. `p` (0-1): it is being found, hops and fades. */
export function hiddenEgg(c, px, py, t, p = 0) {
  const cx = px + t * 0.62, base = py + t * 0.8;
  c.save();
  c.globalAlpha = 1 - p;
  const ew = t * 0.26, eh = t * 0.34, lift = Math.sin(Math.PI * Math.min(1, p * 1.4)) * t * 0.6;
  paintEgg(c, cx, base - eh / 2 - lift, ew, eh, '#ffe27a', '#e0901a', 2);
  if (p === 0) {
    c.strokeStyle = '#4f9c3c'; c.lineWidth = Math.max(1, t * 0.025); c.lineCap = 'round';
    for (const [o, a] of [[-0.16, -0.4], [-0.1, -0.1], [-0.04, 0.25], [0.08, -0.25], [0.14, 0.15], [0.19, 0.45]]) {
      c.beginPath(); c.moveTo(cx + o * t, base); c.lineTo(cx + o * t + Math.sin(a) * t * 0.14, base - Math.cos(a) * t * 0.14); c.stroke();
    }
  }
  c.restore();
}

// ---- the player's outfits ----

/** Behind the body: bunny ears. `o`: the pose (sway, bob: how the hat swings after a move). */
export function outfitBack(c, outfit, px, cy, rx, ry, t, o) {
  if (outfit !== 'bunny') return;
  const sway = o.sway ?? 0, bob = o.bob ?? 0;
  for (const s of [-1, 1]) {
    c.save();
    c.translate(px + s * rx * 0.36, cy - ry * 0.62);
    c.rotate(s * 0.2 + sway * 0.35 + (s > 0 ? 0.15 + bob * 0.3 : 0));
    const len = ry * 1.05, wid = rx * 0.27;
    c.fillStyle = '#f6f2ec'; c.strokeStyle = 'rgba(10, 30, 70, 0.45)'; c.lineWidth = Math.max(1, t * 0.025);
    c.beginPath(); c.ellipse(0, -len / 2, wid, len / 2, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#ffb3c7';
    c.beginPath(); c.ellipse(0, -len / 2 + len * 0.05, wid * 0.5, len * 0.36, 0, 0, TAU); c.fill();
    c.restore();
  }
}

function pompom(c, x, y, r) {
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.fillStyle = 'rgba(180, 195, 220, 0.6)';
  c.beginPath(); c.arc(x + r * 0.25, y + r * 0.3, r * 0.55, 0, TAU); c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(x - r * 0.15, y - r * 0.15, r * 0.65, 0, TAU); c.fill();
}

function heart(c, x, y, s) {
  c.beginPath();
  c.moveTo(x, y + s * 0.35);
  c.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.45, y - s * 1.05, x, y - s * 0.45);
  c.bezierCurveTo(x + s * 0.45, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
  c.closePath();
}

/** In front of the body, after the face: the hats, noses, glasses and the party horn. */
export function outfitFront(c, outfit, px, cy, rx, ry, t, o, scarf = false) {
  if (!outfit) return;
  const sway = o.sway ?? 0, bob = o.bob ?? 0, lw = Math.max(1, t * 0.025);
  const lookX = o.lookX ?? 0;
  c.lineJoin = 'round'; c.lineCap = 'round';
  if (outfit === 'santa') {
    if (scarf) { // Christmas Eve to Boxing Day: a scarf too
      c.save();
      c.beginPath(); c.ellipse(px, cy, rx * 1.02, ry * 1.02, 0, 0, TAU); c.clip();
      c.fillStyle = '#2f9e5b';
      c.fillRect(px - rx * 1.1, cy + ry * 0.42, rx * 2.2, ry * 0.24);
      c.fillStyle = '#e8f0ea';
      for (let i = -3; i <= 3; i++) c.fillRect(px + i * rx * 0.3, cy + ry * 0.42, rx * 0.1, ry * 0.24);
      c.restore();
      c.fillStyle = '#2f9e5b';
      c.save(); c.translate(px + rx * 0.45, cy + ry * 0.55); c.rotate(0.15 - sway * 0.3);
      c.beginPath(); c.roundRect(-rx * 0.12, 0, rx * 0.26, ry * 0.55, rx * 0.05); c.fill();
      c.fillStyle = '#e8f0ea'; c.fillRect(-rx * 0.12, ry * 0.18, rx * 0.26, ry * 0.08); c.fillRect(-rx * 0.12, ry * 0.36, rx * 0.26, ry * 0.08);
      c.restore();
    }
    const by = cy - ry * 0.7;
    const tipX = px + rx * (0.95 + sway * 0.4), tipY = cy - ry * (1.25 + bob * 0.15);
    const g = c.createLinearGradient(px, cy - ry * 1.7, px, by);
    g.addColorStop(0, '#ff6b6b'); g.addColorStop(1, '#c41f32');
    c.fillStyle = g; c.strokeStyle = 'rgba(90, 0, 15, 0.6)'; c.lineWidth = lw;
    c.beginPath();
    c.moveTo(px - rx * 0.72, by);
    c.bezierCurveTo(px - rx * 0.55, cy - ry * 1.6, px + rx * 0.3, cy - ry * 1.95, tipX, tipY);
    c.quadraticCurveTo(px + rx * 0.45, cy - ry * 1.25, px + rx * 0.72, by);
    c.closePath(); c.fill(); c.stroke();
    // the white brim, round the head
    c.fillStyle = '#f4f6fb'; c.strokeStyle = 'rgba(120, 135, 165, 0.7)';
    c.beginPath(); c.roundRect(px - rx * 0.82, by - ry * 0.13, rx * 1.64, ry * 0.3, ry * 0.15); c.fill(); c.stroke();
    pompom(c, tipX, tipY, rx * 0.2);
  } else if (outfit === 'party') {
    const bx = px + rx * 0.12, by = cy - ry * 0.78, ax = bx + rx * (0.2 + sway * 0.15), ay = cy - ry * (1.95 + bob * 0.1);
    c.save();
    c.beginPath(); c.moveTo(bx - rx * 0.42, by); c.lineTo(ax, ay); c.lineTo(bx + rx * 0.42, by); c.quadraticCurveTo(bx, by + ry * 0.12, bx - rx * 0.42, by); c.closePath();
    c.fillStyle = '#c58bff'; c.fill();
    c.clip();
    c.strokeStyle = '#ffd23f'; c.lineWidth = Math.max(1.5, t * 0.05);
    for (let i = 0; i < 4; i++) { const yy = by - (i + 0.5) * ry * 0.3; c.beginPath(); c.moveTo(bx - rx, yy + ry * 0.12); c.lineTo(bx + rx, yy - ry * 0.12); c.stroke(); }
    c.restore();
    c.strokeStyle = 'rgba(60, 20, 90, 0.6)'; c.lineWidth = lw;
    c.beginPath(); c.moveTo(bx - rx * 0.42, by); c.lineTo(ax, ay); c.lineTo(bx + rx * 0.42, by); c.stroke();
    c.fillStyle = '#ffd23f';
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + (o.clock ?? 0) / 400; c.beginPath(); c.arc(ax + Math.cos(a) * rx * 0.1, ay + Math.sin(a) * rx * 0.1, rx * 0.08, 0, TAU); c.fill(); }
    if (o.horn > 0) { // a party horn, blown after a push
      const d = lookX < -0.05 ? -1 : 1, h = o.horn, mx = px + d * rx * 0.15, my = cy + ry * 0.38, len = rx * 1.35 * h;
      c.strokeStyle = '#ff7b9c'; c.lineWidth = ry * 0.16;
      c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + d * len, my); c.stroke();
      if (h < 0.9) { c.lineWidth = ry * 0.1; c.beginPath(); c.arc(mx + d * len, my - ry * 0.1, ry * 0.1 * (1 - h) + ry * 0.02, 0, TAU); c.stroke(); }
      c.strokeStyle = 'rgba(255, 255, 255, 0.8)'; c.lineWidth = ry * 0.05;
      for (let i = 1; i <= 3; i++) { const sx = mx + d * len * (i / 4); c.beginPath(); c.moveTo(sx, my - ry * 0.07); c.lineTo(sx, my + ry * 0.07); c.stroke(); }
      c.fillStyle = '#ffd23f';
      c.beginPath(); c.roundRect(mx - rx * 0.1, my - ry * 0.1, rx * 0.2, ry * 0.2, rx * 0.04); c.fill();
    }
  } else if (outfit === 'jester') {
    const by = cy - ry * 0.68;
    for (const s of [-1, 1]) {
      const tx = px + s * rx * (1.2 + sway * s * 0.2), ty = cy - ry * (1.1 + bob * 0.2) + sway * s * ry * 0.15;
      c.fillStyle = s < 0 ? '#ff5c8a' : '#ffd23f'; c.strokeStyle = 'rgba(60, 20, 40, 0.55)'; c.lineWidth = lw;
      c.beginPath();
      c.moveTo(px, by);
      c.quadraticCurveTo(px + s * rx * 0.2, cy - ry * 1.75, tx, ty);
      c.quadraticCurveTo(px + s * rx * 0.75, cy - ry * 1.05, px + s * rx * 0.75, by);
      c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#ffe680'; c.strokeStyle = '#a77d00';
      c.beginPath(); c.arc(tx, ty + rx * 0.08, rx * 0.12, 0, TAU); c.fill(); c.stroke();
    }
    c.fillStyle = '#7a4dff';
    c.beginPath(); c.roundRect(px - rx * 0.8, by - ry * 0.1, rx * 1.6, ry * 0.22, ry * 0.11); c.fill();
    // the red nose
    const nx = px + lookX * rx * 0.14, ny = cy + ry * 0.18;
    const g = c.createRadialGradient(nx - rx * 0.06, ny - rx * 0.06, 0, nx, ny, rx * 0.18);
    g.addColorStop(0, '#ff8a8a'); g.addColorStop(1, '#d4141e');
    c.fillStyle = g;
    c.beginPath(); c.arc(nx, ny, rx * 0.17, 0, TAU); c.fill();
  } else if (outfit === 'hearts') {
    // heart-shaped cheeks and a headband with two hearts on springs
    c.fillStyle = 'rgba(255, 77, 120, 0.85)';
    for (const s of [-1, 1]) { heart(c, px + s * rx * 0.55 + lookX * rx * 0.12, cy + ry * 0.24, rx * 0.15); c.fill(); }
    c.strokeStyle = '#2a1a3a'; c.lineWidth = lw;
    c.beginPath(); c.ellipse(px, cy, rx * 0.88, ry * 0.88, 0, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    for (const s of [-1, 1]) {
      const fx = px + s * rx * 0.45, fy = cy - ry * 0.75;
      const hx = px + s * rx * 0.62 + sway * rx * 0.25, hy = cy - ry * (1.55 + bob * 0.2);
      c.beginPath(); c.moveTo(fx, fy);
      for (let i = 1; i <= 6; i++) c.lineTo(fx + (hx - fx) * (i / 6) + (i % 2 ? s : -s) * rx * 0.06, fy + (hy - fy) * (i / 6));
      c.stroke();
      c.fillStyle = '#ff4d6d';
      heart(c, hx, hy, rx * 0.3); c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.5)';
      c.beginPath(); c.arc(hx - rx * 0.08, hy - rx * 0.07, rx * 0.04, 0, TAU); c.fill();
    }
  } else if (outfit === 'witch') {
    const by = cy - ry * 0.72, tipX = px + rx * (0.75 + sway * 0.35), tipY = cy - ry * (1.95 + bob * 0.15);
    c.fillStyle = '#2b1d45'; c.strokeStyle = 'rgba(10, 5, 20, 0.8)'; c.lineWidth = lw;
    c.beginPath(); c.ellipse(px, by, rx * 1.3, ry * 0.2, 0, 0, TAU); c.fill(); c.stroke();
    c.beginPath();
    c.moveTo(px - rx * 0.6, by);
    c.quadraticCurveTo(px - rx * 0.2, cy - ry * 1.5, px + rx * 0.2, cy - ry * 1.65);
    c.quadraticCurveTo(px + rx * 0.45, cy - ry * 1.8, tipX, tipY);
    c.quadraticCurveTo(px + rx * 0.35, cy - ry * 1.4, px + rx * 0.6, by);
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ff9f1c';
    c.beginPath(); c.moveTo(px - rx * 0.58, by - ry * 0.02); c.lineTo(px + rx * 0.58, by - ry * 0.02); c.lineTo(px + rx * 0.52, by - ry * 0.2); c.lineTo(px - rx * 0.52, by - ry * 0.2); c.closePath(); c.fill();
    c.strokeStyle = '#ffd23f'; c.lineWidth = lw * 1.2;
    c.strokeRect(px - rx * 0.1, by - ry * 0.2, rx * 0.2, ry * 0.18);
  } else if (outfit === 'disguise') {
    // the joke glasses: thick black rims, bushy brows, a big nose and a moustache
    const ex = rx * 0.32, ey = cy - ry * 0.08, shift = lookX * rx * 0.18;
    c.strokeStyle = '#111111'; c.lineWidth = Math.max(1.5, t * 0.04);
    for (const s of [-1, 1]) {
      c.beginPath(); c.roundRect(px + s * ex + shift - rx * 0.24, ey - ry * 0.24, rx * 0.48, ry * 0.42, rx * 0.12); c.stroke();
      c.lineWidth = Math.max(2, t * 0.06);
      c.beginPath(); c.moveTo(px + s * ex + shift - rx * 0.24, ey - ry * 0.36); c.quadraticCurveTo(px + s * ex + shift, ey - ry * 0.48, px + s * ex + shift + rx * 0.24, ey - ry * 0.36); c.stroke();
      c.lineWidth = Math.max(1.5, t * 0.04);
    }
    c.beginPath(); c.moveTo(px + shift - ex + rx * 0.24, ey - ry * 0.05); c.quadraticCurveTo(px + shift, ey - ry * 0.15, px + shift + ex - rx * 0.24, ey - ry * 0.05); c.stroke();
    const nx = px + shift * 1.1, ny = cy + ry * 0.2;
    c.fillStyle = '#f3a98c'; c.strokeStyle = 'rgba(120, 50, 30, 0.6)'; c.lineWidth = lw;
    c.beginPath(); c.ellipse(nx, ny, rx * 0.16, ry * 0.2, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#1a1a1a';
    for (const s of [-1, 1]) {
      c.beginPath(); c.moveTo(nx, ny + ry * 0.18);
      c.quadraticCurveTo(nx + s * rx * 0.3, ny + ry * 0.12, nx + s * rx * 0.42, ny + ry * 0.32);
      c.quadraticCurveTo(nx + s * rx * 0.22, ny + ry * 0.4, nx, ny + ry * 0.3);
      c.fill();
    }
  }
}

// ---- the holiday win bursts ----

/** One piece of a win burst, at the origin (the caller has moved and turned the canvas). */
export function drawBurstPiece(c, p) {
  const s = p.size;
  c.fillStyle = p.color; c.strokeStyle = p.color;
  switch (p.shape) {
    case 'flake': {
      c.lineWidth = Math.max(1, s * 0.16); c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI;
        c.beginPath(); c.moveTo(-Math.cos(a) * s, -Math.sin(a) * s); c.lineTo(Math.cos(a) * s, Math.sin(a) * s); c.stroke();
      }
      break;
    }
    case 'star': {
      c.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.45 : s, a = (i / 10) * TAU - Math.PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      c.closePath(); c.fill();
      break;
    }
    case 'heart': heart(c, 0, 0, s * 0.8); c.fill(); break;
    case 'egg': paintEgg(c, 0, 0, s * 1.3, s * 1.7, p.color, p.dark ?? p.color, p.pattern ?? 0); break;
    case 'chick': {
      c.fillStyle = '#ffd84d';
      c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill();
      c.fillStyle = '#ff9f1c';
      c.beginPath(); c.moveTo(s * 0.8, -s * 0.1); c.lineTo(s * 1.3, s * 0.05); c.lineTo(s * 0.8, s * 0.2); c.fill();
      c.fillStyle = '#222222';
      c.beginPath(); c.arc(s * 0.35, -s * 0.25, s * 0.14, 0, TAU); c.fill();
      c.fillStyle = '#ffc21a';
      c.beginPath(); c.ellipse(-s * 0.2, s * 0.15, s * 0.45, s * 0.28, -0.5, 0, TAU); c.fill();
      break;
    }
    case 'bat': {
      c.fillStyle = '#1d1628';
      c.beginPath();
      c.moveTo(0, -s * 0.2);
      for (const d of [-1, 1]) {
        c.moveTo(0, 0);
        c.quadraticCurveTo(d * s * 0.6, -s * 0.9, d * s * 1.4, -s * 0.3);
        c.quadraticCurveTo(d * s * 1.1, 0, d * s * 1.0, s * 0.25);
        c.quadraticCurveTo(d * s * 0.7, 0, d * s * 0.5, s * 0.3);
        c.quadraticCurveTo(d * s * 0.3, 0, 0, s * 0.3);
      }
      c.fill();
      c.beginPath(); c.arc(0, 0, s * 0.3, 0, TAU); c.fill();
      c.fillStyle = '#ffd23f';
      c.beginPath(); c.arc(-s * 0.1, -s * 0.05, s * 0.06, 0, TAU); c.arc(s * 0.1, -s * 0.05, s * 0.06, 0, TAU); c.fill();
      break;
    }
    case 'streamer': {
      c.lineWidth = Math.max(1.5, s * 0.3); c.lineCap = 'round';
      c.beginPath(); c.moveTo(-s * 2, 0);
      for (let i = 1; i <= 8; i++) c.lineTo(-s * 2 + (i * s * 4) / 8, Math.sin(i * 1.3 + p.wob) * s * 0.7);
      c.stroke();
      break;
    }
    case 'spark': c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill(); break;
    default:
      if (p.round) { c.beginPath(); c.arc(0, 0, s / 2.4, 0, TAU); c.fill(); }
      else c.fillRect(-s / 2, -s / 4, s, s / 2);
  }
}
