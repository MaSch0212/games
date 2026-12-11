// Canvas drawing of the tiles, boxes and player, shared by the board and the tutorial illustrations.
// `ctx` is the context currently drawn on: the board sets it with use() before every frame.
let ctx = null;
export const use = (c) => { ctx = c; };

const BOX = [['#b9783a', '#7d4c1d'], ['#d9505e', '#8f2633'], ['#3f8cf0', '#1f5aa8'], ['#9b6cf2', '#5f3bb0']];
const ID_COL = ['#ffb547', '#38d0e0', '#ff7eb6'];

export function drawWall(px, py, t) {
  ctx.fillStyle = '#3a4156';
  ctx.fillRect(px, py, t, t);
  ctx.fillStyle = '#4b546e';
  ctx.fillRect(px + 2, py + 2, t - 4, t / 2 - 3);
  ctx.fillStyle = '#2b3042';
  ctx.fillRect(px + 2, py + t / 2 + 1, t - 4, t / 2 - 3);
}

export function drawIce(px, py, t, k) {
  ctx.fillStyle = (k % 2) ? '#2d5877' : '#2a5270';
  ctx.fillRect(px, py, t, t);
  ctx.strokeStyle = 'rgba(190, 235, 255, 0.55)';
  ctx.lineWidth = Math.max(1.5, t * 0.05);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px + t * 0.2, py + t * 0.45); ctx.lineTo(px + t * 0.45, py + t * 0.2);
  ctx.moveTo(px + t * 0.5, py + t * 0.8); ctx.lineTo(px + t * 0.8, py + t * 0.5);
  ctx.stroke();
}

export function drawArrow(px, py, t, dir) {
  ctx.save();
  ctx.translate(px + t / 2, py + t / 2);
  ctx.rotate([-Math.PI / 2, Math.PI / 2, Math.PI, 0][dir]);
  ctx.strokeStyle = 'rgba(143, 180, 255, 0.9)';
  ctx.lineWidth = Math.max(2, t * 0.09);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-t * 0.22, 0); ctx.lineTo(t * 0.22, 0);
  ctx.moveTo(t * 0.04, -t * 0.2); ctx.lineTo(t * 0.24, 0); ctx.lineTo(t * 0.04, t * 0.2);
  ctx.stroke();
  ctx.restore();
}

export function drawHole(px, py, t) {
  const cx = px + t / 2, cy = py + t / 2;
  const g = ctx.createRadialGradient(cx, cy, t * 0.05, cx, cy, t * 0.42);
  g.addColorStop(0, '#05070b'); g.addColorStop(0.8, '#0b0e15'); g.addColorStop(1, '#2a3042');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.4, 0, Math.PI * 2); ctx.fill();
}

// Crumbling floor that is still whole: a sandy slab with cracks.
export function drawCrumble(px, py, t) {
  ctx.save();
  ctx.fillStyle = '#4a4436';
  ctx.beginPath(); ctx.roundRect(px + t * 0.08, py + t * 0.08, t * 0.84, t * 0.84, t * 0.1); ctx.fill();
  ctx.strokeStyle = '#1d1b16';
  ctx.lineWidth = Math.max(1.5, t * 0.045);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const crack = (pts) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, px + x * t, py + y * t)); ctx.stroke(); };
  crack([[0.2, 0.3], [0.38, 0.42], [0.5, 0.36], [0.62, 0.55], [0.8, 0.6]]);
  crack([[0.5, 0.36], [0.46, 0.18]]);
  crack([[0.38, 0.42], [0.32, 0.7], [0.45, 0.82]]);
  crack([[0.62, 0.55], [0.7, 0.78]]);
  ctx.restore();
}

export function drawFilled(px, py, t) {
  ctx.fillStyle = '#383e52';
  ctx.beginPath(); ctx.roundRect(px + t * 0.15, py + t * 0.15, t * 0.7, t * 0.7, t * 0.12); ctx.fill();
}

export function drawPlate(px, py, t, id, pressed) {
  ctx.strokeStyle = ID_COL[id];
  ctx.fillStyle = ID_COL[id];
  ctx.lineWidth = Math.max(2, t * 0.07);
  ctx.globalAlpha = pressed ? 1 : 0.8;
  ctx.beginPath(); ctx.roundRect(px + t * 0.22, py + t * 0.22, t * 0.56, t * 0.56, t * 0.1); ctx.stroke();
  ctx.globalAlpha = pressed ? 0.85 : 0.18;
  ctx.fill();
  ctx.globalAlpha = 1;
}

// A latching switch: a plate with a bolt in the middle; once latched it stays pressed and the bolt is shot.
export function drawLatch(px, py, t, id, latched) {
  drawPlate(px, py, t, id, latched);
  const cx = px + t / 2, cy = py + t / 2;
  ctx.save();
  ctx.strokeStyle = latched ? '#242a3b' : ID_COL[id];
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = Math.max(1.5, t * 0.05);
  // the shackle of a small padlock: shut when latched, lifted open (free on the left) before
  const top = latched ? cy - t * 0.05 : cy - t * 0.13;
  ctx.beginPath(); ctx.moveTo(cx - t * 0.08, latched ? cy - t * 0.04 : top + t * 0.02); ctx.arc(cx, top, t * 0.08, Math.PI, 0);
  ctx.lineTo(cx + t * 0.08, cy - t * 0.04); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(cx - t * 0.12, cy - t * 0.04, t * 0.24, t * 0.16, t * 0.03);
  if (latched) ctx.fill(); else ctx.stroke();
  ctx.restore();
}

// mode: 0 = open while a plate is held, 1 = inverted, 2 = every plate (need = how many plates)
export function drawDoor(px, py, t, id, open, mode = 0, need = 0) {
  const col = ID_COL[id];
  drawDoorBody(px, py, t, col, open);
  if (mode) drawDoorBadge(px, py, t, col, open, mode, need);
}

function drawDoorBadge(px, py, t, col, open, mode, need) {
  const cx = px + t / 2, cy = py + t / 2, r = t * 0.25;
  ctx.save();
  ctx.globalAlpha = open ? 0.7 : 1;
  ctx.fillStyle = '#242a3b';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = col; ctx.fillStyle = col;
  ctx.lineWidth = Math.max(1.5, t * 0.045);
  if (mode === 1) { // a crossed-out ring: open when nothing holds the plate
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - r * 0.62, cy + r * 0.62); ctx.lineTo(cx + r * 0.62, cy - r * 0.62); ctx.stroke();
  } else { // one dot per plate it needs
    const k = Math.max(1, Math.min(need, 4)), d = r * (k > 2 ? 0.5 : 0.62);
    for (let i = 0; i < k; i++) {
      ctx.beginPath(); ctx.arc(cx + (i - (k - 1) / 2) * d * 1.2, cy, d * 0.42, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawDoorBody(px, py, t, col, open) {
  if (open) {
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = Math.max(2, t * 0.06);
    ctx.setLineDash([t * 0.14, t * 0.12]);
    ctx.strokeRect(px + t * 0.12, py + t * 0.12, t * 0.76, t * 0.76);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    return;
  }
  ctx.fillStyle = '#242a3b';
  ctx.fillRect(px + 2, py + 2, t - 4, t - 4);
  ctx.fillStyle = col;
  for (let i = 0; i < 3; i++) ctx.fillRect(px + 4, py + t * (0.2 + i * 0.28), t - 8, t * 0.12);
}

export function drawTele(px, py, t, id) {
  const cx = px + t / 2, cy = py + t / 2;
  const col = ID_COL[id % 3];
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(2, t * 0.07);
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = 1 - i * 0.28;
    ctx.beginPath();
    ctx.arc(cx, cy, t * (0.38 - i * 0.12), i * 1.1, i * 1.1 + Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// A box teleporter: nested square frames in the pair's colour (the player's teleporters are round).
export function drawBoxTele(px, py, t, id) {
  const col = ID_COL[id % 3];
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(2, t * 0.07);
  ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const m = t * (0.12 + i * 0.12);
    ctx.globalAlpha = 1 - i * 0.28;
    ctx.strokeRect(px + m, py + m, t - 2 * m, t - 2 * m);
  }
  ctx.restore();
}

export function drawFence(px, py, t) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#a7835a';
  ctx.lineWidth = Math.max(2, t * 0.08);
  ctx.beginPath(); // two rails
  for (const y of [0.38, 0.66]) { ctx.moveTo(px + t * 0.08, py + t * y); ctx.lineTo(px + t * 0.92, py + t * y); }
  ctx.stroke();
  ctx.strokeStyle = '#d0a878';
  ctx.lineWidth = Math.max(2, t * 0.1);
  ctx.beginPath(); // three posts
  for (const x of [0.2, 0.5, 0.8]) { ctx.moveTo(px + t * x, py + t * 0.24); ctx.lineTo(px + t * x, py + t * 0.8); }
  ctx.stroke();
  ctx.restore();
}

// A sticky target: a plain target in a ring of glue drops.
export function drawSticky(px, py, t) {
  const cx = px + t / 2, cy = py + t / 2;
  ctx.fillStyle = 'rgba(126, 214, 104, 0.22)';
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.36, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7ed668';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * t * 0.33, cy + Math.sin(a) * t * 0.33, t * 0.045, 0, Math.PI * 2); ctx.fill();
  }
}

// A paint tile: a splash of the colour it gives a box (1-3).
export function drawPaint(px, py, t, col) {
  const cx = px + t / 2, cy = py + t / 2, [light, dark] = BOX[col];
  ctx.save();
  ctx.fillStyle = dark;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) { // a blob with eight bulges
    const a = (i / 16) * Math.PI * 2, r = t * (i % 2 ? 0.27 : 0.36);
    if (i === 0) ctx.moveTo(cx + r, cy); else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = light;
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.2, 0, Math.PI * 2); ctx.fill();
  for (const [dx, dy, r] of [[0.36, -0.3, 0.05], [-0.34, 0.32, 0.04], [0.3, 0.36, 0.035]]) {
    ctx.beginPath(); ctx.arc(cx + dx * t, cy + dy * t, r * t, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// A key centred on (cx, cy), s = its size (about a tile).
function keyShape(cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 4);
  ctx.strokeStyle = '#ffcf4d'; ctx.fillStyle = '#ffcf4d';
  ctx.lineWidth = Math.max(1.5, s * 0.09);
  ctx.beginPath(); ctx.arc(-s * 0.2, 0, s * 0.13, 0, Math.PI * 2); ctx.stroke();
  ctx.fillRect(-s * 0.07, -s * 0.045, s * 0.4, s * 0.09);
  ctx.fillRect(s * 0.2, 0, s * 0.07, s * 0.14);
  ctx.fillRect(s * 0.08, 0, s * 0.06, s * 0.1);
  ctx.restore();
}
// A key lying on the floor.
export function drawKey(px, py, t) {
  ctx.save();
  ctx.shadowColor = '#ffcf4d'; ctx.shadowBlur = t * 0.25;
  keyShape(px + t / 2, py + t / 2, t);
  ctx.restore();
}
// A lock: a barred gate with a padlock while closed; opened, only its frame is left on the floor.
export function drawLock(px, py, t, open) {
  const m = t * 0.08;
  ctx.save();
  if (open) {
    ctx.strokeStyle = 'rgba(160, 170, 195, 0.35)'; ctx.lineWidth = Math.max(1, t * 0.05);
    ctx.strokeRect(px + m, py + m, t - 2 * m, t - 2 * m);
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#3a4258';
  ctx.fillRect(px + m, py + m, t - 2 * m, t - 2 * m);
  ctx.strokeStyle = '#8a93ad'; ctx.lineWidth = Math.max(1.5, t * 0.06);
  ctx.beginPath();
  for (let i = 1; i <= 3; i++) { const x = px + (t * i) / 4; ctx.moveTo(x, py + m); ctx.lineTo(x, py + t - m); }
  ctx.stroke();
  ctx.strokeRect(px + m, py + m, t - 2 * m, t - 2 * m);
  // padlock
  const cx = px + t / 2, cy = py + t * 0.56;
  ctx.strokeStyle = '#ffcf4d'; ctx.lineWidth = Math.max(1.5, t * 0.07);
  ctx.beginPath(); ctx.arc(cx, cy - t * 0.08, t * 0.12, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#ffcf4d';
  ctx.beginPath(); ctx.roundRect(cx - t * 0.18, cy - t * 0.08, t * 0.36, t * 0.26, t * 0.04); ctx.fill();
  ctx.fillStyle = '#3a4258';
  ctx.beginPath(); ctx.arc(cx, cy + t * 0.02, t * 0.04, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(cx - t * 0.015, cy + t * 0.02, t * 0.03, t * 0.08);
  ctx.restore();
}
// The keys the player carries: a small key next to the player (centre px, py) and their number when more than one.
export function drawKeysHeld(px, py, t, n) {
  if (n <= 0) return;
  const cx = px + t * 0.32, cy = py - t * 0.3;
  ctx.save();
  ctx.fillStyle = 'rgba(20, 24, 36, 0.85)';
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.2, 0, Math.PI * 2); ctx.fill();
  keyShape(cx, cy, t * 0.45);
  if (n > 1) {
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(t * 0.22)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(n), cx + t * 0.18, cy + t * 0.16);
  }
  ctx.restore();
}

// A horseshoe magnet centred on (cx, cy), s wide: red, with silver poles pointing down.
function magnetShape(cx, cy, s) {
  const r = s * 0.22, lw = s * 0.13;
  ctx.save();
  ctx.lineWidth = lw; ctx.lineCap = 'butt';
  ctx.strokeStyle = '#e8505b';
  ctx.beginPath(); ctx.moveTo(cx - r, cy + s * 0.14); ctx.lineTo(cx - r, cy); ctx.arc(cx, cy, r, Math.PI, 0); ctx.lineTo(cx + r, cy + s * 0.14); ctx.stroke();
  ctx.strokeStyle = '#d7dde8';
  ctx.beginPath(); ctx.moveTo(cx - r, cy + s * 0.14); ctx.lineTo(cx - r, cy + s * 0.24); ctx.moveTo(cx + r, cy + s * 0.14); ctx.lineTo(cx + r, cy + s * 0.24); ctx.stroke();
  ctx.restore();
}
export function drawMagnet(px, py, t) {
  ctx.save();
  ctx.shadowColor = '#e8505b'; ctx.shadowBlur = t * 0.25;
  magnetShape(px + t / 2, py + t * 0.47, t);
  ctx.restore();
}
// The pulls the player has left: a small magnet next to the player (centre px, py) and their number when more than one.
export function drawPullsHeld(px, py, t, n) {
  if (n <= 0) return;
  const cx = px - t * 0.32, cy = py - t * 0.3;
  ctx.save();
  ctx.fillStyle = 'rgba(20, 24, 36, 0.85)';
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.2, 0, Math.PI * 2); ctx.fill();
  magnetShape(cx, cy - t * 0.02, t * 0.5);
  if (n > 1) {
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(t * 0.22)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(n), cx - t * 0.18, cy + t * 0.16);
  }
  ctx.restore();
}

// An exit: a doorway with an arrow; it lights up (open) once every box is home.
export function drawExit(px, py, t, open) {
  const m = t * 0.14, col = open ? '#5ed39a' : '#7f8aa8';
  ctx.save();
  if (open) { ctx.shadowColor = col; ctx.shadowBlur = t * 0.35; }
  ctx.fillStyle = '#12151f';
  ctx.beginPath(); ctx.roundRect(px + m, py + m, t - 2 * m, t - 1.6 * m, [t * 0.3, t * 0.3, t * 0.04, t * 0.04]); ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, t * 0.06);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = col;
  const cx = px + t / 2, cy = py + t * 0.56;
  ctx.beginPath(); // arrow pointing up, out of the room
  ctx.moveTo(cx, cy - t * 0.2); ctx.lineTo(cx + t * 0.14, cy - t * 0.04); ctx.lineTo(cx + t * 0.05, cy - t * 0.04);
  ctx.lineTo(cx + t * 0.05, cy + t * 0.16); ctx.lineTo(cx - t * 0.05, cy + t * 0.16); ctx.lineTo(cx - t * 0.05, cy - t * 0.04);
  ctx.lineTo(cx - t * 0.14, cy - t * 0.04); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// A conveyor belt moving in direction dir (engine direction index): a dark band with chevrons.
export function drawBelt(px, py, t, dir) {
  ctx.save();
  ctx.translate(px + t / 2, py + t / 2);
  ctx.rotate([-Math.PI / 2, Math.PI / 2, Math.PI, 0][dir]);
  ctx.fillStyle = '#1a1e2a';
  ctx.fillRect(-t / 2, -t * 0.38, t, t * 0.76);
  ctx.fillStyle = '#3b4258';
  ctx.fillRect(-t / 2, -t * 0.38, t, t * 0.06); ctx.fillRect(-t / 2, t * 0.32, t, t * 0.06);
  ctx.strokeStyle = '#e6b84a';
  ctx.lineWidth = Math.max(2, t * 0.08);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const ox of [-t * 0.2, t * 0.12]) { ctx.moveTo(ox - t * 0.08, -t * 0.18); ctx.lineTo(ox + t * 0.08, 0); ctx.lineTo(ox - t * 0.08, t * 0.18); }
  ctx.stroke();
  ctx.restore();
}

// A deflector: a diagonal bumper, / (kind 0) or \ (kind 1), that turns whatever enters it.
export function drawDeflect(px, py, t, kind) {
  ctx.save();
  ctx.translate(px + t / 2, py + t / 2);
  if (kind === 1) ctx.scale(-1, 1);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#151924'; ctx.lineWidth = t * 0.26;
  ctx.beginPath(); ctx.moveTo(-t * 0.34, t * 0.34); ctx.lineTo(t * 0.34, -t * 0.34); ctx.stroke();
  ctx.strokeStyle = '#4fd1c5'; ctx.lineWidth = t * 0.12;
  ctx.beginPath(); ctx.moveTo(-t * 0.32, t * 0.32); ctx.lineTo(t * 0.32, -t * 0.32); ctx.stroke();
  ctx.fillStyle = '#c7f6f1';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * t * 0.32, -s * t * 0.32, t * 0.07, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

// A laser emitter (on a wall cell) firing in direction dir (engine direction index).
export function drawEmitter(px, py, t, dir) {
  ctx.save();
  ctx.translate(px + t / 2, py + t / 2);
  ctx.rotate([-Math.PI / 2, Math.PI / 2, Math.PI, 0][dir]);
  ctx.fillStyle = '#1b1f2c';
  ctx.beginPath(); ctx.roundRect(-t * 0.34, -t * 0.3, t * 0.6, t * 0.6, t * 0.1); ctx.fill();
  ctx.fillStyle = '#ff4d5e';
  ctx.shadowColor = '#ff4d5e'; ctx.shadowBlur = t * 0.3;
  ctx.beginPath(); ctx.arc(t * 0.26, 0, t * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// A beam crossing a cell, horizontal or vertical; `from` and `to` (0-1) cut it short at the emitter or a box.
export function drawBeam(px, py, t, vertical, from = 0, to = 1) {
  ctx.save();
  ctx.lineCap = 'butt';
  for (const [w, col] of [[t * 0.26, 'rgba(255, 77, 94, 0.18)'], [t * 0.1, 'rgba(255, 77, 94, 0.55)'], [t * 0.04, '#ffd0d5']]) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath();
    if (vertical) { ctx.moveTo(px + t / 2, py + t * from); ctx.lineTo(px + t / 2, py + t * to); }
    else { ctx.moveTo(px + t * from, py + t / 2); ctx.lineTo(px + t * to, py + t / 2); }
    ctx.stroke();
  }
  ctx.restore();
}

export function drawTarget(px, py, t, col) {
  const cx = px + t / 2, cy = py + t / 2;
  if (col === 0) {
    ctx.fillStyle = '#ffb547';
    ctx.beginPath(); ctx.arc(cx, cy, t * 0.14, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = BOX[col][0];
    ctx.fillStyle = BOX[col][0];
    ctx.lineWidth = Math.max(2, t * 0.07);
    ctx.beginPath(); ctx.arc(cx, cy, t * 0.24, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.3;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export function drawBox(x, y, t, col, home, scale = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  if (scale !== 1) {
    ctx.translate(x + t / 2, y + t / 2);
    ctx.scale(scale, scale);
    ctx.translate(-(x + t / 2), -(y + t / 2));
  }
  const m = t * 0.1;
  if (home) { ctx.shadowColor = '#5ed39a'; ctx.shadowBlur = t * 0.3; }
  ctx.fillStyle = BOX[col][0];
  ctx.fillRect(x + m, y + m, t - 2 * m, t - 2 * m);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = home ? '#5ed39a' : BOX[col][1];
  ctx.lineWidth = Math.max(2, t * 0.07);
  ctx.strokeRect(x + m * 1.8, y + m * 1.8, t - 3.6 * m, t - 3.6 * m);
  ctx.beginPath();
  ctx.moveTo(x + m * 1.8, y + m * 1.8); ctx.lineTo(x + t - m * 1.8, y + t - m * 1.8);
  ctx.moveTo(x + t - m * 1.8, y + m * 1.8); ctx.lineTo(x + m * 1.8, y + t - m * 1.8);
  ctx.stroke();
  ctx.restore();
}

export function drawPlayer(px, py, t, pScale = 1) {
  ctx.fillStyle = '#5aa9ff';
  ctx.beginPath();
  ctx.arc(px, py, t * 0.33 * pScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0d1b2e';
  for (const ex of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(px + ex * t * 0.11 * pScale, py - t * 0.05 * pScale, t * 0.045 * pScale, 0, Math.PI * 2);
    ctx.fill();
  }
}

export const FEATURES = {
  basic: {
    title: 'f.basic.title',
    text: 'f.basic.text',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawTarget(t * 3, 0, t, 0); drawBox(t, 0, t, 0, false); drawPlayer(t * 0.5, t / 2, t); },
  },
  color: {
    title: 'f.color.title',
    text: 'f.color.text',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawBox(t, 0, t, 1, false); drawTarget(t * 3, 0, t, 1);
      drawBox(t, t, t, 2, false); drawTarget(t * 3, t, t, 2);
    },
  },
  ice: {
    title: 'f.ice.title',
    text: 'f.ice.text',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t);
      for (const x of [1, 2, 3]) drawIce(x * t, 0, t, x);
      drawBox(t, 0, t, 0, false); drawPlayer(t * 0.5, t / 2, t);
      drawTarget(t * 4, 0, t, 0);
    },
  },
  arrow: {
    title: 'f.arrow.title',
    text: 'f.arrow.text',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawArrow(t, 0, t, 3); drawArrow(t * 2, 0, t, 3); drawArrow(t * 3, 0, t, 3); drawPlayer(t * 0.5, t / 2, t); },
  },
  tele: {
    title: 'f.tele.title',
    text: 'f.tele.text',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawTele(0, 0, t, 0); drawTele(t * 4, 0, t, 0); drawPlayer(t / 2, t / 2, t); },
  },
  hole: {
    title: 'f.hole.title',
    text: 'f.hole.text',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawBox(t, 0, t, 0, false); drawHole(t * 2, 0, t); drawPlayer(t * 0.5, t / 2, t); drawFilled(t * 4, 0, t); },
  },
  fence: {
    title: 'f.fence.title',
    text: 'f.fence.text',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawFence(t * 2, 0, t); drawBox(t, 0, t, 0, false); drawPlayer(t * 3.5, t / 2, t); },
  },
  sticky: {
    title: 'f.sticky.title',
    text: 'f.sticky.text',
    cols: 5, rows: 1,
    draw: (t) => { floorGrid(5, 1, t); drawSticky(t * 3, 0, t); drawTarget(t * 3, 0, t, 0); drawBox(t * 2, 0, t, 0, false); drawPlayer(t * 1.5, t / 2, t); },
  },
  laser: {
    title: 'f.laser.title',
    text: 'f.laser.text',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t); drawWall(0, 0, t); drawEmitter(0, 0, t, 3);
      drawBeam(t, 0, t, false); drawBeam(t * 2, 0, t, false, 0, 0.5);
      drawBox(t * 2, 0, t, 0, false); drawPlayer(t * 3.5, t / 2, t);
    },
  },
  paint: {
    title: 'f.paint.title',
    text: 'f.paint.text',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawPaint(t * 2, 0, t, 1); drawBox(t, 0, t, 0, false); drawPlayer(t * 0.5, t / 2, t);
      drawPaint(t * 2, t, t, 1); drawBox(t * 2, t, t, 1, false); drawTarget(t * 4, t, t, 1); drawPlayer(t * 1.5, t * 1.5, t);
    },
  },
  exit: {
    title: 'f.exit.title',
    text: 'f.exit.text',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t);
      drawTarget(t, 0, t, 0); drawBox(t, 0, t, 0, true); drawPlayer(t * 2.5, t / 2, t); drawExit(t * 4, 0, t, true);
    },
  },
  belt: {
    title: 'f.belt.title',
    text: 'f.belt.text',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawBelt(t * 2, 0, t, 3); drawBelt(t * 3, 0, t, 1); drawBelt(t * 3, t, t, 3); drawTarget(t * 4, t, t, 0);
      drawBox(t, 0, t, 0, false); drawPlayer(t * 0.5, t / 2, t);
    },
  },
  deflect: {
    title: 'f.deflect.title',
    text: 'f.deflect.text',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawDeflect(t * 3, 0, t, 1); drawTarget(t * 3, t, t, 0);
      drawBox(t * 2, 0, t, 0, false); drawPlayer(t * 1.5, t / 2, t);
    },
  },
  btele: {
    title: 'f.btele.title',
    text: 'f.btele.text',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawBoxTele(t * 2, 0, t, 1); drawBoxTele(t * 3, t, t, 1); drawTarget(t * 4, t, t, 0);
      drawBox(t, 0, t, 0, false); drawPlayer(t * 0.5, t / 2, t);
    },
  },
  crumble: {
    title: 'f.crumble.title',
    text: 'f.crumble.text',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t);
      drawHole(t, 0, t); drawCrumble(t * 2, 0, t); drawPlayer(t * 3.5, t / 2, t); drawBox(t * 4, 0, t, 0, false);
    },
  },
  latch: {
    title: 'f.latch.title',
    text: 'f.latch.text',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawLatch(0, 0, t, 0, false); drawDoor(t * 3, 0, t, 0, false); drawPlayer(t * 1.5, t / 2, t);
      drawLatch(0, t, t, 0, true); drawDoor(t * 3, t, t, 0, true); drawPlayer(t * 3.5, t * 1.5, t);
    },
  },
  pull: {
    title: 'f.pull.title',
    text: 'f.pull.text',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawMagnet(t, 0, t); drawPlayer(t * 0.5, t / 2, t); drawBox(t * 4, 0, t, 0, false);
      drawBox(t * 2, t, t, 0, false); drawPlayer(t * 3.5, t * 1.5, t); drawPullsHeld(t * 3.5, t * 1.5, t, 1);
      drawTip([], [t * 3.85, t * 1.5], [t * 4.7, t * 1.5], null, t, 1);
    },
  },
  key: {
    title: 'f.key.title',
    text: 'f.key.text',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t);
      drawKey(t, 0, t); drawLock(t * 3, 0, t, false); drawPlayer(t * 0.5, t / 2, t); drawBox(t * 4, 0, t, 0, false);
    },
  },
  invdoor: {
    title: 'f.invdoor.title',
    text: 'f.invdoor.text',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawPlate(0, 0, t, 0, true); drawBox(0, 0, t, 0, false); drawDoor(t * 3, 0, t, 0, false, 1);
      drawPlate(0, t, t, 0, false); drawDoor(t * 3, t, t, 0, true, 1); drawPlayer(t * 3.5, t * 1.5, t);
    },
  },
  alldoor: {
    title: 'f.alldoor.title',
    text: 'f.alldoor.text',
    cols: 5, rows: 2,
    draw: (t) => {
      floorGrid(5, 2, t);
      drawPlate(0, 0, t, 0, true); drawBox(0, 0, t, 0, false); drawPlate(t, 0, t, 0, false); drawDoor(t * 3, 0, t, 0, false, 2, 2);
      drawPlate(0, t, t, 0, true); drawBox(0, t, t, 0, false); drawPlate(t, t, t, 0, true); drawBox(t, t, t, 0, false);
      drawDoor(t * 3, t, t, 0, true, 2, 2); drawPlayer(t * 3.5, t * 1.5, t);
    },
  },
  door: {
    title: 'f.door.title',
    text: 'f.door.text',
    cols: 5, rows: 1,
    draw: (t) => {
      floorGrid(5, 1, t);
      drawPlate(0, 0, t, 0, true); drawBox(0, 0, t, 0, false);
      drawDoor(t * 2, 0, t, 0, true); drawDoor(t * 4, 0, t, 0, false);
      drawPlayer(t * 1.5, t / 2, t);
    },
  },
};

function floorGrid(cols, rows, t) {
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#2d3550' : '#283048';
      ctx.fillRect(x * t, y * t, t, t);
    }
  }
}

export function drawIllustration(cv, id) {
  const feat = FEATURES[id];
  const t = 46, dpr = window.devicePixelRatio || 1;
  cv.width = feat.cols * t * dpr;
  cv.height = feat.rows * t * dpr;
  cv.style.width = feat.cols * t + 'px';
  cv.style.height = feat.rows * t + 'px';
  const saved = ctx;
  ctx = cv.getContext('2d');
  if (!ctx) { ctx = saved; return; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  feat.draw(t);
  ctx = saved;
}


// A tip: a dashed line along the walk (cell centres in `route`), then a solid arrow for the move that changes
// something, from `a` to `b` (pixel centres). `ring` marks where a teleport lands. `pulse` (0-1) breathes the alpha.
export function drawTip(route, a, b, ring, t, pulse) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = t * 0.15;
  ctx.globalAlpha = 0.75 + 0.25 * pulse;
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  if (route.length > 1) {
    ctx.lineWidth = Math.max(2, t * 0.08);
    ctx.setLineDash([t * 0.12, t * 0.2]);
    ctx.lineDashOffset = -pulse * t * 0.32;
    ctx.beginPath();
    ctx.moveTo(route[0][0], route[0][1]);
    for (const [x, y] of route.slice(1)) ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const head = t * 0.34;
  const tipX = b[0] + Math.cos(ang) * t * 0.1, tipY = b[1] + Math.sin(ang) * t * 0.1;
  ctx.lineWidth = Math.max(3, t * 0.14);
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(tipX - Math.cos(ang) * head * 0.8, tipY - Math.sin(ang) * head * 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX - Math.cos(ang - 0.5) * head, tipY - Math.sin(ang - 0.5) * head);
  ctx.lineTo(tipX - Math.cos(ang + 0.5) * head, tipY - Math.sin(ang + 0.5) * head);
  ctx.closePath();
  ctx.fill();
  if (ring) {
    ctx.lineWidth = Math.max(2, t * 0.08);
    ctx.beginPath();
    ctx.arc(ring[0], ring[1], t * (0.3 + 0.08 * pulse), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
